<script>
    import AnimeColumnCard from "../components/elements/AnimeColumnCard.svelte";
    import Preloader from "../components/gui/Preloader.svelte";
    import BaseModal from "../components/modal/BaseModal.svelte";
    import RelatedModal from "../components/search/RelatedModal.svelte";
    import MetaInfo from "../components/gui/MetaInfo.svelte";
    import utils from "../utils";
    import { onMount, onDestroy } from "svelte";
    import { pageCache } from "../components/stores/pageCache.js";
    import { get } from "svelte/store";

    export let args = {};

    let searchQuery = args?.query || "";
    let firstData = null;
    let firstDataResolved = null;
    let isSearching = false;
    let timeout;
    let searchBoxElement;
    let relatedModalShowed = false;
    let relatedModalSubTitle = null;

    // Search history from localStorage
    let searchHistory = [];
    try {
        const stored = localStorage.getItem("anisu_search_history");
        if (stored) searchHistory = JSON.parse(stored);
    } catch (e) {
        console.warn("Failed to parse search history:", e);
        searchHistory = [];
    }

    const popularGenres = [
        "Сёнен", "Комедия", "Романтика", "Фэнтези", "Экшен",
        "Детектив", "Драма", "Школа", "Повседневность", "Приключения",
        "Фантастика", "Исэкай"
    ];

    const GENRE_MAP = {
        "сёнен": "сёнен",
        "сёнэн": "сёнен",
        "сенен": "сёнен",
        "экшен": "экшен",
        "экшн": "экшен",
        "боевик": "экшен",
        "комедия": "комедия",
        "романтика": "романтика",
        "фэнтези": "фэнтези",
        "детектив": "детектив",
        "драма": "драма",
        "школа": "школа",
        "повседневность": "повседневность",
        "приключения": "приключения",
        "фантастика": "фантастика",
        "исэкай": "исэкай",
        "исекай": "исэкай",
        "сэйнэн": "сэйнэн",
        "сейнен": "сэйнэн",
        "сёдзё": "сёдзё",
        "сёдзе": "сёдзё",
        "седзе": "сёдзё",
        "ужасы": "ужасы",
        "хоррор": "ужасы",
        "триллер": "триллер",
        "мистика": "мистика",
        "сверхъестественное": "сверхъестественное",
        "психологическое": "психологическое",
        "психология": "психологическое",
        "спорт": "спорт",
        "меха": "меха",
        "магия": "магия",
        "этти": "этти",
        "эччи": "этти",
        "гарем": "гарем",
        "музыка": "музыка",
        "игры": "видеоигры",
        "видеоигры": "видеоигры",
        "военное": "военное",
        "исторический": "исторический",
        "космос": "космос",
        "мифология": "мифология",
        "боевые искусства": "боевые искусства",
        "махо-сёдзё": "махо-сёдзё",
        "махо-седзе": "махо-сёдзё",
        "самураи": "самураи",
        "тайна": "тайна"
    };

    let forceTitleSearch = false;

    function detectGenre(q) {
        if (!q) return null;
        const norm = q.toLowerCase().trim();
        return GENRE_MAP[norm] || null;
    }

    function saveToHistory(q) {
        if (!q || !q.trim()) return;
        const clean = q.trim();
        searchHistory = [clean, ...searchHistory.filter(x => x.toLowerCase() !== clean.toLowerCase())].slice(0, 8);
        try {
            localStorage.setItem("anisu_search_history", JSON.stringify(searchHistory));
        } catch (e) {
            console.warn("Failed to save search history item:", e);
        }
    }

    function removeHistoryItem(item, e) {
        if (e) e.stopPropagation();
        searchHistory = searchHistory.filter(x => x !== item);
        try {
            localStorage.setItem("anisu_search_history", JSON.stringify(searchHistory));
        } catch (e) {
            console.warn("Failed to update search history:", e);
        }
    }

    function clearHistory() {
        searchHistory = [];
        try {
            localStorage.removeItem("anisu_search_history");
        } catch (e) {
            console.warn("Failed to clear search history:", e);
        }
    }

    function saveCacheByKey(key, data) {
        if (data && key) {
            pageCache.update(cache => {
                cache[key] = data;
                return cache;
            });
        }
    }

    function loadFromCacheByKey(key) {
        if (!key) return false;
        const cached = get(pageCache)[key];
        if (cached) {
            firstData = Promise.resolve(cached);
            firstDataResolved = cached;
            isSearching = false;
            return true;
        }
        return false;
    }

    function executeSearch(queryToSearch, options = {}) {
        const q = (queryToSearch !== undefined ? queryToSearch : searchQuery)?.trim();
        if (!q) {
            firstData = null;
            firstDataResolved = null;
            isSearching = false;
            return;
        }

        if (args) args.query = q;
        saveToHistory(q);

        const asTitle = options.forceTitle ?? forceTitleSearch;
        const matchedGenre = asTitle ? null : detectGenre(q);
        const cacheKey = matchedGenre ? `Genre_${matchedGenre}` : `Search_${q}`;

        if (!options.bypassCache && loadFromCacheByKey(cacheKey)) {
            return;
        }

        isSearching = true;

        if (matchedGenre) {
            // Genre Search via release.filter
            const p = anixApi.release.filter(0, { genres: [matchedGenre] })
                .then(data => {
                    const result = {
                        releases: data.content || [],
                        related: null,
                        isGenre: true,
                        genreName: matchedGenre,
                        rawQuery: q
                    };
                    firstDataResolved = result;
                    saveCacheByKey(cacheKey, result);
                    isSearching = false;
                    return result;
                })
                .catch(err => {
                    console.error("Genre filter error:", err);
                    isSearching = false;
                    throw err;
                });
            firstData = p;
        } else {
            // Title search via search.releases
            const p = anixApi.search.releases({
                query: q,
                searchBy: 0,
                page: 0,
            })
                .then(data => {
                    const result = {
                        releases: data.releases || [],
                        related: data.related || null,
                        isGenre: false,
                        rawQuery: q
                    };
                    firstDataResolved = result;
                    saveCacheByKey(cacheKey, result);
                    isSearching = false;
                    return result;
                })
                .catch(err => {
                    console.error("Search error:", err);
                    isSearching = false;
                    throw err;
                });
            firstData = p;
        }
    }

    function handleInput(e) {
        searchQuery = e.target.value;
        if (args) args.query = searchQuery;
        forceTitleSearch = false;

        if (timeout) clearTimeout(timeout);

        if (!searchQuery.trim()) {
            firstData = null;
            firstDataResolved = null;
            isSearching = false;
            return;
        }

        timeout = setTimeout(() => {
            executeSearch(searchQuery);
        }, 350);
    }

    function handleKeyDown(e) {
        if (e.key === "Enter") {
            e.preventDefault();
            if (timeout) clearTimeout(timeout);
            executeSearch(searchQuery);
        } else if (e.key === "Escape") {
            e.preventDefault();
            if (searchQuery) {
                clearSearch();
            } else {
                searchBoxElement?.blur();
            }
        }
    }

    function clearSearch() {
        searchQuery = "";
        forceTitleSearch = false;
        if (args) args.query = "";
        firstData = null;
        firstDataResolved = null;
        isSearching = false;
        if (timeout) clearTimeout(timeout);
        searchBoxElement?.focus();
    }

    function selectQuickGenre(genre) {
        forceTitleSearch = false;
        searchQuery = genre;
        if (args) args.query = genre;
        if (timeout) clearTimeout(timeout);
        executeSearch(genre, { forceTitle: false });
        searchBoxElement?.focus();
    }

    function selectQuickQuery(q) {
        forceTitleSearch = false;
        searchQuery = q;
        if (args) args.query = q;
        if (timeout) clearTimeout(timeout);
        executeSearch(q);
        searchBoxElement?.focus();
    }

    onMount(() => {
        searchBoxElement?.focus();
        if (searchQuery && searchQuery.trim()) {
            executeSearch(searchQuery);
        }
    });

    onDestroy(() => {
        if (timeout) clearTimeout(timeout);
    });
</script>

<MetaInfo subTitle={searchQuery ? `Поиск: ${searchQuery}` : "Поиск"} />

<div class="search-page-container flex-column" tabindex="-1">
    <!-- Floating Acrylic Search Bar Header -->
    <div class="search-header flex-column">
        <div class="search-input-capsule flex-row" class:has-query={!!searchQuery.trim()}>
            <div class="search-icon-box flex-row">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
            </div>
            <input
                bind:this={searchBoxElement}
                class="search-input-field"
                type="text"
                placeholder="Поиск аниме по названию, жанру, автору..."
                value={searchQuery}
                oninput={handleInput}
                onkeydown={handleKeyDown}
            />
            {#if isSearching}
                <div class="search-spinner" title="Идёт поиск..."></div>
            {:else if searchQuery}
                <button class="search-clear-btn flex-row" onclick={clearSearch} title="Очистить (Esc)">
                    ✕
                </button>
            {:else}
                <div class="search-shortcut-badge" title="Быстрый поиск">Ctrl K</div>
            {/if}
        </div>
    </div>

    <!-- Search Body -->
    <div class="search-body flex-column">
        {#if !searchQuery.trim()}
            <!-- Welcome / Discovery Hub -->
            <div class="discovery-hub flex-column">
                {#if searchHistory.length > 0}
                    <div class="hub-section flex-column">
                        <div class="hub-section-header flex-row">
                            <span class="hub-section-title">🕒 Недавние запросы</span>
                            <button class="hub-clear-history-btn" onclick={clearHistory}>Очистить историю</button>
                        </div>
                        <div class="history-chips flex-row">
                            {#each searchHistory as item}
                                <div class="history-chip flex-row" role="button" tabindex="0" onclick={() => selectQuickQuery(item)} onkeydown={(e) => { if (e.key === 'Enter') selectQuickQuery(item); }}>
                                    <span class="chip-text">{item}</span>
                                    <button class="chip-delete-btn" onclick={(e) => removeHistoryItem(item, e)} title="Удалить из истории">✕</button>
                                </div>
                            {/each}
                        </div>
                    </div>
                {/if}

                <div class="hub-section flex-column">
                    <div class="hub-section-header flex-row">
                        <span class="hub-section-title">✨ Популярные направления</span>
                    </div>
                    <div class="genre-chips flex-row">
                        {#each popularGenres as genre}
                            <button class="genre-chip" onclick={() => selectQuickGenre(genre)}>
                                {genre}
                            </button>
                        {/each}
                    </div>
                </div>

                <div class="hub-hint-box flex-column">
                    <span class="hub-hint-icon">🔍</span>
                    <span class="hub-hint-title">Быстрый поиск по каталогу</span>
                    <span class="hub-hint-desc">Начните вводить русское, английское или оригинальное название тайтла, либо кликните по любому жанру выше</span>
                </div>
            </div>
        {:else if isSearching && !firstDataResolved}
            <div class="search-loading-state flex-column">
                <Preloader />
            </div>
        {:else if firstData}
            {#await firstData}
                <div class="search-loading-state flex-column">
                    <Preloader />
                </div>
            {:then data}
                {#if data.related}
                    <!-- Modern Glass Franchise Banner -->
                    <div class="franchise-banner flex-row" onclick={() => (relatedModalShowed = true)} role="button" tabindex="0" onkeydown={(e) => { if (e.key === 'Enter') relatedModalShowed = true; }}>
                        <div class="franchise-posters-stack flex-row">
                            {#each { length: Math.min(3, data.related.images?.length || 3) } as _, i}
                                <img
                                    class="franchise-poster poster-{i}"
                                    src={data.related.images?.[i] ?? "./assets/images/no_image.jpg"}
                                    alt="Poster {i}"
                                />
                            {/each}
                        </div>
                        <div class="franchise-info flex-column">
                            <div class="franchise-badge-row flex-row">
                                <span class="franchise-badge">ФРАНШИЗА</span>
                                <span class="franchise-count">
                                    {data.related.release_count} {utils.getNumericWord(data.related.release_count, ["релиз в хронологии", "релиза в хронологии", "релизов в хронологии"])}
                                </span>
                            </div>
                            <span class="franchise-title">{data.related.name_ru || data.related.name}</span>
                            {#if data.related.description}
                                <span class="franchise-description">{data.related.description}</span>
                            {/if}
                        </div>
                        <div class="franchise-action flex-row">
                            <span class="franchise-action-btn">Хронология ➔</span>
                        </div>
                    </div>

                    <BaseModal
                        modalComponent={RelatedModal}
                        modalArgs={data.related}
                        showed={relatedModalShowed}
                        modalSize={{ width: "80%", height: "90%" }}
                        bind:modalTitle={relatedModalSubTitle}
                        on:closeModal={() => (relatedModalShowed = false)}
                    />
                {/if}

                {@const releases = data?.releases || data?.content || []}
                {#if releases.length === 0}
                    <!-- Empty Results State -->
                    <div class="no-results-state flex-column">
                        <span class="no-results-icon">🍃</span>
                        <span class="no-results-title">Ничего не найдено</span>
                        <span class="no-results-desc">По запросу «{searchQuery}» ничего не нашлось. Попробуйте проверить опечатки или ввести название на английском/японском.</span>
                    </div>
                {:else}
                    <!-- Results Header & Grid -->
                    <div class="results-header-row flex-row">
                        <div class="results-heading-group flex-row">
                            {#if data.isGenre || data.content}
                                <span class="results-heading">Жанр: <b class="genre-title-highlight">{data.genreName || searchQuery}</b></span>
                                <span class="genre-badge-indicator">Каталог</span>
                            {:else}
                                <span class="results-heading">Результаты поиска</span>
                            {/if}
                        </div>
                        <div class="results-header-actions flex-row">
                            {#if data.isGenre || (!data.related && detectGenre(searchQuery) && !forceTitleSearch)}
                                <button class="switch-search-mode-btn" onclick={() => { forceTitleSearch = true; executeSearch(searchQuery, { forceTitle: true, bypassCache: true }); }} title="Искать в названиях">
                                    🔍 Искать в названиях
                                </button>
                            {:else if detectGenre(searchQuery)}
                                <button class="switch-search-mode-btn" onclick={() => { forceTitleSearch = false; executeSearch(searchQuery, { forceTitle: false, bypassCache: true }); }} title="Искать по жанру в каталоге">
                                    🎭 Искать по жанру
                                </button>
                            {/if}
                            <span class="results-counter">Найдено: <b class="counter-val">{releases.length}</b></span>
                        </div>
                    </div>

                    <div class="cards-grid">
                        {#each releases as r (r.id)}
                            <AnimeColumnCard anime={r} />
                        {/each}
                    </div>
                {/if}
            {:catch error}
                <div class="no-results-state flex-column">
                    <span class="no-results-icon">⚠️</span>
                    <span class="no-results-title">Ошибка поиска</span>
                    <span class="no-results-desc">{error?.message || "Не удалось загрузить результаты. Проверьте соединение с сетью."}</span>
                    <button class="retry-btn" onclick={() => executeSearch(searchQuery)}>Повторить</button>
                </div>
            {/await}
        {/if}
    </div>
</div>

<style>
    .search-page-container {
        width: 100%;
        height: 100%;
        overflow-y: auto;
        box-sizing: border-box;
    }

    /* Floating Acrylic Search Bar Header */
    .search-header {
        position: sticky;
        top: 0;
        z-index: 50;
        padding: 16px 24px;
        align-items: center;
        background: linear-gradient(180deg, var(--background-color) 70%, transparent 100%);
    }

    .search-input-capsule {
        width: 100%;
        max-width: 680px;
        height: 48px;
        background: var(--alt-background-color);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 24px;
        align-items: center;
        padding: 0 16px;
        box-sizing: border-box;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    }

    .search-input-capsule:focus-within {
        border-color: rgba(255, 255, 255, 0.24);
        box-shadow: 0 10px 32px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.1);
        transform: translateY(-1px);
    }

    .search-icon-box {
        align-items: center;
        justify-content: center;
        color: var(--third-text-color);
        margin-right: 12px;
        flex-shrink: 0;
    }

    .search-input-capsule:focus-within .search-icon-box {
        color: var(--main-text-color);
    }

    .search-input-field {
        flex: 1;
        height: 100%;
        background: transparent;
        border: none;
        outline: none;
        color: var(--main-text-color);
        font-size: 15px;
        font-weight: 500;
        letter-spacing: -0.2px;
    }

    .search-input-field::placeholder {
        color: var(--third-text-color);
        font-size: 14px;
    }

    .search-shortcut-badge {
        font-size: 11px;
        font-weight: 600;
        color: var(--third-text-color);
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 6px;
        padding: 2px 7px;
        letter-spacing: 0.5px;
        flex-shrink: 0;
        user-select: none;
    }

    .search-clear-btn {
        background: rgba(255, 255, 255, 0.08);
        border: none;
        border-radius: 50%;
        width: 22px;
        height: 22px;
        align-items: center;
        justify-content: center;
        color: var(--third-text-color);
        font-size: 11px;
        cursor: pointer;
        transition: all 0.15s ease;
        flex-shrink: 0;
        padding: 0;
    }

    .search-clear-btn:hover {
        background: rgba(255, 255, 255, 0.2);
        color: var(--main-text-color);
        transform: scale(1.1);
    }

    .search-spinner {
        width: 16px;
        height: 16px;
        border: 2px solid rgba(255, 255, 255, 0.15);
        border-top-color: var(--main-text-color);
        border-radius: 50%;
        animation: spin 0.6s linear infinite;
        flex-shrink: 0;
    }

    @keyframes spin {
        to { transform: rotate(360deg); }
    }

    /* Body & Discovery Hub */
    .search-body {
        flex: 1;
        width: 100%;
        min-height: 0;
    }

    .discovery-hub {
        max-width: 720px;
        width: 90%;
        margin: 12px auto 40px auto;
        gap: 32px;
    }

    .hub-section {
        gap: 12px;
    }

    .hub-section-header {
        justify-content: space-between;
        align-items: center;
        padding: 0 4px;
    }

    .hub-section-title {
        font-size: 14px;
        font-weight: 600;
        color: var(--main-text-color);
        letter-spacing: -0.2px;
    }

    .hub-clear-history-btn {
        background: transparent;
        border: none;
        color: var(--third-text-color);
        font-size: 12px;
        cursor: pointer;
        padding: 2px 6px;
        border-radius: 6px;
        transition: all 0.15s ease;
    }

    .hub-clear-history-btn:hover {
        color: #ff5252;
        background: rgba(255, 82, 82, 0.1);
    }

    .history-chips {
        flex-wrap: wrap;
        gap: 8px;
    }

    .history-chip {
        background: var(--alt-background-color);
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 16px;
        padding: 6px 10px 6px 14px;
        font-size: 13px;
        color: var(--main-text-color);
        align-items: center;
        gap: 8px;
        cursor: pointer;
        transition: all 0.2s ease;
        user-select: none;
    }

    .history-chip:hover {
        background: var(--select-button-color);
        border-color: rgba(255, 255, 255, 0.16);
        transform: translateY(-1px);
    }

    .chip-delete-btn {
        background: transparent;
        border: none;
        color: var(--third-text-color);
        font-size: 10px;
        cursor: pointer;
        padding: 2px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: color 0.15s;
    }

    .chip-delete-btn:hover {
        color: #ff5252;
    }

    .genre-chips {
        flex-wrap: wrap;
        gap: 8px;
    }

    .genre-chip {
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 16px;
        padding: 7px 14px;
        font-size: 13px;
        font-weight: 500;
        color: var(--main-text-color);
        cursor: pointer;
        transition: all 0.2s ease;
        user-select: none;
    }

    .genre-chip:hover {
        background: var(--select-button-color);
        border-color: rgba(255, 255, 255, 0.2);
        transform: translateY(-2px);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
    }

    .hub-hint-box {
        background: var(--alt-background-color);
        border: 1px dashed rgba(255, 255, 255, 0.1);
        border-radius: 16px;
        padding: 32px 24px;
        align-items: center;
        text-align: center;
        gap: 8px;
        margin-top: 10px;
    }

    .hub-hint-icon {
        font-size: 28px;
        margin-bottom: 4px;
        opacity: 0.8;
    }

    .hub-hint-title {
        font-size: 16px;
        font-weight: 600;
        color: var(--main-text-color);
    }

    .hub-hint-desc {
        font-size: 13px;
        color: var(--third-text-color);
        max-width: 440px;
        line-height: 1.45;
    }

    /* Modern Franchise Banner */
    .franchise-banner {
        margin: 10px 24px 20px 24px;
        background: var(--alt-background-color);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 18px;
        padding: 16px 24px;
        align-items: center;
        gap: 24px;
        cursor: pointer;
        transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.25);
    }

    .franchise-banner:hover {
        background: var(--select-button-color);
        border-color: rgba(255, 255, 255, 0.18);
        transform: translateY(-2px);
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35);
    }

    .franchise-posters-stack {
        position: relative;
        width: 140px;
        height: 110px;
        flex-shrink: 0;
        align-items: center;
    }

    .franchise-poster {
        width: 70px;
        height: 100px;
        border-radius: 8px;
        object-fit: cover;
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.5);
        position: absolute;
        transition: transform 0.25s ease;
    }

    .poster-0 {
        left: 0;
        z-index: 3;
        transform: rotate(-6deg);
    }

    .poster-1 {
        left: 32px;
        z-index: 2;
        transform: scale(0.95);
    }

    .poster-2 {
        left: 64px;
        z-index: 1;
        transform: rotate(6deg) scale(0.9);
    }

    .franchise-banner:hover .poster-0 {
        transform: rotate(-10deg) translateX(-4px);
    }

    .franchise-banner:hover .poster-2 {
        transform: rotate(10deg) translateX(4px);
    }

    .franchise-info {
        flex: 1;
        min-width: 0;
        gap: 6px;
    }

    .franchise-badge-row {
        gap: 8px;
        align-items: center;
    }

    .franchise-badge {
        font-size: 11px;
        font-weight: 700;
        background: rgba(255, 152, 0, 0.18);
        color: #FFB74D;
        border: 1px solid rgba(255, 152, 0, 0.3);
        border-radius: 6px;
        padding: 2px 8px;
        letter-spacing: 0.5px;
    }

    .franchise-count {
        font-size: 12px;
        color: var(--third-text-color);
    }

    .franchise-title {
        font-size: 18px;
        font-weight: 700;
        color: var(--main-text-color);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .franchise-description {
        font-size: 12px;
        color: var(--third-text-color);
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
        line-height: 1.4;
    }

    .franchise-action {
        flex-shrink: 0;
    }

    .franchise-action-btn {
        font-size: 13px;
        font-weight: 600;
        color: var(--main-text-color);
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 10px;
        padding: 8px 14px;
        transition: all 0.2s ease;
    }

    .franchise-banner:hover .franchise-action-btn {
        background: #ffffff;
        color: #121212;
        border-color: #ffffff;
        box-shadow: 0 4px 14px rgba(255, 255, 255, 0.25);
    }

    /* Results Header & Grid */
    .results-header-row {
        justify-content: space-between;
        align-items: center;
        padding: 6px 24px 0 24px;
    }

    .results-heading {
        font-size: 16px;
        font-weight: 600;
        color: var(--main-text-color);
        letter-spacing: -0.2px;
    }

    .results-heading-group {
        align-items: center;
        gap: 10px;
    }

    .genre-title-highlight {
        color: #64B5F6;
        text-transform: capitalize;
    }

    .genre-badge-indicator {
        font-size: 11px;
        font-weight: 700;
        background: rgba(100, 181, 246, 0.16);
        color: #90CAF9;
        border: 1px solid rgba(100, 181, 246, 0.28);
        border-radius: 6px;
        padding: 2px 8px;
        letter-spacing: 0.4px;
        text-transform: uppercase;
    }

    .results-header-actions {
        align-items: center;
        gap: 14px;
    }

    .switch-search-mode-btn {
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 14px;
        padding: 4px 12px;
        font-size: 12px;
        font-weight: 500;
        color: var(--main-text-color);
        cursor: pointer;
        transition: all 0.2s ease;
        display: flex;
        align-items: center;
        gap: 6px;
    }

    .switch-search-mode-btn:hover {
        background: rgba(255, 255, 255, 0.14);
        border-color: rgba(255, 255, 255, 0.22);
        transform: translateY(-1px);
    }

    .results-counter {
        font-size: 13px;
        color: var(--third-text-color);
    }

    .counter-val {
        color: var(--main-text-color);
    }

    .cards-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
        gap: 20px;
        padding: 16px 24px 32px 24px;
        box-sizing: border-box;
    }

    /* Loading & Empty States */
    .search-loading-state {
        padding: 80px 0;
        align-items: center;
        justify-content: center;
        width: 100%;
    }

    .no-results-state {
        padding: 70px 24px;
        align-items: center;
        justify-content: center;
        text-align: center;
        gap: 8px;
    }

    .no-results-icon {
        font-size: 42px;
        margin-bottom: 6px;
        opacity: 0.85;
    }

    .no-results-title {
        font-size: 18px;
        font-weight: 600;
        color: var(--main-text-color);
    }

    .no-results-desc {
        font-size: 13px;
        color: var(--third-text-color);
        max-width: 420px;
        line-height: 1.45;
    }

    .retry-btn {
        margin-top: 10px;
        background: var(--select-button-color);
        border: 1px solid rgba(255, 255, 255, 0.12);
        color: var(--main-text-color);
        border-radius: 10px;
        padding: 8px 18px;
        font-size: 13px;
        font-weight: 500;
        cursor: pointer;
        transition: all 0.2s ease;
    }

    .retry-btn:hover {
        background: rgba(255, 255, 255, 0.2);
    }
</style>


