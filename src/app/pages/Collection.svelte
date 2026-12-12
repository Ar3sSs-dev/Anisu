<script>
    import Preloader from "../components/gui/Preloader.svelte";
    import ProfileAvatar from "../components/profile/ProfileAvatar.svelte";
    import AnimeColumnCard from "../components/elements/AnimeColumnCard.svelte";
    import { Lottie } from "lottie-svelte";
    import AuthPlaceholder from "./AuthPlaceholder.svelte";
    import MetaInfo from "../components/gui/MetaInfo.svelte";
    import BaseModal from "../components/modal/BaseModal.svelte";
    import { pageCache } from "../components/stores/pageCache.js";
    import { get } from "svelte/store";
    import { onDestroy } from "svelte";
    import utils from "../utils.js";

    export let args = {};
    if (!args || typeof args !== 'object') args = {};
    $: if (!args || typeof args !== 'object') args = {};
    let page = 0;
    let allData = [];
    let updateInfo = false;
    let modalSubTitle = null;
    let showAuthModal = false;

    let isFavorite = false;
    let favoriteCount = 0;
    let favoritesInitialized = false;

    let infoResolved = null;
    let info;
    let posterError = false;

    function saveCache() {
        if (infoResolved) {
            pageCache.update(cache => {
                const key = `Collection_${args.id}`;
                cache[key] = {
                    page,
                    allData,
                    infoResolved
                };
                return cache;
            });
        }
    }

    function loadFromCache() {
        const key = `Collection_${args.id}`;
        const cached = get(pageCache)[key];
        if (cached) {
            page = cached.page;
            allData = cached.allData;
            info = Promise.resolve(cached.infoResolved);
            infoResolved = cached.infoResolved;
            return true;
        }
        return false;
    }

    if (!loadFromCache()) {
        info = getCollectionInfo();
    }

    $: if (info && typeof info.then === 'function') {
        info.then(data => {
            infoResolved = data;
        });
    } else if (info) {
        infoResolved = info;
    }

    onDestroy(() => {
        saveCache();
    });

    async function getCollectionInfo() {
        let base = await anixApi.collection.info(args.id);
        let releases = await anixApi.collection.getCollectionReleases(
            args.id,
            page,
        );

        return {
            info: base,
            releases: releases,
        };
    }

    async function getCollectionPage() {
        const data = await anixApi.collection.getCollectionReleases(
            args.id,
            page,
        );
        allData = allData.concat(data.content);
        updateInfo = false;
    }

    function initFavorites(collection) {
        if (collection && !favoritesInitialized) {
            isFavorite = collection.is_favorite;
            favoriteCount = collection.favorites_count ?? 0;
            favoritesInitialized = true;
        }
    }

    async function updateFavorite() {
        if (anixApi.client.token) {
            try {
                if (isFavorite) {
                    await anixApi.collection.removeCollectionFavorite(args.id);
                    favoriteCount = Math.max(0, favoriteCount - 1);
                    isFavorite = false;
                } else {
                    await anixApi.collection.addCollectionFavorite(args.id);
                    favoriteCount++;
                    isFavorite = true;
                }
            } catch (e) {
                console.error("Ошибка обновления статуса закладки коллекции:", e);
            }
        } else {
            showAuthModal = true;
        }
    }

    function goBack() {
        if (typeof updateViewportComponent === "function") {
            updateViewportComponent(3);
        }
    }

    function openCreatorProfile(creatorId) {
        if (creatorId && typeof updateViewportComponent === "function") {
            updateViewportComponent(9, creatorId);
        }
    }

    setViewportScrollEvent(async (e) => {
        if (
            e.target.scrollTop >= e.target.scrollHeight - 2000 &&
            !updateInfo
        ) {
            updateInfo = true;
            page++;
            await getCollectionPage();
        }
    });
</script>

{#await info}
    <Preloader />
{:then c}
    {#if c && c.info && c.info.collection}
        {initFavorites(c.info.collection)}
        {#key modalSubTitle}
            <MetaInfo
                subTitle={modalSubTitle === null
                    ? c.info.collection.title
                    : `${modalSubTitle} | ${c.info.collection.title}`}
            />
        {/key}

        <div class="collection-page">
            <!-- Навигационная панель -->
            <div class="nav-bar">
                <button type="button" class="back-nav-btn" onclick={goBack} title="Вернуться к коллекциям">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                        <path d="m15 18-6-6 6-6" />
                    </svg>
                    <span>К коллекциям</span>
                </button>
            </div>

            <!-- Hero-карточка коллекции -->
            <div class="collection-hero">
                <div class="hero-poster-wrap">
                    {#if c.info.collection.image && !posterError}
                        <img
                            src={c.info.collection.image}
                            class="hero-poster"
                            alt={c.info.collection.title}
                            onerror={() => (posterError = true)}
                        />
                    {:else}
                        <div class="hero-poster-placeholder">
                            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                                <rect width="18" height="18" x="3" y="3" rx="3" ry="3" />
                                <circle cx="8.5" cy="8.5" r="1.5" />
                                <path d="m21 15-5-5L5 21" />
                            </svg>
                        </div>
                    {/if}
                </div>

                <div class="hero-content">
                    <div class="hero-header">
                        <h1 class="hero-title">{c.info.collection.title}</h1>

                        <div class="hero-meta">
                            {#if c.info.collection.creator}
                                <button
                                    type="button"
                                    class="author-chip"
                                    onclick={() => openCreatorProfile(c.info.collection.creator.id)}
                                    title="Перейти в профиль автора"
                                >
                                    <div class="author-avatar-wrap">
                                        <ProfileAvatar
                                            src={c.info.collection.creator.avatar}
                                            alt={c.info.collection.creator.login}
                                            size={{ width: 26, height: 26 }}
                                        />
                                    </div>
                                    <span class="author-name">{c.info.collection.creator.login}</span>

                                    {#if c.info.collection.creator.badge}
                                        {#if c.info.collection.creator.badge.image_url?.endsWith(".json")}
                                            <div class="lottie-badge">
                                                <Lottie
                                                    path={c.info.collection.creator.badge.image_url}
                                                    container={document.querySelector(".lottie-badge")}
                                                    autoplay={true}
                                                    renderer="svg"
                                                />
                                            </div>
                                        {:else}
                                            <img
                                                height="18"
                                                width="18"
                                                src={c.info.collection.creator.badge.image_url}
                                                alt={c.info.collection.creator.badge.name}
                                            />
                                        {/if}
                                    {/if}

                                    {#if c.info.collection.creator.is_verified}
                                        <svg class="verified-icon" width="14" height="14" viewBox="0 0 24 24" fill="#3b82f6" title="Верифицирован">
                                            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                                        </svg>
                                    {/if}
                                </button>
                            {/if}

                            {#if c.info.collection.creation_date}
                                <span class="meta-separator">•</span>
                                <span class="date-text">
                                    Создана: {utils.returnTimeString(c.info.collection.creation_date * 1000, true)}
                                </span>
                            {/if}

                            {#if c.info.collection.last_update_date && c.info.collection.last_update_date !== c.info.collection.creation_date}
                                <span class="meta-separator">•</span>
                                <span class="date-text">
                                    Обновлена: {utils.returnTimeString(c.info.collection.last_update_date * 1000, true)}
                                </span>
                            {/if}
                        </div>

                        {#if c.info.collection.description}
                            <p class="hero-description">{c.info.collection.description}</p>
                        {:else}
                            <p class="hero-description empty-desc">Описание подборки отсутствует</p>
                        {/if}
                    </div>

                    <div class="hero-actions">
                        <button
                            type="button"
                            class="action-fav-btn"
                            class:favorited={isFavorite}
                            onclick={updateFavorite}
                            title={isFavorite ? "Удалить из закладок" : "Добавить в закладки"}
                        >
                            <svg
                                width="15"
                                height="15"
                                viewBox="0 0 24 24"
                                fill={isFavorite ? "currentColor" : "none"}
                                stroke="currentColor"
                                stroke-width="2.2"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                            >
                                <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
                            </svg>
                            <span>{isFavorite ? "В закладках" : "В закладки"}</span>
                            <span class="fav-count-pill">{favoriteCount}</span>
                        </button>

                        <div class="stat-capsule" title="Количество аниме в подборке">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <rect width="20" height="15" x="2" y="7" rx="2" />
                                <path d="m4 11 2-8 3 1-2 8" />
                                <path d="m9 11 2-8 3 1-2 8" />
                                <path d="m14 11 2-8 3 1-2 8" />
                                <path d="M2 11h20" />
                            </svg>
                            <span>{c.releases.total_count} {utils.getNumericWord(c.releases.total_count, ["релиз", "релиза", "релизов"])}</span>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Секция тайтлов -->
            <div class="releases-section">
                <div class="releases-section-head">
                    <h2 class="section-title">Тайтлы подборки</h2>
                    <span class="section-badge">{c.releases.total_count}</span>
                </div>

                <div class="cards-grid">
                    {#each c.releases.content as release (release.id)}
                        <AnimeColumnCard anime={release} />
                    {/each}
                    {#each allData as release (release.id)}
                        <AnimeColumnCard anime={release} />
                    {/each}
                </div>
            </div>
        </div>
    {:else}
        <div class="empty-state-box">
            <span class="empty-state-title">Коллекция не найдена</span>
            <span class="empty-state-subtitle">Возможно, она была удалена или скрыта автором</span>
            <button type="button" class="back-nav-btn" onclick={goBack}>
                <span>← Вернуться к коллекциям</span>
            </button>
        </div>
    {/if}
{:catch error}
    <div class="empty-state-box">
        <span class="empty-state-title">Ошибка при загрузке коллекции</span>
        <span class="empty-state-subtitle">{error?.message || "Не удалось связаться с сервером"}</span>
        <button type="button" class="back-nav-btn" onclick={() => { info = getCollectionInfo(); }}>
            <span>Повторить попытку</span>
        </button>
    </div>
{/await}

<BaseModal
    modalComponent={AuthPlaceholder}
    showed={showAuthModal}
    bind:modalTitle={modalSubTitle}
    modalSize={{ width: "70%", height: "90%" }}
    on:closeModal={() => (showAuthModal = false)}
/>

<style>
    .collection-page {
        max-width: 1200px;
        margin: 0 auto;
        padding: 16px 28px 48px;
        width: 100%;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: 20px;
    }

    .nav-bar {
        display: flex;
        align-items: center;
    }

    .back-nav-btn {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 9px;
        padding: 7px 14px;
        color: var(--secondary-text-color, #a5a5a5);
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        transition: background-color 0.18s ease, color 0.18s ease, border-color 0.18s ease;
        outline: none;
    }

    .back-nav-btn:hover {
        background: rgba(255, 255, 255, 0.09);
        border-color: rgba(255, 255, 255, 0.15);
        color: #ffffff;
    }

    .collection-hero {
        display: flex;
        flex-direction: row;
        align-items: stretch;
        gap: 24px;
        background: #181818;
        border: 1px solid rgba(255, 255, 255, 0.07);
        border-radius: 20px;
        padding: 22px;
        box-shadow: 0 12px 36px rgba(0, 0, 0, 0.4);
        box-sizing: border-box;
    }

    .hero-poster-wrap {
        width: 320px;
        min-width: 320px;
        height: 180px;
        border-radius: 14px;
        overflow: hidden;
        position: relative;
        background: linear-gradient(135deg, #242424 0%, #151515 100%);
        border: 1px solid rgba(255, 255, 255, 0.06);
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
        flex-shrink: 0;
    }

    .hero-poster {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
        transition: transform 0.35s cubic-bezier(0.25, 0.46, 0.45, 0.94);
    }

    .collection-hero:hover .hero-poster {
        transform: scale(1.03);
    }

    .hero-poster-placeholder {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        color: rgba(255, 255, 255, 0.2);
    }

    .hero-content {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        flex: 1;
        min-width: 0;
        gap: 16px;
    }

    .hero-header {
        display: flex;
        flex-direction: column;
        min-width: 0;
    }

    .hero-title {
        font-size: 22px;
        font-weight: 800;
        color: var(--main-text-color, #ffffff);
        line-height: 1.3;
        margin: 0 0 10px 0;
        word-break: break-word;
    }

    .hero-meta {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
        margin-bottom: 12px;
        font-size: 13px;
        color: var(--secondary-text-color, #a0a0a0);
    }

    .author-chip {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid rgba(255, 255, 255, 0.07);
        border-radius: 20px;
        padding: 3px 10px 3px 4px;
        color: inherit;
        cursor: pointer;
        outline: none;
        transition: background-color 0.18s ease, border-color 0.18s ease;
    }

    .author-chip:hover {
        background: rgba(255, 255, 255, 0.08);
        border-color: rgba(255, 255, 255, 0.14);
    }

    .author-avatar-wrap {
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .author-name {
        font-size: 13px;
        font-weight: 600;
        color: #ffffff;
    }

    .verified-icon {
        flex-shrink: 0;
    }

    .meta-separator {
        opacity: 0.35;
        font-size: 12px;
    }

    .date-text {
        font-size: 12px;
        color: var(--third-text-color, #888888);
    }

    .hero-description {
        font-size: 13.5px;
        line-height: 1.55;
        color: #b0b0b0;
        margin: 0;
        white-space: pre-line;
        max-height: 90px;
        overflow-y: auto;
        padding-right: 4px;
    }

    .hero-description.empty-desc {
        color: #666666;
        font-style: italic;
    }

    .hero-actions {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 12px;
        margin-top: auto;
        padding-top: 4px;
    }

    .action-fav-btn {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 8px 16px;
        border-radius: 10px;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.09);
        color: #ffffff;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        outline: none;
        transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease, transform 0.15s ease;
    }

    .action-fav-btn:hover {
        background: rgba(255, 255, 255, 0.1);
        border-color: rgba(255, 255, 255, 0.18);
        transform: translateY(-1px);
    }

    .action-fav-btn.favorited {
        background: rgba(255, 107, 74, 0.16);
        border-color: rgba(255, 107, 74, 0.4);
        color: #ff9d85;
    }

    .action-fav-btn.favorited:hover {
        background: rgba(255, 107, 74, 0.22);
        border-color: rgba(255, 107, 74, 0.55);
    }

    .fav-count-pill {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 2px 7px;
        border-radius: 6px;
        background: rgba(255, 255, 255, 0.08);
        font-size: 11.5px;
        font-weight: 700;
    }

    .action-fav-btn.favorited .fav-count-pill {
        background: rgba(255, 107, 74, 0.25);
        color: #ffffff;
    }

    .stat-capsule {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 8px 14px;
        border-radius: 10px;
        background: rgba(255, 255, 255, 0.03);
        border: 1px solid rgba(255, 255, 255, 0.06);
        font-size: 13px;
        font-weight: 600;
        color: var(--secondary-text-color, #999999);
    }

    .releases-section {
        display: flex;
        flex-direction: column;
        gap: 12px;
        margin-top: 8px;
    }

    .releases-section-head {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 0 4px;
    }

    .section-title {
        font-size: 18px;
        font-weight: 700;
        color: var(--main-text-color, #ffffff);
        margin: 0;
    }

    .section-badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 2px 8px;
        border-radius: 6px;
        background: rgba(255, 255, 255, 0.06);
        color: var(--secondary-text-color, #999999);
        font-size: 12px;
        font-weight: 600;
    }

    .empty-state-box {
        margin: 80px auto;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: 12px;
        max-width: 400px;
    }

    .empty-state-title {
        font-size: 18px;
        font-weight: 700;
        color: var(--main-text-color, #ffffff);
    }

    .empty-state-subtitle {
        font-size: 14px;
        color: var(--secondary-text-color, #999999);
    }

    .lottie-badge {
        height: 18px;
        width: 18px;
    }

    @media (max-width: 860px) {
        .collection-hero {
            flex-direction: column;
            padding: 16px;
        }

        .hero-poster-wrap {
            width: 100%;
            min-width: 100%;
            height: 200px;
        }
    }
</style>

