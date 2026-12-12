<script>
    import Icon from "../elements/Icon.svelte";
    import DownBtnIcon from "../../icons/downBtn.svg";
    import { createEventDispatcher } from "svelte";
    import { notifyBookmarkChange } from "../stores/bookmarkUpdateStore.js";

    export let onClickCallback = null;
    export let release = null;
    export let btnType = "play";
    export let bookmarkType = 0;
    export let text = "";
    export let favorite = false;

    const dispatch = createEventDispatcher();

    let isBookmarkOpen = false;

    let bookmarkTypes = [
        { type: 0, color: "#a8a29e", text: "Не смотрю" },
        {
            type: 1,
            color: "#22c55e",
            text: "Смотрю",
        },
        {
            type: 2,
            color: "#3b82f6",
            text: "В планах",
        },
        {
            type: 3,
            color: "#a855f7",
            text: "Просмотрено",
        },
        {
            type: 4,
            color: "#f59e0b",
            text: "Отложено",
        },
        {
            type: 5,
            color: "#ef4444",
            text: "Брошено",
        },
    ];

    $: bStyle = bookmarkTypes.find(b => b.type === bookmarkType) ?? bookmarkTypes[0];

    function handleOutsideClick(e) {
        if (isBookmarkOpen && !e.target.closest('.bookmark-dropdown-container')) {
            isBookmarkOpen = false;
        }
    }

    async function selectBookmark(b) {
        if (anixApi.client.token) {
            await anixApi.release.addToProfileList(release.id, b.type);
            if (release && release.id) {
                notifyBookmarkChange(release.id, b.type);
            }
            isBookmarkOpen = false;
            bookmarkType = b.type;
        } else {
            isBookmarkOpen = false;
            dispatch("showAuthModal");
        }
    }
</script>

<svelte:window onclick={handleOutsideClick} />

<div class="left-button-wrapper {btnType === 'bookmark' ? 'bookmark-dropdown-container' : ''}">
    {#if btnType === "bookmark"}
        <button
            type="button"
            class="release-action-btn bookmark-btn flex-row"
            onclick={(e) => { e.stopPropagation(); isBookmarkOpen = !isBookmarkOpen; }}
        >
            <span class="bookmark-status-dot" style="background-color: {bStyle.color};"></span>
            <span class="bookmark-btn-text">{bStyle.text}</span>
            <span class="chevron-icon" class:open={isBookmarkOpen}>▾</span>
        </button>

        {#if isBookmarkOpen}
            <div class="dropdown-bookmark flex-column">
                {#each bookmarkTypes as b}
                    <button
                        type="button"
                        class="dropdown-bookmark-element flex-row"
                        class:selected={b.type === bookmarkType}
                        onclick={() => selectBookmark(b)}
                    >
                        <span class="bookmark-status-dot" style="background-color: {b.color};"></span>
                        <span class="dropdown-element-text">{b.text}</span>
                        {#if b.type === bookmarkType}
                            <span class="selected-check">✓</span>
                        {/if}
                    </button>
                {/each}
            </div>
        {/if}
    {:else if btnType === "play"}
        <button
            type="button"
            class="release-action-btn play-btn flex-row"
            onclick={onClickCallback}
        >
            <slot></slot>
            <span>{text}</span>
        </button>
    {:else if btnType === "favorite"}
        <button
            type="button"
            class="release-action-btn favorite-btn flex-row"
            class:is-favorite={favorite}
            onclick={onClickCallback}
            title={favorite ? "В избранном" : "Добавить в избранное"}
        >
            <slot></slot>
            <span class="fav-count-text">{text}</span>
        </button>
    {:else if btnType === "soon"}
        <div class="release-action-btn soon-btn flex-row">
            <span>{text}</span>
        </div>
    {:else if btnType === "blocked"}
        <div class="release-action-btn blocked-btn flex-row">
            <span>{text}</span>
        </div>
    {:else}
        <button
            type="button"
            class="release-action-btn base-btn flex-row"
            onclick={onClickCallback}
        >
            <slot></slot>
            <span>{text}</span>
        </button>
    {/if}
</div>

<style>
    .left-button-wrapper {
        position: relative;
        width: 100%;
        box-sizing: border-box;
    }

    .release-action-btn {
        width: 100%;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        justify-content: center;
        border: none;
        outline: none;
        cursor: pointer;
        transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        font-family: inherit;
    }

    /* Главная кнопка ▶ Смотреть */
    .play-btn {
        height: 46px;
        min-height: 46px;
        border-radius: 12px;
        background: linear-gradient(135deg, #ff6b4a 0%, #ff8566 100%);
        color: #ffffff;
        font-size: 15px;
        font-weight: 700;
        letter-spacing: 0.2px;
        box-shadow: 0 4px 18px rgba(255, 107, 74, 0.35);
        gap: 8px;
        padding: 0 24px;
        white-space: nowrap;
    }

    .play-btn:hover {
        transform: translateY(-1px);
        box-shadow: 0 6px 22px rgba(255, 107, 74, 0.45);
        filter: brightness(1.04);
    }

    .play-btn:active {
        transform: translateY(0);
        box-shadow: 0 2px 10px rgba(255, 107, 74, 0.3);
    }

    /* Кнопка статуса закладки */
    .bookmark-btn {
        height: 46px;
        min-height: 46px;
        border-radius: 12px;
        background-color: #1e1e1e;
        border: 1px solid rgba(255, 255, 255, 0.08);
        color: var(--main-text-color, #f5f5f4);
        font-size: 14px;
        font-weight: 600;
        padding: 0 16px;
        justify-content: space-between;
        gap: 8px;
        white-space: nowrap;
    }

    .bookmark-btn:hover {
        background-color: #262626;
        border-color: rgba(255, 255, 255, 0.14);
    }

    .bookmark-btn-text {
        flex: 1;
        text-align: left;
        margin-left: 8px;
    }

    .bookmark-status-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        flex-shrink: 0;
    }

    .chevron-icon {
        font-size: 14px;
        color: var(--secondary-text-color, #a8a29e);
        transition: transform 0.2s ease;
    }

    .chevron-icon.open {
        transform: rotate(180deg);
    }

    /* Дропдаун закладок */
    .dropdown-bookmark {
        position: absolute;
        top: calc(100% + 6px);
        left: 0;
        min-width: 200px;
        width: 100%;
        background-color: #1a1a1a;
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 12px;
        padding: 6px;
        z-index: 1000;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.7);
        box-sizing: border-box;
        gap: 2px;
    }

    .dropdown-bookmark-element {
        width: 100%;
        padding: 8px 10px;
        border-radius: 8px;
        background: transparent;
        border: none;
        color: var(--main-text-color, #f5f5f4);
        font-size: 13px;
        font-weight: 500;
        align-items: center;
        cursor: pointer;
        transition: background-color 0.15s ease;
    }

    .dropdown-bookmark-element:hover {
        background-color: rgba(255, 255, 255, 0.08);
    }

    .dropdown-bookmark-element.selected {
        background-color: rgba(255, 255, 255, 0.12);
        font-weight: 600;
    }

    .dropdown-element-text {
        margin-left: 8px;
        flex: 1;
        text-align: left;
    }

    .selected-check {
        color: var(--accent-primary, #ff6b4a);
        font-size: 12px;
        font-weight: 700;
    }

    /* Кнопка «В избранное» */
    .favorite-btn {
        height: 46px;
        min-height: 46px;
        border-radius: 12px;
        background-color: #1e1e1e;
        border: 1px solid rgba(255, 255, 255, 0.08);
        color: var(--main-text-color, #f5f5f4);
        font-size: 14px;
        font-weight: 600;
        padding: 0 16px;
        gap: 8px;
        white-space: nowrap;
    }

    .favorite-btn:hover {
        background-color: #262626;
        border-color: rgba(255, 255, 255, 0.14);
    }

    .favorite-btn.is-favorite {
        background-color: rgba(255, 107, 74, 0.12);
        border-color: rgba(255, 107, 74, 0.35);
        color: #ff6b4a;
    }

    .fav-count-text {
        font-size: 14px;
        font-weight: 700;
    }

    /* Скоро и Недоступно */
    .soon-btn {
        height: 46px;
        min-height: 46px;
        border-radius: 12px;
        background-color: #222222;
        border: 1px solid rgba(255, 255, 255, 0.08);
        color: #d6d3d1;
        font-size: 14px;
        font-weight: 600;
        padding: 0 20px;
        cursor: default;
        white-space: nowrap;
    }

    .blocked-btn {
        height: 46px;
        min-height: 46px;
        border-radius: 12px;
        background-color: #1c1c1c;
        border: 1px solid rgba(255, 255, 255, 0.05);
        color: #78716c;
        font-size: 14px;
        font-weight: 600;
        padding: 0 20px;
        cursor: not-allowed;
        white-space: nowrap;
    }
</style>
