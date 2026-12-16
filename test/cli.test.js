import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { main, flatten } from '../bin/whisper-i18n.js';

/** A throwaway project: `{ 'src/locales/en.json': {...}, 'src/App.svelte': '...' }`. */
function project(files, t) {
    const cwd = mkdtempSync(join(tmpdir(), 'whisper-cli-'));
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    for (const [path, content] of Object.entries(files)) {
        mkdirSync(dirname(join(cwd, path)), { recursive: true });
        writeFileSync(join(cwd, path), typeof content === 'string' ? content : JSON.stringify(content, null, 4) + '\n');
    }
    return {
        cwd,
        run: (...argv) => main(argv, cwd),
        json: (...argv) => JSON.parse(main([...argv, '--json'], cwd).out),
        read: path => readFileSync(join(cwd, path), 'utf8'),
    };
}

const en = {
    hello: 'Hello {name}!',
    nav: { home: 'Home', about: 'About' },
    items: { one: '{count} item', other: '{count} items' },
    rules: ['First', 'Second'],
    brand: 'GitHub',
};

describe('flatten', () => {
    test('keeps a plural object as one leaf and indexes arrays', () => {
        assert.deepEqual([...flatten(en).keys()], ['hello', 'nav.home', 'nav.about', 'items', 'rules.0', 'rules.1', 'brand']);
    });
});

describe('check', () => {
    test('passes when every locale mirrors the source', t => {
        const p = project({
            'src/locales/en.json': en,
            'src/locales/fr.json': {
                hello: 'Bonjour {name} !',
                nav: { home: 'Accueil', about: 'À propos' },
                items: { one: '{count} article', many: '{count} articles', other: '{count} articles' },
                rules: ['Premier', 'Deuxième'],
                brand: 'GitHub',
            },
        }, t);
        const result = p.run('check');
        assert.equal(result.code, 0);
        assert.match(result.out, /✔ fr: 0 missing, 0 outdated, 0 extra, 0 placeholder mismatches, 1 identical/);
        assert.deepEqual(p.json('check').locales.fr.identical, ['brand']);
    });

    test('reports missing keys, extra keys and placeholder mismatches, and exits 1', t => {
        const p = project({
            'src/locales/en.json': en,
            'src/locales/es.json': {
                hello: '¡Hola {nombre}!',
                nav: { home: 'Inicio', old: 'Viejo' },
                items: { one: '{count} artículo', other: 'artículos' },
                rules: ['Primero', 'Segundo'],
                brand: 'GitHub',
            },
        }, t);
        assert.equal(p.run('check').code, 1);
        const { es } = p.json('check').locales;
        assert.deepEqual(es.missing, ['nav.about']);
        assert.deepEqual(es.extra, ['nav.old']);
        assert.deepEqual(es.placeholders, [{ key: 'hello', source: ['{name}'], es: ['{nombre}'] }]);
    });

    test('a plural may add or drop categories but must keep its placeholders', t => {
        const p = project({
            'src/locales/en.json': { items: en.items },
            'src/locales/ja.json': { items: { other: '{count}個' } },
            'src/locales/ru.json': { items: { one: '{count} файл', few: 'файла', many: 'файлов', other: 'файла' } },
        }, t);
        assert.equal(p.run('check').code, 0);
    });

    test('scans the components of every adapter, with t taken from an instance or from a hook', t => {
        const p = project({
            'src/locales/en.json': { ...en, orphan: 'Orphan' },
            'src/i18n.ts': `export const whisper = createWhisper();
export const { t } = whisper;
t('nav.home');`,
            'src/Page.tsx': `const { t } = useWhisper(whisper);
return <h1>{t('hello', { name })}</h1>;`,
            'src/Page.vue': `<template>
<p>{{ t('items', { count }) }} {{ t('nav.typo') }}</p>
</template>`,
        }, t);
        const report = p.json('check', '--usage', 'src');
        assert.deepEqual(report.undefined.map(({ key, file, line }) => [key, file.split('/').pop(), line]), [['nav.typo', 'Page.vue', 2]]);
        assert.ok(!report.unused.includes('items') && report.unused.includes('orphan'));
    });

    test('scans code for unused and undefined keys', t => {
        const p = project({
            'src/locales/en.json': { ...en, skills: { fire: 'Fire', ice: 'Ice' }, orphan: 'Orphan' },
            'src/App.svelte': [
                `<h1>{t('hello', { name })}</h1>`,
                `<p>{t("nav.typo")}</p>`,
                `<p>{t(\`skills.\${id}\`)}</p>`,
                `<p>{t('items', { count })} {t('rules.0')} {format('not.a.key')} {get('nor.this')}</p>`,
                `<p>{whisper.t('nav.home')} {whisper.t('nav.gone')} {t('nav.home' in x ? a : b)} {t("brand" === y)}</p>`,
            ].join('\n'),
            'src/menu.js': `export const menu = [{ label: 'nav.home' }, { label: "nav.about" }, 'brand', 'rules.1'];`,
            'src/node_modules/x/index.js': `t('orphan')`,
        }, t);
        const report = p.json('check', '--usage', 'src');
        assert.deepEqual(report.unused, ['orphan']);
        // A method call is a call: an app on the core writes `whisper.t('key')`. A string that is only part of the argument is no key.
        assert.deepEqual(report.undefined.map(({ key, line }) => [key, line]), [['nav.typo', 2], ['nav.gone', 5]]);
        assert.match(report.undefined[0].file, /App\.svelte$/);
        assert.deepEqual(report.dynamic, ['skills.*']);
    });

    test('scans the .html templates of an Angular app', t => {
        const p = project({
            'src/locales/en.json': { hello: 'Hello', orphan: 'Orphan' },
            'src/app/cart.component.html': `<h1>{{ i18n.t('hello') }}</h1>\n<p>{{ i18n.t('nav.typo') }}</p>`,
        }, t);
        const report = p.json('check', '--usage', 'src');
        assert.deepEqual(report.unused, ['orphan']);
        assert.deepEqual(report.undefined.map(({ key, file, line }) => [key, file.split('/').pop(), line]), [['nav.typo', 'cart.component.html', 2]]);
    });

    test('reads the folder and source locale from package.json', t => {
        const p = project({
            'package.json': { 'whisper-i18n': { locales: 'i18n', source: 'de' } },
            'i18n/de.json': { hallo: 'Hallo' },
            'i18n/en.json': { hallo: 'Hello' },
        }, t);
        assert.match(p.run('check').out, /Source "de": 1 keys\n\n✔ en/);
    });

    test('explains how to point at the locales when none are found', t => {
        const p = project({ 'README.md': '' }, t);
        assert.throws(() => p.run('check'), /Source locale not found: src.locales.en\.json/);
    });
});

describe('apply', () => {
    test('merges translations, drops stale keys and follows source order and indentation', t => {
        const p = project({
            'src/locales/en.json': en,
            'src/locales/fr.json': { brand: 'GitHub', gone: 'Disparu', nav: { home: 'Accueil' } },
            'new.json': { hello: 'Bonjour {name} !', nav: { about: 'À propos' }, 'rules.0': 'Premier' },
        }, t);
        const result = p.json('apply', 'fr', 'new.json');
        assert.deepEqual(result.fr, { applied: 3, kept: 2, renamed: 0, glossary: 0, removed: ['gone'], missing: ['items', 'rules.1'], outdated: [], placeholders: [] });
        assert.equal(p.read('src/locales/fr.json'), JSON.stringify({
            hello: 'Bonjour {name} !',
            nav: { home: 'Accueil', about: 'À propos' },
            rules: ['Premier'],
            brand: 'GitHub',
        }, null, 4) + '\n');
    });

    test('creates a new locale from scratch', t => {
        const p = project({
            'src/locales/en.json': { a: 'A', b: { c: 'C' } },
            'de.json': { a: 'Ä', b: { c: 'Z' } },
        }, t);
        p.run('apply', 'de', 'de.json');
        assert.deepEqual(JSON.parse(p.read('src/locales/de.json')), { a: 'Ä', b: { c: 'Z' } });
        assert.equal(p.run('check').code, 0);
    });

    test('takes absolute paths for the file, the locale folder and the usage folder', t => {
        const p = project({
            'src/locales/en.json': { a: 'A' },
            'src/App.svelte': `{t('a')}`,
            'de.json': { a: 'Ä' },
        }, t);
        p.run('apply', 'de', join(p.cwd, 'de.json'), '--dir', join(p.cwd, 'src/locales'));
        assert.deepEqual(JSON.parse(p.read('src/locales/de.json')), { a: 'Ä' });
        assert.equal(p.run('check', '--usage', join(p.cwd, 'src')).code, 0);
    });

    test('refuses keys that are not in the source, and refuses the source locale', t => {
        const p = project({ 'src/locales/en.json': { a: 'A' }, 'x.json': { zzz: 'nope' } }, t);
        assert.throws(() => p.run('apply', 'fr', 'x.json'), /Not in the source locale.*zzz/);
        assert.throws(() => p.run('apply', 'en', 'x.json'), /is the source locale/);
    });
});

describe('sync and glossary', () => {
    test('sync prunes stale keys and reorders every locale without translating', t => {
        const p = project({
            'src/locales/en.json': { a: 'A', b: 'B' },
            'src/locales/fr.json': { old: 'Vieux', b: 'B fr', a: 'A fr' },
            'src/locales/ja.json': { b: 'B ja' },
        }, t);
        const result = p.json('sync');
        assert.deepEqual(result.fr.removed, ['old']);
        assert.deepEqual(result.ja.missing, ['a']);
        assert.equal(p.read('src/locales/fr.json'), JSON.stringify({ a: 'A fr', b: 'B fr' }, null, 4) + '\n');
    });

    test('glossary terms win over new and existing translations, and check enforces them', t => {
        const p = project({
            'src/locales/en.json': { skills: { attack: 'Attack Boost', guard: 'Guard' }, title: 'Skills' },
            'src/locales/ja.json': { skills: { attack: '攻撃ブースト', guard: 'ガード' }, title: 'スキル' },
            'src/locales/glossary/ja.json': { skills: { attack: '攻撃力強化' } },
            'new.json': { 'skills.attack': 'アタックブースト', title: 'スキル一覧' },
        }, t);
        assert.equal(p.run('check').code, 1);
        assert.deepEqual(p.json('check').locales.ja.glossary, ['skills.attack']);

        assert.deepEqual(p.json('apply', 'ja', 'new.json').ja, { applied: 1, kept: 1, renamed: 0, glossary: 1, removed: [], missing: [], outdated: [], placeholders: [] });
        assert.deepEqual(JSON.parse(p.read('src/locales/ja.json')), {
            skills: { attack: '攻撃力強化', guard: 'ガード' },
            title: 'スキル一覧',
        });
        assert.equal(p.run('check').code, 0);
    });

    test('a glossary term identical to the source is not flagged as untranslated', t => {
        const p = project({
            'src/locales/en.json': { brand: 'Backpack Planner', other: 'Other words' },
            'src/locales/fr.json': { brand: 'Backpack Planner', other: 'Other words' },
            'src/locales/glossary/fr.json': { brand: 'Backpack Planner' },
        }, t);
        assert.deepEqual(p.json('check').locales.fr.identical, ['other']);
    });
});

describe('diff', () => {
    test('lists source keys added, changed and removed since a commit', t => {
        const p = project({ 'src/locales/en.json': { keep: 'Keep', change: 'Old', remove: 'Bye' } }, t);
        const git = (...args) => execFileSync('git', args, { cwd: p.cwd, stdio: 'ignore' });
        git('init', '-q');
        git('add', '-A');
        git('-c', 'user.name=test', '-c', 'user.email=test@example.com', 'commit', '-q', '-m', 'first');
        writeFileSync(join(p.cwd, 'src/locales/en.json'), JSON.stringify({ keep: 'Keep', change: 'New', add: 'Hi' }));
        assert.deepEqual(p.json('diff', '--since', 'HEAD'), {
            since: 'HEAD', added: ['add'], changed: ['change'], removed: ['remove'],
        });
        assert.throws(() => p.run('diff'), /needs --since/);
    });
});

describe('cli', () => {
    test('prints help and rejects unknown commands', t => {
        const p = project({ 'src/locales/en.json': {} }, t);
        assert.match(main(['--help']).out, /whisper-i18n — locale tools/);
        assert.equal(main([]).code, 1);
        assert.throws(() => p.run('nope'), /Unknown command "nope"/);
        assert.equal(p.run('keys').code, 0);
    });

    test('runs as an executable', t => {
        const p = project({ 'src/locales/en.json': { a: 'A' }, 'src/locales/fr.json': {} }, t);
        const bin = join(import.meta.dirname, '../bin/whisper-i18n.js');
        assert.throws(
            () => execFileSync(process.execPath, [bin, 'check'], { cwd: p.cwd, encoding: 'utf8', stdio: 'pipe' }),
            error => error.status === 1 && /✖ fr: 1 missing/.test(error.stdout),
        );
    });
});

describe('damage limits', () => {
    test('a locale file that is not a JSON object stops the run before anything is written', t => {
        const p = project({ 'src/locales/en.json': '"oops"', 'src/locales/fr.json': { hello: 'Bonjour' } }, t);
        assert.throws(() => p.run('sync'), /must contain a JSON object/);
        assert.throws(() => p.run('check'), /must contain a JSON object/);
        assert.deepEqual(JSON.parse(p.read('src/locales/fr.json')), { hello: 'Bonjour' });

        const q = project({
            'src/locales/en.json': { a: 'A' },
            'src/locales/de.json': { a: 'Ä', old: 'Alt' },
            'src/locales/fr.json': '[1, 2]',
            'bad.json': '"text"',
        }, t);
        assert.throws(() => q.run('sync'), /fr\.json: a locale file must contain a JSON object/);
        assert.deepEqual(JSON.parse(q.read('src/locales/de.json')), { a: 'Ä', old: 'Alt' }, 'de was not rewritten');
        assert.throws(() => q.run('apply', 'de', 'bad.json'), /must contain a JSON object/);
    });

    test('keys named __proto__ survive a rewrite', t => {
        const p = project({
            'src/locales/en.json': '{"__proto__":{"title":"Title"},"ok":"OK"}',
            'src/locales/fr.json': '{"ok":"Bien","__proto__":{"title":"Titre"}}',
        }, t);
        assert.equal(p.json('sync').fr.kept, 2);
        assert.equal(p.read('src/locales/fr.json').replace(/\s/g, ''), '{"__proto__":{"title":"Titre"},"ok":"Bien"}');
    });

    test('a message defined both nested and as a dotted key is refused, not merged', t => {
        const p = project({
            'src/locales/en.json': { a: { b: 'Nested' }, 'a.b': 'Literal' },
            'src/locales/fr.json': { a: { b: 'Imbriqué' }, 'a.b': 'Littéral' },
        }, t);
        assert.throws(() => p.run('sync'), /"a\.b" is defined twice/);
        assert.deepEqual(JSON.parse(p.read('src/locales/fr.json')), { a: { b: 'Imbriqué' }, 'a.b': 'Littéral' });
    });

    test('literal dotted keys and empty arrays are kept as they are', t => {
        const p = project({
            'src/locales/en.json': { 'errors.network': 'Offline', items: [], nav: { home: 'Home' } },
            'src/locales/fr.json': { nav: { home: 'Accueil' }, items: [], 'errors.network': 'Hors ligne' },
        }, t);
        assert.equal(p.run('check').code, 0);
        p.run('sync');
        assert.equal(p.read('src/locales/fr.json'), JSON.stringify({ 'errors.network': 'Hors ligne', items: [], nav: { home: 'Accueil' } }, null, 4) + '\n');
    });

    test('repeated placeholders count once and empty braces are plain text', t => {
        const p = project({
            'src/locales/en.json': { twice: '{name} is {name}', braces: 'An empty object is {}', pair: '{0} and {1}' },
            'src/locales/fr.json': { twice: '{name}', braces: 'Un objet vide', pair: '{1} et {0}' },
        }, t);
        assert.equal(p.run('check').code, 0);
    });
});

describe('review round 1', () => {
    test('code that uses a key no file has fails the check', t => {
        const p = project({
            'src/locales/en.json': { hello: 'Hello' },
            'src/locales/fr.json': { hello: 'Bonjour' },
            'src/App.svelte': `<p>{t('hello')} {t('nope')}</p>`,
        }, t);
        assert.equal(p.run('check').code, 0);
        assert.equal(p.run('check', '--usage', 'src').code, 1);
    });

    test('placeholder mismatches are printed without doubled braces', t => {
        const p = project({
            'src/locales/en.json': { hello: 'Hello {name}' },
            'src/locales/fr.json': { hello: 'Bonjour {nom}' },
        }, t);
        assert.match(p.run('check').out, /hello {2}source \{name\} ≠ fr \{nom\}/);
    });

    test('a missing apply input is reported, not thrown as a stack trace', t => {
        const p = project({ 'src/locales/en.json': { a: 'A' } }, t);
        assert.throws(() => p.run('apply', 'fr', 'nope.json'), error => error.constructor.name === 'UsageError' && /nope\.json/.test(error.message));
    });

    test('an empty source never erases the translations', t => {
        const p = project({ 'src/locales/en.json': {}, 'src/locales/fr.json': { a: 'A' } }, t);
        assert.throws(() => p.run('sync'), /en\.json has no keys/);
        assert.throws(() => p.run('apply', 'fr', 'src/locales/en.json'), /en\.json has no keys/);
        assert.deepEqual(JSON.parse(p.read('src/locales/fr.json')), { a: 'A' });
    });

    test('a byte order mark is tolerated and line endings are kept', t => {
        const p = project({
            'src/locales/en.json': '\uFEFF{\r\n    "a": "A",\r\n    "b": "B"\r\n}\r\n',
            'src/locales/fr.json': '{\r\n    "b": "B fr",\r\n    "a": "A fr"\r\n}\r\n',
            'src/locales/de.json': '{\n    "b": "B de",\n    "a": "A de"\n}\n',
        }, t);
        assert.equal(p.run('check').code, 0);
        p.run('sync');
        assert.equal(p.read('src/locales/fr.json'), '{\r\n    "a": "A fr",\r\n    "b": "B fr"\r\n}\r\n');
        assert.equal(p.read('src/locales/de.json'), '{\n    "a": "A de",\n    "b": "B de"\n}\n');
    });
});

describe('review round 2', () => {
    test('JSON files that are not locales are left alone', t => {
        const p = project({
            'src/locales/en.json': { a: 'A' },
            'src/locales/fr.json': { a: 'A fr', old: 'x' },
            'src/locales/pt-BR.json': { a: 'A pt' },
            'src/locales/notes.json': { note: 'not a locale', author: 'me' },
        }, t);
        assert.deepEqual(Object.keys(p.json('sync')), ['fr', 'pt-BR']);
        assert.deepEqual(JSON.parse(p.read('src/locales/notes.json')), { note: 'not a locale', author: 'me' });
        assert.equal(p.run('check').code, 0);
    });

    test('apply refuses an id that is not a language tag', t => {
        const p = project({ 'src/locales/en.json': { a: 'A' }, 'x.json': { a: 'x' } }, t);
        assert.throws(() => p.run('apply', '../escape', 'x.json'), /is not a locale id/);
        assert.throws(() => p.run('apply', 'notes', 'x.json'), /is not a locale id/);
    });

    test('a key built with + is dynamic, not undefined, and --usage accepts one file', t => {
        const p = project({
            'src/locales/en.json': { nav: { home: 'Home', settings: 'Settings' }, title: 'Title' },
            'src/locales/fr.json': { nav: { home: 'Accueil', settings: 'Réglages' }, title: 'Titre' },
            'src/a.js': `export const label = section => t('nav.' + section);\nexport const title = () => t('title');`,
        }, t);
        const report = p.json('check', '--usage', 'src');
        assert.deepEqual(report.undefined, []);
        assert.deepEqual(report.unused, []);
        assert.deepEqual(report.dynamic, ['nav.*']);
        assert.equal(p.run('check', '--usage', 'src/a.js').code, 0);
    });

    test('diff explains a missing repository and an unknown ref', t => {
        const p = project({ 'src/locales/en.json': { a: 'A' } }, t);
        assert.throws(() => p.run('diff', '--since', 'HEAD'), /needs a git repository/);
        const git = (...args) => execFileSync('git', args, { cwd: p.cwd, stdio: 'ignore' });
        git('init', '-q');
        git('add', '-A');
        git('-c', 'user.name=test', '-c', 'user.email=test@example.com', 'commit', '-q', '-m', 'first');
        assert.throws(() => p.run('diff', '--since', 'no-such-ref'), /"no-such-ref" is not a commit/);
        assert.deepEqual(p.json('diff', '--since', 'HEAD'), { since: 'HEAD', added: [], changed: [], removed: [] });
    });
});

describe('review round 3', () => {
    test('the source locale cannot be overwritten through a differently cased id', t => {
        const p = project({ 'src/locales/en.json': { a: 'A' }, 'src/locales/fr.json': { a: 'A fr' }, 'x.json': { a: 'HACKED' } }, t);
        assert.throws(() => p.run('apply', 'EN', 'x.json'), /is the source locale/);
        assert.deepEqual(JSON.parse(p.read('src/locales/en.json')), { a: 'A' });
        // Only a file system that ignores case finds en.json under the name EN.json.
        if (existsSync(join(p.cwd, 'src/locales/EN.json'))) assert.deepEqual(Object.keys(p.json('check', '--source', 'EN').locales), ['fr']);
        else assert.throws(() => p.run('check', '--source', 'EN'), /Source locale not found/);
    });
});

describe('store-style calls', () => {
    test('the usage scan reads $t() like t()', t => {
        const p = project({
            'src/locales/en.json': { hello: 'Hello', skills: { fire: 'Fire' }, stats: { header: 'Stats' }, orphan: 'Orphan' },
            'src/locales/fr.json': { hello: 'Bonjour', skills: { fire: 'Feu' }, stats: { header: 'Stats' }, orphan: 'Orphelin' },
            'src/Legacy.svelte': [
                "<h1>{$t('hello')}</h1>",
                '<p>{$t(`skills.${id}`)} {$t("nope")}</p>',
                'const text = `${$t("stats.header")}: 1`;',
                "<p>{my$t('not.a.call')} {obj.$t('nor.this')}</p>",
            ].join('\n'),
        }, t);
        const report = p.json('check', '--usage', 'src');
        assert.deepEqual(report.unused, ['orphan']);
        assert.deepEqual(report.undefined.map(entry => entry.key), ['nope']);
        assert.deepEqual(report.dynamic, ['skills.*']);
    });
});

describe('review round 6', () => {
    test('a group or list is not a message, and a key on the line after t( is still read', t => {
        const p = project({
            'src/locales/en.json': { nav: { home: 'Home' }, rules: ['First'], items: { one: '{count} item', other: '{count} items' } },
            'src/App.svelte': [
                "{t('nav')} {t('rules')}",
                '{t(',
                "    'missing.key',",
                '    { name }',
                ')}',
                "{t(\n    'nav.home'\n)} {t('rules.0')} {t('items.one')}",
            ].join('\n'),
        }, t);
        const report = p.json('check', '--usage', 'src');
        assert.deepEqual(report.undefined, [
            { key: 'nav', file: 'src/App.svelte', line: 1 },
            { key: 'rules', file: 'src/App.svelte', line: 1 },
            { key: 'missing.key', file: 'src/App.svelte', line: 2 },
        ]);
        assert.deepEqual(report.unused, []);
        assert.equal(p.run('check', '--usage', 'src').code, 1);
    });

    test('the usage scan resolves a key the way the library does', t => {
        const p = project({
            'src/locales/en.json': {
                'cart.one': '{count} item', 'cart.other': '{count} items',
                items: { one: 'One', zero: null, other: 'Many' },
                empty: [], group: {},
            },
            'src/app.js': "t('cart'); t('items.one');\nt('items.zero'); t('empty'); t('group');",
        }, t);
        const report = p.json('check', '--usage', 'src');
        assert.deepEqual(report.undefined.map(entry => `${entry.key}:${entry.line}`), ['items.zero:2', 'empty:2', 'group:2']);
        assert.deepEqual(report.unused, []);
    });

    test('a group with a child named "other" is a group, and a plural needs text in other', t => {
        const p = project({
            'src/locales/en.json': {
                settings: { other: { label: 'More settings' } },
                menu: { label: 'Menu', other: { one: 'One link', other: 'More links' } },
                pending: { one: 'One item', other: null },
            },
            'src/locales/fr.json': { settings: { other: { label: 'Autres' } }, menu: { label: 'Menu', other: { other: 'Liens' } }, pending: { one: 'Un', other: null } },
            'src/app.js': "t('settings.other.label'); t('menu.label'); t('menu.other'); t('pending.one');\nt('settings'); t('menu'); t('pending'); t('owner\\'s.title');",
        }, t);
        const report = p.json('check', '--usage', 'src');
        assert.deepEqual(report.undefined.map(entry => `${entry.key}:${entry.line}`), ['settings:2', 'menu:2', 'pending:2']);
        assert.deepEqual(report.unused, []);
        assert.deepEqual([report.locales.fr.missing, report.locales.fr.extra], [[], []]);
        assert.deepEqual([...flatten({ a: { other: { b: 'B' } } }).keys()], ['a.other.b']);
    });

    test('a plural whose other form is not translated yet is still that plural', t => {
        const fr = { items: { one: 'Un', other: null }, title: 'Titre' };
        const p = project({
            'src/locales/en.json': { items: { one: 'One', other: 'Many' }, title: 'Title', list: [], box: {} },
            'src/locales/fr.json': fr,
            'new.json': { title: 'Le titre' },
            'src/app.js': "t('items'); t('title'); t('list.length'); t('box.constructor'); t('items.toString');",
        }, t);
        assert.deepEqual([p.json('check').locales.fr.missing, p.json('check').locales.fr.extra], [['list', 'box'], []]);
        p.run('sync');
        assert.deepEqual(JSON.parse(p.read('src/locales/fr.json')).items, fr.items);
        p.run('apply', 'fr', 'new.json');
        assert.deepEqual(JSON.parse(p.read('src/locales/fr.json')), { items: fr.items, title: 'Le titre' });
        assert.deepEqual(p.json('check', '--usage', 'src').undefined.map(entry => entry.key), ['list.length', 'box.constructor', 'items.toString']);
    });

    test('a placeholder written with spaces is the same placeholder', t => {
        const p = project({
            'src/locales/en.json': { hello: 'Hello {name}!' },
            'src/locales/fr.json': { hello: 'Bonjour { name } !' },
        }, t);
        assert.equal(p.run('check').code, 0);
    });

    test('diff reads a source file that had a byte order mark at the old commit', t => {
        const p = project({ 'src/locales/en.json': '﻿' + JSON.stringify({ keep: 'Keep', change: 'Old' }) }, t);
        const git = (...args) => execFileSync('git', args, { cwd: p.cwd, stdio: 'ignore' });
        git('init', '-q');
        git('add', '-A');
        git('-c', 'user.name=test', '-c', 'user.email=test@example.com', 'commit', '-q', '-m', 'first');
        writeFileSync(join(p.cwd, 'src/locales/en.json'), JSON.stringify({ keep: 'Keep', change: 'New' }));
        assert.deepEqual(p.json('diff', '--since', 'HEAD'), { since: 'HEAD', added: [], changed: ['change'], removed: [] });
    });
});

describe('todo and apply for every locale at once', () => {
    const three = t => project({
        'src/locales/en.json': { a: 'A', b: 'B {n}', c: 'C' },
        'src/locales/fr.json': { a: 'A fr', b: 'B fr {n}', c: 'C fr' },
        'src/locales/de.json': { a: 'A de', b: 'B de {n}', c: 'C de' },
        'src/locales/ja.json': { a: 'A ja', b: 'B ja {n}' },
    }, t);
    const edit = (p, dictionary) => writeFileSync(join(p.cwd, 'src/locales/en.json'), JSON.stringify(dictionary, null, 4) + '\n');

    test('todo groups the locales that need the same keys and prints the source text once', t => {
        const p = three(t);
        edit(p, { a: 'A', b: 'B {n}', c: 'C', d: 'D' });
        assert.deepEqual(p.json('todo'), {
            source: 'en',
            todo: [
                { locales: ['de', 'fr'], missing: { d: 'D' }, outdated: {} },
                { locales: ['ja'], missing: { c: 'C', d: 'D' }, outdated: {} },
            ],
            sync: false,
        });
        const { out, code } = p.run('todo');
        assert.equal(code, 0);
        assert.match(out, /de fr: 1 missing, 0 outdated\n {2}missing:\n {4}d\tD/);
        assert.match(out, /whisper-i18n apply <file>/);
    });

    test('todo names a new language, and only the locales asked for', t => {
        const p = three(t);
        assert.deepEqual(p.json('todo', 'nl', 'ja').todo, [
            { locales: ['nl'], missing: { a: 'A', b: 'B {n}', c: 'C' }, outdated: {} },
            { locales: ['ja'], missing: { c: 'C' }, outdated: {} },
        ]);
        assert.throws(() => p.run('todo', 'en'), /is the source locale/);
        assert.throws(() => p.run('todo', 'not_a_tag'), /is not a locale id/);
    });

    test('apply without a locale writes every locale in the file, creates new ones and tidies the rest', t => {
        const p = three(t);
        edit(p, { a: 'A', b: 'B {n}', d: 'D' });
        writeFileSync(join(p.cwd, 'work.json'), JSON.stringify({ fr: { d: 'D fr' }, ja: { d: 'D ja' }, nl: { a: 'A nl', b: 'B nl {n}', d: 'D nl' } }));
        const result = p.json('apply', 'work.json');
        assert.deepEqual(Object.keys(result), ['fr', 'ja', 'nl', 'de']);
        assert.equal(result.fr.applied, 1);
        assert.deepEqual(result.fr.removed, ['c']);
        assert.deepEqual(result.de.missing, ['d']);
        assert.deepEqual(result.de.removed, ['c'], 'a locale that is not in the file is tidied as sync does');
        assert.deepEqual(JSON.parse(p.read('src/locales/nl.json')), { a: 'A nl', b: 'B nl {n}', d: 'D nl' });
        assert.deepEqual(p.json('todo').todo, [{ locales: ['de'], missing: { d: 'D' }, outdated: {} }]);
    });

    test('apply for several locales refuses the whole file before writing any of it', t => {
        const p = three(t);
        const before = p.read('src/locales/fr.json');
        writeFileSync(join(p.cwd, 'work.json'), JSON.stringify({ fr: { a: 'Neu' }, de: { zzz: 'nope' } }));
        assert.throws(() => p.run('apply', 'work.json'), /Not in the source locale, so not applied to de: zzz/);
        writeFileSync(join(p.cwd, 'work.json'), JSON.stringify({ fr: { a: 'Neu' }, en: { a: 'x' } }));
        assert.throws(() => p.run('apply', 'work.json'), /"en" is the source locale/);
        writeFileSync(join(p.cwd, 'work.json'), JSON.stringify({ 'nav.home': 'Accueil' }));
        assert.throws(() => p.run('apply', 'work.json'), /"nav\.home" is not a locale id\. Without a locale, apply takes/);
        assert.equal(p.read('src/locales/fr.json'), before);
        assert.equal(existsSync(join(p.cwd, 'src/locales/whisper-i18n.lock')), false);
    });

    test('apply reports a translation that lost a placeholder', t => {
        const p = three(t);
        writeFileSync(join(p.cwd, 'work.json'), JSON.stringify({ fr: { b: 'B fr' } }));
        assert.deepEqual(p.json('apply', 'work.json').fr.placeholders, ['b']);
        assert.match(p.run('apply', 'work.json').out, /placeholder mismatch \(fix the translation and apply it again\):\n {4}b/);
    });
});

describe('the lock', () => {
    const lockOf = p => JSON.parse(p.read('src/locales/whisper-i18n.lock'));
    const edit = (p, dictionary) => writeFileSync(join(p.cwd, 'src/locales/en.json'), JSON.stringify(dictionary, null, 4) + '\n');
    const two = t => {
        const p = project({
            'src/locales/en.json': { title: 'Settings', save: 'Save', count: { one: '{count} file', other: '{count} files' } },
            'src/locales/fr.json': { title: 'Réglages', save: 'Enregistrer', count: { one: '{count} fichier', other: '{count} fichiers' } },
            'src/locales/de.json': { title: 'Einstellungen', save: 'Speichern', count: { one: '{count} Datei', other: '{count} Dateien' } },
        }, t);
        p.run('sync');
        return p;
    };

    test('sync and apply record the source text, and nothing is outdated without a lock', t => {
        const p = project({ 'src/locales/en.json': { a: 'A' }, 'src/locales/fr.json': { a: 'A fr' } }, t);
        edit(p, { a: 'A reworded' });
        assert.equal(p.run('check').code, 0, 'no lock yet: nothing is known about the old text');
        p.run('sync');
        assert.deepEqual(Object.keys(lockOf(p)), ['source']);
        assert.match(lockOf(p).source.a, /^[0-9a-f]{8}$/);
        assert.equal(p.run('check').code, 0);
    });

    test('a reworded source string is outdated in every locale until it is translated again', t => {
        const p = two(t);
        edit(p, { title: 'Preferences', save: 'Save', count: { one: '{count} file', other: '{count} files in all' } });
        const report = p.run('check');
        assert.equal(report.code, 1);
        assert.match(report.out, /✖ fr: 0 missing, 2 outdated, 0 extra/);
        assert.match(report.out, /To fix: run "whisper-i18n todo"/);
        assert.deepEqual(p.json('check').locales.de.outdated, ['title', 'count']);
        assert.deepEqual(p.json('todo').todo, [{
            locales: ['de', 'fr'],
            missing: {},
            outdated: { title: 'Preferences', count: { one: '{count} file', other: '{count} files in all' } },
        }]);
        p.run('sync');
        assert.equal(p.run('check').code, 1, 'sync translates nothing, so it clears nothing');

        // One locale at a time: the other one stays behind, and the lock says so.
        writeFileSync(join(p.cwd, 'fr.json'), JSON.stringify({ title: 'Préférences', count: { one: '{count} fichier', other: '{count} fichiers en tout' } }));
        assert.deepEqual(p.json('apply', 'fr', 'fr.json').fr.outdated, []);
        assert.deepEqual(lockOf(p).outdated, { de: ['title', 'count'] });
        assert.deepEqual(p.json('check').locales.fr.outdated, []);
        assert.deepEqual(p.json('check').locales.de.outdated, ['title', 'count']);

        writeFileSync(join(p.cwd, 'work.json'), JSON.stringify({ de: { title: 'Voreinstellungen', count: { one: '{count} Datei', other: '{count} Dateien insgesamt' } } }));
        p.run('apply', 'work.json');
        assert.equal(lockOf(p).outdated, undefined);
        assert.equal(p.run('check').code, 0);
    });

    test('an outdated translation is not also reported for its placeholders', t => {
        const p = two(t);
        edit(p, { title: 'Settings for {name}', save: 'Save', count: { one: '{count} file', other: '{count} files' } });
        const { fr } = p.json('check').locales;
        assert.deepEqual(fr.outdated, ['title']);
        assert.deepEqual(fr.placeholders, []);
    });

    test('keep marks a translation that still fits its reworded source, by key or by group', t => {
        const p = project({
            'src/locales/en.json': { nav: { home: 'Home', docs: 'Docs' }, title: 'Title' },
            'src/locales/fr.json': { nav: { home: 'Accueil', docs: 'Docs' }, title: 'Titre' },
        }, t);
        p.run('sync');
        edit(p, { nav: { home: 'Home.', docs: 'Docs.' }, title: 'Title.' });
        assert.deepEqual(p.json('check').locales.fr.outdated, ['nav.home', 'nav.docs', 'title']);
        assert.deepEqual(p.json('keep', 'title').kept, ['title']);
        assert.deepEqual(p.json('check').locales.fr.outdated, ['nav.home', 'nav.docs']);
        assert.match(p.run('keep', 'nav').out, /nav\.home, nav\.docs/);
        assert.equal(p.run('check').code, 0);
        assert.throws(() => p.run('keep', 'nope'), /"nope" is not in the source locale/);
        assert.throws(() => p.run('keep'), /keep needs the keys/);
    });

    test('a renamed key keeps its translations, also when the locales are written one at a time', t => {
        const p = two(t);
        edit(p, { heading: 'Settings', actions: { save: 'Save' }, count: { one: '{count} file', other: '{count} files' } });
        assert.deepEqual(p.json('todo'), { source: 'en', todo: [], sync: true });
        assert.match(p.run('todo').out, /Nothing to translate\. Run "whisper-i18n sync"/);
        assert.match(p.run('check').out, /To fix: run "whisper-i18n todo"/);

        writeFileSync(join(p.cwd, 'none.json'), '{}');
        const fr = p.json('apply', 'fr', 'none.json').fr;
        assert.deepEqual([fr.renamed, fr.removed, fr.missing], [2, [], []]);
        assert.ok(lockOf(p).source.title, 'the old key is remembered while de still holds it');
        const de = p.json('sync').de;
        assert.deepEqual([de.renamed, de.removed, de.missing], [2, [], []]);
        assert.deepEqual(JSON.parse(p.read('src/locales/de.json')), { heading: 'Einstellungen', actions: { save: 'Speichern' }, count: { one: '{count} Datei', other: '{count} Dateien' } });
        assert.deepEqual(Object.keys(lockOf(p).source), ['heading', 'actions.save', 'count']);
        assert.equal(p.run('check').code, 0);
    });

    test('a key is not taken for a renamed one when the text is reworded or could be either of two', t => {
        const p = project({
            'src/locales/en.json': { a: 'Save', b: 'Save', c: 'Close' },
            'src/locales/fr.json': { a: 'Enregistrer', b: 'Sauvegarde', c: 'Fermer' },
        }, t);
        p.run('sync');
        edit(p, { x: 'Save', d: 'Close it' });
        const fr = p.json('sync').fr;
        assert.equal(fr.renamed, 0);
        assert.deepEqual(fr.missing, ['x', 'd']);
        assert.deepEqual(fr.removed, ['a', 'b', 'c']);
    });

    test('keys that share a text are paired by the name or the group they kept, or as the last two', t => {
        const p = project({
            'src/locales/en.json': { header: { statistics: 'Statistics' }, stats: { heading: 'Statistics', save: 'Save' }, file: { store: 'Save' } },
            'src/locales/fr.json': { header: { statistics: 'Stats' }, stats: { heading: 'Statistiques', save: 'Enregistrer' }, file: { store: 'Sauvegarde' } },
        }, t);
        p.run('sync');
        // stats → summary keeps its names, header.statistics keeps its group; file.store is gone and two new "Save" appear.
        edit(p, { header: { overview: 'Statistics' }, summary: { heading: 'Statistics', save: 'Save' }, menu: { keep: 'Save' }, dialog: { hold: 'Save' } });
        const fr = p.json('sync').fr;
        assert.deepEqual(JSON.parse(p.read('src/locales/fr.json')), {
            header: { overview: 'Stats' },
            summary: { heading: 'Statistiques', save: 'Enregistrer' },
        });
        assert.equal(fr.renamed, 3);
        assert.deepEqual(fr.missing, ['menu.keep', 'dialog.hold'], 'one translation left for two keys: neither gets it');
    });

    test('a glossary term is never outdated', t => {
        const p = project({
            'src/locales/en.json': { brand: 'Planner', title: 'Title' },
            'src/locales/fr.json': { brand: 'Planner', title: 'Titre' },
            'src/locales/glossary/fr.json': { brand: 'Planner' },
        }, t);
        p.run('sync');
        edit(p, { brand: 'Backpack Planner', title: 'Title' });
        assert.deepEqual(p.json('check').locales.fr.outdated, []);
        assert.deepEqual(p.json('todo').todo, []);
    });

    test('check --draft reports translations that are behind without failing, and still fails on mistakes', t => {
        const p = two(t);
        edit(p, { title: 'Preferences', save: 'Save', added: 'Added' });
        assert.equal(p.run('check').code, 1);
        const draft = p.run('check', '--draft');
        assert.equal(draft.code, 0);
        assert.match(draft.out, /… fr: 1 missing, 1 outdated, 1 extra/);
        assert.match(draft.out, /--draft: translations that are behind \(…\) do not fail this check\. Before a release, run "whisper-i18n todo"/);
        assert.doesNotMatch(draft.out, /✖/);

        writeFileSync(join(p.cwd, 'src/a.js'), `t('nope')`);
        assert.equal(p.run('check', '--draft', '--usage', 'src').code, 1, 'a key no file has is a mistake in the code');
        writeFileSync(join(p.cwd, 'src/a.js'), `t('save')`);
        writeFileSync(join(p.cwd, 'src/locales/fr.json'), JSON.stringify({ title: 'Réglages', save: 'Enregistrer {x}' }));
        const broken = p.run('check', '--draft');
        assert.equal(broken.code, 1, 'a placeholder mismatch is a mistake in a translation');
        assert.match(broken.out, /✖ fr:/);
        assert.match(broken.out, /… de:/);
    });
});

describe('several catalogs in package.json', () => {
    const app = t => project({
        'package.json': { 'whisper-i18n': { locales: ['src/locales', { dir: 'site/locales', usage: 'site' }] } },
        'src/locales/en.json': { nav: { home: 'Home' }, save: 'Save' },
        'src/locales/fr.json': { nav: { home: 'Accueil' }, save: 'Enregistrer' },
        'site/locales/en.json': { hero: 'Welcome', save: 'Save' },
        'site/locales/fr.json': { hero: 'Bienvenue' },
        'src/App.svelte': `{t('nav.home')} {t('save')} {t('hero')}`,
        'site/page.js': `t('hero'); t('save');`,
    }, t);

    test('every command runs on each folder, with its own usage scan, and fails if one does', t => {
        const p = app(t);
        const report = p.json('check', '--usage', 'src');
        assert.deepEqual(Object.keys(report), ['src/locales', 'site/locales']);
        assert.deepEqual(report['src/locales'].undefined.map(u => u.key), ['hero'], 'the website catalog is scanned with other code');
        assert.deepEqual(report['site/locales'].locales.fr.missing, ['save']);
        const { code, out } = p.run('check');
        assert.equal(code, 1);
        assert.match(out, /^\[src\/locales\]\nSource "en": 2 keys/);
        assert.match(out, /\[site\/locales\]\nSource "en": 2 keys[\s\S]*Code in site: 0 unused keys/);
        assert.deepEqual(Object.keys(p.json('todo')), ['src/locales', 'site/locales']);
        assert.deepEqual(p.json('check', '--dir', 'src/locales').source, 'en', '--dir picks one folder and its plain report');
    });

    test('apply and keep send each key to the catalog that has it', t => {
        const p = app(t);
        writeFileSync(join(p.cwd, 'work.json'), JSON.stringify({ fr: { 'site.save': 'x' } }));
        assert.throws(() => p.run('apply', 'work.json'), /Not in the source locale of any catalog, so nothing was written: site\.save/);
        writeFileSync(join(p.cwd, 'work.json'), JSON.stringify({ fr: { save: 'x' } }));
        p.run('apply', 'work.json');
        assert.equal(JSON.parse(p.read('src/locales/fr.json')).save, 'x', 'the same text in two catalogs goes to both');
        assert.equal(JSON.parse(p.read('site/locales/fr.json')).save, 'x');
        writeFileSync(join(p.cwd, 'site/locales/en.json'), JSON.stringify({ hero: 'Welcome', save: 'Save!' }));
        assert.throws(() => p.run('apply', 'work.json'), /"save" has a different source text in src\/locales, site\/locales: pass --dir/);
        writeFileSync(join(p.cwd, 'site/locales/en.json'), JSON.stringify({ hero: 'Welcome', save: 'Save' }));

        writeFileSync(join(p.cwd, 'work.json'), JSON.stringify({ fr: { 'nav.home': 'Maison', hero: 'Salut' }, de: { hero: 'Willkommen' } }));
        const result = p.json('apply', 'work.json');
        assert.deepEqual(Object.keys(result), ['src/locales', 'site/locales']);
        assert.equal(JSON.parse(p.read('src/locales/fr.json')).nav.home, 'Maison');
        assert.deepEqual(JSON.parse(p.read('site/locales/de.json')), { hero: 'Willkommen' });
        assert.equal(existsSync(join(p.cwd, 'src/locales/de.json')), false, 'a locale goes only where it has keys');
    });

    test('keep finds the catalog of a key', t => {
        const p = app(t);
        p.run('sync');
        writeFileSync(join(p.cwd, 'site/locales/en.json'), JSON.stringify({ hero: 'Welcome!', save: 'Save' }));
        assert.deepEqual(p.json('check')['site/locales'].locales.fr.outdated, ['hero']);
        assert.deepEqual(p.json('keep', 'hero').kept, ['hero']);
        assert.deepEqual(p.json('check')['site/locales'].locales.fr.outdated, []);
    });
});

describe('formatting', () => {
    test('a locale file whose content did not change is left as it is, byte for byte', t => {
        const fr = '{\n\t"nav": { "home": "Accueil" },\n\t"tags": ["un", "deux"]\n}\n';
        const p = project({
            'locales/en.json': { nav: { home: 'Home', about: 'About' }, tags: ['one', 'two'] },
            'locales/de.json': { nav: { home: 'Start', about: 'Über' }, tags: ['eins', 'zwei'] },
        }, t);
        writeFileSync(join(p.cwd, 'locales/fr.json'), fr);
        const de = '{"tags":["eins","zwei"],"nav":{"home":"Start","about":"Über"}}\n';
        writeFileSync(join(p.cwd, 'locales/de.json'), de);
        p.run('sync');
        assert.equal(p.read('locales/fr.json'), fr, 'still missing "about", but nothing to write');
        assert.notEqual(p.read('locales/de.json'), de, 'keys out of the source order are put in order');
        const ordered = p.read('locales/de.json');
        p.run('sync');
        assert.equal(p.read('locales/de.json'), ordered);
        writeFileSync(join(p.cwd, 'work.json'), JSON.stringify({ fr: { 'nav.about': 'À propos' } }));
        p.run('apply', 'work.json');
        assert.equal(JSON.parse(p.read('locales/fr.json')).nav.about, 'À propos', 'a change is written');
    });
});

describe('review fixes', () => {
    test('apply across catalogs writes nothing when one of them is wrong, and never a catalog source', t => {
        const p = project({
            'package.json': { 'whisper-i18n': { locales: ['app', { dir: 'site', source: 'fr' }] } },
            'app/en.json': { a: 'A' },
            'site/fr.json': { b: 'B' },
            'site/de.json': { b: 'Bb' },
        }, t);
        writeFileSync(join(p.cwd, 'work.json'), JSON.stringify({ fr: { b: 'X' } }));
        assert.throws(() => p.run('apply', 'work.json'), /"fr" is the source locale/);
        assert.deepEqual(JSON.parse(p.read('site/fr.json')), { b: 'B' });

        writeFileSync(join(p.cwd, 'site/de.json'), '{ "nest.b": "x", "nest": { "b": "y" } }');
        writeFileSync(join(p.cwd, 'site/fr.json'), JSON.stringify({ b: 'B', nest: { b: 'N' } }));
        writeFileSync(join(p.cwd, 'work.json'), JSON.stringify({ de: { a: 'Ä', 'nest.b': 'z' } }));
        assert.throws(() => p.run('apply', 'work.json'));
        assert.equal(existsSync(join(p.cwd, 'app/de.json')), false, 'the valid catalog was not written either');
    });

    test('todo lists a renamed key that was outdated before the rename', t => {
        const p = project({
            'locales/en.json': { a: { title: 'Title' } },
            'locales/fr.json': { a: { title: 'Titre' } },
            'locales/de.json': { a: { title: 'Titel' } },
        }, t);
        p.run('sync');
        writeFileSync(join(p.cwd, 'locales/en.json'), JSON.stringify({ a: { title: 'Heading' } }));
        writeFileSync(join(p.cwd, 'fr.json'), JSON.stringify({ 'a.title': 'En-tête' }));
        p.run('apply', 'fr', 'fr.json');
        writeFileSync(join(p.cwd, 'locales/en.json'), JSON.stringify({ c: { title: 'Heading' } }));
        const report = p.json('todo');
        assert.deepEqual(report.todo, [{ locales: ['de'], missing: {}, outdated: { 'c.title': 'Heading' } }]);
    });

    test('a lock with a merge conflict says how to recover', t => {
        const p = project({ 'locales/en.json': { a: 'A' }, 'locales/fr.json': { a: 'B' } }, t);
        writeFileSync(join(p.cwd, 'locales/whisper-i18n.lock'), '{\n<<<<<<< HEAD\n}');
        assert.throws(() => p.run('check'), /not valid JSON, perhaps after a merge conflict[\s\S]*Do not delete the file/);
    });

    test('apply reads a file whose name looks like a locale id', t => {
        const p = project({ 'locales/en.json': { a: 'A' } }, t);
        writeFileSync(join(p.cwd, 'tr'), JSON.stringify({ fr: { a: 'B' } }));
        p.run('apply', 'tr');
        assert.equal(JSON.parse(p.read('locales/fr.json')).a, 'B');
    });

    test('apply writes nothing when a locale it does not change is not valid JSON', t => {
        const p = project({ 'locales/en.json': { a: 'A' }, 'locales/de.json': { a: 'Ä' }, 'locales/fr.json': { a: 'À' } }, t);
        p.run('sync');
        writeFileSync(join(p.cwd, 'locales/fr.json'), '{ "a": ');
        writeFileSync(join(p.cwd, 'de.json'), JSON.stringify({ a: 'Aa' }));
        assert.throws(() => p.run('apply', 'de', 'de.json'), /fr\.json/);
        assert.deepEqual(JSON.parse(p.read('locales/de.json')), { a: 'Ä' });
    });

    test('apply across catalogs takes keys in one catalog\'s source locale for another catalog', t => {
        const p = project({
            'package.json': { 'whisper-i18n': { locales: ['app', { dir: 'site', source: 'fr' }] } },
            'app/en.json': { a: 'A' },
            'app/de.json': { a: 'Ä' },
            'site/fr.json': { bye: 'Au revoir' },
            'site/en.json': { bye: 'Goodbye' },
        }, t);
        writeFileSync(join(p.cwd, 'work.json'), JSON.stringify({ en: { bye: 'Bye' } }));
        p.run('apply', 'work.json');
        assert.deepEqual(JSON.parse(p.read('site/en.json')), { bye: 'Bye' });
        assert.deepEqual(JSON.parse(p.read('app/en.json')), { a: 'A' });
    });

    test('a lock checked out with CRLF line endings is not rewritten when nothing changed', t => {
        const p = project({ 'locales/en.json': { a: 'A' }, 'locales/fr.json': { a: 'B' } }, t);
        p.run('sync');
        const file = join(p.cwd, 'locales/whisper-i18n.lock');
        const crlf = readFileSync(file, 'utf8').replaceAll('\n', '\r\n');
        writeFileSync(file, crlf);
        p.run('sync');
        assert.equal(readFileSync(file, 'utf8'), crlf);
    });
});

test('catalogs scanned with the same code count each other\'s keys as defined', t => {
    const p = project({
        'package.json': { 'whisper-i18n': { locales: ['src/locales', 'src/locales/reports'], usage: 'src' } },
        'src/locales/en.json': { title: 'Title' },
        'src/locales/reports/en.json': { chart: 'Chart' },
        'src/App.js': `t('title'); t('chart');`,
    }, t);
    const report = p.json('check');
    assert.deepEqual(report['src/locales'].undefined, []);
    assert.deepEqual(report['src/locales/reports'].undefined, []);
});

test('a rename keeps a locale outdated when another locale was translated first', t => {
    const p = project({
        'locales/en.json': { old: 'Save' },
        'locales/fr.json': { old: 'Enregistrer' },
        'locales/de.json': { old: 'Speichern' },
    }, t);
    p.run('sync');
    writeFileSync(join(p.cwd, 'locales/en.json'), JSON.stringify({ old: 'Store' }));
    writeFileSync(join(p.cwd, 'fr.json'), JSON.stringify({ old: 'Stocker' }));
    p.run('apply', 'fr', 'fr.json');
    writeFileSync(join(p.cwd, 'locales/en.json'), JSON.stringify({ renamed: 'Store' }));
    writeFileSync(join(p.cwd, 'empty.json'), '{}');
    p.run('apply', 'fr', 'empty.json');
    p.run('sync');
    assert.deepEqual(p.json('check').locales.de.outdated, ['renamed']);
    assert.deepEqual(p.json('check').locales.fr.outdated, []);
});

test('a lock that is valid JSON but not an object is reported, not a crash', t => {
    const p = project({ 'locales/en.json': { a: 'A' } }, t);
    writeFileSync(join(p.cwd, 'locales/whisper-i18n.lock'), 'null');
    assert.throws(() => p.run('check'), /not valid JSON/);
});
