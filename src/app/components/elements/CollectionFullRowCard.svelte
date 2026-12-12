<script>
    import utils from "../../utils.js";

    export let collection;

    let imgError = false;

    function handleCardClick() {
        if (typeof updateViewportComponent === "function") {
            updateViewportComponent(12, { id: collection.id });
        }
    }

    function handleAuthorClick(e) {
        e.stopPropagation();
        if (collection?.creator?.id && typeof updateViewportComponent === "function") {
            updateViewportComponent(9, collection.creator.id);
        }
    }

    function handleKeyDown(e) {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleCardClick();
        }
    }
</script>

<div
    class="collection-card"
    role="button"
    tabindex="0"
    onclick={handleCardClick}
    onkeydown={handleKeyDown}
>
    <div class="poster-wrap">
        {#if collection.image && !imgError}
            <img
                loading="lazy"
                decoding="async"
                src={collection.image}
                alt={collection.title ?? "Постер коллекции"}
                class="poster-img"
                onerror={() => (imgError = true)}
            />
        {:else}
            <div class="poster-placeholder">
                <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <rect width="18" height="18" x="3" y="3" rx="3" ry="3" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <path d="m21 15-5-5L5 21" />
                </svg>
            </div>
        {/if}
    </div>

    <div class="collection-body">
        <div class="collection-main">
            <h3 class="collection-title">{collection.title}</h3>

            {#if collection.creator || collection.creation_date}
                <div class="collection-meta">
                    {#if collection.creator}
                        <button
                            type="button"
                            class="author-badge"
                            onclick={handleAuthorClick}
                            title="Открыть профиль автора"
                        >
                            {#if collection.creator.avatar}
                                <img
                                    src={collection.creator.avatar}
                                    alt={collection.creator.login}
                                    class="author-avatar"
                                    loading="lazy"
                                />
                            {:else}
                                <div class="author-avatar-stub">
                                    {(collection.creator.login || "?")[0].toUpperCase()}
                                </div>
                            {/if}
                            <span class="author-login">{collection.creator.login}</span>
                            {#if collection.creator.is_verified}
                                <svg class="verified-icon" width="13" height="13" viewBox="0 0 24 24" fill="#3b82f6" title="Верифицирован">
                                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                                </svg>
                            {/if}
                        </button>
                    {/if}

                    {#if collection.creator && collection.creation_date}
                        <span class="meta-dot">•</span>
                    {/if}

                    {#if collection.creation_date}
                        <span class="collection-date">
                            {utils?.returnTimeString ? utils.returnTimeString(collection.creation_date * 1000, true) : ""}
                        </span>
                    {/if}
                </div>
            {/if}

            {#if collection.description}
                <p class="collection-desc">{collection.description}</p>
            {/if}
        </div>

        <div class="collection-footer">
            <div class="stats-group">
                <div class="stat-badge" title="В закладках">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
                    </svg>
                    <span>{collection.favorites_count ?? 0}</span>
                </div>

                <div class="stat-badge" title="Комментарии">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    </svg>
                    <span>{collection.comment_count ?? 0}</span>
                </div>
            </div>

            <div class="view-link">
                <span class="view-link-text">Открыть</span>
                <svg class="view-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="m9 18 6-6-6-6" />
                </svg>
            </div>
        </div>
    </div>
</div>

<style>
    .collection-card {
        display: flex;
        flex-direction: row;
        align-items: stretch;
        gap: 18px;
        background: #181818;
        border: 1px solid rgba(255, 255, 255, 0.07);
        border-radius: 16px;
        padding: 14px;
        cursor: pointer;
        outline: none;
        user-select: none;
        transition: background-color 0.2s cubic-bezier(0.25, 0.46, 0.45, 0.94),
                    border-color 0.2s ease,
                    box-shadow 0.2s ease,
                    transform 0.2s cubic-bezier(0.25, 0.46, 0.45, 0.94);
        box-sizing: border-box;
    }

    .collection-card:hover {
        background-color: #1e1e1e;
        border-color: rgba(255, 107, 74, 0.35);
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
        transform: translateY(-2px);
    }

    .collection-card:focus-visible {
        border-color: #ff6b4a;
        box-shadow: 0 0 0 2px rgba(255, 107, 74, 0.3);
    }

    .collection-card:active {
        transform: translateY(0);
        background-color: #1a1a1a;
        transition-duration: 0.08s;
    }

    .poster-wrap {
        width: 220px;
        min-width: 220px;
        height: 124px;
        border-radius: 12px;
        overflow: hidden;
        position: relative;
        background: linear-gradient(135deg, #222222 0%, #141414 100%);
        border: 1px solid rgba(255, 255, 255, 0.05);
        flex-shrink: 0;
    }

    .poster-img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
        transition: transform 0.35s cubic-bezier(0.25, 0.46, 0.45, 0.94);
    }

    .collection-card:hover .poster-img {
        transform: scale(1.04);
    }

    .poster-placeholder {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        color: rgba(255, 255, 255, 0.2);
    }

    .collection-body {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        flex: 1;
        min-width: 0;
        gap: 10px;
        padding: 2px 4px 2px 0;
    }

    .collection-main {
        display: flex;
        flex-direction: column;
        min-width: 0;
    }

    .collection-title {
        font-size: 16px;
        font-weight: 700;
        color: var(--main-text-color, #ffffff);
        line-height: 1.35;
        margin: 0 0 6px 0;
        overflow: hidden;
        text-overflow: ellipsis;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        transition: color 0.18s ease;
    }

    .collection-card:hover .collection-title {
        color: #ff9d85;
    }

    .collection-meta {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
        margin-bottom: 6px;
        font-size: 12px;
        color: var(--secondary-text-color, #999999);
    }

    .author-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background: transparent;
        border: none;
        padding: 0;
        margin: 0;
        cursor: pointer;
        color: inherit;
        font: inherit;
        outline: none;
        transition: opacity 0.18s ease;
    }

    .author-badge:hover {
        opacity: 0.85;
    }

    .author-badge:hover .author-login {
        color: #ffffff;
        text-decoration: underline;
    }

    .author-avatar {
        width: 18px;
        height: 18px;
        border-radius: 50%;
        object-fit: cover;
        display: block;
        border: 1px solid rgba(255, 255, 255, 0.15);
    }

    .author-avatar-stub {
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: #333333;
        color: #ffffff;
        font-size: 10px;
        font-weight: 700;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .author-login {
        font-size: 12px;
        font-weight: 600;
        color: var(--secondary-text-color, #a5a5a5);
        transition: color 0.18s ease;
    }

    .verified-icon {
        flex-shrink: 0;
    }

    .meta-dot {
        opacity: 0.4;
        font-size: 11px;
    }

    .collection-date {
        font-size: 12px;
        color: var(--third-text-color, #777777);
    }

    .collection-desc {
        font-size: 13px;
        line-height: 1.45;
        color: var(--third-text-color, #8e8e8e);
        margin: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
    }

    .collection-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-top: auto;
        padding-top: 4px;
    }

    .stats-group {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .stat-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 4px 10px;
        border-radius: 8px;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid rgba(255, 255, 255, 0.06);
        font-size: 12px;
        font-weight: 600;
        color: var(--secondary-text-color, #a5a5a5);
        transition: background-color 0.18s ease, color 0.18s ease, border-color 0.18s ease;
    }

    .collection-card:hover .stat-badge {
        background: rgba(255, 255, 255, 0.06);
        color: #d1d1d1;
    }

    .view-link {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font-size: 12px;
        font-weight: 600;
        color: var(--secondary-text-color, #888888);
        transition: color 0.18s ease, transform 0.18s ease;
    }

    .view-arrow {
        transition: transform 0.2s cubic-bezier(0.25, 0.46, 0.45, 0.94);
    }

    .collection-card:hover .view-link {
        color: #ff9d85;
    }

    .collection-card:hover .view-arrow {
        transform: translateX(3px);
    }

    @media (max-width: 768px) {
        .poster-wrap {
            width: 170px;
            min-width: 170px;
            height: 96px;
        }

        .collection-card {
            gap: 14px;
            padding: 10px;
        }
    }
</style>