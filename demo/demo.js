'use strict';

window.WIZARD_CONFIG = { apiUrl: location.origin };
const sample = name => new URL('samples/' + name, location.href).href;
async function sampleResponse(url, { body }) {
    const json = data => new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
    if (!body) return json({ cobalt: { version: 'demo' } });
    const { downloadMode, captionFormat } = JSON.parse(body);
    if (downloadMode === 'auto') {
        return json({
            status: 'picker',
            picker: ['Lagoon.png', 'Orbit.png', 'Dunes.png', 'Summit.png'].map(name =>
                ({ type: 'photo', url: sample(name), thumb: sample(name) })),
        });
    }
    const filename = downloadMode === 'captions' ? 'Summit.' + (captionFormat === 'srt' ? 'srt' : 'txt')
        : downloadMode === 'mute' ? 'Summit.mp4' : 'Wind.mp3';
    return json({ status: 'redirect', filename, url: sample(filename) });
}

function updatePost() {
    const mode = document.querySelector('input[name=mode]:checked').value;
    document.getElementById('url').value = 'https://example.org/' +
        ({ auto: 'postcards', audio: 'wind', mute: 'summit', captions: 'summit' })[mode];
    document.getElementById('direct-options').hidden = true;
    document.getElementById('save-file').hidden = true;
    document.getElementById('status').textContent = 'Ready';
}
// The client handles URL fragments at startup. Set the sample after that, before load.
document.addEventListener('DOMContentLoaded', updatePost);
window.addEventListener('pageshow', event => {
    if (event.persisted) updatePost();
});
document.addEventListener('change', updatePost);
document.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (link && link.origin === location.origin) {
        link.download = link.pathname.split('/').pop();
        link.removeAttribute('target');
    }
}, true);
