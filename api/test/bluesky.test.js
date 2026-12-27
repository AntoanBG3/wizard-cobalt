import assert from "node:assert/strict";
import { test } from "node:test";

import { env } from "../src/config.js";
import bluesky from "../src/processing/services/bluesky.js";

env.apiURL = 'http://127.0.0.1:9900/';

const respondWith = (t, embed) => t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ thread: { post: { embed } } }));

const getPost = (user = 'user.example') => bluesky({ user, post: '1' });

const image = id => ({ fullsize: `https://cdn.bsky.app/img/feed_fullsize/plain/did/${id}` });
const images = { $type: 'app.bsky.embed.images#view', images: [image('a')] };

test('bluesky images are requested in the format that they are named after', async t => {
    respondWith(t, images);
    const post = await getPost('did:plc:abc');
    assert.equal(post.urls, `${image('a').fullsize}@jpeg`);
    assert.equal(post.filename, 'bluesky_did_plc_abc_1.jpg');
});

test('bluesky images can be attached to a quote', async t => {
    respondWith(t, { $type: 'app.bsky.embed.recordWithMedia#view', media: images, record: {} });
    assert.equal((await getPost()).urls, `${image('a').fullsize}@jpeg`);
});

test('bluesky galleries return all of their images', async t => {
    respondWith(t, { $type: 'app.bsky.embed.gallery#view', items: ['a', 'b', 'c', 'd', 'e'].map(image) });
    const { picker } = await getPost();
    assert.deepEqual(picker.map(item => item.url), ['a', 'b', 'c', 'd', 'e'].map(id => `${image(id).fullsize}@jpeg`));
});

test('bluesky returns gifs, but not other links', async t => {
    const external = uri => ({ $type: 'app.bsky.embed.external#view', external: { uri } });

    for (const host of ['media.tenor.com', 'static.klipy.com']) {
        respondWith(t, external(`https://${host}/a/b.gif?hh=1&ww=1`));
        const post = await getPost();
        assert.equal(String(post.urls), `https://${host}/a/b.gif`);
        assert.equal(post.filename, 'bluesky_user.example_1.gif');
    }

    for (const uri of ['https://example.invalid/b.gif', undefined]) {
        respondWith(t, external(uri));
        assert.deepEqual(await getPost(), { error: 'fetch.empty' });
    }
});
