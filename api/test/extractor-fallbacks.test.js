import assert from "node:assert/strict";
import { test } from "node:test";

import createFilename from "../src/processing/create-filename.js";
import dailymotion from "../src/processing/services/dailymotion.js";
import soundcloud from "../src/processing/services/soundcloud.js";
import vimeo from "../src/processing/services/vimeo.js";
import vk from "../src/processing/services/vk.js";
import { isHlsResponse } from "../src/stream/internal-hls.js";

const answer = (t, handlers) => t.mock.method(globalThis, 'fetch', async (url, init) => {
    for (const [ part, body ] of Object.entries(handlers)) {
        if (!String(url).includes(part)) continue;
        const result = typeof body === 'function' ? body(init) : body;
        return result instanceof Response ? result
            : typeof result === 'string' ? new Response(result) : Response.json(result);
    }
    throw new Error(`unexpected request to ${url}`);
});

test('hls playlists with a wrong content type are recognised by their link', () => {
    const response = { headers: { 'content-type': 'video/mp4' } };
    const check = url => isHlsResponse(response, { service: 'dailymotion', url });
    assert.equal(check('https://example.invalid/a.m3u8?sec=1'), true);
    assert.equal(check('https://example.invalid/a.mp4?from=b.m3u8'), false);
});

test('a file without a title is named after its service and id', () => {
    const file = { service: 'vk', id: '1_2', qualityLabel: '720p', extension: 'mp4' };
    assert.equal(createFilename(file, 'basic'), 'vk_1_2 (720p).mp4');
    assert.equal(createFilename({ service: 'tumblr', id: '3' }, 'basic', true), 'tumblr_3');
});

test('vk clips without a title can be downloaded', async t => {
    answer(t, {
        'auth.getAnonymToken': { response: { token: 'token', expired_at: Date.now() } },
        'video.get': { response: { items: [
            { duration: 5, files: { mp4_720: 'https://example.invalid/720' } }
        ] } },
    });
    const clip = await vk({ ownerId: '-1', videoId: '2', quality: '1080' });
    assert.equal(clip.urls, 'https://example.invalid/720');
});

test('dailymotion follows the requested quality', async t => {
    const token = `a.${Buffer.from(JSON.stringify({ exp: Date.now() })).toString('base64')}.c`;
    const variant = (width, height) =>
        `#EXT-X-STREAM-INF:BANDWIDTH=${width * height},CODECS="avc1.64001f,mp4a.40.2",RESOLUTION=${width}x${height}\n${width}.m3u8\n`;
    let sizes = [[1920, 1080], [848, 480], [512, 288]];

    answer(t, {
        '/oauth/token': { access_token: token },
        'graphql.api.dailymotion.com': { data: { media: {
            __typename: 'Video', xid: 'x1', duration: 5, hlsURL: 'https://example.invalid/master.m3u8'
        } } },
        'master.m3u8': () => `#EXTM3U\n${sizes.map(size => variant(...size)).join('')}`,
    });

    const pick = async (quality, isAudioOnly) =>
        (await dailymotion({ id: 'x1', quality, isAudioOnly })).filenameAttributes.qualityLabel;

    assert.equal(await pick('max'), '1080p');
    assert.equal(await pick('720'), '480p');
    assert.equal(await pick('144'), '288p');
    assert.equal(await pick('144', true), '1080p');

    sizes = [[1080, 1920], [720, 1280]];
    assert.equal(await pick('720'), '720p');
});

test('vimeo uses the player when it refuses the direct link', async t => {
    let config = { video: {}, request: { files: { progressive: [
        { url: 'https://example.invalid/player.mp4', quality: '720p' }
    ] } } };
    let info = { config_url: 'https://player.vimeo.com/config', files: [
        { rendition: '720p', width: 1280, height: 720, link: 'https://example.invalid/direct.mp4' }
    ] };
    let status = 200;

    answer(t, {
        '/oauth/': { access_token: 'token' },
        'api.vimeo.com/videos/': () => info,
        'direct.mp4': () => new Response(null, { status }),
        'player.vimeo.com': () => config,
    });

    const get = () => vimeo({ id: '1', quality: '720' });
    assert.equal((await get()).urls, 'https://example.invalid/direct.mp4');

    status = 403;
    assert.equal((await get()).urls, 'https://example.invalid/player.mp4');

    config = { video: {}, request: { drm: {}, files: { hls: { cdns: { a: { url: 'https://example.invalid/a.m3u8' } } } } } };
    assert.deepEqual(await get(), { error: 'content.drm' });

    info = { error_code: 5460 };
    assert.deepEqual(await get(), { error: 'content.video.age' });
});

test('soundcloud explains that a song is protected', async t => {
    let transcodings = [{ preset: 'aac_160k', format: { protocol: 'cbc-encrypted-hls' } }];
    answer(t, {
        'api-v2.soundcloud.com/resolve': () => ({ duration: 5, media: { transcodings } }),
        'https://soundcloud.com/': '<script>window.__sc_version="1234567890"</script>{"hydratable":"apiClient","data":{"id":"client"}}',
    });
    const get = () => soundcloud({ author: 'a', song: 'b' });
    assert.deepEqual(await get(), { error: 'content.drm' });
    transcodings = [];
    assert.deepEqual(await get(), { error: 'fetch.empty' });
});
