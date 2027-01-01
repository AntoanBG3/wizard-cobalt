import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

if (!process.argv[2]) throw Error('Run node demo/build.mjs NEW_DIRECTORY from the repository root');
const out = resolve(process.argv[2]);
mkdirSync(out);
const copy = (src, dest) => copyFileSync(src, join(out, dest));
const page = 'wizard/page/';
const css = 'demo/node_modules/98.css/';
const version = JSON.parse(readFileSync(css + 'package.json', 'utf8')).version;
const pageVersion = readFileSync('wizard/page.Dockerfile', 'utf8').match(/98\.css@([\d.]+)/)?.[1];
if (version !== pageVersion) {
    throw Error('Match the demo version of 98.css to wizard/page.Dockerfile');
}
for (const name of ['style.css', 'icon.svg', 'downloader.png']) copy(page + name, name);
for (const name of ['98.css', 'ms_sans_serif.woff2', 'ms_sans_serif_bold.woff2',
    'ms_sans_serif.woff', 'ms_sans_serif_bold.woff']) copy(css + 'dist/' + name, name);
copy(css + 'LICENSE', '98-LICENSE');
copy('LICENSE', 'LICENSE');
copy('demo/demo.css', 'demo.css');
mkdirSync(join(out, 'samples'));
for (const name of ['Lagoon.png', 'Orbit.png', 'Dunes.png', 'Summit.png', 'Wind.mp3',
    'Summit.mp4', 'Summit.srt', 'Summit.txt']) copy('demo/samples/' + name, 'samples/' + name);

const base = 'https://antoanbg3.github.io/wizard-cobalt/';
const title = 'wizard-cobalt · Downloader demo';
const description = 'Pick a postcard, save a silent video or download timed subtitles in a Windows 98 interface.';
const html = readFileSync(page + 'index.html', 'utf8')
    .replace(/<meta name="robots".*? <link rel="icon"/s, `<title>${title}</title>
    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'none'; img-src 'self' data:; base-uri 'none'; form-action 'none'; object-src 'none'">
    <meta name="referrer" content="no-referrer">
    <meta name="description" content="${description}">
    <link rel="canonical" href="${base}">
    <meta property="og:type" content="website">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:url" content="${base}">
    <meta property="og:image" content="${base}downloader.png">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="Downloader with a filmstrip, download arrow and musical note">
    <meta name="twitter:card" content="summary_large_image">
    <link rel="icon"`)
    .replace('<script src="config.js"></script>', '<link rel="stylesheet" href="demo.css">')
    .replace('<body>', `<body>
    <header>
        <strong>Downloader demo</strong> · <a href="https://github.com/AntoanBG3/wizard-cobalt">View on GitHub</a>
        <p>Press Download to pick a postcard. Switch modes for wind audio, a silent clip or captions. Only sample files are available.</p>
        <noscript>Enable JavaScript to try the demo.</noscript>
    </header>`)
    .replace(/Paste a link from [^<]+/, 'Sample post')
    .replace('id="url"', 'id="url" disabled')
    .replace(/placeholder="[^"]+"/, 'value="https://example.org/postcards"')
    .replace('id="paste-button"', 'id="paste-button" hidden')
    .replace('id="direct-options"', 'id="direct-options" hidden');
if (!html.includes('connect-src') || !html.includes('Sample post') ||
    !html.includes('value="https://example.org/postcards"')) {
    throw Error('Check the page template');
}
writeFileSync(join(out, 'index.html'), html);
// Scope the sample transport to the unmodified client. The demo has no network API.
const client = readFileSync(page + 'app.js', 'utf8');
const demo = readFileSync('demo/demo.js', 'utf8');
writeFileSync(join(out, 'app.js'), demo + '\n{\nconst fetch = sampleResponse;\n' + client + '\n}\n');
writeFileSync(join(out, '.nojekyll'), '');
