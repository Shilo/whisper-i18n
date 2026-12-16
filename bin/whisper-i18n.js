#!/usr/bin/env node
// whisper-i18n locale tools. Zero dependencies; never part of an app bundle.
import { readFileSync, writeFileSync, readdirSync, existsSync, statSync, realpathSync, renameSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join, resolve, basename, extname, relative } from 'node:path';
import { parseArgs } from 'node:util';

const HELP = `whisper-i18n — locale tools

Usage
  whisper-i18n todo [locale...]        List what needs translating: missing keys, and keys whose
                                       source text changed. A locale without a file is a new language
  whisper-i18n apply [file]            Merge translations for several locales at once: JSON from a
                                       file or stdin, { "<locale>": { "<key>": "..." } }. Tidies the rest
  whisper-i18n apply <locale> [file]   Merge translations (JSON from a file or stdin) into one locale
  whisper-i18n sync                    Rewrite every locale in source order: drops removed keys,
                                       carries the translation of a renamed key over
  whisper-i18n keep <key...>           The source text of these keys changed, their translations
                                       still fit: mark them up to date in every locale
  whisper-i18n check [--usage <dir>]   Compare every locale with the source locale
  whisper-i18n diff --since <git-ref>  List source keys added, changed or removed since a commit
  whisper-i18n keys                    Print every source key with its text

Options
  --dir <path>     Locale folder   (default: package.json "whisper-i18n".locales, else auto-detected)
                   "locales" may list several folders, also as { "dir", "source", "usage" }: every
                   command then runs on each, and apply and keep send each key to its own folder
  --source <id>    Source locale   (default: package.json "whisper-i18n".source, else "en")
  --usage <dir>    With check: also scan code for unused and undefined keys (default: "usage" in
                   package.json "whisper-i18n", or of the folder's entry)
  --draft          With check: translations that are behind the source (missing, outdated or extra
                   keys) are reported and do not fail, for an app whose text is still changing
  --since <ref>    With diff: the commit, tag or branch to compare the source locale with
  --json           Machine-readable output
  -h, --help

Edit the source locale only. Then: todo, translate what it lists, apply.

Only files named like a language tag (fr.json, pt-BR.json, zh-Hant.json) count as locales;
any other JSON file in the folder is left alone.

apply and sync keep <locale folder>/whisper-i18n.lock, a fingerprint of the source text each key
was translated from. That is how a reworded source string is reported as outdated in every locale
until it is translated again, and how a renamed key keeps its translations. Commit it.

A glossary at <locale folder>/glossary/<locale>.json holds fixed terms in the same shape as a
locale file. apply and sync write its values over anything else; check fails when one is ignored.

check exits 1 on missing, outdated or extra keys, placeholder mismatches or ignored glossary
terms, and with --usage also when code uses a key that the source locale does not have.
A usage error (bad arguments, unreadable files) exits 2 and changes nothing.`;

const LOCK = 'whisper-i18n.lock';

const PLURAL = /^(zero|one|two|few|many|other|\d+)$/;
// en, fil, pt-BR, zh-Hant, sr-Latn-RS. Keeps notes.json, and paths such as ../x, out of the locale set.
const LOCALE_ID = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;
// .html: Angular templates (templateUrl), where `i18n.t('key')` is written.
const CODE = new Set(['.svelte', '.vue', '.html', '.js', '.ts', '.mjs', '.jsx', '.tsx']);
const SKIP = new Set(['node_modules', 'dist', 'build', '.svelte-kit', '.git']);

class UsageError extends Error { }

export function main(argv, cwd = process.cwd()) {
    const { values: flags, positionals } = parseArgs({
        args: argv,
        allowPositionals: true,
        options: {
            dir: { type: 'string' },
            source: { type: 'string' },
            usage: { type: 'string' },
            since: { type: 'string' },
            draft: { type: 'boolean' },
            json: { type: 'boolean' },
            help: { type: 'boolean', short: 'h' },
        },
    });
    const [command, ...args] = positionals;
    if (flags.help || !command) return { code: flags.help ? 0 : 1, out: HELP };

    const run = { todo, apply, sync, keep, check, diff, keys }[command];
    if (!run) throw new UsageError(`Unknown command "${command}".\n\n${HELP}`);

    const projects = catalogs(cwd, flags);
    if (projects.length === 1) return run(projects[0], flags, args);
    // Several catalogs: apply and keep send each key to the catalog that has it; the rest run on each.
    if (command === 'apply') return applyAcross(projects, flags, args);
    if (command === 'keep') return keepAcross(projects, flags, args);
    const sources = projects.map(project => flatten(readLocale(project.sourceFile)));
    const results = projects.map((project, i) => {
        // A key the code uses is undefined only when no catalog scanned with the same code has it, as with a
        // part of a language loaded later. A catalog of other code, such as a website's, has its own keys.
        project.elsewhere = sources.filter((_, j) => j !== i && project.usage && projects[j].usage === project.usage);
        return [label(project), run(project, flags, args)];
    });
    const code = Math.max(...results.map(([, result]) => result.code));
    if (flags.json) return { code, out: JSON.stringify(Object.fromEntries(results.map(([dir, result]) => [dir, JSON.parse(result.out)])), null, 2) };
    return { code, out: results.map(([dir, result]) => `[${dir}]\n${result.out}`).join('\n\n') };
}

// The locale folders to work on: --dir, else package.json "whisper-i18n".locales (one folder, or a list
// of folders and { "dir", "source", "usage" } objects), else the first common folder that exists.
function catalogs(cwd, flags) {
    const config = readJson(join(cwd, 'package.json'), {})['whisper-i18n'] || {};
    const listed = flags.dir ? [flags.dir] : [config.locales ?? detectDir(cwd)].flat();
    if (!listed.length) throw new UsageError('package.json "whisper-i18n".locales is an empty list.');
    return listed.map(entry => {
        const { dir, source, usage } = typeof entry === 'string' ? { dir: entry } : entry || {};
        if (typeof dir !== 'string') throw new UsageError('Each entry of package.json "whisper-i18n".locales is a folder, or { "dir": "<folder>" }.');
        const project = { cwd, dir: resolve(cwd, dir), source: flags.source || source || config.source || 'en', usage: flags.dir ? undefined : usage ?? config.usage };
        project.sourceFile = join(project.dir, project.source + '.json');
        if (!existsSync(project.sourceFile)) {
            throw new UsageError(
                `Source locale not found: ${relative(cwd, project.sourceFile)}\n` +
                'Pass --dir and --source, or set "whisper-i18n": { "locales": "...", "source": "..." } in package.json.',
            );
        }
        return project;
    });
}

// --- Commands ---

function check(project, flags) {
    const source = flatten(readLocale(project.sourceFile));
    const report = { source: project.source, keys: source.size, locales: {} };
    const lock = readLock(project);
    let failed = false, behind = false, untidy = false;

    for (const id of targets(project)) {
        const entries = localeEntries(project, id);
        const terms = glossary(project, id);
        const result = { missing: [], outdated: [], extra: [], placeholders: [], glossary: [], identical: [] };
        for (const [key, value] of source) {
            if (!entries.has(key)) {
                result.missing.push(key);
                continue;
            }
            const translated = entries.get(key);
            const want = placeholders(value), got = placeholders(translated);
            // An outdated translation is written again anyway: its placeholders are the old text's.
            if (isOutdated(lock, id, key, value, terms)) result.outdated.push(key);
            else if (want.join() !== got.join()) result.placeholders.push({ key, source: want, [id]: got });
            else if (terms.has(key) && !same(terms.get(key), translated)) result.glossary.push(key);
            else if (!terms.has(key) && same(value, translated) && hasWords(value)) result.identical.push(key);
        }
        for (const key of entries.keys()) if (!source.has(key)) result.extra.push(key);
        behind ||= result.missing.length + result.outdated.length > 0;
        untidy ||= result.extra.length > 0;
        failed ||= result.placeholders.length + result.glossary.length > 0;
        report.locales[id] = result;
    }
    // --draft: the text is still changing, and the translations catch up before a release.
    if (!flags.draft) failed ||= behind || untidy;

    const scan = flags.usage ?? project.usage;
    if (scan) {
        Object.assign(report, usage(project, resolve(project.cwd, scan), source));
        // A key the code asks for but no file has is shown to users as a raw key.
        failed ||= report.undefined.length > 0;
    }
    if (flags.json) return { code: failed ? 1 : 0, out: JSON.stringify(report, null, 2) };

    const lines = [`Source "${report.source}": ${report.keys} keys`];
    for (const [id, r] of Object.entries(report.locales)) {
        const ok = !(r.missing.length + r.outdated.length + r.extra.length + r.placeholders.length + r.glossary.length);
        // With --draft, a locale that is only behind does not fail: it is marked as waiting, not as wrong.
        const mark = ok ? '✔' : flags.draft && !(r.placeholders.length + r.glossary.length) ? '…' : '✖';
        // One line per locale that is in step, so ten of them are read at a glance.
        if (lines.length === 1) lines.push('');
        lines.push(`${mark} ${id}: ${r.missing.length} missing, ${r.outdated.length} outdated, ${r.extra.length} extra, ` +
            `${r.placeholders.length} placeholder mismatches, ${r.identical.length} identical to source`);
        list(lines, 'missing', r.missing);
        list(lines, 'outdated (source text changed since it was translated)', r.outdated);
        list(lines, 'extra (not in source)', r.extra);
        list(lines, 'placeholder mismatch', r.placeholders.map(p => `${p.key}  source ${p.source.join(' ') || 'none'} ≠ ${id} ${p[id].join(' ') || 'none'}`));
        list(lines, 'differs from the glossary', r.glossary);
        list(lines, 'identical to source (untranslated?)', r.identical);
    }
    if (scan) {
        lines.push('', `Code in ${scan}: ${report.unused.length} unused keys, ${report.undefined.length} undefined keys`);
        list(lines, 'unused (in source, never referenced)', report.unused);
        list(lines, 'undefined (referenced, not in source)', report.undefined.map(u => `${u.key}  ${u.file}:${u.line}`));
        list(lines, 'dynamic keys, everything under them counts as used', report.dynamic);
    }
    // What to run next, for whoever reads a failed check with no other instructions.
    if (behind || untidy) {
        const how = behind ? 'run "whisper-i18n todo", translate what it lists, then "whisper-i18n apply <file>".' : 'run "whisper-i18n sync".';
        lines.push('', flags.draft ? `--draft: translations that are behind (…) do not fail this check. Before a release, ${how}` : `To fix: ${how}`);
    }
    return { code: failed ? 1 : 0, out: lines.join('\n') };
}

function diff(project, flags) {
    if (!flags.since) throw new UsageError('diff needs --since <git-ref>, for example --since HEAD~5 or --since v1.2.0');
    const git = (...args) => execFileSync('git', args, { cwd: project.cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    let root;
    try {
        root = git('rev-parse', '--show-toplevel').trim();
    } catch {
        throw new UsageError('diff needs a git repository.');
    }
    try {
        git('rev-parse', '--verify', '--quiet', `${flags.since}^{commit}`);
    } catch {
        throw new UsageError(`"${flags.since}" is not a commit, tag or branch in this repository.`);
    }
    const path = relative(root, realpathSync(project.sourceFile)).replaceAll('\\', '/');
    let before = new Map();
    try {
        before = flatten(JSON.parse(git('show', `${flags.since}:${path}`).replace(/^﻿/, '')));
    } catch { /* the source file did not exist at that commit: every key is new */ }

    const now = flatten(readLocale(project.sourceFile));
    const report = { since: flags.since, added: [], changed: [], removed: [] };
    for (const [key, value] of now) {
        if (!before.has(key)) report.added.push(key);
        else if (!same(before.get(key), value)) report.changed.push(key);
    }
    for (const key of before.keys()) if (!now.has(key)) report.removed.push(key);

    if (flags.json) return { code: 0, out: JSON.stringify(report, null, 2) };
    const lines = [`Source "${project.source}" since ${flags.since}: ${report.added.length} added, ${report.changed.length} changed, ${report.removed.length} removed`];
    list(lines, 'added', report.added);
    list(lines, 'changed (retranslate)', report.changed);
    list(lines, 'removed', report.removed);
    return { code: 0, out: lines.join('\n') };
}

// What every locale needs from a translator, grouped by the locales that need the same keys:
// after a change of the source that is all of them, so the source text is printed once.
function todo(project, flags, ids) {
    for (const id of ids) target(project, id);
    const source = flatten(readLocale(project.sourceFile));
    const lock = readLock(project);
    const groups = new Map();
    let tidy = 0;
    for (const id of ids.length ? [...new Set(ids)] : targets(project)) {
        const entries = localeEntries(project, id);
        const terms = glossary(project, id);
        const moved = renamed(source, entries, lock, id);
        tidy += [...entries.keys()].filter(key => !source.has(key)).length;
        const missing = {}, outdated = {};
        for (const [key, value] of source) {
            // A glossary term is written by apply and sync, and a renamed key keeps its translation.
            if (terms.has(key) && !same(terms.get(key), entries.get(key))) tidy++;
            else if (terms.has(key)) continue;
            // A renamed key keeps its translation, and its outdated state with it.
            else if (moved.has(key)) {
                if (lock.outdated.get(id)?.has(moved.get(key))) outdated[key] = value;
            } else if (!entries.has(key)) missing[key] = value;
            else if (isOutdated(lock, id, key, value, terms)) outdated[key] = value;
        }
        if (!Object.keys(missing).length && !Object.keys(outdated).length) continue;
        const signature = JSON.stringify([Object.keys(missing), Object.keys(outdated)]);
        if (!groups.has(signature)) groups.set(signature, { locales: [], missing, outdated });
        groups.get(signature).locales.push(id);
    }
    const report = { source: project.source, todo: [...groups.values()], sync: tidy > 0 };
    if (flags.json) return { code: 0, out: JSON.stringify(report, null, 2) };

    const lines = [];
    for (const { locales, missing, outdated } of report.todo) {
        lines.push(`${locales.join(' ')}: ${Object.keys(missing).length} missing, ${Object.keys(outdated).length} outdated`);
        list(lines, 'missing', Object.entries(missing).map(([key, value]) => `${key}\t${text(value)}`));
        list(lines, 'outdated (the source text changed: translate it again)', Object.entries(outdated).map(([key, value]) => `${key}\t${text(value)}`));
        lines.push('');
    }
    if (report.todo.length) {
        lines.push(
            `Translate from "${project.source}", write { "<locale>": { "<key>": "..." } } to a file outside the locale folder,`,
            'then run "whisper-i18n apply <file>". If a translation still fits its changed source, run "whisper-i18n keep <key>".',
        );
    } else {
        lines.push(tidy ? 'Nothing to translate. Run "whisper-i18n sync" to tidy the locale files.' : 'Nothing to translate.');
    }
    return { code: 0, out: lines.join('\n') };
}

function apply(project, flags, args) {
    const { one, batch } = translations(project, args);
    // Every other locale is tidied as sync does, so one command leaves the folder in step.
    if (!one) for (const id of targets(project)) if (!batch.has(id)) batch.set(id, new Map());
    return summary(flags, rewrite(project, batch));
}

// The translations given to apply, by locale: `apply fr [file]` is one locale, `apply [file]` is
// several, { "<locale>": { … } }. Two arguments are always a locale and its file, so a mistyped
// locale is not read as a file name. Across catalogs, each catalog checks its own source locale once
// the keys are routed (own = false), so one catalog's source is no reason to refuse another's keys.
function translations(project, args, own = true) {
    const one = args[0] && (args.length > 1 || (LOCALE_ID.test(args[0]) && !existsSync(resolve(project.cwd, args[0])))) ? args[0] : undefined;
    const file = one ? args[1] : args[0];
    const name = file || 'stdin';
    if (one && own) target(project, one);
    let input;
    try {
        input = dictionary(JSON.parse((file ? readFileSync(resolve(project.cwd, file), 'utf8') : readFileSync(0, 'utf8')).replace(/^\uFEFF/, '')), name);
    } catch (error) {
        throw error instanceof UsageError ? error : new UsageError(`${name}: ${error.message}`);
    }
    if (one) return { one, batch: new Map([[one, flatten(input)]]) };
    const batch = new Map();
    for (const [id, values] of Object.entries(input)) {
        if (!LOCALE_ID.test(id)) {
            throw new UsageError(`${name}: "${id}" is not a locale id. Without a locale, apply takes { "<locale>": { "<key>": "..." } };\nfor one locale, run: whisper-i18n apply <locale> ${file || ''}`.trimEnd());
        }
        batch.set(own ? target(project, id) : id, flatten(dictionary(values, `${name}: "${id}"`)));
    }
    return { one, batch };
}

// Each key goes to the catalogs whose source has it. One in several of them goes to all, when they give
// it the same text, as todo lists it under each; with different texts, --dir chooses.
function route(projects, keys, what) {
    const sources = projects.map(project => flatten(readLocale(project.sourceFile)));
    const owners = new Map();
    for (const key of keys) {
        const found = projects.filter((_, i) => what(sources[i], key));
        if (!found.length) throw new UsageError(`Not in the source locale of any catalog, so nothing was written: ${key}`);
        const texts = new Set(found.map(project => JSON.stringify(sources[projects.indexOf(project)].get(key) ?? null)));
        if (texts.size > 1) {
            throw new UsageError(`"${key}" has a different source text in ${found.map(label).join(', ')}: pass --dir to choose.`);
        }
        owners.set(key, found);
    }
    return owners;
}

const label = project => relative(project.cwd, project.dir).replaceAll('\\', '/') || '.';

function applyAcross(projects, flags, args) {
    const { one, batch } = translations(projects[0], args, false);
    const owners = route(projects, new Set([...batch.values()].flatMap(values => [...values.keys()])), (source, key) => source.has(key));
    const plans = [];
    for (const project of projects) {
        const mine = new Map();
        for (const [id, values] of batch) {
            const part = new Map([...values].filter(([key]) => owners.get(key).includes(project)));
            // A catalog whose source is this locale is never written as a translation.
            if (part.size) mine.set(target(project, id), part);
        }
        if (!one) for (const id of targets(project)) if (!mine.has(id)) mine.set(id, new Map());
        if (mine.size) plans.push([project, mine]);
    }
    // Every catalog is checked before any is written, so a mistake in one leaves all as they were.
    for (const [project, mine] of plans) rewrite(project, mine, true);
    const results = {};
    for (const [project, mine] of plans) results[label(project)] = rewrite(project, mine);
    if (flags.json) return { code: 0, out: JSON.stringify(results, null, 2) };
    return { code: 0, out: Object.entries(results).map(([dir, result]) => `[${dir}]\n${summary({}, result).out}`).join('\n\n') };
}

function keepAcross(projects, flags, keys) {
    if (!keys.length) return keep(projects[0], flags, keys);
    const owners = route(projects, keys, (source, name) => [...source.keys()].some(key => key === name || key.startsWith(name + '.')));
    const kept = [];
    for (const project of projects) {
        const mine = keys.filter(key => owners.get(key).includes(project));
        if (mine.length) kept.push(...JSON.parse(keep(project, { json: true }, mine).out).kept);
    }
    if (flags.json) return { code: 0, out: JSON.stringify({ kept }, null, 2) };
    return { code: 0, out: `Marked up to date in every locale: ${kept.join(', ')}` };
}

function sync(project, flags) {
    return summary(flags, rewrite(project, new Map(targets(project).map(id => [id, new Map()]))));
}

function keep(project, flags, keys) {
    if (!keys.length) throw new UsageError('keep needs the keys whose translations still fit: whisper-i18n keep nav.home');
    const source = flatten(readLocale(project.sourceFile));
    const lock = readLock(project);
    const kept = [];
    for (const name of keys) {
        // A key, or a group: everything under it.
        const found = [...source.keys()].filter(key => key === name || key.startsWith(name + '.'));
        if (!found.length) throw new UsageError(`"${name}" is not in the source locale.`);
        kept.push(...found);
    }
    for (const key of kept) {
        lock.source.set(key, hash(source.get(key)));
        for (const keys of lock.outdated.values()) keys.delete(key);
    }
    writeLock(project, lock, source);
    if (flags.json) return { code: 0, out: JSON.stringify({ kept }, null, 2) };
    return { code: 0, out: `Marked up to date in every locale: ${kept.join(', ')}` };
}

function keys(project, flags) {
    const entries = flatten(readLocale(project.sourceFile));
    if (flags.json) return { code: 0, out: JSON.stringify(Object.fromEntries(entries), null, 2) };
    return { code: 0, out: [...entries].map(([key, value]) => `${key}\t${text(value)}`).join('\n') };
}

// --- Helpers ---

// Rewrites locales in the source's shape and order. Value priority: glossary, new translation,
// existing translation, the translation of the key this one was renamed from. A key with none
// of them is left out, so it stays visibly missing instead of silently shipping source text.
// Everything is read and checked before the first file is written.
// With `dry`, everything is checked and nothing is written.
function rewrite(project, batch, dry) {
    const sourceText = readFileSync(project.sourceFile, 'utf8');
    const sourceJson = readLocale(project.sourceFile);
    const source = flatten(sourceJson);
    const lock = readLock(project);

    // An emptied or truncated source would otherwise erase every translation.
    if (!source.size) throw new UsageError(`${basename(project.sourceFile)} has no keys, so nothing was rewritten.`);
    const plans = [];
    for (const [id, incoming] of batch) {
        const unknown = [...incoming.keys()].filter(key => !source.has(key));
        if (unknown.length) throw new UsageError(`Not in the source locale, so not applied${batch.size > 1 ? ` to ${id}` : ''}: ${unknown.join(', ')}`);
        const existing = localeEntries(project, id);
        plans.push({ id, incoming, existing, terms: glossary(project, id), moved: renamed(source, existing, lock, id) });
    }
    // The locales left as they are are read now too, for the lock: one that is not valid JSON stops the
    // command before anything is written.
    const others = new Map(targets(project).filter(id => !batch.has(id)).map(id => [id, { has: new Set(localeEntries(project, id).keys()), fresh: new Set(), moved: new Map() }]));
    if (dry) return;

    const results = {};
    const written = new Map();
    const indent = sourceText.match(/^[ \t]+/m)?.[0] ?? '  ';
    for (const { id, incoming, existing, terms, moved } of plans) {
        const from = new Set(moved.values());
        const result = {
            applied: 0, kept: 0, renamed: 0, glossary: 0,
            removed: [...existing.keys()].filter(key => !source.has(key) && !from.has(key)),
            missing: [], outdated: [], placeholders: [],
        };
        const values = new Map(), fresh = new Set();
        for (const [key, value] of source) {
            const translated = terms.get(key) ?? incoming.get(key) ?? existing.get(key) ?? existing.get(moved.get(key));
            if (terms.has(key)) result.glossary++;
            else if (incoming.has(key)) result.applied++;
            else if (existing.has(key)) result.kept++;
            else if (moved.has(key)) result.renamed++;
            else result.missing.push(key);
            if (translated === undefined) continue;
            values.set(key, translated);
            if (terms.has(key) || incoming.has(key)) {
                fresh.add(key);
                if (placeholders(value).join() !== placeholders(translated).join()) result.placeholders.push(key);
            }
        }
        const out = rebuild(sourceJson, '', key => values.get(key));
        const targetFile = join(project.dir, id + '.json');
        const before = existsSync(targetFile) ? readFileSync(targetFile, 'utf8') : undefined;
        // A file that already holds this content, in this order, is left as it is, so a formatter's
        // layout survives a sync that changed nothing.
        if (before === undefined || !sameJson(before, out)) {
            // Keep the line endings the file already has (or the source's, for a new file).
            const eol = (before ?? sourceText).includes('\r\n') ? '\r\n' : '\n';
            writeFileSync(targetFile, (JSON.stringify(out, null, indent) + '\n').replaceAll('\n', eol));
        }
        written.set(id, { has: new Set(values.keys()), fresh, moved });
        results[id] = result;
    }

    // The lock is read again just before it is written, so it reflects the files as written. Two commands
    // that write the same folder at once are not guarded against: run them one after another.
    const now = readLock(project);
    const locales = new Map([...written, ...others]);
    for (const [key, value] of source) {
        const fingerprint = hash(value), recorded = now.source.get(key);
        const translatedNow = [...locales].filter(([, locale]) => locale.fresh.has(key)).map(([id]) => id);
        if (recorded === undefined) {
            // A new key, or a first run: what the locales hold is taken as translated from this text.
            now.source.set(key, fingerprint);
        } else if (recorded !== fingerprint && translatedNow.length) {
            // Translated from the new text in some locales: the others that have the key are behind.
            now.source.set(key, fingerprint);
            for (const [id, locale] of locales) {
                if (locale.has.has(key) && !locale.fresh.has(key)) outdatedOf(now, id).add(key);
            }
        }
        for (const id of translatedNow) now.outdated.get(id)?.delete(key);
    }
    for (const [id, locale] of written) {
        // A renamed key that was behind under its old name still is under its new one.
        for (const [key, old] of locale.moved) if (now.outdated.get(id)?.has(old) && !locale.fresh.has(key)) outdatedOf(now, id).add(key);
    }
    for (const [id, keys] of now.outdated) {
        const has = locales.get(id)?.has;
        for (const key of keys) if (!has?.has(key)) keys.delete(key);
    }
    writeLock(project, now, source);
    for (const [id, result] of Object.entries(results)) {
        const terms = plans.find(plan => plan.id === id).terms;
        result.outdated = [...source].filter(([key, value]) => locales.get(id).has.has(key) && isOutdated(now, id, key, value, terms)).map(([key]) => key);
    }
    return results;
}

// A locale that may be written: a language tag, and not the source.
function target(project, id) {
    if (!LOCALE_ID.test(id)) throw new UsageError(`"${id}" is not a locale id. Use a language tag such as fr, pt-BR or zh-Hant.`);
    // Compared without case: on Windows and macOS, EN.json is en.json.
    if (id.toLowerCase() === project.source.toLowerCase()) throw new UsageError(`"${id}" is the source locale; edit ${basename(project.sourceFile)} directly.`);
    return id;
}

// --- The lock: which source text each key was translated from ---

// { source: { key: fingerprint }, outdated: { locale: [keys] } }. `source` is the text the locales
// were translated from; `outdated` names the locales that missed the last change of a key.
function readLock(project) {
    let lock;
    try {
        lock = readJson(join(project.dir, LOCK), {});
        if (!lock || typeof lock !== 'object' || Array.isArray(lock)) throw new Error();
    } catch {
        // Most likely a merge conflict: each line is one key, so the lines of both sides can be kept.
        throw new UsageError(
            `${relative(project.cwd, join(project.dir, LOCK))} is not valid JSON, perhaps after a merge conflict.\n` +
            'Keep the lines of both sides (for a key on both, either one), then run "whisper-i18n check": a key whose ' +
            'source text was reworded on either side is reported as outdated. Do not delete the file: that marks every ' +
            'translation as up to date.',
        );
    }
    return {
        source: new Map(Object.entries(lock.source || {})),
        outdated: new Map(Object.entries(lock.outdated || {}).map(([id, keys]) => [id, new Set(keys)])),
    };
}

function writeLock(project, lock, source) {
    const file = join(project.dir, LOCK);
    const keys = [...source.keys()];
    // A key that left the source is remembered while a locale still holds it: that locale's next
    // apply or sync may find it was renamed, and carry its translation over, outdated or not.
    const holds = new Map(targets(project).map(id => [id, new Set(localeEntries(project, id).keys())]));
    const held = new Set([...holds.values()].flatMap(set => [...set]));
    const left = [...lock.source.keys()].filter(key => !source.has(key) && held.has(key)).sort();
    const outdated = [...lock.outdated]
        .map(([id, set]) => [id, [...keys, ...left].filter(key => set.has(key) && (source.has(key) || holds.get(id)?.has(key)))])
        .filter(([, list]) => list.length).sort(([a], [b]) => a < b ? -1 : 1);
    const out = { source: Object.fromEntries([...keys.filter(key => lock.source.has(key)), ...left].map(key => [key, lock.source.get(key)])) };
    if (outdated.length) out.outdated = Object.fromEntries(outdated);
    const content = JSON.stringify(out, null, 2) + '\n';
    // Compared without line endings: a checkout that turned them into CRLF holds the same lock.
    if (existsSync(file) && readFileSync(file, 'utf8').replaceAll('\r\n', '\n') === content) return;
    // Written beside the file and moved into place, so a reader never sees half of it.
    const temporary = `${file}.${process.pid}.tmp`;
    writeFileSync(temporary, content);
    renameSync(temporary, file);
}

function outdatedOf(lock, id) {
    if (!lock.outdated.has(id)) lock.outdated.set(id, new Set());
    return lock.outdated.get(id);
}

const hash = value => createHash('sha256').update(text(value)).digest('hex').slice(0, 8);

// The source text of a key changed after this locale translated it. A glossary term is never outdated:
// it is written as it is. A key the lock has not seen is taken as up to date.
function isOutdated(lock, id, key, value, terms) {
    if (terms.has(key)) return false;
    const recorded = lock.source.get(key);
    return (recorded !== undefined && recorded !== hash(value)) || !!lock.outdated.get(id)?.has(key);
}

// Keys this locale lacks whose source text is, letter for letter, what a key that left the source was
// translated from: new key → old key. Where several keys share the text ("Save" the button and
// "Save" the noun), an old and a new one are paired only when they alone kept their name, or their
// group, or are the last two left. Otherwise it could be the wrong meaning, and the key is translated again.
function renamed(source, existing, lock, id) {
    const old = new Map(), fresh = new Map();
    const add = (map, fingerprint, key) => map.set(fingerprint, [...(map.get(fingerprint) || []), key]);
    for (const key of existing.keys()) {
        if (!source.has(key) && lock.source.has(key)) add(old, lock.source.get(key), key);
    }
    for (const [key, value] of source) if (!existing.has(key)) add(fresh, hash(value), key);
    const moved = new Map();
    const name = key => key.slice(key.lastIndexOf('.') + 1), group = key => key.slice(0, Math.max(0, key.lastIndexOf('.')));
    for (const [fingerprint, keys] of fresh) {
        const from = [...(old.get(fingerprint) || [])];
        for (const part of [name, group, () => '']) {
            for (const key of keys) {
                if (moved.has(key)) continue;
                const same = from.filter(candidate => part(candidate) === part(key));
                const rivals = keys.filter(other => !moved.has(other) && part(other) === part(key));
                if (same.length === 1 && rivals.length === 1) {
                    moved.set(key, same[0]);
                    from.splice(from.indexOf(same[0]), 1);
                }
            }
        }
    }
    return moved;
}

function summary(flags, results) {
    if (flags.json) return { code: 0, out: JSON.stringify(results, null, 2) };
    const lines = [];
    for (const [id, r] of Object.entries(results)) {
        lines.push(`${id}: ${r.applied} applied, ${r.kept} kept, ${r.renamed} renamed, ${r.glossary} from glossary, ${r.removed.length} removed, ` +
            `${r.missing.length} still missing, ${r.outdated.length} outdated`);
        list(lines, 'still missing', r.missing);
        list(lines, 'outdated (the source text changed: translate it again)', r.outdated);
        list(lines, 'placeholder mismatch (fix the translation and apply it again)', r.placeholders);
    }
    return { code: 0, out: lines.join('\n') };
}

// Leaves keyed by dotted path. A plural object ({ one, other, … }) counts as one leaf, because
// languages need different plural categories and so cannot be compared category by category.
export function flatten(node, prefix = '', out = new Map()) {
    for (const [key, value] of Object.entries(node)) {
        const path = prefix + key;
        if (value == null) continue;
        if (isGroup(value)) {
            flatten(value, path + '.', out);
            continue;
        }
        // { "a": { "b": … }, "a.b": … } names one message twice; rewriting it would lose one of them.
        if (out.has(path)) throw new UsageError(`"${path}" is defined twice, once nested and once as a dotted key. Keep one.`);
        out.set(path, value);
    }
    return out;
}

// Something to descend into. Plural objects and empty arrays or objects are values in their own right.
function isGroup(value) {
    return typeof value === 'object' && !isPlural(value) && Object.keys(value).length > 0;
}

// A copy of the source's shape holding the target's values; keys without a value are left out.
function rebuild(node, prefix, valueOf) {
    // No prototype, so a key named "__proto__" is written as an ordinary property.
    const out = Array.isArray(node) ? [] : Object.create(null);
    for (const [key, value] of Object.entries(node)) {
        const path = prefix + key;
        if (value == null) continue;
        if (isGroup(value)) {
            const group = rebuild(value, path + '.', valueOf);
            if (Object.keys(group).length) out[key] = group;
        } else {
            const leaf = valueOf(path);
            if (leaf !== undefined) out[key] = leaf;
        }
    }
    return out;
}

// Has `other`, and every member is a plural form holding text or null ("not translated yet").
// A group that merely has a child named "other" ({ "other": { "label": … } }) is a group.
function isPlural(value) {
    return !Array.isArray(value) && 'other' in value
        && Object.entries(value).every(([name, form]) => PLURAL.test(name) && (form === null || typeof form !== 'object'));
}

const text = value => typeof value === 'string' ? value : JSON.stringify(value);
const same = (a, b) => text(a) === text(b);
const hasWords = value => /\p{L}{2}/u.test(text(value).replace(/\{[^{}]*\}/g, ''));
// The distinct {placeholders} of a message, named as the library reads them: `{ name }` is `{name}`.
// Empty braces are plain text, not a placeholder.
const placeholders = value => [...new Set((text(value).match(/\{[^{}"]*[^{}"\s][^{}"]*\}/g) || []).map(p => `{${p.slice(1, -1).trim()}}`))].sort();

function localeEntries(project, id) {
    const file = join(project.dir, id + '.json');
    return existsSync(file) ? flatten(readLocale(file)) : new Map();
}

function glossary(project, id) {
    const file = join(project.dir, 'glossary', id + '.json');
    return existsSync(file) ? flatten(readLocale(file)) : new Map();
}

function readLocale(file) {
    return dictionary(readJson(file), file);
}

// A locale file must be a JSON object. Anything else would read as "no keys" and wipe the targets.
function dictionary(value, name) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw new UsageError(`${name}: a locale file must contain a JSON object.`);
    }
    return value;
}

function usage(project, dir, source) {
    if (!existsSync(dir)) throw new UsageError(`--usage path not found: ${dir}`);
    const sourceKeys = [...source.keys()];
    const used = new Set(), prefixes = new Set(), undefinedKeys = [];
    // `t('key')`, `$t('key')` in components without runes, or `whisper.t('key')` on an instance of the core.
    // The last group catches `t('nav.' + section)`: a key that is only the start of one.
    // A string with a backslash in it is left alone: reading escapes is not worth being wrong about.
    // The string is the whole argument or the start of a sum: in `t('id' in item ? a : b)` it is no key.
    const call = /(?:(?<![\w$.])\$t|(?<![\w$])t)\(\s*(?:'([^'\\\n]*)'|"([^"\\\n]*)"|`([^`\\\n]*)`)\s*(?:(\+)|(?=[,)]))/g;
    const literal = /'([^'\n]+)'|"([^"\n]+)"|`([^`\n]+)`/g;

    const resolved = resolver(source);
    // Another catalog of the project (package.json "locales" lists several) may hold the key.
    const elsewhere = (project.elsewhere || []).map(resolver);

    for (const file of statSync(dir).isDirectory() ? walk(dir) : [dir]) {
        const code = readFileSync(file, 'utf8');
        // Keys are often kept in data (`{ label: 'nav.home' }`) and translated elsewhere,
        // so any string literal that is exactly a source key counts as a use.
        for (const match of code.matchAll(literal)) {
            const value = match[1] ?? match[2] ?? match[3];
            if (source.has(value)) used.add(value);
        }
        // The whole file at once: a formatter may put the key on the line after `t(`.
        for (const match of code.matchAll(call)) {
            const key = match[1] ?? match[2] ?? match[3];
            const keys = resolved(key);
            if (match[3]?.includes('${')) prefixes.add(key.slice(0, key.indexOf('${')));
            else if (match[4]) prefixes.add(key);
            else if (keys) keys.forEach(k => used.add(k));
            else if (key && !elsewhere.some(other => other(key))) {
                undefinedKeys.push({
                    key,
                    file: relative(project.cwd, file).replaceAll('\\', '/'),
                    line: code.slice(0, match.index).split('\n').length,
                });
            }
        }
    }
    const isUsed = key => used.has(key) || [...prefixes].some(p => key.startsWith(p));
    return {
        unused: sourceKeys.filter(key => !isUsed(key)),
        undefined: undefinedKeys,
        dynamic: [...prefixes].sort().map(p => p + '*'),
    };
}

// The source keys that `t(key)` returns text from, as the library resolves it. None: users see the key.
function resolver(source) {
    return key => {
        // A message, or a plural that has its `other` form. An empty list or group is a value here, but not text.
        const value = source.get(key);
        if (value != null && (typeof value !== 'object' || (isPlural(value) && value.other != null))) return [key];
        // A plural written as flat keys: "items.one", "items.other".
        const other = source.get(key + '.other');
        if (other != null && typeof other !== 'object') return [...source.keys()].filter(k => k.startsWith(key + '.'));
        // One form of a plural, asked for by name: `t('items.one')`.
        const dot = key.lastIndexOf('.'), group = source.get(key.slice(0, dot));
        const form = key.slice(dot + 1);
        if (dot > 0 && group && typeof group === 'object' && isPlural(group) && Object.hasOwn(group, form) && group[form] != null) return [key.slice(0, dot)];
    };
}

function sameJson(text, value) {
    try {
        return JSON.stringify(JSON.parse(text.replace(/^\uFEFF/, ''))) === JSON.stringify(value);
    } catch {
        return false;
    }
}

function* walk(dir) {
    for (const name of readdirSync(dir)) {
        if (SKIP.has(name)) continue;
        const path = join(dir, name);
        if (statSync(path).isDirectory()) yield* walk(path);
        else if (CODE.has(extname(name))) yield path;
    }
}

function targets({ dir, source }) {
    return readdirSync(dir)
        .filter(name => name.endsWith('.json'))
        .map(name => name.slice(0, -5))
        .filter(id => LOCALE_ID.test(id) && id.toLowerCase() !== source.toLowerCase())
        .sort();
}

function detectDir(cwd) {
    return ['src/locales', 'src/lib/locales', 'src/i18n', 'public/locales', 'static/locales', 'locales']
        .find(candidate => existsSync(join(cwd, candidate))) || 'src/locales';
}

function readJson(file, missing) {
    if (missing !== undefined && !existsSync(file)) return missing;
    try {
        return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); // tolerate a byte order mark
    } catch (error) {
        throw new UsageError(`${file}: ${error.message}`);
    }
}

function list(lines, title, items) {
    if (!items.length) return;
    lines.push(`  ${title}:`);
    for (const item of items) lines.push(`    ${item}`);
}

// --- Entry ---

// Run only when executed (directly or through the npm bin link), not when imported by tests.
if (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename) {
    try {
        const { code, out } = main(process.argv.slice(2));
        console.log(out);
        process.exitCode = code;
    } catch (error) {
        if (!(error instanceof UsageError) && !error.code?.startsWith('ERR_PARSE_ARGS')) throw error;
        console.error(error.message);
        process.exitCode = 2;
    }
}
