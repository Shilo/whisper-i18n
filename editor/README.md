# <img src="public/brand/icon.svg" width="32" alt=""> Whisper i18n editor

Translate an app without touching JSON. A small, browser-only editor for the locale files of apps that use [Whisper i18n](../README.md), in any framework. Open a repository, fill in what is missing, and send the result back as a pull request or a commit. The editor runs in your browser and talks to the GitHub API directly; only **Continue with GitHub** passes through a small sign-in relay (see [Tokens](#tokens)).

It is for the people who would rather not edit JSON or run git: the app's users, a team's translators, volunteers. They need a GitHub account, and nothing else: no setup, no clone, and no write access, because a fork is made for them. Developers who are happy in their own editor (or with an AI agent and the [locale tools](../README.md#locale-tools-and-agent-skills)) do not need it.

**Live:** https://shilo.github.io/whisper-i18n/editor/ · **Try it without signing in:** https://shilo.github.io/whisper-i18n/editor/?demo

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-dark.png">
  <img alt="The editor translating into French: a key, its English text and its French text in each row, with untranslated boxes tinted and dotted, an edited box marked in its corner, and a placeholder warning." src="docs/screenshot-light.png">
</picture>

## What it does

- Reads the locale files in a folder, one file per language. Only files named like a language tag count (`en.json`, `pt-BR.json`, `zh-Hant.json`), the same rule as the `whisper-i18n` command line tool, so `tsconfig.json` or `notes.json` in the same folder are skipped. After loading, the editor names any `.json` file it skipped (`pt_BR.json` is not a language tag; `pt-BR.json` is), in a message that stays until you close it.
- Finds the folder when it is left empty, or when the folder given is not there: one listing of the repository's files, then the folders holding two or more files named like a known language, skipping dependencies, builds and tests. The folder with the most languages opens; when several are as good, as in a monorepo, the editor asks which. Each repository keeps its own branch and folder, and the three fields list your repositories, the repository's branches and the folders found.
- Shows one language at a time: each row has the key, the source text and its translation. **All languages** shows a column for every language, or those you pick. Nested objects appear as dotted keys, the same way Whisper i18n resolves them.
- Marks untranslated boxes (a missing key, or a `null` value, which Whisper i18n also reads as "not translated yet"), counts what is missing per language, and filters to **Missing** or **Edited** keys. **Next missing** (<kbd>Alt</kbd>+<kbd>N</kbd>) jumps to the next gap in the same language, from the box you used last, and around once.
- Warns when a translation drops or invents a placeholder that the source language uses: named `{name}` or indexed `{0}`. Empty braces `{}` are plain text, as in Whisper i18n.
- Understands plural groups: sibling keys ending in `one`, `few`, `many`, `other` and so on, or an exact number such as `0`. Only `other` is required in each language; the other categories are marked optional, because languages use different sets.
- Adds, renames and deletes keys, and adds languages. Values that are not strings (numbers, arrays) are shown read-only and cannot be renamed or deleted here.
- Shows every change, file by file, before anything is sent, also in languages that are not on screen: the count in the status bar and the **Edited** filter cover every file. Each change can be undone there (a rename only while its old name is free), and each file can be downloaded as JSON. A send that fails says why in the same place and can be tried again: if GitHub had already opened the pull request, that one is used.
- Sends a **pull request** (default) or, for people with write access, a **commit** to the branch. Contributors without write access get a fork automatically, and the pull request goes to the original repository.
- Writes files back in their own format. Kept: indentation, line endings, a byte order mark, the final newline (or its absence), nested or flat dotted keys, and key order. New keys go where the source language has them. A file you did not edit is not sent at all. A renamed key that is `null` (not translated yet) in a file stays `null` under its new name. Normalised, because the file is rewritten with `JSON.stringify`: escapes (`\/` becomes `/`, `\u00e9` becomes `é`), numbers (`1.0` becomes `1`), a minified file is indented with tabs, and numeric keys such as a plural `"0"` move to the top of their object (a JavaScript object rule). Usually the diff is just the changed lines; check the review if a file uses any of these.
- Clearing a box removes the key from that file, so Whisper i18n falls back to the fallback language.
- Speaks English, German, Spanish, French, Indonesian, Japanese, Korean, Brazilian Portuguese, Turkish and Simplified Chinese, localized with Whisper i18n itself. It starts in the browser's language; the language button in the top bar changes it, and **Automatic** follows the browser again. Only the editor's own interface is translated: the files you edit are shown as they are.
- Keeps unsent edits as a draft in your browser (per repository, branch and folder) and warns before you close a tab with unsent edits. See [Drafts](#drafts).
- Refuses to overwrite a file that changed on the branch after you loaded it, up to the moment of the commit.
- Refuses to open a file that defines the same key twice, once nested and once as a dotted key (`{"a.b": …, "a": {"b": …}}`), as the command line tool does: only the file's author can say which value is right.

### Drafts

The draft is saved in `localStorage` a moment after each edit, and at once when you open something else or leave the page. It records the working state, not a list of steps: the version (blob SHA) of every file it was made against, the key list in order, renamed keys (new name and the name in the file), keys marked for deletion, new keys, added languages and the column order, the text of every box that differs from what the file has for that row, and the title and note typed in the review. A row marked for deletion keeps its text in the draft, so restoring it after a reload gives back what it had before.

When you come back:

- **The files are unchanged** (every file has the version the draft was made against): the editor is put back exactly as you left it. What the review shows and what would be sent are the same as before the reload. (A draft is kept while there is something to send: a language or key you added but gave no text yet is not kept.)
- **The files changed on GitHub** in the meantime, for example after a send was refused because someone else changed a file: the draft is applied to the new files as far as it goes. Added languages first; then renames, where the old key still exists and the new name is free (a key someone else added under that name is never overwritten: your row stays under its old name and keeps the text you typed); then new keys (if someone added the same key, your text goes onto it and shows as a change in the review); then your text, on the rows that still exist; then deletions. A box you did not edit shows the text that is on GitHub now. What could not be placed (text on a key that was deleted or renamed upstream, a rename that could not be applied, a new key whose name is taken, text in a language file that was deleted) is listed in a message that stays until you close it.

The count of restored edits counts what is in the editor after this, not what the draft held. A draft saved by an older version of the editor is ignored.

If the browser stores nothing (blocked site data, full storage), the status bar says that the draft is not saved. The edits then live in this tab only: they are still there when you open another repository or branch and come back, and closing the tab warns first.

Keyboard: <kbd>/</kbd> search, <kbd>Enter</kbd> next row (on the last row, the next gap), <kbd>Ctrl</kbd>+<kbd>Enter</kbd> previous row, <kbd>Shift</kbd>+<kbd>Enter</kbd> new line, <kbd>Esc</kbd> restore the box to what the file says, <kbd>Alt</kbd>+<kbd>N</kbd> next missing.

## Using it

1. Open the editor and choose **Continue with GitHub**, or paste a personal access token under **Use a personal access token instead**. What each gives access to is under **Access and privacy**.
2. Enter the repository (`owner/name` or a GitHub URL) and the locales folder. Once you are signed in, your own repositories are suggested as you type, most recently pushed first; any other public repository works as well. Leave the branch empty to use the repository's default branch; the branch in use is shown in the top bar. Changing the repository clears the branch, since branches belong to one repository.
3. Choose the language under **Translate into**. The editor starts on the language of the link you followed, else on the one you chose last in this repository, else on the first of your browser's languages that the repository has. If you can write to the repository, it starts on **All languages** instead.
4. Fill in the gaps, then choose **Review & send**. After a pull request the files show without your edits until it is merged, because the editor reads the branch.

### A "Help translate" link for your app

A link can open the editor on your repository's locale folder, so a reader of your README, or a user on your app's about page, is one click away from fixing a translation. Put it where they will see it:

```md
[Help translate](https://shilo.github.io/whisper-i18n/editor/?repo=owner/name&path=src/locales)
```

Replace `owner/name` with your repository and `src/locales` with the folder that holds `en.json` and the rest. Someone who follows the link signs in with GitHub, fills in what is missing, and sends you a pull request from a fork; you review it like any other.

The link opens on a page about your repository, not the editor's own introduction: **Help translate** with its name, owner, description and languages, read from GitHub without signing in. A link to a repository that does not exist (or is private) says so before anyone signs in.

| Parameter | Meaning |
| --- | --- |
| `repo` | The repository, `owner/name`. Required; without it the editor asks. |
| `path` | The locales folder. Optional; without it the editor finds the folder. |
| `branch` | The branch to read and send the pull request to. Optional, default the repository's default branch. |
| `lang` | Translate into this language, such as `fr`. Optional; without it the editor chooses (see [Using it](#using-it)). If the folder has no file for it, the editor offers to add one. The reader can choose another language at any time. |

A link to one language suits a request to a particular translator: `https://shilo.github.io/whisper-i18n/editor/?repo=owner/name&path=src/locales&lang=fr`. A link describes one repository: what it leaves out takes the defaults, not what the browser used last.

### Tokens

A [fine-grained token](https://github.com/settings/personal-access-tokens/new) is the least-privilege way in: limit it to the one repository, with **Contents** and **Pull requests** set to *Read and write*. It works for public and private repositories. Contributors to someone else's repository can use a token for their own account; the editor opens the pull request from their fork.

**Continue with GitHub** asks for the OAuth `repo` scope, which covers every public and private repository the account can reach: OAuth Apps cannot be limited to one repository. Use a fine-grained token if that is more access than you want to give.

If the editor says a repository was not found, check the owner/name and the branch, and that the signed-in account (or the token's repository list) can see that repository: GitHub answers "not found" for private repositories it will not show you.

**Where the token goes.** A token you paste is sent only to `api.github.com`. **Continue with GitHub** passes the sign-in codes and the resulting token through a small relay that the developer runs on Cloudflare, only to complete sign-in, because GitHub's sign-in endpoints cannot be called from a web page; after that the editor sends the token only to `api.github.com`.

**Where the token lives.** By default it is kept in `sessionStorage` for the open tab: it survives a reload and is forgotten when the tab closes. **Keep me signed in for 30 days** keeps it in `localStorage` instead, so a new tab or visit needs no new sign-in; after 30 days the editor drops it, as a website's "remember me" would. GitHub does not expire an OAuth token by itself: revoke it under Settings → Applications to end it there, and leave the box unticked on a shared computer. The page ships a Content-Security-Policy that allows scripts only from the editor itself and network requests only to GitHub (and the sign-in proxy, when configured). The honest trade-off: any script running in the page could read a token in either storage, as with every browser-only GitHub client; the CSP, the absence of third-party scripts and fonts, and a short-lived or fine-grained token are what limit that risk. Sign out to clear it immediately.

## Sign in with GitHub (OAuth device flow)

Without configuration the editor offers token sign-in only. To enable **Continue with GitHub**, the deployment needs a GitHub OAuth App and a tiny CORS proxy, because GitHub's OAuth endpoints do not send CORS headers.

The editor uses the [device flow](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps#device-flow): the user enters a short code on github.com, and the page polls for the token. No client secret is involved, so nothing secret is built into the page. The editor requests the `repo` scope, so people can open private repositories too; a fine-grained token remains the narrower alternative (see [Tokens](#tokens)).

### 1. Register an OAuth App

1. Go to [github.com/settings/developers](https://github.com/settings/developers) → **New OAuth App**.
2. Homepage URL: the address of your editor, for example `https://your-name.github.io/whisper-i18n/editor/`. Authorization callback URL: the same URL (the device flow does not use it, but GitHub requires one).
3. Register, then on the app's page tick **Enable Device Flow** and copy the **Client ID**. Do not create a client secret.

### 2. Deploy the CORS proxy (Cloudflare Worker)

The hosted editor runs [`relay/worker.js`](relay/worker.js), which also refuses requests from other origins and has logging turned off in [`relay/wrangler.toml`](relay/wrangler.toml). For your own deployment, use this shorter version or copy that folder and change the name and origins.

Create a Worker (dashboard: **Workers & Pages → Create → Hello World**, then **Edit code**), paste this, and deploy:

```js
// Forwards the two OAuth device-flow endpoints to github.com and adds CORS headers.
// Requests carry the public client ID and the sign-in codes, and the last response carries the
// user's access token: never log or store either one.
const ALLOWED_PATHS = new Set(['/login/device/code', '/login/oauth/access_token']);
// The origins that host the editor: the deployed site, plus the local dev server (npm run dev)
// and the local preview of a build (npm run preview) if you use them.
const ALLOWED_ORIGINS = new Set(['https://your-name.github.io', 'http://localhost:5173', 'http://localhost:4173']);

export default {
  async fetch(req) {
    const origin = req.headers.get('Origin');
    const cors = {
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Accept',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
      // Echo the caller's origin only when it is on the list; browsers block the rest.
      ...(ALLOWED_ORIGINS.has(origin) ? { 'Access-Control-Allow-Origin': origin } : {}),
    };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const { pathname } = new URL(req.url);
    if (req.method !== 'POST' || !ALLOWED_PATHS.has(pathname)) {
      return new Response('Not found', { status: 404, headers: cors });
    }
    const res = await fetch('https://github.com' + pathname, {
      method: 'POST',
      body: await req.text(),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    });
    return new Response(await res.text(), {
      status: res.status,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  },
};
```

Copy the Worker URL, for example `https://whisper-auth.your-account.workers.dev`. With [Wrangler](https://developers.cloudflare.com/workers/wrangler/) instead: `npm create cloudflare@latest whisper-auth`, replace `src/index.js` with the code above, then `npx wrangler deploy`.

### 3. Configure the build

Both variables are required for GitHub sign-in; if either is missing, only token sign-in is shown.

| Variable | Value |
| --- | --- |
| `VITE_GITHUB_CLIENT_ID` | The OAuth App's Client ID. Public by design. |
| `VITE_CORS_PROXY_URL` | The Worker URL. Its origin is also added to the page's CSP. |

Locally, put them in `editor/.env.local` (git-ignored). For GitHub Pages, add them under **Settings → Secrets and variables → Actions** as repository secrets with the same names; [`deploy-site.yml`](../.github/workflows/deploy-site.yml) passes them to the build.

## Development

Requires Node.js 22.12 or newer (CI and the Pages build use Node 24).

```bash
cd editor
npm install
npm run dev      # http://localhost:5173, demo at /?demo, 3000-key stress test at /?demo=large (dev server only)
npm run check    # svelte-check, fails on any error or warning
npm test         # data-layer tests: file round trips, drafts, placeholders, plurals, what the grid shows, the GitHub client, the interface languages
npm run build    # static site in editor/dist
```

The editor is a plain Vite single-page app: `index.html` loads `src/main.js`, which mounts `src/App.svelte`. There is no router; the screens are driven by state and query parameters (`?demo`, `?repo=…`), so the build is one `index.html` plus hashed assets, with no fallback page. The Content-Security-Policy is added to the built `index.html` as a `<meta>` tag by a small plugin in `vite.config.js`; the dev server runs without it, because hot reload needs inline styles and a websocket. The Pages workflow builds with `BASE_PATH=/<repository name>/editor`; to preview that locally, run `BASE_PATH=/whisper-i18n/editor npm run build && BASE_PATH=/whisper-i18n/editor npm run preview` and open `http://localhost:4173/whisper-i18n/editor/`. The logo links one level up, to the library's homepage.

Built with Svelte 5 and Vite 8, without SvelteKit. `svelte.config.js` turns on runes mode for every component, so legacy syntax (`export let`, `$:`, `on:` and so on) does not compile. The one runtime dependency is Whisper i18n itself (`whisper-i18n` from `file:..`, the library in this repository, through `whisper-i18n/svelte`); there is no CSS framework and there are no web fonts. About 52 KB of gzipped JavaScript (English included) and 4 KB of CSS load on first visit; the grid and dialogs (about 9 KB of JavaScript and 3 KB of CSS) load once a document is open, each other interface language (about 5 KB) only when it is chosen or detected, and the demo's sample files (1.4 KB) only for the demo.

The interface text is in `src/locales/`, one file per language; `en.json` is the source and is bundled. Every key the code uses is type-checked against it by `npm run check` (`src/whisper.d.ts`), and `npm test` runs the library's own `whisper-i18n check` on the folder, so a missing key, a broken placeholder or a key the code uses but no file defines fails the tests. To add a language, add its file; the picker lists it.

### Layout

| Path | Purpose |
| --- | --- |
| `index.html`, `src/main.js` | Page shell and the entry that mounts the app |
| `src/App.svelte` | Screen flow: sign-in, connect, loading, editor; drafts and sending |
| `src/lib/doc.svelte.js` | The document model: values, edits, keys, languages, drafts |
| `src/lib/json.js` | Locale file parsing, format-preserving writes, placeholder checks |
| `src/lib/view.js` | What the grid shows: the first language, columns, rows, the next gap |
| `src/lib/drafts.svelte.js` | Where drafts are kept: the browser's storage, or this tab |
| `src/lib/lang.js` | Which file names are locales, and language names from `Intl` |
| `src/lib/github.js` | GitHub REST calls: read files, commit, fork, pull request, the account's repositories, branches and file listing |
| `src/lib/detect.js` | Finding the locales folder in a repository's file listing |
| `src/lib/i18n.js`, `src/locales/` | The interface languages: setup with `whisper-i18n/svelte`, and one file per language |
| `src/lib/auth.js`, `session.svelte.js` | Device flow, token sign-in, staying signed in, stored settings per repository |
| `src/lib/components/` | `Grid`, `Toolbar`, `StatusBar`, `ReviewDialog`, `SignIn`, `RepoIntro` (the start page of a shared link), `Combobox` (the pickers of the connect form), dialogs |
| `src/lib/demo.js` | Sample files for the demo, loaded on demand (`demo-large.js`: the dev-only stress test) |
| `test/` | `node --test` suites for `json.js`, `doc.svelte.js`, `view.js`, `drafts.svelte.js`, `github.js`, `detect.js`, `session.svelte.js` and the interface languages; `setup.js` compiles runes modules on the fly with `svelte/compiler` and starts the interface in English |

The visual system is documented in [`DESIGN.md`](../DESIGN.md).

Inspired by inlang's [Fink](https://fink.inlang.com/) editor.
