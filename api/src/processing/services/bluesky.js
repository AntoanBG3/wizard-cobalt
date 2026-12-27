import HLS from "hls-parser";
import { cobaltUserAgent } from "../../config.js";
import { createStream } from "../../stream/manage.js";

const extractVideo = async ({ media, filename, dispatcher }) => {
    let urlMasterHLS = media?.playlist;

    if (!urlMasterHLS || !urlMasterHLS.startsWith("https://video.bsky.app/")) {
        return { error: "fetch.empty" };
    }

    urlMasterHLS = urlMasterHLS.replace(
        "video.bsky.app/watch/",
        "video.cdn.bsky.app/hls/"
    );

    const masterHLS = await fetch(urlMasterHLS, { dispatcher })
        .then(r => {
            if (r.status !== 200) return;
            return r.text();
        })
        .catch(() => {});

    if (!masterHLS) return { error: "fetch.empty" };

    const video = HLS.parse(masterHLS)
            ?.variants
            ?.reduce((a, b) => a?.bandwidth > b?.bandwidth ? a : b);

    const videoURL = new URL(video.uri, urlMasterHLS).toString();

    return {
        urls: videoURL,
        filename: `${filename}.mp4`,
        audioFilename: `${filename}_audio`,
        isHLS: true,
    }
}

// bluesky's cdn returns webp images unless it's asked for another format
const jpegURL = (url) => /@\w+$/.test(url) ? url : `${url}@jpeg`;

const extractImages = ({ images, filename, alwaysProxy }) => {
    images = images?.filter(image => image.fullsize);

    if (!images || images.length === 0) {
        return { error: "fetch.empty" };
    }

    if (images.length === 1) return {
        urls: jpegURL(images[0].fullsize),
        isPhoto: true,
        filename: `${filename}.jpg`,
    }

    const picker = images.map((image, i) => {
        let url = jpegURL(image.fullsize);
        let proxiedImage = createStream({
            service: "bluesky",
            type: "proxy",
            url,
            filename: `${filename}_${i + 1}.jpg`,
        });

        if (alwaysProxy) url = proxiedImage;

        return {
            type: "photo",
            url,
            thumb: proxiedImage,
        }
    });

    return { picker };
}

const gifHosts = new Set(["media.tenor.com", "static.klipy.com"]);

const extractGif = ({ url, filename }) => {
    const gifUrl = URL.parse(url);

    if (!gifHosts.has(gifUrl?.hostname)) {
        return { error: "fetch.empty" };
    }

    // remove downscaling params from gif url
    // such as "?hh=498&ww=498"
    gifUrl.search = "";

    return {
        urls: gifUrl,
        isPhoto: true,
        filename: `${filename}.gif`,
    }
}

export default async function ({ user, post, alwaysProxy, dispatcher }) {
    const apiEndpoint = new URL("https://public.api.bsky.app/xrpc/app.bsky.feed.getPostThread?depth=0&parentHeight=0");
    apiEndpoint.searchParams.set(
        "uri",
        `at://${user}/app.bsky.feed.post/${post}`
    );

    const getPost = await fetch(apiEndpoint, {
        headers: {
            "user-agent": cobaltUserAgent,
        },
        dispatcher
    }).then(r => r.json()).catch(() => {});

    if (!getPost) return { error: "fetch.empty" };

    if (getPost.error) {
        switch (getPost.error) {
            case "NotFound":
            case "InternalServerError":
                return { error: "content.post.unavailable" };
            case "InvalidRequest":
                return { error: "link.unsupported" };
            default:
                return { error: "content.post.unavailable" };
        }
    }

    // media can be attached on its own or together with a quoted post
    let embed = getPost.thread?.post?.embed;
    if (embed?.$type === "app.bsky.embed.recordWithMedia#view") {
        embed = embed.media;
    }

    // users can be linked by their did, which has colons in it
    const filename = `bluesky_${user.replaceAll(":", "_")}_${post}`;

    switch (embed?.$type) {
        case "app.bsky.embed.video#view":
            return extractVideo({
                media: embed,
                filename,
                dispatcher,
            });

        case "app.bsky.embed.images#view":
            return extractImages({
                images: embed.images,
                filename,
                alwaysProxy
            });

        // posts with more than 4 images
        case "app.bsky.embed.gallery#view":
            return extractImages({
                images: embed.items,
                filename,
                alwaysProxy
            });

        case "app.bsky.embed.external#view":
            return extractGif({
                url: embed.external?.uri,
                filename,
            });
    }

    return { error: "fetch.empty" };
}
