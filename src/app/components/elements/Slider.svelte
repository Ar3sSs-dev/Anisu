<script>
    import SliderItem from "./SliderItem.svelte";

    export let images = [];
    export let params = {
        id: "slide",
    };

    let isScrolling = false;

    function scroll(type) {
        if (isScrolling) return;
        const element = document.querySelector(`#${params.id}`);
        if (!element) return;

        const scrollAmount = Math.max(240, element.clientWidth * 0.75);

        if (type.toLowerCase() === "right") {
            isScrolling = true;
            element.scrollBy({ left: scrollAmount, behavior: "smooth" });
            setTimeout(() => (isScrolling = false), 450);
        } else if (type.toLowerCase() === "left") {
            isScrolling = true;
            element.scrollBy({ left: -scrollAmount, behavior: "smooth" });
            setTimeout(() => (isScrolling = false), 450);
        }
    }
</script>

<div class="slider-wrapper">
    <button
        type="button"
        class="slider-nav-btn back"
        onclick={() => scroll("left")}
        aria-label="Предыдущие кадры"
    >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="15 18 9 12 15 6"></polyline>
        </svg>
    </button>

    <div id={params.id} class="slider-track">
        {#each images as img, idx (img || idx)}
            <SliderItem src={img} alt="Кадр {idx + 1}" />
        {/each}
    </div>

    <button
        type="button"
        class="slider-nav-btn next"
        onclick={() => scroll("right")}
        aria-label="Следующие кадры"
    >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="9 18 15 12 9 6"></polyline>
        </svg>
    </button>
</div>

<style>
    .slider-wrapper {
        position: relative;
        width: 100%;
        max-width: 1080px;
        height: clamp(140px, 22vh, 230px);
        display: flex;
        align-items: stretch;
        box-sizing: border-box;
    }

    .slider-track {
        position: relative;
        width: 100%;
        height: 100%;
        display: flex;
        flex-direction: row;
        align-items: stretch;
        gap: 12px;
        overflow-x: auto;
        overflow-y: hidden;
        scroll-behavior: smooth;
        scrollbar-width: none;
        -ms-overflow-style: none;
        box-sizing: border-box;
        border-radius: 14px;
    }

    .slider-track::-webkit-scrollbar {
        display: none;
    }

    .slider-nav-btn {
        position: absolute;
        top: 50%;
        transform: translateY(-50%);
        z-index: 10;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 36px;
        height: 36px;
        border-radius: 50%;
        background-color: rgba(24, 24, 27, 0.85);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(255, 255, 255, 0.14);
        color: #ffffff;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5);
        cursor: pointer;
        transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        padding: 0;
        opacity: 0.9;
    }

    .slider-nav-btn:hover {
        background-color: rgba(40, 40, 45, 0.98);
        border-color: rgba(255, 255, 255, 0.3);
        transform: translateY(-50%) scale(1.08);
        opacity: 1;
    }

    .slider-nav-btn:active {
        transform: translateY(-50%) scale(0.95);
    }

    .back {
        left: 8px;
    }

    .next {
        right: 8px;
    }
</style>
