// A DOM for the tests that mount components. Import it before the framework: Svelte 5.0 reads
// requestAnimationFrame as it loads, and React looks for a document.
import { Window } from 'happy-dom';

export const window = new Window();
for (const name of [
    'window', 'document', 'Node', 'Element', 'HTMLElement', 'Text', 'Comment', 'Event', 'CustomEvent',
    'DocumentFragment', 'HTMLTemplateElement', 'MutationObserver', 'getComputedStyle',
    'requestAnimationFrame', 'cancelAnimationFrame', 'SVGElement', 'HTMLIFrameElement',
]) {
    const value = name === 'window' ? window : window[name];
    // Window methods need their window as `this`; classes are taken as they are.
    const global = typeof value === 'function' && /^[a-z]/.test(name) ? value.bind(window) : value;
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value: global });
}
