<script>
    export let src, alt;
    export let skeletonZIndex = 0;

    let isLoaded = false;
    const id = window.crypto.randomUUID();

    function onImgLoad() {
        isLoaded = true;
    }
</script>

<div class="slider-item">
    {#if !isLoaded}
        <div
            class="slider-item-skeleton"
            style={skeletonZIndex ? `z-index: ${skeletonZIndex};` : ""}
        ></div>
    {/if}
    <img loading="eager" decoding="async" onload={onImgLoad} {src} alt={alt ?? "Кадр из аниме"} id={id} />
</div>

<style>
    .slider-item {
        height: 100%;
        aspect-ratio: 16 / 9;
        flex-shrink: 0;
        position: relative;
        border-radius: 14px;
        overflow: hidden;
        background-color: rgba(255, 255, 255, 0.03);
    }

    .slider-item-skeleton {
        width: 100%;
        height: 100%;
        border-radius: 14px;
        background-color: var(--skeleton-background-color, rgba(255, 255, 255, 0.06));
        position: absolute;
        top: 0;
        left: 0;
        z-index: 1;
        animation: skeletonAnimation 3s ease-in-out 100ms infinite forwards;
    }

    .slider-item img {
        width: 100%;
        height: 100%;
        border-radius: 14px;
        object-fit: cover;
        display: block;
        transition: transform 0.25s ease;
    }

    .slider-item:hover img {
        transform: scale(1.03);
    }
</style>
