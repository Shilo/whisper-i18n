import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const root = join(import.meta.dirname, '..');
const cli = createRequire(import.meta.url).resolve('whisper-i18n/package.json').replace(/package\.json$/, 'bin/whisper-i18n.js');

test('every interface language has every key and placeholder of English, and the code uses only keys that exist', () => {
	// The library's own checker; it exits 1 on a missing key, a placeholder mismatch or an undefined key.
	const out = execFileSync(process.execPath, [cli, 'check', '--dir', 'src/locales', '--source', 'en', '--usage', 'src', '--json'], {
		cwd: root,
		encoding: 'utf8'
	});
	assert.ok(JSON.parse(out));
});

test('the editor ships the ten interface languages', () => {
	const ids = readdirSync(join(root, 'src', 'locales')).map((f) => f.replace(/\.json$/, '')).sort();
	assert.deepEqual(ids, ['de', 'en', 'es', 'fr', 'id', 'ja', 'ko', 'pt-BR', 'tr', 'zh-Hans']);
});
