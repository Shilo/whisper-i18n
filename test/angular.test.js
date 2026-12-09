// svelte-whisper/angular in real components, compiled in the browser's way (JIT) and rendered into
// happy-dom, and in computeds and effects.
import { window } from './dom.js';
import { counted } from './counted.js';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createWhisper } from '../index.js';

// What Angular needs of a browser beyond what the other suites do.
for (const name of ['Document', 'KeyboardEvent', 'MouseEvent', 'ShadowRoot', 'HTMLElement', 'navigator', 'location', 'history']) {
    if (!(name in globalThis) || globalThis[name] === undefined) {
        Object.defineProperty(globalThis, name, { configurable: true, writable: true, value: window[name] });
    }
}
await import('@angular/compiler');
const {
    Component, ChangeDetectionStrategy, ApplicationRef, NgZone, signal, ɵNoopNgZone: NoopNgZone,
    computed, effect, createComponent, createEnvironmentInjector, runInInjectionContext,
} = await import('@angular/core');
const { createApplication } = await import('@angular/platform-browser');
const { useWhisper } = await import('../angular/index.js');

// No zone.js: nothing but a signal can tell Angular that a view changed, which is what is under test.
const application = await createApplication({ providers: [{ provide: NgZone, useClass: NoopNgZone }] });
const views = application.injector.get(ApplicationRef);
after(() => application.destroy());

/** Lets effects run: at the next check in current Angular, in a microtask of their own before 19. */
async function settle() {
    views.tick();
    await new Promise(resolve => setTimeout(resolve));
    views.tick();
}

async function app() {
    const whisper = createWhisper();
    whisper.addDictionary('en', { hello: 'Hello', items: { one: '{count} item', other: '{count} items' } });
    whisper.addDictionary('fr', { hello: 'Bonjour' });
    await whisper.init({ warn: false });
    return whisper;
}

/** A standalone OnPush component, written as the compiler writes a decorated class. */
function component(template, setup) {
    class Page {
        constructor() { Object.assign(this, setup()); }
    }
    return Component({ selector: 'whisper-page', template, changeDetection: ChangeDetectionStrategy.OnPush, standalone: true })(Page) ?? Page;
}

function mount(type) {
    const hostElement = document.body.appendChild(document.createElement('main'));
    const ref = createComponent(type, { environmentInjector: application.injector, hostElement });
    views.attachView(ref.hostView);
    views.tick();
    return { target: hostElement, ref };
}

test('a template follows the locale and the dictionaries, and its component lets go when destroyed', async () => {
    const whisper = await app();
    const subscriptions = counted(whisper);
    let loudRuns = 0;
    const Page = component(
        `<p [lang]="i18n.locale()">{{ i18n.t('hello') }} · {{ i18n.t('items', { count: 2 }) }} · {{ loud() }}</p>`,
        () => {
            const i18n = useWhisper(whisper);
            return { i18n, loud: computed(() => (loudRuns++, i18n.t('hello').toUpperCase())) };
        },
    );
    const { target, ref } = mount(Page);
    const shown = () => `${target.querySelector('p').lang}: ${target.textContent}`;
    assert.equal(shown(), 'en: Hello · 2 items · HELLO');
    assert.equal(subscriptions.live, 1);

    await whisper.setLocale('fr');
    // An OnPush view is checked again only when something marked it: here, the signal behind t().
    views.tick();
    assert.equal(shown(), 'fr: Bonjour · 2 items · BONJOUR', 'text the locale lacks comes from the fallback');
    whisper.addDictionary('fr', { items: { other: '{count} articles' } });
    views.tick();
    assert.equal(shown(), 'fr: Bonjour · 2 articles · BONJOUR');
    assert.equal(loudRuns, 3, 'a computed runs once per change');

    ref.destroy();
    assert.equal(subscriptions.live, 0);
});

test('effects follow, and an injector that is destroyed lets go', async () => {
    const whisper = await app();
    const subscriptions = counted(whisper);
    const seen = [];
    const injector = createEnvironmentInjector([], application.injector);
    runInInjectionContext(injector, () => {
        const { t, locale } = useWhisper(whisper);
        effect(() => { seen.push(`${locale()} ${t('hello')}`); });
    });
    await settle();
    await whisper.setLocale('fr');
    await settle();
    assert.deepEqual(seen, ['en Hello', 'fr Bonjour']);
    assert.equal(subscriptions.live, 1);
    injector.destroy();
    assert.equal(subscriptions.live, 0);
    await whisper.setLocale('en');
    await settle();
    assert.deepEqual(seen, ['en Hello', 'fr Bonjour']);
});

test('an effect of the app may change the locale, and everything still follows', async () => {
    // Before Angular 19 a signal written inside an effect throws, which would leave every view stale.
    const whisper = await app();
    const errors = [];
    const { error } = console;
    console.error = (...args) => { errors.push(args.join(' ')); };
    const injector = createEnvironmentInjector([], application.injector);
    try {
        const wanted = signal('en');
        const title = runInInjectionContext(injector, () => {
            const { t, locale } = useWhisper(whisper);
            effect(() => { whisper.setLocale(wanted()); });
            return computed(() => `${locale()} ${t('hello')}`);
        });
        await settle();
        assert.equal(title(), 'en Hello');
        wanted.set('fr');
        await settle();
        assert.equal(whisper.getLocale(), 'fr');
        assert.equal(title(), 'fr Bonjour');
        assert.deepEqual(errors, []);
    } finally {
        console.error = error;
        injector.destroy();
    }
});

test('an error that is not a missing injection context is not swallowed', () => {
    const whisper = createWhisper();
    const subscriptions = counted(whisper);
    const injector = createEnvironmentInjector([], application.injector);
    injector.destroy();
    // An owner that is already gone cannot end the subscription: better to hear of it than to leak.
    assert.throws(() => runInInjectionContext(injector, () => useWhisper(whisper)));
    assert.equal(subscriptions.live, 0, 'and nothing is left subscribed');
});

test('without zone.js, a view updates by itself: nobody asks Angular to check', async t => {
    const core = await import('@angular/core');
    const zoneless = core.provideZonelessChangeDetection ?? core.provideExperimentalZonelessChangeDetection;
    if (!zoneless) return t.skip('this Angular cannot run without zone.js');
    const standalone = await createApplication({ providers: [zoneless()] });
    try {
        const whisper = await app();
        const Page = component(`<p [lang]="i18n.locale()">{{ i18n.t('hello') }}</p>`, () => ({ i18n: useWhisper(whisper) }));
        const hostElement = document.body.appendChild(document.createElement('main'));
        const ref = createComponent(Page, { environmentInjector: standalone.injector, hostElement });
        standalone.injector.get(ApplicationRef).attachView(ref.hostView);
        const rendered = () => new Promise(resolve => setTimeout(resolve, 20));
        await rendered();
        assert.equal(hostElement.innerHTML.replace(/<!--.*?-->/g, ''), '<p lang="en">Hello</p>');
        await whisper.setLocale('fr');
        await rendered();
        assert.equal(hostElement.innerHTML.replace(/<!--.*?-->/g, ''), '<p lang="fr">Bonjour</p>');
        ref.destroy();
    } finally {
        standalone.destroy();
    }
});

test('used once in a module, outside any injection context, it serves the whole app', async () => {
    const whisper = await app();
    const { t, locale } = useWhisper(whisper);
    const title = computed(() => `${locale()} ${t('hello')}`);
    assert.equal(title(), 'en Hello');
    await whisper.setLocale('fr');
    assert.equal(title(), 'fr Bonjour');
});

test('two instances on one page are followed separately', async () => {
    const host = await app();
    const editor = await app();
    const one = useWhisper(host);
    const two = useWhisper(editor);
    let runs = 0;
    const first = computed(() => (runs++, one.t('hello')));
    const text = computed(() => `${first()} ${two.t('hello')}`);
    assert.equal(text(), 'Hello Hello');
    await editor.setLocale('fr');
    assert.equal(text(), 'Hello Bonjour');
    assert.equal(runs, 1, 'the other instance is no business of this one');
});

test('the injector is used for nothing but the end of the subscription', () => {
    const whisper = createWhisper();
    whisper.addDictionary('en', { hello: 'Hello' });
    const injector = createEnvironmentInjector([], application.injector);
    const { t } = runInInjectionContext(injector, () => useWhisper(whisper));
    injector.destroy();
    assert.equal(t('hello'), 'Hello', 't still translates after its owner is gone');
});
