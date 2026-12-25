<script>
    import { t } from 'whisper-i18n/svelte';
    import Code from './Code.svelte';
    import { repo } from './links.js';
    import { frameworks, install, messages, prompt } from './snippets.js';

    let picked = $state(0);
    const framework = $derived(frameworks[picked]);
</script>

<section id="start" class="wrap" aria-labelledby="start-title">
    <div class="split">
        <div class="side">
            <h2 id="start-title">{t('start.title')}</h2>
            <fieldset>
                <legend>{t('start.framework')}</legend>
                {#each frameworks as { name, versions }, i (name)}
                    <label>
                        <input type="radio" name="framework" value={i} bind:group={picked} />
                        <span class="said">{name || t('start.none')}</span>
                        <span class="versions" dir="ltr">{versions}</span>
                    </label>
                {/each}
            </fieldset>
        </div>
        <ol>
            <li>
                <h3>{t('start.install')}</h3>
                <Code code={install} />
            </li>
            <li>
                <h3>{t('start.messages')}</h3>
                {#each messages as { file, code } (file)}<Code {file} {code} />{/each}
            </li>
            <li>
                <h3>{t('start.setup')}</h3>
                {#each framework.setup as { file, code } (file)}<Code {file} {code} />{/each}
                {#if framework.vite !== false}
                    <p><a href="{repo}#quick-start">{t('start.vite')}</a></p>
                {/if}
            </li>
            <li>
                <h3>{t('start.component')}</h3>
                {#each framework.component as { file, code } (file)}<Code {file} {code} />{/each}
            </li>
        </ol>
        <div class="agent">
            <h3>{t('start.agent')}</h3>
            <Code file={t('start.prompt')} code={prompt} />
        </div>
    </div>
</section>

<style>
    .split {
        grid-template-areas: 'side steps' 'agent steps';
        grid-template-rows: auto 1fr;
    }
    .side { grid-area: side; }
    .agent { grid-area: agent; }
    /* Prose: its line breaks are the clipboard's, not the column's. */
    .agent :global(code) {
        white-space: normal;
    }
    fieldset {
        margin: 1.75rem 0 0;
        padding: 0;
        border: 0;
    }
    legend {
        padding: 0 0 0.5rem;
        color: var(--ink-2);
        font-size: 0.9375rem;
    }
    label {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: space-between;
        min-height: 2.75rem;
        border-top: 1px solid var(--rule);
        cursor: pointer;
    }
    input {
        position: absolute;
        opacity: 0;
    }
    .said {
        margin-inline-start: -0.625rem;
        padding: 0.125rem 0.625rem;
        font-size: 1.125rem;
        font-weight: 600;
    }
    label:hover .said {
        background: var(--surface);
    }
    :checked + .said, label:hover :checked + .said {
        background: var(--accent);
        color: var(--on-accent);
    }
    :focus-visible + .said {
        outline: 2px solid var(--focus);
        outline-offset: 2px;
    }
    .versions {
        color: var(--ink-2);
        font: 0.875rem var(--mono);
    }
    ol {
        grid-area: steps;
        display: grid;
        gap: 2rem;
        min-width: 0;
        margin: 0;
        padding: 0;
        list-style: none;
        counter-reset: step;
    }
    li {
        min-width: 0;
        counter-increment: step;
    }
    h3 {
        margin: 0 0 0.625rem;
    }
    li h3::before {
        content: counter(step);
        display: inline-block;
        min-width: 1.5rem;
        color: var(--accent);
    }
    li :global(figure + figure) {
        margin-top: 0.75rem;
    }
    li p {
        margin: 0.625rem 0 0;
        font-size: 0.9375rem;
    }
    @media (max-width: 56rem) {
        .split { grid-template-areas: 'side' 'steps' 'agent'; }
        /* The list becomes a run of chips, so the code stays near the choice. */
        fieldset { display: flex; flex-wrap: wrap; gap: 0.5rem; }
        legend { float: none; }
        label { min-height: 0; border: 0; }
        .versions { display: none; }
        .said { margin: 0; padding: 0.375rem 0.75rem; border: 1px solid var(--control); font-size: 1rem; }
        :checked + .said { border-color: var(--accent); }
    }
</style>
