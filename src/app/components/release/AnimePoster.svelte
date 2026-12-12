<script>
    export let size;
    export let posterInfo;
    export let shadow = false;
    export let borderRadius = 20;
    export let posterStyle = 0;
    export let zIndex = 0;

    let isLoading = true;

    let posterStyles = [
        { color: "", text: "", borderEnabled: false },
        {
            color: "--watching-color",
            shadowColor: "--watching-shadow-color",
            text: "Смотрю",
            borderEnabled: true,
        },
        {
            color: "--plan-color",
            shadowColor: "--plan-shadow-color",
            text: "В планах",
            borderEnabled: true,
        },
        {
            color: "--completed-color",
            shadowColor: "--completed-shadow-color",
            text: "Просмотрено",
            borderEnabled: true,
        },
        {
            color: "--hold-on-color",
            shadowColor: "--hold-on-shadow-color",
            text: "Отложено",
            borderEnabled: true,
        },
        {
            color: "--dropped-color",
            shadowColor: "--dropped-shadow-color",
            text: "Брошено",
            borderEnabled: true,
        },
    ];

    function getHQPosterUrl(url) {
        if (!url) return "";
        let hq = url;
        if (hq.includes('/preview/')) hq = hq.replace('/preview/', '/original/');
        if (hq.includes('_thumbnail')) hq = hq.replace('_thumbnail', '');
        if (hq.includes('w=200') || hq.includes('w=150') || hq.includes('w=300')) {
            hq = hq.replace(/w=\d+/, 'w=600');
        }
        return hq;
    }

    $: style = posterStyles[posterStyle] ?? posterStyles[0];
    $: posterSrc = getHQPosterUrl(posterInfo?.poster);
</script>

<div
    class="anime-poster"
    style="
--width: {size.width}px; 
--height: {size.height}px; 
--border-radius: {borderRadius}px; 
--shadow-color: var({style.shadowColor}); 
--color: var({style.color}, transparent); 
--border-enabled: {style.borderEnabled ? 'solid' : 'none'}; 
--z-index: {zIndex}"
>
    <div class="anime-poster-skeleton" class:hide={!isLoading}></div>
    <img
        loading="eager" decoding="async"
        class:anime-poster-shadow={shadow}
        width={size.width}
        height={size.height}
        src={posterSrc}
        alt={posterInfo?.title ?? ""}
        onload={() => (isLoading = false)}
        style:opacity={isLoading ? 0 : 1}
    />
    {#if style.borderEnabled}
        <div class="anime-poster-text">
            {style.text}
        </div>
    {/if}
</div>

<style>
    .anime-poster {
        position: relative;
        width: var(--width);
        height: var(--height);
        min-width: var(--width);
        min-height: var(--height);
        cursor: pointer;
    }

    .anime-poster img {
        width: 100%;
        height: 100%;
        border-radius: var(--border-radius);
        outline-color: var(--color);
        outline-style: var(--border-enabled);
        outline-width: 3px;
        object-fit: cover;
        backface-visibility: hidden;
        -webkit-backface-visibility: hidden;
        image-rendering: -webkit-optimize-contrast;
        display: block;
    }

    .anime-poster-skeleton {
        outline-color: var(--color);
        outline-style: var(--border-enabled);
        outline-width: 3px;
        width: var(--width);
        height: var(--height);
        border-radius: var(--border-radius);
        background-color: var(--skeleton-background-color);
        position: absolute;
        top: 0;
        left: 0;
        z-index: 1;
        animation: skeletonAnimation 3s ease-in-out 100ms infinite forwards;
    }

    .anime-poster-text {
        position: absolute;
        bottom: -2.5px;
        left: -1px;
        right: -1px;
        width: calc(100% + 2px);
        height: 30px;
        margin: 0;
        border-radius: 14px 14px var(--border-radius) var(--border-radius);
        background-color: var(--color);
        display: flex;
        justify-content: center;
        align-items: center;
        text-align: center;
        color: #ffffff;
        font-size: 13px;
        font-weight: 700;
        letter-spacing: 0.2px;
        line-height: 1;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);
        pointer-events: none;
        box-sizing: border-box;
        z-index: 10;
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
        text-rendering: geometricPrecision;
    }

    .anime-poster-shadow {
        -webkit-box-shadow: 4px 4px 12px 0px
            var(--shadow-color, rgba(0, 0, 0, 0.4));
        box-shadow: 4px 4px 12px 0px var(--shadow-color, rgba(0, 0, 0, 0.4));
    }
</style>