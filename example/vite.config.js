import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { usedBy } from './used-by.js';

export default defineConfig({
    // Deploying under a sub-path? `BASE_PATH=/whisper-i18n/ npm run build`
    base: process.env.BASE_PATH || '/',
    // One page and no router: any other address, such as /editor/, is a 404 here as it is on a static host.
    appType: 'mpa',
    plugins: [svelte()],
    define: { USED_BY: JSON.stringify(usedBy()) },
    build: {
        rolldownOptions: {
            output: {
                // Each locale is already its own chunk; this only names it `assets/locales/<id>-<hash>.js`.
                chunkFileNames: chunk =>
                    chunk.facadeModuleId?.includes('/locales/') ? 'assets/locales/[name]-[hash].js' : 'assets/[name]-[hash].js',
            },
        },
    },
});
