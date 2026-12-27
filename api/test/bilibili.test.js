import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";

import bilibili from "../src/processing/services/bilibili.js";
import { internalStream, probeInternalTunnel } from "../src/stream/internal.js";

const file = 'https://example.invalid/file.mp4';
const stream = (name, width, height) => ({
    baseUrl: `https://example.invalid/${name}.m4s`, codecs: 'avc1.64001F', bandwidth: height || 1, width, height
});

const videoData = {
    bvid: 'BV1', title: 'video', owner: { name: 'author' },
    pages: [
        { page: 1, cid: 11, part: 'one', duration: 5 },
        { page: 2, cid: 12, part: 'two', duration: 5 },
    ],
};

const respondWith = (t, { state = { error: {}, videoData }, quality = 80, fileStatus = 206 } = {}) => {
    const cids = new Set();
    t.mock.restoreAll();
    t.mock.method(globalThis, 'fetch', async link => {
        const url = new URL(link);
        if (url.hostname === 'www.bilibili.com') {
            return new Response(`<script>window.__INITIAL_STATE__=${JSON.stringify(state)};(function(){})</script>`);
        }
        if (url.hostname === 'example.invalid') {
            return new Response(null, { status: fileStatus });
        }

        cids.add(url.searchParams.get('cid'));
        return Response.json({ code: 0, data: url.searchParams.get('platform') === 'html5'
            ? { quality, durl: [{ url: file }] }
            : { dash: {
                video: [stream('360', 640, 360), stream('480', 852, 480)],
                audio: [{ baseUrl: 'https://example.invalid/audio.m4s', bandwidth: 1 }],
            } }
        });
    });
    return cids;
};

const separate = name => [`https://example.invalid/${name}.m4s`, 'https://example.invalid/audio.m4s'];

test('bilibili returns the best source for the requested quality', async t => {
    respondWith(t);
    const pick = async params => {
        const { urls, filenameAttributes } = await bilibili({ comId: 'BV1', quality: '1080', ...params });
        return [ urls, filenameAttributes.qualityLabel ];
    };

    assert.deepEqual(await pick(), [ file, '1080p' ]);
    assert.deepEqual(await pick({ quality: '480' }), [ separate('480'), '480p' ]);
    assert.deepEqual(await pick({ quality: '144' }), [ separate('360'), '360p' ]);
    assert.deepEqual((await pick({ isAudioOnly: true }))[0][1], separate('')[1]);

    // the file isn't always better, and sometimes its link is dead
    respondWith(t, { quality: 16 });
    assert.deepEqual(await pick(), [ separate('480'), '480p' ]);
    respondWith(t, { fileStatus: 404 });
    assert.deepEqual(await pick(), [ separate('480'), '480p' ]);
});

test('bilibili downloads the linked part', async t => {
    const cids = respondWith(t);
    const { filenameAttributes } = await bilibili({ comId: 'BV1', partId: '2', quality: 'max' });
    assert.deepEqual([...cids], ['12']);
    assert.equal(filenameAttributes.title, 'video - two');
    assert.equal(filenameAttributes.id, 'BV1_2');

    assert.deepEqual(await bilibili({ comId: 'BV1', partId: '3', quality: 'max' }), { error: 'fetch.empty' });
});

test('bilibili reports missing videos', async t => {
    respondWith(t, { state: { error: { code: 404 }, videoData: {} } });
    assert.deepEqual(await bilibili({ comId: 'BV1', quality: 'max' }), { error: 'content.video.unavailable' });
});

test('bilibili streams are requested in ranges', async t => {
    const size = 9_000_000;
    const ranges = [];
    const server = createServer((req, res) => {
        const [ , start, end ] = /^bytes=(\d+)-(\d+)$/.exec(req.headers.range) || [];
        ranges.push(req.headers.range);
        if (!end || Number(end) >= size) return res.writeHead(403).end();
        const length = end - start + 1;
        res.writeHead(206, { 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': length });
        res.end(req.method === 'HEAD' ? undefined : Buffer.alloc(length));
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));

    const getInfo = () => ({
        service: 'bilibili',
        url: `http://127.0.0.1:${server.address().port}/video.m4s?a=b`,
        headers: new Map(),
        controller: new AbortController(),
    });
    const tunnel = createServer((_, res) => internalStream(getInfo(), res));
    await new Promise(resolve => tunnel.listen(0, '127.0.0.1', resolve));
    t.after(() => { server.close(); tunnel.close(); });

    assert.equal(await probeInternalTunnel(getInfo()), size);
    const response = await fetch(`http://127.0.0.1:${tunnel.address().port}`);
    assert.equal(response.status, 200);
    assert.equal((await response.arrayBuffer()).byteLength, size);
    assert.deepEqual(ranges.slice(-2), ['bytes=0-7999999', 'bytes=8000000-8999999']);
});
