// Where a draft goes: the browser's storage, or this tab when the browser stores nothing.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { hasUnstored, readDraft, removeDraft, saveDraft } from '../src/lib/drafts.svelte.js';

/** @type {Map<string, string>} */ let stored;
let full = false;
beforeEach(() => {
	stored = new Map();
	full = false;
	const value = {
		getItem: (/** @type {string} */ k) => stored.get(k) ?? null,
		removeItem: (/** @type {string} */ k) => void stored.delete(k),
		setItem: (/** @type {string} */ k, /** @type {string} */ v) => {
			if (full) throw new Error('QuotaExceededError');
			stored.set(k, v);
		}
	};
	Object.defineProperty(globalThis, 'localStorage', { value, configurable: true });
});

test('a draft is stored, read again and removed', () => {
	assert.equal(saveDraft('a', { cells: 1 }), true);
	assert.deepEqual(readDraft('a'), { cells: 1 });
	removeDraft('a');
	assert.equal(readDraft('a'), null);
	stored.set('a', '{broken');
	assert.equal(readDraft('a'), null);
});

test('a draft the browser will not store is kept in the tab, and says so', () => {
	saveDraft('a', { cells: 'old' });
	full = true;
	assert.equal(saveDraft('a', { cells: 'new' }), false);
	assert.equal(saveDraft('b', { cells: 'other' }), false);
	assert.ok(hasUnstored());
	assert.deepEqual(readDraft('a'), { cells: 'new' }, 'the newest, not the one stored before');
	assert.deepEqual(readDraft('b'), { cells: 'other' }, 'each repository keeps its own');

	full = false;
	assert.equal(saveDraft('a', { cells: 'new' }), true);
	assert.ok(hasUnstored(), 'the other one is still only here');
	removeDraft('b');
	assert.ok(!hasUnstored());
});

test('with site data blocked, reading and removing do not fail', () => {
	Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => { throw new Error('SecurityError'); } });
	assert.equal(readDraft('c'), null);
	assert.equal(saveDraft('c', 1), false);
	assert.equal(readDraft('c'), 1);
	removeDraft('c');
	assert.ok(!hasUnstored());
});

test('sending removes the draft that was sent, not a newer one from another tab', () => {
	saveDraft('a', { cells: 'mine' });
	stored.set('a', '{"cells":"theirs"}');
	removeDraft('a');
	assert.deepEqual(readDraft('a'), { cells: 'theirs' });
});
