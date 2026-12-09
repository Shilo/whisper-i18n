// Compile-time checks for the core (index.d.ts) and the adapters without a compiler of their own, with the dictionary
// that typed-keys.ts registers: one registration types the keys of every entry.
import {
    createWhisper, formatNumber, formatPercent, formatDate, localeName, matchLocale, localeDir, intl,
    type Whisper, type WhisperKey, type WhisperOptions, type Translate,
} from 'svelte-whisper';
import { useWhisper as useReact } from 'svelte-whisper/react';
import { useWhisper as useVue } from 'svelte-whisper/vue';
import { useWhisper as useSolid } from 'svelte-whisper/solid';
import { useWhisper as usePreact } from 'svelte-whisper/preact';
import { useWhisper as useAngular } from 'svelte-whisper/angular';
import { WhisperController } from 'svelte-whisper/lit';
import { browser } from 'svelte-whisper/browser';
import { LitElement } from 'lit';
import type { Signal } from '@angular/core';
import { t as svelteT } from 'svelte-whisper/svelte';

// --- Core ---

const whisper: Whisper = createWhisper();
// @ts-expect-error an instance is configured by init, not when it is created
createWhisper({ fallback: 'en' });

whisper.init() satisfies Promise<void>;
whisper.init({
    fallback: 'en', initial: 'fr', warn: false,
    onMissing: ({ locale, key }) => { locale satisfies string; key satisfies string; },
});
const stored: string | null = null;
whisper.init({ initial: [stored, matchLocale(['fr'], whisper.getLocales()), false, undefined, 'en'] });
// @ts-expect-error storage is the app's business
whisper.init({ persistKey: 'key' });
// @ts-expect-error and so is detection
whisper.init({ detect: false });
({ fallback: 'en' }) satisfies WhisperOptions;

whisper.t('greeting', { name: 'Ada' }) satisfies string;
whisper.t('items', { count: 3 });
whisper.t('rules.0');
// @ts-expect-error a mistyped key is rejected
whisper.t('nav.hmoe');
// @ts-expect-error a group of messages is not itself a message
whisper.t('nav');
const translate: Translate = whisper.t;
translate('nav.home');
// One type of key everywhere.
const key: WhisperKey = 'nav.home';
svelteT(key);

whisper.addDictionary('fr', { greeting: 'Bonjour' });
whisper.registerLoader('fr', () => import('./en.json'));
whisper.registerLoader({ './locales/fr.json': () => import('./en.json') });
whisper.registerLoader(async locale => ({ greeting: locale satisfies string }));
// @ts-expect-error a loader must return a promise
whisper.registerLoader('fr', () => ({}));
whisper.loadLocale('fr') satisfies Promise<boolean>;
whisper.setLocale('fr') satisfies Promise<boolean | undefined>;
// @ts-expect-error a switch that a newer one overtook resolves undefined
whisper.setLocale('fr') satisfies Promise<boolean>;

declare const fromData: string;
whisper.has(fromData) satisfies boolean;
if (whisper.has(fromData)) whisper.t(fromData as WhisperKey);

intl('ListFormat', { type: 'conjunction' }, 'en').format(['a', 'b']) satisfies string;
intl('PluralRules', { type: 'ordinal' }).select(2) satisfies Intl.LDMLPluralRule;
intl('RelativeTimeFormat', { numeric: 'auto' }, 'fr').format(-1, 'day') satisfies string;
// @ts-expect-error an option of another class
intl('ListFormat', { numeric: 'auto' });
// @ts-expect-error not an Intl class
intl('Locale');

const language = browser(whisper, { persistKey: 'app-locale', locales: ['en', 'fr'], root: null });
language.init({ fallback: 'en', initial: 'fr', detect: false }) satisfies Promise<void>;
language.setLocale('fr') satisfies Promise<boolean | undefined>;
language.resetLocale() satisfies Promise<void>;
language.getChoice() satisfies string | undefined;
language.detectLocale() satisfies string;
browser(whisper, { root: document.documentElement });
// @ts-expect-error the candidates are the helper's to order: one starting locale
language.init({ initial: ['fr', 'en'] });
// @ts-expect-error one locale at a time
whisper.setLocale(['fr', 'en']);
whisper.getLocale() satisfies string;
whisper.getLocales() satisfies string[];
const stop: () => void = whisper.subscribe(() => { });
stop();
// @ts-expect-error a subscriber is told that something changed, not what
whisper.subscribe((locale: string) => { });
whisper.missing.en?.has('greeting') satisfies boolean | undefined;
delete whisper.missing.en;
// @ts-expect-error the report is the instance's own
whisper.missing = {};

formatNumber(1) satisfies string;
formatNumber(10n, { style: 'currency', currency: 'EUR' }, whisper.getLocale()) satisfies string;
formatPercent(0.5, 1, 'fr') satisfies string;
formatDate(new Date(), { dateStyle: 'long' }, 'fr') satisfies string;
formatDate(0) satisfies string;
// @ts-expect-error not a number
formatNumber('1');
// @ts-expect-error the core's formatters are plain functions, not stores
formatNumber.subscribe(() => { });
localeName('ja', 'en', true) satisfies string;
matchLocale(['fr-CA', 'en'], ['en', 'fr']) satisfies string;
matchLocale(new Set(['fr']), whisper.getLocales()) satisfies string;
// @ts-expect-error one tag is a list of one: a string would be read letter by letter
matchLocale('fr', ['fr']);
localeDir('ar') satisfies 'ltr' | 'rtl';

// --- React ---

const react = useReact(whisper);
react.t('greeting', { name: 'Ada' }) satisfies string;
// @ts-expect-error typed keys apply through the hook
react.t('nav.hmoe');
react.locale satisfies string;
// @ts-expect-error the instance is passed in
useReact();

// --- Vue ---

const vue = useVue(whisper);
vue.t('nav.settings.title') satisfies string;
// @ts-expect-error typed keys apply through the composable
vue.t('nav.hmoe');
vue.locale.value satisfies string;
// @ts-expect-error the locale is changed with setLocale
vue.locale.value = 'fr';

// --- Solid ---

const solid = useSolid(whisper);
solid.t('items', { count: 1 }) satisfies string;
// @ts-expect-error typed keys apply through the primitive
solid.t('nav.hmoe');
solid.locale() satisfies string;

// --- Preact ---

const preact = usePreact(whisper);
preact.t('greeting', { name: 'Ada' }) satisfies string;
// @ts-expect-error typed keys apply through the hook
preact.t('nav.hmoe');
preact.locale satisfies string;

// --- Angular ---

const angular = useAngular(whisper);
angular.t('items', { count: 1 }) satisfies string;
// @ts-expect-error typed keys apply through the function
angular.t('nav.hmoe');
angular.locale satisfies Signal<string>;
angular.locale() satisfies string;
// @ts-expect-error the locale is changed with setLocale
angular.locale.set('fr');

// --- Lit ---

class Greeting extends LitElement {
    i18n = new WhisperController(this, whisper);
    title = this.i18n.t('nav.settings.title');
    // @ts-expect-error typed keys apply through the controller
    wrong = this.i18n.t('nav.hmoe');
    lang = this.i18n.locale;
}
Greeting satisfies typeof LitElement;
// A host of reactive controllers is all it needs.
new WhisperController({ addController() {}, requestUpdate() {} }, whisper).locale satisfies string;
// @ts-expect-error the locale is changed with setLocale
new WhisperController(new Greeting(), whisper).locale = 'fr';
// @ts-expect-error the element comes first
new WhisperController(whisper);

// --- An instance with a dictionary of its own ---
// An app embedded in this one has other keys. It names its dictionary instead of registering it,
// so the two do not see each other's keys.

const embedded = createWhisper<{ canvas: { clear: string }; layers: { one: string; other: string } }>();
embedded.t('canvas.clear') satisfies string;
embedded.t('layers', { count: 2 });
// @ts-expect-error a key of the registered dictionary is not a key of this one
embedded.t('nav.home');
// @ts-expect-error and its keys are not keys of the registered one
whisper.t('canvas.clear');
// @ts-expect-error so the two instances are not interchangeable
const mixed: Whisper = embedded;
useReact(embedded).t('canvas.clear');
useVue(embedded).t('canvas.clear');
useSolid(embedded).t('canvas.clear');
// @ts-expect-error the adapter keeps the instance's keys
useReact(embedded).t('nav.home');
// @ts-expect-error
useVue(embedded).t('nav.home');
// @ts-expect-error
useSolid(embedded).t('nav.home');
// Any string again, for an instance whose keys are built at runtime.
createWhisper<unknown>().t('built.' + stored);
