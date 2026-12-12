<script>
    import utils from "../../utils";

    export let release;

    function returnFlag(i) {
        switch(i) {
            case "Япония": return "./assets/icons/japan.svg";
            case "Китай" : return "./assets/icons/china.svg";
            default: return null;
        }
    }
</script>

{#snippet minInfoItem(icon, text)}
    <div class="release-minInfo-item flex-row">
        <div class="minInfo-icon">
            <img src="{icon}" alt="icon" width="24" height="18" />
        </div>
        <div class="minInfo-text">{text}</div>
    </div>
{/snippet}

<div class="release-minInfo flex-column">
    {#if release.country != "" && release.country != null}
        {@render minInfoItem(returnFlag(release.country) || "./assets/icons/status.svg", `${release.country}${!release.year ? "" : `, ${release.year} г.`}`)}
    {/if}

    {@render minInfoItem("./assets/icons/episode.svg", `${utils.returnEpisodeString(release)} эп. по ~${release.duration} мин.`)}
    {@render minInfoItem("./assets/icons/status.svg", `${release.category?.name || "Аниме"}${release.status ? `, ${release.status?.name}` : ""}`)}

    {#if (release.studio != null || release.director != null || release.author != null) &&
         (release.studio != "" || release.director != "" || release.author != "")}
        {@render minInfoItem("./assets/icons/studio.svg", `${!release.studio ? "" : `Студия ${release.studio}`}${!release.author ? "" : `, автор ${release.author}`}${!release.director ? "" : `, режиссёр ${release.director}`}`)}
    {/if}

    {#if release.genres != null && release.genres != ""}
        {@render minInfoItem("./assets/icons/genres.svg", `${release.genres}`)}
    {/if}
</div>

<style>
    .release-minInfo {
        min-width: 260px;
        max-width: 380px;
        margin-left: auto;
        gap: 12px;
        padding-top: 28px;
        flex-shrink: 0;
    }

    .release-minInfo-item {
        align-items: center;
        gap: 12px;
        font-size: 13.5px;
        line-height: 1.4;
    }

    .minInfo-icon {
        width: 28px;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        opacity: 0.85;
    }

    .minInfo-icon img {
        border-radius: 2px;
        object-fit: contain;
    }

    .minInfo-text {
        color: var(--secondary-text-color, #d6d3d1);
        word-break: break-word;
        font-weight: 500;
    }
</style>