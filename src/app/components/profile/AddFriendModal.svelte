<script>
    import { createEventDispatcher } from "svelte";
    import ProfileAvatar from "./ProfileAvatar.svelte";
    import Reputation from "./Reputation.svelte";
    import { Lottie } from "lottie-svelte";

    const dispatch = createEventDispatcher();

    export let showed = true;

    dispatch("setTitle", "Добавить в друзья");

    let searchQuery = "";
    let isSearching = false;
    let searchResults = [];
    let searchError = "";
    let hasSearched = false;

    // Track request statuses: { [userId]: 'sending' | 'sent' | 'error' | string }
    let requestStatuses = {};

    let searchTimeout = null;

    function handleInput() {
        clearTimeout(searchTimeout);
        searchError = "";
        if (!searchQuery.trim()) {
            searchResults = [];
            hasSearched = false;
            return;
        }
        searchTimeout = setTimeout(() => {
            performSearch();
        }, 400);
    }

    async function performSearch() {
        const q = searchQuery.trim();
        if (!q) return;

        isSearching = true;
        searchError = "";
        searchResults = [];
        hasSearched = true;

        try {
            const isNumericId = /^\d+$/.test(q);

            if (isNumericId) {
                // Прямой поиск по числовому ID
                try {
                    const prof = await anixApi.profile.info(parseInt(q, 10));
                    if (prof && prof.profile) {
                        searchResults = [prof.profile];
                        isSearching = false;
                        return;
                    }
                } catch (_) {}
            }

            // Полнотекстовый поиск по логину
            const resp = await anixApi.search.profiles({ query: q, page: 0 });
            if (resp && resp.content) {
                searchResults = resp.content;
            } else {
                searchResults = [];
            }
        } catch (err) {
            console.error("Search profiles error:", err);
            searchError = err?.message || "Ошибка поиска пользователей";
        } finally {
            isSearching = false;
        }
    }

    async function sendRequest(targetProfile) {
        const id = targetProfile.id;
        if (requestStatuses[id] === "sending" || requestStatuses[id] === "sent") return;

        requestStatuses[id] = "sending";
        requestStatuses = { ...requestStatuses };

        try {
            const res = await anixApi.profile.sendFriendRequest(id);
            if (res && (res.code === 0 || res.result === 0)) {
                requestStatuses[id] = "sent";
            } else {
                requestStatuses[id] = res?.message || "Ошибка отправки";
            }
        } catch (err) {
            console.error("Error sending friend request:", err);
            requestStatuses[id] = err?.message || "Не удалось отправить";
        } finally {
            requestStatuses = { ...requestStatuses };
        }
    }
</script>

{#if showed}
    <div class="add-friend-modal flex-column">
        <div class="modal-header flex-row">
            <h3 class="modal-title">Добавить в друзья</h3>
        </div>

        <div class="search-input-wrapper flex-row">
            <svg class="search-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input
                type="text"
                class="search-input"
                placeholder="Введите никнейм или цифровой ID..."
                bind:value={searchQuery}
                oninput={handleInput}
                onkeydown={(e) => e.key === "Enter" && performSearch()}
                autofocus
            />
            {#if searchQuery}
                <button
                    class="clear-btn"
                    onclick={() => {
                        searchQuery = "";
                        searchResults = [];
                        hasSearched = false;
                    }}
                    title="Очистить"
                >
                    ✕
                </button>
            {/if}
            <button
                class="search-btn"
                disabled={isSearching || !searchQuery.trim()}
                onclick={performSearch}
            >
                {isSearching ? "Поиск..." : "Найти"}
            </button>
        </div>

        {#if searchError}
            <div class="search-error-banner">{searchError}</div>
        {/if}

        <div class="results-scroll-area flex-column">
            {#if isSearching}
                <div class="loading-state flex-column">
                    <span class="spinner"></span>
                    <span>Ищем пользователей...</span>
                </div>
            {:else if searchResults.length > 0}
                <div class="results-list flex-column">
                    {#each searchResults as user (user.id)}
                        {@const status = requestStatuses[user.id]}
                        <div class="user-row flex-row">
                            <div
                                class="avatar-col"
                                onclick={() => {
                                    dispatch("closeModal");
                                    updateViewportComponent(9, user.id);
                                }}
                            >
                                <ProfileAvatar
                                    src={user.avatar}
                                    alt={user.login}
                                    size={{ width: 44, height: 44 }}
                                    isOnline={user.is_online}
                                />
                            </div>

                            <div
                                class="user-info flex-column"
                                onclick={() => {
                                    dispatch("closeModal");
                                    updateViewportComponent(9, user.id);
                                }}
                            >
                                <div class="user-name-row flex-row">
                                    <span class="username">{user.login}</span>
                                    {#if user.badge}
                                        {#if user.badge.image_url?.endsWith(".json")}
                                            <div class="badge-mini">
                                                <Lottie path={user.badge.image_url} autoplay={true} renderer="svg" height="18" width="18" />
                                            </div>
                                        {:else}
                                            <img class="badge-mini" src={user.badge.image_url} alt="" width="18" height="18" />
                                        {/if}
                                    {/if}
                                    {#if user.rating_score !== undefined}
                                        <Reputation score={user.rating_score} size={{ width: 20, height: 16 }} fontSize={11} />
                                    {/if}
                                </div>
                                <span class="user-subtext">{user.status || `ID: ${user.id}`}</span>
                            </div>

                            <div class="action-col">
                                {#if status === "sent"}
                                    <span class="status-badge sent">Заявка отправлена ✓</span>
                                {:else if status === "sending"}
                                    <button class="request-btn" disabled>
                                        <span class="btn-spinner"></span>
                                    </button>
                                {:else}
                                    <button
                                        class="request-btn"
                                        onclick={() => sendRequest(user)}
                                    >
                                        + Заявка
                                    </button>
                                {/if}
                            </div>
                        </div>
                    {/each}
                </div>
            {:else if hasSearched}
                <div class="empty-state flex-column">
                    <span>Пользователи по запросу «{searchQuery}» не найдены</span>
                    <span class="empty-hint">Проверьте правильность написания логина или введите точный ID</span>
                </div>
            {:else}
                <div class="initial-hint flex-column">
                    <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.4">
                        <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                        <circle cx="9" cy="7" r="4"></circle>
                        <line x1="20" y1="8" x2="20" y2="14"></line>
                        <line x1="23" y1="11" x2="17" y2="11"></line>
                    </svg>
                    <span>Найдите друзей по их никнейму или числовому ID</span>
                </div>
            {/if}
        </div>
    </div>
{/if}

<style>
    .add-friend-modal {
        width: 100%;
        max-width: 460px;
        max-height: 540px;
        padding: 4px 6px;
        box-sizing: border-box;
    }

    .modal-header {
        align-items: center;
        justify-content: space-between;
        margin-bottom: 16px;
    }

    .modal-title {
        font-size: 20px;
        font-weight: 600;
        color: var(--main-text-color);
        margin: 0;
    }

    .search-input-wrapper {
        align-items: center;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 10px;
        padding: 6px 10px;
        gap: 8px;
        margin-bottom: 12px;
        transition: border-color 0.15s ease;
    }

    .search-input-wrapper:focus-within {
        border-color: rgba(255, 255, 255, 0.25);
    }

    .search-icon {
        color: var(--secondary-text-color);
        flex-shrink: 0;
    }

    .search-input {
        flex: 1;
        background: transparent;
        border: none;
        outline: none;
        color: var(--main-text-color);
        font-size: 14px;
        font-family: inherit;
    }

    .clear-btn {
        background: transparent;
        border: none;
        color: var(--secondary-text-color);
        cursor: pointer;
        font-size: 14px;
        padding: 2px 6px;
        border-radius: 4px;
    }

    .clear-btn:hover {
        color: var(--main-text-color);
    }

    .search-btn {
        background: var(--main-text-color);
        color: var(--background-color);
        border: none;
        border-radius: 6px;
        padding: 6px 12px;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        transition: opacity 0.15s ease;
    }

    .search-btn:disabled {
        opacity: 0.4;
        cursor: not-allowed;
    }

    .search-error-banner {
        color: var(--bad-reputation-color);
        font-size: 13px;
        padding: 6px 0;
    }

    .results-scroll-area {
        min-height: 220px;
        max-height: 340px;
        overflow-y: auto;
        padding-right: 4px;
    }

    .results-list {
        gap: 8px;
    }

    .user-row {
        align-items: center;
        padding: 8px 10px;
        background: rgba(255, 255, 255, 0.03);
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 10px;
        transition: background 0.15s ease;
    }

    .user-row:hover {
        background: rgba(255, 255, 255, 0.06);
    }

    .avatar-col {
        cursor: pointer;
        margin-right: 12px;
    }

    .user-info {
        flex: 1;
        cursor: pointer;
        min-width: 0;
    }

    .user-name-row {
        align-items: center;
        gap: 6px;
    }

    .username {
        font-size: 14px;
        font-weight: 600;
        color: var(--main-text-color);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .badge-mini {
        flex-shrink: 0;
    }

    .user-subtext {
        font-size: 12px;
        color: var(--secondary-text-color);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        margin-top: 2px;
    }

    .action-col {
        margin-left: 10px;
        flex-shrink: 0;
    }

    .request-btn {
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.12);
        color: var(--main-text-color);
        border-radius: 6px;
        padding: 6px 12px;
        font-size: 12px;
        font-weight: 500;
        cursor: pointer;
        transition: all 0.15s ease;
        min-width: 80px;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .request-btn:hover:not(:disabled) {
        background: var(--main-text-color);
        color: var(--background-color);
        border-color: var(--main-text-color);
    }

    .status-badge.sent {
        font-size: 12px;
        font-weight: 500;
        color: var(--good-reputation-color);
        background: rgba(60, 200, 120, 0.1);
        border: 1px solid rgba(60, 200, 120, 0.2);
        padding: 4px 8px;
        border-radius: 6px;
    }

    .btn-spinner {
        width: 12px;
        height: 12px;
        border: 2px solid rgba(255, 255, 255, 0.2);
        border-top-color: currentColor;
        border-radius: 50%;
        animation: spin 0.7s linear infinite;
    }

    .loading-state, .empty-state, .initial-hint {
        align-items: center;
        justify-content: center;
        padding: 40px 10px;
        color: var(--secondary-text-color);
        text-align: center;
        gap: 8px;
        font-size: 13px;
    }

    .empty-hint {
        font-size: 12px;
        opacity: 0.7;
    }

    .spinner {
        width: 24px;
        height: 24px;
        border: 2px solid rgba(255, 255, 255, 0.15);
        border-top-color: var(--main-text-color);
        border-radius: 50%;
        animation: spin 0.8s linear infinite;
        margin-bottom: 8px;
    }

    @keyframes spin {
        to { transform: rotate(360deg); }
    }
</style>
