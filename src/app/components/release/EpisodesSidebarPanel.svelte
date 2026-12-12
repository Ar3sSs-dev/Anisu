<script>
    import { onMount } from "svelte";
    import Icon from "../elements/Icon.svelte";
    import CloseIcon from "../../icons/close.svg";
    import SelectEpisode from "./SelectEpisode.svelte";
    import { drawerTransition } from "../gui/drawerTransition.js";

    export let release = null;
    export let onClose = () => {};

    let panelContainer = null;

    function handleKeyDown(e) {
        if (e.key === "Escape") {
            e.preventDefault();
            onClose();
        }
    }

    onMount(() => {
        window.addEventListener("keydown", handleKeyDown);
        return () => {
            window.removeEventListener("keydown", handleKeyDown);
        };
    });
</script>

<div
    class="episodes-panel-inner flex-column"
    bind:this={panelContainer}
    aria-label="Панель эпизодов"
>
    <div class="episodes-panel-header flex-row align-center justify-between">
        <div class="episodes-title-box flex-row align-center">
            <span class="episodes-title">Эпизоды</span>
            {#if release?.episodes_total || release?.episodes_released}
                <span class="episodes-badge">
                    {release.episodes_released || release.episodes_total}
                </span>
            {/if}
        </div>
        <div class="header-actions flex-row align-center">
            <button
                class="panel-action-btn"
                title="Закрыть (Esc)"
                onclick={onClose}
                aria-label="Закрыть панель эпизодов"
            >
                <Icon
                    src={CloseIcon}
                    size={{ width: 13, height: 13 }}
                    varColor="--text-secondary"
                />
            </button>
        </div>
    </div>

    <div class="episodes-panel-scroll flex-column">
        {#if release}
            {#key release.id}
                <SelectEpisode args={release} isPanel={true} />
            {/key}
        {:else}
            <div class="episodes-skeleton-list flex-column" aria-hidden="true" tabindex="-1">
                {#each [1, 2, 3, 4, 5] as _}
                    <div class="episode-skeleton-item flex-row align-center">
                        <div class="skeleton-pill skeleton-num"></div>
                        <div class="skeleton-pill skeleton-name"></div>
                        <div class="skeleton-pill skeleton-action"></div>
                    </div>
                {/each}
            </div>
        {/if}
    </div>
</div>

<style>
    .episodes-panel-inner {
        width: 260px;
        min-width: 260px;
        max-width: 260px;
        height: 100%;
        position: absolute;
        right: 0;
        top: 0;
        bottom: 0;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        background-color: rgba(26, 25, 25, 0.82);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-left: none;
        border-top-right-radius: 16px;
        border-bottom-right-radius: 16px;
        box-shadow: 12px 8px 32px rgba(0, 0, 0, 0.35);
        box-sizing: border-box;
        z-index: 50;
    }

    .episodes-panel-header {
        padding: 13px 12px 11px 12px;
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
        border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        background: rgba(26, 25, 25, 0.5);
        flex-shrink: 0;
        box-sizing: border-box;
    }

    .episodes-title-box {
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: 8px;
    }

    .episodes-title {
        font-size: 14px;
        font-weight: 700;
        color: var(--main-text-color, #ffffff);
        letter-spacing: -0.2px;
    }

    .episodes-badge {
        font-size: 11px;
        font-weight: 600;
        color: #ff6b4a;
        background: rgba(255, 107, 74, 0.14);
        border: 1px solid rgba(255, 107, 74, 0.25);
        border-radius: 10px;
        padding: 2px 7px;
        line-height: 1;
    }

    .header-actions {
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: 6px;
    }

    .panel-action-btn {
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 8px;
        width: 26px;
        height: 26px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        padding: 0;
        transition: all 0.18s ease;
    }

    .panel-action-btn:hover {
        background: rgba(255, 255, 255, 0.1);
        border-color: rgba(255, 255, 255, 0.15);
    }

    .episodes-panel-scroll {
        flex: 1 1 auto;
        min-height: 0;
        overflow: hidden;
        padding: 8px 10px 10px 10px;
        display: flex;
        flex-direction: column;
        box-sizing: border-box;
    }

    /* Skeleton Loading State */
    .episodes-skeleton-list {
        flex: 1 1 auto;
        min-height: 0;
        overflow-y: auto;
        padding: 4px 0;
        gap: 8px;
        width: 100%;
        box-sizing: border-box;
    }

    .episode-skeleton-item {
        height: 42px;
        background: rgba(255, 255, 255, 0.03);
        border: 1px solid rgba(255, 255, 255, 0.05);
        border-radius: 10px;
        padding: 0 10px;
        gap: 10px;
        box-sizing: border-box;
    }

    .skeleton-pill {
        background: rgba(255, 255, 255, 0.07);
        border-radius: 6px;
        height: 14px;
        animation: skeletonShimmer 1.8s ease-in-out infinite;
    }

    .skeleton-num {
        width: 22px;
    }

    .skeleton-name {
        flex: 1;
    }

    .skeleton-action {
        width: 26px;
    }

    @keyframes skeletonShimmer {
        0% { opacity: 0.35; }
        50% { opacity: 0.75; }
        100% { opacity: 0.35; }
    }
</style>
