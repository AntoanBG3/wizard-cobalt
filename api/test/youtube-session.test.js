import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, beforeEach, test } from "node:test";
import { Innertube } from "youtubei.js";

import youtube from "../src/processing/services/youtube.js";

const id = "dQw4w9WgXcQ";
let server, origin, sessions, requests, refusedSessions, playability;

before(async () => {
    server = createServer((req, res) => {
        res.statusCode = req.url === "/refused" ? 403 : 200;
        res.end();
    });
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    origin = `http://127.0.0.1:${server.address().port}`;

    Innertube.create = async () => {
        sessions++;
        return { session: { context: { client: {} } } };
    };
    Innertube.prototype.getBasicInfo = async (_, { client }) => {
        requests.push(client);
        const url = origin + (sessions <= refusedSessions ? "/refused" : `/${client}`);
        const format = { bitrate: 1, content_length: 1, url };
        return {
            basic_info: { id, title: "title", author: "author", duration: 3 },
            playability_status: { status: playability[client] ?? "OK" },
            captions: { caption_tracks: [{ base_url: origin + "/captions", language_code: "en" }] },
            streaming_data: { adaptive_formats: [
                { ...format, mime_type: 'audio/mp4; codecs="mp4a.40.2"', has_audio: true },
                { ...format, mime_type: 'video/mp4; codecs="avc1.640028"', has_video: true, width: 1920, height: 1080 },
            ] },
        };
    };
});

after(() => {
    server.closeAllConnections();
    server.close();
});

beforeEach(() => {
    sessions = 0;
    requests = [];
    refusedSessions = -1;
    playability = {};
});

const download = options => youtube({ id, quality: "1080", codec: "h264", container: "auto", ...options });

test("youtube starts a new session when the media of the current one is refused", async () => {
    await download();
    refusedSessions = sessions + 2;

    const result = await download();
    assert.deepEqual(result.urls, [`${origin}/VISIONOS`, `${origin}/VISIONOS`]);
    assert.equal(sessions, refusedSessions + 1);

    // the working session is kept for the next video
    await download();
    assert.equal(sessions, refusedSessions + 1);
});

test("youtube gives up with an error instead of a download that can't work", async () => {
    refusedSessions = Infinity;
    assert.deepEqual(await download(), { error: "fetch.fail" });
    assert.equal(requests.length, 4);

    // captions don't need the media
    assert.ok((await download({ isCaptionOnly: true, captionFormat: "txt" })).urls);
    assert.equal(requests.length, 5);
});

test("youtube uses another client for videos that the default one can't play", async () => {
    playability.VISIONOS = "UNPLAYABLE";
    const result = await download();
    assert.deepEqual(requests, ["VISIONOS", "IOS"]);
    assert.deepEqual(result.urls, [`${origin}/IOS`, `${origin}/IOS`]);
    assert.equal(result.originalRequest.innertubeClient, "IOS");

    playability.IOS = "UNPLAYABLE";
    assert.deepEqual(await download(), { error: "content.video.unavailable" });
});
