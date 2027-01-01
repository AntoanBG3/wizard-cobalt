# Using Downloader

Start with a link to a public post you have permission to save. On the [demo](https://antoanbg3.github.io/wizard-cobalt/), a sample link is already in the box.

## Pick a file

1. Paste the link and leave **Automatic** selected.
2. Press **Download**. A single file starts downloading or leaves a **Save file** link.
3. For a gallery, choose **Save** next to each thumbnail you want. **Refresh list** requests fresh links for the same post. **Close** takes you back to the form.

![Four postcards with separate Save links and a Refresh list button](images/picker.png)

**Audio only** lets you keep the best available format or request MP3. A silent video has no audio to extract. **Video without sound** removes the audio track.

**YouTube transcript** uses captions already available for the video. Pick plain text to read or search them. Pick SRT to keep the start and end times. If there are no captions, Downloader cannot create a transcript.

## When a download stalls

- **Can't reach the server.** Open the API address in the same browser. Check both copies of `API_URL` and match `CORS_URL` to the page origin exactly. For example, `localhost` and `127.0.0.1` are different hosts.
- **Starting...** stays on screen. Check that JavaScript is enabled and the page script loaded. A slow API request should show a timeout after ten seconds.
- **The browser opens the media.** Clear the direct download checkbox and retry. Direct mode lets your browser contact the source site when possible. The default routes the file through your server.
- **A link expired.** Press Download again or refresh the gallery. Save the original post URL if you need to come back later.

## Request a clip

With the [local stack](../compose.yaml) running, set `POST_URL` to a supported video URL. This requests the 30 seconds starting at 00:42.

```sh
curl -sS http://localhost:9000/ \
  -H 'Accept: application/json' -H 'Content-Type: application/json' \
  --data "$(jq -nc --arg url "$POST_URL" '{url:$url, clipStart:42, clipEnd:72}')"
```

This example uses [jq](https://jqlang.org/) to quote the URL. The response is JSON. For `tunnel` or `redirect`, fetch the returned `url` before it expires. For `picker`, use an item’s URL. See [all responses](api.md) for other cases.

For English subtitles, use `{url:$url, downloadMode:"captions", captionFormat:"srt", captionLanguage:"en"}` in the jq expression. For the cover image, use `{url:$url, downloadMode:"thumbnail"}`.

| Field | Values / Type | Default | Description |
|---|---|---|---|
| `audioFormat` | `best \| mp3 \| ogg \| wav \| opus \| m4a \| flac` | `"mp3"` | Adds native `m4a` and lossless `flac` (plus lossless WebM->Ogg `opus` remux on YouTube) |
| `downloadMode` | `auto \| audio \| mute \| captions \| thumbnail` | `"auto"` | Adds YouTube transcript (`captions`) and thumbnail (`thumbnail`) modes |
| `captionFormat` | `txt \| srt` | `"txt"` | Output format when `downloadMode` is `"captions"` |
| `captionLanguage` | ISO 639-1 string | auto | Preferred YouTube caption track language |
| `clipStart` | `number` (`0`–`86400`) | — | Start timestamp in seconds for FFmpeg trimming |
| `clipEnd` | `number` (`0`–`86400`) | — | End timestamp in seconds (`clipEnd > clipStart`) |
