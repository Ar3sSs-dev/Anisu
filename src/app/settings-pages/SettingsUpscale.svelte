<script>
    import DropdownElement from "../components/settings/DropdownElement.svelte";
    import SliderButton from "../components/buttons/SliderButton.svelte";
    import { localStorageWritable } from "@babichjacob/svelte-localstorage";
    import utils from "../utils";

    let upscaleSettings;
    let showPresetGuide = false;

    const upscaleSettingsRaw = localStorageWritable("upscaleSettings", utils.upscaleDefaultSettings);

    upscaleSettingsRaw.subscribe((value) => {
        upscaleSettings = value;
    });

    function updateKey(key, value) {
        upscaleSettings[key] = value;
        upscaleSettingsRaw.set(upscaleSettings);
    }
</script>

<div class="upscale-settings-page">
    {#if upscaleSettings}
        <!-- Карточка диагностики GPU -->
        <div class="gpu-status-card" class:gpu-disabled={!window.avaliableGPU}>
            <div class="gpu-icon-box" class:gpu-disabled={!window.avaliableGPU}>
                {#if window.avaliableGPU}
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <rect x="4" y="4" width="16" height="16" rx="2"></rect>
                        <rect x="9" y="9" width="6" height="6"></rect>
                        <path d="M15 2v2"></path>
                        <path d="M15 20v2"></path>
                        <path d="M2 15h2"></path>
                        <path d="M2 9h2"></path>
                        <path d="M20 15h2"></path>
                        <path d="M20 9h2"></path>
                        <path d="M9 2v2"></path>
                        <path d="M9 20v2"></path>
                    </svg>
                {:else}
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"></path>
                        <line x1="12" y1="9" x2="12" y2="13"></line>
                        <line x1="12" y1="17" x2="12.01" y2="17"></line>
                    </svg>
                {/if}
            </div>
            <div class="gpu-info-content">
                <div class="gpu-title-row">
                    <span class="gpu-title">Шейдерный движок WebGPU Anime4K</span>
                    <span class="gpu-status-badge" class:ready={window.avaliableGPU}>
                        {#if window.avaliableGPU}
                            <span class="status-dot"></span>
                            <span>WebGPU Поддерживается</span>
                        {:else}
                            <span>WebGPU Недоступен</span>
                        {/if}
                    </span>
                </div>
                <span class="gpu-desc">
                    {#if window.avaliableGPU}
                        Аппаратное ускорение доступно. Обработка видеопотока выполняется напрямую на вашей видеокарте в реальном времени.
                    {:else}
                        Ваша видеокарта или драйвер не поддерживают WebGPU. Проверьте актуальность драйверов графического адаптера.
                    {/if}
                </span>
            </div>
        </div>

        <!-- Карточка: Основные настройки Anime4K -->
        <div class="settings-card">
            <div class="settings-card-header">
                <span class="settings-card-title">
                    <span class="card-icon"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"></path></svg></span> Улучшение резкости и масштабирование
                </span>
                <span class="card-tag">Anime4K v4</span>
            </div>

            <!-- Тумблер активации -->
            <div class="settings-row">
                <div class="settings-row-info">
                    <span class="settings-label">Включить фильтрацию Anime4K</span>
                    <span class="settings-hint">Повышает четкость контуров, убирает артефакты компрессии и размытие 2D-анимации в плеере</span>
                </div>
                <SliderButton
                    disabled={!window.avaliableGPU}
                    value={upscaleSettings.enabled && window.avaliableGPU}
                    onClickCallback={(v) => updateKey("enabled", v)}
                />
            </div>

            <div class="settings-divider"></div>

            <!-- Режим улучшения -->
            <div class="settings-row-stacked">
                <DropdownElement
                    title="Алгоритм и профиль нагрузки"
                    description="Выберите оптимальный пресет в зависимости от мощности вашей видеокарты"
                    values={utils.upscaleValues}
                    value={upscaleSettings.mode}
                    placeholder="Выберите режим"
                    disabled={!window.avaliableGPU || !upscaleSettings.enabled}
                    onChangeCallback={(e, v) => updateKey("mode", v)}
                />
            </div>

            <!-- Спойлер: Шпаргалка по выбору пресета -->
            <div class="faq-accordion">
                <button
                    type="button"
                    class="faq-toggle-btn"
                    class:is-active={showPresetGuide}
                    onclick={() => (showPresetGuide = !showPresetGuide)}
                    title="Нажмите, чтобы открыть или свернуть памятку по режимам"
                >
                    <div class="faq-toggle-left">
                        <span class="faq-icon">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <circle cx="12" cy="12" r="10"></circle>
                                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path>
                                <line x1="12" y1="17" x2="12.01" y2="17"></line>
                            </svg>
                        </span>
                        <span class="faq-title">ЧаВо: как выбрать подходящий пресет?</span>
                    </div>
                    <span class="faq-chevron" class:rotated={showPresetGuide}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="6 9 12 15 18 9"></polyline>
                        </svg>
                    </span>
                </button>

                <div class="faq-collapsible" class:open={showPresetGuide}>
                    <div class="faq-content-inner">
                        <div class="preset-guide-grid">
                            <!-- Mode A -->
                            <button
                                type="button"
                                class="preset-card"
                                class:is-selected={upscaleSettings.mode === 14}
                                disabled={!window.avaliableGPU || !upscaleSettings.enabled}
                                onclick={() => {
                                    if (window.avaliableGPU && upscaleSettings.enabled) updateKey("mode", 14);
                                }}
                            >
                                <div class="preset-card-header">
                                    <div class="preset-name-group">
                                        <span class="preset-name">Mode A</span>
                                        {#if upscaleSettings.mode === 14}
                                            <span class="preset-active-badge">✓ Активен</span>
                                        {/if}
                                    </div>
                                    <span class="preset-badge universal">Универсальный</span>
                                </div>
                                <span class="preset-desc">Восстанавливает тонкие контуры без артефактов. Идеален для качественных 1080p онгоингов и BD-релизов.</span>
                                <div class="preset-footer">
                                    <span class="preset-tag">GPU: Минимальная</span>
                                    <span class="preset-tag">Для: 1080p / 720p HQ</span>
                                </div>
                            </button>

                            <!-- Mode B -->
                            <button
                                type="button"
                                class="preset-card"
                                class:is-selected={upscaleSettings.mode === 15}
                                disabled={!window.avaliableGPU || !upscaleSettings.enabled}
                                onclick={() => {
                                    if (window.avaliableGPU && upscaleSettings.enabled) updateKey("mode", 15);
                                }}
                            >
                                <div class="preset-card-header">
                                    <div class="preset-name-group">
                                        <span class="preset-name">Mode B</span>
                                        {#if upscaleSettings.mode === 15}
                                            <span class="preset-active-badge">✓ Активен</span>
                                        {/if}
                                    </div>
                                    <span class="preset-badge denoise">Очистка от шумов</span>
                                </div>
                                <span class="preset-desc">Сбалансированный режим. Убирает артефакты сжатия и бандинг, сохраняя детализацию текстур.</span>
                                <div class="preset-footer">
                                    <span class="preset-tag">GPU: Средняя (дефолт)</span>
                                    <span class="preset-tag">Для: 720p пережатое</span>
                                </div>
                            </button>

                            <!-- Mode C -->
                            <button
                                type="button"
                                class="preset-card"
                                class:is-selected={upscaleSettings.mode === 16}
                                disabled={!window.avaliableGPU || !upscaleSettings.enabled}
                                onclick={() => {
                                    if (window.avaliableGPU && upscaleSettings.enabled) updateKey("mode", 16);
                                }}
                            >
                                <div class="preset-card-header">
                                    <div class="preset-name-group">
                                        <span class="preset-name">Mode C</span>
                                        {#if upscaleSettings.mode === 16}
                                            <span class="preset-active-badge">✓ Активен</span>
                                        {/if}
                                    </div>
                                    <span class="preset-badge sharp">Макс. резкость</span>
                                </div>
                                <span class="preset-desc">Агрессивная реконструкция контуров. Отлично подходит для старых или мыльных релизов с размытыми линиями.</span>
                                <div class="preset-footer">
                                    <span class="preset-tag">GPU: Выше среднего</span>
                                    <span class="preset-tag">Для: 480p / 720p мыло</span>
                                </div>
                            </button>

                            <!-- Mode + -->
                            <button
                                type="button"
                                class="preset-card"
                                class:is-selected={[17, 18, 19].includes(upscaleSettings.mode)}
                                disabled={!window.avaliableGPU || !upscaleSettings.enabled}
                                onclick={() => {
                                    if (window.avaliableGPU && upscaleSettings.enabled) updateKey("mode", 18);
                                }}
                            >
                                <div class="preset-card-header">
                                    <div class="preset-name-group">
                                        <span class="preset-name">Mode + (A+A, B+B, C+A)</span>
                                        {#if [17, 18, 19].includes(upscaleSettings.mode)}
                                            <span class="preset-active-badge">✓ Активен</span>
                                        {/if}
                                    </div>
                                    <span class="preset-badge heavy">Двойной проход</span>
                                </div>
                                <span class="preset-desc">Двухэтапная обработка (реконструкция + глубокий апскейл). Кинематографичная чёткость на 2K/4K экранах.</span>
                                <div class="preset-footer">
                                    <span class="preset-tag hot">GPU: Высокая (дискретная)</span>
                                    <span class="preset-tag">Для: 2K / 4K дисплеев</span>
                                </div>
                            </button>
                        </div>

                        <div class="preset-tip-box">
                            <span class="tip-icon">💡</span>
                            <span class="tip-text"><strong>Быстрый выбор:</strong> можно нажать на любую карточку выше, чтобы сразу применить пресет. Если сомневаетесь — оставляйте <strong>Mode B</strong> (стоит по умолчанию).</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    {/if}
</div>

<style>
    .upscale-settings-page {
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

    /* GPU Status Banner */
    .gpu-status-card {
        background: #181818;
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 14px;
        padding: 16px 20px;
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: 16px;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
        position: relative;
        overflow: hidden;
    }

    .gpu-status-card.gpu-disabled {
        border-color: rgba(239, 68, 68, 0.35);
        background: rgba(239, 68, 68, 0.03);
    }

    .gpu-icon-box {
        width: 44px;
        height: 44px;
        border-radius: 12px;
        background: rgba(255, 107, 74, 0.08);
        border: 1px solid rgba(255, 107, 74, 0.2);
        color: var(--accent-primary, #ff6b4a);
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
    }

    .gpu-icon-box.gpu-disabled {
        background: rgba(239, 68, 68, 0.1);
        border-color: rgba(239, 68, 68, 0.3);
        color: #f87171;
    }

    .gpu-info-content {
        display: flex;
        flex-direction: column;
        gap: 4px;
        flex: 1;
    }

    .gpu-title-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
    }

    .gpu-title {
        font-size: 15px;
        font-weight: 700;
        color: #ffffff;
    }

    .gpu-status-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 11px;
        font-weight: 600;
        padding: 3px 10px;
        border-radius: 20px;
        background: rgba(239, 68, 68, 0.12);
        color: #f87171;
        border: 1px solid rgba(239, 68, 68, 0.3);
        letter-spacing: 0.01em;
    }

    .gpu-status-badge.ready {
        background: rgba(255, 107, 74, 0.12);
        color: #ff9d85;
        border: 1px solid rgba(255, 107, 74, 0.3);
    }

    .status-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--accent-primary, #ff6b4a);
        box-shadow: 0 0 6px rgba(255, 107, 74, 0.6);
    }

    .gpu-desc {
        font-size: 12.5px;
        color: var(--secondary-text-color, #a8a29e);
        line-height: 1.4;
    }

    /* Card */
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
        font-size: 15px;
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

    .settings-row-stacked {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 4px 0;
        position: relative;
        z-index: 50;
    }

    .settings-row-info {
        display: flex;
        flex-direction: column;
        gap: 3px;
        flex: 1;
    }

    .settings-label {
        font-size: 14px;
        font-weight: 600;
        color: #ffffff;
    }

    .settings-hint {
        font-size: 12.5px;
        color: var(--secondary-text-color, #a8a29e);
        line-height: 1.4;
    }

    /* FAQ Accordion & Preset Guide */
    .faq-accordion {
        display: flex;
        flex-direction: column;
        margin-top: 4px;
    }

    .faq-toggle-btn {
        display: flex;
        align-items: center;
        justify-content: space-between;
        width: 100%;
        padding: 9px 14px;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid rgba(255, 255, 255, 0.07);
        border-radius: 10px;
        color: var(--secondary-text-color, #a8a29e);
        font-size: 13px;
        font-weight: 500;
        cursor: pointer;
        outline: none;
        transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        user-select: none;
    }

    .faq-toggle-btn:hover {
        background: rgba(255, 255, 255, 0.07);
        color: #ffffff;
        border-color: rgba(255, 255, 255, 0.12);
    }

    .faq-toggle-btn.is-active {
        background: rgba(255, 107, 74, 0.08);
        border-color: rgba(255, 107, 74, 0.28);
        color: #ffffff;
    }

    .faq-toggle-left {
        display: flex;
        align-items: center;
        gap: 9px;
    }

    .faq-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        color: var(--accent-primary, #ff6b4a);
    }

    .faq-title {
        font-size: 13px;
        font-weight: 600;
        letter-spacing: -0.01em;
    }

    .faq-chevron {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        opacity: 0.6;
    }

    .faq-chevron.rotated {
        transform: rotate(180deg);
        opacity: 1;
        color: var(--accent-primary, #ff6b4a);
    }

    .faq-collapsible {
        display: grid;
        grid-template-rows: 0fr;
        transition: grid-template-rows 0.3s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.25s ease;
        opacity: 0;
        visibility: hidden;
    }

    .faq-collapsible.open {
        grid-template-rows: 1fr;
        opacity: 1;
        visibility: visible;
        margin-top: 10px;
    }

    .faq-content-inner {
        overflow: hidden;
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    .preset-guide-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 10px;
    }

    .preset-card {
        background: #141414;
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 10px;
        padding: 12px 14px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        cursor: pointer;
        text-align: left;
        outline: none;
        transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        position: relative;
    }

    .preset-card:hover:not(:disabled) {
        background: #1a1a1a;
        border-color: rgba(255, 255, 255, 0.16);
        transform: translateY(-1px);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
    }

    .preset-card.is-selected {
        border-color: rgba(255, 107, 74, 0.55);
        background: rgba(255, 107, 74, 0.06);
        box-shadow: 0 2px 10px rgba(255, 107, 74, 0.15);
    }

    .preset-card:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    .preset-card-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
    }

    .preset-name-group {
        display: flex;
        align-items: center;
        gap: 6px;
    }

    .preset-name {
        font-size: 13.5px;
        font-weight: 700;
        color: #ffffff;
    }

    .preset-active-badge {
        font-size: 11px;
        font-weight: 700;
        color: var(--accent-primary, #ff6b4a);
    }

    .preset-badge {
        font-size: 10.5px;
        font-weight: 600;
        padding: 2px 8px;
        border-radius: 12px;
    }

    .preset-badge.universal {
        background: rgba(56, 189, 248, 0.12);
        color: #7dd3fc;
        border: 1px solid rgba(56, 189, 248, 0.25);
    }

    .preset-badge.denoise {
        background: rgba(255, 107, 74, 0.12);
        color: #ff9d85;
        border: 1px solid rgba(255, 107, 74, 0.28);
    }

    .preset-badge.sharp {
        background: rgba(251, 146, 60, 0.12);
        color: #fdba74;
        border: 1px solid rgba(251, 146, 60, 0.25);
    }

    .preset-badge.heavy {
        background: rgba(168, 85, 247, 0.12);
        color: #d8b4fe;
        border: 1px solid rgba(168, 85, 247, 0.25);
    }

    .preset-desc {
        font-size: 12px;
        color: var(--secondary-text-color, #a8a29e);
        line-height: 1.4;
        flex: 1;
    }

    .preset-footer {
        display: flex;
        align-items: center;
        gap: 6px;
        margin-top: 2px;
        flex-wrap: wrap;
    }

    .preset-tag {
        font-size: 10.5px;
        font-weight: 500;
        padding: 2px 7px;
        border-radius: 4px;
        background: rgba(255, 255, 255, 0.05);
        color: rgba(255, 255, 255, 0.65);
        border: 1px solid rgba(255, 255, 255, 0.07);
    }

    .preset-tag.hot {
        background: rgba(244, 63, 94, 0.1);
        color: #fb7185;
        border-color: rgba(244, 63, 94, 0.25);
    }

    .preset-tip-box {
        display: flex;
        align-items: flex-start;
        gap: 9px;
        padding: 10px 14px;
        background: rgba(255, 255, 255, 0.03);
        border: 1px dashed rgba(255, 255, 255, 0.09);
        border-radius: 9px;
    }

    .tip-icon {
        font-size: 14px;
        line-height: 1.3;
        flex-shrink: 0;
    }

    .tip-text {
        font-size: 12px;
        color: var(--secondary-text-color, #a8a29e);
        line-height: 1.45;
    }

    .tip-text strong {
        color: #ffffff;
    }

    @media (max-width: 680px) {
        .preset-guide-grid {
            grid-template-columns: 1fr;
        }
    }
</style>
