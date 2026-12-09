import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { startI18n } from './lib/i18n.js';

// The interface language is chosen before the first paint: the reader's choice, then the
// browser's language, then English (bundled, so it never waits for a download).
await startI18n();
mount(App, { target: document.body });
