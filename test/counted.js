/** Count the live subscriptions of an instance, to prove an adapter lets go of it. */
export function counted(whisper) {
    const { subscribe } = whisper;
    const counter = { live: 0 };
    whisper.subscribe = run => {
        counter.live++;
        const stop = subscribe(run);
        return () => { counter.live--; stop(); };
    };
    return counter;
}
