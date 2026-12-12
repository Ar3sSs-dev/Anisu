<script>
    import { onMount } from "svelte";

    let appVersion = "3.3.0";

    onMount(async () => {
        try {
            if (typeof prc !== "undefined" && prc.getVersions) {
                const v = await prc.getVersions();
                if (v && (v.anisu || v.anidesk)) {
                    appVersion = v.anisu || v.anidesk;
                }
            } else if (window.versions) {
                const v = await Promise.resolve(window.versions);
                if (v && (v.anisu || v.anidesk)) {
                    appVersion = v.anisu || v.anidesk;
                }
            }
        } catch (e) {
            console.error("Failed to load app version in TitleBar:", e);
        }
    });

    $: displayVersion = appVersion
        ? (appVersion.startsWith("v") ? appVersion : `v${appVersion}`)
        : "";
</script>

<div class="title-bar unselectable">
    <div class="title-bar-text unselectable flex-row align-center">
        <span class="app-name">Anisu</span>
        {#if displayVersion}
            <span class="app-version-badge">{displayVersion}</span>
        {/if}
    </div>
    <div class="title-bar-controls flex-row align-center">
        <button
            class="title-bar-minimize button-title-bar"
            onclick={() => titleBarAPI.minimize()}
            aria-label="Свернуть"
        ><svg
            aria-hidden="true"
            role="img"
            width="12"
            height="12"
            viewBox="0 0 12 12"
        ><rect fill="currentColor" width="10" height="1" x="1" y="6"
        ></rect></svg></button>
        <button
            class="title-bar-maximize button-title-bar"
            onclick={() => titleBarAPI.maximize()}
            aria-label="Развернуть"
        ><svg
            aria-hidden="true"
            role="img"
            width="12"
            height="12"
            viewBox="0 0 12 12"
        ><rect
            width="9"
            height="9"
            x="1.5"
            y="1.5"
            fill="none"
            stroke="currentColor"
        ></rect></svg></button>
        <button
            class="title-bar-close button-title-bar"
            onclick={() => titleBarAPI.close()}
            aria-label="Закрыть"
        ><svg
            aria-hidden="true"
            role="img"
            width="12"
            height="12"
            viewBox="0 0 12 12"
        ><polygon
            fill="currentColor"
            fill-rule="evenodd"
            points="11 1.576 6.583 6 11 10.424 10.424 11 6 6.583 1.576 11 1 10.424 5.417 6 1 1.576 1.576 1 6 5.417 10.424 1"
        ></polygon></svg></button>
    </div>
</div>

<style>
    .title-bar {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        display: flex;
        z-index: 9999;
        justify-content: space-between;
        background-color: var(--background-color);
        color: var(--main-text-color);
        font-size: 12px;
        text-align: center;
        -webkit-app-region: drag;
        height: 22px;
        align-items: center;
        vertical-align: middle;
    }

    .title-bar-text {
        position: absolute;
        left: 16px;
        top: 6px;
        height: 20px;
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: 8px;
        -webkit-app-region: drag;
        pointer-events: none;
        user-select: none;
        font-weight: 600;
        letter-spacing: 0.01em;
    }

    .app-name {
        display: inline-flex;
        align-items: center;
        line-height: 1;
        font-size: 12px;
    }



    .app-version-badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        height: 15px;
        padding: 0 5px;
        border-radius: 4px;
        font-size: 9.5px;
        font-weight: 600;
        letter-spacing: 0.2px;
        color: var(--secondary-text-color, #a8a29e);
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.08);
        box-sizing: border-box;
        line-height: 1;
    }

    .title-bar-controls {
        margin-left: auto;
        display: flex;
        flex-direction: row;
        align-items: center;
        -webkit-app-region: no-drag;
    }

    .button-title-bar:hover {
        background-color: #1b1b1b;
    }

    .button-title-bar.title-bar-close:hover {
        background-color: #e81123;
        color: #ffffff;
    }

    .button-title-bar {
        -webkit-app-region: no-drag;
        height: 22px;
        padding-left: 10px;
        padding-right: 10px;
        display: flex;
        align-items: center;
        color: var(--main-text-color);
        background: transparent;
        border: none;
        cursor: pointer;
    }
</style>
