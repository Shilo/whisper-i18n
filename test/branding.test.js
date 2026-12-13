import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { window } from './dom.js';

const asset = path => new URL('../' + path, import.meta.url);

test('the editor and demo share one social card and the Whisper i18n icon', () => {
    const image = readFileSync(asset('editor/public/og.png'));
    assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.ok(image.length < 1_000_000);
    assert.equal(image.readUInt32BE(16), 1280);
    assert.equal(image.readUInt32BE(20), 640);
    assert.equal(image[25], 2, 'opaque RGB PNG');
    assert.ok(!existsSync(asset('example/public/og.png')));

    for (const app of ['editor', 'example']) {
        const template = window.document.createElement('template');
        template.innerHTML = readFileSync(asset(app + '/index.html'), 'utf8');
        const meta = name => template.content.querySelector(`meta[property="${name}"], meta[name="${name}"]`)?.content;
        assert.ok(meta('og:title')?.includes('Whisper i18n'));
        assert.ok(meta('og:description'));
        assert.equal(meta('og:image'), 'https://shilo.github.io/whisper-i18n/og.png');
        assert.equal(meta('og:image:width'), '1280');
        assert.equal(meta('og:image:height'), '640');
        assert.equal(meta('og:image:type'), 'image/png');
        assert.ok(meta('og:image:alt'));
        assert.equal(meta('twitter:card'), 'summary_large_image');
        assert.deepEqual(readFileSync(asset(app + '/public/favicon.svg')), readFileSync(asset('docs/brand/svg/symbol.svg')));
    }
});
