# Hosting Downloader

The [quickstart](../README.md#quickstart) builds two containers. The page serves HTML, JavaScript and CSS. The API resolves posts and runs FFmpeg. The browser talks to both, so a Docker service name such as `api` cannot serve as the public API address.

## Local use

Run `docker compose ps` in the checkout to check both services. If you change ports in [compose.yaml](../compose.yaml), update the browser addresses too.

| Setting | Local value | Purpose |
| --- | --- | --- |
| Both services’ `API_URL` | `http://localhost:9000/` | The page sends requests here and the API builds download links here |
| API `CORS_URL` | `http://localhost:8091` | Exact page origin, without a trailing slash |
| API `CORS_WILDCARD` | `0` | Restrict browser requests to that origin |

To stop the stack, run `docker compose down`. To update, run `git pull --ff-only` and repeat `docker compose up -d --build --wait`.

## Public access

1. Copy [public-compose.yaml](public-compose.yaml) to a separate directory as `compose.yaml`. This example builds from GitHub and includes the rate and concurrency limits. Replace both occurrences of `dl-api.example.com` and the page host `dl.example.com`.
2. Create a [Turnstile widget](protect-an-instance.md) for the page host. Set `TURNSTILE_SITEKEY`, `TURNSTILE_SECRET` and `JWT_SECRET` in a private `.env` next to the file. Generate a separate JWT secret with `openssl rand -hex 32`. Keep secrets out of Git.
3. Run `docker compose up -d --build --wait`. Route the HTTPS page host to `127.0.0.1:8080` and the HTTPS API host to `127.0.0.1:9000`. Preserve the host header and pass the original scheme in `X-Forwarded-Proto`. On the API host, have the trusted proxy set `X-Forwarded-For` to the client address so the API can apply per-visitor limits. Allow long streaming responses.
4. Open the page, check that the status changes to **Ready**, then try a permitted post. Use [API keys](protect-an-instance.md) for automated clients. CORS alone does not authenticate a client.

Review [rate limits and logs](api-env-variables.md#capacity-limits-and-logs) before sharing the address. To update a remote build, run `docker compose build --pull && docker compose up -d --wait`.

## API only

Start just the local API with `docker compose up -d --build api`. For a separate deployment, see the [API Compose example](examples/docker-compose.example.yml) and [optional cookies format](examples/cookies.example.json). Keep cookies private.

For development without Docker, use Git, Node.js 24 and the pnpm version in [package.json](../package.json). From the repository root, run `pnpm install --frozen-lockfile`, then `cd api` and `API_URL=http://localhost:9000/ pnpm start`.

Adapted from [cobalt’s hosting guide](https://github.com/imputnet/cobalt/blob/main/docs/run-an-instance.md).
