import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";

import proxy from "../src/stream/proxy.js";

const listen = async (t, handler) => {
    const server = createServer(handler);
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    t.after(() => server.close());
    return `http://127.0.0.1:${server.address().port}`;
};

test('images are saved with the extension of the format they came in', async t => {
    const source = await listen(t, (req, res) => {
        res.setHeader('content-type', decodeURIComponent(req.url.slice(1)));
        res.end('data');
    });

    let streamInfo;
    const tunnel = await listen(t, (_, res) => {
        // the parts of express that the proxy needs
        res.status = code => { res.statusCode = code; return res; };
        proxy(streamInfo, res);
    });

    const getName = async (filename, type) => {
        streamInfo = { filename, service: 'instagram', urls: `${source}/${encodeURIComponent(type)}` };
        const response = await fetch(tunnel);
        assert.equal(await response.text(), 'data');
        return /filename="([^"]+)"/.exec(response.headers.get('content-disposition'))[1];
    };

    assert.equal(await getName('post.jpg', 'image/webp'), 'post.webp');
    assert.equal(await getName('post.webp', 'image/jpeg; charset=binary'), 'post.jpg');
    assert.equal(await getName('post.jpeg', 'image/jpeg'), 'post.jpeg');
    assert.equal(await getName('post.jpg', 'application/octet-stream'), 'post.jpg');
    assert.equal(await getName('song.mp3', 'image/jpeg'), 'song.mp3');
});
