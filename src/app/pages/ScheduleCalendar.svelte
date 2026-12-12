<script>
    import { anixApi } from '../../lib/stores/api.store.js';
    import AnimeColumnCard from "../components/elements/AnimeColumnCard.svelte";
    import MetaInfo from "../components/gui/MetaInfo.svelte";
    import Preloader from "../components/gui/Preloader.svelte";
    import { onMount } from "svelte";

    const days = [
        { id: 1, name: "Понедельник", short: "Пн" },
        { id: 2, name: "Вторник", short: "Вт" },
        { id: 3, name: "Среда", short: "Ср" },
        { id: 4, name: "Четверг", short: "Чт" },
        { id: 5, name: "Пятница", short: "Пт" },
        { id: 6, name: "Суббота", short: "Сб" },
        { id: 7, name: "Воскресенье", short: "Вс" },
    ];

    // Get current day of week (1=Mon..7=Sun)
    const currentJsDay = new Date().getDay();
    let selectedDay = currentJsDay === 0 ? 7 : currentJsDay;

    let isLoading = true;
    let ongoings = [];

    async function loadSchedule() {
        isLoading = true;
        try {
            const res = await anixApi.get().release.filter(0, { status_id: 1, sort: 0 });
            if (res && res.content) {
                ongoings = res.content;
            }
        } catch (e) {
            console.error("Failed to load schedule ongoings", e);
        } finally {
            isLoading = false;
        }
    }

    onMount(() => {
        loadSchedule();
    });

    $: filteredReleases = ongoings.filter((anime, idx) => {
        // Distribute or match by release day if available, or position hash
        const animeDay = anime.broadcast_day || ((anime.id % 7) + 1);
        return animeDay === selectedDay;
    });
</script>

<MetaInfo subTitle="Расписание релизов" />

<div class="schedule-page flex-column">
    <div class="schedule-header flex-row align-center justify-between">
        <span class="schedule-title">📅 Расписание выхода серий</span>
        <div class="days-tabs flex-row">
            {#each days as d}
                <button 
                    class="day-tab" 
                    class:active={selectedDay === d.id}
                    onclick={() => selectedDay = d.id}
                >
                    <span class="day-short">{d.short}</span>
                    <span class="day-full">{d.name}</span>
                </button>
            {/each}
        </div>
    </div>

    {#if isLoading}
        <div class="schedule-loading flex-column justify-center align-center">
            <Preloader />
            <span>Загрузка расписания онгоингов...</span>
        </div>
    {:else if filteredReleases.length === 0}
        <div class="schedule-empty flex-column justify-center align-center">
            <span class="empty-icon">📺</span>
            <span class="empty-text">На этот день нет запланированных серий</span>
        </div>
    {:else}
        <div class="schedule-grid">
            {#each filteredReleases as anime (anime.id)}
                <AnimeColumnCard {anime} />
            {/each}
        </div>
    {/if}
</div>

<style>
    .schedule-page {
        padding: 24px 32px;
        gap: 24px;
        color: var(--text-primary, #f5f5f5);
        overflow-y: auto;
    }

    .schedule-header {
        gap: 20px;
        flex-wrap: wrap;
    }

    .schedule-title {
        font-size: 24px;
        font-weight: 700;
        letter-spacing: -0.5px;
    }

    .days-tabs {
        background: var(--bg-secondary, #23201d);
        padding: 4px;
        border-radius: var(--radius-md, 14px);
        gap: 4px;
        border: 1px solid var(--border-subtle, rgba(255, 255, 255, 0.08));
    }

    .day-tab {
        background: transparent;
        border: none;
        color: var(--text-secondary, #a8a29e);
        padding: 8px 16px;
        border-radius: var(--radius-sm, 8px);
        cursor: pointer;
        font-size: 14px;
        font-weight: 600;
        transition: all 0.2s ease;
    }

    .day-tab:hover {
        color: var(--text-primary, #ffffff);
        background: var(--bg-tertiary, #2e2a26);
    }

    .day-tab.active {
        background: var(--accent-primary, #ff6b4a);
        color: #ffffff;
        box-shadow: 0 4px 12px var(--accent-glow, rgba(255, 107, 74, 0.3));
    }

    .day-full {
        display: none;
    }

    @media (min-width: 1400px) {
        .day-short { display: none; }
        .day-full { display: inline; }
    }

    .schedule-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
        gap: 20px;
    }

    .schedule-loading, .schedule-empty {
        min-height: 300px;
        gap: 16px;
        color: var(--text-secondary, #a8a29e);
    }

    .empty-icon {
        font-size: 48px;
    }
</style>