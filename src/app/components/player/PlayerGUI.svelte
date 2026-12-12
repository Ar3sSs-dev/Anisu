<script>
    import { onDestroy, onMount } from "svelte";
    import PlayerDropdown from "./PlayerDropdown.svelte";
    import PlayerSettings from "./PlayerSettings.svelte";
    import WatchPartyPanel from "./WatchPartyPanel.svelte";
    import { pageHistory } from "../stores/pageHistory.js";
    import utils from "../../utils";
    import { localStorageWritable } from "@babichjacob/svelte-localstorage";

    export let args;
    export let video;
    export let isFullscreen;
    export let isHidden;
    export let isPaused;
    export let currentTime;
    export let durationTime;
    export let progressPercent = 0;
    export let loadedPercent = 0;
    export let isScrubbing = false;
    export let playVideo;
    export let cEpisode = args.currentEpisode;
    export let dropdownShowed = false;
    export let transparentPercent = 50;
    export let changeQuality;
    export let changeUpscale;
    export let upscaleEnabled;
    export let changeAspectRatio;
    export let aspectRatio;
    export let avaliableGPU = true;
    export let currentAniSkip = null;
    export let volumePercent = 50;
    export let wpStatus = "idle";
    export let wpStatusDetail = "";
    export let wpRoomId = null;
    export let wpIsHost = false;
    export let wpRttMs = 0;
    export let onForceSync = null;

    let showWatchParty = false;

    let showTimelineMouse = false;
    let showSettings = false;
    let mousePosPercent = 0;
    let dropdownElements, dropdownType;
    let relatedMaxPage = 0;

    let playerSettings = utils.playerDefaultSettings;
    const playerSettingsRaw = localStorageWritable(
        "playerSettings",
        utils.playerDefaultSettings,
    );
    const playerSettingsUnsub = playerSettingsRaw.subscribe((value) => {
        if (value) playerSettings = value;
    });

    // Secondary Video Decoder & Thumbnail Scrubbing Engine
    let secondaryVideo = null;
    let secondaryHls = null;
    let scrubCache = new Map();
    let isThumbSeeking = false;
    let scrubThumbUrl = "";
    let scrubSeekTimer = null;
    let pendingBucket = -1;
    let offscreenCanvas = null;

    $: currentMediaSrc = args?.src || video?.src || "";
    let prevSrc = "";
    $: if (currentMediaSrc && currentMediaSrc !== prevSrc) {
        prevSrc = currentMediaSrc;
        cleanupSecondaryDecoder();
    }

    $: hoverSec = (durationSec > 0 && showTimelineMouse)
        ? (durationSec / 100) * mousePosPercent
        : 0;

    $: hoverSegmentLabel = (() => {
        if (!currentAniSkip || !showTimelineMouse) return "";
        if (currentAniSkip.op && hoverSec >= currentAniSkip.op.start && hoverSec < currentAniSkip.op.end) {
            return "Опенинг";
        }
        if (currentAniSkip.ed && hoverSec >= currentAniSkip.ed.start && hoverSec < currentAniSkip.ed.end) {
            return "Эндинг";
        }
        return "";
    })();

    function cleanupSecondaryDecoder() {
        if (scrubSeekTimer) {
            clearTimeout(scrubSeekTimer);
            scrubSeekTimer = null;
        }
        if (secondaryHls) {
            try {
                secondaryHls.detachMedia();
                secondaryHls.destroy();
            } catch (e) {}
            secondaryHls = null;
        }
        if (secondaryVideo) {
            try {
                secondaryVideo.pause();
                secondaryVideo.removeEventListener("seeked", onSecondarySeeked);
                secondaryVideo.removeAttribute("src");
                secondaryVideo.load();
                if (secondaryVideo.parentNode) {
                    secondaryVideo.parentNode.removeChild(secondaryVideo);
                }
            } catch (e) {}
            secondaryVideo = null;
        }
        scrubCache.clear();
        scrubThumbUrl = "";
        isThumbSeeking = false;
        pendingBucket = -1;
    }

    function initSecondaryDecoder(src) {
        cleanupSecondaryDecoder();
        if (!src || playerSettings?.enableThumbnailScrubbing === false) return;

        secondaryVideo = document.createElement("video");
        secondaryVideo.muted = true;
        secondaryVideo.playsInline = true;
        secondaryVideo.preload = "auto";
        secondaryVideo.crossOrigin = "anonymous";
        secondaryVideo.style.position = "fixed";
        secondaryVideo.style.left = "-9999px";
        secondaryVideo.style.top = "-9999px";
        secondaryVideo.style.width = "1px";
        secondaryVideo.style.height = "1px";
        secondaryVideo.style.opacity = "0";
        secondaryVideo.style.pointerEvents = "none";
        document.body.appendChild(secondaryVideo);

        const isHlsSource = (typeof Hls !== "undefined" || (typeof window !== "undefined" && window.Hls)) &&
            !src.startsWith("anisu-offline://") &&
            !src.startsWith("anidesk-offline://") &&
            !src.endsWith(".mp4");

        const HlsConstructor = typeof Hls !== "undefined" ? Hls : (typeof window !== "undefined" ? window.Hls : null);

        if (isHlsSource && HlsConstructor && HlsConstructor.isSupported()) {
            secondaryHls = new HlsConstructor({
                maxBufferLength: 4,
                maxMaxBufferLength: 8,
                backBufferLength: 2,
                enableWorker: true,
                lowLatencyMode: false,
                capLevelToPlayerSize: true,
                autoStartLoad: true
            });
            secondaryHls.loadSource(src);
            secondaryHls.attachMedia(secondaryVideo);
            secondaryHls.on(HlsConstructor.Events.MANIFEST_PARSED, () => {
                if (secondaryHls && secondaryHls.levels && secondaryHls.levels.length > 0) {
                    secondaryHls.currentLevel = 0;
                }
            });
        } else {
            secondaryVideo.src = src;
        }

        secondaryVideo.addEventListener("seeked", onSecondarySeeked);
    }

    function onSecondarySeeked() {
        if (!secondaryVideo || pendingBucket < 0) return;
        try {
            if (!offscreenCanvas) {
                offscreenCanvas = document.createElement("canvas");
                offscreenCanvas.width = 160;
                offscreenCanvas.height = 90;
            }
            const ctx = offscreenCanvas.getContext("2d");
            ctx.drawImage(secondaryVideo, 0, 0, 160, 90);
            const dataUrl = offscreenCanvas.toDataURL("image/jpeg", 0.72);
            scrubCache.set(pendingBucket, dataUrl);
            if (scrubCache.size > 80) {
                const oldest = scrubCache.keys().next().value;
                scrubCache.delete(oldest);
            }
            scrubThumbUrl = dataUrl;
        } catch (err) {
            console.warn("[Scrubbing] Error capturing frame:", err);
        } finally {
            isThumbSeeking = false;
        }
    }

    function requestScrubPreview(percent) {
        if (playerSettings?.enableThumbnailScrubbing === false || !durationSec || durationSec <= 0) {
            return;
        }
        const targetSec = (durationSec / 100) * percent;
        const bucket = Math.round(targetSec / 4) * 4;

        if (scrubCache.has(bucket)) {
            scrubThumbUrl = scrubCache.get(bucket);
            isThumbSeeking = false;
            return;
        }

        if (!secondaryVideo && currentMediaSrc) {
            initSecondaryDecoder(currentMediaSrc);
        }

        if (scrubSeekTimer) clearTimeout(scrubSeekTimer);
        isThumbSeeking = true;
        pendingBucket = bucket;

        scrubSeekTimer = setTimeout(() => {
            if (!secondaryVideo) return;
            const seekTime = Math.max(0, Math.min(targetSec, durationSec));
            try {
                secondaryVideo.currentTime = seekTime;
            } catch (e) {
                isThumbSeeking = false;
            }
        }, 70);
    }

    onDestroy(() => {
        cleanupSecondaryDecoder();
        if (playerSettingsUnsub) playerSettingsUnsub();
    });

    // Реактивные вычисления для таймлайна и опенингов
    $: currentTimeSec = video?.currentTime || 0;
    $: durationSec = video?.duration || 0;

    $: isInsideOp = Boolean(
        progressPercent !== undefined &&
        currentAniSkip?.op &&
        currentTimeSec >= currentAniSkip.op.start &&
        currentTimeSec < currentAniSkip.op.end
    );

    $: opLeft = (durationSec > 0 && currentAniSkip?.op) 
        ? Math.max(0, Math.min(100, (currentAniSkip.op.start / durationSec) * 100)) 
        : 0;
    $: opWidth = (durationSec > 0 && currentAniSkip?.op) 
        ? Math.max(0, Math.min(100 - opLeft, ((currentAniSkip.op.end - currentAniSkip.op.start) / durationSec) * 100)) 
        : 0;

    $: edLeft = (durationSec > 0 && currentAniSkip?.ed) 
        ? Math.max(0, Math.min(100, (currentAniSkip.ed.start / durationSec) * 100)) 
        : 0;
    $: edWidth = (durationSec > 0 && currentAniSkip?.ed) 
        ? Math.max(0, Math.min(100 - edLeft, ((currentAniSkip.ed.end - currentAniSkip.ed.start) / durationSec) * 100)) 
        : 0;

    $: hoverTimeFormatted = (durationSec > 0 && showTimelineMouse)
        ? utils.returnFormatedTime((durationSec / 100) * mousePosPercent)
        : "";

    $: isMuted = Boolean(video?.muted || volumePercent <= 0);

    $: nextEpisode = args?.episodes 
        ? args.episodes[args.episodes.findIndex((x) => x.position == cEpisode?.position) + 1] 
        : null;

    function handleExit(e) {
        if (e && typeof e.stopPropagation === "function") {
            e.stopPropagation();
        }
        if (video && typeof video.pause === "function") {
            video.pause();
        }
        if (isFullscreen && typeof elecWindow !== "undefined" && elecWindow.exitFullscreen) {
            elecWindow.exitFullscreen();
        }
        if ($pageHistory && $pageHistory.length > 0 && typeof window.navigationGoBack === "function") {
            window.navigationGoBack();
        } else if (args?.isOffline) {
            window.updateViewportComponent(13);
        } else if (args?.release?.id) {
            window.updateViewportComponent(8, { id: args.release.id });
        } else {
            window.updateViewportComponent(0);
        }
    }

    function onClickGui(e) {
        if (e.target.closest('.player-settings') || e.target.closest('.dropdown') || e.target.closest('.gui-bottom-bar') || e.target.closest('.gui-top-bar') || e.target.closest('.gui-play-button')) {
            return;
        }

        if (showSettings) {
            showSettings = false;
            return;
        }

        if (dropdownShowed) {
            dropdownShowed = false;
            return;
        }

        togglePlayPause(e);
    }

    function onDblClickGui(e) {
        if (e.target.closest('.player-settings') || e.target.closest('.dropdown') || e.target.closest('.gui-bottom-bar') || e.target.closest('.gui-top-bar') || e.target.closest('.gui-play-button')) {
            return;
        }
        if (isFullscreen && typeof elecWindow !== "undefined" && elecWindow.exitFullscreen) {
            elecWindow.exitFullscreen();
        } else if (typeof elecWindow !== "undefined" && elecWindow.enterFullscreen) {
            elecWindow.enterFullscreen();
        }
    }

    function togglePlayPause(e) {
        if (e && typeof e.stopPropagation === "function") {
            e.stopPropagation();
        }
        if (!video) return;
        if (video.paused) {
            video.play();
        } else {
            video.pause();
        }
    }

    function handleMuteToggle(e) {
        if (e && typeof e.stopPropagation === "function") {
            e.stopPropagation();
        }
        if (!video) return;
        if (video.muted || volumePercent === 0) {
            video.muted = false;
            if (volumePercent === 0) {
                volumePercent = 50;
                video.volume = 0.5;
            } else {
                video.volume = volumePercent / 100;
            }
        } else {
            video.muted = true;
        }
    }

    function handleVolumeChange(e) {
        const val = parseFloat(e.target.value);
        volumePercent = val * 100;
        if (video) {
            video.volume = val;
            video.muted = val === 0;
        }
    }

    function handleSkipForward(seconds = 10) {
        if (video) {
            video.currentTime = Math.min(video.duration || 0, video.currentTime + seconds);
            progressPercent = (video.currentTime / video.duration) * 100;
            currentTime = utils.returnFormatedTime(video.currentTime);
        }
    }

    function handleSkipBackward(seconds = 10) {
        if (video) {
            video.currentTime = Math.max(0, video.currentTime - seconds);
            progressPercent = (video.currentTime / video.duration) * 100;
            currentTime = utils.returnFormatedTime(video.currentTime);
        }
    }

    function handleSkipOpening(e) {
        if (e && typeof e.stopPropagation === "function") {
            e.stopPropagation();
        }
        if (!video) return;
        if (currentAniSkip?.op?.end && video.currentTime < currentAniSkip.op.end) {
            video.currentTime = currentAniSkip.op.end;
        } else {
            video.currentTime = Math.min(video.duration || 0, video.currentTime + 85);
        }
        progressPercent = (video.currentTime / video.duration) * 100;
        currentTime = utils.returnFormatedTime(video.currentTime);
    }

    async function onElementClick(e) {
        const argsElement = e.detail;

        switch (argsElement.type) {
            case "episodes":
                if (argsElement.history.find((x) => x.type == "related")) {
                    let rr = argsElement.history.find(
                        (x) => x.type == "related",
                    ).selectedValue;

                    rr.related = args.release.related;
                    rr.related_count = args.release.related_count;

                    args.release = rr;
                }
                if (argsElement.history.find((x) => x.type == "dubbers"))
                    args.episodes = argsElement.elements.map((x) => x.value);

                cEpisode = argsElement.value;
                playVideo(argsElement.value);
                argsElement.close();
                break;

            case "dubbers":
                const r = argsElement.history.find(
                    (x) => x.type == "related",
                )?.selectedValue;

                const s = await anixApi.release.getDubberSources(
                    r ? r.id : args.release.id,
                    argsElement.value.id,
                );

                let elements = [];
                let value = argsElement.value;
                let type = "sources";

                if (s.sources.length == 1) {
                    const ep = await anixApi.release.getEpisodes(
                        r ? r.id : args.release.id,
                        argsElement.value.id,
                        s.sources[0].id,
                    );

                    type = "episodes";
                    value = s.sources[0];

                    elements = ep.episodes.map((x) => ({
                        title: x.name,
                        subtitle: `${argsElement.value.name} | ${ep.episodes[0].source.name}`,
                        value: x,
                    }));
                } else {
                    elements = s.sources.map((x) => ({
                        title: x.name,
                        subtitle: `${x.episodes_count} Эпизодов`,
                        image: {
                            type: "default",
                            src: x.icon ?? "./assets/icons/defaultDubber.svg",
                        },
                        value: x,
                    }));
                }

                argsElement.nextPage(argsElement.value, elements, type);
                break;

            case "sources":
                const related = argsElement.history.find(
                    (x) => x.type == "related",
                )?.selectedValue;

                const dubber = argsElement.history.find(
                    (x) => x.type == "dubbers",
                ).selectedValue;

                const ep = await anixApi.release.getEpisodes(
                    related ? related.id : args.release.id,
                    dubber.id,
                    argsElement.value.id,
                );
                argsElement.nextPage(
                    argsElement.value,
                    ep.episodes.map((x) => ({
                        title: x.name,
                        subtitle: `${dubber.name} | ${ep.episodes[0].source.name}`,
                        value: x,
                    })),
                    "episodes",
                );
                break;

            case "related":
                const dubbers = await anixApi.release.getDubbers(
                    argsElement.value.id,
                );
                argsElement.nextPage(
                    argsElement.value,
                    dubbers.types.map((z) => ({
                        title: z.name,
                        subtitle: `${z.episodes_count} Эпизодов`,
                        image: {
                            type: "default",
                            src: z.icon ?? "./assets/icons/defaultDubber.svg",
                        },
                        value: z,
                    })),
                    "dubbers",
                );
                break;
        }
    }

    function showEpisodesDropdown(e) {
        e.stopPropagation();
        showSettings = false;
        if (dropdownShowed && dropdownType === "episodes") {
            dropdownShowed = false;
            return;
        }
        dropdownElements = args.episodes.map((x) => ({
            title: x.name,
            subtitle: `${args.episodes[0].source?.type?.name ?? ''} | ${args.episodes[0].source?.name ?? ''}`,
            value: x,
        }));
        dropdownType = "episodes";
        dropdownShowed = true;
    }

    async function showDubbersDropdown(e) {
        e.stopPropagation();
        showSettings = false;
        if (dropdownShowed && dropdownType === "dubbers") {
            dropdownShowed = false;
            return;
        }
        const dubbers = await anixApi.release.getDubbers(args.release.id);
        dropdownElements = dubbers.types.map((z) => ({
            title: z.name,
            subtitle: `${z.episodes_count} Эпизодов`,
            image: {
                type: "default",
                src: z.icon ?? "./assets/icons/defaultDubber.svg",
            },
            value: z,
        }));
        dropdownType = "dubbers";
        dropdownShowed = true;
    }

    async function showRelatedReleasesDropdown(e) {
        if (e && typeof e.stopPropagation === "function") {
            e.stopPropagation();
        }
        showSettings = false;
        if (dropdownShowed && dropdownType === "related") {
            dropdownShowed = false;
            return;
        }
        const related = await anixApi.release.getRelatedReleases(
            args.release.related.id,
            0,
        );
        relatedMaxPage = related.total_pages;
        dropdownElements = related.content.map((b) => ({
            title: b.title_ru,
            subtitle: b.title_original,
            description: b.description,
            image: {
                type: "poster",
                src: b.image,
            },
            value: b,
        }));
        dropdownType = "related";
        dropdownShowed = true;
    }

    function playerMouseMove(e) {
        if (isScrubbing) {
            const timelineContainer = document.querySelector(".gui-timeline");
            if (!timelineContainer) return;
            const rect = timelineContainer.getBoundingClientRect();

            const percent =
                (Math.min(Math.max(0, e.clientX - rect.x), rect.width) / rect.width) *
                100;

            video.currentTime = (video.duration / 100) * percent;
            currentTime = utils.returnFormatedTime(video.currentTime);
            progressPercent = percent;
        }
    }

    function playerMouseUp(e) {
        if (isScrubbing) {
            isScrubbing = false;
            video.play();
        }
    }

    function timelineMouseMove(e) {
        const timelineContainer = document.querySelector(".gui-timeline");
        if (!timelineContainer) return;
        const rect = timelineContainer.getBoundingClientRect();

        const percent =
            (Math.min(Math.max(0, e.clientX - rect.x), rect.width) / rect.width) *
            100;
        mousePosPercent = percent;
        requestScrubPreview(percent);

        if (isScrubbing) {
            video.currentTime = (video.duration / 100) * percent;
            currentTime = utils.returnFormatedTime(video.currentTime);
            progressPercent = percent;
        }
    }

    function timelineMouseDown(e) {
        if (!isScrubbing) {
            isScrubbing = true;
            video.pause();

            const timelineContainer = document.querySelector(".gui-timeline");
            if (!timelineContainer) return;
            const rect = timelineContainer.getBoundingClientRect();

            const percent =
                (Math.min(Math.max(0, e.clientX - rect.x), rect.width) / rect.width) *
                100;

            video.currentTime = (video.duration / 100) * percent;
            currentTime = utils.returnFormatedTime(video.currentTime);
            progressPercent = percent;
            
            e.currentTarget.setPointerCapture(e.pointerId);
        }
    }
</script>

<svelte:window 
    onpointerup={playerMouseUp} 
    onpointermove={playerMouseMove} 
/>

<div
    class="player-gui"
    class:hide-gui={isHidden && !isPaused}
    style="--back-transparent: {transparentPercent / 100}"
    onclick={onClickGui}
    ondblclick={onDblClickGui}
>
    <!-- Кинематографичные градиентные подложки для 100% контраста на любом кадре -->
    <div class="gui-vignette-top"></div>
    <div class="gui-vignette-bottom"></div>

    <!-- Верхняя панель: Навигация назад, заголовок и метаданные -->
    <div class="gui-top-bar flex-row align-center">
        <button
            class="gui-back-button flex-row align-center justify-center"
            onclick={handleExit}
            title="Выйти из плеера (Esc)"
            aria-label="Назад"
        >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M19 12H5M12 19l-7-7 7-7"/>
            </svg>
        </button>
        <div class="gui-title flex-column">
            <span class="gui-release-title">{args.release?.title_ru ?? ''}</span>
            <span class="gui-release-episode">
                {args.episodes?.[0]?.source?.type?.name ?? ''} | {cEpisode?.name ?? ''}
            </span>
        </div>
        <button
            type="button"
            class="gui-wp-trigger flex-row align-center"
            class:wp-live={wpStatus === "connected"}
            onclick={(e) => {
                e.stopPropagation();
                showWatchParty = !showWatchParty;
            }}
            title="Совместный просмотр (P2P Watch Party)"
        >
            <span class="wp-trigger-dot" class:live={wpStatus === "connected"} class:waiting={wpStatus === "waiting" || wpStatus === "connecting"}></span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
                <circle cx="9" cy="7" r="4"/>
                <path d="M22 21v-2a4 4 0 0 0-3-3.87"/>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
            </svg>
            <span>{wpStatus === "connected" ? `Watch Party • ${wpRttMs}мс` : (wpRoomId ? `Комната ${wpRoomId}` : "Watch Party")}</span>
        </button>
    </div>

    <WatchPartyPanel
        bind:isShow={showWatchParty}
        {wpStatus}
        {wpStatusDetail}
        {wpRoomId}
        {wpIsHost}
        {wpRttMs}
        on:forceSync={() => onForceSync && onForceSync()}
    />

    <!-- Центр экрана: стильный стеклянный индикатор Play / Pause -->
    <div class="gui-middle-bar">
        <button
            class="gui-play-button flex-row align-center justify-center"
            onclick={togglePlayPause}
            aria-label={isPaused ? "Воспроизведение" : "Пауза"}
        >
            {#if isPaused}
                <svg class="middle-icon play-icon" viewBox="0 0 24 24" fill="currentColor">
                    <polygon points="7 4 20 12 7 20 7 4"/>
                </svg>
            {:else}
                <svg class="middle-icon pause-icon" viewBox="0 0 24 24" fill="currentColor">
                    <rect x="6" y="4" width="4" height="16" rx="1.5"/>
                    <rect x="14" y="4" width="4" height="16" rx="1.5"/>
                </svg>
            {/if}
        </button>
    </div>

    <!-- Выпадающие панели над правыми кнопками (Серии, Озвучка, Франшиза) -->
    <div class="gui-dropdown-container flex-column">
        <PlayerDropdown
            elements={dropdownElements}
            bind:isShow={dropdownShowed}
            bind:type={dropdownType}
            on:elementClick={onElementClick}
        />
    </div>

    <!-- Панель настроек плеера -->
    <div class="gui-settings-dropdown flex-column">
        <PlayerSettings
            bind:isShow={showSettings}
            currentSettings={{
                currentQuality: args.currentQuality,
                avaliableQuality: args.avaliableQuality,
                upscaleEnabled,
                aspectRatio,
            }}
            {changeQuality}
            {changeUpscale}
            {changeAspectRatio}
            {video}
            {avaliableGPU}
        />
    </div>

    <!-- Нижняя кинематографичная панель (Таймлайн + Контролы в 2 ряда) -->
    <div class="gui-bottom-bar flex-column" onclick={(e) => e.stopPropagation()}>
        <!-- Ряд 1: Полноразмерный интерактивный таймлайн с сегментами AniSkip -->
        <div class="timeline-row flex-row align-center">
            <div
                class="gui-timeline"
                onpointerenter={() => {
                    showTimelineMouse = true;
                }}
                onpointerleave={() => {
                    showTimelineMouse = false;
                }}
                onpointermove={timelineMouseMove}
                onpointerdown={timelineMouseDown}
            >
                <!-- Всплывающий тултип времени / карточка превью кадра при наведении -->
                {#if showTimelineMouse && !isScrubbing && hoverTimeFormatted}
                    {#if playerSettings?.enableThumbnailScrubbing !== false}
                        <div 
                            class="timeline-scrubber-card flex-column" 
                            style="left: clamp(86px, {mousePosPercent}%, calc(100% - 86px));"
                        >
                            <div class="scrubber-thumb-box flex-row align-center justify-center">
                                {#if scrubThumbUrl}
                                    <img class="scrubber-thumb-img" src={scrubThumbUrl} alt="Кадр" />
                                {:else}
                                    <div class="scrubber-thumb-placeholder flex-row align-center justify-center">
                                        <span class="scrubber-placeholder-spinner"></span>
                                    </div>
                                {/if}
                                {#if hoverSegmentLabel}
                                    <div class="scrubber-segment-tag {hoverSegmentLabel === 'Опенинг' ? 'op' : 'ed'}">
                                        {hoverSegmentLabel}
                                    </div>
                                {/if}
                            </div>
                            <div class="scrubber-time-bar flex-row align-center justify-center">
                                <span class="time-text">{hoverTimeFormatted}</span>
                            </div>
                        </div>
                    {:else}
                        <div 
                            class="timeline-tooltip" 
                            style="left: {mousePosPercent}%;"
                        >
                            {hoverTimeFormatted}
                        </div>
                    {/if}
                {/if}

                <div
                    class="timeline"
                    style="--progress-position: {progressPercent}%; --loaded-position: {loadedPercent}%"
                >
                    <!-- Отрезок опенинга AniSkip -->
                    {#if opWidth > 0}
                        <div 
                            class="aniskip-segment op-segment" 
                            style="left: {opLeft}%; width: {opWidth}%;"
                            title="Опенинг"
                        ></div>
                    {/if}

                    <!-- Отрезок эндинга AniSkip -->
                    {#if edWidth > 0}
                        <div 
                            class="aniskip-segment ed-segment" 
                            style="left: {edLeft}%; width: {edWidth}%;"
                            title="Эндинг"
                        ></div>
                    {/if}

                    <!-- Скрейтчер (курсор мыши на таймлайне) -->
                    <div
                        class="timeline-mouse"
                        style="--mouse-position: {mousePosPercent}%"
                        class:hide={!showTimelineMouse || isScrubbing}
                    ></div>

                    <!-- Бегунок текущей позиции -->
                    <div
                        class="timeline-dot"
                        style={isScrubbing ? "--scale: 1.5" : ""}
                    ></div>
                </div>
            </div>
        </div>

        <!-- Ряд 2: Контролы управления (Левые, Центр, Правые) -->
        <div class="controls-row flex-row align-center justify-between">
            <!-- Левая группа: Play, Rewind 10s, Forward 10s, Volume, Time -->
            <div class="controls-left flex-row align-center">
                <!-- Play / Pause кнопка в панели -->
                <button
                    class="ctrl-icon-btn play-ctrl-btn flex-row align-center justify-center"
                    onclick={togglePlayPause}
                    title={isPaused ? "Воспроизведение (Пробел)" : "Пауза (Пробел)"}
                    aria-label={isPaused ? "Воспроизведение" : "Пауза"}
                >
                    {#if isPaused}
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                            <polygon points="7 4 20 12 7 20 7 4"/>
                        </svg>
                    {:else}
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                            <rect x="6" y="4" width="4" height="16" rx="1.5"/>
                            <rect x="14" y="4" width="4" height="16" rx="1.5"/>
                        </svg>
                    {/if}
                </button>

                <!-- Перемотка назад 10 сек -->
                <button
                    class="ctrl-icon-btn flex-row align-center justify-center"
                    onclick={() => handleSkipBackward(10)}
                    title="Назад на 10 сек (←)"
                    aria-label="Назад 10 секунд"
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
                        <path d="M3 3v5h5"/>
                    </svg>
                    <span class="ctrl-step-badge">10</span>
                </button>

                <!-- Перемотка вперед 10 сек -->
                <button
                    class="ctrl-icon-btn flex-row align-center justify-center"
                    onclick={() => handleSkipForward(10)}
                    title="Вперед на 10 сек (→)"
                    aria-label="Вперед 10 секунд"
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M21 12a9 9 0 1 1-9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/>
                        <path d="M21 3v5h-5"/>
                    </svg>
                    <span class="ctrl-step-badge">10</span>
                </button>

                <!-- Громкость: Mute toggle + слайдер (с обязательным id="volume-position" для Player.svelte) -->
                <div class="volume-group flex-row align-center">
                    <button
                        class="ctrl-icon-btn volume-btn flex-row align-center justify-center"
                        onclick={handleMuteToggle}
                        title={isMuted ? "Включить звук (M)" : "Выключить звук (M)"}
                        aria-label="Громкость"
                    >
                        {#if isMuted}
                            <!-- Mute icon -->
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
                                <line x1="23" y1="9" x2="17" y2="15"/>
                                <line x1="17" y1="9" x2="23" y2="15"/>
                            </svg>
                        {:else if volumePercent < 50}
                            <!-- Volume low icon -->
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
                                <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
                            </svg>
                        {:else}
                            <!-- Volume high icon -->
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
                                <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
                                <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
                            </svg>
                        {/if}
                    </button>
                    <div class="volume-slider-wrapper flex-row align-center">
                        <input
                            type="range"
                            id="volume-position"
                            min="0"
                            max="1"
                            step="0.01"
                            class="volume-range-input"
                            style="--volume-position: {volumePercent}%"
                            value={isMuted ? 0 : (volumePercent / 100)}
                            oninput={handleVolumeChange}
                            aria-label="Уровень громкости"
                        />
                    </div>
                </div>

                <!-- Таймкод видео -->
                <div class="time-display flex-row align-center">
                    <span class="curr-time">{currentTime ?? "00:00"}</span>
                    <span class="time-separator">/</span>
                    <span class="dur-time">{durationTime ?? "00:00"}</span>
                </div>
            </div>

            <!-- Центральная группа: Интеллектуальная кнопка Пропустить опенинг -->
            <div class="controls-center flex-row align-center">
                {#if isInsideOp || (!currentAniSkip?.op && currentTimeSec < 120)}
                    <button
                        class="aniskip-btn flex-row align-center"
                        class:highlight-op={isInsideOp}
                        onclick={handleSkipOpening}
                        title="Пропустить опенинг"
                    >
                        <svg class="aniskip-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
                        </svg>
                        <span>Пропустить опенинг</span>
                    </button>
                {/if}
            </div>

            <!-- Правая группа: Серии, Озвучка, Франшиза, Следующая серия, Настройки, PiP, Fullscreen -->
            <div class="controls-right flex-row align-center">
                <!-- Кнопка Серии -->
                <button
                    class="capsule-btn flex-row align-center"
                    class:active={dropdownShowed && dropdownType === 'episodes'}
                    onclick={showEpisodesDropdown}
                    title="Выбор серии"
                >
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <rect width="7" height="7" x="3" y="3" rx="1"/>
                        <rect width="7" height="7" x="14" y="3" rx="1"/>
                        <rect width="7" height="7" x="14" y="14" rx="1"/>
                        <rect width="7" height="7" x="3" y="14" rx="1"/>
                    </svg>
                    <span>Серии</span>
                </button>

                <!-- Кнопка Озвучка -->
                <button
                    class="capsule-btn flex-row align-center"
                    class:active={dropdownShowed && dropdownType === 'dubbers'}
                    onclick={showDubbersDropdown}
                    title="Выбор озвучки"
                >
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>
                    </svg>
                    <span>Озвучка</span>
                </button>

                <!-- Кнопка Связанные релизы -->
                {#if (args.release?.related_count ?? 0) > 0}
                    <button
                        class="capsule-btn flex-row align-center"
                        class:active={dropdownShowed && dropdownType === 'related'}
                        onclick={showRelatedReleasesDropdown}
                        title="Связанные релизы"
                    >
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
                            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
                        </svg>
                        <span>Франшиза</span>
                    </button>
                {/if}

                <!-- Кнопка Следующая серия -->
                {#if nextEpisode}
                    <button
                        class="capsule-btn next-ep-btn flex-row align-center"
                        onclick={async () => {
                            if (nextEpisode) {
                                cEpisode = nextEpisode;
                                await playVideo(cEpisode);
                            }
                        }}
                        title={`Следующая серия: ${nextEpisode.name}`}
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                            <polygon points="5 4 15 12 5 20 5 4"/>
                            <line x1="19" x2="19" y1="5" y2="19" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                        </svg>
                        <span>{nextEpisode.name}</span>
                    </button>
                {/if}

                <div class="controls-divider"></div>

                <!-- Кнопка Настройки ⚙️ -->
                <button
                    class="ctrl-icon-btn flex-row align-center justify-center"
                    class:active={showSettings}
                    onclick={(e) => {
                        e.stopPropagation();
                        dropdownShowed = false;
                        showSettings = !showSettings;
                    }}
                    title="Настройки плеера"
                    aria-label="Настройки"
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="12" cy="12" r="3"/>
                        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>
                    </svg>
                </button>

                <!-- Кнопка PiP -->
                <button 
                    class="ctrl-icon-btn flex-row align-center justify-center" 
                    onclick={async () => {
                        try {
                            if (document.pictureInPictureElement) {
                                await document.exitPictureInPicture();
                            } else if (video && document.pictureInPictureEnabled) {
                                await video.requestPictureInPicture();
                            }
                        } catch (err) {
                            console.warn("[PiP] Error:", err);
                        }
                    }}
                    title="Картинка в картинке"
                    aria-label="Картинка в картинке"
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <rect width="18" height="14" x="3" y="5" rx="2"/>
                        <rect width="7" height="5" x="12" y="12" rx="1" fill="currentColor" opacity="0.3"/>
                    </svg>
                </button>

                <!-- Кнопка Полный экран -->
                <button
                    class="ctrl-icon-btn flex-row align-center justify-center"
                    onclick={() => {
                        isFullscreen
                            ? elecWindow.exitFullscreen()
                            : elecWindow.enterFullscreen();
                    }}
                    title={isFullscreen ? "Выйти из полного экрана (F)" : "Полный экран (F)"}
                    aria-label="Полный экран"
                >
                    {#if isFullscreen}
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/>
                        </svg>
                    {:else}
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>
                        </svg>
                    {/if}
                </button>
            </div>
        </div>
    </div>
</div>

<style>
    .player-gui {
        width: 100%;
        height: 100%;
        position: absolute;
        top: 0;
        left: 0;
        z-index: 2;
        background-color: transparent;
        transition: opacity 0.35s cubic-bezier(0.16, 1, 0.3, 1);
        opacity: 1;
        user-select: none;
        box-sizing: border-box;
    }

    .hide-gui {
        opacity: 0;
        pointer-events: none;
    }

    /* Кинематографичные градиентные виньетки */
    .gui-vignette-top {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 130px;
        background: linear-gradient(180deg, rgba(0, 0, 0, 0.85) 0%, rgba(0, 0, 0, 0.35) 60%, transparent 100%);
        pointer-events: none;
        z-index: 1;
    }

    .gui-vignette-bottom {
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        height: 160px;
        background: linear-gradient(0deg, rgba(0, 0, 0, 0.94) 0%, rgba(0, 0, 0, 0.6) 55%, transparent 100%);
        pointer-events: none;
        z-index: 1;
    }

    /* Верхняя панель */
    .gui-top-bar {
        position: absolute;
        top: 24px;
        left: 28px;
        right: 28px;
        gap: 16px;
        z-index: 3;
    }

    .gui-wp-trigger {
        margin-left: auto;
        height: 38px;
        padding: 0 14px;
        gap: 8px;
        border-radius: 20px;
        background: rgba(22, 22, 24, 0.65);
        border: 1px solid rgba(255, 255, 255, 0.14);
        color: #ffffff;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        pointer-events: auto;
        transition: background-color 0.2s ease, border-color 0.2s ease;
    }

    .gui-wp-trigger:hover {
        background: rgba(255, 255, 255, 0.16);
        border-color: rgba(255, 255, 255, 0.3);
    }

    .gui-wp-trigger.wp-live {
        border-color: rgba(52, 211, 153, 0.45);
        background: rgba(16, 40, 32, 0.72);
    }

    .wp-trigger-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.35);
    }

    .wp-trigger-dot.waiting {
        background: #f59e0b;
    }

    .wp-trigger-dot.live {
        background: #34d399;
        box-shadow: 0 0 8px rgba(52, 211, 153, 0.8);
    }

    .gui-back-button {
        width: 42px;
        height: 42px;
        min-width: 42px;
        border-radius: 50%;
        background: rgba(22, 22, 24, 0.6);
        border: 1px solid rgba(255, 255, 255, 0.15);
        color: #ffffff;
        cursor: pointer;
        transition: background-color 0.2s ease, transform 0.15s ease, border-color 0.2s ease;
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        outline: none;
        padding: 0;
    }

    .gui-back-button:hover {
        background: rgba(255, 255, 255, 0.18);
        border-color: rgba(255, 255, 255, 0.3);
        transform: scale(1.06);
    }

    .gui-back-button:active {
        transform: scale(0.95);
    }

    .gui-title {
        gap: 2px;
    }

    .gui-release-title {
        font-size: 20px;
        color: #ffffff;
        font-weight: 700;
        text-shadow: 0 2px 10px rgba(0, 0, 0, 0.7);
    }

    .gui-release-episode {
        font-size: 13px;
        color: rgba(255, 255, 255, 0.7);
        font-weight: 500;
        text-shadow: 0 1px 6px rgba(0, 0, 0, 0.7);
    }

    /* Центр экрана: акриловый диск Play/Pause */
    .gui-middle-bar {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        z-index: 3;
        pointer-events: auto;
    }

    .gui-play-button {
        width: 68px;
        height: 68px;
        border-radius: 50%;
        background: rgba(18, 18, 20, 0.65);
        border: 1.5px solid rgba(255, 255, 255, 0.18);
        color: #ffffff;
        cursor: pointer;
        backdrop-filter: blur(20px);
        -webkit-backdrop-filter: blur(20px);
        box-shadow: 0 8px 30px rgba(0, 0, 0, 0.5);
        transition: transform 0.15s ease, background-color 0.2s ease, border-color 0.2s ease;
        padding: 0;
        outline: none;
    }

    .gui-play-button:hover {
        transform: scale(1.1);
        background: rgba(255, 107, 74, 0.25);
        border-color: var(--accent-primary, #ff6b4a);
        color: var(--accent-primary, #ff6b4a);
    }

    .gui-play-button:active {
        transform: scale(0.95);
    }

    .middle-icon {
        width: 28px;
        height: 28px;
    }

    .play-icon {
        transform: translateX(2px);
    }

    /* Выпадающие панели над кнопками справа */
    .gui-dropdown-container {
        position: absolute;
        bottom: 74px;
        right: 24px;
        z-index: 10;
    }

    .gui-settings-dropdown {
        position: absolute;
        bottom: 74px;
        right: 24px;
        z-index: 10;
    }

    /* Нижняя панель */
    .gui-bottom-bar {
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        z-index: 3;
        padding: 0 24px 16px 24px;
        box-sizing: border-box;
        gap: 8px;
    }

    /* Ряд 1: Таймлайн */
    .timeline-row {
        width: 100%;
        height: 22px;
        display: flex;
        align-items: center;
    }

    .gui-timeline {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        position: relative;
        cursor: pointer;
    }

    .timeline {
        width: 100%;
        height: 4px;
        background-color: rgba(255, 255, 255, 0.2);
        border-radius: 4px;
        position: relative;
        transition: height 0.15s ease;
    }

    .gui-timeline:hover .timeline {
        height: 7px;
    }

    /* Loaded buffer bar */
    .timeline::before {
        content: "";
        width: var(--loaded-position, 0%);
        background-color: rgba(255, 255, 255, 0.35);
        height: 100%;
        border-radius: 4px;
        position: absolute;
        left: 0;
        top: 0;
        transition: width 0.2s ease;
    }

    /* Progress bar */
    .timeline::after {
        content: "";
        width: var(--progress-position, 0%);
        background-color: var(--accent-primary, #ff6b4a);
        height: 100%;
        border-radius: 4px;
        position: absolute;
        left: 0;
        top: 0;
        z-index: 2;
        box-shadow: 0 0 10px var(--accent-glow, rgba(255, 107, 74, 0.5));
    }

    /* AniSkip segments on timeline */
    .aniskip-segment {
        position: absolute;
        top: 0;
        height: 100%;
        z-index: 1;
        border-radius: 2px;
        pointer-events: none;
    }

    .op-segment {
        background: rgba(255, 193, 7, 0.7);
        box-shadow: 0 0 6px rgba(255, 193, 7, 0.4);
    }

    .ed-segment {
        background: rgba(76, 175, 80, 0.7);
        box-shadow: 0 0 6px rgba(76, 175, 80, 0.4);
    }

    /* Scrubber dot */
    .timeline-dot {
        --scale: 0;
        position: absolute;
        left: var(--progress-position, 0%);
        top: 50%;
        width: 14px;
        height: 14px;
        background: #ffffff;
        border: 2px solid var(--accent-primary, #ff6b4a);
        border-radius: 50%;
        transform: translate(-50%, -50%) scale(var(--scale));
        transition: transform 0.15s cubic-bezier(0.16, 1, 0.3, 1);
        z-index: 4;
        box-shadow: 0 0 8px rgba(0, 0, 0, 0.6);
        pointer-events: none;
    }

    .gui-timeline:hover .timeline-dot {
        --scale: 1;
    }

    /* Mouse hover position */
    .timeline-mouse {
        position: absolute;
        left: 0;
        top: 0;
        height: 100%;
        width: var(--mouse-position, 0%);
        background: rgba(255, 255, 255, 0.15);
        border-radius: 4px;
        pointer-events: none;
    }

    /* Thumbnail Scrubber Card */
    .timeline-scrubber-card {
        position: absolute;
        bottom: 26px;
        transform: translateX(-50%);
        width: 164px;
        background: rgba(18, 18, 20, 0.94);
        border: 1px solid rgba(255, 255, 255, 0.16);
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.8), 0 0 1px rgba(255, 255, 255, 0.25);
        border-radius: 9px;
        overflow: hidden;
        pointer-events: none;
        backdrop-filter: blur(14px);
        z-index: 100;
        animation: scrubFadeIn 0.12s ease-out;
    }

    @keyframes scrubFadeIn {
        from {
            opacity: 0;
            transform: translateX(-50%) translateY(4px) scale(0.96);
        }
        to {
            opacity: 1;
            transform: translateX(-50%) translateY(0) scale(1);
        }
    }

    .scrubber-thumb-box {
        position: relative;
        width: 158px;
        height: 89px;
        margin: 3px 3px 0 3px;
        background: #0d0d0f;
        border-radius: 7px 7px 4px 4px;
        overflow: hidden;
    }

    .scrubber-thumb-img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
    }

    .scrubber-thumb-placeholder {
        width: 100%;
        height: 100%;
        background: linear-gradient(135deg, #141417 0%, #1f1f26 50%, #141417 100%);
        background-size: 200% 200%;
        animation: scrubShimmer 1.4s ease-in-out infinite;
    }

    @keyframes scrubShimmer {
        0% { background-position: 0% 50%; }
        50% { background-position: 100% 50%; }
        100% { background-position: 0% 50%; }
    }

    .scrubber-placeholder-spinner {
        width: 18px;
        height: 18px;
        border: 2px solid rgba(255, 255, 255, 0.2);
        border-top-color: #e53935;
        border-radius: 50%;
        animation: scrubSpin 0.7s linear infinite;
    }

    @keyframes scrubSpin {
        to { transform: rotate(360deg); }
    }

    .scrubber-segment-tag {
        position: absolute;
        top: 5px;
        right: 5px;
        font-size: 9.5px;
        font-weight: 700;
        letter-spacing: 0.3px;
        text-transform: uppercase;
        padding: 2px 6px;
        border-radius: 4px;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.6);

        &.op {
            background: rgba(33, 150, 243, 0.9);
            color: #ffffff;
        }

        &.ed {
            background: rgba(156, 39, 176, 0.9);
            color: #ffffff;
        }
    }

    .scrubber-time-bar {
        width: 100%;
        padding: 4px 6px 5px 6px;

        .time-text {
            font-size: 11.5px;
            font-weight: 600;
            color: #ffffff;
            font-variant-numeric: tabular-nums;
            letter-spacing: 0.4px;
        }
    }

    /* Hover time tooltip */
    .timeline-tooltip {
        position: absolute;
        bottom: 24px;
        transform: translateX(-50%);
        background: rgba(20, 20, 24, 0.9);
        border: 1px solid rgba(255, 255, 255, 0.15);
        color: #ffffff;
        padding: 3px 8px;
        border-radius: 6px;
        font-size: 11.5px;
        font-weight: 600;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        letter-spacing: 0.3px;
        pointer-events: none;
        white-space: nowrap;
        backdrop-filter: blur(8px);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
        z-index: 5;
    }

    /* Ряд 2: Контролы */
    .controls-row {
        width: 100%;
        height: 44px;
    }

    .controls-left,
    .controls-center,
    .controls-right {
        gap: 6px;
    }

    /* Кнопки иконок */
    .ctrl-icon-btn {
        width: 38px;
        height: 38px;
        border-radius: 10px;
        background: transparent;
        border: none;
        color: #ffffff;
        cursor: pointer;
        position: relative;
        transition: background-color 0.15s ease, transform 0.12s ease, color 0.15s ease;
        padding: 0;
        outline: none;
        opacity: 0.85;
    }

    .ctrl-icon-btn:hover {
        background: rgba(255, 255, 255, 0.1);
        opacity: 1;
    }

    .ctrl-icon-btn:active {
        transform: scale(0.92);
    }

    .ctrl-icon-btn.active {
        background: rgba(255, 107, 74, 0.2);
        color: var(--accent-primary, #ff6b4a);
        opacity: 1;
    }

    .play-ctrl-btn {
        width: 42px;
        height: 42px;
        background: rgba(255, 255, 255, 0.08);
        border-radius: 12px;
        opacity: 1;
    }

    .play-ctrl-btn:hover {
        background: rgba(255, 255, 255, 0.18);
    }

    .ctrl-step-badge {
        position: absolute;
        font-size: 8px;
        font-weight: 800;
        letter-spacing: -0.5px;
        pointer-events: none;
        margin-top: 1px;
    }

    /* Группа громкости */
    .volume-group {
        gap: 2px;
    }

    .volume-slider-wrapper {
        width: 0;
        overflow: hidden;
        opacity: 0;
        transition: width 0.2s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.2s ease;
    }

    .volume-group:hover .volume-slider-wrapper,
    .volume-slider-wrapper:focus-within {
        width: 80px;
        opacity: 1;
        margin-left: 4px;
        margin-right: 6px;
    }

    .volume-range-input {
        appearance: none;
        -webkit-appearance: none;
        width: 76px;
        height: 4px;
        border-radius: 4px;
        background: linear-gradient(90deg, #ffffff var(--volume-position, 50%), rgba(255, 255, 255, 0.2) var(--volume-position, 50%));
        cursor: pointer;
        outline: none;
    }

    .volume-range-input::-webkit-slider-thumb {
        -webkit-appearance: none;
        appearance: none;
        width: 12px;
        height: 12px;
        border-radius: 50%;
        background: #ffffff;
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.5);
    }

    /* Таймкод */
    .time-display {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 12.5px;
        font-weight: 500;
        color: rgba(255, 255, 255, 0.85);
        margin-left: 6px;
        letter-spacing: 0.2px;
        white-space: nowrap;
    }

    .time-separator {
        margin: 0 4px;
        opacity: 0.4;
    }

    .dur-time {
        opacity: 0.6;
    }

    /* Интеллектуальная кнопка Пропустить опенинг */
    .aniskip-btn {
        height: 36px;
        padding: 0 14px;
        border-radius: 18px;
        background: rgba(255, 255, 255, 0.1);
        border: 1px solid rgba(255, 255, 255, 0.15);
        color: #ffffff;
        font-size: 12.5px;
        font-weight: 600;
        cursor: pointer;
        gap: 6px;
        backdrop-filter: blur(12px);
        transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        outline: none;
    }

    .aniskip-btn:hover {
        background: rgba(255, 255, 255, 0.2);
        transform: scale(1.03);
    }

    .aniskip-btn.highlight-op {
        background: rgba(255, 107, 74, 0.22);
        border-color: rgba(255, 107, 74, 0.6);
        color: #ffffff;
        box-shadow: 0 0 14px rgba(255, 107, 74, 0.35);
        animation: pulseAniSkip 2s infinite ease-in-out;
    }

    .aniskip-btn.highlight-op:hover {
        background: rgba(255, 107, 74, 0.35);
        border-color: var(--accent-primary, #ff6b4a);
    }

    @keyframes pulseAniSkip {
        0%, 100% {
            box-shadow: 0 0 10px rgba(255, 107, 74, 0.3);
        }
        50% {
            box-shadow: 0 0 18px rgba(255, 107, 74, 0.6);
        }
    }

    .aniskip-icon {
        width: 14px;
        height: 14px;
        color: var(--accent-primary, #ff6b4a);
    }

    /* Капсульные кнопки действий (Серии, Озвучка, Франшиза) */
    .capsule-btn {
        height: 36px;
        padding: 0 12px;
        border-radius: 10px;
        background: rgba(255, 255, 255, 0.07);
        border: 1px solid rgba(255, 255, 255, 0.08);
        color: #ffffff;
        font-size: 12.5px;
        font-weight: 500;
        cursor: pointer;
        gap: 6px;
        backdrop-filter: blur(8px);
        transition: background-color 0.15s ease, border-color 0.15s ease, transform 0.12s ease;
        outline: none;
    }

    .capsule-btn:hover {
        background: rgba(255, 255, 255, 0.14);
        border-color: rgba(255, 255, 255, 0.18);
    }

    .capsule-btn:active {
        transform: scale(0.96);
    }

    .capsule-btn.active {
        background: rgba(255, 107, 74, 0.22);
        border-color: rgba(255, 107, 74, 0.5);
        color: var(--accent-primary, #ff6b4a);
    }

    .next-ep-btn {
        background: rgba(255, 107, 74, 0.15);
        border-color: rgba(255, 107, 74, 0.3);
        color: #ffffff;
        font-weight: 600;
    }

    .next-ep-btn:hover {
        background: rgba(255, 107, 74, 0.28);
        border-color: rgba(255, 107, 74, 0.5);
    }

    .controls-divider {
        width: 1px;
        height: 20px;
        background: rgba(255, 255, 255, 0.12);
        margin: 0 4px;
    }
</style>
