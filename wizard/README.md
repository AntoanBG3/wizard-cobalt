# Technical notes

How [wizard-cobalt](https://github.com/AntoanBG3/wizard-cobalt) is put together. It is based on [cobalt](https://github.com/imputnet/cobalt) by imput, called upstream below, but is developed separately. Nothing is merged from upstream automatically.

## Layout

- `api/`, `docs/`, `packages/` — the API, which comes from cobalt, with this project's changes committed directly alongside the original code (extractor fixes, audio formats, trimming, captions, security hardening, and related tests).
- `wizard/page/` — lightweight Windows 98 web client styled with [98.css](https://github.com/jdan/98.css) (MIT) that talks directly to the API (Turnstile sessions, tunnels, pickers, direct-download toggle, and YouTube transcripts).
- `wizard/page.Dockerfile`, `wizard/nginx.conf.template`, `wizard/40-wizard-config.sh` — Nginx container packaging `page/`, content-hashing `app.js` and `style.css` at build time, and generating `config.js` plus a strict CSP from `API_URL` at container startup.
- `wizard/tests/` — Offline API and real-FFmpeg fixture suite (`api.test.mjs`), log and daily totals suite (`logging.test.mjs`), plus Chromium/WebKit Playwright smoke tests (`page.test.cjs`).
- `.github/workflows/wizard.yml` — Test, image publish, and deploy workflow.

See [API examples](../docs/usage.md#request-a-clip) and [environment variables](../docs/api-env-variables.md).

### Implementation notes

- Extractor and stream fixes live directly in `api/src/processing/services/`, `api/src/stream/`, and `api/src/security/`.
- Caption and transcript support is implemented in `api/src/processing/helpers/captions.js`, `api/src/processing/helpers/caption-formats.js`, and `api/src/stream/captions.js`, with formats documented in `docs/api.md`.
- API options added here (`audioFormat`, `downloadMode`, `captionFormat`, `captionLanguage`, `clipStart`, `clipEnd`) are validated in `api/src/processing/schema.js`.
- Offline regression tests live in `api/test/` alongside the ones from cobalt.

## What Differs From cobalt

### Extractor Fixes and Additional Sources

- **Reddit**: Stops sending an invalid `Authorization: undefined` header when unauthenticated, forwards `dispatcher` to `fetch`, unwraps crossposts, adds `DASH_AUDIO_64.mp4` audio fallback, and supports single images and multi-image galleries (`picker`).
- **Instagram**: Falls back to web/GraphQL endpoints when the mobile API rejects cookie sessions, reads stories and highlights from their own pages instead of a GraphQL query whose ID expires, selects maximum-resolution photo candidates (`width * height`), supports Highlights (`/stories/highlights/:id` and `/s/:token` share links), and downloads profile pictures (`/:username`, `/_u/:username`) upgraded to full HD via user info API when authenticated with HTML fallbacks when logged out.
- **Threads**: Supports `threads.com` and `threads.net` videos, photos, GIFs, and carousels.
- **TikTok**: Supports `tt.site` short links, allowlists `"tiktok"` in `cookies.json` for age-restricted posts on self-hosted instances, and selects the highest-bitrate matching stream.
- **Twitch**: Adds Twitch VOD and Highlight (`/videos/:id`) HLS extraction (respecting `DURATION_LIMIT`) and parameterizes GraphQL clip queries.
- **YouTube**: Adds YouTube Clips (`/clip/:clipId`), standalone transcripts (`txt`/`srt`), and thumbnail downloads. Uses the `VISIONOS` client by default, with a new session when YouTube refuses a download.
- **Vimeo**: Falls back to `player.vimeo.com/video/:id/config`, selects HLS CDN hosts dynamically, and guards empty stream arrays.
- **Pinterest**: Ranks `/originals/` URLs ahead of lower-resolution thumbnails and guards null responses.
- **Dailymotion**: Rejects audio-only requests on silent video-only HLS streams instead of returning 0-byte files.
- **Facebook, Tumblr, Bluesky, SoundCloud, Loom**: Supports Facebook photo permalinks and null-quality link handling, Tumblr carousels via `picker`, silent Bluesky videos, AAC-only SoundCloud tracks streamed as M4A, and Loom audio downloads.

### Audio Formats, Modes, and Trimming

- **Lossless Opus remuxing**: `audioFormat: "opus"` on YouTube remuxes native WebM Opus (such as itag 251) into an Ogg Opus container (`-c:a copy -f opus`) without re-encoding or serving raw `.webm` files.
- **Native M4A and lossless FLAC**: Adds `audioFormat: "m4a"` (copying native AAC without re-encoding on YouTube) and `audioFormat: "flac"` (lossless FLAC output).
- **YouTube transcripts and thumbnails**: Adds `downloadMode: "captions"` (`captionFormat: "txt" | "srt"`, optional `captionLanguage`) and `downloadMode: "thumbnail"` (highest-resolution available thumbnail).
- **Universal timestamp trimming**: Accepts optional `clipStart` and `clipEnd` (seconds, `0`–`86400`) on `POST /` to trim audio or video server-side with FFmpeg.

### Security Hardening and Streaming Reliability

- **Rate-limit and auth fixes**: Stringifies session rate-limit `Buffer` keys so each IP gets its own counter in the in-memory store, parses `JWT_EXPIRY` strictly as integer seconds (rejecting string `exp`), and normalizes IPv4-mapped IPv6 addresses (`::ffff:x.x.x.x`) in API-key IP allowlists.
- **Global capacity protection**: Adds optional global API and tunnel rate limits (`GLOBAL_RATELIMIT_*`, `GLOBAL_TUNNEL_RATELIMIT_*`), a server-wide FFmpeg concurrency limit (`MAX_CONCURRENT_TRANSCODES`, returning `503`), and privacy-preserving HMAC-hashed IP access logs (`ACCESS_LOG=1`).
- **Faster, safer tunnels**: Bounds HLS size probes to 1-byte ranges, starts FFmpeg output streaming before slow probes finish, reports empty media tunnels as errors, and cleans up subtitle tunnel handles on completion or disconnect.

### Lightweight Win98 Web Client (`cobalt-page`)

The `wizard-cobalt-page` image serves a static [98.css](https://github.com/jdan/98.css) downloader page on Nginx in place of cobalt's Svelte frontend. At container startup, `40-wizard-config.sh` writes `API_URL` into `config.js` and generates a strict `Content-Security-Policy` header locked to that API origin and Cloudflare Turnstile.

## Logs and Daily Totals

| Setting | Default | Effect |
|---|---|---|
| `ACCESS_LOG` | off | `1` prints the `[access]`, `[service]`, `[auth]`, `[stream]`, and `[ffmpeg]` lines. |
| `DAILY_TOTALS` | on | `0` turns the totals off, with their signal handling. |
| `DAILY_TOTALS_FILE` | none | Also keeps the totals of the last 90 days in this JSON file. |

`[access]` fields keep their order; new ones are only added at the end. `done=yes` means the whole response was sent (check the status for errors), `cancelled` means the client left first, and `failed` means the API had to cut the response short. `req=` links a line to the `[service]`, `[auth]`, `[ffmpeg]`, and `stage=proxy` lines of the same request. Error text is stripped of links, query strings, tokens, quoted text, addresses, titles, and filenames. IP addresses appear only as the existing salted hash in `[access]`.

The totals hold service names, error codes, and numbers only:

- A `[totals]` line with one JSON object is printed at midnight UTC (`"final": true`) and when the API is stopped (`"final": false`). Lines with the same `day` and `since` repeat each other, so use the last one. Without a file, a restart begins a new `since`, and the lines of that day add up.
- `requests` are links sent to `POST /`, `downloads` are `GET /tunnel` requests, each by service and outcome. One download can make several tunnel requests. Service `none` means that the request ended before its service was known.
- `errors` counts error codes, or `http.<status>` where there is none. `rateLimited` counts `429` answers. `requestMs` and `downloadMs` are total durations.
- The file is replaced atomically, at most 30 seconds after a change, at midnight, and on stop. A crash can lose those last seconds. Its directory has to be mounted and writable by uid 1000 (`node`); a mounted single file cannot be replaced. If the path holds anything other than totals, it is left alone and saving stays off until the next start.
- With `API_INSTANCE_COUNT` above 1, the workers pass their counts to the primary process, which writes one set of totals. Separate containers need separate files.
- On `SIGTERM` or `SIGINT`, the API now waits up to 8 seconds for running requests and then exits. In a cluster, the workers stop with the primary.

## Images and CI

`.github/workflows/wizard.yml` runs on pull requests, on every push to `main`, weekly on Monday, and on manual `workflow_dispatch`. The weekly run rebuilds the same code on fresh Node and nginx images. A pull request, or a manual run on another branch, stops after step 2, so it checks a branch without deploying it.

A push to `main` skips step 2 when a pull request's run passed in the last 3 days with exactly the same files. The images are still built, because they carry the merge commit.

1. Builds the API and page Docker images from this repository.
2. Runs offline API and FFmpeg tests in the API image with `--network none`. At the same time, runs the Chromium and WebKit page smoke tests against the page image, in Playwright's own image.
3. Publishes both images to GitHub Container Registry and deploys them to `dl.peychev.uk`.

| Image | Contents | Tags |
|---|---|---|
| `ghcr.io/antoanbg3/wizard-cobalt-api` | API from this repository | `wizard`, `<version>-<sha7>` |
| `ghcr.io/antoanbg3/wizard-cobalt-page` | `wizard/page/` on `nginx:1.30-alpine` | `wizard`, `<sha>` (full 40-char SHA) |

Both images include Docker `HEALTHCHECK` definitions. Nginx omits successful local health checks (`User-Agent: wizard-healthcheck`) from the access log. After publishing, a `deploy` job runs on the self-hosted `wizard` runner to roll out `cobalt-api` and `cobalt-web`, tagging the previous images under `rollback/cobalt-{api,web}:pre-*`, verifying `127.0.0.1:9021/` and `https://dl.peychev.uk/`, and rolling back automatically on failure.

### Taking a change from upstream

The last upstream commit merged here is `a636575b`. To see what came after it and take one commit, on a branch:

```bash
git fetch --no-tags https://github.com/imputnet/cobalt.git main
git log --oneline a636575b..FETCH_HEAD
git cherry-pick -x <sha>
```

`-x` notes the original commit in the message. Upstream's web app (`web/`) and release workflows were removed here, so leave out any changes to them. Then open a pull request as usual.

### Rollback

Pin both services in `docker-compose.yml` to the last known-good versioned tag pair from an earlier [workflow run](https://github.com/AntoanBG3/wizard-cobalt/actions/workflows/wizard.yml), then run:

```bash
docker compose pull && docker compose up -d
```

## Local Verification

Build the API image from the repository root:

```bash
docker build --platform linux/amd64 -t cobalt-api:local .
```

Run the offline API and FFmpeg fixture tests inside the image (`--network none` verifies zero external provider calls):

```bash
docker run --rm --log-driver none --platform linux/amd64 --network none \
  -e API_URL=http://127.0.0.1:9900/ -e API_PORT=9900 \
  -v "$PWD/wizard/tests/api.test.mjs:/app/fixture.test.mjs:ro" \
  -v "$PWD/wizard/tests/logging.test.mjs:/app/logging.test.mjs:ro" \
  cobalt-api:local \
  sh -c 'node --test --test-force-exit fixture.test.mjs logging.test.mjs src/processing/helpers/tests/captions.test.js test/*.test.js'
```

Build and run the page image, then run the Playwright smoke tests:

```bash
docker build -f wizard/page.Dockerfile -t cobalt-page:local .
docker run --rm -d --log-driver json-file --name cobalt-page-test -p 127.0.0.1:9910:80 \
  -e API_URL=http://127.0.0.1:9911 cobalt-page:local

node --test wizard/tests/page.test.cjs
WIZARD_WEBKIT=1 node --test wizard/tests/page.test.cjs
docker rm -f cobalt-page-test
```

If `playwright-core` is installed outside this repository, point `NODE_PATH` at its `node_modules` directory.

## License

The code from cobalt and the changes made here are licensed under [AGPL-3.0](../LICENSE). `98.css` is MIT-licensed.
