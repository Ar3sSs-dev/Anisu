<script>
    import Icon from "../elements/Icon.svelte";

    export let viewportComponentIndex;
    export let icon;
    export let selected;
    export let type = "viewport";
    export let modalComponent;
    export let argsComponent = null;
    export let tooltip = "";

    let modalShowed = false;
</script>

<button 
    class="left-menu-button flex-row align-center" 
    onclick={() => type == "viewport" ? updateViewportComponent(viewportComponentIndex, argsComponent) : modalShowed = !modalShowed} 
    class:selected={selected} 
    data-tooltip={tooltip}
>
    <div class="icon-box flex-row align-center justify-center">
        <Icon src={icon} varColor={selected ? "--accent-primary" : "--main-text-color"} size={{width: 22, height: 22}}/>
    </div>
    <span class="btn-text">{tooltip}</span>
</button>

{#if type == "modal" && modalShowed}
<svelte:component this={modalComponent} showed={modalShowed} on:closeModal={() => modalShowed = false}></svelte:component>
{/if}

<style>
    .left-menu-button {
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: flex-start;
        height: 44px;
        width: calc(100% - 16px);
        margin: 3px 8px;
        padding: 0 14px;
        border-radius: 10px;
        transition: background-color 0.2s ease, transform 0.15s ease;
        background-color: transparent;
        cursor: pointer;
        position: relative;
        overflow: hidden;
        flex-shrink: 0;
    }

    .icon-box {
        width: 24px;
        height: 24px;
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        opacity: 0.55;
        transition: opacity 0.2s ease, transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), filter 0.2s ease;
    }

    .left-menu-button:hover .icon-box {
        opacity: 0.95;
        transform: scale(1.08);
    }

    .selected .icon-box {
        opacity: 1 !important;
        transform: none !important;
        filter: drop-shadow(0 0 6px var(--accent-glow, rgba(255, 107, 74, 0.45)));
    }

    .selected:hover .icon-box {
        transform: scale(1.08) !important;
    }

    .btn-text {
        margin-left: 14px;
        font-size: 14px;
        font-weight: 500;
        color: var(--text-secondary, #a8a29e);
        white-space: nowrap;
        opacity: 1;
        transform: translateX(0);
        transition: opacity 0.25s cubic-bezier(0.16, 1, 0.3, 1), transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), color 0.2s ease;
        pointer-events: none;
    }

    :global(.left-menu.settings-open) .btn-text {
        opacity: 0;
        transform: translateX(-10px);
        pointer-events: none;
    }

    .left-menu-button:hover {
        background-color: rgba(255, 255, 255, 0.06);
    }

    .left-menu-button:hover .btn-text {
        color: var(--text-primary, #ffffff);
    }

    .selected {
        background-color: rgba(255, 107, 74, 0.14) !important;
    }

    .selected .btn-text {
        color: var(--accent-primary, #ff6b4a) !important;
        font-weight: 600;
    }
</style>