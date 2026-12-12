<script>
    import { createEventDispatcher } from "svelte";

    export let modalComponent;
    export let modalArgs = null;
    export let modalTitle = null;
    export let showed;
    export let modalSize = {
        width: "1000px",
        height: "600px"
    };
    export let canCloseOnBackground = true;

    const dispatch = createEventDispatcher();

    function closeModal() {
        showed = false;
        modalTitle = null;
        dispatch("closeModal");
    }

    function updateComponent(newComponent) {
        modalComponent = newComponent;
    }

    function handleKeyDown(e) {
        if (showed && e.key === "Escape") {
            e.stopPropagation();
            if (canCloseOnBackground) closeModal();
        }
    }

    function portal(node) {
        document.body.appendChild(node);
        return {
            destroy() {
                if (node.parentNode) {
                    node.parentNode.removeChild(node);
                }
            }
        };
    }
</script>

<svelte:window on:keydown={handleKeyDown} />

{#if showed}
    <div
        use:portal
        class="modal-background"
        onclick={() => { if (canCloseOnBackground) closeModal(); }}
        role="dialog"
        aria-modal="true"
    >
        <div
            tabindex="-1"
            class="modal"
            style="--width: {modalSize?.width || '600px'}; --height: {modalSize?.height || 'auto'};"
            onclick={(event) => event.stopPropagation()}
        >
            {#if canCloseOnBackground}
                <button
                    class="modal-close-btn"
                    onclick={closeModal}
                    title="Закрыть (Esc)"
                    aria-label="Закрыть"
                    type="button"
                >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                </button>
            {/if}

            <svelte:component
                this={modalComponent}
                args={modalArgs}
                on:setTitle={(e) => (modalTitle = e.detail)}
                showed={showed}
                on:updateComponent={(e) => updateComponent(e.detail)}
                on:closeModal={() => closeModal()}
                on:apply={(e) => dispatch("apply", e.detail)}
            />
        </div>
    </div>
{/if}

<style>
    .modal-background {
        position: fixed;
        top: 0;
        left: 0;
        width: 100vw;
        height: 100vh;
        background-color: rgba(0, 0, 0, 0.72);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        z-index: 99999;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        box-sizing: border-box;
        animation: fadeInOverlay 0.18s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    @keyframes fadeInOverlay {
        from { opacity: 0; }
        to { opacity: 1; }
    }

    .modal {
        background-color: var(--background-color, #161619);
        border: 1px solid rgba(255, 255, 255, 0.09);
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(255, 255, 255, 0.04);
        width: var(--width);
        max-width: min(var(--width), calc(100vw - 32px));
        height: var(--height);
        max-height: calc(100vh - 40px);
        border-radius: 18px;
        overflow: hidden;
        position: relative;
        display: flex;
        flex-direction: column;
        box-sizing: border-box;
        animation: modalScaleIn 0.22s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    @keyframes modalScaleIn {
        from {
            opacity: 0;
            transform: scale(0.96) translateY(8px);
        }
        to {
            opacity: 1;
            transform: scale(1) translateY(0);
        }
    }

    .modal-close-btn {
        position: absolute;
        top: 16px;
        right: 16px;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.08);
        color: rgba(255, 255, 255, 0.65);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        outline: none;
        z-index: 50;
        transition: all 0.2s ease;
    }

    .modal-close-btn:hover {
        background: rgba(255, 255, 255, 0.14);
        color: #ffffff;
        transform: scale(1.06);
    }

    :global(.modal-title) {
        font-size: 20px;
        font-weight: 700;
        color: var(--main-text-color, #ffffff);
        padding: 24px 28px 8px 28px;
        margin: 0;
        flex-shrink: 0;
        display: flex;
        flex-direction: column;
        letter-spacing: -0.01em;
    }

    :global(.modal-content) {
        display: flex;
        flex-direction: column;
        box-sizing: border-box;
        width: 100%;
        flex: 1 1 auto;
        min-height: 0;
        padding: 8px 28px 24px 28px;
        overflow-y: auto;
    }

    :global(.full-content) {
        height: 100% !important;
    }

    :global(.modal-content::-webkit-scrollbar) {
        width: 6px;
    }

    :global(.modal-content::-webkit-scrollbar-track) {
        background: transparent;
    }

    :global(.modal-content::-webkit-scrollbar-thumb) {
        background: rgba(255, 255, 255, 0.16);
        border-radius: 6px;
    }

    :global(.modal-content::-webkit-scrollbar-thumb:hover) {
        background: rgba(255, 255, 255, 0.28);
    }
</style>
