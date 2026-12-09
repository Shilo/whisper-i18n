# Whisper i18n in an app with a service worker

A PWA plugin's default precache list includes every locale chunk. **Leave it that way unless the app has a reason not to.** The page still requests only the language in use; the worker fetches the others in the background when the app is installed, and every language then works offline. Nothing needs configuring.

Keep the locale chunks out of the precache only when the app ships many languages and the size of the install matters. Know what that costs offline first:

- A file is cached only when it is requested while the worker controls the page. On a first visit the language loads before that, so it is not cached until the next online visit: a user who goes offline after one visit gets no language file, and sees keys instead of text.
- A language the user has not opened, and a lazily loaded fallback, are not available offline.

So bundle the fallback language (the `addDictionary` variant in SKILL.md, section 3): the app then always has text, in the fallback language when the user's own is not cached yet.

To do it, give the locale chunks a folder of their own, keep that folder out of the precache, and cache each file the first time it is used. In `vite.config.js`, name the chunks (Vite 8; on Vite 7 the option is `rollupOptions`):

```js
build: {
    rolldownOptions: {
        output: {
            chunkFileNames: chunk =>
                chunk.facadeModuleId?.includes('/locales/') ? 'assets/locales/[name]-[hash].js' : 'assets/[name]-[hash].js',
        },
    },
},
```

Then, with `vite-plugin-pwa`:

```js
VitePWA({
    workbox: {
        globIgnores: ['**/assets/locales/**'],
        runtimeCaching: [{ urlPattern: /\/assets\/locales\//, handler: 'CacheFirst' }],
    },
})
```

Build, then confirm that `dist/assets/locales/` holds one file per lazy language and that the generated service worker's precache list contains none of them. Then test it the way a new user meets it: a fresh browser profile, one visit, offline, reload.
