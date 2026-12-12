<script>
    import githubLogo from "../icons/github.svg";
    import Icon from "../components/elements/Icon.svelte";
</script>

<div class="about-page">
    <!-- Hero карточка приложения -->
    <div class="app-hero-card">
        <img
            src="./assets/icons/anidesk-transparent.png"
            class="app-hero-logo"
            alt="Anisu Logo"
        />
        <div class="app-hero-meta">
            <div class="app-title-badge-row">
                <span class="app-main-title">Anisu</span>
                <span class="app-version-pill">v{window.versions?.anisu || "3.3.0"}</span>
                <span class="app-channel-pill">Release</span>
            </div>
            <p class="app-lead-text">
                Неофициальный десктоп-клиент для <strong>Anixart</strong>.

            </p>
            <div class="hero-actions">
                <button
                    class="btn-inline-action"
                    onclick={() => winApi.openLink('https://github.com/Ar3sSs-dev/re-AniDesk')}
                >
                    <Icon src={githubLogo} varColor="#ffffff" size={{ width: 16, height: 16 }} />
                    <span>GitHub Репозиторий</span>
                </button>
            </div>
        </div>
    </div>

    <!-- Разработчик Anisu -->
    <div class="settings-card">
        <div class="settings-card-header">
            <span class="settings-card-title">
                <span class="card-icon"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline></svg></span> Разработчик Anisu
            </span>
            <span class="card-tag">Lead & Design</span>
        </div>

        <div class="devs-grid">
            <div class="dev-glass-card">
                <img
                    src="https://github.com/Ar3sSs-dev.png"
                    class="dev-avatar"
                    alt="Ar3sSs-dev"
                    onerror={(e) => e.target.src = './assets/icons/defaultAvatar.svg'}
                />
                <div class="dev-meta">
                    <span class="dev-name">Ar3sSs-dev</span>
                    <span class="dev-role">Автор клиента Anisu • Полный редизайн, фичи и поддержка</span>
                </div>
                <button
                    class="btn-icon-link"
                    title="Открыть GitHub"
                    onclick={() => winApi.openLink('https://github.com/Ar3sSs-dev')}
                >
                    <Icon src={githubLogo} varColor="--main-text-color" size={{ width: 22, height: 22 }} />
                </button>
            </div>
        </div>
    </div>

    <!-- Авторы оригинальной базы (AniDesk) -->
    <div class="settings-card">
        <div class="settings-card-header">
            <span class="settings-card-title">
                <span class="card-icon"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg></span> Авторы оригинальной базы (AniDesk)
            </span>
        </div>

        <div class="devs-grid">
            <div class="dev-glass-card">
                <img
                    src="https://github.com/theDesConnet.png"
                    class="dev-avatar"
                    alt="DesConnet"
                    onerror={(e) => e.target.src = './assets/icons/defaultAvatar.svg'}
                />
                <div class="dev-meta">
                    <span class="dev-name">DesConnet</span>
                    <span class="dev-role">Создатель оригинального проекта AniDesk</span>
                </div>
                <button
                    class="btn-icon-link"
                    title="Открыть GitHub"
                    onclick={() => winApi.openLink('https://github.com/theDesConnet')}
                >
                    <Icon src={githubLogo} varColor="--main-text-color" size={{ width: 22, height: 22 }} />
                </button>
            </div>

            <div class="dev-glass-card">
                <img
                    src="https://github.com/axiomsound.png"
                    class="dev-avatar"
                    alt="axiomsound"
                    onerror={(e) => e.target.src = './assets/icons/defaultAvatar.svg'}
                />
                <div class="dev-meta">
                    <span class="dev-name">Michail Electronshik</span>
                    <span class="dev-role">Разработчик оригинальной базы (@axiomsound)</span>
                </div>
                <button
                    class="btn-icon-link"
                    title="Открыть GitHub"
                    onclick={() => winApi.openLink('https://github.com/axiomsound')}
                >
                    <Icon src={githubLogo} varColor="--main-text-color" size={{ width: 22, height: 22 }} />
                </button>
            </div>
        </div>
    </div>

    <!-- Карточка стека: Архитектура и технологии -->
    <div class="settings-card">
        <div class="settings-card-header">
            <span class="settings-card-title">
                <span class="card-icon"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg></span> Архитектура и технологии
            </span>
        </div>
        <div class="stack-tags-grid">
            <div class="stack-tag">
                <span class="tag-title">UI Framework</span>
                <span class="tag-value">Svelte 5 (Runes)</span>
            </div>
            <div class="stack-tag">
                <span class="tag-title">Runtime</span>
                <span class="tag-value">Electron v{window.versions?.electron || "39.8"}</span>
            </div>
            <div class="stack-tag">
                <span class="tag-title">Platform</span>
                <span class="tag-value">NodeJS v{window.versions?.node || "22.2"}</span>
            </div>
            <div class="stack-tag">
                <span class="tag-title">Engine</span>
                <span class="tag-value">Chromium v{window.versions?.chrome || "142"}</span>
            </div>
            <div class="stack-tag">
                <span class="tag-title">API Client</span>
                <span class="tag-value">AnixartJS</span>
            </div>
            <div class="stack-tag">
                <span class="tag-title">Shader Pipeline</span>
                <span class="tag-value">Anime4K WebGPU</span>
            </div>
        </div>
    </div>
</div>

<style>
    .about-page {
        width: 100%;
        max-width: 820px;
        display: flex;
        flex-direction: column;
        gap: 18px;
        padding: 4px 0 32px 0;
        box-sizing: border-box;
        animation: fadeInPage 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    @keyframes fadeInPage {
        from {
            opacity: 0;
            transform: translateY(8px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }

    /* Hero */
    .app-hero-card {
        background: #1c1c1c;
        border: 1px solid rgba(255, 107, 74, 0.25);
        border-radius: 14px;
        padding: 24px 28px;
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: 24px;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.35);
    }

    .app-hero-logo {
        width: 110px;
        height: 110px;
        object-fit: contain;
        flex-shrink: 0;
        filter: drop-shadow(0 6px 18px rgba(255, 107, 74, 0.3));
    }

    .app-hero-meta {
        display: flex;
        flex-direction: column;
        gap: 10px;
        flex: 1;
    }

    .app-title-badge-row {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
    }

    .app-main-title {
        font-size: 26px;
        font-weight: 800;
        color: #ffffff;
        letter-spacing: -0.02em;
    }

    .app-version-pill {
        font-size: 12px;
        font-weight: 700;
        padding: 3px 10px;
        border-radius: 20px;
        background: rgba(255, 107, 74, 0.2);
        color: var(--accent-primary, #ff6b4a);
        border: 1px solid rgba(255, 107, 74, 0.4);
    }

    .app-channel-pill {
        font-size: 11px;
        font-weight: 600;
        padding: 3px 9px;
        border-radius: 20px;
        background: rgba(255, 255, 255, 0.08);
        color: var(--secondary-text-color, #a8a29e);
        border: 1px solid rgba(255, 255, 255, 0.1);
    }

    .app-lead-text {
        margin: 0;
        font-size: 13.5px;
        line-height: 1.55;
        color: rgba(255, 255, 255, 0.75);
    }

    .app-lead-text strong {
        color: #ffffff;
    }

    .hero-actions {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-top: 4px;
    }

    .btn-inline-action {
        height: 38px;
        padding: 0 20px;
        border-radius: 10px;
        background: linear-gradient(135deg, var(--accent-primary, #ff6b4a), #e05334);
        color: #ffffff;
        font-weight: 600;
        font-size: 13px;
        border: none;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        white-space: nowrap;
        transition: all 0.2s ease;
        box-shadow: 0 4px 14px rgba(255, 107, 74, 0.25);
    }

    .btn-inline-action:hover {
        transform: translateY(-1px);
        box-shadow: 0 6px 20px rgba(255, 107, 74, 0.4);
        filter: brightness(1.08);
    }

    /* Cards */
    .settings-card {
        background: #181818;
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 14px;
        padding: 20px 22px;
        display: flex;
        flex-direction: column;
        gap: 16px;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
        position: relative;
    }

    .settings-card-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding-bottom: 12px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    }

    .settings-card-title {
        font-size: 15.5px;
        font-weight: 700;
        color: #ffffff;
        display: flex;
        align-items: center;
        gap: 10px;
        letter-spacing: -0.01em;
    }

    .card-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        color: var(--secondary-text-color, #a8a29e);
        flex-shrink: 0;
    }

    .card-tag {
        font-size: 11px;
        font-weight: 500;
        padding: 3px 9px;
        border-radius: 6px;
        background: rgba(255, 255, 255, 0.05);
        color: rgba(255, 255, 255, 0.7);
        border: 1px solid rgba(255, 255, 255, 0.08);
    }

    /* Stack grid */
    .stack-tags-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
        gap: 10px;
    }

    .stack-tag {
        background: rgba(0, 0, 0, 0.28);
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 10px;
        padding: 10px 14px;
        display: flex;
        flex-direction: column;
        gap: 3px;
    }

    .tag-title {
        font-size: 11px;
        color: var(--secondary-text-color, #a8a29e);
        font-weight: 500;
    }

    .tag-value {
        font-size: 13.5px;
        color: #ffffff;
        font-weight: 700;
    }

    /* Developers Grid */
    .devs-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
        gap: 12px;
    }

    .dev-glass-card {
        background: rgba(0, 0, 0, 0.28);
        border: 1px solid rgba(255, 255, 255, 0.07);
        border-radius: 14px;
        padding: 14px 16px;
        display: flex;
        align-items: center;
        gap: 14px;
        transition: all 0.2s ease;
    }

    .dev-glass-card:hover {
        border-color: rgba(255, 107, 74, 0.35);
        transform: translateY(-2px);
        background: rgba(255, 255, 255, 0.04);
    }

    .dev-avatar {
        width: 48px;
        height: 48px;
        border-radius: 50%;
        border: 2px solid rgba(255, 255, 255, 0.12);
        object-fit: cover;
    }

    .dev-meta {
        display: flex;
        flex-direction: column;
        gap: 2px;
        flex: 1;
    }

    .dev-name {
        font-size: 15px;
        font-weight: 700;
        color: #ffffff;
    }

    .dev-role {
        font-size: 12px;
        color: var(--secondary-text-color, #a8a29e);
    }

    .btn-icon-link {
        width: 36px;
        height: 36px;
        border-radius: 8px;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.1);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: all 0.2s ease;
    }

    .btn-icon-link:hover {
        background: rgba(255, 255, 255, 0.15);
        transform: scale(1.08);
    }
</style>
