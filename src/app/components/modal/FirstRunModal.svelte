<script>
    import { createEventDispatcher } from "svelte";
    import BaseMainButton from "../buttons/BaseMainButton.svelte";
    import { localStorageWritable } from "@babichjacob/svelte-localstorage";

    const dispatch = createEventDispatcher();

    let firstRun;
    const firstRunRaw = localStorageWritable("first_run", true);
    firstRunRaw.subscribe((value) => (firstRun = value));

    export let showed;
</script>

{#if showed}
    <div class="welcome-modal flex-column">
        <div class="welcome-header flex-row align-center">
            <div class="welcome-icon flex-row justify-center align-center">✨</div>
            <div class="welcome-titles flex-column">
                <span class="welcome-title">Добро пожаловать в Anisu</span>
                <span class="welcome-subtitle">Быстрый, приватный и функциональный клиент для ПК</span>
            </div>
        </div>

        <div class="welcome-features flex-column">
            <div class="feature-item flex-row align-center">
                <span class="feature-bullet">🛡️</span>
                <div class="feature-text flex-column">
                    <strong>Zero-Telemetry (100% Приватность)</strong>
                    <span>Вся телеметрия и сторонние трекеры полностью вырезаны.</span>
                </div>
            </div>
            <div class="feature-item flex-row align-center">
                <span class="feature-bullet">⚡</span>
                <div class="feature-text flex-column">
                    <strong>64-битная архитектура & WebGPU</strong>
                    <span>Максимальная плавность интерфейса и аппаратное ускорение видео.</span>
                </div>
            </div>
            <div class="feature-item flex-row align-center">
                <span class="feature-bullet">📥</span>
                <div class="feature-text flex-column">
                    <strong>Оффлайн-библиотека & Пакетная загрузка</strong>
                    <span>Скачивание целых сезонов в 1 клик с плавной перемоткой без интернета.</span>
                </div>
            </div>
            <div class="feature-item flex-row align-center">
                <span class="feature-bullet">🎨</span>
                <div class="feature-text flex-column">
                    <strong>HQ Covers & Design Tokens</strong>
                    <span>Кристально чёткие постеры в 4K и адаптивная палитра интерфейса.</span>
                </div>
            </div>
        </div>

        <div class="welcome-footer flex-row justify-end">
            <BaseMainButton 
                style="primary" 
                onClickCallback={() => {
                    firstRunRaw.set(false); 
                    dispatch("closeModal");
                }}
            >
                Начать просмотр 🚀
            </BaseMainButton>
        </div>
    </div>
{/if}

<style>
    .welcome-modal {
        padding: 24px;
        background: var(--bg-secondary, #23201d);
        border-radius: var(--radius-lg, 20px);
        color: var(--text-primary, #f5f5f5);
        gap: 20px;
        max-width: 520px;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
    }

    .welcome-header {
        gap: 16px;
        border-bottom: 1px solid var(--border-subtle, rgba(255, 255, 255, 0.08));
        padding-bottom: 16px;
    }

    .welcome-icon {
        width: 48px;
        height: 48px;
        background: var(--bg-tertiary, #2e2a26);
        border-radius: var(--radius-md, 14px);
        font-size: 24px;
        border: 1px solid var(--border-subtle, rgba(255, 255, 255, 0.1));
    }

    .welcome-titles {
        gap: 4px;
    }

    .welcome-title {
        font-size: 18px;
        font-weight: 700;
        color: var(--text-primary, #ffffff);
    }

    .welcome-subtitle {
        font-size: 13px;
        color: var(--text-secondary, #a8a29e);
    }

    .welcome-features {
        gap: 14px;
        background: var(--bg-primary, #181615);
        padding: 16px;
        border-radius: var(--radius-md, 14px);
        border: 1px solid var(--border-subtle, rgba(255, 255, 255, 0.05));
    }

    .feature-item {
        gap: 12px;
    }

    .feature-bullet {
        font-size: 18px;
    }

    .feature-text strong {
        font-size: 14px;
        color: var(--text-primary, #f5f5f5);
    }

    .feature-text span {
        font-size: 12px;
        color: var(--text-muted, #78716c);
    }

    .welcome-footer {
        padding-top: 4px;
    }
</style>