<script>
    import DropdownElement from "../components/settings/DropdownElement.svelte";
    import SliderButton from "../components/buttons/SliderButton.svelte";
    import { localStorageWritable } from "@babichjacob/svelte-localstorage";
    import { onMount } from "svelte";
    import utils from "../utils";
    import { homeFeedType, bookmarksType, bookmarksSort } from "../components/stores/contextMenuStore.js";

    let guiSettings, endpointUrl, downloadSettings;

    let appSettings = {
        AutoUpdate: true,
        EnableRPC: false,
        MinimizeToTray: false,
        CloseToTray: false,
        EnableDevTools: false
    };

    let restartRequired = false;

    const guiSettingsRaw = localStorageWritable(
        "guiSettings",
        utils.guiDefaultSettings,
    );

    const endpointUrlRaw = localStorageWritable("endpointUrl", "api-s.anixsekai.com");

    const downloadSettingsRaw = localStorageWritable(
        "downloadSettings",
        utils.downloadDefaultSettings,
    );

    onMount(async () => {
        try {
            const loaded = await settings.getAll();
            if (loaded && typeof loaded === 'object') {
                appSettings = { ...appSettings, ...loaded };
                if (window.baseSettings) {
                    window.baseSettings = { ...window.baseSettings, ...appSettings };
                }
            }
        } catch (e) {
            console.error("Failed to load app settings in SettingsApp:", e);
        }
    });

    guiSettingsRaw.subscribe((value) => {
        guiSettings = value;
    });

    endpointUrlRaw.subscribe((value) => {
        endpointUrl = value;
    });

    downloadSettingsRaw.subscribe((value) => {
        downloadSettings = value;
    });

    function updateGuiKey(key, value) {
        guiSettings[key] = value;
        guiSettingsRaw.set(guiSettings);
        if (key === "defaultHomeFeed") homeFeedType.set(value);
        if (key === "defaultBookmarksCategory") bookmarksType.set(value);
        if (key === "defaultBookmarksSort") bookmarksSort.set(value);
    }

    function updateDownloadKey(key, value) {
        downloadSettings[key] = value;
        downloadSettingsRaw.set(downloadSettings);
    }

    async function updateMainKey(key, value) {
        appSettings[key] = value;
        appSettings = { ...appSettings };
        if (window.baseSettings) window.baseSettings[key] = value;
        await settings.set(key, value);
    }

    function handleCustomThemeImport(event) {
        const file = event.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const themeData = JSON.parse(e.target.result);
                const root = document.documentElement;
                for (const [prop, val] of Object.entries(themeData)) {
                    if (prop.startsWith('--')) {
                        root.style.setProperty(prop, val);
                    }
                }
                localStorage.setItem('customJsonTheme', JSON.stringify(themeData));
                alert('Пользовательская JSON-тема успешно применена!');
            } catch (err) {
                alert('Ошибка чтения JSON файла темы: ' + err.message);
            }
        };
        reader.readAsText(file);
    }

    function resetCustomTheme() {
        localStorage.removeItem('customJsonTheme');
        location.reload();
    }
</script>

<div class="app-settings-page">
    {#if restartRequired}
        <div class="alert-banner warning">
            <span class="alert-icon">⚠️</span>
            <div class="alert-content">
                <span class="alert-title">Требуется перезапуск</span>
                <span class="alert-text">Некоторые изменённые параметры (эндпоинт или системные переключатели) вступят в силу после перезапуска приложения.</span>
            </div>
        </div>
    {/if}

    <!-- Секция: Система и интеграции -->
    <div class="settings-card">
        <div class="settings-card-header">
            <span class="settings-card-title">
                <span class="card-icon"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg></span> Системные функции
            </span>
            <span class="card-tag">System Core</span>
        </div>

        <!-- Автообновление -->
        <div class="settings-row">
            <div class="settings-row-info">
                <span class="settings-label">Проверка обновлений</span>
                <span class="settings-hint">Автоматически уведомлять о новых версиях Anisu на GitHub</span>
            </div>
            <SliderButton
                value={appSettings.AutoUpdate}
                onClickCallback={(e) => updateMainKey("AutoUpdate", e)}
            />
        </div>

        <div class="settings-divider"></div>

        <!-- Жесты навигации тачпадом -->
        <div class="settings-row">
            <div class="settings-row-info">
                <span class="settings-label">Жесты навигации тачпадом</span>
                <span class="settings-hint">Горизонтальный свайп двумя пальцами в контентной области для перехода назад/вперёд по истории</span>
            </div>
            <SliderButton
                value={appSettings.EnableTouchpadNavigation ?? true}
                onClickCallback={(e) => updateMainKey("EnableTouchpadNavigation", e)}
            />
        </div>

        <div class="settings-divider"></div>

        <!-- Discord RPC -->
        <div class="settings-row">
            <div class="settings-row-info">
                <span class="settings-label">Интеграция с Discord RPC</span>
                <span class="settings-hint">Показывать название просматриваемого аниме и тайминг в вашем профиле Discord</span>
            </div>
            <SliderButton
                value={appSettings.EnableRPC}
                onClickCallback={(e) => {
                    updateMainKey("EnableRPC", e);
                    if (e) discordRPC.login(); else discordRPC.destroy();
                }}
            />
        </div>

        <div class="settings-divider"></div>

        <!-- Трей -->
        <div class="settings-row">
            <div class="settings-row-info">
                <span class="settings-label">Сворачивание в системный трей</span>
                <span class="settings-hint">При нажатии на крестик окно сворачивается в область уведомлений Windows</span>
            </div>
            <SliderButton
                value={(appSettings.CloseToTray || appSettings.MinimizeToTray) ?? false}
                onClickCallback={(e) => {
                    updateMainKey("MinimizeToTray", e);
                    updateMainKey("CloseToTray", e);
                }}
            />
        </div>

        <div class="settings-divider"></div>

        <!-- DevTools -->
        <div class="settings-row">
            <div class="settings-row-info">
                <span class="settings-label">Консоль разработчика (DevTools)</span>
                <span class="settings-hint">Активирует инспектор элементов и горячие клавиши F12 / Ctrl+Shift+I</span>
            </div>
            <SliderButton
                value={appSettings.EnableDevTools}
                onClickCallback={(e) => updateMainKey("EnableDevTools", e)}
            />
        </div>
    </div>

    <!-- Секция: Сеть и API -->
    <div class="settings-card">
        <div class="settings-card-header">
            <span class="settings-card-title">
                <span class="card-icon"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg></span> Сеть и серверы Anixart
            </span>
        </div>

        <div class="dropdowns-group">
            <DropdownElement
                title="Рабочий эндпоинт API"
                description="Сервер Anixart для получения каталога, авторизации и метаданных"
                values={utils.endpointValues}
                value={endpointUrl}
                placeholder="Выберите эндпоинт"
                onChangeCallback={(e, v) => {
                    endpointUrlRaw.set(v);
                    restartRequired = true;
                    baseSettings.restartRequired = true;
                }}
            />
        </div>
    </div>

    <!-- Секция: Загрузки -->
    <div class="settings-card">
        <div class="settings-card-header">
            <span class="settings-card-title">
                <span class="card-icon"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg></span> Офлайн-загрузки
            </span>
        </div>

        <div class="dropdowns-group">
            <DropdownElement
                title="Разрешение скачиваемых серий"
                description="Если выбранное качество недоступно, будет автоматически скачано ближайшее разрешение"
                values={utils.qualityValues}
                value={downloadSettings?.defaultQuality ?? 720}
                placeholder="Выберите качество (720p)"
                onChangeCallback={(e, v) => updateDownloadKey("defaultQuality", v)}
            />
        </div>
    </div>

    <!-- Секция: Стартовые разделы и навигация -->
    <div class="settings-card">
        <div class="settings-card-header">
            <span class="settings-card-title">
                <span class="card-icon"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 19 21 12 17 5 21 12 2"></polygon></svg></span> Стартовые разделы и навигация
            </span>
        </div>

        <div class="dropdowns-group">
            <DropdownElement
                title="Вкладка Главной страницы по умолчанию"
                description="Какая лента будет открываться при запуске Anisu и переходе на Главную страницу"
                values={utils.homeFeedValues}
                value={guiSettings?.defaultHomeFeed ?? 1}
                placeholder="Выберите вкладку"
                onChangeCallback={(e, v) => updateGuiKey("defaultHomeFeed", v)}
            />

            <DropdownElement
                title="Категория Закладок по умолчанию"
                description="Какой список будет отображаться первым при открытии раздела «Закладки»"
                values={utils.bookmarksCategoryValues}
                value={guiSettings?.defaultBookmarksCategory ?? 1}
                placeholder="Выберите категорию"
                onChangeCallback={(e, v) => updateGuiKey("defaultBookmarksCategory", v)}
            />

            <DropdownElement
                title="Сортировка закладок по умолчанию"
                description="Порядок сортировки тайтлов при открытии закладок"
                values={utils.bookmarkSortValues}
                value={guiSettings?.defaultBookmarksSort ?? 1}
                placeholder="Выберите сортировку"
                onChangeCallback={(e, v) => updateGuiKey("defaultBookmarksSort", v)}
            />
        </div>
    </div>

    <!-- Секция: Внешний вид -->
    <div class="settings-card">
        <div class="settings-card-header">
            <span class="settings-card-title">
                <span class="card-icon"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"></circle><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"></circle><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"></circle><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"></circle><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.5-.68 1.5-1.5 0-.39-.15-.74-.39-1.04-.23-.29-.38-.63-.38-1.03 0-.82.68-1.5 1.5-1.5H16c3.31 0 6-2.69 6-6 0-5.5-4.5-10-10-10z"></path></svg></span> Внешний вид и темы
            </span>
        </div>

        <div class="dropdowns-group">
            <DropdownElement
                title="Базовая тема оформления"
                description="Цветовая гамма графического интерфейса"
                values={utils.themeValues}
                value={guiSettings.theme}
                placeholder="Выберите тему"
                onChangeCallback={(e, v) => {
                    updateGuiKey("theme", v);
                    document.body.classList = [`${v}-theme`];
                }}
            />
        </div>

        <div class="settings-divider"></div>

        <div class="custom-theme-row">
            <div class="settings-row-info">
                <span class="settings-label">Пользовательская JSON-тема</span>
                <span class="settings-hint">Импортируйте свой .json файл со стилевыми токенами для полной кастомизации палитры</span>
            </div>
            <div class="theme-action-buttons">
                <label class="btn-inline-action theme-upload-label">
                    <span>Импорт JSON</span>
                    <input type="file" accept=".json" onchange={handleCustomThemeImport} style="display: none;" />
                </label>
                <button class="btn-glass-action" onclick={resetCustomTheme} title="Сбросить пользовательскую тему">
                    Сброс
                </button>
            </div>
        </div>
    </div>
</div>

<style>
    .app-settings-page {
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

    .alert-banner {
        display: flex;
        align-items: center;
        gap: 14px;
        padding: 14px 18px;
        border-radius: 14px;
        background: rgba(221, 202, 27, 0.08);
        border: 1px solid rgba(221, 202, 27, 0.25);
    }

    .alert-icon {
        font-size: 20px;
        flex-shrink: 0;
    }

    .alert-content {
        display: flex;
        flex-direction: column;
        gap: 2px;
    }

    .alert-title {
        font-size: 13.5px;
        font-weight: 700;
        color: #f7df57;
    }

    .alert-text {
        font-size: 12px;
        color: rgba(255, 255, 255, 0.7);
        line-height: 1.4;
    }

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

    .settings-card:has(.is-open),
    .settings-card.has-open-dropdown {
        z-index: 1000;
    }

    .dropdowns-group {
        display: flex;
        flex-direction: column;
        gap: 16px;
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

    .settings-divider {
        height: 1px;
        background: rgba(255, 255, 255, 0.05);
        margin: 2px 0;
    }

    .settings-row {
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
        gap: 20px;
        padding: 4px 0;
    }

    .settings-row-info {
        display: flex;
        flex-direction: column;
        gap: 3px;
        flex: 1;
    }

    .settings-label {
        font-size: 14.5px;
        font-weight: 600;
        color: #ffffff;
    }

    .settings-hint {
        font-size: 12.5px;
        color: var(--secondary-text-color, #a8a29e);
        line-height: 1.4;
    }

    .dropdowns-group {
        display: flex;
        flex-direction: column;
        gap: 16px;
    }

    :global(.dropdowns-group .dropdown-container) {
        width: 100% !important;
        max-width: 100% !important;
        margin: 0 !important;
    }

    :global(.dropdowns-group .dropdown-container .text-title) {
        font-size: 13.5px !important;
        color: rgba(255, 255, 255, 0.9) !important;
        margin-bottom: 6px !important;
    }

    .custom-theme-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 20px;
        padding: 4px 0;
    }

    .theme-action-buttons {
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .theme-upload-label {
        cursor: pointer;
        margin: 0;
    }

    .btn-inline-action {
        height: 38px;
        padding: 0 18px;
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

    .btn-glass-action {
        height: 38px;
        padding: 0 16px;
        border-radius: 10px;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.12);
        color: #ffffff;
        font-weight: 500;
        font-size: 13px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        white-space: nowrap;
        transition: all 0.2s ease;
    }

    .btn-glass-action:hover {
        background: rgba(255, 255, 255, 0.12);
        border-color: rgba(255, 255, 255, 0.24);
        transform: translateY(-1px);
    }
</style>