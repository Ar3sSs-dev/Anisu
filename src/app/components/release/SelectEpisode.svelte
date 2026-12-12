<script>
    import Preloader from "../gui/Preloader.svelte";
    import { createEventDispatcher, onMount } from "svelte";
    import { localStorageWritable } from "@babichjacob/svelte-localstorage";
    import DropdownButton from "../buttons/DropdownButton.svelte";
    import Icon from "../elements/Icon.svelte";
    import DownloadIcon from "../../icons/download.svg";
    import DownloadDoneIcon from "../../icons/downloadDone.svg";
    import CloseIcon from "../../icons/close.svg";
    import DeleteIcon from "../../icons/delete.svg";
    import BellIcon from "../../icons/notification.svg";
    import BellActiveIcon from "../../icons/notificationAvaliable.svg";
    import PlayIcon from "../../icons/play.svg";
    import { downloadProgressStore } from "../stores/downloadProgressStore";

    const dispatch = createEventDispatcher();

    export let args;
    export let isPanel = false;

    $: progresses = $downloadProgressStore;

    let currentDubberId,
        currentSourceId,
        currentSourceName,
        playingSettings,
        downloadSettings,
        episodes;

    let dubberList = [];

    let offlineLibrary = [];
    let isSubscribed = false;
    let isDownloadingSeason = false;
    let seasonCancelRequested = false;
    let seasonDownloadProgress = { current: 0, total: 0 };

    // View settings (Grid / List)
    let viewMode = "grid";
    try {
        viewMode = localStorage.getItem("select_episode_view_mode") || "grid";
    } catch (_) {}

    function setViewMode(mode) {
        viewMode = mode;
        try {
            localStorage.setItem("select_episode_view_mode", mode);
        } catch (_) {}
    }

    // Sort order: false = 1..N (ascending), true = N..1 (descending)
    let isReversed = false;

    // Chunk pagination for releases with many episodes (> 16)
    const CHUNK_SIZE = 48;
    let selectedChunkIndex = 0;

    // Saved video watch times
    let savedTimes = {};
    const savedTimesRaw = localStorageWritable("savedVideoTimes", {});
    savedTimesRaw.subscribe((val) => {
        savedTimes = val || {};
    });

    let lastWatchedEpId = null;
    function refreshLastWatched() {
        if (!args?.id) return;
        try {
            lastWatchedEpId = localStorage.getItem(`last_watched_ep_${args.id}`);
        } catch (_) {}
    }
    refreshLastWatched();

    function checkSubscribed() {
        try {
            const list = JSON.parse(localStorage.getItem("subscribed_releases") || "[]");
            isSubscribed = Array.isArray(list) && list.includes(args?.id);
        } catch (e) {
            isSubscribed = false;
        }
    }

    function toggleSubscription() {
        try {
            let list = JSON.parse(localStorage.getItem("subscribed_releases") || "[]");
            if (!Array.isArray(list)) list = [];
            if (list.includes(args.id)) {
                list = list.filter((id) => id !== args.id);
                isSubscribed = false;
            } else {
                list.push(args.id);
                isSubscribed = true;
            }
            localStorage.setItem("subscribed_releases", JSON.stringify(list));
        } catch (e) {
            console.warn("Failed to toggle subscription, repairing corrupted storage", e);
            try {
                localStorage.setItem("subscribed_releases", JSON.stringify([args.id]));
                isSubscribed = true;
            } catch (_) {}
        }
    }

    $: if (args?.id) {
        refreshLastWatched();
        checkSubscribed();
    }

    onMount(async () => {
        try {
            if (window.offlineApi?.getLibrary) {
                offlineLibrary = await offlineApi.getLibrary();
            }
        } catch (e) {
            console.error("Failed to load offline library", e);
        }
    });

    let sourceList = {
        sources: [],
    };

    const playingSettingsRaw = localStorageWritable(
        "playingSettings",
        utils.playingDefaultSettings,
    );

    const downloadSettingsRaw = localStorageWritable(
        "downloadSettings",
        utils.downloadDefaultSettings,
    );

    playingSettingsRaw.subscribe((value) => {
        playingSettings = value;
    });

    downloadSettingsRaw.subscribe((value) => {
        downloadSettings = value;
    });

    $: shouldRemember = playingSettings?.rememberVariantAndSource ?? true;

    $: favoriteSourceName = (() => {
        if (playingSettings?.defaultSource === null || playingSettings?.defaultSource === undefined) {
            return null;
        }
        const item = utils.sourceValues.find((x) => x.value === playingSettings.defaultSource);
        return (item && item.value !== null) ? item.label : null;
    })();

    anixApi.release.getDubbers(args.id).then((v) => {
        if (!v.types?.length) return; // guard: no dubbers
        dubberList = v.types.map((x) => ({
            label: x.name,
            value: x.id,
            icon:
                x.icon == "" || !x.icon
                    ? "./assets/icons/defaultDubber.svg"
                    : x.icon,
            description: `${x.view_count} просмотров | ${x.episodes_count} эпизодов`,
        }));

        let defaultDubberId = v.types[0].id;
        if (shouldRemember) {
            let savedReleaseDubber = null;
            try {
                savedReleaseDubber = localStorage.getItem(`release_dubber_${args.id}`);
            } catch (_) {}

            let matchedDubber = null;
            if (savedReleaseDubber) {
                matchedDubber = dubberList.find((x) => x.label === savedReleaseDubber);
            }
            if (!matchedDubber && playingSettings?.lastDubberName) {
                matchedDubber = dubberList.find((x) => x.label === playingSettings.lastDubberName);
            }
            if (matchedDubber) {
                defaultDubberId = matchedDubber.value;
            }
        }

        selectDubber(defaultDubberId);
    });

    async function selectDubber(id) {
        currentDubberId = id;
        episodes = null;

        sourceList = await anixApi.release.getDubberSources(
            args.id,
            currentDubberId,
        );

        if (!sourceList.sources?.length) {
            currentSourceId = null;
            currentSourceName = "";
            episodes = null;
            return sourceList;
        }

        const dubName = dubberList.find((x) => x.value === id)?.label;
        if (dubName && shouldRemember) {
            playingSettings.lastDubberName = dubName;
            playingSettingsRaw.set({ ...playingSettings });
            try {
                localStorage.setItem(`release_dubber_${args.id}`, dubName);
            } catch (_) {}
        }

        let matchedSource = null;
        if (shouldRemember) {
            let savedReleaseSource = null;
            try {
                savedReleaseSource = localStorage.getItem(`release_source_${args.id}`);
            } catch (_) {}
            if (savedReleaseSource) {
                matchedSource = sourceList.sources.find((x) => x.name === savedReleaseSource);
            }
            if (!matchedSource && playingSettings?.lastSourceName) {
                matchedSource = sourceList.sources.find((x) => x.name === playingSettings.lastSourceName);
            }
        }

        if (!matchedSource && favoriteSourceName) {
            matchedSource = sourceList.sources.find(
                (x) => x.name.toLowerCase() === favoriteSourceName.toLowerCase() ||
                       (favoriteSourceName === "Libria" && x.name === "Liberty") ||
                       (favoriteSourceName === "Liberty" && x.name === "Libria")
            );
        }

        const finalSource = matchedSource || sourceList.sources[0];
        currentSourceId = finalSource.id;
        currentSourceName = finalSource.name;

        episodes = getEpisodes();
        return sourceList;
    }

    function selectSource(src) {
        currentSourceId = src;
        const srcObj = sourceList.sources.find((x) => x.id == src);
        if (srcObj) {
            currentSourceName = srcObj.name;
            if (shouldRemember) {
                playingSettings.lastSourceName = currentSourceName;
                playingSettingsRaw.set({ ...playingSettings });
                try {
                    localStorage.setItem(`release_source_${args.id}`, currentSourceName);
                } catch (_) {}
            }
        }
    }

    async function getEpisodes() {
        const res = await anixApi.release.getEpisodes(
            args.id,
            currentDubberId,
            currentSourceId,
        );
        const epList = res?.episodes || [];
        syncChunkWithResume(epList);
        setTimeout(scrollActiveElementsIntoView, 80);
        return res;
    }

    /**
     * Picks the best available URL from a quality map for downloading.
     * Tries the desired quality first, then falls back to nearest lower available.
     * availableQuality: { "1080": { src }, "720": { src }, ... }
     */
    function pickDownloadQuality(availableQuality, desired = (downloadSettings?.defaultQuality ?? 720)) {
        const orderedKeys = [1080, 720, 480, 360];

        // Try exact match first
        if (availableQuality[String(desired)]?.src) {
            return availableQuality[String(desired)].src;
        }

        // Find nearest lower quality
        const desiredIdx = orderedKeys.indexOf(desired);
        for (let i = desiredIdx + 1; i < orderedKeys.length; i++) {
            const key = String(orderedKeys[i]);
            if (availableQuality[key]?.src) return availableQuality[key].src;
        }

        // Fallback: any available
        for (const key of orderedKeys) {
            if (availableQuality[String(key)]?.src) return availableQuality[String(key)].src;
        }

        // Last resort: first key
        const firstKey = Object.keys(availableQuality)[0];
        return availableQuality[firstKey]?.src ?? null;
    }

    async function cancelSeasonDownload() {
        seasonCancelRequested = true;
        try {
            if (window.offlineApi?.cancelAllDownloads) {
                await window.offlineApi.cancelAllDownloads(args.id);
            }
        } catch (e) {
            console.error("Failed to cancel season downloads", e);
        }
        isDownloadingSeason = false;
        seasonDownloadProgress = { current: 0, total: 0 };
    }

    async function downloadEntireSeason() {
        if (isDownloadingSeason) return;

        let episodesData;
        try {
            episodesData = await episodes;
        } catch (e) {
            console.error("Failed to load episodes for season download", e);
            return;
        }

        if (!episodesData?.episodes?.length) return;

        seasonCancelRequested = false;
        isDownloadingSeason = true;
        seasonDownloadProgress = { current: 0, total: episodesData.episodes.length };

        const animeMeta = {
            id: args.id,
            title: args.title_ru || args.name_ru || args.name || args.title,
            image: args.image,
            episodes_total: args.episodes_total || args.episodes_count || episodesData?.episodes?.length || 0,
        };
        const sourceNameSnapshot = currentSourceName;

        try {
            for (let idx = 0; idx < episodesData.episodes.length; idx++) {
                if (seasonCancelRequested) break;
                const d = episodesData.episodes[idx];
                seasonDownloadProgress = { current: idx + 1, total: episodesData.episodes.length };

                const progressKey = `${args.id}_${d.position}`;
                const existingProgress = progresses[progressKey];

                if (existingProgress === 100 || existingProgress === -2 || (existingProgress >= 0 && existingProgress < 100)) {
                    await new Promise((r) => setTimeout(r, 100));
                    continue;
                }

                try {
                    let avaliableQuality;
                    switch (sourceNameSnapshot) {
                        case "Kodik": {
                            let aQ = {};
                            const kLinks = await window.mediaParser.kodik(d.url);
                            for (const [key, value] of Object.entries(kLinks)) {
                                aQ[key] = { src: value[0].src };
                            }
                            avaliableQuality = aQ;
                            break;
                        }
                        case "Liberty":
                        case "Libria":
                            avaliableQuality = await window.mediaParser.libria(d.url);
                            break;
                        case "Sibnet":
                            await utils.fallback(async () => {
                                const link = await Sibnet.Parse(d.url);
                                if (!link) return false;
                                avaliableQuality = { "720": { src: link } };
                                return true;
                            }, 3);
                            break;
                    }

                    if (avaliableQuality) {
                        const rawUrl = pickDownloadQuality(avaliableQuality);
                        if (rawUrl) {
                            const realUrl = URL.canParse(rawUrl) ? rawUrl : `https:${rawUrl}`;
                            const episodeMeta = { id: d.position, title: d.name };
                            const started = await window.offlineApi.downloadEpisode(animeMeta, episodeMeta, realUrl);
                            if (started) {
                                downloadProgressStore.update((s) => ({ ...s, [progressKey]: -2 }));
                            }
                        }
                    }
                } catch (err) {
                    console.error(`Failed to enqueue episode ${d.position}:`, err);
                }

                await new Promise((r) => setTimeout(r, 200));
            }
        } finally {
            isDownloadingSeason = false;
            seasonDownloadProgress = { current: 0, total: 0 };
        }
    }

    async function downloadEpisodeAction(d, allEpisodes) {
        let avaliableQuality;
        switch (currentSourceName) {
            case "Kodik": {
                let aQ = {};
                const kLinks = await window.mediaParser.kodik(d.url);
                for (const [key, value] of Object.entries(kLinks)) {
                    aQ[key] = { src: value[0].src };
                }
                avaliableQuality = aQ;
                break;
            }
            case "Liberty":
            case "Libria":
                avaliableQuality = await window.mediaParser.libria(d.url);
                break;
            case "Sibnet":
                await utils.fallback(async () => {
                    const link = await Sibnet.Parse(d.url);
                    if (!link) return false;
                    avaliableQuality = { "720": { src: link } };
                    return true;
                }, 3);
                break;
        }

        const rawUrl = pickDownloadQuality(avaliableQuality);
        if (!rawUrl) throw new Error("Не удалось получить ссылку на видео");
        const realUrl = URL.canParse(rawUrl) ? rawUrl : `https:${rawUrl}`;
        return offlineApi.downloadEpisode(
            {
                id: args.id,
                title: args.title_ru || args.name_ru || args.name || args.title,
                image: args.image,
                episodes_total: args.episodes_total || args.episodes_count || (allEpisodes ? allEpisodes.length : 0),
            },
            { id: d.position, title: d.name },
            realUrl
        );
    }

    async function startSingleDownload(d, allEpisodes) {
        try {
            const started = await downloadEpisodeAction(d, allEpisodes);
            if (started) {
                downloadProgressStore.update((s) => ({
                    ...s,
                    [`${args.id}_${d.position}`]: -2,
                }));
            }
        } catch (err) {
            console.error("Single episode download failed:", err);
        }
    }

    async function cancelSingleDownload(position) {
        try {
            if (window.offlineApi?.cancelDownload) {
                await offlineApi.cancelDownload(args.id, position);
            }
            downloadProgressStore.update((s) => {
                delete s[`${args.id}_${position}`];
                return { ...s };
            });
        } catch (err) {
            console.error("Cancel download failed:", err);
        }
    }

    async function deleteDownloadedEpisode(position) {
        if (confirm("Вы действительно хотите удалить эту скачанную серию?")) {
            try {
                if (window.offlineApi?.deleteEpisode) {
                    await offlineApi.deleteEpisode(args.id, position);
                }
                downloadProgressStore.update((s) => {
                    delete s[`${args.id}_${position}`];
                    return { ...s };
                });
            } catch (err) {
                console.error("Delete episode failed:", err);
            }
        }
    }

    function playEpisode(d, allEpisodes) {
        try {
            localStorage.setItem(`last_watched_ep_${args.id}`, String(d.position));
            lastWatchedEpId = String(d.position);
        } catch (_) {}

        // Check offline first
        let isOffline = false;
        let offlineUrl = "";
        try {
            const anime = offlineLibrary.find((a) => a.id === args.id);
            if (anime) {
                const ep = anime.episodes.find((e) => e.id === d.position);
                if (ep) {
                    isOffline = true;
                    const hexPath = Array.from(new TextEncoder().encode(ep.filePath))
                        .map((b) => b.toString(16).padStart(2, "0"))
                        .join("");
                    offlineUrl = `anisu-offline://${hexPath}`;
                }
            }
        } catch (e) {
            console.warn("Failed to check offline episode:", e);
        }

        dispatch("closeModal");
        if (isOffline) {
            updateViewportComponent(11, {
                src: offlineUrl,
                currentQuality: 720,
                avaliableQuality: { "720": { src: offlineUrl } },
                release: args,
                episodes: allEpisodes,
                currentEpisode: d,
                isOffline: true,
            });
        } else {
            updateViewportComponent(11, {
                release: args,
                episodes: allEpisodes,
                currentEpisode: d,
            });
        }
    }

    function getResumeEpisode(epList) {
        if (!epList || epList.length === 0) return null;
        refreshLastWatched();
        if (lastWatchedEpId) {
            const found = epList.find((e) => String(e.position) === String(lastWatchedEpId));
            if (found) return found;
        }
        const withSavedTime = epList.filter((e) => {
            const t = savedTimes[`${args?.id}_${e.position}`];
            return typeof t === "number" && t > 10;
        });
        if (withSavedTime.length > 0) {
            return withSavedTime[withSavedTime.length - 1];
        }
        const firstUnwatched = epList.find((e) => !e.is_watched);
        if (firstUnwatched) return firstUnwatched;
        return epList[0];
    }

    function formatTime(seconds) {
        if (!seconds || isNaN(seconds) || seconds < 5) return "";
        const m = Math.floor(seconds / 60);
        const s = Math.floor(seconds % 60);
        return `${m}:${s < 10 ? "0" : ""}${s}`;
    }

    function scrollActiveElementsIntoView() {
        if (typeof document === "undefined") return;
        // Прокрутка активной вкладки диапазона в центр горизонтального скроллбара
        const activeTab = document.querySelector(".chunks-bar .chunk-tab-btn.active");
        if (activeTab) {
            activeTab.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
        }
        // Прокрутка карточки последней просмотренной серии в центр вертикального списка
        const activeCard = document.querySelector(".section-content .is-last");
        if (activeCard) {
            activeCard.scrollIntoView({ block: "center", behavior: "smooth" });
        }
    }

    // Auto-select chunk containing the resume episode
    function syncChunkWithResume(epList) {
        if (!epList || epList.length <= CHUNK_SIZE) {
            selectedChunkIndex = 0;
            return;
        }
        refreshLastWatched();
        const resumeEp = getResumeEpisode(epList);
        if (resumeEp) {
            const idx = epList.findIndex((e) => String(e.position) === String(resumeEp.position));
            if (idx >= 0) {
                selectedChunkIndex = Math.floor(idx / CHUNK_SIZE);
            }
        }
    }
</script>

<div class="episodes-section-card" class:is-panel={isPanel}>
    {#if !isPanel}
        <div class="section-top-row">
            <div class="title-group">
                <h2 class="section-title">Эпизоды</h2>
                {#if episodes}
                    {#await episodes then i}
                        {#if i?.episodes?.length}
                            <span class="episodes-count-badge">
                                {i.episodes.length} {i.episodes.length === 1 ? 'серия' : i.episodes.length < 5 ? 'серии' : 'серий'}
                            </span>
                        {/if}
                    {/await}
                {/if}
            </div>

            <div class="source-select-group">
                <DropdownButton
                    placeholder="Озвучка"
                    bind:values={dubberList}
                    value={currentDubberId}
                    onChange={(e, v) => {
                        selectDubber(v);
                    }}
                    height={34}
                    width={250}
                />

                <DropdownButton
                    placeholder="Источник"
                    values={sourceList.sources.map((x) => ({
                        label: x.name,
                        value: x.id,
                        description: `${x.episodes_count} эпизодов`,
                    }))}
                    value={currentSourceId}
                    onChange={(e, v) => {
                        selectSource(v);
                        episodes = getEpisodes();
                    }}
                    height={34}
                    width={140}
                />
            </div>
        </div>
    {:else}
        <!-- Панельный режим: единая компактная сплит-капсула озвучки и источника -->
        <div class="panel-selectors-capsule">
            <div class="capsule-part-wrapper voice-part">
                <DropdownButton
                    placeholder="Озвучка"
                    bind:values={dubberList}
                    value={currentDubberId}
                    onChange={(e, v) => {
                        selectDubber(v);
                    }}
                    height={32}
                    width="100%"
                    radius={10}
                />
            </div>
            <div class="capsule-divider"></div>
            <div class="capsule-part-wrapper source-part">
                <DropdownButton
                    placeholder="Источник"
                    values={sourceList.sources.map((x) => ({
                        label: x.name,
                        value: x.id,
                        description: `${x.episodes_count} эпизодов`,
                    }))}
                    value={currentSourceId}
                    onChange={(e, v) => {
                        selectSource(v);
                        episodes = getEpisodes();
                    }}
                    height={32}
                    width="100%"
                    radius={10}
                />
            </div>
        </div>
    {/if}

    <!-- Toolbar: Actions, filters & view toggles -->
    {#if episodes}
        {#await episodes then i}
            {@const allEps = i?.episodes || []}
            {@const resumeEp = getResumeEpisode(allEps)}
            {@const resumeTime = resumeEp ? savedTimes[`${args?.id}_${resumeEp.position}`] : 0}
            {@const chunkCount = Math.ceil(allEps.length / CHUNK_SIZE)}

            {#if !isPanel}
                <div class="section-toolbar">
                    <div class="toolbar-left">
                        {#if resumeEp}
                            <button
                                class="action-btn resume-btn"
                                onclick={() => playEpisode(resumeEp, allEps)}
                                title="Продолжить просмотр с {resumeEp.position} серии"
                            >
                                <Icon src={PlayIcon} size={{ width: 14, height: 14 }} varColor="#ffffff" />
                                <span>
                                    Продолжить ({resumeEp.position} эп.{#if resumeTime > 10} • {formatTime(resumeTime)}{/if})
                                </span>
                            </button>
                        {/if}

                        <button
                            class="icon-action-btn"
                            class:active={isSubscribed}
                            onclick={toggleSubscription}
                            title={isSubscribed ? "Отписаться от уведомлений" : "Подписаться на новые серии"}
                        >
                            <Icon
                                src={isSubscribed ? BellActiveIcon : BellIcon}
                                size={{ width: 18, height: 18 }}
                                varColor={isSubscribed ? "--hold-on-color" : "--main-text-color"}
                            />
                        </button>

                        <button
                            class="action-btn season-btn"
                            class:season-downloading={isDownloadingSeason}
                            disabled={!allEps.length}
                            onclick={isDownloadingSeason ? cancelSeasonDownload : downloadEntireSeason}
                            title={isDownloadingSeason ? "Отменить скачивание сезона" : "Скачать все серии"}
                        >
                            <Icon
                                src={isDownloadingSeason ? CloseIcon : DownloadIcon}
                                size={{ width: 15, height: 15 }}
                                varColor={isDownloadingSeason ? "--danger-color" : "--main-text-color"}
                            />
                            <span>
                                {#if isDownloadingSeason}
                                    Отменить ({seasonDownloadProgress.current}/{seasonDownloadProgress.total})
                                {:else}
                                    Скачать весь сезон
                                {/if}
                            </span>
                        </button>
                    </div>

                    <div class="toolbar-right">
                        <button
                            class="icon-action-btn sort-btn"
                            class:active={isReversed}
                            onclick={() => (isReversed = !isReversed)}
                            title={isReversed ? "Порядок: N → 1 (кликните для 1 → N)" : "Порядок: 1 → N (кликните для N → 1)"}
                        >
                            <span class="sort-icon-symbol">⇅</span>
                            <span class="sort-label">{isReversed ? "N..1" : "1..N"}</span>
                        </button>

                        <div class="view-switch-capsule">
                            <button
                                class="view-switch-btn"
                                class:active={viewMode === "grid"}
                                onclick={() => setViewMode("grid")}
                                title="Режим сетки"
                            >
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <rect x="3" y="3" width="7" height="7"></rect>
                                    <rect x="14" y="3" width="7" height="7"></rect>
                                    <rect x="14" y="14" width="7" height="7"></rect>
                                    <rect x="3" y="14" width="7" height="7"></rect>
                                </svg>
                            </button>
                            <button
                                class="view-switch-btn"
                                class:active={viewMode === "list"}
                                onclick={() => setViewMode("list")}
                                title="Режим списка"
                            >
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <line x1="8" y1="6" x2="21" y2="6"></line>
                                    <line x1="8" y1="12" x2="21" y2="12"></line>
                                    <line x1="8" y1="18" x2="21" y2="18"></line>
                                    <line x1="3" y1="6" x2="3.01" y2="6"></line>
                                    <line x1="3" y1="12" x2="3.01" y2="12"></line>
                                    <line x1="3" y1="18" x2="3.01" y2="18"></line>
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>
            {:else}
                <!-- Панельный тулбар: компактный и центрированный -->
                <div class="panel-toolbar-container">
                    {#if resumeEp}
                        <button
                            class="action-btn resume-btn panel-resume-btn"
                            onclick={() => playEpisode(resumeEp, allEps)}
                            title="Продолжить просмотр с {resumeEp.position} серии"
                        >
                            <Icon src={PlayIcon} size={{ width: 14, height: 14 }} varColor="#ffffff" />
                            <span>
                                Продолжить: {resumeEp.position} эп.{#if resumeTime > 10} • {formatTime(resumeTime)}{/if}
                            </span>
                        </button>
                    {/if}

                    <div class="panel-unified-toolbar">
                        <!-- Сегмент 1: Подписка (Колокольчик) -->
                        <button
                            class="unified-bar-btn bell-btn"
                            class:active={isSubscribed}
                            onclick={toggleSubscription}
                            title={isSubscribed ? "Отписаться от уведомлений" : "Подписаться на новые серии"}
                            aria-label={isSubscribed ? "Отписаться от уведомлений" : "Подписаться на новые серии"}
                        >
                            <Icon
                                src={isSubscribed ? BellActiveIcon : BellIcon}
                                size={{ width: 14, height: 14 }}
                                varColor={isSubscribed ? "--hold-on-color" : "--main-text-color"}
                            />
                        </button>

                        <div class="toolbar-divider"></div>

                        <!-- Сегмент 2: Скачать сезон -->
                        <button
                            class="unified-bar-btn season-btn"
                            class:season-downloading={isDownloadingSeason}
                            disabled={!allEps.length}
                            onclick={isDownloadingSeason ? cancelSeasonDownload : downloadEntireSeason}
                            title={isDownloadingSeason ? `Отменить скачивание сезона (${seasonDownloadProgress.current}/${seasonDownloadProgress.total})` : "Скачать все серии сезона"}
                            aria-label={isDownloadingSeason ? `Отменить скачивание сезона (${seasonDownloadProgress.current}/${seasonDownloadProgress.total})` : "Скачать все серии сезона"}
                        >
                            <Icon
                                src={isDownloadingSeason ? CloseIcon : DownloadIcon}
                                size={{ width: 14, height: 14 }}
                                varColor={isDownloadingSeason ? "--danger-color" : "--main-text-color"}
                            />
                            {#if isDownloadingSeason}
                                <span class="season-progress-badge">
                                    {seasonDownloadProgress.current}/{seasonDownloadProgress.total}
                                </span>
                            {/if}
                        </button>

                        <div class="toolbar-divider"></div>

                        <!-- Сегмент 3: Порядок сортировки -->
                        <button
                            class="unified-bar-btn sort-btn"
                            class:active={isReversed}
                            onclick={() => (isReversed = !isReversed)}
                            title={isReversed ? "Порядок: N → 1 (кликните для 1 → N)" : "Порядок: 1 → N (кликните для N → 1)"}
                            aria-label={isReversed ? "Порядок: с конца" : "Порядок: сначала"}
                        >
                            <span class="sort-icon-symbol">⇅</span>
                        </button>

                        <div class="toolbar-divider"></div>

                        <!-- Сегмент 4: Переключатель вида (Сетка / Список) -->
                        <div class="unified-view-segment">
                            <button
                                class="view-segment-btn"
                                class:active={viewMode === "grid"}
                                onclick={() => setViewMode("grid")}
                                title="Режим сетки"
                                aria-label="Режим сетки"
                            >
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <rect x="3" y="3" width="7" height="7"></rect>
                                    <rect x="14" y="3" width="7" height="7"></rect>
                                    <rect x="14" y="14" width="7" height="7"></rect>
                                    <rect x="3" y="14" width="7" height="7"></rect>
                                </svg>
                            </button>
                            <button
                                class="view-segment-btn"
                                class:active={viewMode === "list"}
                                onclick={() => setViewMode("list")}
                                title="Режим списка"
                                aria-label="Режим списка"
                            >
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <line x1="8" y1="6" x2="21" y2="6"></line>
                                    <line x1="8" y1="12" x2="21" y2="12"></line>
                                    <line x1="8" y1="18" x2="21" y2="18"></line>
                                    <line x1="3" y1="6" x2="3.01" y2="6"></line>
                                    <line x1="3" y1="12" x2="3.01" y2="12"></line>
                                    <line x1="3" y1="18" x2="3.01" y2="18"></line>
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>
            {/if}

            <!-- Chunk Tabs for long titles (> 16 episodes) -->
            {#if chunkCount > 1}
                <div class="chunks-bar">
                    {#each Array(chunkCount) as _, idx}
                        {@const startIdx = idx * CHUNK_SIZE}
                        {@const endIdx = Math.min((idx + 1) * CHUNK_SIZE, allEps.length) - 1}
                        {@const startEp = allEps[startIdx]?.position ?? (startIdx + 1)}
                        {@const endEp = allEps[endIdx]?.position ?? (endIdx + 1)}
                        <button
                            class="chunk-tab-btn"
                            class:active={selectedChunkIndex === idx}
                            onclick={() => {
                                selectedChunkIndex = idx;
                                setTimeout(scrollActiveElementsIntoView, 40);
                            }}
                        >
                            {startEp}–{endEp}
                        </button>
                    {/each}
                </div>
            {/if}
        {/await}
    {/if}

    {#if isPanel}
        <div class="panel-catalog-divider"></div>
    {/if}

    <div class="section-content">
        {#key currentSourceId}
            {#if episodes}
                {#await episodes}
                    <div class="center">
                        <Preloader />
                    </div>
                {:then i}
                    {@const rawEpisodes = i?.episodes || []}
                    {@const chunkCount = Math.ceil(rawEpisodes.length / CHUNK_SIZE)}
                    {@const displayedEpisodes = (() => {
                        let eps = rawEpisodes;
                        if (chunkCount > 1) {
                            const start = selectedChunkIndex * CHUNK_SIZE;
                            eps = eps.slice(start, start + CHUNK_SIZE);
                        }
                        return isReversed ? [...eps].reverse() : eps;
                    })()}

                    {#if !displayedEpisodes.length}
                        <div class="center empty-state">
                            <span>Эпизоды не найдены</span>
                        </div>
                    {:else if viewMode === "grid"}
                        <!-- GRID MODE -->
                        <div class="episodes-grid">
                            {#each displayedEpisodes as d (d.position)}
                                {@const progress = progresses[`${args.id}_${d.position}`]}
                                {@const savedTime = savedTimes[`${args.id}_${d.position}`] || 0}
                                {@const isLastWatched = String(lastWatchedEpId) === String(d.position)}

                                <!-- svelte-ignore a11y_click_events_have_key_events -->
                                <!-- svelte-ignore a11y_no_static_element_interactions -->
                                <div
                                    class="grid-card"
                                    class:watched={d.is_watched}
                                    class:is-last={isLastWatched}
                                    class:is-downloaded={progress === 100}
                                    onclick={() => playEpisode(d, rawEpisodes)}
                                    title="{d.name}{d.is_watched ? ' • Просмотрено' : ''}{savedTime > 10 ? ' • Таймкод ' + formatTime(savedTime) : ''}"
                                >
                                    <span class="grid-ep-num">{d.position}</span>

                                    <!-- Top-right download & file action slot -->
                                    <div class="grid-card-action" onclick={(e) => e.stopPropagation()}>
                                        {#if progress >= 0 && progress < 100}
                                            <div class="grid-download-pill downloading" title="Загрузка {Math.round(progress)}%. Нажмите для отмены">
                                                <span class="pill-dot"></span>
                                                <span class="pill-text">{Math.round(progress)}%</span>
                                                <button
                                                    class="pill-cancel-btn"
                                                    onclick={() => cancelSingleDownload(d.position)}
                                                    title="Отменить"
                                                >
                                                    <Icon src={CloseIcon} size={{ width: 10, height: 10 }} varColor="--danger-color" />
                                                </button>
                                            </div>
                                        {:else if progress === -2}
                                            <div class="grid-download-pill queued" title="В очереди. Нажмите для отмены">
                                                <span class="pill-text">...</span>
                                                <button
                                                    class="pill-cancel-btn"
                                                    onclick={() => cancelSingleDownload(d.position)}
                                                    title="Отменить"
                                                >
                                                    <Icon src={CloseIcon} size={{ width: 10, height: 10 }} varColor="--danger-color" />
                                                </button>
                                            </div>
                                        {:else if progress === 100}
                                            <button
                                                class="grid-download-icon-btn downloaded"
                                                onclick={() => deleteDownloadedEpisode(d.position)}
                                                title="Скачано на диск (нажмите для удаления)"
                                            >
                                                <span class="show-downloaded">
                                                    <Icon src={DownloadDoneIcon} size={{ width: 12, height: 12 }} color="#4caf50" />
                                                </span>
                                                <span class="show-trash">
                                                    <Icon src={DeleteIcon} size={{ width: 12, height: 12 }} varColor="--danger-color" />
                                                </span>
                                            </button>
                                        {:else if progress === -1}
                                            <button
                                                class="grid-download-pill error"
                                                onclick={() => startSingleDownload(d, rawEpisodes)}
                                                title="Ошибка загрузки. Нажмите для повтора"
                                            >
                                                <span class="retry-sym">↺</span>
                                            </button>
                                        {:else}
                                            <!-- Idle: точечное скачивание одной серии по ховеру в правом верхнем углу -->
                                            <button
                                                class="grid-download-icon-btn idle"
                                                onclick={() => startSingleDownload(d, rawEpisodes)}
                                                title="Скачать серию {d.position}"
                                            >
                                                <Icon src={DownloadIcon} size={{ width: 13, height: 13 }} varColor="--main-text-color" />
                                            </button>
                                        {/if}
                                    </div>

                                    <!-- Saved watch time indicator bar -->
                                    {#if savedTime > 10}
                                        <div class="ep-watch-progress-line" title="Сохранён таймкод {formatTime(savedTime)}"></div>
                                    {/if}
                                </div>
                            {/each}
                        </div>
                    {:else}
                        <!-- LIST MODE (2-COLUMN ADAPTIVE) -->
                        <div class="episodes-list">
                            {#each displayedEpisodes as d (d.position)}
                                {@const progress = progresses[`${args.id}_${d.position}`]}
                                {@const savedTime = savedTimes[`${args.id}_${d.position}`] || 0}
                                {@const isLastWatched = String(lastWatchedEpId) === String(d.position)}

                                <!-- svelte-ignore a11y_click_events_have_key_events -->
                                <!-- svelte-ignore a11y_no_static_element_interactions -->
                                <div
                                    class="list-card"
                                    class:watched={d.is_watched}
                                    class:is-last={isLastWatched}
                                    onclick={() => playEpisode(d, rawEpisodes)}
                                >
                                    <div class="list-card-left">
                                        <span class="list-ep-badge">{d.position}</span>
                                        <span class="list-ep-title">{d.name}</span>
                                    </div>

                                    <div class="list-card-right" onclick={(e) => e.stopPropagation()}>
                                        {#if savedTime > 10}
                                            <span class="list-time-badge" title="Сохранено время">{formatTime(savedTime)}</span>
                                        {/if}

                                        {#if d.is_watched}
                                            <span class="list-check-icon" title="Просмотрено">
                                                <img src="./assets/icons/checkmark.svg" alt="✓" />
                                            </span>
                                        {/if}

                                        {#if progress >= 0 && progress < 100}
                                            <div class="download-progress-capsule" title="Загрузка {Math.round(progress)}%. Нажмите для отмены">
                                                <span class="download-pulsing-dot"></span>
                                                <span class="download-percent-text">{Math.round(progress)}%</span>
                                                <button
                                                    class="download-action-btn cancel"
                                                    onclick={() => cancelSingleDownload(d.position)}
                                                    title="Отменить"
                                                >
                                                    <Icon src={CloseIcon} size={{ width: 12, height: 12 }} varColor="--danger-color" />
                                                </button>
                                            </div>
                                        {:else if progress === -2}
                                            <div class="download-progress-capsule queued" title="В очереди. Нажмите для отмены">
                                                <span class="download-percent-text queued">Очередь</span>
                                                <button
                                                    class="download-action-btn cancel"
                                                    onclick={() => cancelSingleDownload(d.position)}
                                                    title="Отменить"
                                                >
                                                    <Icon src={CloseIcon} size={{ width: 12, height: 12 }} varColor="--danger-color" />
                                                </button>
                                            </div>
                                        {:else if progress === 100}
                                            <button
                                                class="download-btn downloaded"
                                                onclick={() => deleteDownloadedEpisode(d.position)}
                                                title="Скачано на диск (нажмите для удаления)"
                                            >
                                                <span class="downloaded-check">
                                                    <Icon src={DownloadDoneIcon} size={{ width: 16, height: 16 }} color="#52b628" />
                                                </span>
                                                <span class="downloaded-trash">
                                                    <Icon src={DeleteIcon} size={{ width: 16, height: 16 }} varColor="--danger-color" />
                                                </span>
                                            </button>
                                        {:else if progress === -1}
                                            <button
                                                class="download-progress-capsule error"
                                                onclick={() => startSingleDownload(d, rawEpisodes)}
                                                title="Ошибка загрузки. Нажмите для повтора"
                                            >
                                                <span class="download-percent-text error">Ошибка</span>
                                                <span class="retry-icon">↺</span>
                                            </button>
                                        {:else}
                                            <button
                                                class="download-btn idle"
                                                onclick={() => startSingleDownload(d, rawEpisodes)}
                                                title="Скачать серию"
                                            >
                                                <Icon src={DownloadIcon} size={{ width: 18, height: 18 }} varColor="--main-text-color" />
                                            </button>
                                        {/if}
                                    </div>
                                </div>
                            {/each}
                        </div>
                    {/if}
                {/await}
            {:else}
                <div class="center">
                    <Preloader />
                </div>
            {/if}
        {/key}
    </div>
</div>

<style>
    .episodes-section-card {
        background: #181818;
        border: 1px solid rgba(255, 255, 255, 0.07);
        border-radius: 16px;
        padding: 22px 24px;
        display: flex;
        flex-direction: column;
        gap: 14px;
        box-sizing: border-box;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.25);
    }

    .section-top-row {
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
    }

    .title-group {
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .section-title {
        font-size: 18px;
        font-weight: 700;
        color: #ffffff;
        margin: 0;
        letter-spacing: -0.2px;
    }

    .episodes-count-badge {
        font-size: 12px;
        font-weight: 600;
        padding: 3px 8px;
        border-radius: 6px;
        background: rgba(255, 255, 255, 0.08);
        color: rgba(255, 255, 255, 0.75);
    }

    .source-select-group {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .section-toolbar {
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding-bottom: 12px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    }

    .toolbar-left,
    .toolbar-right {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .action-btn {
        display: flex;
        align-items: center;
        gap: 6px;
        height: 32px;
        padding: 0 12px;
        border: none;
        border-radius: 7px;
        font-size: 13px;
        font-weight: 500;
        color: var(--main-text-color, #ffffff);
        background: var(--select-button-color, rgba(255, 255, 255, 0.08));
        cursor: pointer;
        transition: background 0.18s, transform 0.15s;
        white-space: nowrap;
    }

    .action-btn:hover:not(:disabled) {
        background: rgba(255, 255, 255, 0.14);
    }

    .action-btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    .resume-btn {
        background: rgba(255, 107, 74, 0.2);
        border: 1px solid rgba(255, 107, 74, 0.45);
        color: #ffb5a0;
    }

    .resume-btn:hover {
        background: rgba(255, 107, 74, 0.32);
        border-color: rgba(255, 107, 74, 0.7);
    }

    .season-btn.season-downloading {
        background: rgba(244, 67, 54, 0.15);
        border: 1px solid rgba(244, 67, 54, 0.5);
        color: #ff5252;
    }

    .season-btn.season-downloading:hover {
        background: rgba(244, 67, 54, 0.25);
    }

    .icon-action-btn {
        display: flex;
        align-items: center;
        justify-content: center;
        height: 32px;
        min-width: 32px;
        padding: 0 8px;
        border: none;
        border-radius: 7px;
        background: var(--select-button-color, rgba(255, 255, 255, 0.08));
        cursor: pointer;
        transition: background 0.18s;
        color: var(--main-text-color, #ffffff);
    }

    .icon-action-btn:hover {
        background: rgba(255, 255, 255, 0.14);
    }

    .icon-action-btn.active {
        background: rgba(255, 193, 7, 0.18);
    }

    .sort-btn {
        gap: 5px;
        padding: 0 10px;
    }

    .sort-icon-symbol {
        font-size: 14px;
        font-weight: 700;
        line-height: 1;
    }

    .sort-label {
        font-size: 12px;
        font-weight: 600;
        opacity: 0.85;
    }

    .view-switch-capsule {
        display: flex;
        align-items: center;
        background: rgba(255, 255, 255, 0.06);
        border-radius: 7px;
        padding: 2px;
        gap: 2px;
    }

    .view-switch-btn {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 28px;
        height: 28px;
        border: none;
        border-radius: 5px;
        background: transparent;
        color: rgba(255, 255, 255, 0.6);
        cursor: pointer;
        transition: background 0.15s, color 0.15s;
    }

    .view-switch-btn:hover {
        color: #ffffff;
    }

    .view-switch-btn.active {
        background: rgba(255, 255, 255, 0.15);
        color: #ffffff;
    }

    /* Chunks pagination bar */
    .chunks-bar {
        display: flex;
        align-items: center;
        gap: 6px;
        overflow-x: auto;
        padding: 2px 0 6px;
    }

    .chunk-tab-btn {
        border: none;
        border-radius: 6px;
        padding: 5px 12px;
        font-size: 12px;
        font-weight: 600;
        background: rgba(255, 255, 255, 0.06);
        color: rgba(255, 255, 255, 0.7);
        cursor: pointer;
        transition: background 0.15s, color 0.15s;
        white-space: nowrap;
    }

    .chunk-tab-btn:hover {
        background: rgba(255, 255, 255, 0.12);
        color: #ffffff;
    }

    .chunk-tab-btn.active {
        background: rgba(255, 107, 74, 0.25);
        border: 1px solid rgba(255, 107, 74, 0.55);
        color: #ffffff;
    }

    /* Section Content Area */
    .section-content {
        width: 100%;
        margin-top: 4px;
    }

    .center {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        min-height: 140px;
    }

    .empty-state {
        color: rgba(255, 255, 255, 0.5);
        font-size: 14px;
    }

    /* ========================================================
       GRID MODE STYLES
       ======================================================== */
    .episodes-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(70px, 1fr));
        gap: 10px;
        width: 100%;
    }

    .grid-card {
        position: relative;
        height: 60px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 10px;
        cursor: pointer;
        transition: background 0.18s, transform 0.15s, border-color 0.18s, box-shadow 0.18s;
        user-select: none;
    }

    .grid-card:hover {
        background: rgba(255, 255, 255, 0.12);
        transform: translateY(-2px);
        border-color: rgba(255, 255, 255, 0.25);
    }

    .grid-card.watched {
        background: rgba(255, 255, 255, 0.02);
        border-color: rgba(255, 255, 255, 0.04);
    }

    .grid-card.watched .grid-ep-num {
        color: rgba(255, 255, 255, 0.38);
        font-weight: 500;
    }

    .grid-card.watched:hover {
        background: rgba(255, 255, 255, 0.08);
        border-color: rgba(255, 255, 255, 0.16);
    }

    .grid-card.watched:hover .grid-ep-num {
        color: rgba(255, 255, 255, 0.85);
    }

    /* Active & Last watched state */
    .grid-card.is-last {
        border-color: #ff6b4a;
        background: rgba(255, 107, 74, 0.12);
        box-shadow: 0 0 14px rgba(255, 107, 74, 0.25);
    }

    .grid-card.is-last .grid-ep-num {
        color: #ffb5a0;
        font-weight: 700;
    }

    .grid-ep-num {
        font-size: 17px;
        font-weight: 700;
        color: var(--main-text-color, #ffffff);
        letter-spacing: -0.3px;
    }

    .grid-card-action {
        position: absolute;
        top: 4px;
        right: 4px;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 2;
    }

    .grid-download-pill {
        display: flex;
        align-items: center;
        gap: 3px;
        padding: 1px 5px;
        border-radius: 8px;
        font-size: 10px;
        font-weight: 600;
        background: rgba(76, 175, 80, 0.18);
        border: 1px solid rgba(76, 175, 80, 0.35);
        color: #4caf50;
    }

    .grid-download-pill.queued {
        background: rgba(255, 193, 7, 0.18);
        border-color: rgba(255, 193, 7, 0.35);
        color: #ffc107;
    }

    .grid-download-pill.error {
        background: rgba(244, 67, 54, 0.18);
        border-color: rgba(244, 67, 54, 0.35);
        color: #f44336;
        cursor: pointer;
    }

    .pill-dot {
        width: 4px;
        height: 4px;
        border-radius: 50%;
        background-color: #4caf50;
        animation: pulse 1.5s infinite;
    }

    .pill-cancel-btn {
        background: none;
        border: none;
        padding: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        margin-left: 1px;
    }

    .retry-sym {
        font-size: 11px;
        font-weight: bold;
        line-height: 1;
    }

    .grid-download-icon-btn {
        background: none;
        border: none;
        padding: 2px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        border-radius: 50%;
        transition: transform 0.15s, opacity 0.15s;
    }

    .grid-download-icon-btn.idle {
        opacity: 0;
    }

    .grid-card:hover .grid-download-icon-btn.idle {
        opacity: 0.75;
    }

    .grid-card:hover .grid-download-icon-btn.idle:hover {
        opacity: 1;
        transform: scale(1.15);
    }

    .grid-download-icon-btn.downloaded .show-downloaded {
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .grid-download-icon-btn.downloaded .show-trash {
        display: none;
    }

    .grid-download-icon-btn.downloaded:hover .show-downloaded {
        display: none;
    }

    .grid-download-icon-btn.downloaded:hover .show-trash {
        display: flex;
    }

    .ep-watch-progress-line {
        position: absolute;
        bottom: 0;
        left: 8px;
        right: 8px;
        height: 2px;
        background: #ff6b4a;
        border-radius: 1px;
    }

    /* ========================================================
       LIST MODE STYLES (2-COLUMN ADAPTIVE)
       ======================================================== */
    .episodes-list {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(420px, 1fr));
        gap: 8px;
        width: 100%;
    }

    .list-card {
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
        height: 44px;
        padding: 0 12px;
        border-radius: 8px;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid rgba(255, 255, 255, 0.05);
        cursor: pointer;
        transition: background 0.18s, border-color 0.18s;
        gap: 8px;
    }

    .list-card:hover {
        background: rgba(255, 255, 255, 0.1);
        border-color: rgba(255, 255, 255, 0.2);
    }

    .list-card.watched {
        opacity: 0.85;
    }

    .list-card.watched:hover {
        opacity: 1;
    }

    .list-card.is-last {
        border-color: #ff6b4a;
        background: rgba(255, 107, 74, 0.08);
    }

    .list-card-left {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
        flex: 1;
    }

    .list-ep-badge {
        font-size: 13px;
        font-weight: 700;
        min-width: 26px;
        height: 26px;
        border-radius: 6px;
        background: rgba(255, 255, 255, 0.08);
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--main-text-color, #ffffff);
        flex-shrink: 0;
    }

    .list-card.is-last .list-ep-badge {
        background: rgba(255, 107, 74, 0.25);
        color: #ffb5a0;
    }

    .list-ep-title {
        font-size: 14px;
        font-weight: 600;
        color: var(--main-text-color, #ffffff);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .list-card-right {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
    }

    .list-time-badge {
        font-size: 11px;
        font-weight: 600;
        padding: 2px 6px;
        border-radius: 5px;
        background: rgba(255, 107, 74, 0.18);
        color: #ffb5a0;
    }

    .list-check-icon {
        width: 14px;
        height: 14px;
        display: flex;
        align-items: center;
        justify-content: center;
        opacity: 0.75;
    }

    .list-check-icon img {
        width: 100%;
        height: 100%;
    }

    /* Reusable Download Capsules for List Mode */
    .download-progress-capsule {
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: 6px;
        background: rgba(76, 175, 80, 0.12);
        border: 1px solid rgba(76, 175, 80, 0.35);
        padding: 2px 6px 2px 8px;
        border-radius: 12px;
        height: 26px;
    }

    .download-progress-capsule.queued {
        background: rgba(255, 193, 7, 0.12);
        border-color: rgba(255, 193, 7, 0.35);
    }

    .download-progress-capsule.error {
        background: rgba(244, 67, 54, 0.12);
        border-color: rgba(244, 67, 54, 0.35);
        cursor: pointer;
    }

    .download-pulsing-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background-color: #4caf50;
        animation: pulse 1.5s infinite;
    }

    @keyframes pulse {
        0% { opacity: 0.4; transform: scale(0.85); }
        50% { opacity: 1; transform: scale(1.15); }
        100% { opacity: 0.4; transform: scale(0.85); }
    }

    .download-percent-text {
        font-size: 12px;
        font-weight: 600;
        color: #4caf50;
    }

    .download-percent-text.queued {
        color: #ffc107;
    }

    .download-percent-text.error {
        color: #f44336;
    }

    .retry-icon {
        font-size: 14px;
        color: #f44336;
        font-weight: bold;
        margin-left: 2px;
    }

    .download-action-btn {
        background: transparent;
        border: none;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 18px;
        height: 18px;
        cursor: pointer;
        transition: background-color 0.15s;
        padding: 0;
    }

    .download-action-btn:hover {
        background: rgba(244, 67, 54, 0.25);
    }

    .download-btn {
        background: none;
        border: none;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 5px;
        border-radius: 50%;
        transition: background-color 0.2s, transform 0.15s;
    }

    .download-btn:hover {
        background-color: var(--select-button-color, rgba(255, 255, 255, 0.1));
        transform: scale(1.08);
    }

    .download-btn.downloaded .downloaded-check {
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .download-btn.downloaded .downloaded-trash {
        display: none;
    }

    .download-btn.downloaded:hover .downloaded-check {
        display: none;
    }

    .download-btn.downloaded:hover .downloaded-trash {
        display: flex;
    }

    .download-btn.downloaded:hover {
        background-color: rgba(244, 67, 54, 0.2);
    }

    /* ─── Panel Mode Styles (isPanel = true) ─── */
    .episodes-section-card.is-panel {
        --panel-block-gap: 8px;
        background: transparent !important;
        border: none !important;
        box-shadow: none !important;
        border-radius: 0 !important;
        padding: 0 !important;
        margin: 0 !important;
        width: 100% !important;
        height: 100% !important;
        display: flex !important;
        flex-direction: column !important;
        gap: var(--panel-block-gap) !important;
        overflow: hidden !important;
        min-height: 0 !important;
        flex: 1 1 auto !important;
    }

    /* Unified Split Capsule for Voiceover & Player */
    .panel-selectors-capsule {
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 32px;
        background: #1e1d1d;
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 10px;
        margin: 0 !important;
        box-sizing: border-box;
        position: relative;
        flex-shrink: 0;
        transition: border-color 0.2s ease;
    }

    .panel-selectors-capsule:hover {
        border-color: rgba(255, 255, 255, 0.14);
    }

    .capsule-part-wrapper {
        flex: 1 1 50%;
        min-width: 0;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        position: static !important;
    }

    .capsule-divider {
        width: 1px;
        height: 16px;
        background: rgba(255, 255, 255, 0.12);
        flex-shrink: 0;
        align-self: center;
    }

    .capsule-part-wrapper :global(.dropdown-wrapper) {
        width: 100% !important;
        height: 100% !important;
        position: static !important;
    }

    .capsule-part-wrapper :global(.dropdown-btn) {
        width: 100% !important;
        height: 100% !important;
        background: transparent !important;
        border: none !important;
        border-radius: 0 !important;
        padding: 0 8px !important;
        display: flex !important;
        align-items: center !important;
        justify-content: space-between !important;
        box-shadow: none !important;
        cursor: pointer !important;
        transition: background 0.18s ease !important;
    }

    .capsule-part-wrapper.voice-part :global(.dropdown-btn) {
        border-top-left-radius: 11px !important;
        border-bottom-left-radius: 11px !important;
    }

    .capsule-part-wrapper.source-part :global(.dropdown-btn) {
        border-top-right-radius: 11px !important;
        border-bottom-right-radius: 11px !important;
    }

    .capsule-part-wrapper :global(.dropdown-btn:hover) {
        background: rgba(255, 255, 255, 0.05) !important;
    }

    .capsule-part-wrapper :global(.value-info) {
        display: flex !important;
        align-items: center !important;
        gap: 5px !important;
        overflow: hidden !important;
        min-width: 0 !important;
        flex: 1 1 auto !important;
    }

    .capsule-part-wrapper :global(.value-info span) {
        font-size: 11.5px !important;
        font-weight: 600 !important;
        white-space: nowrap !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
        letter-spacing: -0.1px;
        color: var(--main-text-color, #ffffff);
    }

    .capsule-part-wrapper :global(.icon-value) {
        width: 15px !important;
        height: 15px !important;
        flex-shrink: 0 !important;
        border-radius: 50% !important;
    }

    /* Раскрытие меню на всю ширину верхнего бара без прозрачности */
    .panel-selectors-capsule :global(.dropdown-list) {
        position: absolute !important;
        top: calc(100% + 5px) !important;
        left: 0 !important;
        right: 0 !important;
        width: 100% !important;
        min-width: 100% !important;
        max-width: 100% !important;
        box-sizing: border-box !important;
        background: #181818 !important;
        background-color: #181818 !important;
        opacity: 1 !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        border: 1px solid rgba(255, 255, 255, 0.12) !important;
        border-radius: 10px !important;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.95) !important;
        z-index: 200 !important;
        padding: 4px 0 !important;
    }

    .panel-selectors-capsule :global(.dropdown-item) {
        padding: 8px 12px !important;
        background: transparent !important;
        border-radius: 6px !important;
        margin: 2px 4px !important;
        width: calc(100% - 8px) !important;
        box-sizing: border-box !important;
        transition: background 0.15s ease !important;
    }

    .panel-selectors-capsule :global(.dropdown-item:hover) {
        background: #252525 !important;
    }

    .panel-selectors-capsule :global(.dropdown-item.selected) {
        background: rgba(255, 107, 74, 0.16) !important;
        color: #ff6b4a !important;
    }

    .panel-selectors-capsule :global(.dropdown-item .label) {
        color: #ffffff !important;
        font-size: 12px !important;
    }

    .panel-selectors-capsule :global(.dropdown-item .description) {
        color: rgba(255, 255, 255, 0.5) !important;
        font-size: 11px !important;
    }

    .panel-toolbar-container {
        display: flex;
        flex-direction: column;
        gap: var(--panel-block-gap, 8px);
        width: 100%;
        margin: 0 !important;
        padding: 0 !important;
        border: none !important;
        flex-shrink: 0;
    }

    .panel-resume-btn {
        width: 100% !important;
        justify-content: center !important;
        align-items: center !important;
        height: 32px !important;
        font-size: 12px !important;
        padding: 0 10px !important;
        border-radius: 10px !important;
        background: #2a1b18 !important;
        border: 1px solid rgba(255, 107, 74, 0.45) !important;
        color: #ffb5a0 !important;
        white-space: nowrap !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
        text-align: center !important;
        display: flex !important;
        gap: 6px !important;
        margin: 0 !important;
        box-sizing: border-box !important;
        flex-shrink: 0 !important;
    }

    .panel-resume-btn:hover {
        background: #36201b !important;
        border-color: rgba(255, 107, 74, 0.7) !important;
    }

    /* Unified 1-Piece Toolbar Capsule (exact match to top split-capsule) */
    .panel-unified-toolbar {
        display: flex;
        flex-direction: row;
        align-items: center;
        width: 100%;
        height: 32px;
        background: #1e1d1d;
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 10px;
        box-sizing: border-box;
        overflow: hidden;
        position: relative;
        margin: 0 !important;
        flex-shrink: 0 !important;
        transition: border-color 0.2s ease;
    }

    .panel-unified-toolbar:hover {
        border-color: rgba(255, 255, 255, 0.14);
    }

    .toolbar-divider {
        width: 1px;
        height: 16px;
        background: rgba(255, 255, 255, 0.12);
        flex-shrink: 0;
    }

    .unified-bar-btn {
        flex: 1 1 0%;
        min-width: 0;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: transparent;
        border: none;
        outline: none;
        cursor: pointer;
        padding: 0;
        color: var(--text-secondary, #a8a29e);
        position: relative;
        transition: background-color 0.18s ease, color 0.18s ease;
    }

    .unified-bar-btn:hover:not(:disabled) {
        background: rgba(255, 255, 255, 0.06);
        color: #ffffff;
    }

    .unified-bar-btn:active:not(:disabled) {
        background: rgba(255, 255, 255, 0.1);
    }

    .unified-bar-btn.season-btn.season-downloading {
        background: rgba(255, 107, 74, 0.16);
    }

    .unified-bar-btn.season-btn .season-progress-badge {
        position: absolute;
        top: 2px;
        right: 4px;
        background: #ff6b4a;
        color: #ffffff;
        font-size: 8px;
        font-weight: 700;
        padding: 1px 3px;
        border-radius: 5px;
        line-height: 1;
        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.5);
    }

    .unified-bar-btn.sort-btn .sort-icon-symbol {
        font-size: 15px;
        line-height: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        text-align: center;
    }

    .unified-bar-btn.sort-btn.active {
        color: #ff6b4a;
    }

    /* 4th Segment: View Mode Dual Segment (Grid / List) */
    .unified-view-segment {
        flex: 1.4 1 0%;
        min-width: 0;
        height: 100%;
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: center;
        padding: 3px;
        gap: 2px;
        box-sizing: border-box;
    }

    .view-segment-btn {
        flex: 1 1 50%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: transparent;
        border: none;
        outline: none;
        border-radius: 6px;
        cursor: pointer;
        padding: 0;
        color: var(--text-secondary, #a8a29e);
        transition: background-color 0.18s ease, color 0.18s ease;
    }

    .view-segment-btn:hover {
        background: rgba(255, 255, 255, 0.06);
        color: #ffffff;
    }

    .view-segment-btn.active {
        background: rgba(255, 255, 255, 0.12);
        color: #ffffff;
    }

    /* 2 колонки в ряд для эпизодов в панели */
    .is-panel .episodes-grid {
        display: grid !important;
        grid-template-columns: repeat(2, 1fr) !important;
        gap: 8px !important;
        width: 100% !important;
    }

    .is-panel .grid-card {
        height: 48px !important;
        min-width: 0 !important;
        padding: 4px 6px !important;
        border-radius: 10px !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        position: relative !important;
    }

    .is-panel .grid-ep-num {
        font-size: 15px !important;
        font-weight: 700 !important;
        line-height: 1 !important;
    }

    /* Непарная последняя серия растягивается на обе колонки */
    .is-panel .grid-card:last-child:nth-child(odd) {
        grid-column: 1 / -1 !important;
        height: 48px !important;
    }

    .is-panel .grid-card:last-child:nth-child(odd) .grid-ep-num {
        font-size: 15px !important;
        display: flex !important;
        align-items: center !important;
        gap: 4px !important;
    }

    .is-panel .grid-card:last-child:nth-child(odd) .grid-ep-num::before {
        content: "Серия " !important;
        font-size: 13px !important;
        font-weight: 500 !important;
        opacity: 0.75 !important;
    }

    /* Список серий в панельном режиме — в 1 компактную колонку */
    .is-panel .episodes-list {
        display: flex !important;
        flex-direction: column !important;
        gap: 6px !important;
        width: 100% !important;
    }

    .is-panel .list-card {
        height: 38px !important;
        padding: 0 10px !important;
        border-radius: 8px !important;
    }

    .is-panel .list-ep-badge {
        font-size: 12px !important;
        padding: 2px 6px !important;
    }

    .is-panel .list-ep-title {
        font-size: 12px !important;
        max-width: 120px !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
        white-space: nowrap !important;
    }

    .is-panel .chunks-bar {
        margin: 0 !important;
        padding: 0 0 5px 0 !important;
        overflow-x: auto !important;
        overflow-y: hidden !important;
        width: 100% !important;
        gap: var(--panel-block-gap, 8px) !important;
        display: flex !important;
        flex-wrap: nowrap !important;
        align-items: center !important;
        flex-shrink: 0 !important;
        scrollbar-width: thin !important;
        scrollbar-color: rgba(255, 107, 74, 0.65) rgba(255, 255, 255, 0.06) !important;
    }

    .is-panel .chunks-bar::-webkit-scrollbar {
        height: 3px !important;
        display: block !important;
        border-radius: 4px !important;
    }

    .is-panel .chunks-bar::-webkit-scrollbar-track {
        background: rgba(255, 255, 255, 0.06) !important;
        border-radius: 4px !important;
    }

    .is-panel .chunks-bar::-webkit-scrollbar-track-piece {
        border-radius: 4px !important;
    }

    .is-panel .chunks-bar::-webkit-scrollbar-thumb {
        background: rgba(255, 107, 74, 0.65) !important;
        border-radius: 4px !important;
    }

    .is-panel .chunks-bar::-webkit-scrollbar-thumb:hover {
        background: #ff6b4a !important;
    }

    .is-panel .chunks-bar::-webkit-scrollbar-button {
        background-color: rgba(255, 255, 255, 0.06) !important;
    }

    .is-panel .chunks-bar::-webkit-scrollbar-button:hover {
        background-color: rgba(255, 255, 255, 0.12) !important;
    }

    .is-panel .chunks-bar::-webkit-scrollbar-button:horizontal:decrement,
    .is-panel .chunks-bar::-webkit-scrollbar-button:single-button:horizontal:decrement {
        border-top-left-radius: 4px !important;
        border-bottom-left-radius: 4px !important;
    }

    .is-panel .chunks-bar::-webkit-scrollbar-button:horizontal:increment,
    .is-panel .chunks-bar::-webkit-scrollbar-button:single-button:horizontal:increment {
        border-top-right-radius: 4px !important;
        border-bottom-right-radius: 4px !important;
    }

    .is-panel .chunk-tab-btn {
        padding: 3px 8px !important;
        font-size: 11px !important;
        border-radius: 6px !important;
        white-space: nowrap !important;
        flex-shrink: 0 !important;
        height: 24px !important;
        margin: 0 !important;
        box-sizing: border-box !important;
    }

    /* Визуальный разделитель между шапкой/чанками и сеткой карточек серий */
    .panel-catalog-divider {
        width: 100% !important;
        height: 1px !important;
        background: rgba(255, 255, 255, 0.08) !important;
        border: none !important;
        flex-shrink: 0 !important;
        margin: 0 !important;
    }

    /* Выделенный скроллируемый контейнер серий со своей рамкой */
    .is-panel .section-content {
        flex: 1 1 auto !important;
        min-height: 0 !important;
        overflow-y: auto !important;
        overflow-x: hidden !important;
        border: 1px solid rgba(255, 255, 255, 0.08) !important;
        background: rgba(18, 17, 17, 0.5) !important;
        border-radius: 12px !important;
        padding: 6px !important;
        margin: 0 !important;
        box-sizing: border-box !important;
        scrollbar-width: thin !important;
        scrollbar-color: rgba(255, 255, 255, 0.16) transparent !important;
    }

    .is-panel .section-content::-webkit-scrollbar {
        width: 4px !important;
    }

    .is-panel .section-content::-webkit-scrollbar-track {
        background: transparent !important;
    }

    .is-panel .section-content::-webkit-scrollbar-thumb {
        background: rgba(255, 255, 255, 0.16) !important;
        border-radius: 2px !important;
    }

    .is-panel .section-content::-webkit-scrollbar-thumb:hover {
        background: rgba(255, 107, 74, 0.6) !important;
    }
</style>
