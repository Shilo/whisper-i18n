// Without a registered dictionary, any string is a key.
import { createWhisper, type WhisperKey } from 'svelte-whisper';
import { t } from 'svelte-whisper/svelte';
import { useWhisper as useReact } from 'svelte-whisper/react';
import { useWhisper as useVue } from 'svelte-whisper/vue';
import { useWhisper as useSolid } from 'svelte-whisper/solid';

const key: WhisperKey = 'anything.at.all';
t(key);
t('free.form', { count: 1 });

// The same in the core and in every adapter.
const whisper = createWhisper();
whisper.t(key);
whisper.t('free.form', { count: 1 });
useReact(whisper).t('free.form');
useVue(whisper).t('free.form');
useSolid(whisper).t('free.form');

// An instance may still name its dictionary.
const own = createWhisper<{ title: string }>();
own.t('title');
// @ts-expect-error not a key of its dictionary
own.t('free.form');
// @ts-expect-error
useReact(own).t('free.form');

// has() is no type guard: without a dictionary every string is a key, and a guard would leave `never` behind.
declare const fromData: string;
if (!whisper.has(fromData)) fromData.length satisfies number;
else whisper.t(fromData);
