// The size of every locale file the browser has fetched, read from the Resource Timing API.
// Not part of whisper-i18n: it only makes the library's network traffic visible.
import { everything } from './sizes.js';
import { loaded } from './switcher.svelte.js';

// Dev serves `/src/locales/es.json?import`; a build serves `/assets/locales/es-<hash>.js`.
const LOCALE_FILE = /\/locales\/([^/?]+?)(?:-[\w-]{8})?\.js(?:on)?(?:\?|$)/;

/** By locale id: the latest response. It may be an error page, where the browser does not tell the status. @type {Record<string, { bytes: number, cached: boolean }>} */
const measured = $state({});

if (typeof PerformanceObserver !== 'undefined') {
    new PerformanceObserver(list => {
        for (const entry of /** @type {PerformanceResourceTiming[]} */ (list.getEntries())) {
            const id = LOCALE_FILE.exec(entry.name)?.[1];
            const bytes = entry.encodedBodySize;
            // No size: the request failed, or the browser does not tell. Then there is nothing to draw.
            if (!id || !bytes || entry.responseStatus >= 400) continue;
            // Less went over the wire than the file holds: its body came from the HTTP cache.
            measured[id] = { bytes, cached: entry.transferSize < bytes };
        }
    }).observe({ type: 'resource', buffered: true });
}

/** The file of a language in memory, if the browser told its size. @param {string} id */
export const file = id => loaded[id] && measured[id];

/** This page's languages with a size, in the order they arrived. */
export const files = () => Object.keys(loaded).filter(file).map(id => ({ id, bytes: measured[id].bytes }));

/** This page: the library and those files. */
export const total = () => files().reduce((sum, { bytes }) => sum + bytes, everything);
