<!-- A Svelte app that embeds editors and hands them its language: it owns the picker, the stored
     choice and <html lang>; an editor follows unless the host pins it to a language of its own. -->
<script>
    import { t, getLocale, setLocale, getLocales } from 'svelte-whisper/svelte';
    import { createEditor } from './editor.ts';

    let { editors } = $props();

    function embed(node, pinned) {
        const editor = createEditor(node, { locale: pinned || getLocale(), layers: 2 });
        editors.push(editor);
        $effect(() => { editor.setLocale(pinned || getLocale()); });
        return { destroy: editor.destroy };
    }
</script>

<h1>{t('title')}</h1>
<select value={getLocale()} onchange={event => setLocale(event.currentTarget.value)}>
    {#each getLocales() as id (id)}<option value={id}>{id}</option>{/each}
</select>
<section id="follows" use:embed></section>
<section id="pinned" use:embed={'ar'}></section>
