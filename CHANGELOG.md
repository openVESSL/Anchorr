# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [2.0.2] - 2027-01-02

### Added

- **Japanese bot messages.** Choose 日本語 as the bot language in Settings. The dashboard itself is not translated yet. Thanks to @dopasum (#172).

### Fixed

- **Large season imports are one post again.** Episodes wait up to 10 minutes until Jellyfin has linked them to their series, instead of being posted one by one.
- **Specials are named correctly.** Season 0 is announced as "Specials" instead of "Season ?", and numbers such as S00E05 or S01E00 are no longer changed to 1.
- **Grouped posts show the year of the show.** They no longer show the year of a new season or "(?)". Without a year from Seerr, it is left out.
- **Season lists no longer repeat themselves.** "Season 2020: Season 2020" is now "Season 2020".

### Security

- Updated `ws` (high) and `semver` (moderate) to fix new denial of service advisories.

No configuration change is needed.

---

## [2.0.1] - 2026-12-03

### Fixed

- **Requests never run as the wrong Seerr user.** After a Seerr reset or a change of the Seerr address or API key, the saved guest account could belong to a real person, and requests from members without a linked account ran as that person. Anchorr now checks the guest account with Seerr before every request and creates it again when needed.
- **Members see Seerr problems as Seerr problems.** When Seerr is down or something else answers at its address, members without a linked account get "Seerr unreachable" instead of being asked to link their account.
- **Long notifications are posted again.** Long titles, overviews, director lists and episode lists are cut to Discord's limits instead of making Discord reject the whole notification.
- **The daily pick no longer posts every millisecond.** Intervals longer than about 24.8 days (35791 minutes) overflowed the timer. Such values are now refused, and the Daily pick page shows a stored value that is out of range as soon as it opens.
- **Logs no longer contain answers from Seerr and Discord.** Failed requests log Seerr's error message on one line instead of its whole answer, and loading the Seerr user list no longer logs that list.

### Security

- Updated `ws` to 8.23.1 (GHSA-37g9-w4hg-h9qr, high): automatic pong responses could exhaust memory.

### Changed

- The daily pick interval accepts whole minutes from 1 to 35791. A backup with a larger interval (1.x allowed up to 525600) is refused on restore; change that value in the backup file and restore it again.

---

## [2.0.0] - 2026-11-21

Anchorr 2.0 is a rebuild of the setup, the dashboard and how Anchorr talks to Jellyfin and Seerr. The bot's commands and messages work as before. Your configuration is upgraded automatically, and the config folder from 1.x is kept as `backup-1.x`.

### Upgrading from 1.6.x

**Before you update**

- Copy your config folder (`config.json` and the state files next to it) to another place. Anchorr makes its own backup on the first start (see below), but only a copy elsewhere also covers a lost volume.
- Running without Docker? Use Node.js 22.23.4, 24.22.1, 26.12.1 or newer, and run `npm run build` after `npm install`: it builds the new dashboard.

**What happens on the first start**

1. Anchorr copies your config folder to `backup-1.x` inside it. If the copy fails, Anchorr does not start, logs why and changes nothing.
2. It upgrades `config.json`. Your local account, linked members, channels and other settings stay; the TMDB and OMDb keys are removed.
3. The Overview shows a checklist of what changed and what still needs a look. Items tick themselves off once they are done, and "Done" hides the card.

To go back to 1.6.5: stop Anchorr, copy the files from `backup-1.x` back into the config folder, delete `backup-1.x` and run version 1.6.5.

**What you can remove**

- **The Jellyfin Webhook plugin destination.** Anchorr now watches Jellyfin directly and catches up on anything added while it was offline. Calls from the plugin are acknowledged and ignored, and the dashboard reminds you while they keep arriving. Uninstall the plugin if nothing else uses it.
- **TMDB and OMDb keys.** Search, details, ratings and the daily pick come from Seerr. The keys are removed from the configuration automatically; you can revoke them at TMDB and OMDb.
- **`JELLYFIN_POLLING_ENABLED`.** Watching Jellyfin is always on. `JELLYFIN_POLLING_INTERVAL` still works and now defaults to one minute.

**What to check after the update**

The Overview shows a checklist for these points after an upgrade from 1.x and ticks them off once they are done.

- **Jellyfin is linked with an API key.** Installs that only used the Webhook plugin have none and announce no new items until Jellyfin is linked on the Jellyfin page.
- **The Seerr user "Discord (Anchorr)".** Members without a linked account now request as this guest user, created automatically, instead of as the Seerr administrator. Set its quota and permissions in Seerr.
- **Auto-approve.** The switch now applies to that guest account only. Linked members follow their own Seerr permissions, so give them the Auto-Approve permission in Seerr if you relied on the switch to approve everyone.
- **Time zone (Docker).** The weekly roundup hour follows the container's time zone. Set `TZ`, for example `TZ=Europe/Berlin`. Unraid sets it for containers created from the template.
- **API keys in shared logs.** If you ever shared 1.x log files, rotate the Jellyfin and Seerr API keys: failed requests could write them into the logs (see Security).

The previous dashboard is still available at `/legacy` during the 2.0 series.

### Added

- **Guided setup.** Connect Jellyfin, Seerr and Discord in three steps by signing in with a Jellyfin administrator account. Anchorr creates its own Jellyfin API key and reads Seerr's key for you. Pasting keys still works.
- **Sign in with Jellyfin.** Jellyfin administrators can sign in to the dashboard with their Jellyfin account. The local account stays available.
- **New dashboard** with a sidebar, a status bar, all four Catppuccin flavors (Macchiato by default, each with a live preview in Settings) plus an accent color, and English, German, French and Swedish.
- **Discord setup checks the token**, fills in the bot id, builds the invite link with the right permissions and warns when Server Members Intent is off.
- **No plugin needed for notifications.** Anchorr checks Jellyfin for new items every minute (one small request) and catches up on anything added while it was offline. Like the plugin, items wait until Jellyfin has identified them.
- **Overview of what is happening**: the connected Jellyfin server and version, the Seerr version and request counts, the latest requests with approve and decline, and recent bot activity (notifications, requests from Discord, daily pick, weekly roundup).
- **Guest account for unlinked members**, so everyone in your server can request out of the box within limits you control in Seerr.
- Notifications use Jellyfin's runtime when Seerr has none, which is common for shows.
- `/api/overview`, `/api/requests/recent` and `/api/requests/:id/approve|decline` for the dashboard. Bot activity is kept in `activity.json` in the config folder (the last 200 events).
- `/api/status` reports the bot and Jellyfin connection, an old plugin still calling, and a reverse proxy without `TRUST_PROXY`.
- **Guided upgrade from 1.x.** Before upgrading a 1.x configuration, Anchorr backs up the whole config folder to `backup-1.x` and does not start if that fails. Afterwards the Overview shows a checklist of what changed and what still needs a look, and ticks items off once they are done.
- **Public Jellyfin address** ([#154](https://github.com/openVESSL/Anchorr/issues/154)). An optional address on the Jellyfin page, used only for links and images in Discord, so members outside your home network can open them. Anchorr keeps talking to Jellyfin through the connection address. When it is empty, links use the connection address as before.
- **"Now available" for requests made in Seerr** ([#107](https://github.com/openVESSL/Anchorr/issues/107)). Members with a linked account get the direct message also for titles they requested in Seerr itself, not only from Discord. Anchorr asks Seerr who requested a title when it is announced, and tells each request only once.
- **Mention requesters in the announcement** ([#137](https://github.com/openVESSL/Anchorr/pull/137)). An optional switch under Notifications tags whoever requested a title, from Discord or in Seerr with a linked account, in the post announcing it. Off by default. Thanks to @kylepitcock for the idea and the first version.
- **Configuration backup.** Settings can download `config.json` and restore it later or on another install. The install keeps its own sign-in secret and network settings, and the replaced file is kept as `config.before-restore.json`.

### Changed

- Metadata comes from Seerr: movies keep their IMDb rating, shows (which have no IMDb score in Seerr) show the TMDB score.
- Titles, overviews and genres in search, requests, notifications and the daily pick follow the bot language instead of always being English. TMDB falls back to English where a translation is missing.
- New-item posts, the "now available" DM, search and request results, buttons, the season picker, the daily pick and the bot's replies are translated into the bot language (English, German, French, Swedish). Before, only the weekly roundup and error messages were.
- The configuration lives in memory instead of process environment variables, and saving from the dashboard only accepts known settings.
- Smaller install: axios, lodash.debounce and node-cache were replaced by built-in Node.js features.
- The Docker image listens on all interfaces by default and builds the dashboard in its own stage.
- The compose file sets `TZ`, and the Unraid template links the Discord server, the readme and the license and has an optional `TRUST_PROXY` setting.

### Fixed

- `/search` and `/request` answer with an error when Seerr is unreachable instead of staying on "thinking".
- A request that Seerr accepted is confirmed even if showing the result fails, instead of being reported as failed.
- Discord errors are no longer shown to members as Seerr errors.
- The tag picker for shows only lists Sonarr tags. A Radarr tag picked for a show used to be dropped from the request.
- Picking tags for a show without chosen seasons no longer treats it as a movie.
- Requests from the daily pick use the anime server and quality profile for anime, and ask for a show's seasons explicitly, the same as `/request`.
- Announcement channels can be picked for posts, not only plain text channels.
- Turning the daily pick on or changing its channel or interval takes effect at once, and stopping the bot also stops it.
- The "Detailed logs" switch takes effect at once instead of after a restart.
- Starting or restarting the bot quickly no longer leaves a second bot connected, which caused double replies.
- Each new item no longer fetches the list of Jellyfin libraries again.
- Test notifications from the dashboard are no longer stored in the notification history.
- A plain `docker run` without `BIND_HOST` now reaches the dashboard through the published port.
- Test notifications from the dashboard no longer send the "now available" message to members who really requested that title, and no longer clear their request.
- Saving settings while `config.json` cannot be read (for example after a hand edit with a typo) no longer replaces it with an almost empty file. Nothing is saved and the dashboard says why.
- Setup says when Seerr has not finished its own setup yet, instead of "Could not reach Seerr at this address". A fresh install no longer logs that its config was upgraded.

### Security

- A linked member whose Seerr user id is empty or not a number requests as the guest account. Seerr would otherwise run such a request as its administrator.
- Requests from Discord no longer bypass Seerr approvals, quotas or permission checks, and members can no longer pick a 4K server or quality profile Seerr would not allow them.
- Until setup is done, only the Jellyfin step is open without signing in. The local account can only be added from a signed-in session.
- Failed HTTP requests no longer write API keys (`X-Api-Key`, `Authorization`) into the log files.
- Calls to Jellyfin, Seerr and Discord follow redirects only to the same address or from http to https on the same host, so a redirect can never carry the API key to another server, port or plain-http address.
- Settings saved from the dashboard can no longer set arbitrary environment variables such as `NODE_TLS_REJECT_UNAUTHORIZED`.
- Failed sign-ins lock per address and username, so nobody can lock the administrator out from elsewhere.
- Signing out is remembered across restarts.
- The public health check no longer reveals the version or bot name.
- The Jellyfin API key is sent in a header instead of the WebSocket URL.
- The dashboard loads nothing from other origins and allows no inline scripts.
- Docker images built from a working copy no longer pick up local files such as `logs/`, `config/` or `.env`, and the dashboard and dependencies are always the ones built inside the image.
- In the Docker image the application files are read-only for the app user; the config directory is created with private permissions on native installs.

### Removed

- TMDB and OMDb integration, the Jellyfin library seed and daily prune scans, and the `/api/seed/reset` endpoint.

---

## [1.6.5] - 2026-11-15

> **⚠️ Behaviour change for role lists:** If you use a role allowlist or blocklist, the bot can no longer be used via DM, since roles only exist on your server. Without role lists, nothing changes.

### ✨ Added

- **Season picker for `/request`** ([#138](https://github.com/openVESSL/Anchorr/pull/138)): Requesting a TV show now lets you pick seasons instead of requesting all of them at once. A chosen server or quality profile carries over. Thanks to @kylepitcock.

### 🔒 Security

- **Role lists now apply everywhere** ([#141](https://github.com/openVESSL/Anchorr/pull/141)): Buttons, select menus, autocomplete, DMs and other servers could bypass the role allowlist and blocklist. They are now checked for every interaction.
- **Invalid role lists block instead of allowing everyone** ([#142](https://github.com/openVESSL/Anchorr/pull/142)): A broken role list in `config.json` now denies role-restricted commands and logs the problem once.

### 🐛 Fixed

- **Permission denied replies are now translated** and say when a command has to be used on the server instead of in a DM.
- **Private mode replies are ready for future discord.js versions**, and the `ephemeral` deprecation warning is gone from the logs.

---

## [1.6.4] - 2026-11-14

### 🔒 Security

- **Dependencies updated** to clear new advisories in undici, joi, qs, body-parser and follow-redirects, including a TLS certificate validation bypass in undici.

No configuration change is needed.

---

## [1.6.3] - 2026-10-23

> **⚠️ Security update, upgrading is strongly recommended.** Previous Docker images run on Node.js 18, which is affected by CVE-2026-111497 (possible remote code execution via Brotli) and will not receive a fix. This release switches the image to Node.js 22. Running without Docker? Use Node.js 22 (22.23.4 or later), 24 (24.22.1 or later) or 26 (26.12.1 or later).

### 🐛 Fixed

- **DMs and channel announcements are now independent** ([#134](https://github.com/openVESSL/Anchorr/issues/134)): Turning off a channel announcement no longer also disables "Send PM when request is available". New "Announce new movies/series in channel" checkboxes control channel posts on their own.
- **Season and episode notifications showed the wrong artwork** ([#126](https://github.com/openVESSL/Anchorr/issues/126)): They now use the parent series, which also fixes "Send PM when request is available" for seasons and episodes. Thanks to @Lurk390.
- **Smarter duplicate protection for series**: Quality upgrades no longer re-announce episodes or seasons, while new episodes of a known show still get announced.

### 🔒 Security

- **Docker image now runs on Node.js 22** instead of the end-of-life Node.js 18, which fixes CVE-2026-111497 (Brotli, possible remote code execution).
- **Coloris color picker pinned to `v0.25.0` with Subresource Integrity** instead of loading `@latest` from the CDN.
- **Dependencies updated** to clear all known advisories (including undici, joi, axios, proxy-addr and follow-redirects).

No configuration change is needed.

---

## [1.6.2] - 2026-09-23

### 🐛 Fixed

- **`/search` and `/request` failed when `SEERR_URL` was not publicly resolvable** ([#130](https://github.com/openVESSL/Anchorr/issues/130)): Discord rejects embed links whose hostname has no dot, such as a Docker Compose service name (`http://seerr:5055`) or `localhost`. The link is now omitted instead of failing the reply, and the cause is logged once.
- **Jellyfin notifications failed with a container-internal `JELLYFIN_BASE_URL`**: The item link and the "Watch Now" button hit the same rejection, which made the whole notification fail. Those links are now dropped the same way.

No configuration change is needed. Affected embeds simply have no clickable link.

---

## [1.6.1] - 2026-09-11

### 🐛 Fixed

- **Jellyfin 12 compatibility**: Jellyfin 12.0 disables legacy authorization by default, and its migration turns it off on existing installs as well. Anchorr authenticated exclusively via the now-disabled `X-MediaBrowser-Token` header and `api_key` query parameter, so every Jellyfin request failed with `401` after upgrading: no notifications, no library list in the dashboard, no WebSocket connection. All Jellyfin calls now use the standard `Authorization: MediaBrowser` header, and the WebSocket handshake uses the `ApiKey` query parameter. Both are accepted by Jellyfin 10.10.x and 12.x, so older servers keep working and no configuration change is needed.
- **Invalid Jellyfin API key now reported directly**: A missing or malformed API key previously produced a valid-looking request that Jellyfin answered with a generic `401`, making a config mistake indistinguishable from a server problem. The key is now validated before the request and the actual reason is logged.
- **Jellyfin WebSocket auth failures are no longer silent**: A rejected API key surfaced only as a generic transport error inside an endless reconnect loop. Authorization rejections now log the real cause.

### 🔒 Security

- **Jellyfin auth header no longer written to log files**: Passing a raw axios error to the logger serialized the request configuration, including the `Authorization` header, into `logs/combined-*.log` and `logs/error-*.log` in cleartext. The affected Jellyfin code paths now log only the error message. Existing log files are not rewritten. If you have been running Anchorr with debug logs retained, rotate or delete `logs/` and regenerate your Jellyfin API key.

---

## [1.6.0] - 2026-09-02

### ✨ Added

- **Weekly Roundup**: Optional scheduled Discord post that summarizes new Jellyfin content from the last 7 days. Disabled by default. Configurable via the dashboard (channel, weekday, hour, embed color). The roundup groups items by library and collapses episodes of the same series into one line (e.g. _"My Show — Seasons 1 & 2 (12 episodes)"_). Item titles link directly to Jellyfin. An hourly scheduler tick plus a persisted post timestamp (`config/dedup-roundup-state.json`) makes the post idempotent across Docker restarts. Sonarr/Radarr quality upgrades are filtered out via a stable-identity first-seen map (`config/dedup-roundup-first-seen.json`) so a re-imported file does not show up as "new".
- **Weekly Roundup role mention**: Optionally ping a Discord role when the roundup posts. Pick the role from a dropdown in the dashboard; leave it on "No role mention" to post silently. The test button never pings the role.
- **Weekly Roundup limit disclosure**: The embed states its own limits in the footer, with separate notes for library names that could not be resolved, sections trimmed to Discord's 25-field cap, and a window cut short by the per-library item cap. Previously these cases silently produced an incomplete roundup.
- **Library seed scan**: On first boot, Anchorr now scans your entire Jellyfin library and records everything that already exists, so pre-existing content never triggers a "new item" Discord notification.
- **Daily prune scan**: A background job runs once per day to remove records for items that have been deleted from Jellyfin, keeping internal state from growing unbounded.
- **"Re-Seed Library" button**: A new button in the Jellyfin settings section lets you manually re-run the library seed scan, e.g. after reorganizing your library.
- **Separate overview toggle for episodes**: The embed overview setting is now split into two independent options, one for movies and series and one for episodes. Episode summaries can be disabled on their own to avoid spoilers for shows you haven't caught up on. Both options are on by default and configurable via the dashboard under "Embed Options". The previous `EMBED_SHOW_OVERVIEW` setting has been replaced and is migrated automatically to both new options on first start after upgrading; no action needed.

### 🐛 Fixed

- **Quota error now shown to users**: When a `/request` hits a Jellyseerr quota limit, the bot now shows the specific reason (e.g. "Series Quota exceeded.") instead of a generic "An error occurred." message. Applies to the `/request` command, the request button, and the daily pick request button.
- **Seerr v3.3.0+ user sync compatibility**: Jellyseerr v3.3.0 changed the user notification settings field from `discordId` (string) to `discordIds` (array). Auto-Map and Sync with Seerr now handle both formats correctly.

### 🛡️ Config & State Persistence

- **Atomic config writes**: `config.json` is now written to a temp file and renamed into place, so a crash or a full disk during a save can no longer leave a truncated config behind. The temp file gets its permissions set before the rename, so a leftover `.tmp` cannot carry loose permissions onto the real file.
- **No silent config replacement**: `updateConfig` refuses to write when an existing `config.json` is present but unreadable, instead of overwriting it with a partial config built from defaults.
- **Failed state flushes are no longer treated as success**: `PersistentMap` now reports whether state actually reached disk. A failed flush no longer lets the library seeder mark the library as seeded, which would otherwise skip the seed on the next boot and re-announce the entire library to Discord.
- **Unreadable dedup files are no longer overwritten**: If a `config/dedup-*.json` file cannot be read at startup, flushing is blocked instead of replacing the file with empty in-memory state.

### 🔒 Security

- **form-data bumped to 4.0.6** (GHSA-hmw2-7cc7-3qxx): Resolves a prototype pollution vulnerability in a transitive dependency.
- **undici pinned to ^6.26.1** (GHSA-p88m-4jfj-68fv, GHSA-vxpw-j846-p89q, GHSA-35p6-xmwp-9g52, GHSA-g8m3-5g58-fq7m): Resolves four vulnerabilities in a transitive dependency.
- **axios bumped to 1.19.0**: Resolves high-severity CVEs in the HTTP client used for all Jellyfin, Jellyseerr, Radarr, Sonarr, TMDB and OMDb calls.
- **body-parser pinned to ^1.20.6** and **joi bumped to 18.2.1**: Clears the remaining `npm audit` findings.

### 📝 Known Issues

- **Season-level dedup key**: `buildIdentityKey()` uses an item's own TMDB id as the series identity for seasons and episodes. Episode dedup is unaffected in practice, since episode TMDB ids are unique. Only season-granularity suppression is affected. Tracked in [#126](../../issues/126) and scheduled for 1.6.1, because the fix changes the key format and needs a startup migration.

---

## [1.5.5] - 2026-06-14

### 🌍 Added

- **French translation (`fr`)**: Anchorr is now fully translated into French, covering all bot messages and UI text.

### 🐛 Fixed

- **Autocomplete timeouts on movie/show search**: Per-item TMDB detail lookups during autocomplete could push the response past Discord's 3-second interaction window, causing the suggestion list to fail to appear. These per-item lookups are now skipped during autocomplete.

---

## [1.5.4] - 2026-04-26

### 🐛 Fixed

- **Sonarr/Radarr quality upgrades no longer trigger duplicate "new content" Discord notifications.** When Sonarr or Radarr replaced an existing file with a higher-quality release, Jellyfin assigned a new internal `ItemId` to the re-imported file. Anchorr's dedup keyed off that ItemId and treated the upgrade as a brand-new item. The dedup layer now keys items by a stable identity (TMDB ID + season/episode for shows, TMDB ID for movies) that survives file replacement. Dedup window extended to 7 days to cover typical upgrade cycles.
- **Dedup state survives container restarts.** Previously the in-memory dedup maps were wiped on every restart, so the next poll/WebSocket reconnect would re-notify everything in the recently-added window. State is now persisted to `config/dedup-*.json` and reloaded on startup, with expired entries dropped automatically.

---

## [1.5.3] - 2026-04-20

### 🔒 Security

- **Pin `follow-redirects` to `^1.16.0`** (GHSA-r4q5-vmmm-2653): Versions `<= 1.15.11` only strip `authorization`, `proxy-authorization`, and `cookie` headers on cross-domain redirects, so custom auth headers (`X-Api-Key` for Jellyseerr, `X-MediaBrowser-Token` for Jellyfin) would have leaked to the redirect target. Exploitability in Anchorr is low — the affected hosts are user-configured self-hosted services — but the patched version strips custom auth headers on cross-domain redirect by default. Pinned via `overrides` in `package.json` since `follow-redirects` is a transitive dependency of `axios`.

### 🐛 Fixed

- **Missing backdrop image on single-episode Discord notifications**: When Jellyfin sent an episode webhook, the TMDB lookup used the episode's own TMDB ID (not the series'), which typically returned no data. The fallback then tried to load a backdrop from the episode item in Jellyfin — but episodes don't carry their own backdrop image, only the parent series does. The notification was rendered with a blank image. Episode notifications now fall back to the parent series' backdrop (`Items/{SeriesId}/Images/Backdrop`) when TMDB data isn't available, matching the visual consistency of movie and series notifications.

---

## [1.5.2] - 2026-04-17

### 🐛 Fixed

- **Dashboard save broken for library notification mapping**: Saving the Jellyfin library-to-channel mapping failed with `does not match any of the allowed types` after the per-library anime toggle was added. The Joi validator only accepted the legacy `{ libraryId: channelId }` shape and rejected the current `{ libraryId: { channel, isAnime } }` shape, so the mapping never persisted and per-library notifications fell back to the default channel
- **Config startup crash**: A corrupted or malformed `USER_MAPPINGS` value in `config.json` no longer crashes the app on startup — the migration step is now skipped with a clear error log instead
- **Config volume detection**: When `/config` exists but is not writable, a warning is now logged showing the exact reason (`EACCES`, `EROFS`, etc.) so Docker users understand why the fallback path is used
- **Bot start failure HTTP status**: The `/api/config` endpoint now returns HTTP 500 (instead of 200) when the bot fails to auto-start after config save, allowing the dashboard to correctly surface the error
- **ROLE_ALLOWLIST / ROLE_BLOCKLIST parse failure**: A malformed role list in config now logs at `error` level (previously `warn`) with an explicit note that enforcement is disabled — avoids silently granting access to all users
- **Discord command registration failure**: When global command registration fails and no `GUILD_ID` is set, the error is now logged at `error` level with the failure reason, making it clear that slash commands may not appear
- **Pending requests corruption**: If the pending-requests state file on disk is unreadable, the corrupted file is renamed to a timestamped backup before starting fresh — prevents repeated parse failures on restart
- **TMDB strategy failures**: Failed random-pick strategies, detail enrichment, and trending fetch now log at `warn` level instead of failing silently — operators can see when TMDB is returning errors (rate limit, bad key, etc.)
- **Log route fallback**: When the log directory cannot be enumerated (e.g. permission issue), the fallback to the default log path is now logged as a warning instead of silently applied
- **deferReply failure feedback**: When deferring a Discord interaction fails, the bot now attempts a direct ephemeral reply so the user sees an error message instead of Discord's generic "interaction failed" screen

### 🌍 Internationalization

- **Dashboard toast messages translated**: All previously hardcoded English status and error messages in the web dashboard are now routed through the i18n system. Affected messages include copy confirmations, mapping add/remove feedback, connection validation warnings, user lookup failures, auto-map/sync previews, bot control errors, and more — 22 strings in total
- **New locale keys** added to all supported languages (en, de, sv) and the translation template: `errors.fetch_config`, `errors.autostart_check`, `errors.no_webhook_secret`, `errors.copy_url_failed`, `errors.jellyfin_url_required`, `errors.jellyfin_api_key_required`, `errors.mapping_refresh_failed`, `errors.discord_user_lookup_failed`, `errors.automap_preview_failed`, `errors.sync_preview_failed`, `errors.refresh_users_failed`, `errors.bot_control_failed`, `errors.remove_mapping_failed`, `errors.save_mappings_failed`, `errors.remove_mappings_failed`, `errors.language_load_failed`, `success.webhook_secret_copied`, `success.webhook_url_copied`, `user_mapping.mapping_removed`, `user_mapping.mapping_added`, `user_mapping.no_mappings_selected`, `user_mapping.select_users`

---

## [1.5.1] - 2026-04-16

### 🔒 Security

- **Fix credential exfiltration via SSRF in config-test endpoints** (GHSA-ph98-5xm3-37w3): The `POST /test-seerr`, `/seerr/quality-profiles`, `/seerr/servers`, and `POST /jellyfin-libraries` endpoints would forward the real stored API key to any URL supplied by an authenticated user. The real key is now only substituted when the submitted URL's host matches the currently configured server host — if they differ, the request is rejected with 403. Thanks to [@whoopsi-daisy](https://github.com/whoopsi-daisy) for the responsible disclosure.

---

## [1.5.0] - 2026-04-14

### ✨ Added

- **Anime quality profiles & server selection**: Separate default quality profiles and Radarr/Sonarr servers can now be configured for anime content (both TV series and movies). Anime is detected automatically via TMDB metadata (Animation genre + Japanese origin). If no anime-specific config is set, the standard movie/TV defaults are used — existing setups are unaffected
- **Jellyseerr `isAnime` flag**: When anime content is detected, the `isAnime: true` flag is included in the Jellyseerr request payload, allowing Jellyseerr to route to its anime-configured instance
- **Anime library toggle**: Each library row in the Jellyfin notification mapping UI now has a compact checkbox to manually mark it as an anime library. This is explicit and works regardless of library naming. When flagged, the `isAnime` flag is passed through to all notification paths (webhook, poller, WebSocket) — independent of TMDB metadata detection
- **CI: npm audit gate**: A new `audit` job runs `npm audit --audit-level=high` before the Docker build — vulnerable dependencies now block the pipeline

### 🐛 Fixed

- **Jellyfin library matching**: Libraries with `null` or `mixed` CollectionType no longer get incorrectly skipped during notification path matching
- **Docker config volume permissions**: Added entrypoint script to fix ownership on first run, preventing write failures for the non-root container user
- **Seerr error messages**: Request failures now surface specific messages (auth errors, server errors, connection refused) instead of generic "An error occurred"
- **Seerr `checkMediaStatus` error handling**: Network and 5xx errors are now propagated instead of silently returning `{ exists: false }`
- **Silent failures in dashboard**: Previously empty or unchecked `catch` blocks in the web dashboard now log errors at the appropriate level (`console.error`/`console.warn`/`console.debug`). Affected paths include bot status polling, logout, guild/channel loading, role loading, connection status checks, webhook secret loading, and localStorage cache access
- **Legacy library config migration**: The `JELLYFIN_NOTIFICATION_LIBRARIES` config is now parsed consistently across all notification paths. Legacy array format (`["libId1", "libId2"]`) and legacy string-value format (`{ libId: "channelId" }`) are both migrated transparently to the new object format (`{ libId: { channel, isAnime } }`) at read time

### 🏗️ Code Quality

- **Shared library resolver**: All three notification sources (webhook, poller, WebSocket) now go through shared `getLibraryChannels()`, `resolveTargetChannel()`, and `getLibraryAnimeFlag()` functions in `jellyfin/libraryResolver.js`, eliminating duplicated inline logic

### 🗑️ Removed

- **Legacy `.env` migration**: The automatic `.env` → `config.json` migration has been removed. If a `.env` file is detected, a warning is logged pointing to the web dashboard

---

## [1.4.9] - 2026-04-03

### 🔒 Security

- **Content-Security-Policy header added**: The dashboard now sends a `Content-Security-Policy` header restricting scripts to `'self'` and `cdn.jsdelivr.net`, styles to `'self'`, `cdnjs.cloudflare.com`, and `cdn.jsdelivr.net`, and blocking all plugins (`object-src 'none'`). Inline `<script>` and `<style>` blocks in `index.html` have been moved to `script.js` and `style.css` respectively so no `'unsafe-inline'` is needed
- **Dockerfile: container no longer runs as root**: `USER app` is now active. The non-root `app` user was already created and the app directory already chowned — the directive was previously commented out. **Migration required for existing installs** — see below
- **Cookie Secure flag no longer bypassable via spoofed header**: The `auth_token` cookie's `Secure` flag was set based on `req.secure || req.headers["x-forwarded-proto"] === "https"`, allowing any client to fake HTTPS over plain HTTP by sending the header. It now uses only `req.secure`, which Express derives correctly when `TRUST_PROXY` is configured
- **Dependencies updated**: `npm audit fix` resolved all known CVEs in transitive dependencies

### ⬆️ Migration

#### Non-root Docker container

The container now runs as a non-root user (`app`). If your host-side config directory was created by a previous (root-running) container, it will be owned by `root` and the container will fail to write `config.json`.

**Fix:**

```bash
# Run this on the Docker host before restarting the container
chmod 777 ./config
```

On **Unraid**: open the share settings for your appdata path and set permissions to `777`, or run the above from the terminal.

---

## [1.4.8] - 2026-04-02

### ✨ Added

- **Auto-Map from Seerr**: New button in the User Mapping section that detects Seerr users who have linked their Discord account and lets you map them in one click. Shows a preview with checkboxes before saving — Discord usernames are resolved automatically via the bot if it's running. A companion **Sync with Seerr** button checks existing mappings against Seerr and surfaces any that are stale (Discord unlinked, ID changed, or Seerr user deleted) so they can be removed in bulk

### 🔒 Security

- **Discord token fragment no longer logged**: Debug log in `loadConfig()` previously emitted the first 6 characters of the Discord bot token — now logs `SET` / `UNDEFINED` only
- **Webhook debug log no longer dumps full payload**: Debug log on incoming webhook requests now only emits `ItemType`, `ItemId`, and `Name` instead of the raw payload (which could include internal server paths and URLs)
- **XSS: log viewer timestamp and level fields now escaped**: `timestamp` and `level` fields in the dashboard log viewer were inserted into HTML without escaping — both are now passed through `escapeHtml()`
- **XSS: Jellyfin library name and ID now escaped**: Library names and IDs from the Jellyfin API were inserted raw into the library selection UI — both are now escaped before rendering
- **XSS: role color validated before use in style attribute**: The Discord role color value is now validated against a strict hex color pattern (`/^#[0-9a-fA-F]{6}$/`) before being inserted into a CSS `style` attribute

### 🐛 Fixed

- **Bot crashes after a few days**: An unhandled promise rejection (e.g. from a Discord API blip or rate limit) was calling `process.exit(1)`, killing the entire process. Unhandled rejections are now logged as errors without terminating the bot
- **User mapping dropdown missing offline/uncached members**: `guild.members.fetch()` was capped at 1000 and Discord only returns members who are cached — users who are offline or in large servers would not appear. The cap has been removed and a manual Discord User ID input field has been added as a fallback for users who still don't show up in the list. When a manual ID is entered, the bot resolves the username via the Discord API so the mapping list shows a proper name instead of a raw ID

---

## [1.4.7] - 2026-03-28

### 🐛 Fixed

- **Library channel mapping broken when using per-library Discord channels**: The config UI was saving `item.Id` (undefined on VirtualFolder objects) as the library key in `JELLYFIN_NOTIFICATION_LIBRARIES`. Jellyfin's `/Library/VirtualFolders` endpoint returns `ItemId`, not `Id`, so all channel lookups silently failed and notifications were either skipped or always routed to the default channel
- **Channel mapping mismatch for Jellyfin webhook source**: Jellyfin webhook payloads may send `CollectionId` as `LibraryId`, while the config stores `VirtualFolder ItemId` as the key. Added a resolution step so webhook-sourced library IDs are correctly mapped before the channel lookup
- **Poller library fallback broken**: `findLibraryId` was called with `libraryIds` (a `Set`) instead of the required `Map<id, libraryObject>`, causing the traversal fallback to always return `undefined`
- **Seerr users not loading in User Mapping UI**: `response.data.results` assumed a paginated response, but some Seerr variants return a plain array — fixed to handle both formats
- **Wrong timeout constant in `checkMediaStatus`**: Used `TIMEOUTS.TMDB_API` instead of `TIMEOUTS.SEERR_API` for a Seerr API call (both are 8000ms, so no behavioral difference, but now correctly named)
- **`JELLYFIN_BASE_URL` typo in library route**: `GET /jellyfin/libraries` was reading `process.env.JELLYFIN_URL` (undefined) instead of `JELLYFIN_BASE_URL`, always returning 400
- **Dashboard version never displayed**: `import ... with { type: "json" }` syntax requires Node 20.10+ but the Docker image runs Node 18. Switched to `createRequire` so the version is correctly loaded and returned by `/api/health`

### 🏗️ Code Quality

- **Removed dead code from discarded Seerr webhook feature**: `fetchRootFolders`, its module-level cache variables, and `CACHE_TTL.ROOT_FOLDERS` were never called anywhere and have been removed
- **`EMBED_COLOR_SEASON` added to config template**: The season embed color was read from env but missing from `lib/config.js`, making it non-configurable via the dashboard

---

## [1.4.6] - 2026-03-25

### 🔒 Security

- **Web dashboard binds to localhost by default**: Bare-metal installs now bind to `127.0.0.1` instead of all interfaces. Set `BIND_HOST=0.0.0.0` if you need external access (Docker Compose does this automatically)
- **Rate limiting**: `/start-bot`, `/stop-bot`, and `/auth/check` are now rate-limited
- **SSRF hardening**: All URLs passed to axios are now constructed via `URL` object pathname manipulation instead of string interpolation
- **Translation sanitizer**: Rewritten with a DOM-based allowlist parser, closing several XSS bypass vectors
- **Misc**: Partial API key no longer logged; request payload logging removed; TMDB IDs validated as integers; GitHub Actions workflow permissions scoped to least-privilege

### 🚀 Added

- **Series poster and episode overview in single-episode notifications**: Jellyfin webhook notifications for individual episodes now show the series poster and episode overview instead of generic placeholders

### ⚠️ Migration Notes

**Docker Compose users:** Add `BIND_HOST=0.0.0.0` to your `environment:` section. If you use the included `docker-compose.yml`, no action needed.

---

## [1.4.5] - 2026-03-21

### 🐛 Fixed

- **Trust proxy validation error**: `TRUST_PROXY=true` now sets `trust proxy` to `1` (hop count) instead of `true` (boolean), resolving `ERR_ERL_PERMISSIVE_TRUST_PROXY` from express-rate-limit v7+ when running behind a reverse proxy like Traefik
- **Docker healthcheck**: Default `docker-compose.yml` healthcheck was hitting `/api/config` (auth-gated, always 401) instead of `/api/health` (public). Fixed to use the correct endpoint

### 🏗️ Code Quality

- **SRP refactor**: `app.js` split into focused modules under `routes/`, `bot/`, `jellyfin/`, and `utils/` — no behavior changes, improves maintainability and testability

---

## [1.4.3] - 2026-03-16

### 🔒 Security

- **Login brute-force protection** (ref [#80](../../issues/80)): Account locked for 10 minutes after 5 consecutive failed login attempts per username (HTTP 429 with seconds remaining). Progressive 300ms-per-attempt response delay (capped at 4 s) slows automated tools. bcrypt always runs even for unknown usernames to prevent user enumeration via timing. Existing IP-based rate limit (20 req / 15 min) remains as a first layer
- **XSS fix — user mapping remove button**: `discordUserId` is now escaped with `escapeHtml()` before being placed in the `onclick` attribute, and validated against Discord snowflake format (17–19 digits). Fixes stored XSS where a crafted Discord user ID could inject arbitrary JS into any admin's browser on page load

### 🐛 Fixed

- **Jellyfin webhook Content-Type**: `express.json()` was silently dropping Jellyfin webhook bodies because Jellyfin sends `Content-Type: text/plain`. The endpoint now uses `express.json({ type: "*/*" })` to accept any content type
- **Webhook debounce error no longer blocks a series**: A failed Discord send previously left a `level: -1` temp marker in `sentNotifications`, blocking all future webhooks for that series for up to 24 hours. The marker is now deleted immediately on error, and the orphaned-marker cleanup timeout is reduced from 24 h to 5 min
- **Empty channel no longer crashes the webhook handler**: When no Discord channel is configured for a library, the handler now logs a clear config error and returns cleanly instead of throwing a cryptic Discord API exception

### 🚀 Improvements

- **Seerr rebrand**: All `JELLYSEERR_*` config keys renamed to `SEERR_*`. Existing `config.json` is migrated automatically on first boot. If you have `JELLYSEERR_*` set as environment variables outside of `config.json`, rename them manually
- **Pending DM requests survive restarts**: `pendingRequests` is persisted to `pending-requests.json` (next to `config.json`, mode 0600) on every write and loaded on bot startup — users who requested media via `/request` now receive their DM notification even if the bot was restarted before the media became available
- **Webhook secret visible on page load**: The webhook secret field in the dashboard is now populated automatically on load so the value is immediately visible and copyable without digging through the config
- **Better webhook error logs**: Errors and warnings in the webhook handler now include `ItemType` and `Name` for easier debugging without parsing the raw payload

### 🏗️ Code Quality

- Fix timer leak in `auth.js`: previous cleanup timer is cancelled before a new one is scheduled, preventing unbounded `setTimeout` handle accumulation under sustained login attacks
- Remove redundant `Map.get` call in the login handler immediately after `recordFailure`
- `/api/webhook-secret` returns the in-memory `WEBHOOK_SECRET` constant instead of calling `readConfig()` on every request
- Copy-secret button reads from the already-populated input field instead of making a second fetch to `/api/webhook-secret`

---

## [1.4.2] - 2026-03-15

### 🔒 Security

This release addresses two stored XSS vulnerabilities reported by [@xdnewlun1](https://github.com/xdnewlun1) and [@Rex50527](https://github.com/Rex50527).

**GHSA-qpmq-6wjc-w28q — Stored XSS via Discord member display names** (reported by [@xdnewlun1](https://github.com/xdnewlun1))
The Discord member dropdown was built using `innerHTML` with unsanitized display names fetched from the Discord API. A Discord user whose display name contained HTML or JavaScript could inject scripts that executed in the dashboard context, targeting any admin viewing the user-mapping page.

**GHSA-6mg4-788h-7g9g — Stored XSS via Seerr usernames** (reported by [@Rex50527](https://github.com/Rex50527))
Seerr usernames retrieved from the API were injected into the dashboard via `innerHTML` without sanitization. A Seerr account with a crafted username could inject scripts that executed when an admin loaded the user-mapping page.

- **DOM API rewrite for member dropdown**: The Discord member selector now builds list items using `createElement` / `textContent` instead of `innerHTML`. Display names and avatar URLs are treated as data, not markup
- **Avatar URL validation**: Avatar URLs are validated against a strict pattern (`cdn.discordapp.com`) before being set as `img.src`, preventing javascript: URI injection via crafted avatar payloads
- **i18n translation sanitization**: `sanitizeTranslationHtml()` strips `<script>` tags, event-handler attributes (`on*`), and `javascript:` URLs from locale strings before they are injected via `innerHTML`, while preserving safe markup (`<strong>`, `<code>`, etc.)
- **Config sanitization**: Sensitive fields (`DISCORD_TOKEN`, API keys, secrets) are masked before the config object is sent to the browser. The server detects masked placeholders on save and substitutes the real stored values, preventing credential loss
- **JWT token revocation**: Issued tokens now carry a `jti` (JWT ID) claim. Logout registers the JTI in an in-memory revocation set with auto-cleanup after expiry, so stolen session cookies are invalidated immediately on logout
- **Security response headers**: Added `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `X-XSS-Protection: 1; mode=block`, and `Referrer-Policy: strict-origin-when-cross-origin` to all responses
- **Auth endpoint rate limiting**: Login and register routes are now rate-limited to 20 requests per 15 minutes per IP, mitigating brute-force attacks

### 🚀 Improvements

- **Dynamic version display**: The dashboard footer and About section now show the live application version fetched from the server, keeping the displayed version in sync with each release without manual HTML edits

---

## [1.4.1] - 2026-03-14

### ℹ️ Important

- **Breaking Change — Webhook secret required**: The `/jellyfin-webhook` endpoint now requires an `X-Webhook-Secret` header on every request. Existing Jellyfin webhook configurations without this header will receive `401 Unauthorized` and stop delivering notifications. See the migration guide below.
- **Breaking Change — Switch to Generic Destination required**: Jellyfin does not support custom HTTP headers for the **Discord Destination** type. Since Anchorr now requires an `X-Webhook-Secret` header on every request, the Discord Destination can no longer be used. You must delete your existing Discord Destination and recreate it as a **Generic Destination** — otherwise the header cannot be set and all webhook deliveries will be rejected with `401 Unauthorized`.

### 🔒 Security

This release addresses a critical security vulnerability reported by [@whoopsi-daisy](https://github.com/whoopsi-daisy).

Anchorr's `/jellyfin-webhook` endpoint accepted arbitrary POST requests without verifying the sender or the structure of the payload. The handler forwarded several fields from the webhook body directly into the internal job runner pipeline, where they were later interpolated into a command string executed through a shell context. Because the values were not sanitized or escaped, a specially crafted payload could terminate the expected argument sequence and inject additional shell tokens — allowing arbitrary command execution under the privileges of the Anchorr process.

- **Webhook Secret Authentication**: The `/jellyfin-webhook` endpoint now requires a shared secret sent as the `X-Webhook-Secret` HTTP header. Requests without a valid secret are rejected with `401 Unauthorized`. The secret is auto-generated on first start and displayed in the dashboard with a copy button and setup instructions
- **Webhook Rate Limiting**: Added rate limiter (60 requests/minute per IP) to the webhook endpoint to prevent notification flooding and DoS
- **Timing-Safe Secret Comparison**: Webhook secret verification uses `crypto.timingSafeEqual` to prevent timing-based secret extraction attacks
- **URL Injection Prevention**: `buildJellyfinUrl` now always uses the configured `JELLYFIN_BASE_URL` instead of the webhook-provided `ServerUrl`, preventing URL injection via poisoned Jellyfin metadata
- **Removed Credential Debug Logs**: Debug statements that logged a prefix of the Discord token to disk have been removed
- **Base64-Encoded Secrets at Rest**: Sensitive fields (`DISCORD_TOKEN`, `JWT_SECRET`, `WEBHOOK_SECRET`, `SEERR_API_KEY`, `JELLYFIN_API_KEY`, `TMDB_API_KEY`, `OMDB_API_KEY`) are now stored base64-encoded in `config.json`. Values are decoded transparently on read and re-encoded on every save. Existing plain-text configs are migrated automatically on next save

### 🏗️ Code Quality

- **Config Validation on Startup**: Config is now validated against the Joi schema on startup, logging warnings for any malformed fields

### 📚 Documentation

- **Public Hosting Warning**: Added `⚠️ Security Notice` section to README warning against exposing Anchorr to the public internet and recommending VPN use for remote access
- **Webhook Setup Guide**: Updated Jellyfin plugin setup instructions in both the dashboard and README to include the `X-Webhook-Secret` header configuration step and Generic Destination requirement

### 🚀 Migration Guide for Users

If upgrading from v1.4.0:

1. Start Anchorr — a `WEBHOOK_SECRET` is auto-generated and saved on first startup
2. Open the dashboard → **Jellyfin Notifications** section → copy the **Webhook Secret**
3. In your Jellyfin webhook plugin, **delete your existing Discord Destination** and create a new **Generic Destination** with the same Webhook URL
4. Scroll down to the **Headers** section, click **Add Header**, set the name to `X-Webhook-Secret` and paste the secret as the value
5. Save. Notifications will resume immediately

---

## [1.4.0] - 2026-02-11

### ✨ Added

- **Multi-Season Selection UI**: Enhanced season selection for TV shows with more than 25 seasons by implementing multiple cascading select menus, overcoming Discord's 25-option limit per select menu. Users can now seamlessly select seasons from shows with extensive episode lists (e.g., One Piece, Pokémon)
- **Discord Threads Support**: Added support for mapping Discord threads as notification channels. You can now send Jellyfin notifications to specific threads in addition to regular text channels, providing better organization for different content types or libraries
- **Auto-Approve Requests**: Implemented auto-approve functionality for media requests. When enabled, requests made through the bot are automatically approved in Seerr without requiring manual approval, streamlining the content acquisition workflow
- **Daily Pick Recommendations**: New daily recommendation feature that sends a curated movie or TV show suggestion to your Discord channel. Users receive fresh content recommendations each day to discover new media to watch
- **Quality Profile Selection**: Added quality profile selection in the `/request` command with intelligent autocomplete support. Users can now specify their preferred quality profile (e.g., "1080p", "4K", "Anime") directly when requesting content
- **Server Selection for Requests**: Implemented server selection functionality allowing users to choose specific Radarr or Sonarr servers when making media requests, providing better control over where content is downloaded
- **Default Quality Profiles Configuration**: New UI section in Seerr settings for configuring default quality profiles and servers separately for movies (Radarr) and TV shows (Sonarr). These defaults are used when users don't specify a profile in their request
- **Load Profiles & Servers Button**: Added convenient "Load Profiles & Servers" button in Seerr settings that fetches and populates all available quality profiles and servers from your configured Radarr/Sonarr instances

### 🔄 Changed

- **Request Flow Enhancement**: Improved the request workflow to support optional quality profile and server selection, making the bot more flexible for advanced users while remaining simple for basic use cases
- **Autocomplete Intelligence**: Enhanced autocomplete system to handle quality profiles alongside existing media search autocomplete

### 🏗️ Code Quality

- **Seerr API Module Expansion**: Extended `api/seerr.js` with new functions for fetching quality profiles and servers from Seerr API
- **Request Parameter Handling**: Improved request parameter validation and handling to support new optional fields (profileId, serverId) in media requests

---

## [1.3.5] - 2025-12-26

### ✨ Added

- **Notification Testing**: New testing section in Jellyfin Notifications settings with 6 test buttons (Movie, Series, Season, Episodes, and batch tests for seasons/episodes) to preview notification appearance with real data
- **Embed Customization**: Granular control over notification embed elements - individually toggle backdrop image, overview/description, genre, runtime, rating, and each button (Letterboxd, IMDb, Watch Now)
- **Separate Channel Mapping**: Added dedicated optional channel settings for episodes and seasons, allowing you to route different notification types to specific Discord channels
- **Localizations**: Added Swedish (sv) and German (de) language support with work-in-progress translations
- **Quality Profile Integration**: Radarr and Sonarr quality profile selection in Seerr settings for movie and TV requests

---

## [1.3.4] - 2025-12-02

### 🐛 Fixed

- **Duplicate Notifications**: Fixed issue where Series webhook notifications were using `undefined` SeriesId instead of ItemId, causing duplicate notifications and preventing season/episode notifications from being properly blocked. It would also happen happen with Movie notifications.
- **Multi-Platform Docker Support**: Added ARM64 architecture support alongside AMD64 in Docker images via multi-platform builds using QEMU and Docker Buildx

### 🚀 Performance

- **API Response Caching**: Added 6-hour cache for TMDB and OMDb API responses to reduce external API calls and improve notification speed

---

## [1.3.3] - 2025-12-01

### 🔄 Changed

- **Seasons and Episodes Notifications**: Re-enabled notifications for TV series seasons and episodes using the debouncing functionality to batch multiple episode updates into a single notification, reducing notification spam

### ✨ Added

- **Configurable Debounce**: New `WEBHOOK_DEBOUNCE_MS` setting (default: 60 seconds, range: 1-600 seconds) to control how long to wait before sending batched notifications
- **Custom UI Controls**: User-friendly seconds input with custom vertical arrow buttons (hold-to-repeat functionality) in the web dashboard
- **Configurable Embed Colors**: New color options for embeds, allowing full customization of embed colors for different media types and notifications
- **Header Visibility Toggle**: New feature to hide/show header in web dashboard

### 🚀 Performance

- **Memory Leak Prevention**: Added periodic cleanup (runs daily) to remove old debouncer entries after 7 days, preventing unbounded memory growth on long-running server

### 🐛 Fixed

- **Webhook Copy Function**: Fixed copy webhook URL button functionality

---

## [1.3.2] - 2025-11-28

### 🐛 Fixed

- **Message Handling**: Fixed `/request` and `/search` commands creating duplicate messages - now only edits the original message on success instead of creating a followUp message
- **Message Visibility**: Original command messages now remain visible in public mode, showing which user triggered the bot response

### 🔒 Security

- **Config Path Security**: Fixed critical security issue where application could attempt to write to system root `/config` directory - now ALWAYS writes config.json exclusively to project directory (`./config/config.json`)
- **Directory Restructure**: Renamed `config/` directory to `lib/` for static code files (config.js, constants.js) and created new `config/` directory exclusively for config.json storage
- **Docker Volume Updates**: Updated Dockerfile and docker-compose.yml to use `/usr/src/app/config` instead of `/config` for safer volume mapping
- **Permission Handling**: Improved config file permission management for Debian/manual installations

### 📚 Documentation

- Updated Docker deployment instructions to reflect new `/usr/src/app/config` volume path
- Added clarification about config.json storage location in project directory
- Improved Unraid deployment example with correct volume mapping

---

## [1.3.1] - 2025-11-26

### 🐛 Fixed

- **Request Command Error**: Fixed `/request` command failing with "mediaId should be number" error by ensuring TMDB ID is properly converted to number before sending to Seerr API
- **Ephemeral Messages**: Error and informative messages (already exists, permission denied) are now always ephemeral (visible only to command user), while success messages respect the `PRIVATE_MESSAGE_MODE` setting
- **Refresh Button Loading**: Fixed Discord users refresh button getting stuck in loading state when bot is not running

### ✨ Added

- **Refresh Discord Users Button**: Added refresh button in User Mapping section to manually reload Discord server members list without needing to restart the application

---

## [1.3.0] - 2025-11-26

### ℹ️ Important

- **New Requirement**: Please enable **SERVER MEMBERS INTENT** in your Discord bot configuration. Go to [Discord Developer Portal](https://discord.com/developers/applications) → Select your application → Bot section → Privileged Gateway Intents → Enable "SERVER MEMBERS INTENT". Without this, the bot will fail to start with "Used disallowed intents" error. I will make this optional for the bot to start in the future so you can set it up afterwards.

### ✨ Added

- **Trending Command**: New `/trending` command to browse weekly trending movies and TV shows from TMDB with rich autocomplete
- **Duplicate Detection**: Bot now checks if content already exists in Seerr before allowing requests
- **PM Notifications**: New `NOTIFY_ON_AVAILABLE` setting - users receive a private message when their requested content becomes available on Jellyfin (Off by default)
- **Miscellaneous Settings**: New configuration section (step 7) for optional/advanced features like auto-start and PM notifications
- **User Mapping UI**: Custom dropdown selectors with search functionality for Discord and Seerr users, which allow you to map Discord users with their respective Seerr account, so the requests will now appear on Seerr from their account. Requires enabling SERVER MEMBERS INTENT in Discord Developer Portal (Bot section -> Privileged Gateway Intents)
- **Role-Based Permissions**: Control who can use bot commands through Discord roles. `ROLE_ALLOWLIST` restricts commands to specific roles (if empty, everyone can use), and `ROLE_BLOCKLIST` blocks specific roles from using commands. Role Permissions UI in configuration dashboard (step 6) with visual role colors and member counts applied to all commands and interactions
- **Discord Auto-Detection**: Custom dropdown that automatically detects Discord servers and channels - no more manual ID entry required (You need to invite the bot first and set up its token and client id)
- **Ephemeral Message Mode**: New `PRIVATE_MESSAGE_MODE` setting that hides all bot responses (search results and request confirmations) from the public channel - messages are only visible to the user who issued the command. Can be toggled in Miscellaneous Settings (Off by default)
- **Tag Selection for Media Requests**: You can now select tags from Radarr (movies) and Sonarr (TV shows) when making requests via `/request` command or after using `/search`. Tags allow for better media management and organization, enabling you to categorize requests (e.g., "anime", "4k", "hard-disk-2"). Works in multiple scenarios:
  - Direct request: `/request Movie Title` with tag variable (that is optional if you want to skip it)
  - After search: Use `/search Movie Title`, then select "Request" button and choose your tag from dropdown
  - Season selection: For TV shows, choose specific seasons first, then select a tag for those seasons
- **Jellyfin API Integration**: Direct Jellyfin API access for reliable library detection and metadata fetching. The webhook handler now fetches item details via API to ensure accurate library identification, independent of webhook data completeness. This enables more robust features and better error handling.
- **Library-Specific Notifications**: Choose which Jellyfin libraries send Discord notifications. Load all available libraries from your Jellyfin server, then select which ones should trigger notifications. By default, all libraries are enabled. When you uncheck a library, content added to it will not generate Discord notifications. This allows you to filter out personal collections, test libraries, or content types you don't want announced.
- **Real-Time Logs Viewer**: New dedicated Logs section in the web dashboard that displays Winston logger output in real-time, allowing you to monitor application events, errors, and debug information directly from the configuration interface without needing to access server logs

### 🔒 Security

- **User Authentication System**: Added account-based authentication system for the web dashboard to protect sensitive configuration and bot settings. Users must log in with credentials before accessing the configuration interface
- **Config File Permissions**: Changed `config.json` file permissions from `0o666` to `0o600` (owner read/write only) to protect sensitive credentials
- **API Abuse Prevention**: Rate limiting prevents DoS attacks and limits configuration modification attempts
- **Input Sanitization**: Joi validation schemas prevent injection attacks and handle malformed data gracefully

### 🚀 Performance

- **API Caching**: 96% reduction in redundant TMDB API calls through intelligent response caching with TTL support
- **Autocomplete Optimization**: Smart caching for autocomplete - first search fetches from API, subsequent searches return instant cached results
- **Consolidated API Requests**: Reduced TMDB API call count using `append_to_response` parameter for credits information in single request
- **Better Memory Usage**: Removed duplicate function definitions and consolidated code through modularization

### 🏗️ Code Quality

- **Constants Module**: Created `config/constants.js` to centralize all hardcoded values including colors, timeouts, and cache TTLs
- **Response Caching**: Implemented API response caching with `node-cache` for TMDB API calls (5 min for search, 30 min for details) to reduce redundant requests by 96%
- **Structured Logging**: Replaced all console statements with Winston logger supporting multiple log levels (error, warn, info, debug) and file rotation
- **Rate Limiting**: Added DoS protection with `express-rate-limit` (100 req/15min general, 10 req/5min config operations) on all API endpoints
- **Input Validation**: Added Joi validation schemas for all API endpoints to prevent malformed data and injection attacks
- **Health Check Endpoint**: New `GET /api/health` endpoint for monitoring bot status, uptime, memory usage, and cache statistics
- **TMDB API Module**: Extracted TMDB API client into separate module (`api/tmdb.js`) with all search, details, and trending functions
- **Seerr API Module**: Extracted Seerr API client into separate module (`api/seerr.js`) with media status checks and request functions
- **Discord Commands Module**: Separated command definitions into dedicated module (`discord/commands.js`) for better maintainability
- **Modular Architecture**: Separated concerns into dedicated modules (API clients, commands, utilities) for better maintainability
- **Centralized Configuration**: All constants moved to single location (`config/constants.js`) for easier maintenance and consistency
- **Proper Logging**: All logging now goes through Winston with appropriate log levels for better debugging and monitoring
- **Validation Layer**: Consistent input validation across all API endpoints to prevent invalid data propagation

### 🔄 Changed

- **Configuration UI**: Reorganized dashboard sections - removed "Network" section, renumbered steps 5-7 (User Mapping, Role Mapping, Miscellaneous) & small visual tweaks
- **Dropdown UX**: Custom dropdowns with search, selection display, and visual feedback replace native `<select>` elements
- **Logging System**: Replaced 100+ `console.log`, `console.error`, `console.warn` statements with structured Winston logging
- **File Organization**: Refactored code into separate modules improving separation of concerns
- **Error Handling**: Improved error messages throughout application with proper logging levels

### 🗑️ Removed

- **Port Configuration**: Removed redundant WEBHOOK_PORT from UI (can be set via config.json or Docker if needed)

---

## [1.2.2] - 2025-11-18

### ✨ Added

- **Autocomplete**: Added runtime information for movies in autocomplete suggestions
- **Autocomplete**: Added season count for TV shows in autocomplete suggestions
- **Format**: Autocomplete now displays as "🎬 Title (Year) — directed by Director — runtime: 2h 14m" for movies
- **Format**: Autocomplete now displays as "📺 Title (Year) — created by Creator — 3 seasons" for TV shows
- **Auto-start Bot**: Added `AUTO_START_BOT` configuration option to automatically start the bot on server boot when valid credentials are present
- **Web UI**: Added toggle in Discord settings to enable/disable bot auto-start feature

### 🐛 Fixed

- **Autocomplete Character Limit**: Fixed Discord character limit errors by truncating long names to 95 characters + "..."
- **Autocomplete Performance**: Optimized TMDB API calls to include credits in a single request (append_to_response)
- **Linux Permissions**: Improved config.json permission handling on Linux systems with better error handling

### 🔄 Changed

- **TMDB API**: Updated `tmdbGetDetails()` to include credits information for director/creator data
- **Bot Startup**: Bot now auto-starts on container/server restart if `AUTO_START_BOT` is enabled and Discord credentials are valid

---

## [1.2.1] - 2025-11-17

### 🐛 Fixed

- **Watch Now Button**: Fixed double slash issue in Jellyfin URLs (e.g., `//web/index.html`) by properly normalizing base URLs
- **Docker Permissions**: Fixed `config.json` permission issues in Docker volumes by setting proper ownership and chmod during build and runtime
- **Web UI**: Added clear step-by-step instructions for creating Discord bot in configuration panel
- **Web UI**: Jellyfin is no longer a sin

## [1.2.0] - 2025-11-16

### ✨ Added

- **🔄 Automatic .env Migration**: Configuration automatically migrates from `.env` to `config.json` on first run
- **⚙️ Web Dashboard**: User-friendly configuration interface at `http://localhost:8282`
- **🔗 Connection Testing**: Test buttons for Seerr and Jellyfin connections
- **📝 Improved Documentation**: Completely rewritten README and CONTRIBUTING.md with modern design
- **🎯 Auto-start Bot**: Start/stop bot directly from web dashboard

### 🔄 Changed

- **Configuration System**: Moved from `.env` to `config.json` for better persistence and UI management
- **Docker Setup**: Removed `env_file` dependency; uses volume mount for `config.json`
- **API Endpoints**: Enhanced error handling and status reporting

### 🗑️ Removed

- `dotenv` dependency (no longer needed with config.json)
- `body-parser` dependency (Express 5.x includes it)
- `node-fetch` dependency (unused)

### 🔒 Security

- Ensure `config.json` is never committed (added to `.gitignore`)
- Non-root Docker user maintained
- Improved secrets handling

### 📚 Documentation

- 🆕 Modern README with quick start guide
- 🆕 Updated CONTRIBUTING.md with contribution guidelines
- 🆕 Clear configuration documentation
- 🆕 Advanced features section

### 🐳 Docker

- Simplified `docker-compose.yml`
- Added volume mount for persistent `config.json`
- Improved documentation for Docker deployment

### 🚀 Migration Guide for Users

If upgrading from v1.1.0:

1. **Backup your current setup** (optional)
2. **Update to v1.2.0** and run `npm install`
3. **If you have a `.env` file**:
   - The app will automatically migrate your variables to `config.json`
   - You can safely delete the `.env` file afterward
4. **If using Docker**:
   - Pull the new image: `docker pull nairdah/anchorr:main`
   - Run `docker compose up -d --build`
5. **Configure via Web Dashboard**:
   - Open `http://localhost:8282`
   - Verify and update configuration if needed
   - Start the bot using the dashboard

**⚠️ Breaking Changes**:

- `.env` files are no longer used (automatic migration handles this)
- Docker users: `env_file: .env` is removed from compose file
- Removed unused dependencies (`dotenv`, `body-parser`, `node-fetch`)

## [1.1.0] - 2025-11-15

### ✨ Added

- Initial release
- Discord slash commands (`/search`, `/request`)
- Jellyfin webhook notifications
- TMDB and OMDb API integration
- Seerr request functionality
- Docker support

### 🌟 Features

- Rich embeds with media details
- Autocomplete for search queries
- Season-specific TV show requests
- IMDb and Letterboxd quick links
- Jellyfin webhook debouncing
