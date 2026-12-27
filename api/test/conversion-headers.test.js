import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";

import { genericUserAgent } from "../src/config.js";
import { internalStream } from "../src/stream/internal.js";

test('files are requested with the headers of a browser when they are converted', async t => {
    let received;
    const source = createServer((req, res) => {
        received = req.headers;
        res.end('data');
    });
    // what the internal tunnel does with a request from ffmpeg
    const tunnel = createServer((req, res) => {
        res.status = code => { res.statusCode = code; return res; };
        internalStream({
            service: 'tiktok',
            url: `http://127.0.0.1:${source.address().port}/video.mp4`,
            headers: new Map([ ['cookie', 'a=b'], ...Object.entries(req.headers) ]),
            controller: new AbortController(),
        }, res);
    });
    for (const server of [source, tunnel]) {
        await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
        t.after(() => server.close());
    }

    const response = await fetch(`http://127.0.0.1:${tunnel.address().port}`, {
        headers: { 'user-agent': 'Lavf/61.7.100', range: 'bytes=0-' }
    });
    assert.equal(await response.text(), 'data');
    assert.equal(received['user-agent'], genericUserAgent);
    assert.equal(received.referer, 'https://www.tiktok.com/');
    assert.equal(received.cookie, 'a=b');
    assert.equal(received.range, 'bytes=0-');
    assert.equal(received.host, `127.0.0.1:${source.address().port}`);
});
