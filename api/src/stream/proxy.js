import { request } from "undici";
import { create as contentDisposition } from "content-disposition-header";

import { destroyInternalStream } from "./manage.js";
import { getHeaders, closeRequest, closeResponse, pipe } from "./shared.js";
import { createAgent, followRedirects } from "../misc/dispatcher.js";
import { describeError, getCompletion, logEvent } from "../misc/event-log.js";

const defaultAgent = followRedirects(createAgent(), 16);

const imageExtensions = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/avif': 'avif',
    'image/heic': 'heic',
};

// sites can switch to another image format at any time,
// so the format is only known once the image is there
const fixImageExtension = (filename, contentType) => {
    const extension = imageExtensions[contentType?.split(';', 1)[0].trim().toLowerCase()];
    const current = /\.(jpe?g|png|webp|gif|avif|heic)$/i.exec(filename)?.[1].toLowerCase();
    if (!extension || !current || current.replace('jpeg', 'jpg') === extension) return filename;
    return `${filename.slice(0, -current.length)}${extension}`;
}

export default async function (streamInfo, res) {
    const abortController = new AbortController();
    const cleanup = () => {
        closeRequest(abortController);
        destroyInternalStream(streamInfo.urls);
    };
    let status;
    const logFailure = (error) => logEvent('stream', {
        req: res.req?._logId, svc: streamInfo.service, stage: 'proxy', status,
        ...(error && describeError(error, [streamInfo.urls, streamInfo.filename])),
    });
    const shutdown = (error) => {
        // a client that went away is not a failure
        const clientLeft = res.destroyed && getCompletion(res) === 'cancelled';
        if (error && !clientLeft && !abortController.signal.aborted) logFailure(error);
        cleanup();
        closeResponse(res);
    };

    try {
        const { body: stream, headers, statusCode } = await request(streamInfo.urls, {
            headers: {
                ...getHeaders(streamInfo.service),
                Range: streamInfo.range
            },
            signal: abortController.signal,
            dispatcher: defaultAgent,
        });
        status = statusCode;

        if ((statusCode !== 200 && statusCode !== 206) || headers['content-length'] === '0') {
            logFailure();
            cleanup();
            return res.status(statusCode >= 400 ? statusCode : 502)
                .type('text/plain').send('The source did not return a downloadable file.');
        }

        res.status(statusCode);
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        res.setHeader('Content-Disposition', contentDisposition(
            fixImageExtension(streamInfo.filename, headers['content-type'])
        ));
        for (const headerName of ['accept-ranges', 'content-type', 'content-length', 'content-range']) {
            if (headers[headerName]) {
                res.setHeader(headerName, headers[headerName]);
            }
        }

        pipe(stream, res, shutdown);
    } catch (error) {
        shutdown(error);
    }
}
