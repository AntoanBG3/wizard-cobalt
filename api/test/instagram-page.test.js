import assert from "node:assert/strict";
import { test } from "node:test";

import { env } from "../src/config.js";
import instagram from "../src/processing/services/instagram.js";

env.apiURL = 'http://127.0.0.1:9900/';

const pageWith = media => `<html><script type="application/json" data-sjs>{"require":[]}</script>
    <script type="application/json" data-sjs>${JSON.stringify({ require: [["x", { data: {
        xig_polaris_media: { code: 'fixture', if_not_gated_logged_out: media }
    } }]] })}</script></html>`;

const image = { image_versions2: { candidates: [{ url: 'https://example.invalid/cover.jpg', width: 1, height: 1 }] } };
const video = { ...image, media_type: 2, video_versions: [{ url: 'https://example.invalid/video.mp4' }] };

// everything except for the page and graphql fails, like it does without an account
const respondWith = (t, { page = '', graphql }) => t.mock.method(globalThis, 'fetch', async input => {
    const url = new URL(input);
    if (url.pathname === '/p/fixture/') return new Response(page);
    if (url.pathname === '/graphql/query') return Response.json({ data: graphql ?? null });
    return Response.json({ status: 'fail' });
});

const graphVideo = { is_video: true, display_url: 'https://example.invalid/cover.jpg' };

test('instagram takes posts from their page when there is no account', async t => {
    respondWith(t, {
        page: pageWith({ code: 'fixture', ...video }),
        graphql: { xdt_shortcode_media: graphVideo },
    });
    const post = await instagram({ postId: 'fixture' });
    assert.equal(post.urls, 'https://example.invalid/video.mp4');
    assert.equal(post.filename, 'instagram_fixture.mp4');

    respondWith(t, { page: pageWith({ code: 'fixture', ...image, carousel_media: [video, image] }) });
    const { picker } = await instagram({ postId: 'fixture' });
    assert.deepEqual(picker.map(item => item.type), ['video', 'photo']);
});

test('instagram never returns the cover of a video as a photo', async t => {
    respondWith(t, { graphql: { xdt_shortcode_media: graphVideo } });
    assert.deepEqual(await instagram({ postId: 'fixture' }), { error: 'fetch.empty' });

    respondWith(t, { graphql: { xdt_shortcode_media: { ...graphVideo, is_video: false } } });
    assert.equal((await instagram({ postId: 'fixture' })).isPhoto, true);
});

test('instagram recognises private posts and ignores the media of other ones', async t => {
    respondWith(t, { page: '{"tracePolicy":"polaris.privatePostPage"}' });
    assert.deepEqual(await instagram({ postId: 'fixture' }), { error: 'content.post.private' });

    respondWith(t, { page: pageWith({ code: 'another', ...video }) });
    assert.deepEqual(await instagram({ postId: 'fixture' }), { error: 'fetch.empty' });
});
