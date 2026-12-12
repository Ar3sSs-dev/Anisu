<script>
    import { onDestroy, onMount } from "svelte";

    export let values = [];
    export let value = null;
    export let onChangeCallback = () => {};
    export let placeholder = "Выберите значение";
    export let title = "";
    export let description = "";
    export let disabled = false;

    let dropdownRef = null;
    let showed = false;

    $: currentLabel = resolveLabel(values, value, placeholder);

    function resolveLabel(items, val, ph) {
        if (!Array.isArray(items) || items.length === 0) {
            return ph || "Нет вариантов";
        }
        const found = items.find((v) => v.value === val || (v.value !== null && val !== null && String(v.value) === String(val)));
        if (found) return found.label;

        if (val === null || val === undefined) {
            const nullItem = items.find((v) => v.value === null);
            if (nullItem) return nullItem.label;
        }

        return ph || items[0]?.label || "Выберите значение";
    }

    const dropdownId = "dd_" + Math.random().toString(36).substring(2, 9);

    $: if (dropdownRef) {
        const parentCard = dropdownRef.closest('.settings-card, .card, .dropdowns-group, .filter-group');
        if (parentCard) {
            if (showed) {
                parentCard.classList.add('has-open-dropdown');
            } else {
                parentCard.classList.remove('has-open-dropdown');
            }
        }
    }

    function handleOtherDropdownOpen(e) {
        if (e.detail && e.detail.id !== dropdownId) {
            showed = false;
        }
    }

    function handleClickOutside(e) {
        if (showed && dropdownRef && !dropdownRef.contains(e.target)) {
            showed = false;
        }
    }

    function handleKeyDown(e) {
        if (showed && e.key === "Escape") {
            showed = false;
            e.stopPropagation();
        }
    }

    function toggleDropdown(e) {
        e.stopPropagation();
        if (!disabled) {
            showed = !showed;
            if (showed) {
                window.dispatchEvent(new CustomEvent("app:dropdown-open", { detail: { id: dropdownId } }));
            }
        }
    }

    onMount(() => {
        document.addEventListener("click", handleClickOutside, true);
        window.addEventListener("app:dropdown-open", handleOtherDropdownOpen);
        window.addEventListener("keydown", handleKeyDown);
    });

    onDestroy(() => {
        document.removeEventListener("click", handleClickOutside, true);
        window.removeEventListener("app:dropdown-open", handleOtherDropdownOpen);
        window.removeEventListener("keydown", handleKeyDown);
        if (dropdownRef) {
            const parentCard = dropdownRef.closest('.settings-card, .card, .dropdowns-group, .filter-group');
            if (parentCard) {
                parentCard.classList.remove('has-open-dropdown');
            }
        }
    });
</script>

<div class="dropdown-wrapper" class:disabled class:is-open={showed} bind:this={dropdownRef}>
    {#if title}
        <div class="dropdown-header">
            <span class="dropdown-title">{title}</span>
            {#if description}
                <span class="dropdown-description">{description}</span>
            {/if}
        </div>
    {/if}

    <div class="dropdown-control">
        <button
            type="button"
            class="dropdown-trigger-btn"
            class:is-active={showed}
            disabled={disabled}
            onclick={toggleDropdown}
            aria-haspopup="listbox"
            aria-expanded={showed}
        >
            <span class="dropdown-current-label">{currentLabel}</span>
            <span class="dropdown-arrow-icon" class:rotate={showed}>▾</span>
        </button>

        {#if showed}
            <div class="dropdown-menu-list" role="listbox">
                {#if Array.isArray(values) && values.length > 0}
                    {#each values as v}
                        <button
                            type="button"
                            role="option"
                            aria-selected={v.value === value || (v.value !== null && String(v.value) === String(value))}
                            class="dropdown-menu-item"
                            class:selected={v.value === value || (v.value !== null && String(v.value) === String(value))}
                            onclick={(e) => {
                                e.stopPropagation();
                                onChangeCallback(e, v.value);
                                value = v.value;
                                showed = false;
                            }}
                        >
                            <span class="item-label">{v.label}</span>
                            {#if v.description}
                                <span class="item-desc">{v.description}</span>
                            {/if}
                        </button>
                    {/each}
                {:else}
                    <div class="dropdown-empty-state">Нет доступных элементов</div>
                {/if}
            </div>
        {/if}
    </div>
</div>

<style>
    :global(.settings-card:has(.dropdown-wrapper.is-open)),
    :global(.settings-card.has-open-dropdown),
    :global(.dropdowns-group:has(.dropdown-wrapper.is-open)),
    :global(.dropdowns-group.has-open-dropdown),
    :global(.filter-group:has(.dropdown-wrapper.is-open)),
    :global(.filter-group.has-open-dropdown),
    :global(.card.has-open-dropdown) {
        z-index: 1000 !important;
        position: relative !important;
    }

    .dropdown-wrapper {
        width: 100%;
        position: relative;
        display: flex;
        flex-direction: column;
        gap: 6px;
        box-sizing: border-box;
    }

    .dropdown-wrapper.is-open {
        z-index: 1000;
    }

    .dropdown-header {
        display: flex;
        flex-direction: column;
        gap: 2px;
    }

    .dropdown-title {
        font-size: 14px;
        font-weight: 600;
        color: var(--main-text-color, #e0deda);
        letter-spacing: -0.01em;
    }

    .dropdown-description {
        font-size: 12px;
        color: var(--secondary-text-color, #8a8580);
        line-height: 1.35;
    }

    .dropdown-control {
        position: relative;
        width: 100%;
    }

    .dropdown-trigger-btn {
        width: 100%;
        height: 38px;
        border-radius: 10px;
        background-color: #1e1e1e;
        border: 1px solid rgba(255, 255, 255, 0.1);
        color: var(--main-text-color, #e0deda);
        text-align: left;
        padding: 0 14px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 13.5px;
        font-weight: 500;
        cursor: pointer;
        transition: border-color 0.18s ease, background-color 0.18s ease;
        box-sizing: border-box;
    }

    .dropdown-trigger-btn:hover:not(:disabled) {
        background-color: #262525;
        border-color: rgba(255, 255, 255, 0.2);
    }

    .dropdown-trigger-btn.is-active {
        border-color: var(--accent-primary, #ff6b4a);
        background-color: #242323;
    }

    .dropdown-trigger-btn:disabled {
        opacity: 0.45;
        cursor: not-allowed;
    }

    .dropdown-current-label {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        padding-right: 8px;
    }

    .dropdown-arrow-icon {
        font-size: 13px;
        color: var(--secondary-text-color, #8a8580);
        transition: transform 0.2s ease;
        line-height: 1;
        flex-shrink: 0;
    }

    .dropdown-arrow-icon.rotate {
        transform: rotate(180deg);
        color: var(--accent-primary, #ff6b4a);
    }

    .dropdown-menu-list {
        width: 100%;
        position: absolute;
        top: calc(100% + 4px);
        left: 0;
        z-index: 10000;
        background-color: #1c1c1c;
        border-radius: 10px;
        display: flex;
        flex-direction: column;
        border: 1px solid rgba(255, 255, 255, 0.15);
        max-height: 260px;
        overflow-y: auto;
        overflow-x: hidden;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.85);
        padding: 4px;
        box-sizing: border-box;
    }

    /* Кастомный скроллбар списка */
    .dropdown-menu-list::-webkit-scrollbar {
        width: 5px;
    }
    .dropdown-menu-list::-webkit-scrollbar-track {
        background: transparent;
    }
    .dropdown-menu-list::-webkit-scrollbar-thumb {
        background: rgba(255, 255, 255, 0.18);
        border-radius: 4px;
    }

    .dropdown-menu-item {
        width: 100%;
        min-height: 36px;
        text-align: left;
        padding: 8px 10px;
        color: var(--main-text-color, #e0deda);
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 2px;
        border-radius: 6px;
        background: transparent;
        border: none;
        cursor: pointer;
        transition: background-color 0.15s ease;
        box-sizing: border-box;
    }

    .dropdown-menu-item:hover {
        background-color: rgba(255, 255, 255, 0.08);
    }

    .dropdown-menu-item.selected {
        background-color: rgba(255, 107, 74, 0.14);
        color: #ffffff;
    }

    .dropdown-menu-item.selected .item-label {
        color: var(--accent-primary, #ff6b4a);
        font-weight: 700;
    }

    .item-label {
        font-size: 13px;
        font-weight: 600;
        color: #ffffff;
    }

    .item-desc {
        font-size: 11.5px;
        color: var(--secondary-text-color, #8a8580);
        line-height: 1.3;
    }

    .dropdown-empty-state {
        padding: 12px;
        text-align: center;
        font-size: 12px;
        color: var(--secondary-text-color, #8a8580);
    }
</style>
