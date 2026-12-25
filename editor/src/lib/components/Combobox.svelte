<script>
	// A text field with a list to pick from (the ARIA 1.2 combobox pattern). Unlike a <datalist>,
	// the whole list shows when the field is opened, whatever it holds; typing narrows it, and
	// any typed text is still a valid value.

	/**
	 * @type {{
	 *   id: string,
	 *   value: string,
	 *   options: string[],
	 *   label?: string,
	 *   onopen?: () => void,
	 *   onpick?: (value: string) => void,
	 *   oninput?: () => void,
	 *   input?: HTMLInputElement,
	 *   [attr: string]: unknown
	 * }}
	 */
	let { id, value = $bindable(), options, label = '', onopen, onpick, oninput, input = $bindable(), ...rest } = $props();

	let open = $state(false);
	/** What was typed since the list opened: the list shows everything until then. */
	let query = $state('');
	let active = $state(-1);
	/** @type {HTMLUListElement | undefined} */ let list = $state();

	const shown = $derived.by(() => {
		const q = query.trim().toLowerCase();
		return q ? options.filter((o) => o.toLowerCase().includes(q)) : options;
	});
	const expanded = $derived(open && shown.length > 0);

	function show() {
		if (open) return;
		open = true;
		query = '';
		active = -1;
		onopen?.();
	}
	function hide() {
		open = false;
		active = -1;
	}
	/** @param {string} v */
	function pick(v) {
		value = v;
		hide();
		onpick?.(v);
	}

	/** @param {number} i */
	function move(i) {
		active = (i + shown.length) % shown.length;
		list?.children[active]?.scrollIntoView({ block: 'nearest' });
	}

	/** @param {KeyboardEvent} e */
	function keydown(e) {
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			e.preventDefault();
			if (!expanded) return show();
			move(active + (e.key === 'ArrowDown' ? 1 : active < 0 ? 0 : -1));
		} else if (e.key === 'Enter' && expanded && active >= 0) {
			e.preventDefault(); // pick, do not submit the form
			pick(shown[active]);
		} else if (e.key === 'Escape' && expanded) {
			e.preventDefault();
			e.stopPropagation(); // close the list, not the dialog around it
			hide();
		}
	}
</script>

<div class="combo">
	<input
		{id}
		{...rest}
		bind:this={input}
		bind:value
		role="combobox"
		aria-autocomplete="list"
		aria-expanded={expanded}
		aria-controls="{id}-list"
		aria-activedescendant={expanded && active >= 0 ? `${id}-${active}` : undefined}
		autocomplete="off"
		onfocus={show}
		onclick={show}
		onblur={hide}
		onkeydown={keydown}
		oninput={() => {
			open = true;
			query = value;
			active = -1;
			oninput?.();
		}}
	/>
	<ul id="{id}-list" role="listbox" aria-label={label} hidden={!expanded} bind:this={list}>
		{#each shown as option, i (option)}
			<!-- The keyboard reaches options through the field (arrow keys, Enter), as the combobox pattern has it. -->
			<!-- svelte-ignore a11y_click_events_have_key_events -->
			<li
				id="{id}-{i}"
				role="option"
				aria-selected={option === value}
				class:active={i === active}
				onmousedown={(e) => e.preventDefault()}
				onclick={() => pick(option)}
			>
				{option}
			</li>
		{/each}
	</ul>
</div>

<style>
	.combo {
		position: relative;
	}
	ul {
		position: absolute;
		z-index: 20;
		top: calc(100% + 4px);
		left: 0;
		right: 0;
		max-height: min(16rem, 50vh);
		overflow-y: auto;
		margin: 0;
		padding: 0.25rem;
		list-style: none;
		background: var(--ground);
		border: 1px solid var(--box);
		border-radius: var(--radius-lg);
		box-shadow: var(--shadow);
	}
	li {
		padding: 0.5rem;
		border-radius: 4px;
		font-family: var(--mono);
		overflow-wrap: anywhere;
		cursor: pointer;
	}
	li:hover,
	li.active {
		background: var(--surface);
	}
	li.active {
		outline: 1px solid var(--act);
	}
	li[aria-selected='true'] {
		color: var(--act);
		font-weight: 600;
	}
	@media (pointer: coarse) {
		li {
			min-height: 2.75rem;
			display: flex;
			align-items: center;
		}
	}
</style>
