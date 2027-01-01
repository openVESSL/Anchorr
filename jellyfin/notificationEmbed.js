/**
 * The Discord post for a new Jellyfin item, and the "your request is available" DM, in the
 * bot language.
 */
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from "discord.js";
import { findBestBackdrop } from "../api/metadata.js";
import { t } from "../utils/i18n.js";
import { buildJellyfinUrl } from "../utils/jellyfinUrl.js";
import logger from "../utils/logger.js";
import { settings } from "../utils/settings.js";
import { hhmmssToMinutes, minutesToHhMm } from "../utils/time.js";
import { isDiscordLinkableUrl, isValidUrl } from "../utils/url.js";
import { getBackdropItemId, isSeriesChild } from "./notificationMetadata.js";

const TMDB_IMAGES = "https://image.tmdb.org/t/p";
const MAX_LISTED = 10;
const shown = (key) => settings[key] !== "false";

// Discord refuses an embed whose texts are longer than these
const FIELD_MAX = 1024;
const TITLE_MAX = 256; // also field names and the author line
const DESCRIPTION_MAX = 4096;

/** Cuts text to Discord's limit, ending with "…" when something was cut. */
function clip(text, max) {
  const value = String(text ?? "");
  if (value.length <= max) return value;
  let end = max - 1;
  // never keep half of an emoji (a UTF-16 surrogate pair)
  const last = value.charCodeAt(end - 1);
  if (last >= 0xd800 && last <= 0xdbff) end -= 1;
  return `${value.slice(0, end)}…`;
}

/** Whole lines while they fit, then how many were left out. */
function joinLines(lines, max) {
  // room for one line next to the "more" line, so a huge name never empties the list
  const room = max - t("notifications.more_items", { count: lines.length }).length - 1;
  lines = lines.map((line) => clip(line, room));
  const all = lines.join("\n");
  if (all.length <= max) return all;
  for (let kept = lines.length - 1; kept > 0; kept--) {
    const text = [...lines.slice(0, kept), t("notifications.more_items", { count: lines.length - kept })].join("\n");
    if (text.length <= max) return text;
  }
  return t("notifications.more_items", { count: lines.length });
}

/** Removes Jellyfin/TMDB tags such as [tvdbid-123], [imdbid-123] and a trailing (?). */
export function cleanTitle(title) {
  if (!title) return title;
  return title
    .replace(/\[tvdbid-\d+\]/gi, "")
    .replace(/\[imdbid-\d+\]/gi, "")
    .replace(/\(\?\)$/, "")
    .trim();
}

const watchUrl = (data) => buildJellyfinUrl("web/index.html", `!/details?id=${data.ItemId}&serverId=${data.ServerId}`);
const linkButton = (label, url) => new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(label).setURL(url);

/** "HH:MM" from Jellyfin or metadata, or null when nobody knows. */
function runtimeOf(data, details, omdb) {
  const { ItemType, RunTime } = data;
  let runtime = null;
  if (ItemType === "Episode" && RunTime) {
    runtime = RunTime; // Jellyfin already gives "00:25:02"
  } else if (omdb?.Runtime && omdb.Runtime !== "N/A") {
    const match = String(omdb.Runtime).match(/(\d+)/);
    if (match) runtime = minutesToHhMm(parseInt(match[1], 10));
  } else if (ItemType === "Movie" && details?.runtime > 0) {
    runtime = minutesToHhMm(details.runtime);
  } else if ((ItemType === "Series" || ItemType === "Season") && details?.episode_run_time?.length > 0) {
    runtime = minutesToHhMm(details.episode_run_time[0]);
  }
  // Metadata often has no runtime (shows especially); Jellyfin knows the file's length
  if (!runtime && RunTime) runtime = minutesToHhMm(hhmmssToMinutes(RunTime));
  return runtime;
}

function summaryHeading(itemType, omdb) {
  if (itemType === "Movie" && omdb?.Director && omdb.Director !== "N/A") return t("embeds.directed_by", { names: omdb.Director });
  if (omdb?.Writer && omdb.Writer !== "N/A") return t("embeds.created_by", { name: omdb.Writer.split(",")[0].trim() });
  return t("embeds.summary");
}

const seasonNumberOf = (season) => season.SeasonNumber ?? season.IndexNumber;
const pad = (n) => String(n).padStart(2, "0");

/** "Season 2", or "Specials" for season 0. */
function seasonLabel(number) {
  return number === 0 ? t("notifications.specials") : t("notifications.season_name", { number: number ?? "?" });
}

function headingOf(data, details, { episodeCount, episodeDetails, seasonCount, seasonDetails }) {
  const name = cleanTitle(data.Name);
  // Series items have no SeriesName
  const series = cleanTitle(data.SeriesName || data.Name) || t("notifications.unknown_series");
  const year = data.Year || "?";
  // A season's or episode's own year is not the show's year
  const showYear = details?.first_air_date?.slice(0, 4);
  const groupTitle = showYear ? `${series} (${showYear})` : series;
  switch (data.ItemType) {
    case "Movie":
      return { author: t("notifications.new_movie"), title: `${name || t("embeds.unknown_title")} (${year})` };
    case "Series":
      return { author: t("notifications.new_show"), title: `${series} (${year})` };
    case "Season":
      if (seasonCount > 1 && seasonDetails) return { author: t("notifications.new_seasons", { count: seasonCount }), title: groupTitle };
      return { author: t("notifications.new_season"), title: `${series} - ${seasonLabel(seasonNumberOf(data))}` };
    case "Episode": {
      if (episodeCount > 1 && episodeDetails) return { author: t("notifications.new_episodes", { count: episodeCount }), title: groupTitle };
      const season = pad(data.SeasonNumber ?? 1);
      const episode = pad(data.EpisodeNumber ?? data.IndexNumber ?? 1);
      return { author: t("notifications.new_episode"), title: `${series} - S${season}E${episode}` };
    }
    default:
      return { author: t("notifications.new_item"), title: name || t("embeds.unknown_title") };
  }
}

function colorOf(itemType, episodeCount) {
  if (itemType === "Movie") return settings.EMBED_COLOR_MOVIE || "#cba6f7";
  if (itemType === "Series") return settings.EMBED_COLOR_SERIES || "#cba6f7";
  if (itemType === "Season") return settings.EMBED_COLOR_SEASON || "#89b4fa";
  if (itemType === "Episode" && episodeCount > 5) return settings.EMBED_COLOR_EPISODE_MANY || "#89b4fa";
  if (itemType === "Episode" && episodeCount > 1) return settings.EMBED_COLOR_EPISODE_FEW || "#89b4fa";
  return settings.EMBED_COLOR_EPISODE_SINGLE || "#89b4fa";
}

function addBatchList(embed, data, { episodeCount, episodeDetails, seasonCount, seasonDetails }) {
  if (data.ItemType === "Season") {
    const name = t("notifications.seasons_added");
    if (seasonCount > 1 && seasonDetails && seasonDetails.seasons.length <= MAX_LISTED) {
      const list = [...seasonDetails.seasons]
        .sort((a, b) => (seasonNumberOf(a) ?? 0) - (seasonNumberOf(b) ?? 0))
        .map((s) => {
          const label = seasonLabel(seasonNumberOf(s));
          return s.Name && s.Name !== label ? `**${label}**: ${s.Name}` : `**${label}**`;
        });
      embed.addFields({ name, value: joinLines(list, FIELD_MAX), inline: false });
    } else if (seasonCount > MAX_LISTED) {
      embed.addFields({ name, value: t("notifications.too_many_seasons", { count: seasonCount }), inline: false });
    }
  }
  if (data.ItemType === "Episode") {
    const name = t("notifications.episodes_added");
    if (episodeCount > 1 && episodeDetails && episodeDetails.episodes.length <= MAX_LISTED) {
      const list = [...episodeDetails.episodes]
        .sort((a, b) => (a.EpisodeNumber || 0) - (b.EpisodeNumber || 0))
        .map((ep) => {
          return `**S${pad(ep.SeasonNumber ?? 1)}E${pad(ep.EpisodeNumber ?? 0)}**: ${ep.Name || t("notifications.unknown_episode")}`;
        });
      embed.addFields({ name, value: joinLines(list, FIELD_MAX), inline: false });
    } else if (episodeCount > MAX_LISTED) {
      embed.addFields({ name, value: t("notifications.too_many_episodes", { count: episodeCount }), inline: false });
    }
  }
}

/**
 * The channel post for an item (or a batch of seasons/episodes) plus the values the
 * available DM reuses.
 */
export function buildItemNotification(data, { details, omdb, imdbId, batch }) {
  const { ItemType } = data;
  const single = !(batch.episodeCount > 1);
  const runtime = runtimeOf(data, details, omdb) ?? t("embeds.unknown");
  const rating = omdb?.imdbRating ? `${omdb.imdbRating}/10` : t("embeds.not_available");
  const genreList = clip(Array.isArray(data.Genres) ? data.Genres.join(", ") : data.Genres || omdb?.Genre || t("embeds.unknown"), FIELD_MAX);
  const overview = clip(data.Overview?.trim() || omdb?.Plot || t("embeds.no_description"), FIELD_MAX);
  const heading = headingOf(data, details, batch);
  const author = clip(heading.author, TITLE_MAX);
  const title = clip(heading.title, TITLE_MAX);

  const embed = new EmbedBuilder().setAuthor({ name: author }).setTitle(title);
  if (isDiscordLinkableUrl(watchUrl(data))) embed.setURL(watchUrl(data));
  embed.setColor(colorOf(ItemType, batch.episodeCount));

  if (ItemType === "Episode" && single) {
    if (shown("EMBED_SHOW_OVERVIEW_EPISODES") && overview) embed.addFields({ name: t("notifications.episode_summary"), value: overview });
  } else if (ItemType !== "Season") {
    const fields = [];
    if (shown("EMBED_SHOW_OVERVIEW_MOVIES")) fields.push({ name: clip(summaryHeading(ItemType, omdb), TITLE_MAX), value: overview });
    if (shown("EMBED_SHOW_GENRE")) fields.push({ name: t("embeds.genre"), value: genreList, inline: true });
    if (shown("EMBED_SHOW_RUNTIME")) fields.push({ name: t("embeds.runtime"), value: runtime, inline: true });
    if (shown("EMBED_SHOW_RATING")) fields.push({ name: t("embeds.rating"), value: rating, inline: true });
    if (fields.length > 0) embed.addFields(...fields);
  }
  addBatchList(embed, data, batch);

  const backdropPath = details ? findBestBackdrop(details) : null;
  // Seasons and episodes generally do not have their own backdrop in Jellyfin.
  if (isSeriesChild(ItemType) && !data.SeriesId) {
    logger.warn(`${ItemType} item missing SeriesId; backdrop fallback will use ItemId and may 404. ItemId=${data.ItemId}, Name=${data.Name}`);
  }
  const backdrop = backdropPath
    ? `${TMDB_IMAGES}/w1280${backdropPath}`
    : buildJellyfinUrl(`Items/${getBackdropItemId(data)}/Images/Backdrop`);
  if (shown("EMBED_SHOW_BACKDROP") && isValidUrl(backdrop)) embed.setImage(backdrop);

  // Series poster for a single episode
  if (ItemType === "Episode" && single && details?.poster_path) {
    const posterUrl = `${TMDB_IMAGES}/w500${details.poster_path}`;
    if (isValidUrl(posterUrl)) embed.setThumbnail(posterUrl);
  }

  const buttons = [];
  if (imdbId && shown("EMBED_SHOW_BUTTON_LETTERBOXD")) {
    const url = `https://letterboxd.com/imdb/${imdbId}`;
    if (isValidUrl(url)) buttons.push(linkButton("Letterboxd", url));
  }
  if (imdbId && shown("EMBED_SHOW_BUTTON_IMDB")) {
    const url = `https://www.imdb.com/title/${imdbId}/`;
    if (isValidUrl(url)) buttons.push(linkButton("IMDb", url));
  }
  if (shown("EMBED_SHOW_BUTTON_WATCH")) {
    if (isDiscordLinkableUrl(watchUrl(data))) buttons.push(linkButton(t("buttons.watch_now"), watchUrl(data)));
    else logger.warn(`Invalid watch URL generated: ${watchUrl(data)}. Skipping watch button.`);
  }

  return {
    embed,
    buttons: buttons.length > 0 ? new ActionRowBuilder().addComponents(buttons) : null,
    title,
    runtime,
    rating,
    genreList,
    backdropPath,
  };
}

/** "Your request is now available" DM for the members who requested the item. */
export function buildAvailableDm(data, post) {
  const embed = new EmbedBuilder().setAuthor({ name: t("notifications.available_author") }).setTitle(post.title);
  const url = watchUrl(data);
  const linkable = isDiscordLinkableUrl(url);
  if (linkable) embed.setURL(url);
  embed
    .setColor(settings.EMBED_COLOR_SUCCESS || "#a6e3a1")
    .setDescription(
      clip(t("notifications.available_description", { title: data.Name || data.SeriesName || t("notifications.available_fallback_title") }), DESCRIPTION_MAX)
    )
    .addFields(
      { name: t("embeds.genre"), value: post.genreList, inline: true },
      { name: t("embeds.runtime"), value: post.runtime, inline: true },
      { name: t("embeds.rating"), value: post.rating, inline: true }
    );
  if (post.backdropPath) {
    const backdropUrl = `${TMDB_IMAGES}/w1280${post.backdropPath}`;
    if (isValidUrl(backdropUrl)) embed.setImage(backdropUrl);
  }
  const message = { embeds: [embed] };
  if (linkable) message.components = [new ActionRowBuilder().addComponents(linkButton(t("buttons.watch_now"), url))];
  return message;
}
