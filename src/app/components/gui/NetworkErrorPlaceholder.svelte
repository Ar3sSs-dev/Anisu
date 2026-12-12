<script>
    import BaseMainButton from "../buttons/BaseMainButton.svelte";

    export let title = "Нет подключения к сети";
    export let message = "Проверьте интернет-соединение или статус серверов и попробуйте снова";
    export let onRetry = null;
    export let retryText = "Повторить попытку";
    export let isLoading = false;
</script>

<div class="network-error-placeholder flex-column">
    <div class="error-icon-wrapper">
        <svg class="error-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <!-- Cloud with disconnect slash -->
            <path d="M22.61 16.95A5 5 0 0 0 18 10h-1.26a8 8 0 0 0-7.05-6M5 5a8 8 0 0 0-4 7h1a5 5 0 0 0 9 3" />
            <line x1="2" y1="2" x2="22" y2="22" />
        </svg>
    </div>

    <div class="error-text-group flex-column">
        <h3 class="error-title">{title}</h3>
        {#if message}
            <p class="error-message">{message}</p>
        {/if}
    </div>

    {#if onRetry}
        <div class="error-action">
            <BaseMainButton
                style="primary"
                height={36}
                borderRadius={18}
                width="auto"
                customClasses="retry-btn"
                disabled={isLoading}
                {isLoading}
                onClickCallback={onRetry}
            >
                <div class="btn-inner flex-row">
                    <svg class="reload-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2"/>
                    </svg>
                    <span>{retryText}</span>
                </div>
            </BaseMainButton>
        </div>
    {/if}
</div>

<style>
    .network-error-placeholder {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        width: 100%;
        min-height: 280px;
        padding: 40px 20px;
        box-sizing: border-box;
        text-align: center;
        animation: fadeIn 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    @keyframes fadeIn {
        from {
            opacity: 0;
            transform: translateY(6px);
        }
        to {
            opacity: 1;
            transform: translateY(0);
        }
    }

    .error-icon-wrapper {
        width: 68px;
        height: 68px;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid rgba(255, 255, 255, 0.08);
        display: flex;
        align-items: center;
        justify-content: center;
        margin-bottom: 20px;
        color: var(--secondary-text-color, #999);
    }

    .error-icon {
        width: 32px;
        height: 32px;
    }

    .error-text-group {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        max-width: 440px;
        margin-bottom: 24px;
    }

    .error-title {
        font-size: 20px;
        font-weight: 600;
        color: var(--main-text-color, #fff);
        margin: 0;
    }

    .error-message {
        font-size: 14px;
        line-height: 1.5;
        color: var(--secondary-text-color, #aaa);
        margin: 0;
        word-break: break-word;
    }

    .error-action {
        display: flex;
        justify-content: center;
    }

    :global(.retry-btn) {
        padding: 0 24px !important;
        font-size: 14px !important;
        font-weight: 500 !important;
    }

    .btn-inner {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .reload-icon {
        width: 14px;
        height: 14px;
    }
</style>
