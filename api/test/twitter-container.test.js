import assert from "node:assert/strict";
import { test } from "node:test";

import { env } from "../src/config.js";
import twitter from "../src/processing/services/twitter.js";

env.apiURL = 'http://127.0.0.1:9900/';

// the part of an mp4 file that says how long its first track is
const header = (timescale, seconds) => {
    const units = BigInt(timescale) * BigInt(seconds);
    const isLong = units > 0xffffffffn;
    const box = Buffer.alloc(200);
    box.write('mdhd', 100, 'latin1');
    box[104] = Number(isLong);
    if (isLong) {
        box.writeUInt32BE(timescale, 124);
        box.writeBigUInt64BE(units, 128);
    } else {
        box.writeUInt32BE(timescale, 116);
        box.writeUInt32BE(Number(units), 120);
    }
    return box;
};

const video = name => ({
    type: 'video',
    media_url_https: 'https://example.invalid/cover.jpg',
    video_info: { variants: [{ content_type: 'video/mp4', bitrate: 1, url: `https://example.invalid/${name}.mp4` }] },
});

const respondWith = (t, media, files) => t.mock.method(globalThis, 'fetch', async link => {
    const url = String(link);
    if (url.includes('guest/activate')) return Response.json({ guest_token: '1' });
    if (url.includes('/graphql/')) return Response.json({ data: { threaded_conversation_with_injections_v2: { instructions: [{
        type: 'TimelineAddEntries',
        entries: [{ entryId: 'tweet-1', content: { itemContent: { tweet_results: { result: {
            __typename: 'Tweet', legacy: { extended_entities: { media } }
        } } } } }],
    }] } } });

    const file = files[new URL(url).pathname];
    if (!file) throw new Error('refused');
    return new Response(file, { status: 206 });
});

test('twitter videos are repackaged only if players could misread their length', async t => {
    const files = {};
    respondWith(t, [ video('a') ], files);
    const getType = async file => {
        files['/a.mp4'] = file;
        return (await twitter({ id: '1' })).type;
    };

    assert.equal(await getType(header(90_000, 3600)), 'proxy');
    assert.equal(await getType(header(9_000_000, 12)), 'proxy');
    assert.equal(await getType(header(900_000_000, 3)), 'remux');
    assert.equal(await getType(header(900_000_000, 82)), 'remux');

    // the original is still better than nothing
    assert.equal(await getType(Buffer.from('something else')), 'proxy');
    assert.equal(await getType(undefined), 'proxy');
});

test('every video of a post is checked', async t => {
    respondWith(t, [ video('good'), video('bad') ], {
        '/good.mp4': header(90_000, 60),
        '/bad.mp4': header(900_000_000, 60),
    });
    const { picker } = await twitter({ id: '1' });
    assert.equal(picker[0].url, 'https://example.invalid/good.mp4');
    assert.match(picker[1].url, /^http:\/\/127\.0\.0\.1:9900\/tunnel/);
});
