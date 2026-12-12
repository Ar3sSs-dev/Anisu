<script>
    import { onDestroy, onMount } from "svelte";
    import Icon from "../elements/Icon.svelte";
    import filterIcon from "../../icons/filter.svg";
    import { homeFeedType, showFeedSettingsModal, bookmarksType, bookmarksSort, collectionsSort, bookmarksTotalCount, offlineTotalCount } from "../stores/contextMenuStore.js";
    import utils from "../../utils.js";

    export let viewportComponent;
    export let views;

    // Режим открытого подменю: null | 'category' | 'sort' | 'collections'
    let activeMenu = null;
    let selectorElement;

    const bookmarkSortOptions = [
        { label: "По дате: сначала новые", fullLabel: "По дате добавления: сначала новые", value: 1 },
        { label: "По дате: сначала старые", fullLabel: "По дате добавления: сначала старые", value: 2 },
        { label: "По алфавиту: A → Z", fullLabel: "По алфавиту: A → Z", value: 5 },
        { label: "По алфавиту: Z → A", fullLabel: "По алфавиту: Z → A", value: 6 },
        { label: "По году: сначала новые", fullLabel: "По году выхода: сначала новые", value: 3 },
        { label: "По году: сначала старые", fullLabel: "По году выхода: сначала старые", value: 4 }
    ];

    $: activeSortObj = bookmarkSortOptions.find(o => o.value === $bookmarksSort) || bookmarkSortOptions[0];

    // Контекстная конфигурация подменю в зависимости от текущей открытой страницы
    $: currentContext = (() => {
        if (viewportComponent == views[0]) {
            return {
                id: 'home',
                categories: ["Моя вкладка", "Последние", "Онгоинги", "Анонсы", "Завершенные", "Фильмы"],
                activeIndex: $homeFeedType,
                hasSettings: true,
                showSettings: $homeFeedType === 0,
                settingsType: 'modal',
                settingsTooltip: "Настройки «Моей вкладки»",
                onSelect: (idx) => {
                    $homeFeedType = idx;
                },
                onSettings: () => {
                    $showFeedSettingsModal = true;
                }
            };
        } else if (viewportComponent == views[1]) {
            return {
                id: 'bookmarks',
                categories: ["Избранное", "Смотрю", "В планах", "Просмотрено", "Отложено", "Брошено"],
                activeIndex: $bookmarksType,
                hasSettings: false,
                showSettings: false,
                onSelect: (idx) => {
                    $bookmarksType = idx;
                },
                onSettings: null
            };
        } else if (viewportComponent == views[3]) {
            const activeSort = utils.collectionSortValues.find(o => o.value === $collectionsSort) || utils.collectionSortValues[4];
            return {
                id: 'collections',
                currentLabel: activeSort.label,
                options: utils.collectionSortValues,
                activeValue: $collectionsSort,
                hasSettings: false,
                showSettings: false,
                onSelect: (val) => {
                    $collectionsSort = val;
                },
                onSettings: null
            };
        } else if (viewportComponent == views[13]) {
            return {
                id: 'offline',
                currentLabel: 'Скачанное',
                hasSettings: false,
                showSettings: false,
                onSelect: null,
                onSettings: null
            };
        }
        return null;
    })();

    // Сброс открытого меню при смене контекста/страницы
    $: if (!currentContext) {
        activeMenu = null;
    }

    $: {
        viewportComponent;
        activeMenu = null;
    }

    // Подгрузка количества скачанных при переходе в раздел Загрузок
    $: if (currentContext?.id === 'offline' && ($offlineTotalCount === null || $offlineTotalCount === undefined)) {
        if (typeof window !== 'undefined' && window.offlineApi?.getLibrary) {
            window.offlineApi.getLibrary().then(lib => {
                if (Array.isArray(lib)) {
                    $offlineTotalCount = lib.length;
                }
            }).catch(() => {});
        }
    }

    function toggleMenu() {
        if (currentContext?.id === 'offline') return;
        if (activeMenu) {
            activeMenu = null;
        } else {
            activeMenu = currentContext?.id === 'collections' ? 'collections' : 'category';
        }
    }

    function handleOpenFolder() {
        if (typeof window !== 'undefined' && window.offlineApi?.openFolder) {
            window.offlineApi.openFolder();
        } else if (typeof offlineApi !== 'undefined' && offlineApi.openFolder) {
            offlineApi.openFolder();
        }
    }

    function selectCategory(index) {
        if (currentContext) {
            currentContext.onSelect(index);
        }
        activeMenu = null;
    }

    function selectSort(value) {
        $bookmarksSort = value;
        activeMenu = null;
    }

    function handleSettingsClick(e) {
        e.stopPropagation();
        if (currentContext && currentContext.onSettings) {
            currentContext.onSettings();
        }
    }

    function handleClickOutside(e) {
        if (activeMenu && selectorElement && !selectorElement.contains(e.target)) {
            activeMenu = null;
        }
    }

    onMount(() => {
        window.addEventListener("click", handleClickOutside);
    });

    onDestroy(() => {
        window.removeEventListener("click", handleClickOutside);
    });
</script>

<div 
    class="feed-selector-wrapper" 
    class:collapsed={!currentContext}
    bind:this={selectorElement}
>
    {#if currentContext}
        {#if currentContext.id === 'offline'}
            <div class="offline-control-card flex-column">
                <div class="offline-header-row flex-row align-center justify-between">
                    <div class="offline-title-group flex-row align-center">
                        <span class="catalog-trigger-dot"></span>
                        <span class="offline-header-title">Скачанное</span>
                    </div>
                    {#if $offlineTotalCount !== null && $offlineTotalCount !== undefined}
                        <span class="feed-count-badge">{$offlineTotalCount}</span>
                    {/if}
                </div>
                <button 
                    class="offline-open-folder-btn flex-row align-center justify-center" 
                    onclick={handleOpenFolder}
                    title="Открыть папку загрузок в Проводнике"
                >
                    <svg class="folder-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
                    </svg>
                    <span class="folder-btn-text">Открыть папку</span>
                </button>
            </div>
        {:else}
            <div 
                class="feed-selector-pill flex-row align-center" 
                class:has-settings={currentContext.showSettings}
            >
                <button 
                    class="feed-dropdown-trigger flex-row align-center" 
                    onclick={toggleMenu}
                    title="Выбрать категорию или сортировку"
                >
                    <span class="catalog-trigger-dot"></span>
                    <span class="feed-active-name">
                        <span class="feed-active-title">
                            {currentContext.id === 'collections'
                                ? currentContext.currentLabel
                                : (currentContext.categories[currentContext.activeIndex] || 'Категория')}
                        </span>
                    </span>
                    <div class="feed-trigger-right flex-row align-center">
                        {#if currentContext.id === 'bookmarks' && $bookmarksTotalCount !== null && $bookmarksTotalCount !== undefined}
                            <span class="feed-count-badge">{$bookmarksTotalCount}</span>
                        {/if}
                        <span class="chevron-arrow" class:rotated={activeMenu !== null}>▾</span>
                    </div>
                </button>

                {#if currentContext.showSettings}
                    <button 
                        class="feed-settings-btn flex-row align-center justify-center visible" 
                        onclick={handleSettingsClick}
                        title={currentContext.settingsTooltip}
                        tabindex="0"
                    >
                        <Icon src={filterIcon} size={{ width: 17, height: 17 }} varColor="--main-text-color" />
                    </button>
                {/if}
            </div>
        {/if}

        {#if activeMenu}
            <div class="feed-dropdown-menu flex-column">
                {#if currentContext.id === 'bookmarks'}
                    <div class="feed-menu-tabs flex-row">
                        <button 
                            class="feed-tab-btn" 
                            class:active={activeMenu === 'category'}
                            onclick={() => activeMenu = 'category'}
                        >
                            Категория
                        </button>
                        <button 
                            class="feed-tab-btn" 
                            class:active={activeMenu === 'sort'}
                            onclick={() => activeMenu = 'sort'}
                        >
                            Сортировка
                        </button>
                    </div>
                {/if}

                {#if currentContext.id === 'collections'}
                    <div class="feed-menu-items-list flex-column">
                        {#each currentContext.options as opt}
                            <button 
                                class="feed-menu-item flex-row align-center justify-between" 
                                class:selected={currentContext.activeValue === opt.value}
                                onclick={() => { currentContext.onSelect(opt.value); activeMenu = null; }}
                            >
                                <span class="feed-item-label sort-label">{opt.label}</span>
                                {#if currentContext.activeValue === opt.value}
                                    <span class="feed-item-check">✓</span>
                                {/if}
                            </button>
                        {/each}
                    </div>
                {:else if activeMenu === 'category'}
                    <div class="feed-menu-items-list flex-column">
                        {#each currentContext.categories as cat, idx}
                            <button 
                                class="feed-menu-item flex-row align-center justify-between" 
                                class:selected={currentContext.activeIndex === idx}
                                onclick={() => selectCategory(idx)}
                            >
                                <span class="feed-item-label">{cat}</span>
                                {#if currentContext.activeIndex === idx}
                                    <span class="feed-item-check">✓</span>
                                {/if}
                            </button>
                        {/each}
                    </div>
                {:else if activeMenu === 'sort'}
                    <div class="feed-menu-items-list flex-column">
                        {#each bookmarkSortOptions as opt}
                            <button 
                                class="feed-menu-item flex-row align-center justify-between" 
                                class:selected={$bookmarksSort === opt.value}
                                onclick={() => selectSort(opt.value)}
                                title={opt.fullLabel}
                            >
                                <span class="feed-item-label sort-label">{opt.label}</span>
                                {#if $bookmarksSort === opt.value}
                                    <span class="feed-item-check">✓</span>
                                {/if}
                            </button>
                        {/each}
                    </div>
                {/if}
            </div>
        {/if}
    {/if}
</div>

<style>
    .feed-selector-wrapper {
        position: relative;
        width: calc(100% - 16px);
        margin: 4px 8px 6px 8px;
        flex-shrink: 0;
        z-index: 105;
        box-sizing: border-box;
        opacity: 1;
        transform: scaleY(1);
        transform-origin: top;
        transition: opacity 0.2s ease, transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        will-change: opacity, transform;
    }

    .feed-selector-wrapper.collapsed {
        opacity: 0;
        transform: scaleY(0.8);
        pointer-events: none;
        display: none;
    }

    .feed-selector-pill {
        width: 100%;
        height: 38px;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 10px;
        display: flex;
        flex-direction: row;
        align-items: center;
        overflow: hidden;
        transition: background-color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
        box-sizing: border-box;
    }

    .feed-selector-pill:hover {
        background: rgba(255, 255, 255, 0.08);
        border-color: rgba(255, 255, 255, 0.14);
    }

    .feed-dropdown-trigger {
        flex: 1 1 auto;
        min-width: 0;
        height: 100%;
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
        padding: 0 10px 0 12px;
        background: transparent;
        border: none;
        cursor: pointer;
        outline: none;
        transition: background-color 0.2s ease;
    }

    .feed-dropdown-trigger:hover {
        background: rgba(255, 255, 255, 0.04);
    }

    .offline-control-card {
        width: 100%;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 12px;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        box-sizing: border-box;
        transition: background-color 0.2s ease, border-color 0.2s ease;
    }

    .offline-control-card:hover {
        background: rgba(255, 255, 255, 0.06);
        border-color: rgba(255, 255, 255, 0.12);
    }

    .offline-header-row {
        width: 100%;
        height: 36px;
        padding: 0 12px;
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
        box-sizing: border-box;
    }

    .offline-title-group {
        display: flex;
        flex-direction: row;
        align-items: center;
        min-width: 0;
    }

    .offline-header-title {
        font-size: 13px;
        font-weight: 600;
        color: var(--text-primary, #ffffff);
        white-space: nowrap;
        letter-spacing: 0.1px;
        line-height: 1;
    }

    .offline-open-folder-btn {
        width: 100%;
        height: 32px;
        margin: 0;
        background: rgba(255, 255, 255, 0.025);
        border: none;
        border-top: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 0;
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: center;
        gap: 7px;
        color: var(--main-text-color, #ffffff);
        font-size: 12px;
        font-weight: 500;
        cursor: pointer;
        outline: none;
        box-sizing: border-box;
        transition: background-color 0.2s ease, color 0.2s ease;
    }

    .offline-open-folder-btn:hover {
        background: rgba(255, 255, 255, 0.08);
        color: #ffffff;
    }

    .offline-open-folder-btn:active {
        background: rgba(255, 255, 255, 0.12);
    }

    .folder-icon {
        flex-shrink: 0;
        opacity: 0.85;
    }

    .folder-btn-text {
        letter-spacing: 0.2px;
    }

    .catalog-trigger-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--accent-primary, #ff6b4a);
        box-shadow: 0 0 6px var(--accent-glow, rgba(255, 107, 74, 0.6));
        margin-right: 8px;
        flex-shrink: 0;
        display: inline-block;
        align-self: center;
    }

    .feed-active-name {
        font-size: 13px;
        font-weight: 600;
        color: var(--text-primary, #ffffff);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        text-align: left;
        flex: 1;
        display: flex;
        align-items: center;
        min-width: 0;
    }

    .feed-active-title {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .feed-count-badge {
        font-size: 11px;
        font-weight: 600;
        color: var(--secondary-text-color, #a8a29e);
        background: rgba(255, 255, 255, 0.08);
        padding: 1px 6px;
        border-radius: 6px;
        line-height: 1.3;
        flex-shrink: 0;
        letter-spacing: 0.2px;
    }

    .feed-trigger-right {
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: 6px;
        flex-shrink: 0;
        margin-left: 6px;
    }

    .chevron-arrow {
        font-size: 11px;
        color: var(--text-secondary, #a8a29e);
        flex-shrink: 0;
        transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), color 0.2s ease;
    }

    .chevron-arrow.rotated {
        transform: rotate(180deg);
        color: var(--accent-primary, #ff6b4a);
    }

    .feed-settings-btn {
        width: 36px;
        min-width: 36px;
        height: 100%;
        background: transparent;
        border: none;
        border-left: 1px solid rgba(255, 255, 255, 0.08);
        cursor: pointer;
        padding: 0;
        margin: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        opacity: 0.85;
        transform: scale(1);
        pointer-events: auto;
        transition: opacity 0.2s ease,
                    transform 0.2s cubic-bezier(0.16, 1, 0.3, 1),
                    border-left 0.2s ease,
                    background-color 0.2s ease;
        will-change: opacity, transform;
        overflow: hidden;
        flex-shrink: 0;
    }

    .feed-settings-btn:not(.visible) {
        display: none;
    }

    .feed-settings-btn:hover {
        background: rgba(255, 107, 74, 0.18);
    }

    .feed-settings-btn.active-panel {
        background: rgba(255, 107, 74, 0.22);
        color: var(--accent-primary, #ff6b4a);
    }

    .feed-settings-btn:hover :global(svg) {
        transform: scale(1.12) rotate(15deg);
        transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    }

    .feed-dropdown-menu {
        position: absolute;
        top: calc(100% + 6px);
        left: 0;
        width: 100%;
        background: rgba(26, 25, 25, 0.96);
        backdrop-filter: blur(20px);
        -webkit-backdrop-filter: blur(20px);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 10px;
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.5);
        padding: 4px;
        z-index: 200;
        display: flex;
        flex-direction: column;
        gap: 2px;
        box-sizing: border-box;
        animation: menuDropdownOpen 0.24s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    @keyframes menuDropdownOpen {
        from {
            opacity: 0;
            transform: translateY(-6px) scale(0.97);
        }
        to {
            opacity: 1;
            transform: translateY(0) scale(1);
        }
    }

    .feed-menu-tabs {
        display: flex;
        flex-direction: row;
        width: 100%;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 7px;
        padding: 2px;
        margin-bottom: 4px;
        box-sizing: border-box;
        gap: 2px;
    }

    .feed-tab-btn {
        flex: 1;
        height: 25px;
        border: none;
        border-radius: 5px;
        background: transparent;
        color: var(--text-secondary, #a8a29e);
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
        padding: 0;
        transition: background-color 0.18s ease, color 0.18s ease;
    }

    .feed-tab-btn:hover {
        color: var(--text-primary, #ffffff);
        background: rgba(255, 255, 255, 0.06);
    }

    .feed-tab-btn.active {
        background: rgba(255, 107, 74, 0.2);
        color: var(--accent-primary, #ff6b4a);
    }

    .feed-menu-items-list {
        display: flex;
        flex-direction: column;
        gap: 2px;
        width: 100%;
    }

    .feed-menu-item {
        width: 100%;
        height: 32px;
        padding: 0 10px;
        border-radius: 7px;
        background: transparent;
        border: none;
        cursor: pointer;
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
        transition: background-color 0.18s ease, color 0.18s ease;
        box-sizing: border-box;
    }

    .feed-menu-item:hover {
        background: rgba(255, 255, 255, 0.08);
    }

    .feed-item-label {
        font-size: 13px;
        font-weight: 500;
        color: var(--text-secondary, #cccccc);
        white-space: nowrap;
    }

    .feed-menu-item .sort-label {
        font-size: 12px;
    }

    .feed-menu-item.selected {
        background: rgba(255, 107, 74, 0.16);
    }

    .feed-menu-item.selected .feed-item-label {
        color: var(--accent-primary, #ff6b4a);
        font-weight: 600;
    }

    .feed-item-check {
        font-size: 12px;
        color: var(--accent-primary, #ff6b4a);
        font-weight: 700;
    }
</style>
