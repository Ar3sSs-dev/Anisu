<script>
    import Separator from "../components/elements/Separator.svelte";
    import SettingsAbout from "../settings-pages/SettingsAbout.svelte";
    import SettingsPlayer from "../settings-pages/SettingsPlayer.svelte";
    import SettingsProfile from "../settings-pages/SettingsProfile.svelte";
    import SettingsUpscale from "../settings-pages/SettingsUpscale.svelte";
    import { localStorageWritable } from "@babichjacob/svelte-localstorage";
    import githubLogo from "../icons/github.svg";
    import Icon from "../components/elements/Icon.svelte";
    import SettingsApp from "../settings-pages/SettingsApp.svelte";

    const user_token = localStorageWritable("user_token", null);

    let showLogoutConfirm = false;

    function handleLogout() {
        try {
            sessionStorage.removeItem("anisu_active_view");
            sessionStorage.removeItem("anisu_settings_tab");
        } catch (e) {}
        user_token.set(null);
        location.reload();
    }

    const views = [SettingsProfile, SettingsApp, SettingsPlayer, SettingsUpscale, SettingsAbout];

    let savedTabIdx = 0;
    try {
        const st = sessionStorage.getItem("anisu_settings_tab");
        if (st !== null && views[Number(st)]) savedTabIdx = Number(st);
    } catch (e) {}

    let contentContainer = null;

    let viewInfo = {
        page: views[savedTabIdx] || SettingsProfile,
        args: null
    };

    function setPage(page, args) {
        viewInfo.page = page;
        viewInfo.args = args;
        try {
            const idx = views.indexOf(page);
            if (idx !== -1) sessionStorage.setItem("anisu_settings_tab", String(idx));
        } catch (e) {}
        if (contentContainer) {
            contentContainer.scrollTop = 0;
        }
    }
</script>

<div class="settings flex-row">
    <!-- Левая панель навигации (строго 240px) -->
    <div class="settings-left-menu flex-column">
        <span class="settings-title">Основное</span>
        <button
            class="settings-category flex-row"
            class:selected-category={viewInfo.page == views[0]}
            onclick={() => setPage(views[0], null)}
        >
            <span class="tab-icon">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path>
                    <circle cx="12" cy="7" r="4"></circle>
                </svg>
            </span>
            <span class="tab-label">Профиль и аккаунт</span>
        </button>

        <button
            class="settings-category flex-row"
            class:selected-category={viewInfo.page == views[1]}
            onclick={() => setPage(views[1], null)}
        >
            <span class="tab-icon">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="3"></circle>
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
                </svg>
            </span>
            <span class="tab-label">Приложение</span>
        </button>

        <div class="menu-divider"></div>

        <span class="settings-title">Воспроизведение</span>
        <button
            class="settings-category flex-row"
            class:selected-category={viewInfo.page == views[2]}
            onclick={() => setPage(views[2], null)}
        >
            <span class="tab-icon">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M20.2 6 3 11l-.9-2.4c-.5-1.1.1-2.4 1.2-2.8l12.4-4.5c1.1-.4 2.4.2 2.8 1.2l1.7 4.5z"></path>
                    <path d="m6.2 5.3 3.1 4"></path>
                    <path d="m12.1 3.1 3.1 4"></path>
                    <rect x="2" y="11" width="20" height="10" rx="2"></rect>
                </svg>
            </span>
            <span class="tab-label">Плеер и видео</span>
        </button>

        <button
            class="settings-category flex-row"
            class:selected-category={viewInfo.page == views[3]}
            onclick={() => setPage(views[3], null)}
        >
            <span class="tab-icon">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"></path>
                    <path d="M5 3v4"></path>
                    <path d="M19 17v4"></path>
                    <path d="M3 5h4"></path>
                    <path d="M17 19h4"></path>
                </svg>
            </span>
            <span class="tab-label">Anime4K (GPU)</span>
        </button>

        <div class="menu-divider"></div>

        <span class="settings-title">Система</span>
        <button
            class="settings-category flex-row"
            class:selected-category={viewInfo.page == views[4]}
            onclick={() => setPage(views[4], null)}
        >
            <span class="tab-icon">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="10"></circle>
                    <path d="M12 16v-4"></path>
                    <path d="M12 8h.01"></path>
                </svg>
            </span>
            <span class="tab-label">О программе</span>
        </button>

        <button
            class="settings-category flex-row logout-btn"
            disabled={!anixApi.client.token}
            class:disabled={!anixApi.client.token}
            onclick={() => (showLogoutConfirm = true)}



        >
            <span class="tab-icon">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                    <polyline points="16 17 21 12 16 7"></polyline>
                    <line x1="21" x2="9" y1="12" y2="12"></line>
                </svg>
            </span>
            <span class="tab-label">Выйти</span>
        </button>

        <div class="build-info flex-column">
            <span class="third-text">Anisu v{window.versions?.anisu || "3.3.0"}</span>
            <span class="third-text">NodeJS v{window.versions?.node || "22"} • Electron v{window.versions?.electron || "39"}</span>
            <span class="third-text">Svelte 5 Runes • SCSS</span>
        </div>

        <div class="links-info flex-row">
            <button
                class="github-link-btn"
                onclick={() => winApi.openLink(`https://github.com/Ar3sSs-dev/re-AniDesk`)}
                title="GitHub репозиторий"
            >
                <Icon src={githubLogo} varColor="--secondary-text-color" size={{ width: 20, height: 20 }} />
                <span>GitHub Repo</span>
            </button>
        </div>
    </div>

    <!-- Правая контентная область -->
    <div class="settings-page" bind:this={contentContainer}>
        {#key viewInfo}
            <svelte:component this={viewInfo.page} args={viewInfo.args}></svelte:component>
        {/key}
    </div>
</div>

{#if showLogoutConfirm}
    <div 
        class="modal-backdrop" 
        onclick={() => (showLogoutConfirm = false)}
        onkeydown={(e) => { if (e.key === 'Escape') showLogoutConfirm = false; }}
        tabindex="-1"
        role="dialog"
        aria-modal="true"
    >
        <div class="confirm-dialog" onclick={(e) => e.stopPropagation()}>
            <div class="confirm-icon-wrapper">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                    <polyline points="16 17 21 12 16 7"></polyline>
                    <line x1="21" x2="9" y1="12" y2="12"></line>
                </svg>
            </div>
            <h3 class="confirm-title">Выход из аккаунта</h3>
            <p class="confirm-desc">Вы действительно хотите выйти из аккаунта? Для доступа к профилю, закладкам и персональным спискам потребуется повторный вход.</p>
            <div class="confirm-actions flex-row">
                <button class="btn-confirm-cancel" onclick={() => (showLogoutConfirm = false)}>
                    Отмена
                </button>
                <button class="btn-confirm-danger" onclick={handleLogout}>
                    Выйти
                </button>
            </div>
        </div>
    </div>
{/if}

<style>
    .settings {
        display: flex;
        flex-direction: row;
        height: 100%;
        overflow: hidden;
        width: 100%;
    }

    /* Габариты меню строго 240px по правилам пользователя */
    .settings-left-menu {
        width: 240px;
        min-width: 240px;
        max-width: 240px;
        height: calc(100% - 24px);
        margin: 12px 0 12px 0;
        background-color: #161616;
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-left: none;
        border-top-right-radius: 18px;
        border-bottom-right-radius: 18px;
        box-shadow: 12px 8px 32px rgba(0, 0, 0, 0.35);
        display: flex;
        flex-direction: column;
        align-items: stretch;
        overflow-y: auto;
        overflow-x: hidden;
        padding: 16px 12px;
        box-sizing: border-box;
        z-index: 50;
        animation: slideInSettingsMenu 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    @keyframes slideInSettingsMenu {
        from {
            opacity: 0;
            transform: translateX(-14px);
        }
        to {
            opacity: 1;
            transform: translateX(0);
        }
    }

    .settings-title {
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: rgba(255, 255, 255, 0.35);
        padding: 10px 12px 4px 12px;
        margin: 0;
        width: 100%;
        box-sizing: border-box;
    }

    .menu-divider {
        height: 1px;
        background: rgba(255, 255, 255, 0.06);
        margin: 8px 10px;
    }

    .settings-category {
        margin: 2px 0;
        height: 38px;
        width: 100%;
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: 10px;
        padding: 0 12px;
        border-radius: 10px;
        color: var(--secondary-text-color, #a8a29e);
        font-size: 13.5px;
        font-weight: 500;
        cursor: pointer;
        border: none;
        background: transparent;
        transition: all 0.2s ease;
        box-sizing: border-box;
        text-align: left;
    }

    .tab-icon {
        width: 18px;
        height: 18px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        color: currentColor;
    }

    .tab-icon svg {
        width: 17px;
        height: 17px;
        stroke: currentColor;
        transition: transform 0.2s ease;
    }

    .settings-category:hover:not(.disabled) .tab-icon svg {
        transform: scale(1.06);
    }

    .tab-label {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .settings-category:hover:not(.disabled) {
        background-color: rgba(255, 255, 255, 0.06);
        color: #ffffff;
        transform: translateX(2px);
    }

    .selected-category {
        background: linear-gradient(135deg, rgba(255, 107, 74, 0.18), rgba(255, 107, 74, 0.06)) !important;
        color: var(--accent-primary, #ff6b4a) !important;
        font-weight: 600;
        border: 1px solid rgba(255, 107, 74, 0.25);
    }

    .selected-category:hover {
        transform: none !important;
    }

    .settings-category.disabled {
        opacity: 0.4;
        cursor: not-allowed;
    }

    .logout-btn:hover:not(.disabled) {
        color: #ff6b6b !important;
        background-color: rgba(255, 107, 107, 0.1) !important;
    }

    .build-info {
        margin-top: auto;
        padding: 12px 12px 4px 12px;
        border-top: 1px solid rgba(255, 255, 255, 0.06);
    }

    .third-text {
        color: rgba(255, 255, 255, 0.35);
        font-size: 10.5px;
        font-weight: 500;
        line-height: 1.5;
    }

    .links-info {
        margin-top: 6px;
        padding: 0 8px;
    }

    .github-link-btn {
        width: 100%;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 8px;
        cursor: pointer;
        padding: 6px 10px;
        display: flex;
        align-items: center;
        gap: 8px;
        color: var(--secondary-text-color, #a8a29e);
        font-size: 11.5px;
        font-weight: 500;
        transition: all 0.2s ease;
    }

    .github-link-btn:hover {
        background: rgba(255, 255, 255, 0.08);
        color: #ffffff;
        border-color: rgba(255, 255, 255, 0.16);
    }

    /* Правая страница */
    .settings-page {
        flex: 1;
        height: 100%;
        overflow-y: auto;
        padding: 24px 36px 48px 36px;
        display: flex;
        flex-direction: column;
        align-items: center;
        box-sizing: border-box;
    }

    /* Кастомный скроллбар контента */
    .settings-page::-webkit-scrollbar {
        width: 6px;
    }

    .settings-page::-webkit-scrollbar-track {
        background: transparent;
    }

    .settings-page::-webkit-scrollbar-thumb {
        background: rgba(255, 255, 255, 0.15);
        border-radius: 3px;
    }

    .settings-page::-webkit-scrollbar-thumb:hover {
        background: rgba(255, 255, 255, 0.28);
    }
/* Модальное окно подтверждения выхода */
    .modal-backdrop {
        position: fixed;
        top: 0;
        left: 0;
        width: 100vw;
        height: 100vh;
        background: rgba(0, 0, 0, 0.72);
        backdrop-filter: blur(12px);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 99999;
        animation: fadeInBackdrop 0.18s ease-out;
    }

    .confirm-dialog {
        background: #181818;
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 18px;
        box-shadow: 0 20px 48px rgba(0, 0, 0, 0.65);
        padding: 24px 28px;
        width: 100%;
        max-width: 420px;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        box-sizing: border-box;
        animation: scaleInDialog 0.18s cubic-bezier(0.16, 1, 0.3, 1);
    }

    .confirm-icon-wrapper {
        width: 52px;
        height: 52px;
        border-radius: 50%;
        background: rgba(239, 68, 68, 0.12);
        border: 1px solid rgba(239, 68, 68, 0.25);
        display: flex;
        align-items: center;
        justify-content: center;
        margin-bottom: 14px;
    }

    .confirm-title {
        font-size: 18px;
        font-weight: 600;
        color: var(--main-text-color, #ffffff);
        margin: 0 0 8px 0;
    }

    .confirm-desc {
        font-size: 13px;
        line-height: 1.5;
        color: var(--secondary-text-color, #a8a29e);
        margin: 0 0 22px 0;
    }

    .confirm-actions {
        display: flex;
        flex-direction: row;
        gap: 12px;
        width: 100%;
        justify-content: center;
    }

    .btn-confirm-cancel,
    .btn-confirm-danger {
        flex: 1;
        padding: 10px 16px;
        border-radius: 10px;
        font-size: 13.5px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s ease;
        outline: none;
    }

    .btn-confirm-cancel {
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.1);
        color: var(--main-text-color, #ffffff);
    }

    .btn-confirm-cancel:hover {
        background: rgba(255, 255, 255, 0.12);
        border-color: rgba(255, 255, 255, 0.18);
    }

    .btn-confirm-danger {
        background: #ef4444;
        border: 1px solid #dc2626;
        color: #ffffff;
    }

    .btn-confirm-danger:hover {
        background: #dc2626;
        box-shadow: 0 4px 14px rgba(239, 68, 68, 0.35);
    }

    @keyframes fadeInBackdrop {
        from { opacity: 0; }
        to { opacity: 1; }
    }

    @keyframes scaleInDialog {
        from { transform: scale(0.95); opacity: 0; }
        to { transform: scale(1); opacity: 1; }
    }
</style>