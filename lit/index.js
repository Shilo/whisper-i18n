// svelte-whisper/lit — makes an element follow an instance of the core.
// A reactive controller is a plain object the element calls back, so nothing of Lit is imported.

/**
 * class Greeting extends LitElement {
 *     i18n = new WhisperController(this, whisper);
 *     render() { return html`<h1 lang=${this.i18n.locale}>${this.i18n.t('title')}</h1>`; }
 * }
 *
 * Renders the element again when the locale or a dictionary changes, for as long as it is connected.
 */
export class WhisperController {
    constructor(host, whisper) {
        let stop;
        /** Detached functions of the instance work: `const { t } = this.i18n`. */
        this.t = whisper.t;
        Object.defineProperty(this, 'locale', { get: whisper.getLocale });
        this.hostConnected = () => {
            stop ||= whisper.subscribe(() => host.requestUpdate());
            // What changed while the element was out of the document.
            host.requestUpdate();
        };
        this.hostDisconnected = () => { stop = stop?.(); };
        host.addController(this);
    }
}
