<script>
    import { createEventDispatcher } from "svelte";
    import { fly } from "svelte/transition";
    import { cubicOut } from "svelte/easing";
    import { watchParty } from "../../../lib/services/watchParty.service.js";

    export let isShow = false;
    export let wpStatus = "idle";
    export let wpStatusDetail = "";
    export let wpRoomId = null;
    export let wpIsHost = false;
    export let wpRttMs = 0;

    const dispatch = createEventDispatcher();

    let joinCode = "";
    let manualAnswerInput = "";
    let manualOfferInput = "";
    let generatedAnswerToken = "";
    let generatedOfferToken = "";
    let showManual = false;
    let wpError = "";
    let copiedFlag = false;
    let isBusy = false;

    async function handleCreateRoom() {
        wpError = "";
        isBusy = true;
        try {
            const res = await watchParty.hostRoom();
            generatedOfferToken = res.offerToken || "";
            dispatch("stateUpdate", { roomId: res.roomId, isHost: true });
        } catch (err) {
            wpError = err?.message || "Не удалось создать комнату";
        } finally {
            isBusy = false;
        }
    }

    async function handleJoinRoom() {
        if (!joinCode.trim()) return;
        wpError = "";
        isBusy = true;
        try {
            const res = await watchParty.joinRoom(joinCode);
            dispatch("stateUpdate", { roomId: res.roomId, isHost: false });
        } catch (err) {
            wpError = err?.message || "Не удалось подключиться к комнате";
        } finally {
            isBusy = false;
        }
    }

    async function handleManualJoinOffer() {
        if (!manualOfferInput.trim()) return;
        wpError = "";
        isBusy = true;
        try {
            generatedAnswerToken = await watchParty.joinWithManualOffer(manualOfferInput);
            dispatch("stateUpdate", { roomId: "MANUAL", isHost: false });
        } catch (err) {
            wpError = err?.message || "Некорректный Offer-код";
        } finally {
            isBusy = false;
        }
    }

    async function handleManualApplyAnswer() {
        if (!manualAnswerInput.trim()) return;
        wpError = "";
        isBusy = true;
        try {
            await watchParty.acceptManualAnswer(manualAnswerInput);
            manualAnswerInput = "";
        } catch (err) {
            wpError = err?.message || "Некорректный Answer-код";
        } finally {
            isBusy = false;
        }
    }

    function copyText(text) {
        if (!text) return;
        navigator.clipboard?.writeText(text).then(() => {
            copiedFlag = true;
            setTimeout(() => (copiedFlag = false), 1800);
        }).catch((err) => console.warn("[WatchParty] Copy failed:", err));
    }

    function handleLeave() {
        watchParty.leaveRoom();
        generatedOfferToken = "";
        generatedAnswerToken = "";
        manualAnswerInput = "";
        manualOfferInput = "";
        wpError = "";
        dispatch("stateUpdate", { roomId: null, isHost: false });
    }
</script>

{#if isShow}
    <div
        class="wp-panel flex-column"
        transition:fly={{ y: -10, duration: 180, easing: cubicOut }}
        onclick={(e) => e.stopPropagation()}
        onkeydown={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Watch Party"
        tabindex="-1"
    >
        <div class="wp-header flex-row align-center justify-between">
            <div class="wp-title-row flex-row align-center">
                <span class="wp-dot" class:live={wpStatus === "connected"} class:waiting={wpStatus === "waiting" || wpStatus === "connecting"}></span>
                <span class="wp-title">P2P Watch Party</span>
            </div>
            <button type="button" class="wp-close-btn" onclick={() => (isShow = false)} aria-label="Закрыть">✕</button>
        </div>

        {#if wpError}
            <div class="wp-alert error">{wpError}</div>
        {/if}

        {#if wpStatus === "connected"}
            <div class="wp-connected-card flex-column">
                <div class="wp-stat-row flex-row align-center justify-between">
                    <span class="wp-label">Комната</span>
                    <span class="wp-code-pill">{wpRoomId || "P2P"}</span>
                </div>
                <div class="wp-stat-row flex-row align-center justify-between">
                    <span class="wp-label">Роль / Задержка</span>
                    <span class="wp-val">{wpIsHost ? "Хост" : "Зритель"} • {wpRttMs} мс</span>
                </div>
                <div class="wp-btn-row flex-row">
                    <button type="button" class="wp-btn primary" onclick={() => dispatch("forceSync")}>
                        Синхронизировать
                    </button>
                    <button type="button" class="wp-btn danger" onclick={handleLeave}>
                        Выйти
                    </button>
                </div>
            </div>
        {:else if wpRoomId && (wpStatus === "waiting" || wpStatus === "signaling" || wpStatus === "connecting")}
            <div class="wp-waiting-card flex-column">
                <span class="wp-hint">{wpStatusDetail || "Ожидание подключения..."}</span>
                {#if wpIsHost && wpRoomId !== "MANUAL"}
                    <div class="wp-code-box flex-row align-center justify-between">
                        <span class="wp-big-code">{wpRoomId}</span>
                        <button type="button" class="wp-btn subtle" onclick={() => copyText(wpRoomId)}>
                            {copiedFlag ? "Скопировано ✓" : "Копировать"}
                        </button>
                    </div>
                {/if}
                <button type="button" class="wp-btn danger" onclick={handleLeave}>Отмена</button>
            </div>
        {:else}
            <div class="wp-idle-card flex-column">
                <button type="button" class="wp-btn primary" disabled={isBusy} onclick={handleCreateRoom}>
                    {isBusy ? "Создание..." : "Создать комнату"}
                </button>
                <div class="wp-join-row flex-row">
                    <input
                        type="text"
                        maxlength="8"
                        class="wp-input"
                        placeholder="Код (напр. K7M9P2)"
                        bind:value={joinCode}
                    />
                    <button type="button" class="wp-btn subtle" disabled={isBusy || joinCode.trim().length < 4} onclick={handleJoinRoom}>
                        Войти
                    </button>
                </div>
            </div>
        {/if}

        <button type="button" class="wp-manual-toggle" onclick={() => (showManual = !showManual)}>
            {showManual ? "Скрыть ручной SDP-обмен ▲" : "Ручной SDP-обмен (резервный) ▼"}
        </button>

        {#if showManual}
            <div class="wp-manual-box flex-column">
                {#if generatedOfferToken}
                    <button type="button" class="wp-btn subtle" onclick={() => copyText(generatedOfferToken)}>
                        Скопировать мой Offer-код
                    </button>
                    <div class="wp-join-row flex-row">
                        <input type="text" class="wp-input" placeholder="Вставьте Answer от друга" bind:value={manualAnswerInput} />
                        <button type="button" class="wp-btn subtle" onclick={handleManualApplyAnswer}>OK</button>
                    </div>
                {:else}
                    <div class="wp-join-row flex-row">
                        <input type="text" class="wp-input" placeholder="Offer-код хоста" bind:value={manualOfferInput} />
                        <button type="button" class="wp-btn subtle" onclick={handleManualJoinOffer}>Принять</button>
                    </div>
                    {#if generatedAnswerToken}
                        <button type="button" class="wp-btn primary" onclick={() => copyText(generatedAnswerToken)}>
                            Скопировать Answer-код для хоста
                        </button>
                    {/if}
                {/if}
            </div>
        {/if}
    </div>
{/if}

<style>
    .wp-panel {
        position: absolute;
        top: 68px;
        right: 24px;
        width: 310px;
        padding: 14px 16px;
        border-radius: 14px;
        background: rgba(18, 18, 20, 0.92);
        backdrop-filter: blur(18px);
        -webkit-backdrop-filter: blur(18px);
        border: 1px solid rgba(255, 255, 255, 0.12);
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.65);
        gap: 12px;
        z-index: 120;
        color: #fff;
        pointer-events: auto;
    }

    .wp-title-row {
        gap: 8px;
    }

    .wp-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.35);
    }

    .wp-dot.waiting {
        background: #f59e0b;
        box-shadow: 0 0 8px rgba(245, 158, 11, 0.65);
    }

    .wp-dot.live {
        background: #34d399;
        box-shadow: 0 0 8px rgba(52, 211, 153, 0.8);
    }

    .wp-title {
        font-size: 13.5px;
        font-weight: 700;
        letter-spacing: -0.01em;
    }

    .wp-close-btn {
        background: transparent;
        border: none;
        color: rgba(255, 255, 255, 0.55);
        cursor: pointer;
        font-size: 14px;
        padding: 2px 6px;
    }

    .wp-close-btn:hover {
        color: #fff;
    }

    .wp-alert.error {
        font-size: 12px;
        padding: 7px 10px;
        border-radius: 8px;
        background: rgba(248, 113, 113, 0.14);
        border: 1px solid rgba(248, 113, 113, 0.35);
        color: #f87171;
    }

    .wp-idle-card, .wp-waiting-card, .wp-connected-card, .wp-manual-box {
        gap: 10px;
    }

    .wp-join-row {
        gap: 8px;
    }

    .wp-btn-row {
        gap: 8px;
    }

    .wp-input {
        flex: 1;
        min-width: 0;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-radius: 8px;
        padding: 7px 10px;
        color: #fff;
        font-size: 12.5px;
        outline: none;
    }

    .wp-input:focus {
        border-color: rgba(255, 107, 74, 0.7);
    }

    .wp-btn {
        border: 1px solid transparent;
        border-radius: 8px;
        padding: 7px 12px;
        font-size: 12.5px;
        font-weight: 600;
        cursor: pointer;
        transition: opacity 0.15s, background 0.15s;
        color: #fff;
    }

    .wp-btn:disabled {
        opacity: 0.45;
        cursor: not-allowed;
    }

    .wp-btn.primary {
        background: var(--accent-primary, #ff6b4a);
    }

    .wp-btn.subtle {
        background: rgba(255, 255, 255, 0.1);
        border-color: rgba(255, 255, 255, 0.14);
    }

    .wp-btn.danger {
        background: rgba(239, 68, 68, 0.16);
        border-color: rgba(239, 68, 68, 0.35);
        color: #f87171;
    }

    .wp-code-box {
        padding: 8px 12px;
        border-radius: 10px;
        background: rgba(255, 255, 255, 0.06);
        border: 1px dashed rgba(255, 107, 74, 0.45);
    }

    .wp-big-code, .wp-code-pill {
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-weight: 800;
        letter-spacing: 0.14em;
        color: #ff6b4a;
    }

    .wp-big-code {
        font-size: 16px;
    }

    .wp-stat-row {
        font-size: 12.5px;
    }

    .wp-label {
        color: rgba(255, 255, 255, 0.55);
    }

    .wp-hint {
        font-size: 12px;
        color: rgba(255, 255, 255, 0.72);
    }

    .wp-manual-toggle {
        background: transparent;
        border: none;
        color: rgba(255, 255, 255, 0.45);
        font-size: 11px;
        cursor: pointer;
        text-align: left;
        padding: 0;
    }

    .wp-manual-toggle:hover {
        color: rgba(255, 255, 255, 0.8);
    }
</style>
