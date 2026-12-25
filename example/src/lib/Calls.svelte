<script module>
    import { addDictionary } from 'whisper-i18n/svelte';

    // A message only English has, to show what the other languages do with it. It is added here and not
    // written in en.json, so no translator is ever asked for it. A typed key it is not, hence the cast.
    const englishOnly = /** @type {any} */ ('english_only');
    addDictionary('en', { [englishOnly]: 'This sentence exists only in English.' });
</script>

<script>
    import { formatDate, formatNumber, getLocale, t } from 'whisper-i18n/svelte';
    import LegacyCount from './LegacyCount.svelte';

    const today = new Date();

    let name = $state('Ada');
    let count = $state(3);

    // The entry of `cart.items` a count lands on: an exact "0", else the plural category of the language.
    const form = $derived(count === 0 ? '0' : new Intl.PluralRules(getLocale()).select(count));
</script>

<section class="wrap" aria-labelledby="calls">
    <div class="split">
        <div>
            <h2 id="calls">{t('calls.title')}</h2>
            <p class="lede">{t('calls.lede')}</p>
        </div>
        <dl>
            <div>
                <dt><code dir="ltr">t('greeting', {'{'} name: '<input class="word" aria-label={t('calls.name')}
                    bind:value={name} maxlength="16" autocomplete="off" spellcheck="false" />' {'}'})</code></dt>
                <dd><span class="text">{t('greeting', { name })}</span></dd>
            </div>
            <div>
                <dt><code dir="ltr">t('cart.items', {'{'} count: <span class="stepper"><button
                    aria-label={t('calls.less')} disabled={count === 0} onclick={() => count--}>−</button><output
                    aria-label={t('calls.count')}>{count}</output><button
                    aria-label={t('calls.more')} onclick={() => count++}>+</button></span> {'}'})</code></dt>
                <dd>
                    <span class="text">{t('cart.items', { count })}</span>
                    <small class="text">{t('calls.form', { form })}</small>
                </dd>
            </div>
            <div>
                <dt><code dir="ltr">formatNumber(1499.5, {'{'} style: 'currency', currency: 'EUR' {'}'})</code></dt>
                <dd><span class="text">{formatNumber(1499.5, { style: 'currency', currency: 'EUR' })}</span></dd>
            </div>
            <div>
                <dt><code dir="ltr">formatDate(today, {'{'} dateStyle: 'long' {'}'})</code></dt>
                <dd><span class="text">{formatDate(today, { dateStyle: 'long' })}</span></dd>
            </div>
            <div>
                <dt><code dir="ltr">t({`'${englishOnly}'`})</code></dt>
                <dd>
                    <span lang="en" dir="ltr">{t(englishOnly)}</span>
                    <small class="text">{t('calls.fallback')}</small>
                </dd>
            </div>
            <div>
                <dt><code dir="ltr">{'{'}$t('cart.items', {'{'} count: {count} {'}'}){'}'}</code></dt>
                <dd>
                    <span class="text"><LegacyCount {count} /></span>
                    <small class="text">{t('calls.legacy')}</small>
                </dd>
            </div>
        </dl>
    </div>
</section>

<style>
    dl {
        margin: 0;
        border-bottom: 1px solid var(--rule);
    }
    dl > div {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        align-items: baseline;
        gap: 0.375rem 2rem;
        padding-block: 1.125rem;
        border-top: 1px solid var(--rule);
    }
    dt code {
        display: block;
        width: fit-content;
        color: var(--ink-2);
        line-height: 1.9;
    }
    dd {
        display: grid;
        justify-items: start;
        gap: 0.25rem;
        margin: 0;
        font-size: 1.375rem;
        font-weight: 600;
        line-height: 1.3;
        letter-spacing: -0.01em;
        overflow-wrap: anywhere;
    }
    small {
        color: var(--ink-2);
        font-size: 0.9375rem;
        font-weight: 400;
        line-height: 1.45;
        letter-spacing: 0;
    }
    /* The values you can change are set inside the call itself. */
    input, .stepper {
        border: 1px solid var(--control);
        border-radius: var(--radius);
        background: var(--ground);
        color: var(--ink);
        font: inherit;
    }
    input {
        box-sizing: border-box;
        width: 7ch;
        height: 1.75rem;
        padding: 0 0.375rem;
        field-sizing: content;
        min-width: 4ch;
        max-width: 14ch;
    }
    .stepper {
        display: inline-flex;
        align-items: center;
        height: 1.75rem;
        vertical-align: middle;
    }
    .stepper button {
        width: 1.75rem;
        height: 100%;
        padding: 0;
        border: 0;
        border-radius: var(--radius);
        background: transparent;
        color: var(--accent);
        font: inherit;
        font-weight: 700;
        cursor: pointer;
    }
    .stepper button:hover:enabled {
        background: var(--surface);
    }
    .stepper button:disabled {
        color: var(--control);
        cursor: default;
    }
    output {
        min-width: 2ch;
        text-align: center;
    }
    @media (max-width: 44rem) {
        dl > div { grid-template-columns: minmax(0, 1fr); }
        dt code { font-size: 0.8125rem; }
    }
</style>
