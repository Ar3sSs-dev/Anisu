<script>
    import utils from "../../utils";
    import SliderButton from "../buttons/SliderButton.svelte";
    import { fly } from "svelte/transition";
    import { cubicOut } from "svelte/easing";
    import { localStorageWritable } from "@babichjacob/svelte-localstorage";

    export let currentSettings;
    export let isShow;
    export let changeQuality;
    export let changeUpscale;
    export let changeAspectRatio;
    export let video;
    export let avaliableGPU = false;

    let page = 0;
    let transitionDirection = 1;

    $: if (isShow) {
        page = 0;
        transitionDirection = 1;
    }

    let upscaleSettings = utils.upscaleDefaultSettings;
    const upscaleSettingsRaw = localStorageWritable(
        "upscaleSettings",
        utils.upscaleDefaultSettings,
    );

    upscaleSettingsRaw.subscribe((value) => {
        if (value) upscaleSettings = value;
    });

    let playerSettings = utils.playerDefaultSettings;
    const playerSettingsRaw = localStorageWritable(
        "playerSettings",
        utils.playerDefaultSettings,
    );

    playerSettingsRaw.subscribe((value) => {
        if (value) playerSettings = value;
    });

    function changeSetting(key, value) {
        playerSettings[key] = value;
        playerSettingsRaw.set({ ...playerSettings });
    }

    $: qualityList = currentSettings?.avaliableQuality ? Object.keys(currentSettings.avaliableQuality).reverse() : ["1080", "720", "480"];
</script>

{#if isShow}
    <div
        class="player-settings"
        transition:fly={{ y: 14, duration: 200, easing: cubicOut }}
        onclick={(e) => e.stopPropagation()}
        onwheel={(e) => e.stopPropagation()}
    >
        <div class="pages-viewport">
            {#if page === 0}
            <div
                class="page"
                in:fly={{ x: 300 * transitionDirection, duration: 180, easing: cubicOut }}
                out:fly={{ x: -300 * transitionDirection, duration: 180, easing: cubicOut }}
            >
                <!-- Секция 1: Изображение и качество -->
                <div class="settings-group">
                    <div class="settings-group-header">Изображение</div>

                    <button
                        class="player-settings-element"
                        onclick={() => {
                            transitionDirection = 1;
                            page = 1;
                        }}
                    >
                        <div class="element-left flex-row align-center">
                            <svg class="element-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <rect width="20" height="14" x="2" y="3" rx="2"/>
                                <line x1="8" x2="16" y1="21" y2="21"/>
                                <line x1="12" x2="12" y1="17" y2="21"/>
                            </svg>
                            <span class="btn-title">Качество</span>
                        </div>
                        <div class="element-right flex-row align-center">
                            <span class="element-value">{currentSettings?.currentQuality || "1080"}p</span>
                            <svg class="chevron-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <polyline points="9 18 15 12 9 6"/>
                            </svg>
                        </div>
                    </button>

                    <button
                        class="player-settings-element"
                        onclick={() => {
                            transitionDirection = 1;
                            page = 2;
                        }}
                    >
                        <div class="element-left flex-row align-center">
                            <svg class="element-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M3 7V5a2 2 0 0 1 2-2h2"/>
                                <path d="M17 3h2a2 2 0 0 1 2 2v2"/>
                                <path d="M21 17v2a2 2 0 0 1-2 2h-2"/>
                                <path d="M7 21H5a2 2 0 0 1-2-2v-2"/>
                            </svg>
                            <span class="btn-title">Соотношение</span>
                        </div>
                        <div class="element-right flex-row align-center">
                            <span class="element-value">{currentSettings?.aspectRatio || "16:9"}</span>
                            <svg class="chevron-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <polyline points="9 18 15 12 9 6"/>
                            </svg>
                        </div>
                    </button>

                    <div class="player-settings-element" class:disabled={!avaliableGPU}>
                        <div class="element-left flex-row align-center">
                            <svg class="element-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>
                            </svg>
                            <span class="btn-title">Улучшение Anime4K</span>
                        </div>
                        <SliderButton
                            disabled={!avaliableGPU}
                            value={!avaliableGPU ? false : currentSettings.upscaleEnabled}
                            onClickCallback={(value) => {
                                changeUpscale(value);
                            }}
                        />
                    </div>
                </div>

                <!-- Секция 2: Автоматизация (AniSkip) -->
                <div class="settings-group">
                    <div class="settings-group-header">Автоматизация AniSkip</div>

                    <div class="player-settings-element">
                        <div class="element-left flex-row align-center">
                            <svg class="element-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
                            </svg>
                            <span class="btn-title">Автопропуск опенингов</span>
                        </div>
                        <SliderButton
                            value={playerSettings?.autoSkipOpening ?? true}
                            onClickCallback={(value) => changeSetting("autoSkipOpening", value)}
                        />
                    </div>

                    <div class="player-settings-element">
                        <div class="element-left flex-row align-center">
                            <svg class="element-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <polygon points="5 4 15 12 5 20 5 4"/>
                                <line x1="19" x2="19" y1="5" y2="19"/>
                            </svg>
                            <span class="btn-title">Автопропуск эндингов</span>
                        </div>
                        <SliderButton
                            value={playerSettings?.autoSkipEnding ?? true}
                            onClickCallback={(value) => changeSetting("autoSkipEnding", value)}
                        />
                    </div>

                    <div class="player-settings-element">
                        <div class="element-left flex-row align-center">
                            <svg class="element-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>
                            </svg>
                            <span class="btn-title">Запоминать позицию</span>
                        </div>
                        <SliderButton
                            value={playerSettings?.rememberTime ?? false}
                            onClickCallback={(value) => changeSetting("rememberTime", value)}
                        />
                    </div>
                </div>

                <!-- Секция 3: Воспроизведение -->
                <div class="settings-group">
                    <div class="settings-group-header">Воспроизведение</div>

                    <button
                        class="player-settings-element"
                        onclick={() => {
                            transitionDirection = 1;
                            page = 3;
                        }}
                    >
                        <div class="element-left flex-row align-center">
                            <svg class="element-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <circle cx="12" cy="12" r="10"/>
                                <polyline points="12 6 12 12 14 14"/>
                            </svg>
                            <span class="btn-title">Скорость</span>
                        </div>
                        <div class="element-right flex-row align-center">
                            <span class="element-value">
                                {utils.playerSpeedValues.find(
                                    (x) => x.value == (video?.playbackRate ?? 1),
                                )?.label ?? ((video?.playbackRate ?? 1) + 'x')}
                            </span>
                            <svg class="chevron-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <polyline points="9 18 15 12 9 6"/>
                            </svg>
                        </div>
                    </button>

                    <button
                        class="player-settings-element"
                        onclick={() => {
                            transitionDirection = 1;
                            page = 4;
                        }}
                    >
                        <div class="element-left flex-row align-center">
                            <svg class="element-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>
                            </svg>
                            <span class="btn-title">Таймер сна</span>
                        </div>
                        <div class="element-right flex-row align-center">
                            <span class="element-value">
                                {utils.sleepTimerValues.find(
                                    (x) => x.value == (playerSettings?.sleepTimer ?? 0),
                                )?.label ?? "Выкл."}
                            </span>
                            <svg class="chevron-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <polyline points="9 18 15 12 9 6"/>
                            </svg>
                        </div>
                    </button>
                </div>
            </div>
        {:else if page === 1}
            <div
                class="page"
                in:fly={{ x: 300 * transitionDirection, duration: 180, easing: cubicOut }}
                out:fly={{ x: -300 * transitionDirection, duration: 180, easing: cubicOut }}
            >
                <button
                    class="player-settings-element back"
                    onclick={() => {
                        transitionDirection = -1;
                        page = 0;
                    }}
                >
                    <div class="element-left flex-row align-center">
                        <svg class="back-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="15 18 9 12 15 6"/>
                        </svg>
                        <span>Качество видео</span>
                    </div>
                </button>
                <div class="subpage-list">
                    {#each qualityList as option}
                        <button
                            class="player-settings-element"
                            class:selected={String(currentSettings?.currentQuality) === String(option)}
                            onclick={() => {
                                transitionDirection = -1;
                                changeQuality(option);
                                page = 0;
                            }}
                        >
                            <span>{option}p</span>
                            {#if String(currentSettings?.currentQuality) === String(option)}
                                <span class="check-mark">✓</span>
                            {/if}
                        </button>
                    {/each}
                </div>
            </div>
        {:else if page === 2}
            <div
                class="page"
                in:fly={{ x: 300 * transitionDirection, duration: 180, easing: cubicOut }}
                out:fly={{ x: -300 * transitionDirection, duration: 180, easing: cubicOut }}
            >
                <button
                    class="player-settings-element back"
                    onclick={() => {
                        transitionDirection = -1;
                        page = 0;
                    }}
                >
                    <div class="element-left flex-row align-center">
                        <svg class="back-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="15 18 9 12 15 6"/>
                        </svg>
                        <span>Соотношение сторон</span>
                    </div>
                </button>
                <div class="subpage-list">
                    {#each utils.aspectRatioValues as option}
                        <button
                            class="player-settings-element"
                            class:selected={currentSettings?.aspectRatio === option.label || currentSettings?.aspectRatio === option.value || (option.value === 'stretch' && currentSettings?.aspectRatio === 'Fit')}
                            onclick={() => {
                                transitionDirection = -1;
                                if (currentSettings) currentSettings.aspectRatio = option.label;
                                changeAspectRatio(option.value);
                                page = 0;
                            }}
                        >
                            <span>{option.label}</span>
                            {#if currentSettings?.aspectRatio === option.label || currentSettings?.aspectRatio === option.value || (option.value === 'stretch' && currentSettings?.aspectRatio === 'Fit')}
                                <span class="check-mark">✓</span>
                            {/if}
                        </button>
                    {/each}
                </div>
            </div>
        {:else if page === 3}
            <div
                class="page"
                in:fly={{ x: 300 * transitionDirection, duration: 180, easing: cubicOut }}
                out:fly={{ x: -300 * transitionDirection, duration: 180, easing: cubicOut }}
            >
                <button
                    class="player-settings-element back"
                    onclick={() => {
                        transitionDirection = -1;
                        page = 0;
                    }}
                >
                    <div class="element-left flex-row align-center">
                        <svg class="back-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="15 18 9 12 15 6"/>
                        </svg>
                        <span>Скорость воспроизведения</span>
                    </div>
                </button>
                <div class="subpage-list">
                    {#each utils.playerSpeedValues as option}
                        <button
                            class="player-settings-element"
                            class:selected={video?.playbackRate == option.value}
                            onclick={() => {
                                transitionDirection = -1;
                                if (video) video.playbackRate = option.value;
                                page = 0;
                            }}
                        >
                            <span>{option.label}</span>
                            {#if video?.playbackRate == option.value}
                                <span class="check-mark">✓</span>
                            {/if}
                        </button>
                    {/each}
                </div>
            </div>
        {:else if page === 4}
            <div
                class="page"
                in:fly={{ x: 300 * transitionDirection, duration: 180, easing: cubicOut }}
                out:fly={{ x: -300 * transitionDirection, duration: 180, easing: cubicOut }}
            >
                <button
                    class="player-settings-element back"
                    onclick={() => {
                        transitionDirection = -1;
                        page = 0;
                    }}
                >
                    <div class="element-left flex-row align-center">
                        <svg class="back-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="15 18 9 12 15 6"/>
                        </svg>
                        <span>Таймер сна</span>
                    </div>
                </button>
                <div class="subpage-list">
                    {#each utils.sleepTimerValues as option}
                        <button
                            class="player-settings-element"
                            class:selected={(playerSettings?.sleepTimer ?? 0) == option.value}
                            onclick={() => {
                                transitionDirection = -1;
                                changeSetting("sleepTimer", option.value);
                                page = 0;
                            }}
                        >
                            <span>{option.label}</span>
                            {#if (playerSettings?.sleepTimer ?? 0) == option.value}
                                <span class="check-mark">✓</span>
                            {/if}
                        </button>
                    {/each}
                </div>
            </div>
        {/if}
        </div>
    </div>
{/if}

<style>
    .player-settings {
        background: rgba(22, 22, 24, 0.94);
        backdrop-filter: blur(24px);
        -webkit-backdrop-filter: blur(24px);
        width: 304px;
        min-height: 280px;
        border-radius: 16px;
        position: relative;
        overflow: hidden;
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.09);
        box-sizing: border-box;
        padding: 4px;
        transform-origin: bottom right;
    }

    .pages-viewport {
        display: grid;
        grid-template-columns: 1fr;
        grid-template-rows: 1fr;
        position: relative;
        width: 100%;
        overflow: hidden;
    }

    .page {
        grid-area: 1 / 1;
        width: 100%;
        display: flex;
        flex-direction: column;
        box-sizing: border-box;
    }

    .settings-group {
        display: flex;
        flex-direction: column;
        padding: 4px 0;
    }

    .settings-group:not(:first-child) {
        border-top: 1px solid rgba(255, 255, 255, 0.06);
        margin-top: 2px;
        padding-top: 6px;
    }

    .settings-group-header {
        font-size: 10.5px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.7px;
        color: rgba(255, 255, 255, 0.42);
        padding: 4px 12px 2px 12px;
        user-select: none;
    }

    .player-settings-element {
        height: 38px;
        font-size: 13.5px;
        color: var(--main-text-color, #ffffff);
        text-align: left;
        display: flex;
        align-items: center;
        justify-content: space-between;
        width: 100%;
        padding: 0 12px;
        box-sizing: border-box;
        background: transparent;
        border: none;
        border-radius: 8px;
        cursor: pointer;
        transition: background 0.15s ease, color 0.15s ease;
    }

    .player-settings-element:hover {
        background: rgba(255, 255, 255, 0.08);
    }

    .player-settings-element:active {
        background: rgba(255, 255, 255, 0.12);
    }

    .element-left {
        gap: 10px;
        flex-shrink: 0;
    }

    .element-icon {
        width: 16px;
        height: 16px;
        opacity: 0.75;
        flex-shrink: 0;
    }

    .player-settings-element:hover .element-icon {
        opacity: 1;
    }

    .btn-title {
        font-weight: 500;
    }

    .element-right {
        gap: 6px;
    }

    .element-value {
        font-size: 12.5px;
        color: rgba(255, 255, 255, 0.6);
        font-weight: 500;
    }

    .chevron-icon {
        width: 14px;
        height: 14px;
        opacity: 0.4;
        transition: transform 0.15s ease, opacity 0.15s ease;
    }

    .player-settings-element:hover .chevron-icon {
        opacity: 0.85;
        transform: translateX(2px);
    }

    .player-settings-element.back {
        font-weight: 600;
        color: var(--accent-primary, #ff6b4a);
        height: 40px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 12px 12px 0 0;
        margin-bottom: 4px;
    }

    .player-settings-element.back:hover {
        background: rgba(255, 107, 74, 0.12);
    }

    .back-icon {
        width: 16px;
        height: 16px;
        margin-right: 2px;
    }

    .subpage-list {
        display: flex;
        flex-direction: column;
        gap: 2px;
        max-height: 280px;
        overflow-y: auto;
    }

    .player-settings-element.selected {
        background: rgba(255, 107, 74, 0.14);
        color: var(--accent-primary, #ff6b4a);
        font-weight: 600;
    }

    .player-settings-element.disabled {
        opacity: 0.4;
        pointer-events: none;
    }

    .check-mark {
        color: var(--accent-primary, #ff6b4a);
        font-weight: bold;
        font-size: 14px;
    }
</style>
