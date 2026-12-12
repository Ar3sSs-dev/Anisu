<script>
    import Preloader from "../components/gui/Preloader.svelte";
    import AnimeColumnCard from "../components/elements/AnimeColumnCard.svelte";
    import ViewAllButton from "../components/buttons/ViewAllButton.svelte";
    import CommentOutOfRelesaeItem from "../components/elements/CommentOutOfRelesaeItem.svelte";
    import BaseModal from "../components/modal/BaseModal.svelte";
    import WatchingModal from "../components/discover/WatchingModal.svelte";
    import MetaInfo from "../components/gui/MetaInfo.svelte";
    import utils from "../utils";
    import { pageCache } from "../components/stores/pageCache.js";
    import { get } from "svelte/store";
    import { onMount, onDestroy } from "svelte";

    // Data fetching
    async function getDiscover() {
        return {
            interesting: await anixApi.discover.getInteresting(),
            discussing: await anixApi.discover.getDiscussing(),
            comments: await anixApi.discover.getComments(),
            watching: await anixApi.discover.getWatching(0),
            recomendations: await anixApi.discover.getRecommendations(0),
            collections: await anixApi.collection.all(0, null, {
                queryParams: { previous_page: -1, where: 2, sort: 4 },
            }),
        };
    }

    let discoverData = null;
    let firstData;

    function saveCache() {
        pageCache.update(cache => {
            if (discoverData) cache["Discover"] = discoverData;
            if (scheduleData) cache["DiscoverSchedule"] = scheduleData;
            return cache;
        });
    }

    const cached = get(pageCache)["Discover"];
    if (cached) {
        firstData = Promise.resolve(cached);
        discoverData = cached;
    } else {
        firstData = getDiscover();
    }

    const cachedSchedule = get(pageCache)["DiscoverSchedule"];
    let scheduleData = cachedSchedule || null;

    $: if (firstData && typeof firstData.then === "function") {
        firstData.then(data => {
            discoverData = data;
            startHeroAutoplay();
        });
    } else if (firstData) {
        discoverData = firstData;
        startHeroAutoplay();
    }

    // Tabs: "showcase" (Витрина трендов) | "schedule" (Расписание и сезоны) | "catalog" (Все релизы)
    let activeTab = "showcase";

    // Schedule & Seasons state
    let scheduleMode = "weekdays"; // "weekdays" | "seasons"
    let isScheduleLoading = false;
    let scheduleError = null;

    const WEEKDAYS = [
        { key: "monday", label: "Пн", full: "Понедельник", dayNum: 1 },
        { key: "tuesday", label: "Вт", full: "Вторник", dayNum: 2 },
        { key: "wednesday", label: "Ср", full: "Среда", dayNum: 3 },
        { key: "thursday", label: "Чт", full: "Четверг", dayNum: 4 },
        { key: "friday", label: "Пт", full: "Пятница", dayNum: 5 },
        { key: "saturday", label: "Сб", full: "Суббота", dayNum: 6 },
        { key: "sunday", label: "Вс", full: "Воскресенье", dayNum: 0 },
    ];

    const todayDayNum = new Date().getDay();
    const todayWeekday = WEEKDAYS.find(w => w.dayNum === todayDayNum)?.key || "monday";
    let selectedDay = todayWeekday;

    async function loadSchedule() {
        if (scheduleData) return;
        isScheduleLoading = true;
        scheduleError = null;
        try {
            const res = typeof anixApi.getSchedule === "function"
                ? await anixApi.getSchedule()
                : await anixApi.client.call({ path: "/schedule" });
            scheduleData = res;
        } catch (err) {
            console.error("Error loading schedule:", err);
            scheduleError = err?.message || "Не удалось загрузить расписание.";
        } finally {
            isScheduleLoading = false;
        }
    }

    // Seasons submode state
    const SEASONS = [
        { id: 1, label: "Зима", icon: "❄️" },
        { id: 2, label: "Весна", icon: "🌸" },
        { id: 3, label: "Лето", icon: "☀️" },
        { id: 4, label: "Осень", icon: "🍂" },
    ];

    function getCurrentSeasonInfo() {
        const now = new Date();
        const month = now.getMonth() + 1;
        const year = now.getFullYear();
        let seasonId = 3;
        if (month === 12 || month === 1 || month === 2) seasonId = 1;
        else if (month >= 3 && month <= 5) seasonId = 2;
        else if (month >= 6 && month <= 8) seasonId = 3;
        else if (month >= 9 && month <= 11) seasonId = 4;
        return { seasonId, year };
    }

    const curSeason = getCurrentSeasonInfo();
    let selectedSeason = curSeason.seasonId;
    let selectedYear = curSeason.year;
    let seasonOnlyAiring = false;

    const YEAR_OPTIONS = [2026, 2025, 2024, 2023, 2022, 2021, 2020];

    let seasonReleases = [];
    let seasonPage = 0;
    let isSeasonLoading = false;
    let seasonHasMore = true;

    async function loadSeasonReleases(reset = false) {
        if (reset) {
            seasonPage = 0;
            seasonReleases = [];
            seasonHasMore = true;
        }
        if (isSeasonLoading || (!seasonHasMore && !reset)) return;
        isSeasonLoading = true;

        const filterObj = {
            season: selectedSeason,
            start_year: selectedYear,
            end_year: selectedYear,
            sort: 3,
        };
        if (seasonOnlyAiring) {
            filterObj.status_id = 2;
        }

        try {
            const res = await anixApi.release.filter(seasonPage, filterObj, true);
            const content = res.content || [];
            if (content.length === 0) {
                seasonHasMore = false;
            } else {
                seasonReleases = reset ? content : [...seasonReleases, ...content];
                seasonPage++;
                if (content.length < 20) {
                    seasonHasMore = false;
                }
            }
        } catch (err) {
            console.error("Error loading season releases:", err);
        } finally {
            isSeasonLoading = false;
        }
    }

    function switchScheduleMode(mode) {
        scheduleMode = mode;
        if (mode === "seasons" && seasonReleases.length === 0) {
            loadSeasonReleases(true);
        }
    }

    function handleSeasonSelect(seasonId) {
        if (selectedSeason === seasonId) return;
        selectedSeason = seasonId;
        loadSeasonReleases(true);
    }

    function handleYearSelect(year) {
        if (selectedYear === year) return;
        selectedYear = year;
        loadSeasonReleases(true);
    }

    // Hero banner slider state
    let heroIndex = 0;
    let heroAutoplayTimer = null;
    let isHeroPaused = false;

    function startHeroAutoplay() {
        stopHeroAutoplay();
        heroAutoplayTimer = setInterval(() => {
            if (!isHeroPaused && discoverData?.interesting?.content?.length) {
                heroIndex = (heroIndex + 1) % discoverData.interesting.content.length;
            }
        }, 6500);
    }

    function stopHeroAutoplay() {
        if (heroAutoplayTimer) {
            clearInterval(heroAutoplayTimer);
            heroAutoplayTimer = null;
        }
    }

    function nextHero() {
        if (!discoverData?.interesting?.content?.length) return;
        heroIndex = (heroIndex + 1) % discoverData.interesting.content.length;
    }

    function prevHero() {
        if (!discoverData?.interesting?.content?.length) return;
        heroIndex = (heroIndex - 1 + discoverData.interesting.content.length) % discoverData.interesting.content.length;
    }

    function goToHero(idx) {
        heroIndex = idx;
    }

    function openRelease(releaseId) {
        if (releaseId && typeof window.updateViewportComponent === "function") {
            window.updateViewportComponent(8, { id: Number(releaseId) });
        }
    }

    // Modal state for Watching
    let watchingModalShowed = false;
    let modalSubTitle = "Сейчас смотрят";

    // Horizontal rail scrolling for Watching
    let watchingRailElement;
    function scrollWatching(dir) {
        if (watchingRailElement) {
            watchingRailElement.scrollBy({ left: dir * 550, behavior: "smooth" });
        }
    }

    // Catalog tab: state & filters
    let catalogReleases = [];
    let catalogPage = 0;
    let isCatalogLoading = false;
    let catalogHasMore = true;
    let catalogSort = 3; // 3: Популярные, 0: Дата обновления, 1: Рейтинг, 2: Год
    let catalogStatus = null; // null: Все, 2: Онгоинги, 1: Завершённые
    let catalogCategory = null; // null: Все, 1: Сериалы, 2: Фильмы

    const sortOptions = [
        { label: "Популярные", value: 3 },
        { label: "По рейтингу", value: 1 },
        { label: "По дате обновления", value: 0 },
        { label: "По году", value: 2 },
    ];

    const statusOptions = [
        { label: "Все статусы", value: null },
        { label: "Выходит (онгоинг)", value: 2 },
        { label: "Завершён", value: 1 },
    ];

    const categoryOptions = [
        { label: "Все форматы", value: null },
        { label: "Сериалы", value: 1 },
        { label: "Фильмы", value: 2 },
    ];

    async function loadCatalog(reset = false) {
        if (reset) {
            catalogPage = 0;
            catalogReleases = [];
            catalogHasMore = true;
        }
        if (isCatalogLoading || (!catalogHasMore && !reset)) return;
        isCatalogLoading = true;

        const filterObj = {
            sort: catalogSort,
        };
        if (catalogStatus !== null) filterObj.status_id = catalogStatus;
        if (catalogCategory !== null) filterObj.category_id = catalogCategory;

        try {
            const res = await anixApi.release.filter(catalogPage, filterObj, true);
            const content = res.content || [];
            if (content.length === 0) {
                catalogHasMore = false;
            } else {
                catalogReleases = reset ? content : [...catalogReleases, ...content];
                catalogPage++;
                if (content.length < 20) {
                    catalogHasMore = false;
                }
            }
        } catch (e) {
            console.error("Error loading catalog releases:", e);
        } finally {
            isCatalogLoading = false;
        }
    }

    function handleSortChange(sortVal) {
        if (catalogSort === sortVal) return;
        catalogSort = sortVal;
        loadCatalog(true);
    }

    function handleStatusChange(statusVal) {
        if (catalogStatus === statusVal) return;
        catalogStatus = statusVal;
        loadCatalog(true);
    }

    function handleCategoryChange(catVal) {
        if (catalogCategory === catVal) return;
        catalogCategory = catVal;
        loadCatalog(true);
    }

    onMount(() => {
        startHeroAutoplay();
    });

    onDestroy(() => {
        stopHeroAutoplay();
        saveCache();
    });
</script>

<MetaInfo subTitle={activeTab === "showcase" ? "Каталог — Витрина" : activeTab === "schedule" ? "Календарь онгоингов" : "Каталог релизов"} />

<div class="discover-page flex-column" tabindex="-1">
    <!-- Top Nav Segmented Control -->
    <div class="discover-header-bar flex-row">
        <div class="segmented-tabs flex-row">
            <button
                class="tab-item flex-row"
                class:active={activeTab === "showcase"}
                onclick={() => (activeTab = "showcase")}
            >
                <span class="tab-icon">✨</span>
                <span class="tab-label">Витрина трендов</span>
            </button>
            <button
                class="tab-item flex-row"
                class:active={activeTab === "schedule"}
                onclick={() => {
                    activeTab = "schedule";
                    if (!scheduleData && !isScheduleLoading) {
                        loadSchedule();
                    }
                }}
            >
                <span class="tab-icon">📅</span>
                <span class="tab-label">Расписание и сезоны</span>
            </button>
            <button
                class="tab-item flex-row"
                class:active={activeTab === "catalog"}
                onclick={() => {
                    activeTab = "catalog";
                    if (catalogReleases.length === 0) {
                        loadCatalog(true);
                    }
                }}
            >
                <span class="tab-icon">📚</span>
                <span class="tab-label">Все релизы (Каталог)</span>
                {#if catalogReleases.length > 0}
                    <span class="tab-badge">{catalogReleases.length}</span>
                {/if}
            </button>
        </div>
    </div>

    {#if activeTab === "showcase"}
        <!-- Showcase View (Витрина трендов) -->
        {#await firstData}
            <div class="discover-loader flex-column">
                <Preloader />
            </div>
        {:then d}
            <!-- Hero Banner Slider -->
            {#if d.interesting?.content?.length > 0}
                {@const cur = d.interesting.content[heroIndex]}
                <div class="hero-section">
                    <div
                        class="hero-card flex-row"
                        role="region"
                        aria-label="Промо баннер"
                        onpointerenter={() => (isHeroPaused = true)}
                        onpointerleave={() => (isHeroPaused = false)}
                    >
                        <!-- Background Image with Double Gradient -->
                        <div class="hero-image-wrapper">
                            <img class="hero-image" src={cur.image} alt={cur.title} />
                            <div class="hero-gradient-overlay"></div>
                            <div class="hero-gradient-left"></div>
                        </div>

                        <!-- Left / Right Navigation Buttons -->
                        <button
                            class="hero-nav-arrow prev flex-row"
                            onclick={prevHero}
                            title="Предыдущий (‹)"
                            aria-label="Предыдущий слайд"
                        >
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                                <polyline points="15 18 9 12 15 6"></polyline>
                            </svg>
                        </button>

                        <button
                            class="hero-nav-arrow next flex-row"
                            onclick={nextHero}
                            title="Следующий (›)"
                            aria-label="Следующий слайд"
                        >
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                                <polyline points="9 18 15 12 9 6"></polyline>
                            </svg>
                        </button>

                        <!-- Content Overlay -->
                        <div class="hero-content flex-column">
                            <div class="hero-meta-row flex-row">
                                <span class="hero-trend-pill flex-row">
                                    <span class="hero-fire">🔥</span>
                                    <span>В ТРЕНДЕ</span>
                                </span>
                                <span class="hero-counter-pill">{heroIndex + 1} / {d.interesting.content.length}</span>
                            </div>

                            <h2 class="hero-title">{cur.title}</h2>

                            {#if cur.description}
                                <p class="hero-description">{cur.description}</p>
                            {/if}

                            <div class="hero-actions-row flex-row">
                                <button
                                    class="hero-action-btn primary flex-row"
                                    onclick={() => openRelease(cur.action)}
                                    title="Открыть страницу тайтла"
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                        <polygon points="5 3 19 12 5 21 5 3"></polygon>
                                    </svg>
                                    <span>Смотреть релиз</span>
                                </button>
                                <button
                                    class="hero-action-btn secondary flex-row"
                                    onclick={() => {
                                        activeTab = "catalog";
                                        if (catalogReleases.length === 0) loadCatalog(true);
                                    }}
                                    title="Перейти в полный каталог"
                                >
                                    <span>В каталог ➔</span>
                                </button>
                            </div>
                        </div>

                        <!-- Indicator Bars -->
                        <div class="hero-indicators flex-row">
                            {#each d.interesting.content.slice(0, Math.min(10, d.interesting.content.length)) as _, i}
                                <button
                                    class="hero-bar-item"
                                    class:active={i === heroIndex}
                                    onclick={() => goToHero(i)}
                                    aria-label="Слайд {i + 1}"
                                ></button>
                            {/each}
                        </div>
                    </div>
                </div>
            {/if}

            <!-- Showcase Content Body -->
            <div class="showcase-container flex-column">
                <!-- Section: Обсуждаемое сегодня -->
                {#if d.discussing?.content?.length > 0}
                    <div class="showcase-section flex-column">
                        <div class="section-header-row flex-row">
                            <div class="section-title-group flex-row">
                                <span class="section-icon">💬</span>
                                <h3 class="section-title">Обсуждаемое сегодня</h3>
                                <span class="section-count-badge">{d.discussing.content.length}</span>
                            </div>
                            <span class="section-hint">Самые активные обсуждения дня</span>
                        </div>

                        <div class="discussing-cards-grid">
                            {#each d.discussing.content as r (r.id)}
                                <div class="discussing-card-wrapper flex-column">
                                    <AnimeColumnCard anime={r} />
                                    <div class="discussing-badge flex-row">
                                        <span class="badge-icon">💬</span>
                                        <span class="badge-text">
                                            {r.comment_per_day_count} {utils.getNumericWord(r.comment_per_day_count, ['комментарий', 'комментария', 'комментариев'])}
                                        </span>
                                    </div>
                                </div>
                            {/each}
                        </div>
                    </div>
                {/if}

                <!-- Section: Сейчас смотрят -->
                {#if d.watching?.content?.length > 0}
                    <div class="showcase-section flex-column">
                        <div class="section-header-row flex-row">
                            <div class="section-title-group flex-row">
                                <span class="section-icon">👀</span>
                                <h3 class="section-title">Сейчас смотрят</h3>
                                <span class="section-count-badge">{d.watching.content.length}</span>
                            </div>

                            <div class="section-actions flex-row">
                                <button class="rail-nav-btn flex-row" onclick={() => scrollWatching(-1)} title="Прокрутить назад" aria-label="Назад">
                                    ‹
                                </button>
                                <button class="rail-nav-btn flex-row" onclick={() => scrollWatching(1)} title="Прокрутить вперёд" aria-label="Вперёд">
                                    ›
                                </button>
                                <ViewAllButton onClickCallback={() => (watchingModalShowed = true)} />
                            </div>
                        </div>

                        <div class="watching-rail-container">
                            <div class="watching-rail" bind:this={watchingRailElement}>
                                {#each d.watching.content as r (r.id)}
                                    <div class="rail-card-item">
                                        <AnimeColumnCard anime={r} />
                                    </div>
                                {/each}
                            </div>
                        </div>
                    </div>
                {/if}

                <!-- Section: Комментарии недели -->
                {#if d.comments?.content?.length > 0}
                    <div class="showcase-section flex-column">
                        <div class="section-header-row flex-row">
                            <div class="section-title-group flex-row">
                                <span class="section-icon">✨</span>
                                <h3 class="section-title">Комментарии недели</h3>
                            </div>
                        </div>

                        <div class="comments-stream flex-column">
                            {#each d.comments.content as r}
                                <div class="comment-bubble-wrapper">
                                    <CommentOutOfRelesaeItem
                                        comment={r}
                                        release={typeof r.release === "number"
                                            ? d.comments.content.find((c) => c.release?.["@id"] === r.release)?.release
                                            : null}
                                    />
                                </div>
                            {/each}
                        </div>
                    </div>
                {/if}
            </div>

            <!-- Watching Modal -->
            <BaseModal
                modalComponent={WatchingModal}
                showed={watchingModalShowed}
                modalSize={{ width: "80%", height: "90%" }}
                bind:modalTitle={modalSubTitle}
                on:closeModal={() => (watchingModalShowed = false)}
            />
        {:catch err}
            <div class="discover-error-state flex-column">
                <span class="error-icon">⚠️</span>
                <h3 class="error-title">Ошибка загрузки витрины</h3>
                <p class="error-desc">{err?.message || "Не удалось получить подборки каталога. Проверьте соединение с сетью."}</p>
                <button class="retry-btn" onclick={() => (firstData = getDiscover())}>Повторить попытку</button>
            </div>
        {/await}
    {:else if activeTab === "schedule"}
        <!-- Schedule & Seasons View (Расписание онгоингов и сезоны) -->
        <div class="schedule-tab-container flex-column">
            <!-- Schedule Control Bar: Submodes Switcher -->
            <div class="schedule-control-bar flex-row">
                <div class="schedule-mode-toggle flex-row">
                    <button
                        class="mode-btn flex-row"
                        class:active={scheduleMode === "weekdays"}
                        onclick={() => switchScheduleMode("weekdays")}
                    >
                        <span>🗓️</span>
                        <span>По дням недели</span>
                    </button>
                    <button
                        class="mode-btn flex-row"
                        class:active={scheduleMode === "seasons"}
                        onclick={() => switchScheduleMode("seasons")}
                    >
                        <span>🍂</span>
                        <span>По сезонам года</span>
                    </button>
                </div>

                {#if scheduleMode === "weekdays"}
                    <div class="schedule-hint-text">
                        <span>Расписание онгоингов Anixart</span>
                    </div>
                {/if}
            </div>

            {#if scheduleMode === "weekdays"}
                <!-- Submode 1: Weekday Buttons -->
                <div class="weekdays-nav-bar">
                    {#each WEEKDAYS as w}
                        {@const count = scheduleData ? (scheduleData[w.key]?.length || 0) : 0}
                        {@const isToday = w.key === todayWeekday}
                        <button
                            class="weekday-tab-btn flex-column"
                            class:active={selectedDay === w.key}
                            class:is-today={isToday}
                            onclick={() => (selectedDay = w.key)}
                        >
                            <span class="weekday-short">{w.label}</span>
                            <span class="weekday-full">{w.full}</span>
                            <div class="weekday-badge-row flex-row">
                                {#if isToday}
                                    <span class="today-pill">Сегодня</span>
                                {/if}
                                {#if scheduleData}
                                    <span class="count-pill">{count}</span>
                                {/if}
                            </div>
                        </button>
                    {/each}
                </div>

                <!-- Weekday Releases Content -->
                {#if isScheduleLoading && !scheduleData}
                    <div class="discover-loader flex-column">
                        <Preloader />
                    </div>
                {:else if scheduleError}
                    <div class="discover-error-state flex-column">
                        <span class="error-icon">⚠️</span>
                        <h3 class="error-title">Ошибка загрузки расписания</h3>
                        <p class="error-desc">{scheduleError}</p>
                        <button class="retry-btn" onclick={() => { scheduleData = null; loadSchedule(); }}>Повторить попытку</button>
                    </div>
                {:else if scheduleData}
                    {@const dayReleases = scheduleData[selectedDay] || []}
                    <div class="schedule-day-header flex-row">
                        <div class="day-title-group flex-row">
                            <span class="day-title-text">{WEEKDAYS.find(w => w.key === selectedDay)?.full}</span>
                            {#if selectedDay === todayWeekday}
                                <span class="today-indicator-tag">Сегодня выходят</span>
                            {/if}
                        </div>
                        <span class="day-count-label">Серий в этот день: <b>{dayReleases.length}</b></span>
                    </div>

                    {#if dayReleases.length === 0}
                        <div class="discover-error-state flex-column">
                            <span class="error-icon">🌙</span>
                            <h3 class="error-title">В этот день нет трансляций</h3>
                            <p class="error-desc">В выбранный день недели нет запланированных релизов в базе Anixart.</p>
                        </div>
                    {:else}
                        <div class="catalog-cards-grid">
                            {#each dayReleases as r (r.id)}
                                <AnimeColumnCard anime={r} />
                            {/each}
                        </div>
                    {/if}
                {/if}

            {:else}
                <!-- Submode 2: Seasons Archive & Ongoings -->
                <div class="season-filter-bar flex-column">
                    <!-- Season Chips & Year Selector -->
                    <div class="season-selector-row flex-row">
                        <span class="filter-group-label">Сезон:</span>
                        <div class="season-chips-list flex-row">
                            {#each SEASONS as s}
                                <button
                                    class="season-chip flex-row"
                                    class:active={selectedSeason === s.id}
                                    onclick={() => handleSeasonSelect(s.id)}
                                >
                                    <span class="season-chip-icon">{s.icon}</span>
                                    <span>{s.label}</span>
                                </button>
                            {/each}
                        </div>

                        <div class="year-selector-group flex-row">
                            <span class="filter-group-label">Год:</span>
                            <div class="filter-chips-list flex-row">
                                {#each YEAR_OPTIONS as y}
                                    <button
                                        class="filter-chip compact"
                                        class:active={selectedYear === y}
                                        onclick={() => handleYearSelect(y)}
                                    >
                                        {y}
                                    </button>
                                {/each}
                            </div>
                        </div>
                    </div>

                    <!-- Filter Ongoing Toggle -->
                    <div class="season-toggle-row flex-row">
                        <label class="ongoing-toggle-label flex-row">
                            <input
                                type="checkbox"
                                bind:checked={seasonOnlyAiring}
                                onchange={() => loadSeasonReleases(true)}
                            />
                            <span>Только онгоинги (выходит сейчас)</span>
                        </label>
                    </div>
                </div>

                <!-- Season Releases Content -->
                {#if isSeasonLoading && seasonReleases.length === 0}
                    <div class="discover-loader flex-column">
                        <Preloader />
                    </div>
                {:else if seasonReleases.length === 0}
                    <div class="discover-error-state flex-column">
                        <span class="error-icon">🍃</span>
                        <h3 class="error-title">Релизы этого сезона не найдены</h3>
                        <p class="error-desc">Попробуйте выбрать другой сезон или год.</p>
                        <button class="retry-btn" onclick={() => { selectedSeason = 3; selectedYear = 2026; seasonOnlyAiring = false; loadSeasonReleases(true); }}>
                            Сбросить к текущему сезону
                        </button>
                    </div>
                {:else}
                    <div class="catalog-results-header flex-row">
                        <span class="catalog-counter-text">
                            Релизов сезона ({SEASONS.find(s => s.id === selectedSeason)?.label} {selectedYear}): <b>{seasonReleases.length}</b>
                        </span>
                    </div>

                    <div class="catalog-cards-grid">
                        {#each seasonReleases as r (r.id)}
                            <AnimeColumnCard anime={r} />
                        {/each}
                    </div>

                    <!-- Load more button for season -->
                    {#if seasonHasMore}
                        <div class="catalog-load-more-row flex-row">
                            <button
                                class="load-more-btn flex-row"
                                disabled={isSeasonLoading}
                                onclick={() => loadSeasonReleases(false)}
                            >
                                {#if isSeasonLoading}
                                    <span class="btn-spinner"></span>
                                    <span>Загрузка...</span>
                                {:else}
                                    <span>Загрузить ещё 25 релизов</span>
                                {/if}
                            </button>
                        </div>
                    {/if}
                {/if}
            {/if}
        </div>
    {:else}
        <!-- Catalog Tab (Все релизы с фильтрами) -->
        <div class="catalog-tab-container flex-column">
            <!-- Filter Bar Capsule -->
            <div class="catalog-filters-bar flex-column">
                <!-- Row 1: Сортировка -->
                <div class="filter-group-row flex-row">
                    <span class="filter-group-label">Сортировка:</span>
                    <div class="filter-chips-list flex-row">
                        {#each sortOptions as opt}
                            <button
                                class="filter-chip"
                                class:active={catalogSort === opt.value}
                                onclick={() => handleSortChange(opt.value)}
                            >
                                {opt.label}
                            </button>
                        {/each}
                    </div>
                </div>

                <!-- Row 2: Статус & Формат -->
                <div class="filter-sub-row flex-row">
                    <div class="filter-group-inline flex-row">
                        <span class="filter-group-label">Статус:</span>
                        <div class="filter-chips-list flex-row">
                            {#each statusOptions as opt}
                                <button
                                    class="filter-chip compact"
                                    class:active={catalogStatus === opt.value}
                                    onclick={() => handleStatusChange(opt.value)}
                                >
                                    {opt.label}
                                </button>
                            {/each}
                        </div>
                    </div>

                    <div class="filter-group-inline flex-row">
                        <span class="filter-group-label">Формат:</span>
                        <div class="filter-chips-list flex-row">
                            {#each categoryOptions as opt}
                                <button
                                    class="filter-chip compact"
                                    class:active={catalogCategory === opt.value}
                                    onclick={() => handleCategoryChange(opt.value)}
                                >
                                    {opt.label}
                                </button>
                            {/each}
                        </div>
                    </div>
                </div>
            </div>

            <!-- Releases Grid -->
            {#if isCatalogLoading && catalogReleases.length === 0}
                <div class="discover-loader flex-column">
                    <Preloader />
                </div>
            {:else if catalogReleases.length === 0}
                <div class="discover-error-state flex-column">
                    <span class="error-icon">🍃</span>
                    <h3 class="error-title">Релизы не найдены</h3>
                    <p class="error-desc">По выбранным критериям фильтрации ничего не найдено. Попробуйте сбросить фильтры.</p>
                    <button class="retry-btn" onclick={() => { catalogStatus = null; catalogCategory = null; catalogSort = 3; loadCatalog(true); }}>
                        Сбросить фильтры
                    </button>
                </div>
            {:else}
                <div class="catalog-results-header flex-row">
                    <span class="catalog-counter-text">Загружено релизов: <b>{catalogReleases.length}</b></span>
                </div>

                <div class="catalog-cards-grid">
                    {#each catalogReleases as r (r.id)}
                        <AnimeColumnCard anime={r} />
                    {/each}
                </div>

                <!-- Load More Button -->
                {#if catalogHasMore}
                    <div class="catalog-load-more-row flex-row">
                        <button
                            class="load-more-btn flex-row"
                            disabled={isCatalogLoading}
                            onclick={() => loadCatalog(false)}
                        >
                            {#if isCatalogLoading}
                                <span class="btn-spinner"></span>
                                <span>Загрузка...</span>
                            {:else}
                                <span>Загрузить ещё 25 релизов</span>
                            {/if}
                        </button>
                    </div>
                {/if}
            {/if}
        </div>
    {/if}
</div>

<style>
    .discover-page {
        width: 100%;
        height: 100%;
        overflow-y: auto;
        box-sizing: border-box;
        padding-bottom: 40px;
    }

    /* Top Segmented Tabs */
    .discover-header-bar {
        position: sticky;
        top: 0;
        z-index: 40;
        padding: 16px 24px 12px 24px;
        justify-content: center;
        background: linear-gradient(180deg, var(--background-color) 70%, transparent 100%);
    }

    .segmented-tabs {
        background: var(--alt-background-color);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 24px;
        padding: 4px;
        gap: 4px;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
    }

    .tab-item {
        background: transparent;
        border: none;
        color: var(--third-text-color);
        padding: 8px 18px;
        border-radius: 20px;
        font-size: 13px;
        font-weight: 600;
        align-items: center;
        gap: 8px;
        cursor: pointer;
        transition: all 0.22s cubic-bezier(0.16, 1, 0.3, 1);
        user-select: none;
    }

    .tab-item:hover {
        color: var(--main-text-color);
        background: rgba(255, 255, 255, 0.05);
    }

    .tab-item.active {
        background: var(--select-button-color);
        color: var(--main-text-color);
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.25);
    }

    .tab-badge {
        font-size: 11px;
        background: rgba(255, 255, 255, 0.15);
        color: var(--main-text-color);
        padding: 1px 6px;
        border-radius: 10px;
    }

    /* Hero Banner Slider */
    .hero-section {
        width: 100%;
        padding: 0 24px;
        box-sizing: border-box;
        margin-top: 6px;
    }

    .hero-card {
        position: relative;
        width: 100%;
        max-width: 1540px;
        margin: 0 auto;
        height: 380px;
        border-radius: 24px;
        overflow: hidden;
        box-shadow: 0 16px 36px rgba(0, 0, 0, 0.45);
        border: 1px solid rgba(255, 255, 255, 0.08);
        align-items: flex-end;
    }

    .hero-image-wrapper {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        z-index: 1;
    }

    .hero-image {
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: center 25%;
        filter: brightness(0.92);
        transition: transform 0.6s cubic-bezier(0.16, 1, 0.3, 1);
    }

    .hero-card:hover .hero-image {
        transform: scale(1.02);
    }

    .hero-gradient-overlay {
        position: absolute;
        inset: 0;
        background: linear-gradient(0deg, rgba(14, 14, 16, 0.96) 0%, rgba(14, 14, 16, 0.5) 45%, transparent 100%);
    }

    .hero-gradient-left {
        position: absolute;
        inset: 0;
        background: linear-gradient(90deg, rgba(14, 14, 16, 0.88) 0%, rgba(14, 14, 16, 0.4) 50%, transparent 100%);
    }

    /* Hero Nav Arrows */
    .hero-nav-arrow {
        position: absolute;
        top: 50%;
        transform: translateY(-50%);
        z-index: 20;
        width: 42px;
        height: 42px;
        border-radius: 50%;
        background: rgba(18, 18, 24, 0.65);
        border: 1px solid rgba(255, 255, 255, 0.16);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        color: #ffffff;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        opacity: 0.7;
        transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    }

    .hero-card:hover .hero-nav-arrow {
        opacity: 1;
    }

    .hero-nav-arrow:hover {
        background: #ffffff;
        color: #121214;
        border-color: #ffffff;
        transform: translateY(-50%) scale(1.08);
        box-shadow: 0 4px 20px rgba(255, 255, 255, 0.3);
    }

    .hero-nav-arrow.prev {
        left: 22px;
    }

    .hero-nav-arrow.next {
        right: 22px;
    }

    /* Hero Content */
    .hero-content {
        position: relative;
        z-index: 10;
        padding: 36px 40px 36px 88px;
        max-width: 720px;
        gap: 12px;
    }

    .hero-meta-row {
        align-items: center;
        gap: 10px;
    }

    .hero-trend-pill {
        background: rgba(255, 87, 34, 0.22);
        color: #ff8a65;
        border: 1px solid rgba(255, 87, 34, 0.4);
        padding: 3px 10px;
        border-radius: 8px;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.6px;
        align-items: center;
        gap: 5px;
    }

    .hero-counter-pill {
        font-size: 12px;
        color: var(--third-text-color);
        font-weight: 600;
    }

    .hero-title {
        margin: 0;
        font-size: 30px;
        font-weight: 800;
        color: #ffffff;
        letter-spacing: -0.5px;
        line-height: 1.25;
        text-shadow: 0 2px 14px rgba(0, 0, 0, 0.7);
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
    }

    .hero-description {
        margin: 0;
        font-size: 14px;
        color: #cccccc;
        line-height: 1.5;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
        text-shadow: 0 1px 8px rgba(0, 0, 0, 0.6);
    }

    .hero-actions-row {
        margin-top: 6px;
        gap: 12px;
        align-items: center;
    }

    .hero-action-btn {
        border-radius: 12px;
        padding: 9px 20px;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        align-items: center;
        gap: 8px;
        transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        user-select: none;
    }

    .hero-action-btn.primary {
        background: #ffffff;
        color: #121214;
        border: 1px solid #ffffff;
        box-shadow: 0 4px 16px rgba(255, 255, 255, 0.25);
    }

    .hero-action-btn.primary:hover {
        background: #e6e6e6;
        transform: translateY(-2px);
        box-shadow: 0 6px 20px rgba(255, 255, 255, 0.35);
    }

    .hero-action-btn.secondary {
        background: rgba(255, 255, 255, 0.1);
        color: #ffffff;
        border: 1px solid rgba(255, 255, 255, 0.16);
        backdrop-filter: blur(12px);
    }

    .hero-action-btn.secondary:hover {
        background: rgba(255, 255, 255, 0.18);
        border-color: rgba(255, 255, 255, 0.3);
        transform: translateY(-2px);
    }

    /* Hero Indicators */
    .hero-indicators {
        position: absolute;
        bottom: 24px;
        right: 40px;
        z-index: 15;
        gap: 6px;
        align-items: center;
    }

    .hero-bar-item {
        background: rgba(255, 255, 255, 0.22);
        border: none;
        width: 20px;
        height: 4px;
        border-radius: 2px;
        cursor: pointer;
        padding: 0;
        transition: all 0.25s ease;
    }

    .hero-bar-item:hover {
        background: rgba(255, 255, 255, 0.5);
    }

    .hero-bar-item.active {
        width: 36px;
        background: #ffffff;
        box-shadow: 0 0 10px rgba(255, 255, 255, 0.6);
    }

    /* Showcase Container */
    .showcase-container {
        width: 100%;
        max-width: 1540px;
        margin: 28px auto 0 auto;
        padding: 0 24px;
        box-sizing: border-box;
        gap: 36px;
    }

    .showcase-section {
        width: 100%;
        gap: 16px;
    }

    .section-header-row {
        justify-content: space-between;
        align-items: center;
        padding: 0 4px;
    }

    .section-title-group {
        align-items: center;
        gap: 10px;
    }

    .section-icon {
        font-size: 20px;
    }

    .section-title {
        margin: 0;
        font-size: 20px;
        font-weight: 700;
        color: var(--main-text-color);
        letter-spacing: -0.3px;
    }

    .section-count-badge {
        font-size: 11px;
        font-weight: 700;
        color: var(--third-text-color);
        background: var(--alt-background-color);
        padding: 2px 7px;
        border-radius: 8px;
        border: 1px solid rgba(255, 255, 255, 0.06);
    }

    .section-hint {
        font-size: 13px;
        color: var(--third-text-color);
    }

    .section-actions {
        align-items: center;
        gap: 10px;
    }

    .rail-nav-btn {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        background: var(--alt-background-color);
        border: 1px solid rgba(255, 255, 255, 0.08);
        color: var(--main-text-color);
        font-size: 18px;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        padding-bottom: 2px;
        transition: all 0.2s ease;
    }

    .rail-nav-btn:hover {
        background: var(--select-button-color);
        border-color: rgba(255, 255, 255, 0.18);
        transform: scale(1.06);
    }

    /* Discussing Grid */
    .discussing-cards-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(185px, 1fr));
        gap: 20px;
        padding: 4px 2px 16px 2px;
    }

    .discussing-card-wrapper {
        gap: 8px;
    }

    .discussing-badge {
        background: var(--alt-background-color);
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 8px;
        padding: 4px 10px;
        align-items: center;
        gap: 6px;
        font-size: 12px;
        color: var(--main-text-color);
        width: fit-content;
    }

    .badge-icon {
        font-size: 12px;
    }

    /* Watching Rail */
    .watching-rail-container {
        position: relative;
        width: 100%;
        overflow: hidden;
    }

    .watching-rail {
        display: flex;
        gap: 20px;
        overflow-x: auto;
        padding: 6px 2px 20px 2px;
        scroll-behavior: smooth;
        scrollbar-width: none;
    }

    .watching-rail::-webkit-scrollbar {
        display: none;
    }

    .rail-card-item {
        flex: 0 0 185px;
    }

    /* Comments Stream */
    .comments-stream {
        gap: 12px;
    }

    .comment-bubble-wrapper {
        background: var(--alt-background-color);
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 14px;
        padding: 6px 12px;
        transition: all 0.2s ease;
    }

    .comment-bubble-wrapper:hover {
        border-color: rgba(255, 255, 255, 0.14);
        transform: translateX(3px);
    }

    /* Schedule & Seasons Tab */
    .schedule-tab-container {
        width: 100%;
        max-width: 1540px;
        margin: 8px auto 0 auto;
        padding: 0 24px;
        box-sizing: border-box;
        gap: 20px;
    }

    .schedule-control-bar {
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 16px;
    }

    .schedule-mode-toggle {
        background: var(--alt-background-color);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 18px;
        padding: 4px;
        gap: 4px;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
    }

    .mode-btn {
        background: transparent;
        border: none;
        color: var(--third-text-color);
        padding: 7px 16px;
        border-radius: 14px;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        align-items: center;
        gap: 6px;
        transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        user-select: none;
    }

    .mode-btn:hover {
        color: var(--main-text-color);
        background: rgba(255, 255, 255, 0.05);
    }

    .mode-btn.active {
        background: var(--select-button-color);
        color: var(--main-text-color);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25);
    }

    .schedule-hint-text {
        font-size: 13px;
        color: var(--third-text-color);
        font-weight: 500;
    }

    /* Weekdays Nav Bar */
    .weekdays-nav-bar {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        gap: 10px;
        width: 100%;
        box-sizing: border-box;
    }

    @media (max-width: 900px) {
        .weekdays-nav-bar {
            display: flex;
            overflow-x: auto;
            padding-bottom: 8px;
        }
        .weekday-tab-btn {
            min-width: 100px;
        }
    }

    .weekday-tab-btn {
        background: var(--alt-background-color);
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 18px;
        padding: 12px 8px;
        align-items: center;
        text-align: center;
        cursor: pointer;
        gap: 3px;
        transition: all 0.22s cubic-bezier(0.16, 1, 0.3, 1);
        position: relative;
        user-select: none;
    }

    .weekday-tab-btn:hover {
        border-color: rgba(255, 255, 255, 0.16);
        background: rgba(255, 255, 255, 0.06);
        transform: translateY(-2px);
    }

    .weekday-tab-btn.active {
        background: var(--select-button-color);
        border-color: rgba(255, 255, 255, 0.25);
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
    }

    .weekday-tab-btn.is-today {
        border-color: rgba(255, 82, 82, 0.5);
    }

    .weekday-short {
        font-size: 15px;
        font-weight: 700;
        color: var(--main-text-color);
    }

    .weekday-full {
        font-size: 11px;
        color: var(--third-text-color);
    }

    .weekday-tab-btn.active .weekday-full {
        color: rgba(255, 255, 255, 0.85);
    }

    .weekday-badge-row {
        gap: 4px;
        align-items: center;
        margin-top: 4px;
    }

    .today-pill {
        font-size: 10px;
        font-weight: 700;
        text-transform: uppercase;
        background: #e50914;
        color: #ffffff;
        padding: 2px 6px;
        border-radius: 6px;
        letter-spacing: 0.3px;
    }

    .count-pill {
        font-size: 11px;
        font-weight: 600;
        background: rgba(255, 255, 255, 0.12);
        color: var(--main-text-color);
        padding: 1px 6px;
        border-radius: 8px;
    }

    .schedule-day-header {
        justify-content: space-between;
        align-items: center;
        padding: 0 4px 6px 4px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    }

    .day-title-group {
        align-items: center;
        gap: 12px;
    }

    .day-title-text {
        font-size: 20px;
        font-weight: 700;
        color: var(--main-text-color);
    }

    .today-indicator-tag {
        font-size: 11px;
        font-weight: 600;
        background: rgba(229, 9, 20, 0.18);
        color: #ff5252;
        border: 1px solid rgba(229, 9, 20, 0.35);
        padding: 3px 9px;
        border-radius: 10px;
    }

    .day-count-label {
        font-size: 13px;
        color: var(--third-text-color);
    }

    .day-count-label b {
        color: var(--main-text-color);
    }

    /* Seasons Filter Bar */
    .season-filter-bar {
        background: var(--alt-background-color);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 20px;
        padding: 16px 20px;
        gap: 14px;
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.2);
    }

    .season-selector-row {
        align-items: center;
        gap: 16px;
        flex-wrap: wrap;
    }

    .season-chips-list {
        gap: 8px;
        align-items: center;
    }

    .season-chip {
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid rgba(255, 255, 255, 0.08);
        color: var(--third-text-color);
        border-radius: 12px;
        padding: 6px 14px;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        align-items: center;
        gap: 6px;
        transition: all 0.18s ease;
        user-select: none;
    }

    .season-chip:hover {
        color: var(--main-text-color);
        background: rgba(255, 255, 255, 0.09);
        border-color: rgba(255, 255, 255, 0.16);
    }

    .season-chip.active {
        background: #ffffff;
        color: #121214;
        border-color: #ffffff;
        box-shadow: 0 2px 10px rgba(255, 255, 255, 0.2);
    }

    .season-chip-icon {
        font-size: 14px;
    }

    .year-selector-group {
        align-items: center;
        gap: 10px;
        margin-left: 10px;
    }

    .season-toggle-row {
        align-items: center;
        border-top: 1px solid rgba(255, 255, 255, 0.05);
        padding-top: 12px;
    }

    .ongoing-toggle-label {
        align-items: center;
        gap: 8px;
        font-size: 13px;
        font-weight: 500;
        color: var(--second-text-color);
        cursor: pointer;
        user-select: none;
    }

    .ongoing-toggle-label input {
        cursor: pointer;
        width: 16px;
        height: 16px;
        accent-color: var(--select-button-color);
    }

    /* Catalog Tab */
    .catalog-tab-container {
        width: 100%;
        max-width: 1540px;
        margin: 8px auto 0 auto;
        padding: 0 24px;
        box-sizing: border-box;
        gap: 20px;
    }

    .catalog-filters-bar {
        background: var(--alt-background-color);
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 18px;
        padding: 16px 20px;
        gap: 14px;
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.2);
    }

    .filter-group-row {
        align-items: center;
        gap: 14px;
        flex-wrap: wrap;
    }

    .filter-sub-row {
        align-items: center;
        gap: 28px;
        flex-wrap: wrap;
        border-top: 1px solid rgba(255, 255, 255, 0.05);
        padding-top: 12px;
    }

    .filter-group-inline {
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
    }

    .filter-group-label {
        font-size: 13px;
        font-weight: 600;
        color: var(--third-text-color);
        min-width: 80px;
    }

    .filter-chips-list {
        gap: 8px;
        flex-wrap: wrap;
    }

    .filter-chip {
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 12px;
        padding: 6px 14px;
        font-size: 13px;
        font-weight: 500;
        color: var(--main-text-color);
        cursor: pointer;
        transition: all 0.18s ease;
        user-select: none;
    }

    .filter-chip.compact {
        padding: 4px 11px;
        font-size: 12px;
    }

    .filter-chip:hover {
        background: rgba(255, 255, 255, 0.1);
        border-color: rgba(255, 255, 255, 0.16);
    }

    .filter-chip.active {
        background: #ffffff;
        color: #121214;
        border-color: #ffffff;
        font-weight: 600;
        box-shadow: 0 2px 10px rgba(255, 255, 255, 0.2);
    }

    .catalog-results-header {
        justify-content: space-between;
        align-items: center;
        padding: 0 4px;
    }

    .catalog-counter-text {
        font-size: 14px;
        color: var(--third-text-color);
    }

    .catalog-counter-text b {
        color: var(--main-text-color);
    }

    .catalog-cards-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(185px, 1fr));
        gap: 20px;
        padding-bottom: 24px;
    }

    .catalog-load-more-row {
        justify-content: center;
        padding: 16px 0 28px 0;
    }

    .load-more-btn {
        background: var(--alt-background-color);
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 14px;
        padding: 12px 28px;
        font-size: 14px;
        font-weight: 600;
        color: var(--main-text-color);
        cursor: pointer;
        align-items: center;
        gap: 10px;
        transition: all 0.2s ease;
    }

    .load-more-btn:hover:not(:disabled) {
        background: var(--select-button-color);
        border-color: rgba(255, 255, 255, 0.25);
        transform: translateY(-2px);
    }

    .load-more-btn:disabled {
        opacity: 0.6;
        cursor: default;
    }

    .btn-spinner {
        width: 14px;
        height: 14px;
        border: 2px solid rgba(255, 255, 255, 0.2);
        border-top-color: #ffffff;
        border-radius: 50%;
        animation: spin 0.8s linear infinite;
    }

    @keyframes spin {
        to { transform: rotate(360deg); }
    }

    /* Loader & Error States */
    .discover-loader {
        padding: 100px 0;
        align-items: center;
        justify-content: center;
        width: 100%;
    }

    .discover-error-state {
        padding: 80px 24px;
        align-items: center;
        justify-content: center;
        text-align: center;
        gap: 10px;
    }

    .error-icon {
        font-size: 44px;
        margin-bottom: 4px;
    }

    .error-title {
        margin: 0;
        font-size: 20px;
        font-weight: 700;
        color: var(--main-text-color);
    }

    .error-desc {
        margin: 0;
        font-size: 14px;
        color: var(--third-text-color);
        max-width: 440px;
        line-height: 1.45;
    }

    .retry-btn {
        margin-top: 8px;
        background: var(--select-button-color);
        border: 1px solid rgba(255, 255, 255, 0.14);
        color: var(--main-text-color);
        border-radius: 10px;
        padding: 8px 20px;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s ease;
    }

    .retry-btn:hover {
        background: rgba(255, 255, 255, 0.2);
    }
</style>
