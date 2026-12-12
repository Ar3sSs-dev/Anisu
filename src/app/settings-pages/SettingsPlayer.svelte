<script>
    import DropdownElement from "../components/settings/DropdownElement.svelte";
    import HotkeyElement from "../components/settings/HotkeyElement.svelte";
    import SliderButton from "../components/buttons/SliderButton.svelte";
    import { localStorageWritable } from "@babichjacob/svelte-localstorage";
    import utils from "../utils";

    let playerSettings, playingSettings;

    const playerSettingsRaw = localStorageWritable(
        "playerSettings",
        utils.playerDefaultSettings,
    );

    const playingSettingsRaw = localStorageWritable(
        "playingSettings",
        utils.playingDefaultSettings,
    );

    playerSettingsRaw.subscribe((value) => {
        playerSettings = value || {};
    });

    playingSettingsRaw.subscribe((value) => {
        playingSettings = value || {};
        if (playingSettings.rememberVariantAndSource === undefined) {
            playingSettings.rememberVariantAndSource = true;
        }
    });

    function updatePlayerKey(key, value) {
        playerSettings = { ...playerSettings, [key]: value };
        playerSettingsRaw.set(playerSettings);
    }

    function updatePlayingKey(key, value) {
        playingSettings = { ...playingSettings, [key]: value };
        playingSettingsRaw.set(playingSettings);
    }
</script>

<div class="player-settings-page">
    {#if playerSettings && playingSettings}
        <!-- Секция: Автоматизация -->
        <div class="settings-card">
            <div class="settings-card-header">
                <span class="settings-card-title">
                    <span class="card-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg></span> Автоматизация и поведение
                </span>
                <span class="card-tag">Smart Playback</span>
            </div>

            <!-- Автоплей серии -->
            <div class="settings-row">
                <div class="settings-row-info">
                    <span class="settings-label">Автовоспроизведение следующего эпизода</span>
                    <span class="settings-hint">По окончании серии плеер плавно переходит к следующему эпизоду</span>
                </div>
                <SliderButton
                    bind:value={playerSettings.autoplayEpisode}
                    onClickCallback={(v) => updatePlayerKey("autoplayEpisode", v)}
                />
            </div>

            <div class="settings-divider"></div>

            <!-- Пропуск опенингов AniSkip -->
            <div class="settings-row">
                <div class="settings-row-info">
                    <span class="settings-label">Автопропуск опенингов (AniSkip)</span>
                    <span class="settings-hint">Автоматически пропускает начальную музыкальную заставку серии</span>
                </div>
                <SliderButton
                    bind:value={playerSettings.autoSkipOpening}
                    onClickCallback={(v) => updatePlayerKey("autoSkipOpening", v)}
                />
            </div>

            <div class="settings-divider"></div>

            <!-- Пропуск эндингов AniSkip -->
            <div class="settings-row">
                <div class="settings-row-info">
                    <span class="settings-label">Автопропуск эндингов (AniSkip)</span>
                    <span class="settings-hint">Автоматически перематывает финальные титры серии</span>
                </div>
                <SliderButton
                    bind:value={playerSettings.autoSkipEnding}
                    onClickCallback={(v) => updatePlayerKey("autoSkipEnding", v)}
                />
            </div>

            <div class="settings-divider"></div>

            <!-- Запоминать вариант и источник -->
            <div class="settings-row">
                <div class="settings-row-info">
                    <span class="settings-label">Запоминать озвучку и источник</span>
                    <span class="settings-hint">Автоматически выбирать ту же студию озвучки и плеер для новых серий</span>
                </div>
                <SliderButton
                    bind:value={playingSettings.rememberVariantAndSource}
                    onClickCallback={(v) => updatePlayingKey("rememberVariantAndSource", v)}
                />
            </div>

            <div class="settings-divider"></div>

            <!-- Предзагрузка следующей серии -->
            <div class="settings-row">
                <div class="settings-row-info">
                    <span class="settings-label">Умная предзагрузка следующей серии (Pre-Buffering)</span>
                    <span class="settings-hint">Фоново подгружает первые 30% следующей серии на 70% текущей для мгновенного перехода</span>
                </div>
                <SliderButton
                    value={playerSettings.enableNextEpisodePrebuffer ?? true}
                    onClickCallback={(v) => updatePlayerKey("enableNextEpisodePrebuffer", v)}
                />
            </div>

            <div class="settings-divider"></div>

            <!-- Не сохранять историю -->
            <div class="settings-row">
                <div class="settings-row-info">
                    <span class="settings-label">Приватный режим (без истории)</span>
                    <span class="settings-hint">Просмотренные серии не будут фиксироваться в профиле и списке истории</span>
                </div>
                <SliderButton
                    bind:value={playingSettings.disableHistory}
                    onClickCallback={(v) => updatePlayingKey("disableHistory", v)}
                />
            </div>
        </div>

        <!-- Секция: Качество и стриминг -->
        <div class="settings-card">
            <div class="settings-card-header">
                <span class="settings-card-title">
                    <span class="card-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="15" rx="2" ry="2"></rect><polyline points="17 2 12 7 7 2"></polyline></svg></span> Качество и источники видео
                </span>
            </div>

            <div class="dropdowns-group">
                <DropdownElement
                    title="Качество видео по умолчанию"
                    description="Используется как приоритетное разрешение при запуске серий"
                    values={utils.qualityValues}
                    value={playingSettings.defaultQuality}
                    placeholder="Выберите качество (1080p)"
                    onChangeCallback={(e, v) => updatePlayingKey("defaultQuality", v)}
                />

                <DropdownElement
                    title="Предпочитаемый источник потока"
                    description="Используется по умолчанию при наличии нескольких плееров"
                    values={utils.sourceValues}
                    value={playingSettings.defaultSource}
                    placeholder="Не выбран (автоматически)"
                    onChangeCallback={(e, v) => updatePlayingKey("defaultSource", v)}
                />
            </div>
        </div>

        <!-- Секция: Интеграции и инструменты плеера -->
        <div class="settings-card">
            <div class="settings-card-header">
                <span class="settings-card-title">
                    <span class="card-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg></span> Интеграции и захват кадров
                </span>
                <span class="card-tag">Tools</span>
            </div>

            <!-- Windows SMTC -->
            <div class="settings-row">
                <div class="settings-row-info">
                    <span class="settings-label">Интеграция с Windows SMTC и медиа-клавиши</span>
                    <span class="settings-hint">Управление плеером через системное меню звука Windows 10/11 и клавиши клавиатуры/наушников (Play/Pause, Next/Prev)</span>
                </div>
                <SliderButton
                    value={playerSettings.enableSMTC ?? false}
                    onClickCallback={(v) => updatePlayerKey("enableSMTC", v)}
                />
            </div>

            <div class="settings-divider"></div>

            <!-- 4K Скриншотер -->
            <div class="settings-row">
                <div class="settings-row-info">
                    <span class="settings-label">4K Скриншотер кадров (Shift + S)</span>
                    <span class="settings-hint">Мгновенный снимок видеокадра в исходном качестве с сохранением в папку «Изображения» и копированием в буфер обмена</span>
                </div>
                <SliderButton
                    value={playerSettings.enableScreenshot ?? false}
                    onClickCallback={(v) => updatePlayerKey("enableScreenshot", v)}
                />
            </div>

            <div class="settings-divider"></div>

            <!-- GIF-мейкер -->
            <div class="settings-row">
                <div class="settings-row-info">
                    <span class="settings-label">GIF-мейкер из видео (Shift + G)</span>
                    <span class="settings-hint">Запись короткой анимированной GIF-анимации (5 сек) из видеопотока с сохранением в папку «Изображения»</span>
                </div>
                <SliderButton
                    value={playerSettings.enableGifMaker ?? false}
                    onClickCallback={(v) => updatePlayerKey("enableGifMaker", v)}
                />
            </div>

            <div class="settings-divider"></div>

            <!-- Превью кадра на таймлайне (Thumbnail Scrubbing) -->
            <div class="settings-row">
                <div class="settings-row-info">
                    <span class="settings-label">Превью на полосе перемотки (Thumbnail Scrubbing)</span>
                    <span class="settings-hint">Всплывающая миниатюра кадра с таймкодом при наведении курсора мыши на шкалу времени</span>
                </div>
                <SliderButton
                    value={playerSettings.enableThumbnailScrubbing ?? true}
                    onClickCallback={(v) => updatePlayerKey("enableThumbnailScrubbing", v)}
                />
            </div>
        </div>

        <!-- Секция: Звук -->
        <div class="settings-card">
            <div class="settings-card-header">
                <span class="settings-card-title">
                    <span class="card-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg></span> Звук и громкость
                </span>
            </div>

            <div class="settings-row">
                <div class="settings-row-info">
                    <span class="settings-label">Запоминать уровень громкости</span>
                    <span class="settings-hint">Сохранять установленную громкость между перезапусками приложения</span>
                </div>
                <SliderButton
                    bind:value={playerSettings.saveUserVolume.enabled}
                    onClickCallback={(v) =>
                        updatePlayerKey("saveUserVolume", {
                            enabled: v,
                            lastValue: playerSettings.saveUserVolume.lastValue,
                        })}
                />
            </div>

            <div class="settings-divider"></div>

            <div class="settings-row">
                <div class="settings-row-info">
                    <span class="settings-label">Громкость по умолчанию</span>
                    <span class="settings-hint">Базовый уровень при первом открытии серии (1 - 100%)</span>
                </div>
                <div class="slider-param-wrapper">
                    <input
                        type="range"
                        min="1"
                        max="100"
                        class="settings-range"
                        value={playerSettings.defaultVolume}
                        oninput={(e) => updatePlayerKey("defaultVolume", Number(e.target.value))}
                    />
                    <span class="range-value-badge">{playerSettings.defaultVolume}%</span>
                </div>
            </div>
        </div>

        <!-- Секция: Интерфейс плеера -->
        <div class="settings-card">
            <div class="settings-card-header">
                <span class="settings-card-title">
                    <span class="card-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"></circle><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"></circle><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"></circle><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"></circle><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"></path></svg></span> Интерфейс плеера
                </span>
            </div>

            <div class="settings-row">
                <div class="settings-row-info">
                    <span class="settings-label">Непрозрачность элементов интерфейса</span>
                    <span class="settings-hint">Уровень затенения контролов и панели управления поверх видео</span>
                </div>
                <div class="slider-param-wrapper">
                    <input
                        type="range"
                        min="1"
                        max="90"
                        class="settings-range"
                        value={playerSettings.opacityInterface}
                        oninput={(e) => updatePlayerKey("opacityInterface", Number(e.target.value))}
                    />
                    <span class="range-value-badge">{playerSettings.opacityInterface}%</span>
                </div>
            </div>

            <div class="settings-divider"></div>

            <div class="settings-row">
                <div class="settings-row-info">
                    <span class="settings-label">Задержка автоскрытия панели</span>
                    <span class="settings-hint">Время неактивности курсора до плавного скрытия интерфейса</span>
                </div>
                <div class="slider-param-wrapper">
                    <input
                        type="range"
                        min="1000"
                        max="10000"
                        step="500"
                        class="settings-range"
                        value={playerSettings.timeHideInterface}
                        oninput={(e) => updatePlayerKey("timeHideInterface", Number(e.target.value))}
                    />
                    <span class="range-value-badge">{(playerSettings.timeHideInterface / 1000).toFixed(1)} с</span>
                </div>
            </div>
        </div>

        <!-- Секция: Горячие клавиши -->
        <div class="settings-card">
            <div class="settings-card-header">
                <span class="settings-card-title">
                    <span class="card-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2" ry="2"></rect><line x1="6" y1="8" x2="6" y2="8"></line><line x1="10" y1="8" x2="10" y2="8"></line><line x1="14" y1="8" x2="14" y2="8"></line><line x1="18" y1="8" x2="18" y2="8"></line><line x1="6" y1="12" x2="6" y2="12"></line><line x1="18" y1="12" x2="18" y2="12"></line><line x1="9" y1="16" x2="15" y2="16"></line></svg></span> Управление и горячие клавиши
                </span>
                <span class="settings-hint">Нажмите на клавишу для переназначения</span>
            </div>

            <div class="hotkeys-grid">
                <HotkeyElement
                    title="Воспроизведение / Пауза"
                    value={playerSettings.hotkeys.hotkeyPlayPause}
                    onSetHotKey={(e) => {
                        playerSettings.hotkeys.hotkeyPlayPause = e;
                        updatePlayerKey("hotkeys", { ...playerSettings.hotkeys, hotkeyPlayPause: e });
                    }}
                />

                <HotkeyElement
                    title="Полноэкранный режим"
                    value={playerSettings.hotkeys.hotkeyFullscreen}
                    onSetHotKey={(e) => {
                        playerSettings.hotkeys.hotkeyFullscreen = e;
                        updatePlayerKey("hotkeys", { ...playerSettings.hotkeys, hotkeyFullscreen: e });
                    }}
                />

                <HotkeyElement
                    title="Следующий эпизод"
                    value={playerSettings.hotkeys.hotkeyNextEpisode}
                    onSetHotKey={(e) => {
                        playerSettings.hotkeys.hotkeyNextEpisode = e;
                        updatePlayerKey("hotkeys", { ...playerSettings.hotkeys, hotkeyNextEpisode: e });
                    }}
                />

                <HotkeyElement
                    title="Предыдущий эпизод"
                    value={playerSettings.hotkeys.hotkeyPrevEpisode}
                    onSetHotKey={(e) => {
                        playerSettings.hotkeys.hotkeyPrevEpisode = e;
                        updatePlayerKey("hotkeys", { ...playerSettings.hotkeys, hotkeyPrevEpisode: e });
                    }}
                />

                <HotkeyElement
                    title="Пропуск опенинга"
                    value={playerSettings.hotkeys.hotkeySkipOpening}
                    onSetHotKey={(e) => {
                        playerSettings.hotkeys.hotkeySkipOpening = e;
                        updatePlayerKey("hotkeys", { ...playerSettings.hotkeys, hotkeySkipOpening: e });
                    }}
                />

                <HotkeyElement
                    title="Перемотка вперёд (+5 сек)"
                    value={playerSettings.hotkeys.hotkeyForward}
                    onSetHotKey={(e) => {
                        playerSettings.hotkeys.hotkeyForward = e;
                        updatePlayerKey("hotkeys", { ...playerSettings.hotkeys, hotkeyForward: e });
                    }}
                />

                <HotkeyElement
                    title="Перемотка назад (-5 сек)"
                    value={playerSettings.hotkeys.hotkeyBackward}
                    onSetHotKey={(e) => {
                        playerSettings.hotkeys.hotkeyBackward = e;
                        updatePlayerKey("hotkeys", { ...playerSettings.hotkeys, hotkeyBackward: e });
                    }}
                />

                <HotkeyElement
                    title="Без звука (Mute)"
                    value={playerSettings.hotkeys.hotkeyMute}
                    onSetHotKey={(e) => {
                        playerSettings.hotkeys.hotkeyMute = e;
                        updatePlayerKey("hotkeys", { ...playerSettings.hotkeys, hotkeyMute: e });
                    }}
                />
            </div>
        </div>
    {/if}
</div>

<style>
    .player-settings-page {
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
        color: var(--accent-primary, #ff6b4a);
    }

    .card-tag {
        font-size: 11px;
        font-weight: 600;
        padding: 3px 9px;
        border-radius: 6px;
        background: rgba(255, 255, 255, 0.06);
        color: var(--secondary-text-color, #a8a29e);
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

    /* Range slider styling */
    .slider-param-wrapper {
        display: flex;
        align-items: center;
        gap: 14px;
        min-width: 220px;
    }

    .settings-range {
        flex: 1;
        accent-color: var(--accent-primary, #ff6b4a);
        height: 6px;
        border-radius: 3px;
        cursor: pointer;
        background: rgba(255, 255, 255, 0.1);
    }

    .range-value-badge {
        font-size: 12.5px;
        font-weight: 700;
        min-width: 44px;
        text-align: right;
        color: var(--accent-primary, #ff6b4a);
        font-variant-numeric: tabular-nums;
    }

    /* Dropdowns group */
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

    /* Hotkeys grid */
    .hotkeys-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
        gap: 14px;
    }

    :global(.hotkeys-grid .hotkey-element) {
        width: 100% !important;
        max-width: 100% !important;
        margin: 0 !important;
        background: rgba(0, 0, 0, 0.28);
        border: 1px solid rgba(255, 255, 255, 0.07);
        border-radius: 12px;
        padding: 12px 14px;
        box-sizing: border-box;
        transition: border-color 0.2s ease;
    }

    :global(.hotkeys-grid .hotkey-element:hover) {
        border-color: rgba(255, 255, 255, 0.15);
    }

    :global(.hotkeys-grid .hotkey-element .hotkey-title) {
        font-size: 13px !important;
        font-weight: 600 !important;
        color: rgba(255, 255, 255, 0.85) !important;
        margin-bottom: 8px !important;
    }

    :global(.hotkeys-grid .hotkey-element .hotkey-btn) {
        height: 36px !important;
        background: rgba(255, 255, 255, 0.05) !important;
        border: 1px solid rgba(255, 255, 255, 0.1) !important;
        border-radius: 8px !important;
        font-size: 12.5px !important;
        font-weight: 600 !important;
        color: var(--accent-primary, #ff6b4a) !important;
        justify-content: center !important;
        text-align: center !important;
        transition: all 0.2s ease;
    }

    :global(.hotkeys-grid .hotkey-element .hotkey-btn:focus) {
        border-color: var(--accent-primary, #ff6b4a) !important;
        box-shadow: 0 0 0 2px rgba(255, 107, 74, 0.25) !important;
        background: rgba(255, 107, 74, 0.1) !important;
    }
</style>
