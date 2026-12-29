// Jellyfin feed: new items from the WebSocket and the catch-up poll become the payload the
// Webhook plugin used to send, only once Jellyfin has identified them.
import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import { WebSocketServer } from "ws";

import { applyConfig } from "./helpers/config.js";
import { startFakeServer } from "./helpers/http.js";
import { JellyfinFeed, hasMetadata, ticksToHhMmSs, toWebhookPayload } from "../jellyfin/feed.js";
import logger from "../utils/logger.js";

const MOVIE = {
  Id: "m1", Type: "Movie", ServerId: "srv", Name: "The Matrix", ProductionYear: 1999, Overview: "Neo.",
  Genres: ["Action"], RunTimeTicks: 81_600_000_000, Path: "/media/movies/The Matrix (1999)/m.mkv",
  ProviderIds: { Tmdb: "603", Imdb: "tt0133093" }, DateCreated: "2026-11-15T10:00:00.0000000Z",
};
const EPISODE = {
  Id: "e1", Type: "Episode", ServerId: "srv", Name: "Pilot", SeriesId: "s1", SeriesName: "Severance",
  SeasonId: "season1", ParentIndexNumber: 1, IndexNumber: 1, RunTimeTicks: 33_000_000_000, ProviderIds: {},
};

test("item -> webhook payload, in the plugin's field names and formats", () => {
  assert.equal(ticksToHhMmSs(81_600_000_000), "02:16:00");
  assert.deepEqual(toWebhookPayload(MOVIE, "http://jf"), {
    ItemType: "Movie", ItemId: "m1", ServerId: "srv", ServerUrl: "http://jf", Name: "The Matrix",
    Overview: "Neo.", Year: 1999, Genres: ["Action"], RunTime: "02:16:00",
    Path: "/media/movies/The Matrix (1999)/m.mkv", Provider_tmdb: "603", Provider_imdb: "tt0133093",
  });
  const episode = toWebhookPayload(EPISODE, "http://jf");
  assert.equal(episode.SeasonNumber, 1);
  assert.equal(episode.EpisodeNumber, 1);
  assert.equal(episode.SeriesId, "s1");
  assert.equal(episode.RunTime, "00:55:00");
  assert.equal("Provider_tmdb" in episode, false);
  const season = toWebhookPayload({ Id: "season2", Type: "Season", SeriesId: "s1", SeriesName: "Severance", IndexNumber: 2 }, "http://jf");
  assert.equal(season.SeasonId, "season2");
  assert.equal(season.SeasonNumber, 2);
});

test("an item is ready once Jellyfin identified it", () => {
  assert.equal(hasMetadata(MOVIE), true);
  assert.equal(hasMetadata({ Type: "Movie", ProviderIds: {} }), false);
  assert.equal(hasMetadata(EPISODE), true, "episodes are placed by series and number");
  assert.equal(hasMetadata({ Type: "Episode", ProviderIds: {} }), false);
  assert.equal(hasMetadata({ ...EPISODE, SeriesId: undefined, ProviderIds: { Tvdb: "5" } }), false, "an episode needs its series");
});

// ----- live feed against a fake Jellyfin (HTTP + WebSocket on one port) -----

let jellyfin;
let wss;
let items = {};
let recent = [];
const sockets = [];

before(async () => {
  jellyfin = await startFakeServer({
    "GET /Items": ({ url }) => {
      const ids = url.searchParams.get("Ids");
      if (ids) return { Items: ids.split(",").map((id) => items[id]).filter(Boolean) };
      return { Items: recent, TotalRecordCount: recent.length };
    },
  });
  wss = new WebSocketServer({ server: jellyfin.server });
  wss.on("connection", (socket, req) => sockets.push({ socket, req }));
  applyConfig({ JELLYFIN_BASE_URL: jellyfin.url, JELLYFIN_API_KEY: "jf-key" });
});
after(async () => {
  wss.close();
  await jellyfin.close();
});

function memoryState(initial = {}) {
  const map = new Map(Object.entries(initial));
  return { get: (k) => map.get(k), set: (k, v) => map.set(k, v), flush: () => true, map };
}

async function until(check, label) {
  for (let i = 0; i < 200; i++) {
    if (check()) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error(`timed out waiting for ${label}`);
}

test("WebSocket: authenticates with a header and queues items from LibraryChanged", async (t) => {
  const dispatched = [];
  const feed = new JellyfinFeed({ dispatch: async (p) => dispatched.push(p), state: memoryState({ cursor: new Date().toISOString() }) });
  t.after(() => feed.stop());
  items = { m1: MOVIE, f1: { Id: "f1", Type: "Folder", ProviderIds: {} } };

  feed.start();
  await until(() => sockets.length === 1, "connection");
  const { socket, req } = sockets[0];
  assert.match(req.headers.authorization, /Token="jf-key"/);
  assert.doesNotMatch(req.url, /jf-key/i, "the key never goes in the URL");

  socket.send(JSON.stringify({ MessageType: "LibraryChanged", Data: { ItemsAdded: ["m1", "f1"] } }));
  await until(() => feed.pending.size === 2, "queued items");

  await feed.processQueue();
  assert.equal(feed.pending.size, 0, "folders are dropped, the movie is sent");
  assert.deepEqual(dispatched.map((p) => [p.ItemType, p.ItemId, p.Provider_tmdb]), [["Movie", "m1", "603"]]);

  // the same item reported again (e.g. by the catch-up poll) is not sent twice
  feed.enqueue("m1");
  assert.equal(feed.pending.size, 0);
});

test("items without metadata wait, then go out anyway after a few tries", async (t) => {
  const dispatched = [];
  const feed = new JellyfinFeed({ dispatch: async (p) => dispatched.push(p), state: memoryState() });
  t.after(() => feed.stop());
  items = { m2: { ...MOVIE, Id: "m2", ProviderIds: {} } };

  feed.enqueue("m2");
  for (let i = 0; i < 3; i++) await feed.processQueue();
  assert.equal(dispatched.length, 0, "still waiting for Jellyfin to identify it");
  await feed.processQueue();
  assert.equal(dispatched.length, 1);
});

test("an episode waits until Jellyfin links it to its series, even with its own provider IDs", async (t) => {
  t.mock.timers.enable({ apis: ["Date"] });
  const dispatched = [];
  const feed = new JellyfinFeed({ dispatch: async (p) => dispatched.push(p), state: memoryState() });
  t.after(() => feed.stop());
  const unlinked = { ...EPISODE, SeriesId: undefined };
  items = { e1: unlinked, e2: { ...unlinked, Id: "e2", IndexNumber: 2, ProviderIds: { Tvdb: "5" } } };

  feed.enqueue("e1");
  feed.enqueue("e2");
  for (let i = 0; i < 6; i++) await feed.processQueue();
  assert.equal(dispatched.length, 0, "the number of tries does not matter, only the time");

  items.e1 = EPISODE;
  await feed.processQueue();
  assert.deepEqual(dispatched.map((p) => [p.ItemId, p.SeriesId]), [["e1", "s1"]], "sent once it is linked");

  t.mock.timers.tick(10 * 60_000);
  await feed.processQueue();
  assert.deepEqual(dispatched.map((p) => p.ItemId), ["e1", "e2"], "sent anyway after 10 minutes");
});

test("catch-up poll: first start announces nothing old, later polls send new items at once", async (t) => {
  const state = memoryState();
  const dispatched = [];
  const feed = new JellyfinFeed({ dispatch: async (p) => dispatched.push(p.ItemId), state });
  t.after(() => feed.stop());
  feed.running = true; // poll without opening a socket

  recent = [MOVIE];
  await feed.poll();
  assert.ok(state.get("cursor"), "cursor stamped on first start");
  assert.equal(feed.pending.size, 0);

  state.set("cursor", "2026-11-15T09:00:00.000Z");
  // Jellyfin dates an item by its file: a download started at 08:00 and imported now is new
  const downloadedEarlier = { ...MOVIE, Id: "earlier", DateCreated: "2026-11-15T08:00:00.0000000Z" };
  // a library item from long ago that was only saved again (metadata refresh) is not
  const refreshed = { ...MOVIE, Id: "refreshed", DateCreated: "2025-01-01T00:00:00.0000000Z" };
  recent = [MOVIE, downloadedEarlier, refreshed];
  items = { m1: MOVIE, earlier: downloadedEarlier, refreshed };
  const before = Date.now();
  await feed.poll();
  assert.deepEqual(dispatched.sort(), ["earlier", "m1"], "identified items do not wait for the queue timer");
  assert.equal(feed.pending.size, 0);
  const cursor = Date.parse(state.get("cursor"));
  assert.ok(cursor >= before - 60_000 && cursor <= Date.now(), "the cursor moves to this poll, minus a small overlap");
});

test("after a restart the first poll looks back, so items still waiting for metadata are not lost", async (t) => {
  // cursor already moved past m1 (queued, then Anchorr restarted before it was sent)
  const state = memoryState({ cursor: "2026-11-15T10:00:00.000Z" });
  const dispatched = [];
  const feed = new JellyfinFeed({ dispatch: async (p) => dispatched.push(p.ItemId), state });
  t.after(() => feed.stop());
  feed.running = true;
  recent = [MOVIE];
  items = { m1: MOVIE };

  const savedSince = () => jellyfin.requests.filter((r) => r.query.has("MinDateLastSaved")).at(-1).query.get("MinDateLastSaved");
  await feed.poll();
  assert.deepEqual(dispatched, ["m1"]);
  assert.ok(Date.parse(savedSince()) <= Date.parse("2026-11-15T09:50:00.000Z"), "the first poll looks back over the longest wait");
  const cursor = state.get("cursor");
  await feed.poll();
  assert.equal(Date.parse(savedSince()), Date.parse(cursor), "later polls of the same run start at the cursor");
});

test("a LibraryChanged message with unreadable data is ignored", async (t) => {
  const feed = new JellyfinFeed({ dispatch: async () => {}, state: memoryState({ cursor: new Date().toISOString() }) });
  t.after(() => feed.stop());
  const before = sockets.length;
  feed.start();
  await until(() => sockets.length === before + 1, "connection");
  sockets.at(-1).socket.send(JSON.stringify({ MessageType: "LibraryChanged", Data: "{not json" }));
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(feed.pending.size, 0);
});

test("a Jellyfin URL without an API key is reported as an error, not started", (t) => {
  t.after(applyConfig({ JELLYFIN_API_KEY: undefined }));
  const errors = t.mock.method(logger, "error", () => {});
  const feed = new JellyfinFeed({ dispatch: async () => {}, state: memoryState() });

  feed.start();
  assert.equal(feed.running, false);
  assert.equal(errors.mock.callCount(), 1);
  assert.match(errors.mock.calls[0].arguments[0], /no API key/);
});

test("stop closes the connection and does not reconnect", async (t) => {
  const feed = new JellyfinFeed({ dispatch: async () => {}, state: memoryState({ cursor: new Date().toISOString() }) });
  const before = sockets.length;
  feed.start();
  await until(() => sockets.length === before + 1, "connection");
  feed.stop();
  await new Promise((resolve) => setTimeout(resolve, 1200));
  assert.equal(sockets.length, before + 1);
  assert.equal(feed.ws, null);
  t.after(() => feed.stop());
});

test("a failed page keeps the items already fetched and reports the fetch as incomplete", async () => {
  const { fetchRecentlyAdded } = await import("../api/jellyfin.js");
  const jf = await startFakeServer({
    "GET /Items": ({ url }) =>
      url.searchParams.get("StartIndex") === "0"
        ? { Items: [{ ...MOVIE, DateCreated: new Date().toISOString() }] }
        : { status: 500, json: {} },
  });
  try {
    const result = await fetchRecentlyAdded("key", jf.url, 1, new Date(Date.now() - 86_400_000).toISOString());
    assert.equal(result.complete, false);
    assert.equal(result.items.length, 1);
  } finally {
    await jf.close();
  }
});
