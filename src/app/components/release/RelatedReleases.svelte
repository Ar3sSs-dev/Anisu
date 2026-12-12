<script>
    export let release;

    import RelatedAnimeItem from "../elements/RelatedAnimeItem.svelte";
    import { createEventDispatcher } from "svelte";

    const dispatch = createEventDispatcher();

    let isExpanded = false;
    let isLoading = false;
    let allReleases = null;
    let loadError = false;
    let prevReleaseId = null;

    $: franchiseReleases = release?.related_releases || [];
    $: totalCount = Math.max(release?.related_count || 0, franchiseReleases.length);

    // Интеллектуальный расчет веса хронологии
    function getChronologyWeight(item) {
        if (!item) return { year: 9999, season: 999, id: 0 };

        // Реальный год выпуска: если год указан (> 1950), берем его. Если нет/0 — будущий анонс (9999)
        const parsedYear = Number(item.year);
        const year = parsedYear && parsedYear > 1950 ? parsedYear : 9999;

        // Номер сезона/части из названия (например «Звёздное дитя 4: Финал» -> 4)
        const title = (item.title_ru || item.title || "").trim();
        let season = 1;

        const seasonMatch =
            title.match(/(?:сезон|season|часть|part)\s*(\d+)/i) ||
            title.match(/[\s\-_](\d+)(?:\s*:\s*|\s+|$)/i);

        if (seasonMatch && seasonMatch[1]) {
            const parsed = parseInt(seasonMatch[1], 10);
            if (!isNaN(parsed) && parsed > 0 && parsed < 100) {
                season = parsed;
            }
        } else if (/финал|final/i.test(title)) {
            season = 99;
        }

        return {
            year,
            season,
            id: Number(item.id) || 0,
        };
    }

    // Сортировка по хронологии
    function sortByChronology(list) {
        return [...list].sort((a, b) => {
            const wA = getChronologyWeight(a);
            const wB = getChronologyWeight(b);

            // 1. Если у обоих релизов есть реальные разные годы — сортируем строго по годам
            if (wA.year !== 9999 && wB.year !== 9999 && wA.year !== wB.year) {
                return wA.year - wB.year;
            }

            // 2. Если годы одинаковые или один из них анонс без года — сортируем по номеру сезона
            if (wA.season !== wB.season) {
                return wA.season - wB.season;
            }

            // 3. Если сезоны равны, проверяем год (известный год идет перед 9999)
            if (wA.year !== wB.year) {
                return wA.year - wB.year;
            }

            // 4. Иначе по id
            return wA.id - wB.id;
        });
    }

    // Исходный список (гарантируем наличие текущего релиза в таймлайне)
    $: initialReleases = (() => {
        const list = [...franchiseReleases];
        if (release && release.id && !list.some((r) => r.id === release.id)) {
            list.push(release);
        }
        return sortByChronology(list);
    })();

    // Сброс состояния при переходе на другой релиз
    $: if (release && release.id !== prevReleaseId) {
        prevReleaseId = release.id;
        isExpanded = false;
        allReleases = null;
        loadError = false;
    }

    async function toggleExpand() {
        if (isExpanded) {
            isExpanded = false;
            return;
        }

        if (allReleases && allReleases.length > 0) {
            isExpanded = true;
            return;
        }

        const relatedId =
            release?.related?.id ||
            release?.related_id ||
            (typeof release?.related === "number" ? release.related : release?.id);

        if (
            !relatedId ||
            typeof anixApi === "undefined" ||
            !anixApi.release?.getRelatedReleases
        ) {
            isExpanded = true;
            return;
        }

        isLoading = true;
        loadError = false;

        try {
            let page = 0;
            let fetchedList = [];
            let totalPages = 1;

            const firstRes = await anixApi.release.getRelatedReleases(relatedId, page);
            if (firstRes && Array.isArray(firstRes.content)) {
                fetchedList = fetchedList.concat(firstRes.content);
                totalPages = firstRes.total_pages || firstRes.totalPages || 1;
            }

            while (page + 1 < totalPages && page < 5) {
                page++;
                const nextRes = await anixApi.release.getRelatedReleases(relatedId, page);
                if (nextRes && Array.isArray(nextRes.content)) {
                    fetchedList = fetchedList.concat(nextRes.content);
                } else {
                    break;
                }
            }

            const map = new Map();
            for (const r of initialReleases) {
                if (r && r.id) map.set(r.id, r);
            }
            for (const r of fetchedList) {
                if (r && r.id) {
                    const existing = map.get(r.id) || {};
                    map.set(r.id, { ...existing, ...r });
                }
            }
            if (release && release.id && !map.has(release.id)) {
                map.set(release.id, release);
            }

            allReleases = sortByChronology(Array.from(map.values()));
            isExpanded = true;
        } catch (err) {
            console.error("Ошибка загрузки связанной хронологии:", err);
            loadError = true;
            isExpanded = true;
        } finally {
            isLoading = false;
        }
    }

    $: displayReleases =
        isExpanded && allReleases && allReleases.length > 0
            ? allReleases
            : initialReleases;

    $: displayedCount = displayReleases.length;
    $: actualTotalCount = Math.max(
        totalCount,
        allReleases ? allReleases.length : 0,
        displayedCount,
    );
    $: remainingCount = Math.max(0, actualTotalCount - displayedCount);
    $: canExpand =
        actualTotalCount > initialReleases.length ||
        (allReleases && allReleases.length > initialReleases.length);
</script>

<div class="related-releases flex-column">
    <div class="related-releases-header flex-row justify-between align-center">
        <div class="related-title-group flex-row align-center">
            <span class="related-header-title">Франшиза и хронология</span>
            <span class="count-badge">
                {#if isExpanded}
                    {displayedCount} из {actualTotalCount}
                {:else}
                    {actualTotalCount}
                {/if}
            </span>
        </div>
        {#if isExpanded}
            <button
                class="header-collapse-btn"
                onclick={toggleExpand}
                title="Свернуть хронологию"
            >
                <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                >
                    <polyline points="18 15 12 9 6 15"></polyline>
                </svg>
            </button>
        {/if}
    </div>

    <div class="timeline-container flex-column">
        {#each displayReleases as rr, index (rr.id || index)}
            <div class="timeline-row" class:current={rr.id === release.id}>
                <div class="timeline-rail">
                    {#if index < displayReleases.length - 1}
                        <div class="timeline-line"></div>
                    {/if}
                    <div class="timeline-node">
                        {index + 1}
                    </div>
                </div>
                <div class="timeline-card-wrapper">
                    <RelatedAnimeItem
                        anime={rr}
                        currentRelease={rr.id === release.id}
                    />
                </div>
            </div>
        {/each}
    </div>

    {#if canExpand}
        <button
            class="toggle-expand-btn"
            class:expanded={isExpanded}
            class:loading={isLoading}
            disabled={isLoading}
            onclick={toggleExpand}
        >
            {#if isLoading}
                <span class="btn-spinner"></span>
                <span>Загрузка всей хронологии...</span>
            {:else if isExpanded}
                <span>Свернуть хронологию</span>
                <svg
                    class="btn-chevron"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                >
                    <polyline points="18 15 12 9 6 15"></polyline>
                </svg>
            {:else}
                <span>Показать ещё {remainingCount > 0 ? remainingCount : actualTotalCount}</span>
                <svg
                    class="btn-chevron"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                >
                    <polyline points="6 9 12 15 18 9"></polyline>
                </svg>
            {/if}
        </button>
    {/if}
</div>

<style>
    .related-releases {
        margin-top: 16px;
        font-size: 17px;
        font-weight: 700;
        color: var(--main-text-color);
        background: var(--bg-secondary, #23201d);
        border-radius: var(--radius-md, 14px);
        padding: 16px;
        border: 1px solid var(--border-subtle, rgba(255, 255, 255, 0.06));
        box-sizing: border-box;
    }

    .related-releases-header {
        margin-bottom: 16px;
        display: flex;
        flex-direction: row;
        justify-content: space-between;
        align-items: center;
    }

    .related-title-group {
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: 8px;
    }

    .related-header-title {
        font-size: 18px;
        font-weight: 700;
        color: var(--main-text-color, #ffffff);
        letter-spacing: -0.2px;
        text-transform: none;
        margin: 0;
    }

    .count-badge {
        font-size: 11px;
        font-weight: 700;
        background: var(--bg-tertiary, #2e2a26);
        color: var(--accent-primary, #ff6b4a);
        padding: 2px 8px;
        border-radius: 12px;
        line-height: 1.3;
        border: 1px solid rgba(255, 107, 74, 0.2);
    }

    .header-collapse-btn {
        width: 26px;
        height: 26px;
        border-radius: 8px;
        background: var(--bg-tertiary, #2e2a26);
        border: 1px solid var(--border-subtle, rgba(255, 255, 255, 0.08));
        color: var(--secondary-text-color, #a8a29e);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: all 0.18s ease;
        padding: 0;
    }

    .header-collapse-btn:hover {
        color: var(--main-text-color);
        border-color: rgba(255, 255, 255, 0.2);
        background: rgba(255, 255, 255, 0.08);
    }

    .timeline-container {
        display: flex;
        flex-direction: column;
        position: relative;
    }

    .timeline-row {
        display: flex;
        flex-direction: row;
        align-items: stretch;
        position: relative;
        gap: 14px;
        animation: fadeInRow 0.22s cubic-bezier(0.16, 1, 0.3, 1) backwards;
    }

    @keyframes fadeInRow {
        from {
            opacity: 0;
            transform: translateY(6px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }

    .timeline-rail {
        width: 28px;
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        flex-shrink: 0;
    }

    .timeline-node {
        width: 26px;
        height: 26px;
        min-width: 26px;
        min-height: 26px;
        border-radius: 50%;
        background: var(--bg-tertiary, #2b2824);
        border: 2px solid rgba(255, 255, 255, 0.18);
        color: #b0aba6;
        font-size: 11px;
        font-weight: 700;
        display: flex;
        justify-content: center;
        align-items: center;
        text-align: center;
        line-height: 1;
        margin-top: 14px;
        z-index: 2;
        box-sizing: border-box;
        transition: all 0.2s ease;
    }

    .timeline-row.current .timeline-node {
        background: var(--accent-primary, #ff6b4a);
        border-color: #ffffff;
        color: #ffffff;
        box-shadow: 0 0 12px rgba(255, 107, 74, 0.55);
    }

    .timeline-line {
        position: absolute;
        top: 27px;
        bottom: -14px;
        left: 50%;
        transform: translateX(-50%);
        width: 2px;
        background: rgba(255, 255, 255, 0.12);
        z-index: 1;
    }

    .timeline-row.current .timeline-line {
        background: linear-gradient(
            to bottom,
            rgba(255, 107, 74, 0.8),
            rgba(255, 255, 255, 0.12)
        );
    }

    .timeline-card-wrapper {
        flex-grow: 1;
        min-width: 0;
    }

    .toggle-expand-btn {
        margin-top: 10px;
        width: 100%;
        height: 40px;
        background: var(--bg-tertiary, #2e2a26);
        border: 1px solid var(--border-subtle, rgba(255, 255, 255, 0.08));
        border-radius: 10px;
        color: var(--main-text-color);
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
        display: flex;
        justify-content: center;
        align-items: center;
        gap: 8px;
        transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        padding: 0 14px;
        box-sizing: border-box;
    }

    .toggle-expand-btn:hover:not(:disabled) {
        background: rgba(255, 107, 74, 0.12);
        color: var(--accent-primary, #ff6b4a);
        border-color: rgba(255, 107, 74, 0.35);
        box-shadow: 0 4px 12px rgba(255, 107, 74, 0.15);
    }

    .toggle-expand-btn.expanded {
        background: rgba(255, 255, 255, 0.04);
        border-color: rgba(255, 255, 255, 0.12);
    }

    .toggle-expand-btn:disabled {
        opacity: 0.75;
        cursor: wait;
    }

    .btn-chevron {
        transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    }

    .btn-spinner {
        width: 14px;
        height: 14px;
        border: 2px solid rgba(255, 255, 255, 0.2);
        border-top-color: var(--accent-primary, #ff6b4a);
        border-radius: 50%;
        animation: spin 0.7s linear infinite;
    }

    @keyframes spin {
        to {
            transform: rotate(360deg);
        }
    }
</style>