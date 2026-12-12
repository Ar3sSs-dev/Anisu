<script>
    import AnimePoster from "../components/release/AnimePoster.svelte";
    import MetaInfo from "../components/gui/MetaInfo.svelte";
    import Icon from "../components/elements/Icon.svelte";
    import PlayIcon from "../icons/play.svg";
    import DeleteIcon from "../icons/delete.svg";
    import BackIcon from "../icons/back-btn.svg";
    import { onMount, onDestroy } from "svelte";
    import { downloadProgressStore, downloadEventStore } from "../components/stores/downloadProgressStore";
    import { localStorageWritable } from "@babichjacob/svelte-localstorage";

    export let args;

    $: anime = args?.anime || {};
    $: animeTitle = anime.title_ru || anime.title || anime.name || 'Аниме';
    $: episodes = anime.episodes || [];

    let unsubEvents;
    onMount(() => {
        if (downloadEventStore) {
            unsubEvents = downloadEventStore.subscribe(async (event) => {
                if (!event) return;
                if (String(event.animeId) === String(anime.id) && event.percent === 100) {
                    const lib = await offlineApi.getLibrary().catch(() => []);
                    const currentAnime = (lib || []).find(r => String(r.id) === String(anime.id));
                    if (currentAnime && currentAnime.episodes) {
                        anime = { ...anime, episodes: currentAnime.episodes };
                        episodes = [...currentAnime.episodes];
                    }
                }
            });
        }
    });

    onDestroy(() => {
        if (unsubEvents) unsubEvents();
    });

    // Watch progress / saved times
    let savedTimes = {};
    const savedTimesRaw = localStorageWritable("savedVideoTimes", {});
    savedTimesRaw.subscribe(val => {
        savedTimes = val || {};
    });

    let lastWatchedEpId = null;
    try {
        lastWatchedEpId = localStorage.getItem(`last_watched_ep_${anime.id}`);
    } catch (_) {}

    function formatSize(bytes) {
        if (!bytes || isNaN(bytes)) return '';
        if (bytes >= 1024 * 1024 * 1024) {
            return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' ГБ';
        }
        return (bytes / (1024 * 1024)).toFixed(1) + ' МБ';
    }

    function formatTime(seconds) {
        if (!seconds || isNaN(seconds) || seconds < 1) return '';
        const m = Math.floor(seconds / 60);
        const s = Math.floor(seconds % 60);
        return `${m}:${s < 10 ? '0' : ''}${s}`;
    }

    $: totalBytes = episodes.reduce((acc, ep) => acc + (ep.fileSize || 0), 0);
    $: totalSizeText = totalBytes > 0 ? formatSize(totalBytes) : '';

    // Total episode count in release
    $: totalEpisodesCount = anime.episodes_total || anime.episodes_count || anime.episodesCount || anime.total_episodes || anime.episodes_released || episodes.length;

    // Smart resume episode resolution
    $: resumeEpisode = (() => {
        if (!episodes || episodes.length === 0) return null;
        if (lastWatchedEpId) {
            const found = episodes.find(e => String(e.id) === String(lastWatchedEpId));
            if (found) return found;
        }
        const withSavedTime = episodes.filter(e => {
            const t = savedTimes[`${anime.id}_${e.id}`];
            return typeof t === 'number' && t > 10;
        });
        if (withSavedTime.length > 0) {
            return withSavedTime[withSavedTime.length - 1];
        }
        return episodes[0];
    })();

    $: resumeTimeSeconds = resumeEpisode ? (savedTimes[`${anime.id}_${resumeEpisode.id}`] || 0) : 0;
    $: isResuming = resumeTimeSeconds > 10;

    function playEpisode(ep) {
        if (!ep) return;

        try {
            localStorage.setItem(`last_watched_ep_${anime.id}`, String(ep.id));
            lastWatchedEpId = String(ep.id);
        } catch (_) {}

        const hexPath = Array.from(new TextEncoder().encode(ep.filePath)).map(b => b.toString(16).padStart(2, '0')).join('');
        const offlineUrl = `anisu-offline://${hexPath}`;

        const mockSource = { 
            id: 0, 
            name: 'Offline', 
            type: { id: 0, name: 'Оффлайн' }, 
            '@id': 0 
        };

        const episodesMock = episodes.map(e => ({
            position: e.id,
            name: e.title,
            source: mockSource,
            url: `anisu-offline://${Array.from(new TextEncoder().encode(e.filePath)).map(b => b.toString(16).padStart(2, '0')).join('')}`
        }));

        const currentEpisodeMock = {
            position: ep.id,
            name: ep.title,
            source: mockSource,
            url: offlineUrl
        };

        const releaseMock = {
            ...anime,
            id: anime.id,
            title_ru: animeTitle,
            title: animeTitle,
            image: anime.image
        };

        updateViewportComponent(11, {
            src: offlineUrl,
            currentQuality: 720,
            avaliableQuality: { "720": { src: offlineUrl } },
            release: releaseMock,
            episodes: episodesMock,
            currentEpisode: currentEpisodeMock,
            isOffline: true
        });
    }

    async function deleteEpisode(ep) {
        if (confirm(`Удалить "${ep.title}" из сохранённых?`)) {
            await offlineApi.deleteEpisode(anime.id, ep.id);
            downloadProgressStore.update(s => { 
                delete s[`${anime.id}_${ep.id}`]; 
                return { ...s }; 
            });
            anime.episodes = anime.episodes.filter(e => e.id !== ep.id);
            if (anime.episodes.length === 0) {
                updateViewportComponent(13); // Return to Offline if no episodes left
            }
        }
    }

    async function deleteAllEpisodes() {
        if (!episodes || episodes.length === 0) return;
        if (confirm(`Вы уверены, что хотите удалить ВСЕ скачанные серии (${episodes.length} шт.) тайтла "${animeTitle}" с диска?`)) {
            if (window.offlineApi?.deleteAllEpisodes) {
                await window.offlineApi.deleteAllEpisodes(anime.id);
            }
            updateViewportComponent(13);
        }
    }

    function openFolder() {
        if (window.offlineApi?.openFolder) {
            window.offlineApi.openFolder();
        }
    }
</script>

<MetaInfo subTitle={animeTitle} />

<div class="offline-release-page flex-column">
    <!-- Top Navigation Bar -->
    <div class="top-nav-bar flex-row">
        <button class="nav-back-btn flex-row" onclick={() => updateViewportComponent(13)} title="Назад к списку загрузок">
            <Icon src={BackIcon} size={{ width: 18, height: 18 }} varColor="--main-text-color" />
            <span>Назад к загрузкам</span>
        </button>
        <div class="nav-actions-group flex-row">
            <button class="nav-folder-btn flex-row" onclick={openFolder} title="Открыть папку с видеофайлами в Проводнике">
                <span>📁 Открыть в проводнике</span>
            </button>
            <button class="nav-delete-all-btn flex-row" onclick={deleteAllEpisodes} title="Удалить все скачанные серии этого релиза">
                <Icon src={DeleteIcon} size={{ width: 15, height: 15 }} varColor="--danger-color" />
                <span>Удалить всё</span>
            </button>
        </div>
    </div>

    <div class="release-body flex-row">
        <!-- Left Column: Compact Poster + Quick Launch + Stats -->
        <div class="left-pane flex-column">
            <div class="poster-wrapper">
                <AnimePoster
                    size={{ width: 250, height: 355 }}
                    posterInfo={{
                        poster: anime.image,
                        title: animeTitle,
                    }}
                    shadow={true} 
                    borderRadius={16}
                />
            </div>

            {#if resumeEpisode}
                <button class="primary-play-btn flex-column" onclick={() => playEpisode(resumeEpisode)} title="Запустить просмотр">
                    <div class="primary-play-content flex-row">
                        <Icon src={PlayIcon} size={{ width: 18, height: 18 }} varColor="--background-color" />
                        <span>{isResuming ? 'Продолжить просмотр' : episodes.length > 1 ? 'Начать просмотр' : 'Смотреть серию'}</span>
                    </div>
                    <span class="primary-play-subtext">
                        {resumeEpisode.title}{#if isResuming} • {formatTime(resumeTimeSeconds)}{/if}
                    </span>
                </button>
            {/if}

            <div class="meta-card flex-column">
                <div class="meta-row flex-row">
                    <span class="meta-label">Статус:</span>
                    <span class="meta-value status-badge">Офлайн</span>
                </div>
                <div class="meta-row flex-row">
                    <span class="meta-label">Скачано:</span>
                    <span class="meta-value">{episodes.length} из {totalEpisodesCount}</span>
                </div>
                {#if totalSizeText}
                    <div class="meta-row flex-row">
                        <span class="meta-label">Объём на диске:</span>
                        <span class="meta-value">{totalSizeText}</span>
                    </div>
                {/if}
            </div>
        </div>

        <!-- Right Column: Title + Clean Episode List -->
        <div class="right-pane flex-column">
            <div class="release-header flex-column">
                <h1 class="anime-title">{animeTitle}</h1>
                <div class="chips-row flex-row">
                    <span class="chip chip-offline">Офлайн-коллекция</span>
                    <span class="chip chip-count">{totalEpisodesCount} эп. всего</span>
                </div>
            </div>

            <div class="episodes-section flex-column">
                <div class="section-title-row flex-row">
                    <span class="section-heading">Скачанные эпизоды</span>
                    <span class="episodes-counter">
                        <b class="counter-highlight">{episodes.length}</b> доступно из {totalEpisodesCount} всего
                    </span>
                </div>

                {#if episodes.length > 0}
                    <div class="episodes-grid flex-column">
                        {#each episodes as ep}
                            {@const epSavedTime = savedTimes[`${anime.id}_${ep.id}`] || 0}
                            <!-- svelte-ignore a11y_click_events_have_key_events -->
                            <div 
                                class="episode-row-card flex-row"
                                role="button"
                                tabindex="0"
                                onclick={() => playEpisode(ep)}
                                onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); playEpisode(ep); } }}
                            >
                                <div class="episode-left-info flex-row">
                                    <div class="play-indicator-circle flex-row" title="Воспроизвести {ep.title}">
                                        <Icon src={PlayIcon} size={{ width: 14, height: 14 }} varColor="--main-text-color" />
                                    </div>
                                    <div class="episode-text-block flex-column">
                                        <span class="episode-title-text">{ep.title}</span>
                                        <div class="episode-sub-meta flex-row">
                                            <span class="sub-pill format">MP4</span>
                                            {#if ep.fileSize}
                                                <span class="sub-pill size">{formatSize(ep.fileSize)}</span>
                                            {/if}
                                            {#if epSavedTime > 10}
                                                <span class="sub-pill resume-pill">Остановлено: {formatTime(epSavedTime)}</span>
                                            {:else}
                                                <span class="sub-pill ready">✓ Готово</span>
                                            {/if}
                                        </div>
                                    </div>
                                </div>

                                <div class="episode-actions flex-row">
                                    <button 
                                        class="action-delete-btn flex-row" 
                                        onclick={(e) => { e.stopPropagation(); deleteEpisode(ep); }} 
                                        title="Удалить серию с диска"
                                        aria-label="Удалить серию с диска"
                                    >
                                        <Icon src={DeleteIcon} size={{ width: 16, height: 16 }} varColor="--danger-color" />
                                    </button>
                                </div>
                            </div>
                        {/each}
                    </div>
                {:else}
                    <div class="empty-placeholder flex-column">
                        <span class="empty-icon">📁</span>
                        <span class="empty-title">Нет скачанных серий</span>
                        <span class="empty-desc">Все серии этого релиза были удалены.</span>
                    </div>
                {/if}
            </div>
        </div>
    </div>
</div>

<style>
    .offline-release-page {
        width: 100%;
        height: 100%;
        padding: 24px 32px;
        box-sizing: border-box;
        overflow-y: auto;
        color: var(--main-text-color);
    }

    .top-nav-bar {
        justify-content: space-between;
        align-items: center;
        margin-bottom: 24px;
        width: 100%;
    }

    .nav-back-btn {
        background: var(--alt-background-color);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 10px;
        padding: 8px 16px;
        font-size: 14px;
        font-weight: 500;
        color: var(--main-text-color);
        gap: 8px;
        cursor: pointer;
        transition: all 0.2s ease;
    }

    .nav-back-btn:hover {
        background: var(--select-button-color);
        transform: translateX(-2px);
    }

    .nav-folder-btn {
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 10px;
        padding: 8px 16px;
        font-size: 13px;
        color: var(--third-text-color);
        cursor: pointer;
        transition: all 0.2s ease;
    }

    .nav-folder-btn:hover {
        background: rgba(255, 255, 255, 0.1);
        color: var(--main-text-color);
    }

    .nav-actions-group {
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .nav-delete-all-btn {
        background: rgba(255, 68, 68, 0.08);
        border: 1px solid rgba(255, 68, 68, 0.25);
        border-radius: 10px;
        padding: 8px 16px;
        font-size: 13px;
        font-weight: 500;
        color: #ff6b6b;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 6px;
        transition: all 0.2s ease;
    }

    .nav-delete-all-btn:hover {
        background: rgba(255, 68, 68, 0.18);
        border-color: rgba(255, 68, 68, 0.45);
        transform: translateY(-1px);
    }

    .release-body {
        gap: 36px;
        align-items: flex-start;
        width: 100%;
    }

    .left-pane {
        width: 250px;
        min-width: 250px;
        gap: 16px;
    }

    .poster-wrapper {
        border-radius: 16px;
        overflow: hidden;
        box-shadow: 0 12px 28px rgba(0, 0, 0, 0.45);
        width: 250px;
        height: 355px;
    }

    .primary-play-btn {
        width: 100%;
        min-height: 48px;
        background: #ffffff;
        color: #121212;
        border: none;
        border-radius: 12px;
        justify-content: center;
        align-items: center;
        cursor: pointer;
        box-shadow: 0 4px 14px rgba(255, 255, 255, 0.2);
        transition: all 0.2s ease;
        padding: 8px 14px;
        gap: 2px;
    }

    .primary-play-btn:hover {
        transform: translateY(-2px);
        box-shadow: 0 6px 20px rgba(255, 255, 255, 0.3);
    }

    .primary-play-btn:active {
        transform: translateY(0);
    }

    .primary-play-content {
        align-items: center;
        gap: 8px;
        font-size: 14px;
        font-weight: 600;
    }

    .primary-play-subtext {
        font-size: 11px;
        font-weight: 500;
        color: #4a4a4a;
    }

    .meta-card {
        background: var(--alt-background-color);
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 14px;
        padding: 14px 16px;
        gap: 10px;
    }

    .meta-row {
        justify-content: space-between;
        align-items: center;
        font-size: 13px;
    }

    .meta-label {
        color: var(--third-text-color);
    }

    .meta-value {
        font-weight: 600;
        color: var(--main-text-color);
    }

    .status-badge {
        color: #4CAF50;
        background: rgba(76, 175, 80, 0.12);
        padding: 2px 8px;
        border-radius: 6px;
        font-size: 12px;
    }

    .right-pane {
        flex: 1;
        min-width: 0;
        gap: 24px;
    }

    .release-header {
        gap: 10px;
    }

    .anime-title {
        font-size: 30px;
        font-weight: 700;
        line-height: 1.25;
        margin: 0;
        color: var(--main-text-color);
        word-break: break-word;
    }

    .chips-row {
        gap: 8px;
        align-items: center;
    }

    .chip {
        font-size: 12px;
        font-weight: 600;
        padding: 4px 10px;
        border-radius: 8px;
    }

    .chip-offline {
        background: rgba(76, 175, 80, 0.15);
        color: #4CAF50;
        border: 1px solid rgba(76, 175, 80, 0.25);
    }

    .chip-count {
        background: rgba(255, 255, 255, 0.06);
        color: var(--third-text-color);
    }

    .episodes-section {
        gap: 12px;
        margin-top: 6px;
    }

    .section-title-row {
        justify-content: space-between;
        align-items: center;
        padding-bottom: 6px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    }

    .section-heading {
        font-size: 18px;
        font-weight: 600;
        color: var(--main-text-color);
    }

    .episodes-counter {
        font-size: 13px;
        color: var(--third-text-color);
    }

    .counter-highlight {
        color: var(--main-text-color);
        font-weight: 600;
    }

    .episodes-grid {
        gap: 10px;
        width: 100%;
    }

    .episode-row-card {
        background: var(--alt-background-color);
        border: 1px solid rgba(255, 255, 255, 0.05);
        border-radius: 12px;
        padding: 12px 18px;
        justify-content: space-between;
        align-items: center;
        cursor: pointer;
        transition: all 0.2s ease;
    }

    .episode-row-card:hover {
        background: var(--select-button-color);
        border-color: rgba(255, 255, 255, 0.15);
        transform: translateY(-1px);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
    }

    .episode-left-info {
        align-items: center;
        gap: 16px;
        min-width: 0;
    }

    .play-indicator-circle {
        width: 36px;
        height: 36px;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.08);
        justify-content: center;
        align-items: center;
        transition: background 0.2s ease, transform 0.2s ease;
    }

    .episode-row-card:hover .play-indicator-circle {
        background: rgba(255, 255, 255, 0.2);
        transform: scale(1.08);
    }

    .episode-text-block {
        gap: 4px;
        min-width: 0;
    }

    .episode-title-text {
        font-size: 16px;
        font-weight: 600;
        color: var(--main-text-color);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .episode-sub-meta {
        gap: 8px;
        align-items: center;
        font-size: 12px;
    }

    .sub-pill {
        border-radius: 4px;
        padding: 1px 6px;
    }

    .sub-pill.format {
        background: rgba(255, 255, 255, 0.07);
        color: var(--third-text-color);
    }

    .sub-pill.size {
        background: rgba(255, 255, 255, 0.07);
        color: var(--main-text-color);
        font-weight: 500;
    }

    .sub-pill.ready {
        color: #4CAF50;
    }

    .sub-pill.resume-pill {
        background: rgba(255, 152, 0, 0.15);
        color: #FF9800;
        font-weight: 500;
    }

    .episode-actions {
        align-items: center;
        gap: 10px;
    }

    .action-delete-btn {
        background: rgba(244, 67, 54, 0.08);
        border: 1px solid rgba(244, 67, 54, 0.15);
        border-radius: 8px;
        width: 32px;
        height: 32px;
        justify-content: center;
        align-items: center;
        cursor: pointer;
        transition: all 0.15s ease;
        padding: 0;
    }

    .action-delete-btn:hover {
        background: rgba(244, 67, 54, 0.25);
        border-color: rgba(244, 67, 54, 0.4);
        transform: scale(1.08);
    }

    .empty-placeholder {
        padding: 48px;
        align-items: center;
        justify-content: center;
        gap: 8px;
        background: var(--alt-background-color);
        border-radius: 14px;
    }

    .empty-icon {
        font-size: 36px;
    }

    .empty-title {
        font-size: 17px;
        font-weight: 600;
    }

    .empty-desc {
        font-size: 13px;
        color: var(--third-text-color);
    }
</style>
