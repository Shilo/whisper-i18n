import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { window } from './dom.js';
import { usedBy } from '../example/used-by.js';

const asset = path => new URL('../' + path, import.meta.url);

test('the homepage and editor share one social card and the Whisper i18n icon', () => {
    const image = readFileSync(asset('editor/public/og.png'));
    assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.ok(image.length < 1_000_000);
    assert.equal(image.readUInt32BE(16), 1280);
    assert.equal(image.readUInt32BE(20), 640);
    assert.equal(image[25], 2, 'opaque RGB PNG');
    assert.ok(!existsSync(asset('example/public/og.png')));

    // The homepage is the site's root, and the editor sits beside it.
    for (const [app, url] of [['example', ''], ['editor', 'editor/']]) {
        const template = window.document.createElement('template');
        template.innerHTML = readFileSync(asset(app + '/index.html'), 'utf8');
        const meta = name => template.content.querySelector(`meta[property="${name}"], meta[name="${name}"]`)?.content;
        assert.ok(meta('og:title')?.includes('Whisper i18n'));
        assert.ok(meta('og:description'));
        assert.equal(meta('og:url'), 'https://shilo.github.io/whisper-i18n/' + url);
        assert.equal(meta('og:image'), 'https://shilo.github.io/whisper-i18n/og.png');
        assert.equal(meta('og:image:width'), '1280');
        assert.equal(meta('og:image:height'), '640');
        assert.equal(meta('og:image:type'), 'image/png');
        assert.ok(meta('og:image:alt'));
        assert.equal(meta('twitter:card'), 'summary_large_image');
        const icon = template.content.querySelector('link[rel="icon"][type="image/svg+xml"]').getAttribute('href');
        assert.deepEqual(readFileSync(asset(app + '/public' + icon)), readFileSync(asset('editor/public/brand/favicon.svg')));
    }
});

test('brand downloads resolve to public files and the ICO contains the three published PNGs', () => {
    const guide = readFileSync(asset('docs/brand.md'), 'utf8');
    const downloads = [...guide.matchAll(/\]\(https:\/\/shilo\.github\.io\/whisper-i18n\/([^)]+)\)/g)];
    for (const [, path] of downloads) assert.ok(existsSync(asset('editor/public/' + path)), path);

    const ico = readFileSync(asset('editor/public/brand/favicon.ico'));
    assert.equal(ico.readUInt16LE(4), 3);
    for (const [i, size] of [16, 32, 48].entries()) {
        const entry = 6 + 16 * i;
        const offset = ico.readUInt32LE(entry + 12);
        const png = readFileSync(asset(`editor/public/brand/favicon-${size}.png`));
        assert.equal(png.readUInt32BE(16), size);
        assert.equal(png.readUInt32BE(20), size);
        assert.deepEqual(ico.subarray(offset, offset + ico.readUInt32LE(entry + 8)), png);
    }
});

test('the README, npm and the homepage describe the project in the same words', () => {
    const read = path => readFileSync(asset(path), 'utf8');
    const { title, lede } = JSON.parse(read('example/src/locales/en.json')).hero;
    const description = lede.replace('{size}', '1.4 kB');
    assert.ok(read('README.md').includes(`**${title}** ${description}`));
    assert.equal(JSON.parse(read('package.json')).description, `${title} ${description}`);
    assert.ok(read('example/index.html').includes(`name="description" content="${title} ${description}"`));
});

test('the homepage lists every app the README says uses the library', () => {
    const list = readFileSync(asset('README.md'), 'utf8').split('## Used by')[1].split('## License')[0];
    const apps = usedBy();
    assert.equal(apps.length, list.match(/^\d+\. /gm).length);
    assert.ok(apps.every(({ name, href }) => name && href.startsWith('https://')));
});
