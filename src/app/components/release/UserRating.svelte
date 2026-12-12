<script>
    import { createEventDispatcher } from "svelte";
    import Icon from "../elements/Icon.svelte";
    import DownBtnIcon from "../../icons/downBtn.svg";
    import { optimisticVotes } from "../../stores.js";
    import { get } from "svelte/store";
    import { anixApi } from "../../../lib/stores/api.store.js";

    let { release, onshowAuthModal } = $props();
    
    const dispatch = createEventDispatcher();
    
    let currentRating = $derived($optimisticVotes[release.id]?.vote ?? release.your_vote ?? 0);
    let showDropdown = $state(false);

    let ratingTypes = [
        { type: 5, text: "5" },
        { type: 4, text: "4" },
        { type: 3, text: "3" },
        { type: 2, text: "2" },
        { type: 1, text: "1" },
        { type: 0, text: "Убрать оценку" },
    ];

    async function rateTitle(vote) {
        const api = get(anixApi);
        if (!api) { console.error('[Anisu] API not ready'); return; }
        
        const userTokenStr = localStorage.getItem("user_token");
        const utoken = userTokenStr ? JSON.parse(userTokenStr) : null;
        if (!utoken || utoken.id === 1) {
            if (onshowAuthModal) onshowAuthModal();
            dispatch("showAuthModal");
            return;
        }

        showDropdown = false;
        
        try {
            if (currentRating !== 0) {
                const removeRes = await api.release.removeVote(release.id);
                if (removeRes && removeRes.code !== 0 && removeRes.code !== 3) {
                    console.error('[Anisu] Failed to remove previous vote:', removeRes);
                    return;
                }
                await new Promise(resolve => setTimeout(resolve, 300));
            }

            const res = await api.release.addVote(release.id, vote);
            
            if (res && res.code === 0) {
                optimisticVotes.update(v => ({...v, [release.id]: { vote, releaseData: release }}));
            } else {
                console.error('[Anisu] Failed to add vote:', res);
            }
        } catch (error) {
            console.error(error);
        }
    }

    async function removeRating() {
        const api = get(anixApi);
        if (!api) { console.error('[Anisu] API not ready'); return; }
        
        const userTokenStr = localStorage.getItem("user_token");
        const utoken = userTokenStr ? JSON.parse(userTokenStr) : null;
        if (!utoken || utoken.id === 1) {
            if (onshowAuthModal) onshowAuthModal();
            dispatch("showAuthModal");
            return;
        }

        showDropdown = false;
        
        try {
            const res = await api.release.removeVote(release.id);
            
            if (res && (res.code === 0 || res.code === 3)) {
                optimisticVotes.update(v => ({...v, [release.id]: { vote: 0 }}));
            } else {
                console.error('[Anisu] Failed to remove vote:', res);
            }
        } catch (error) {
            console.error(error);
        }
    }

    function handleOutsideClick(e) {
        if (showDropdown) {
            if (!e.target.closest('.user-rating-container')) {
                showDropdown = false;
            }
        }
    }
</script>

<svelte:window onclick={handleOutsideClick} />

<div class="user-rating-container flex-column">
    <button
        type="button"
        class="rate-trigger-btn flex-row"
        class:voted={currentRating !== 0}
        onclick={(e) => { e.stopPropagation(); showDropdown = !showDropdown; }}
        title={currentRating !== 0 ? `Ваша оценка: ${currentRating} ★` : "Поставить оценку"}
    >
        {#if currentRating === 0}
            <span class="star-icon-dim">★</span>
            <span class="rating-btn-text">Оценить</span>
        {:else}
            <span class="star-icon-gold">★</span>
            <span class="rating-btn-text gold">{currentRating} из 5</span>
        {/if}
        <span class="chevron-arrow" class:open={showDropdown}>▾</span>
    </button>

    {#if showDropdown}
        <div class="dropdown-rating-menu flex-column">
            {#each ratingTypes as r}
                <button
                    type="button"
                    class="dropdown-rating-option flex-row"
                    class:selected={currentRating === r.type && r.type !== 0}
                    class:remove-vote={r.type === 0}
                    onclick={(e) => {
                        e.stopPropagation();
                        if (r.type === 0) {
                            removeRating();
                        } else {
                            rateTitle(r.type);
                        }
                    }}
                >
                    {#if r.type === 0}
                        <span class="remove-label">{r.text}</span>
                    {:else}
                        <span class="stars-preview flex-row">
                            {#each Array(5) as _, i}
                                <span class="star-char" class:filled={i < r.type}>★</span>
                            {/each}
                        </span>
                        <span class="rating-num-tag">{r.type}</span>
                    {/if}
                </button>
            {/each}
        </div>
    {/if}
</div>

<style>
    .user-rating-container {
        position: relative;
        width: 100%;
        box-sizing: border-box;
    }

    .rate-trigger-btn {
        width: 100%;
        height: 46px;
        min-height: 46px;
        border-radius: 12px;
        background-color: #1e1e1e;
        border: 1px solid rgba(255, 255, 255, 0.08);
        color: var(--main-text-color, #f5f5f4);
        font-size: 14px;
        font-weight: 600;
        padding: 0 16px;
        align-items: center;
        justify-content: center;
        gap: 8px;
        cursor: pointer;
        transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        box-sizing: border-box;
        white-space: nowrap;
    }

    .rate-trigger-btn:hover {
        background-color: #262626;
        border-color: rgba(255, 255, 255, 0.14);
    }

    .rate-trigger-btn.voted {
        background-color: rgba(255, 179, 0, 0.08);
        border-color: rgba(255, 179, 0, 0.35);
        color: #ffb300;
    }

    .rate-trigger-btn.voted:hover {
        background-color: rgba(255, 179, 0, 0.14);
        border-color: rgba(255, 179, 0, 0.5);
    }

    .star-icon-dim {
        color: rgba(255, 255, 255, 0.35);
        font-size: 15px;
        line-height: 1;
    }

    .star-icon-gold {
        color: #ffb300;
        font-size: 15px;
        line-height: 1;
        text-shadow: 0 0 6px rgba(255, 179, 0, 0.5);
    }

    .rating-btn-text {
        font-size: 13px;
        font-weight: 600;
    }

    .rating-btn-text.gold {
        color: #ffb300;
    }

    .chevron-arrow {
        font-size: 12px;
        color: var(--secondary-text-color, #a8a29e);
        transition: transform 0.2s ease;
        margin-left: 2px;
    }

    .chevron-arrow.open {
        transform: rotate(180deg);
    }

    /* Меню выбора оценки */
    .dropdown-rating-menu {
        position: absolute;
        top: calc(100% + 6px);
        right: 0;
        width: 190px;
        background-color: #1a1a1a;
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 12px;
        padding: 6px;
        z-index: 1000;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.7);
        box-sizing: border-box;
        gap: 2px;
    }

    .dropdown-rating-option {
        width: 100%;
        padding: 7px 10px;
        border-radius: 8px;
        background: transparent;
        border: none;
        align-items: center;
        justify-content: space-between;
        cursor: pointer;
        transition: background-color 0.15s ease;
        box-sizing: border-box;
    }

    .dropdown-rating-option:hover {
        background-color: rgba(255, 255, 255, 0.08);
    }

    .dropdown-rating-option.selected {
        background-color: rgba(255, 179, 0, 0.12);
        box-shadow: inset 0 0 0 1px rgba(255, 179, 0, 0.3);
    }

    .stars-preview {
        gap: 2px;
        align-items: center;
    }

    .star-char {
        font-size: 14px;
        color: rgba(255, 255, 255, 0.2);
        line-height: 1;
    }

    .star-char.filled {
        color: #ffb300;
    }

    .rating-num-tag {
        font-size: 12px;
        font-weight: 700;
        color: var(--secondary-text-color, #a8a29e);
    }

    .dropdown-rating-option.selected .rating-num-tag {
        color: #ffb300;
    }

    .dropdown-rating-option.remove-vote {
        border-top: 1px solid rgba(255, 255, 255, 0.06);
        margin-top: 4px;
        padding-top: 8px;
        justify-content: center;
    }

    .remove-label {
        color: #ef4444;
        font-size: 12px;
        font-weight: 600;
    }

    .dropdown-rating-option.remove-vote:hover {
        background-color: rgba(239, 68, 68, 0.1);
    }
</style>