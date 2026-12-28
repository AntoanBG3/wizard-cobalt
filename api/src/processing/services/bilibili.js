import { env, genericUserAgent } from "../../config.js";
import { resolveRedirectingURL } from "../url.js";

// TO-DO: downloads above 1080p (they require an account)

function getBest(content) {
    return content?.filter(v => v.baseUrl || v.url)
                .map(v => (v.baseUrl = v.baseUrl || v.url, v))
                .reduce((a, b) => a?.bandwidth > b?.bandwidth ? a : b);
}

function extractBestQuality(dashData) {
    const bestVideo = getBest(dashData.video),
          bestAudio = getBest(dashData.audio);

    if (!bestVideo || !bestAudio) return [];
    return [ bestVideo, bestAudio ];
}

const headers = {
    "user-agent": genericUserAgent,
    referer: "https://www.bilibili.com/",
}

// quality ids that bilibili uses for single files with both video and audio
const fileQualities = { 80: 1080, 64: 720, 32: 480, 16: 360 };

const getVideoInfo = async (id, dispatcher) => {
    const html = await fetch(`https://www.bilibili.com/video/${id}/`, { headers, dispatcher })
                        .then(r => r.ok ? r.text() : undefined)
                        .catch(() => {});

    const state = html?.split("window.__INITIAL_STATE__=")[1]?.split(";(function")[0];
    try {
        return JSON.parse(state);
    } catch {}
}

const getStreams = async (bvid, cid, params, dispatcher) => {
    const url = new URL("https://api.bilibili.com/x/player/wbi/playurl");
    url.search = new URLSearchParams({ bvid, cid, ...params });

    const response = await fetch(url, { headers, dispatcher })
                            .then(r => r.json())
                            .catch(() => {});

    if (response?.code === 0) return response.data;
}

// without an account, 720p and 1080p are only available as a single file
const getFile = async (bvid, cid, quality, dispatcher) => {
    const data = await getStreams(bvid, cid, {
        qn: quality >= 1080 ? 80 : quality >= 720 ? 64 : quality >= 480 ? 32 : 16,
        fnval: 1,
        platform: "html5",
        high_quality: 1,
    }, dispatcher);

    const height = fileQualities[data?.quality];
    if (!height || data.durl?.length !== 1) return;

    const { url } = data.durl[0];

    // links to some of the files are dead
    const isAvailable = await fetch(url, {
        headers: { ...headers, range: "bytes=0-0" },
        dispatcher
    }).then(async r => {
        await r.body?.cancel();
        return r.ok;
    }).catch(() => false);

    if (isAvailable) return { url, height };
}

const getHeight = ({ width, height }) => Math.min(width, height);

const getSeparateStreams = async (bvid, cid, quality, dispatcher) => {
    const { dash } = await getStreams(bvid, cid, { qn: 80, fnval: 16 }, dispatcher) || {};
    const videos = dash?.video?.filter(v => v.codecs?.startsWith("avc1"));
    if (!videos?.length) return;

    const matching = videos.filter(v => getHeight(v) <= quality);
    const video = getBest(matching.length ? matching : [
        videos.reduce((a, b) => getHeight(a) < getHeight(b) ? a : b)
    ]);

    return { video, audio: getBest(dash.audio || []) };
}

async function com_download({ id, partId, quality, isAudioOnly, dispatcher }) {
    const info = await getVideoInfo(id, dispatcher);
    if (!info) return { error: "fetch.fail" };

    const { videoData } = info;
    if (!videoData?.bvid) {
        return { error: info.error?.code ? "content.video.unavailable" : "fetch.empty" };
    }

    const part = videoData.pages?.find(p => p.page === Number(partId || 1));
    if (!part) return { error: "fetch.empty" };

    if (part.duration > env.durationLimit) {
        return { error: "content.too_long" };
    }

    const { bvid } = videoData;
    const maxHeight = quality === "max" ? 9999 : Number(quality);

    let urls, height;

    const separate = await getSeparateStreams(bvid, part.cid, maxHeight, dispatcher);
    if (isAudioOnly) {
        if (!separate?.audio) return { error: "fetch.empty" };
        urls = [separate.video.baseUrl, separate.audio.baseUrl];
    } else {
        const separateHeight = separate ? getHeight(separate.video) : 0;

        if (separateHeight < Math.min(maxHeight, 1080)) {
            const file = await getFile(bvid, part.cid, maxHeight, dispatcher);
            if (file && (file.height > separateHeight || !separate)) {
                urls = file.url;
                height = file.height;
            }
        }

        if (!urls && separate) {
            const { video, audio } = separate;
            urls = audio ? [video.baseUrl, audio.baseUrl] : video.baseUrl;
            height = separateHeight;
        }
    }

    if (!urls) return { error: "fetch.empty" };

    // parts have their own titles, but only say something when there's more than one
    const title = [
        videoData.title,
        videoData.pages.length > 1 && part.part
    ].filter(Boolean).join(" - ");

    const fileMetadata = {
        title: title.trim(),
        artist: videoData.owner?.name?.trim(),
    }

    return {
        urls,
        fileMetadata,
        filenameAttributes: {
            service: "bilibili",
            id: partId ? `${id}_${partId}` : id,
            title: fileMetadata.title,
            author: fileMetadata.artist,
            resolution: `${height}p`,
            qualityLabel: `${height}p`,
            extension: "mp4",
        },
    };
}

async function tv_download(id) {
    const url = new URL(
        'https://api.bilibili.tv/intl/gateway/web/playurl'
        + '?s_locale=en_US&platform=web&qn=64&type=0&device=wap'
        + '&tf=0&spm_id=bstar-web.ugc-video-detail.0.0&from_spm_id='
    );

    url.searchParams.set('aid', id);

    const { data } = await fetch(url).then(a => a.json());
    if (!data?.playurl?.video) {
        return { error: "fetch.empty" };
    }

    const [ video, audio ] = extractBestQuality({
        video: data.playurl.video.map(s => s.video_resource)
                                 .filter(s => s.codecs.includes('avc1')),
        audio: data.playurl.audio_resource
    });

    if (!video || !audio) {
        return { error: "fetch.empty" };
    }

    if (video.duration > env.durationLimit * 1000) {
        return { error: "content.too_long" };
    }

    return {
        urls: [video.url, audio.url],
        audioFilename: `bilibili_tv_${id}_audio`,
        filename: `bilibili_tv_${id}.mp4`
    };
}

export default async function({ comId, tvId, comShortLink, partId, quality, isAudioOnly, dispatcher }) {
    if (comShortLink) {
        const patternMatch = await resolveRedirectingURL(`https://b23.tv/${comShortLink}`, dispatcher);
        comId = patternMatch?.comId;
        partId = patternMatch?.partId;
    }

    if (comId) {
        return com_download({ id: comId, partId, quality, isAudioOnly, dispatcher });
    } else if (tvId) {
        return tv_download(tvId);
    }

    return { error: "fetch.fail" };
}
