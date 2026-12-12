<script>
    export let side = "left"; // "left" | "right"
    export let progress = 0;   // 0.0 to 1.4
    export let visible = false;
    export let leftOffset = 212;
    export let isArmed = false;
    export let isResetting = false;
    export let isCommitted = false;

    // Плавное перемещение кружка от края (0.0 -> 1.0, с мягким овершутом до 1.3)
    $: pullRatio = Math.max(0, Math.min(progress, 1.3));
    $: scale = isArmed ? 1.1 : Math.max(0.5, Math.min(0.5 + pullRatio * 0.5, 1.0));
    $: opacity = isCommitted ? 0 : Math.min(pullRatio * 2.2, 1.0);
</script>

{#if visible && (progress > 0.02 || isResetting || isCommitted)}
    <div
        class="zen-nav-circle {side}"
        class:armed={isArmed}
        class:resetting={isResetting}
        class:committed={isCommitted}
        style="--viewport-left: {leftOffset}px; --pull-ratio: {pullRatio}; --circle-scale: {scale}; opacity: {opacity};"
    >
        <div class="circle-inner flex-row justify-center align-center">
            <div class="swipe-arrow flex-row justify-center align-center">
                {#if side === "left"}
                    <!-- Стрелка влево со стволом (как в Zen Browser) -->
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                        <line x1="19" y1="12" x2="5" y2="12"></line>
                        <polyline points="12 19 5 12 12 5"></polyline>
                    </svg>
                {:else}
                    <!-- Стрелка вправо со стволом -->
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                        <line x1="5" y1="12" x2="19" y2="12"></line>
                        <polyline points="12 5 19 12 12 19"></polyline>
                    </svg>
                {/if}
            </div>
        </div>
    </div>
{/if}

<style lang="scss">
    .zen-nav-circle {
        position: fixed;
        top: 50%;
        width: 38px;
        height: 38px;
        z-index: 999999;
        pointer-events: none;
        will-change: transform, opacity;

        &.left {
            left: calc(var(--viewport-left, 212px) + 24px);
            transform: translateY(-50%)
                       translateX(calc(-48px + (var(--pull-ratio) * 48px)))
                       scale(var(--circle-scale));

            &.committed {
                transform: translateY(-50%) translateX(24px) scale(0.85);
                transition: transform 0.18s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.16s ease-out;
            }
        }

        &.right {
            right: 24px;
            transform: translateY(-50%)
                       translateX(calc(48px - (var(--pull-ratio) * 48px)))
                       scale(var(--circle-scale));

            &.committed {
                transform: translateY(-50%) translateX(-24px) scale(0.85);
                transition: transform 0.18s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.16s ease-out;
            }
        }

        &.resetting {
            transition: transform 0.24s cubic-bezier(0.25, 1, 0.5, 1), opacity 0.2s ease-out;
        }

        &.armed .circle-inner {
            background: #282828;
            border-color: rgba(255, 255, 255, 0.48);
            box-shadow: 0 4px 22px rgba(229, 57, 53, 0.35), 0 8px 24px rgba(0, 0, 0, 0.65);
            animation: circlePopBounce 0.26s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;

            .swipe-arrow {
                color: #ffffff;
            }
        }

        &.left.armed .swipe-arrow {
            animation: arrowNudgeLeft 0.26s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
        }

        &.right.armed .swipe-arrow {
            animation: arrowNudgeRight 0.26s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
        }
    }

    .circle-inner {
        width: 100%;
        height: 100%;
        border-radius: 50%;
        background: rgba(22, 22, 22, 0.94);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border: 1px solid rgba(255, 255, 255, 0.15);
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.5);
        transition: background-color 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
    }

    .swipe-arrow {
        color: rgba(255, 255, 255, 0.8);
        transition: color 0.14s ease;
    }

    @keyframes circlePopBounce {
        0% {
            transform: scale(1);
        }
        50% {
            transform: scale(1.22);
        }
        75% {
            transform: scale(1.06);
        }
        100% {
            transform: scale(1.12);
        }
    }

    @keyframes arrowNudgeLeft {
        0% {
            transform: translateX(0);
        }
        50% {
            transform: translateX(4px);
        }
        100% {
            transform: translateX(2px);
        }
    }

    @keyframes arrowNudgeRight {
        0% {
            transform: translateX(0);
        }
        50% {
            transform: translateX(-4px);
        }
        100% {
            transform: translateX(-2px);
        }
    }
</style>
