<script>
    import AnimeColumnCard from "../components/elements/AnimeColumnCard.svelte";
    import MetaInfo from "../components/gui/MetaInfo.svelte";
    import Preloader from "../components/gui/Preloader.svelte";
    import AuthPlaceholder from "./AuthPlaceholder.svelte";
    import utils from "../utils";
    import OfflineRelease from "./OfflineRelease.svelte";

    import { onMount, onDestroy } from "svelte";
    import { downloadProgressStore, downloadEventStore } from "../components/stores/downloadProgressStore";
    import { offlineTotalCount } from "../components/stores/contextMenuStore.js";

    let releases = [];
    let activeDownloads = [];
    let isLoading = true;

    $: progresses = $downloadProgressStore;

    async function refreshData() {
        if (!window.offlineApi) {
            isLoading = false;
            return;
        }
        try {
            const [lib, active] = await Promise.all([
                offlineApi.getLibrary().catch(() => []),
                offlineApi.getActiveDownloads().catch(() => [])
            ]);
            releases = lib || [];
            activeDownloads = active || [];
            const extraActive = (activeDownloads || []).filter(a => !(releases || []).find(r => r.id === a.animeMeta?.id)).length;
            $offlineTotalCount = (releases?.length || 0) + extraActive;
        } finally {
            isLoading = false;
        }
    }

    let unsubEvents;
    let pollInterval;

    onMount(() => {
        refreshData();

        if (downloadEventStore) {
            unsubEvents = downloadEventStore.subscribe(event => {
                if (!event) return;
                // Full reload on complete (100%), cancel (-1), or error
                if (event.percent === 100 || event.percent === -1 || event.type === 'error') {
                    refreshData();
                } else if (typeof event.percent === 'number') {
                    // Update progress in-place for active downloads array to trigger instant reactivity
                    let changed = false;
                    for (const d of activeDownloads) {
                        if (d.downloadId === event.id || `${d.animeMeta?.id}_${d.episodeMeta?.id}` === event.id) {
                            if (d.percent !== event.percent) {
                                d.percent = event.percent;
                                changed = true;
                            }
                        }
                    }
                    if (changed) {
                        activeDownloads = [...activeDownloads];
                    }
                }
            });
        }

        // Periodic poll every 2.5 seconds to sync external download starts/cancels
        pollInterval = setInterval(() => {
            refreshData();
        }, 2500);
    });

    onDestroy(() => {
        if (unsubEvents) unsubEvents();
        if (pollInterval) clearInterval(pollInterval);
    });

    // Group active downloads by animeId, dynamically advancing to next episode when one finishes
    $: activeAnime = (() => {
        const groups = {};
        for (const d of activeDownloads) {
            const aId = d.animeMeta?.id;
            if (!aId) continue;
            const p = progresses[d.downloadId] ?? d.percent ?? 0;

            if (!groups[aId]) {
                groups[aId] = {
                    ...d.animeMeta,
                    episodes_count: 0,
                    activeEpId: d.episodeMeta?.id,
                    downloadId: d.downloadId,
                    percent: p
                };
            } else {
                const currentP = progresses[groups[aId].downloadId] ?? groups[aId].percent ?? 0;
                // If currently tracked episode finished (100%) but this episode is active/queued, advance!
                if (currentP >= 100 && p < 100) {
                    groups[aId].activeEpId = d.episodeMeta?.id;
                    groups[aId].downloadId = d.downloadId;
                    groups[aId].percent = p;
                } else if (p > 0 && p < 100 && currentP === -2) {
                    // Prioritize currently downloading over queued
                    groups[aId].activeEpId = d.episodeMeta?.id;
                    groups[aId].downloadId = d.downloadId;
                    groups[aId].percent = p;
                }
            }
        }
        // Filter out completed ones (they will be rendered in releases)
        return Object.values(groups).filter(a => {
            const p = progresses[a.downloadId] ?? a.percent ?? 0;
            return p < 100;
        });
    })();

    $: completedReleases = releases.filter(r => !activeAnime.find(a => a.id === r.id));

</script>

<MetaInfo subTitle="Загрузки" />

<div tabindex="-1" class="releases-container flex-column">
    {#if isLoading && releases.length === 0 && activeAnime.length === 0}
        <Preloader />
    {:else if completedReleases.length === 0 && activeAnime.length === 0}
        <div class="empty-state">У вас пока нет скачанных серий.</div>
    {:else}
        <div class="cards-grid">
            {#each activeAnime as anime (anime.id)}
                {@const p = progresses[anime.downloadId] ?? anime.percent ?? 0}
                {@const libAnime = releases.find(r => r.id === anime.id)}
                <AnimeColumnCard 
                    onClickOverride={() => updateViewportComponent(OfflineRelease, { anime: { id: anime.id, title_ru: anime.title_ru || anime.title || anime.name, image: anime.image, episodes: libAnime?.episodes || [], episodes_total: libAnime?.episodes_total || anime.episodes_total || 0 } })}
                    anime={{
                    id: anime.id,
                    title_ru: anime.title_ru || anime.title || anime.name || 'Загрузка...',
                    image: anime.image,
                    episodes_released: libAnime?.episodes?.length || 0,
                    episodes_total: libAnime?.episodes_total || libAnime?.episodes?.length || 0,
                    grade: anime.grade ?? null,
                    status: anime.status ?? null,
                    profile_list_status: anime.profile_list_status ?? 0
                }}>
                    <div class="offline-active-meta">
                        <div class="offline-active-header">
                            <span class="offline-active-label" class:queued={p === -2}>
                                {#if p === -2}
                                    В очереди
                                {:else}
                                    Загрузка {Math.round(p)}%
                                {/if}
                            </span>
                            <button class="offline-card-cancel-btn" onclick={async (e) => {
                                e.stopPropagation();
                                if (anime.activeEpId) {
                                    await offlineApi.cancelDownload(anime.id, anime.activeEpId);
                                } else {
                                    await offlineApi.cancelAllDownloads(anime.id);
                                }
                                downloadProgressStore.update(s => { delete s[anime.downloadId]; return { ...s }; });
                                refreshData();
                            }} title="Отменить загрузку">
                                ✕
                            </button>
                        </div>
                        <div class="offline-track">
                            <div class="offline-fill" class:queued={p === -2} style="width: {p === -2 ? '100%' : `${Math.max(4, Math.round(p))}%`}"></div>
                        </div>
                    </div>
                </AnimeColumnCard>
            {/each}
            {#each completedReleases as Release (Release.id)}
                <AnimeColumnCard 
                    onClickOverride={() => updateViewportComponent(OfflineRelease, { anime: Release })}
                    anime={{
                    id: Release.id,
                    title_ru: Release.title_ru || Release.title || Release.name || 'Без названия',
                    image: Release.image,
                    episodes_released: Release.episodes?.length || 0,
                    episodes_total: Release.episodes_total || Release.episodes?.length || 0,
                    grade: Release.grade ?? null,
                    status: Release.status ?? null,
                    profile_list_status: Release.profile_list_status ?? 0
                }} />
            {/each}
        </div>
    {/if}
</div>

<style>
    .empty-state {
        display: flex;
        justify-content: center;
        align-items: center;
        height: 100%;
        color: var(--third-text-color);
        font-size: 16px;
    }


    .cards-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
        gap: 20px;
        padding: 20px;
    }

    .releases-container {
        width: 100%;
        height: 100%;
        overflow-y: auto;
    }

    .offline-active-meta {
        display: flex;
        flex-direction: column;
        gap: 4px;
        margin-top: -4px;
        margin-bottom: 6px;
        width: 100%;
    }

    .offline-active-header {
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
    }

    .offline-active-label {
        color: #4CAF50;
        font-size: 13px;
        font-weight: bold;
    }

    .offline-active-label.queued {
        color: #FFC107;
    }

    .offline-card-cancel-btn {
        background: rgba(244, 67, 54, 0.15);
        border: 1px solid rgba(244, 67, 54, 0.3);
        color: #ff5252;
        border-radius: 50%;
        width: 18px;
        height: 18px;
        font-size: 11px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: background 0.15s, transform 0.15s;
        padding: 0;
    }

    .offline-card-cancel-btn:hover {
        background: rgba(244, 67, 54, 0.35);
        transform: scale(1.15);
    }

    .offline-track {
        width: 100%;
        height: 4px;
        background: rgba(255, 255, 255, 0.08);
        border-radius: 2px;
        overflow: hidden;
    }

    .offline-fill {
        height: 100%;
        background: #4CAF50;
        border-radius: 2px;
        will-change: width;
        transition: width 0.3s ease;
    }

    .offline-fill.queued {
        background: #FFC107;
        opacity: 0.6;
    }
</style>
