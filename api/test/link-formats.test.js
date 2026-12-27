import assert from "node:assert/strict";
import { test } from "node:test";

import { testers } from "../src/processing/service-patterns.js";
import facebook from "../src/processing/services/facebook.js";
import { extract, normalizeURL } from "../src/processing/url.js";

const status = '1697304622749086011';
const clip = 'TubularInventiveSardine';

const formats = {
    'https://www.threads.com/@user/post/C8vVGqjP1Ab/start-of-the-text': ['threads', { user: 'user', postId: 'C8vVGqjP1Ab' }],
    'https://www.threads.net/@user/post/C8vVGqjP1Ab/embed': ['threads', { user: 'user', postId: 'C8vVGqjP1Ab' }],
    'https://www.threads.com/t/C8vVGqjP1Ab': ['threads', { postId: 'C8vVGqjP1Ab' }],

    'https://vimeo.com/channels/staffpicks/440421012': ['vimeo', { id: '440421012' }],
    'https://vimeo.com/showcase/123/video/440421012': ['vimeo', { id: '440421012' }],
    'https://player.vimeo.com/video/440421012?h=abcdef1234': ['vimeo', { id: '440421012', password: 'abcdef1234' }],
    'https://vimeo.com/440421012/abcdef1234': ['vimeo', { id: '440421012', password: 'abcdef1234' }],

    'https://m.ok.ru/video/4756731464244': ['ok', { id: '4756731464244' }],

    'https://vksport.vkvideo.ru/video-1_2': ['vk', { ownerId: '-1', videoId: '2' }],
    'https://m.vkvideo.ru/video-1_2': ['vk', { ownerId: '-1', videoId: '2' }],
    'https://m.vk.ru/clip-1_2': ['vk', { ownerId: '-1', videoId: '2' }],
    'https://vkvideo.ru/playlist/-1_9/video-1_2': ['vk', { ownerId: '-1', videoId: '2' }],
    'https://vk.com/wall-1_9?z=video-1_2%2Fabc': ['vk', { ownerId: '-1', videoId: '2' }],
    'https://vk.com/video_ext.php?oid=-1&id=2&hash=a': ['vk', { ownerId: '-1', videoId: '2' }],

    [`https://www.x.com/user/status/${status}`]: ['twitter', { id: status }],
    [`https://mobile.x.com/user/status/${status}`]: ['twitter', { id: status }],
    [`https://fxtwitter.com/user/status/${status}`]: ['twitter', { id: status }],
    [`https://x.com/i/web/status/${status}`]: ['twitter', { id: status }],
    [`https://x.com/user/status/${status}/analytics`]: ['twitter', { id: status }],
    [`https://x.com/user/status/${status}/photo/2`]: ['twitter', { id: status, index: '2' }],

    'https://redd.it/1abcde': ['reddit', { id: '1abcde' }],
    'https://v.redd.it/abcdef': ['reddit', { shortId: 'abcdef' }],
    'https://www.reddit.com/gallery/1abcde': ['reddit', { id: '1abcde' }],
    'https://www.reddit.com/r/sub/comments/1abcde/title/kq1abc/': ['reddit', { id: '1abcde', commentId: 'kq1abc' }],

    'https://www.instagram.com/user/reels/ABC123def/': ['instagram', { postId: 'ABC123def' }],
    'https://www.instagram.com/p/ABC123def/embed/captioned/': ['instagram', { postId: 'ABC123def' }],
    'https://instagr.am/p/ABC123def/': ['instagram', { postId: 'ABC123def' }],

    'https://www.dailymotion.com/embed/video/x8t1eho': ['dailymotion', { id: 'x8t1eho' }],
    'https://geo.dailymotion.com/player/x1.html?video=x8t1eho': ['dailymotion', { id: 'x8t1eho' }],

    'https://www.tiktok.com/embed/v2/7123456789012345678': ['tiktok', { postId: '7123456789012345678' }],
    'https://www.tiktok.com/player/v1/7123456789012345678': ['tiktok', { postId: '7123456789012345678' }],

    [`https://m.twitch.tv/clip/${clip}`]: ['twitch', { clip }],
    [`https://clips.twitch.tv/embed?clip=${clip}&parent=a`]: ['twitch', { clip }],
    [`https://clips.twitch.tv/${clip}`]: ['twitch', { clip }],
    'https://player.twitch.tv/?video=v2970037750&parent=a': ['twitch', { vodId: '2970037750' }],

    'https://www.facebook.com/share/1DBzWMsx1W/': ['facebook', { shareId: '1DBzWMsx1W' }],
    'https://www.facebook.com/share/r/1DBzWMsx1W/': ['facebook', { shareType: 'r', id: '1DBzWMsx1W' }],
    'https://www.facebook.com/plugins/video.php?href=https%3A%2F%2Fwww.facebook.com%2Freel%2F123%2F': ['facebook', { id: '123' }],

    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ': ['youtube', { id: 'dQw4w9WgXcQ' }],
    'https://www.tumblr.com/dashboard/blog/user/123456789': ['tumblr', { user: 'user', id: '123456789' }],
    'https://player.bilibili.com/player.html?bvid=BV18i4y1m7xV&page=2': ['bilibili', { comId: 'BV18i4y1m7xV', partId: '2' }],
};

test('links are recognised in every form they are shared in', () => {
    for (const [ link, [ service, expected ] ] of Object.entries(formats)) {
        const { host, patternMatch, error } = extract(normalizeURL(link));
        assert.equal(host, service, `${link}: ${error}`);
        assert.ok(testers[host](patternMatch), link);
        for (const [ key, value ] of Object.entries(expected)) {
            assert.equal(patternMatch[key], value, `${link}: ${key}`);
        }
    }
});

test('lookalike domains are not recognised', () => {
    for (const link of [
        `https://evil.x.com/user/status/${status}`,
        `https://x.com.example/user/status/${status}`,
        'https://evil.vk.ru/video-1_2',
        'https://vkvideo.example/video-1_2',
        'https://redd.example/1abcde',
        'https://www.facebook.com/plugins/video.php?href=https%3A%2F%2Fexample.com%2Freel%2F123%2F',
        'https://www.facebook.com/plugins/video.php?href=nonsense',
    ]) {
        const { patternMatch } = extract(normalizeURL(link));
        assert.equal(patternMatch, undefined, link);
    }
});

test('facebook share links can lead to a video or a photo', async t => {
    let pages;
    t.mock.method(globalThis, 'fetch', async link => {
        const [ url, body ] = pages[link];
        return Object.defineProperty(new Response(body), 'url', { value: url });
    });

    pages = { 'https://www.facebook.com/share/abc/': [
        'https://www.facebook.com/reel/1', '"browser_native_hd_url":"https:\\/\\/example.invalid\\/a.mp4"'
    ] };
    assert.equal((await facebook({ shareId: 'abc' })).urls, 'https://example.invalid/a.mp4');

    pages = {
        'https://www.facebook.com/share/abc/': ['https://www.facebook.com/photo.php?fbid=5', '<html>'],
        'https://web.facebook.com/photo/?fbid=5': ['', '"__isNode":"Photo","id":"5","image":{"uri":"https:\\/\\/example.invalid\\/a.jpg"}'],
    };
    const photo = await facebook({ shareId: 'abc' });
    assert.equal(photo.urls, 'https://example.invalid/a.jpg');
    assert.equal(photo.filename, 'facebook_5.jpg');
});
