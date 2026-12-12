<script>
    import AnimePoster from "../release/AnimePoster.svelte";
    import Dot from "./Dot.svelte";

    export let anime;
    export let currentRelease;

    function handleClick() {
        if (!currentRelease && anime?.id) {
            updateViewportComponent(8, { id: anime.id });
        }
    }
</script>

<button
    class="related-anime-item"
    class:current={currentRelease}
    type="button"
    onclick={handleClick}
>
    <div class="poster-box">
        <AnimePoster
            size={{ width: 56, height: 82 }}
            posterInfo={{ poster: anime.image, title: anime.title }}
            shadow={true}
            borderRadius={10}
        />
    </div>
    <div class="related-anime-item-info">
        <div class="related-anime-item-title">
            <span class="title-text" title={anime.title_ru || anime.title || ""}>
                {anime.title_ru || anime.title || ""}
            </span>
            {#if currentRelease}
                <span class="current-badge">Вы здесь</span>
            {/if}
        </div>

        <div class="related-anime-item-meta">
            {#if anime.year}
                <span class="meta-year">{anime.year} г.</span>
            {/if}
            {#if anime.grade != null && anime.status?.id !== 3}
                <Dot size={{ width: 3, height: 3 }} />
                <span class="grade-text">{anime.grade.toFixed(2)} ★</span>
            {/if}
            {#if anime.category?.name}
                <Dot size={{ width: 3, height: 3 }} />
                <span class="meta-type">{anime.category.name}</span>
            {/if}
        </div>
    </div>
</button>

<style>
    .related-anime-item {
        display: flex;
        flex-direction: row;
        align-items: center;
        margin-bottom: 8px;
        border-radius: 12px;
        padding: 8px 10px;
        transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        cursor: pointer;
        background: transparent;
        border: 1px solid transparent;
        width: 100%;
        text-align: left;
        box-sizing: border-box;
    }

    .related-anime-item:hover:not(.current) {
        background-color: var(--alt-background-color, rgba(255, 255, 255, 0.05));
        border-color: rgba(255, 255, 255, 0.08);
        transform: translateX(4px);
    }

    .related-anime-item.current {
        background: linear-gradient(
            90deg,
            rgba(255, 107, 74, 0.12) 0%,
            rgba(255, 107, 74, 0.04) 100%
        );
        border-color: rgba(255, 107, 74, 0.35);
        cursor: default;
    }

    .poster-box {
        flex-shrink: 0;
    }

    .related-anime-item-info {
        display: flex;
        flex-direction: column;
        justify-content: center;
        margin-left: 14px;
        flex-grow: 1;
        min-width: 0;
    }

    .related-anime-item-title {
        font-size: 14px;
        font-weight: 700;
        color: var(--main-text-color);
        margin-bottom: 4px;
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: 8px;
    }

    .title-text {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        flex-shrink: 1;
        min-width: 0;
    }

    .current-badge {
        font-size: 10px;
        font-weight: 700;
        background: var(--accent-primary, #ff6b4a);
        color: #ffffff;
        padding: 2px 7px;
        border-radius: 6px;
        letter-spacing: 0.2px;
        white-space: nowrap;
        flex-shrink: 0;
        box-shadow: 0 2px 6px rgba(255, 107, 74, 0.4);
    }

    .related-anime-item-meta {
        display: flex;
        flex-direction: row;
        align-items: center;
        font-size: 12px;
        color: var(--secondary-text-color, #a8a29e);
        font-weight: 600;
        gap: 6px;
        flex-wrap: wrap;
    }

    .meta-year {
        color: #e2deda;
    }

    .grade-text {
        color: #f59e0b;
        font-weight: 700;
    }

    .meta-type {
        color: #a8a29e;
        background: rgba(255, 255, 255, 0.06);
        padding: 1px 6px;
        border-radius: 4px;
        font-size: 11px;
    }
</style>