// The quick start, as the README has it. A change there is made here too. Each step holds every file it needs, whole,
// so that the four of them copied into an empty Vite app (or one of the Angular CLI) show a page that switches language.

/** @typedef {{ file: string, code: string }} File */

export const install = 'npm install whisper-i18n';

export const prompt = `Add Whisper i18n to this app. Run \`npm install whisper-i18n\`, then read
node_modules/whisper-i18n/skills/whisper-setup/SKILL.md and follow it to the end.
Languages: English (source), Spanish, Simplified Chinese, Brazilian Portuguese, Japanese,
German, French, Korean, Turkish, Indonesian.`;

/** @type {File[]} */
export const messages = [
    {
        file: 'src/locales/en.json',
        code: `{
    "greeting": "Hello {name}!",
    "nav": { "home": "Home", "settings": "Settings" },
    "cart": {
        "items": { "0": "Your cart is empty", "one": "{count} item", "other": "{count} items" }
    }
}`,
    },
    {
        file: 'src/locales/fr.json',
        code: `{
    "greeting": "Bonjour {name}\u202f!",
    "nav": { "home": "Accueil", "settings": "Paramètres" },
    "cart": {
        "items": { "0": "Panier vide", "one": "{count} article", "other": "{count} articles" }
    }
}`,
    },
];

/** @type {File[]} */
const setup = [{
    file: 'src/i18n.js',
    code: `import { createWhisper } from 'whisper-i18n';
import { browser } from 'whisper-i18n/browser';

export const whisper = createWhisper();
export const { t } = whisper;

whisper.registerLoader(import.meta.glob('./locales/*.json'));

// Optional: the stored choice, then the browser's language, then the fallback; and <html lang> and dir.
export const language = browser(whisper, { persistKey: 'my-app-locale' });
await language.init({ fallback: 'en' });`,
}];

/** @param {string} entry @returns {File} */
const hook = entry => ({
    file: 'src/Cart.jsx',
    code: `import { useWhisper } from 'whisper-i18n/${entry}';
import { whisper, language } from './i18n.js';

export function Cart({ count }) {
    const { t, locale } = useWhisper(whisper);
    return (
        <p lang={locale}>
            {t('cart.items', { count })}
            <button onClick={() => language.setLocale('fr')}>Français</button>
        </p>
    );
}`,
});

/** Shows the component above, in the file that an empty Vite app has for it. @param {string} file @param {string} app @returns {File} */
const app = (file, app) => ({
    file,
    code: `import { Cart } from './Cart.jsx';

export ${app}() {
    return <Cart count={3} />;
}`,
});

/**
 * In the README's order, which is by npm downloads. `versions` are the supported ones.
 * @type {{ name: string, versions: string, vite?: false, setup: File[], component: File[] }[]}
 */
export const frameworks = [
    {
        name: 'React', versions: '18.3, 19', setup,
        component: [hook('react'), app('src/App.jsx', 'default function App')],
    },
    {
        name: 'Preact', versions: '10.4+', setup,
        component: [hook('preact'), app('src/app.jsx', 'function App')],
    },
    {
        name: 'Vue', versions: '3.2+', setup, component: [{
            file: 'src/Cart.vue',
            code: `<script setup>
import { useWhisper } from 'whisper-i18n/vue';
import { whisper, language } from './i18n.js';

const { t, locale } = useWhisper(whisper);   // locale is a ref
</script>

<template>
    <p :lang="locale">{{ t('cart.items', { count: 3 }) }}</p>
    <button @click="language.setLocale('fr')">Français</button>
</template>`,
        }, {
            file: 'src/App.vue',
            code: `<script setup>
import Cart from './Cart.vue';
</script>

<template>
    <Cart />
</template>`,
        }],
    },
    {
        name: 'Solid', versions: '1.9, 2', setup, component: [{
            file: 'src/Cart.jsx',
            code: `import { useWhisper } from 'whisper-i18n/solid';
import { whisper, language } from './i18n.js';

export function Cart(props) {
    const { t, locale } = useWhisper(whisper);   // locale is an accessor
    return (
        <p lang={locale()}>
            {t('cart.items', { count: props.count })}
            <button onClick={() => language.setLocale('fr')}>Français</button>
        </p>
    );
}`,
        }, app('src/App.jsx', 'default function App')],
    },
    {
        name: 'Svelte', versions: '5',
        setup: [{
            file: 'src/main.js',
            code: `import { mount } from 'svelte';
import { init, registerLoader } from 'whisper-i18n/svelte';
import App from './App.svelte';

registerLoader(import.meta.glob('./locales/*.json'));
await init({ fallback: 'en', persistKey: 'my-app-locale' });

mount(App, { target: document.getElementById('app') });`,
        }],
        component: [{
            file: 'src/App.svelte',
            code: `<script>
    import { t, setLocale } from 'whisper-i18n/svelte';
</script>

<h1>{t('greeting', { name: 'Ada' })}</h1>
<p>{t('cart.items', { count: 3 })}</p>

<button onclick={() => setLocale('fr')}>Français</button>`,
        }],
    },
    {
        name: 'Lit', versions: '2, 3', setup, component: [{
            file: 'src/shop-cart.js',
            code: `import { LitElement, html } from 'lit';
import { WhisperController } from 'whisper-i18n/lit';
import { whisper, language } from './i18n.js';

class ShopCart extends LitElement {
    i18n = new WhisperController(this, whisper);

    render() {
        return html\`
            <p lang=\${this.i18n.locale}>\${this.i18n.t('cart.items', { count: 3 })}</p>
            <button @click=\${() => language.setLocale('fr')}>Français</button>
        \`;
    }
}
customElements.define('shop-cart', ShopCart);`,
        }, {
            file: 'index.html',
            code: `<body>
    <shop-cart></shop-cart>
    <script type="module" src="/src/shop-cart.js"></script>
</body>`,
        }],
    },
    {
        name: 'Angular', versions: '17+', vite: false,
        // The Angular CLI has no import.meta.glob and zone.js no top-level await.
        setup: [{
            file: 'src/i18n.ts',
            code: `import { createWhisper } from 'whisper-i18n';
import { browser } from 'whisper-i18n/browser';

export const whisper = createWhisper();

// Angular 17 needs "resolveJsonModule": true in tsconfig.json for these.
whisper.registerLoader('en', () => import('./locales/en.json'));
whisper.registerLoader('fr', () => import('./locales/fr.json'));

export const language = browser(whisper, { persistKey: 'my-app-locale' });`,
        }, {
            file: 'src/main.ts',
            code: `import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { language } from './i18n';

language.init({ fallback: 'en' }).then(() => bootstrapApplication(App));`,
        }],
        component: [{
            file: 'src/shop-cart.ts',
            code: `import { Component } from '@angular/core';
import { useWhisper } from 'whisper-i18n/angular';
import { whisper, language } from './i18n';

@Component({
    selector: 'shop-cart',
    standalone: true,   // the default since Angular 19
    template: \`
        <p [lang]="i18n.locale()">{{ i18n.t('cart.items', { count: 3 }) }}</p>
        <button (click)="language.setLocale('fr')">Français</button>
    \`,
})
export class ShopCart {
    readonly language = language;
    readonly i18n = useWhisper(whisper);   // locale is a signal
}`,
        }, {
            file: 'src/app/app.ts',
            code: `import { Component } from '@angular/core';
import { ShopCart } from '../shop-cart';

@Component({
    selector: 'app-root',
    standalone: true,
    imports: [ShopCart],
    template: '<shop-cart />',
})
export class App {}`,
        }],
    },
    {
        name: '', versions: '', setup, component: [{
            file: 'index.html',
            code: `<body>
    <h1 id="title"></h1>
    <select id="picker" aria-label="Language">
        <option value="auto">Automatic</option>
        <option value="en">English</option>
        <option value="fr">Français</option>
    </select>
    <script type="module" src="/src/main.js"></script>
</body>`,
        }, {
            file: 'src/main.js',
            code: `import { whisper, t, language } from './i18n.js';

const title = document.getElementById('title');
const picker = document.getElementById('picker');

function render() {
    title.textContent = t('greeting', { name: 'Ada' });
    picker.value = language.getChoice() ?? 'auto';
}

render();
whisper.subscribe(render);   // after every change of the locale or of a dictionary in use

picker.onchange = () => picker.value === 'auto' ? language.resetLocale() : language.setLocale(picker.value);`,
        }],
    },
];
