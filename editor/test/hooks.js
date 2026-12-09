// Node module hooks for the tests: compile runes modules (*.svelte.js) the way Vite would,
// and resolve `svelte` from the editor wherever the importer lives, so the editor's modules
// and the library's Svelte entry (installed from `..`) share one Svelte runtime.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { compileModule } from 'svelte/compiler';

const here = import.meta.url;

export async function resolve(specifier, context, next) {
	if (specifier === 'svelte' || specifier.startsWith('svelte/')) return next(specifier, { ...context, parentURL: here });
	return next(specifier, context);
}

export async function load(url, context, next) {
	if (!url.startsWith('file:') || !url.endsWith('.svelte.js')) return next(url, context);
	const filename = fileURLToPath(url);
	const source = compileModule(await readFile(filename, 'utf8'), { generate: 'client', filename }).js.code;
	return { format: 'module', source, shortCircuit: true };
}
