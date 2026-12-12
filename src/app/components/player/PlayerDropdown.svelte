<script>
    import { createEventDispatcher } from "svelte";
    import { fly } from "svelte/transition";
    import { cubicOut } from "svelte/easing";

    export let elements = [];
    export let isShow = false;
    export let historyElements = [];
    export let type = null;
    let updatedScroll = false;
    let page = 0;

    const dispatch = createEventDispatcher();

    function closeDropdown() {
        isShow = false;
        historyElements = [];
        elements = [];
        type = null;
    }

    function prevPage() {
        if (historyElements && historyElements.length > 0) {
            const last = historyElements.pop();
            type = last.type;
            elements = last.elements;
            historyElements = [...historyElements];
        } else {
            closeDropdown();
        }
    }

    function nextPage(value, newElements, newType) {
        historyElements.push({
            type,
            elements,
            selectedValue: value,
        });
        historyElements = [...historyElements];
        type = newType;
        elements = newElements;
    }

    $: dropdownTitle = (() => {
        if (type === "episodes") return "Выбор серии";
        if (type === "dubbers") return "Выбор озвучки";
        if (type === "sources") return "Выбор источника";
        if (type === "related") return "Франшиза и хронология";
        return "Навигация";
    })();
</script>

{#if isShow}
    <div
        class="dropdown flex-column"
        transition:fly={{ y: 14, duration: 200, easing: cubicOut }}
        onclick={(e) => e.stopPropagation()}
        onwheel={(e) => e.stopPropagation()}
        onscroll={(e) => {
            if (
                e.target.scrollTop >= e.target.scrollHeight - 2000 &&
                !updatedScroll
            ) {
                dispatch("scroll-ending", {
                    updatedScroll,
                    elements,
                    type,
                    page
                });
            }
        }}
    >
        <!-- Шапка выпадающей панели -->
        <div class="dropdown-header flex-row align-center justify-between">
            <div class="header-left flex-row align-center">
                {#if historyElements.length > 0}
                    <button class="back-btn flex-row align-center" onclick={prevPage} title="Назад">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="15 18 9 12 15 6"/>
                        </svg>
                    </button>
                {/if}
                <span class="dropdown-title">{dropdownTitle}</span>
            </div>
            <button class="close-btn flex-row align-center justify-center" onclick={closeDropdown} title="Закрыть">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"/>
                    <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
            </button>
        </div>

        <!-- Список элементов -->
        <div class="dropdown-body flex-column">
            {#each elements as e}
                <button
                    class="dropdown-element flex-row"
                    class:is-poster={e.image?.type === "poster"}
                    onclick={() => {
                        dispatch("elementClick", {
                            type,
                            value: e.value,
                            elements,
                            close: closeDropdown,
                            nextPage: nextPage,
                            history: historyElements,
                        });
                    }}
                >
                    {#if e.image}
                        <img 
                            class="element-image" 
                            class:image-circle={e.image.type === "default"} 
                            class:image-poster={e.image.type === "poster"} 
                            src={e.image.src} 
                            alt={e.title || "Иконка"}
                            onerror={(imgEv) => {
                                if (e.image.type === "default") {
                                    imgEv.target.src = "./assets/icons/defaultDubber.svg";
                                }
                            }}
                        />
                    {/if}
                    <div class="element-info flex-column">
                        <div class="element-title-row flex-row align-center justify-between">
                            <span class="element-title">{e.title}</span>
                        </div>
                        {#if e.subtitle}
                            <span class="element-subtitle">{e.subtitle}</span>
                        {/if}
                        {#if e.description}
                            <span class="element-description">{e.description}</span>
                        {/if}
                    </div>
                </button>
            {:else}
                <div class="empty-state">Нет доступных элементов</div>
            {/each}
        </div>
    </div>
{/if}

<style>
    .dropdown {
        background: rgba(22, 22, 25, 0.95);
        backdrop-filter: blur(24px);
        -webkit-backdrop-filter: blur(24px);
        width: 380px;
        max-width: 420px;
        max-height: 480px;
        border-radius: 16px;
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.7), 0 0 0 1px rgba(255, 255, 255, 0.1);
        box-sizing: border-box;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        user-select: none;
        transform-origin: bottom right;
    }

    .dropdown-header {
        height: 46px;
        padding: 0 16px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        background: rgba(255, 255, 255, 0.03);
        flex-shrink: 0;
    }

    .header-left {
        gap: 8px;
    }

    .back-btn {
        width: 28px;
        height: 28px;
        border-radius: 8px;
        background: rgba(255, 255, 255, 0.08);
        border: none;
        color: #ffffff;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        transition: background 0.15s ease;
    }

    .back-btn:hover {
        background: rgba(255, 107, 74, 0.2);
        color: var(--accent-primary, #ff6b4a);
    }

    .dropdown-title {
        font-size: 13.5px;
        font-weight: 700;
        color: #ffffff;
        letter-spacing: 0.2px;
    }

    .close-btn {
        width: 28px;
        height: 28px;
        border-radius: 8px;
        background: transparent;
        border: none;
        color: rgba(255, 255, 255, 0.6);
        cursor: pointer;
        transition: background 0.15s ease, color 0.15s ease;
        padding: 0;
    }

    .close-btn:hover {
        background: rgba(255, 255, 255, 0.1);
        color: #ffffff;
    }

    .dropdown-body {
        padding: 8px;
        overflow-y: auto;
        gap: 4px;
        flex: 1 1 auto;
        min-height: 0;
    }

    .dropdown-element {
        padding: 10px 12px;
        background: transparent;
        border-radius: 12px;
        cursor: pointer;
        align-items: center;
        text-align: left;
        color: #ffffff;
        border: 1px solid transparent;
        transition: background-color 0.15s ease, border-color 0.15s ease;
        box-sizing: border-box;
        width: 100%;
        gap: 12px;
    }

    .dropdown-element:hover {
        background: rgba(255, 255, 255, 0.08);
        border-color: rgba(255, 255, 255, 0.06);
    }

    .dropdown-element:active {
        background: rgba(255, 107, 74, 0.12);
    }

    .dropdown-element.is-poster {
        align-items: flex-start;
        padding: 8px 10px;
    }

    .element-image {
        flex-shrink: 0;
    }

    .image-circle {
        border-radius: 50%;
        width: 38px;
        height: 38px;
        object-fit: cover;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
    }

    .image-poster {
        border-radius: 8px;
        height: 72px;
        width: 50px;
        object-fit: cover;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
    }

    .element-info {
        flex: 1 1 auto;
        min-width: 0;
        gap: 3px;
    }

    .element-title {
        font-size: 13.5px;
        font-weight: 600;
        color: #ffffff;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .element-subtitle {
        font-size: 12px;
        color: rgba(255, 255, 255, 0.55);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .element-description {
        font-size: 11.5px;
        color: rgba(255, 255, 255, 0.45);
        line-height: 1.4;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
        margin-top: 2px;
    }

    .empty-state {
        padding: 32px;
        text-align: center;
        font-size: 13px;
        color: rgba(255, 255, 255, 0.4);
    }
</style>
