// Loaded before every test file (`node --import`): compiles runes modules, then starts the
// editor's interface language in English, so messages read as the app shows them.
import { register } from 'node:module';

register('./hooks.js', import.meta.url);

const { addDictionary, init } = await import('whisper-i18n/svelte');
const { default: en } = await import('../src/locales/en.json', { with: { type: 'json' } });
addDictionary('en', en);
await init({ fallback: 'en', detect: false });
