import type { Translate, Whisper, WhisperKeys } from '../index.js';

/** What the controller needs of its element: a `LitElement`, or anything that hosts reactive controllers. */
export interface WhisperHost {
    addController(controller: object): void;
    requestUpdate(): void;
}

/**
 * Make an element follow an instance: it renders again when the locale or a dictionary changes, for as
 * long as it is connected.
 *
 * ```ts
 * class Greeting extends LitElement {
 *     i18n = new WhisperController(this, whisper);
 *     render() { return html`<h1 lang=${this.i18n.locale}>${this.i18n.t('title')}</h1>`; }
 * }
 * ```
 *
 * `t` is the instance's own function, so calling `whisper.t` in `render()` is the same thing. `locale` is
 * the active locale, for `formatNumber(n, options, this.i18n.locale)` and the like. Nothing of Lit is
 * imported: any Lit 2 or 3 element will do.
 */
export class WhisperController<Dictionary = unknown> {
    constructor(host: WhisperHost, whisper: Whisper<Dictionary>);
    readonly t: Translate<WhisperKeys<Dictionary>>;
    readonly locale: string;
    /** Called by the element. Properties of the controller, not methods: a subclass replaces them only with a field of its own. */
    readonly hostConnected: () => void;
    readonly hostDisconnected: () => void;
}
