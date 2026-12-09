// Typed keys: `npm run check` checks every key the editor translates against the English file.
import type en from './locales/en.json';

declare module 'whisper-i18n' {
	interface Register {
		dictionary: typeof en;
	}
}
