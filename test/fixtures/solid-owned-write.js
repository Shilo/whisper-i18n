// Run by test/solid.test.js with Solid's development build, which refuses a write to a signal from inside
// a component or a computation unless the signal allows it. An app changes the locale and adds dictionaries
// from exactly there.
import { createRoot, createMemo } from 'solid-js';
import { createWhisper } from '../../index.js';
import { useWhisper } from '../../solid/index.js';

const whisper = createWhisper();
whisper.addDictionary('en', { hello: 'Hello' });
whisper.addDictionary('fr', { hello: 'Bonjour' });
await whisper.init({ warn: false });

const seen = [];
createRoot(() => {
    const { t, locale } = useWhisper(whisper);
    const show = () => seen.push(`${locale()} ${t('hello')}`);
    show();
    whisper.setLocale('fr'); // in the body of a component
    show();
    createMemo(() => whisper.addDictionary('fr', { hello: 'Salut' }))(); // in a computation
    show();
});
console.log(seen.join(' → '));
