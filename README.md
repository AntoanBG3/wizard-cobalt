<p align="center">
  <img src="wizard/page/icon.svg" width="80" height="80" alt="Downloader icon">
</p>

<h1 align="center">wizard-cobalt</h1>

<p align="center">
  <strong>Self-hosted media downloader</strong><br>
  Save a photo from a carousel, a video without sound or a transcript with timestamps.
</p>

<p align="center">
  <a href="https://github.com/AntoanBG3/wizard-cobalt/actions/workflows/wizard.yml"><img alt="API and browser checks" src="https://github.com/AntoanBG3/wizard-cobalt/actions/workflows/wizard.yml/badge.svg?branch=main"></a>
  <a href="LICENSE"><img alt="AGPL-3.0 licence" src="https://img.shields.io/badge/license-AGPL--3.0-008080"></a>
  <a href="compose.yaml"><img alt="Docker Compose" src="https://img.shields.io/badge/Docker-Compose-000080"></a>
</p>

<p align="center">
  <a href="https://antoanbg3.github.io/wizard-cobalt/"><strong>Try the live demo</strong></a> ·
  <a href="#quickstart">Quickstart</a> ·
  <a href="#downloader-in-action">Screenshots</a> ·
  <a href="#self-hosting">Hosting</a> ·
  <a href="#documentation">Docs</a>
</p>

<p align="center">
  <img src="docs/images/downloader.png" width="724" alt="Downloader in a Windows 98 window, set to save a YouTube transcript as timed SRT subtitles">
</p>

Paste a public post into **Downloader** and choose what to keep. The Windows 98 page runs in your browser. A separate API on your server finds the media and streams the result.

- **Photos and video** · Leave Automatic selected. If a post has several items, pick the ones you want by thumbnail.
- **Sound** · Save just the audio in its best available format or as MP3. Choose Video without sound for a silent clip.
- **Captions** · Save existing YouTube captions as plain text for reading or as an SRT file for a video player.
- **Scripts** · Use the [JSON API](docs/usage.md#request-a-clip) to trim a clip, choose a caption language or fetch a thumbnail.

[Try the demo](https://antoanbg3.github.io/wizard-cobalt/) with four original postcards, a short clip and sample captions. It runs the same page with bundled files. Use your own server to download from outside links.

## Quickstart

With Git and Docker Compose installed, build the page and API from source.

```sh
git clone --depth 1 https://github.com/AntoanBG3/wizard-cobalt.git
cd wizard-cobalt
docker compose up -d --build --wait
```

Open [localhost:8091](http://localhost:8091/). When the status bar says **Ready**, paste a link you have permission to save and press **Download**. If the browser waits for another click, choose **Save file**.

## Downloader in action

<p align="center">
  <img src="docs/images/download.gif" width="650" alt="Opening a four-image post, saving the second postcard, then choosing YouTube transcript and downloading an SRT file in the demo">
</p>

The recording uses the [demo’s sample post](https://antoanbg3.github.io/wizard-cobalt/). On your server, **Refresh list** gets new links if a [gallery](docs/images/picker.png) expires. If a direct download opens a player, clear **Download directly from the source when available** and try again.

## Self-hosting

The [local stack](compose.yaml) listens on loopback. The browser connects to the API at [localhost:9000](http://localhost:9000/). Use **localhost** for both addresses so the browser origin matches the API configuration.

For access from another device, follow the [hosting guide](docs/run-an-instance.md). It covers HTTPS, bot protection and the two public addresses. External sites can change or restrict which posts work.

## Documentation

| Guide | What you’ll find |
| --- | --- |
| [Using Downloader](docs/usage.md) | Modes, the gallery, troubleshooting and API examples |
| [Hosting](docs/run-an-instance.md) | Docker, updates, [Turnstile and API keys](docs/protect-an-instance.md) |
| [HTTP API](docs/api.md) | Requests, response types, sessions and download links |
| [Configuration](docs/api-env-variables.md) | Allowed origins, rate limits, FFmpeg capacity and logs |
| [Development](wizard/README.md) | Changes from cobalt, local tests, deployment and [demo builds](demo/README.md) |
| [Contributing](CONTRIBUTING.md) | How to report a problem or propose a change |

## Credits and licence

Based on [cobalt](https://github.com/imputnet/cobalt) by [imput](https://github.com/imputnet) and contributors, who wrote most of the API. This is an independent project with no affiliation with or endorsement from imput. Both the original API and the changes here use the [AGPL-3.0 licence](LICENSE). The page uses [98.css](https://github.com/jdan/98.css) under the MIT licence.
