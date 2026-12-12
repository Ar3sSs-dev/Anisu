<!--Anidesk player-->

<script>
    export let args;
    import {
        Original,
        ModeA,
        render,
        ModeBB,
        ModeB,
        DoG,
        BilateralMean,
        CNNM,
        CNNSoftM,
        CNNSoftVL,
        CNNVL,
        CNNUL,
        CNNx2M,
        CNNx2VL,
        DenoiseCNNx2VL,
        GANx3L,
        GANx4UUL,
        GANUUL,
        ModeAA,
        ModeCA,
        CNNx2UL,
        ModeC,
    } from "anime4k-webgpu";
    import { localStorageWritable } from "@babichjacob/svelte-localstorage";
    import PlayerGui from "../components/player/PlayerGUI.svelte";
    import { onMount, onDestroy } from "svelte";
    import utils from "../utils";
    import { aniskipService } from "../../lib/services/aniskip.service";
    import { prebufferService } from "../../lib/services/prebuffer.service";
    import { shikimori } from "../../lib/services/shikimori.service";
    import { watchParty, SYNC_DEADBAND_SEC } from "../../lib/services/watchParty.service";

    let wpStatus = "idle";
    let wpStatusDetail = "";
    let wpRoomId = null;
    let wpIsHost = false;
    let wpRttMs = 0;
    let isApplyingRemoteSync = false;
    const shikiSyncedPositions = new Set();

    watchParty.setStatusHandler((status, detail) => {
        wpStatus = status;
        wpStatusDetail = detail || "";
        wpRoomId = watchParty.roomId;
        wpIsHost = watchParty.isHost;
        if (status === "connected") {
            triggerSkipToast("Watch Party подключён");
        }
    });

    watchParty.setMetricsHandler(({ rttMs }) => {
        wpRttMs = rttMs;
    });

    watchParty.setSyncHandler(async (msg) => {
        if (!video) return;
        isApplyingRemoteSync = true;
        try {
            if (msg.episode != null && currentEpisode?.position !== msg.episode) {
                const targetEp = args.episodes?.find((x) => x.position == msg.episode);
                if (targetEp) {
                    currentEpisode = targetEp;
                    await playVideo(targetEp);
                }
            }
            const targetTime = Number(msg.compensatedTime ?? msg.time ?? 0);
            if (Number.isFinite(targetTime) && Math.abs(video.currentTime - targetTime) > SYNC_DEADBAND_SEC) {
                video.currentTime = targetTime;
            }
            if (msg.paused && !video.paused) {
                video.pause();
            } else if (!msg.paused && video.paused) {
                await video.play().catch((err) => console.warn("[WatchParty] Remote play blocked:", err));
            }
        } finally {
            setTimeout(() => {
                isApplyingRemoteSync = false;
            }, 220);
        }
    });

    function emitWatchPartySync(action) {
        if (isApplyingRemoteSync || wpStatus !== "connected" || !video) return;
        watchParty.sendSync(action, video.currentTime, video.paused, currentEpisode?.position ?? null);
    }

    async function syncShikimoriEpisode(episode) {
        if (!episode || shikiSyncedPositions.has(episode.position)) return;
        if (playerSettings?.enableShikimoriSync === false || playingSettings?.disableHistory || args.isOffline) return;
        if (!shikimori.isAuthenticated()) return;
        shikiSyncedPositions.add(episode.position);
        try {
            const res = await shikimori.syncEpisodeProgress(
                args?.release,
                episode.position,
                args?.release?.episodes_total_count || args?.episodes?.length || 0,
            );
            if (res?.success) {
                triggerSkipToast(`Shikimori: серия ${episode.position} отмечена`);
            }
        } catch (err) {
            console.warn("[Shikimori] Sync error:", err?.message || err);
        }
    }

    const upscaleModeMap = {
        0: DoG,
        1: BilateralMean,
        2: CNNM,
        3: CNNSoftM,
        4: CNNSoftVL,
        5: CNNVL,
        6: CNNUL,
        7: GANUUL,
        8: CNNx2M,
        9: CNNx2VL,
        10: DenoiseCNNx2VL,
        11: CNNx2UL,
        12: GANx3L,
        13: GANx4UUL,
        14: ModeA,
        15: ModeB,
        16: ModeC,
        17: ModeAA,
        18: ModeBB,
        19: ModeCA,
    };

    let currentTime,
        durationTime,
        upscaleSettings,
        playerSettings,
        playingSettings,
        volPercent,
        hasGPU = false;

    let defaultCanvasSize = {
        width: screen.width,
        height: screen.height,
    };

    let video,
        canvas,
        timePos,
        volControl,
        timeout,
        mainDiv,
        hls,
        currentEpisode,
        startTimestamp,
        videoAspect = 16 / 9;

    let progressPercent = 0, loadedPercent = 0;
    let seekTarget = 0;

    let sleepTimerInterval = null;
    let sleepTimerRemainingSeconds = 0;
    let currentSleepTimerSetting = null;

    let currentAniSkip = { op: null, ed: null };
    let hasSkippedOp = false;
    let hasSkippedEd = false;
    let skipToastText = "";
    let skipToastTimeout = null;

    function triggerSkipToast(text) {
        skipToastText = text;
        if (skipToastTimeout) clearTimeout(skipToastTimeout);
        skipToastTimeout = setTimeout(() => {
            skipToastText = "";
        }, 2800);
    }

    function updateSMTC(isPlaying = true) {
        if (!playerSettings?.enableSMTC) {
            if ('mediaSession' in navigator) {
                navigator.mediaSession.metadata = null;
                navigator.mediaSession.playbackState = "none";
            }
            return;
        }
        if (!('mediaSession' in navigator)) return;

        const ep = currentEpisode || args?.currentEpisode;
        const releaseTitle = (args?.release?.title_ru || args?.release?.title || "Аниме");
        const epTitle = ep?.name ? String(ep.name) : `Серия ${ep?.position || 1}`;
        const posterUrl = args?.release?.image_preview || args?.release?.image || "";

        try {
            navigator.mediaSession.metadata = new MediaMetadata({
                title: `${epTitle} — ${releaseTitle}`,
                artist: releaseTitle,
                album: "Anisu",
                artwork: posterUrl ? [{ src: posterUrl, sizes: '512x512', type: 'image/jpeg' }] : []
            });

            navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused";

            navigator.mediaSession.setActionHandler('play', () => {
                if (video && video.paused) video.play();
            });
            navigator.mediaSession.setActionHandler('pause', () => {
                if (video && !video.paused) video.pause();
            });
            navigator.mediaSession.setActionHandler('seekbackward', (details) => {
                const skipTime = details.seekOffset || 10;
                if (video) video.currentTime = Math.max(video.currentTime - skipTime, 0);
            });
            navigator.mediaSession.setActionHandler('seekforward', (details) => {
                const skipTime = details.seekOffset || 10;
                if (video) video.currentTime = Math.min(video.currentTime + skipTime, video.duration || 0);
            });
            navigator.mediaSession.setActionHandler('previoustrack', () => {
                let pIdx = args?.episodes?.findIndex((x) => x.position == (currentEpisode || args?.currentEpisode)?.position) - 1;
                if (pIdx >= 0 && args?.episodes?.[pIdx]) {
                    selectEpisode(args.episodes[pIdx]);
                }
            });
            navigator.mediaSession.setActionHandler('nexttrack', () => {
                let nIdx = args?.episodes?.findIndex((x) => x.position == (currentEpisode || args?.currentEpisode)?.position) + 1;
                if (nIdx >= 0 && nIdx < (args?.episodes?.length || 0)) {
                    selectEpisode(args.episodes[nIdx]);
                }
            });
        } catch (e) {
            console.warn("SMTC error:", e);
        }
    }

    async function takeScreenshot() {
        if (!video || !video.videoWidth || !video.videoHeight) {
            triggerSkipToast("Видеопоток ещё не готов ⚠️");
            return;
        }
        try {
            const canvas = document.createElement("canvas");
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL("image/png");

            const releaseTitle = (args?.release?.title_ru || args?.release?.title || "Screenshot");
            const ep = currentEpisode || args?.currentEpisode;
            const titleFull = `${releaseTitle}_ep${ep?.position || 1}`;

            if (window.playerApi?.saveScreenshot) {
                const res = await window.playerApi.saveScreenshot(dataUrl, titleFull);
                if (res?.success) {
                    triggerSkipToast("Кадр скопирован в буфер и сохранён 📸");
                } else {
                    triggerSkipToast("Ошибка сохранения скриншота ⚠️");
                }
            }
        } catch (err) {
            console.error("Screenshot error:", err);
            triggerSkipToast("Ошибка создания кадра ⚠️");
        }
    }

    let isRecordingGif = false;
    let gifSecondsElapsed = 0;
    let gifInterval = null;
    let gifFrames = [];

    function stopGifRecordingAndSave() {
        if (!isRecordingGif) return;
        clearInterval(gifInterval);
        gifInterval = null;
        isRecordingGif = false;

        if (gifFrames.length < 5) {
            triggerSkipToast("Запись GIF отменена (слишком короткая) ⚠️");
            gifFrames = [];
            return;
        }

        const framesToSend = [...gifFrames];
        gifFrames = [];

        triggerSkipToast("🎞️ Кодирование GIF-анимации...");

        const releaseTitle = (args?.release?.title_ru || args?.release?.title || "Animation");
        const ep = currentEpisode || args?.currentEpisode;
        const titleFull = `${releaseTitle}_ep${ep?.position || 1}`;

        if (window.playerApi?.generateGif) {
            window.playerApi.generateGif(framesToSend, titleFull).then((res) => {
                if (res?.success) {
                    triggerSkipToast("GIF сохранён в Изображения и скопирован в буфер 🎞️");
                } else {
                    triggerSkipToast("Ошибка создания GIF ⚠️");
                    console.error("GIF error:", res?.error);
                }
            }).catch((err) => {
                console.error("GIF generation error:", err);
                triggerSkipToast("Ошибка создания GIF ⚠️");
            });
        }
    }

    function toggleGifRecording() {
        if (isRecordingGif) {
            stopGifRecordingAndSave();
            return;
        }

        if (!video || !video.videoWidth || !video.videoHeight) {
            triggerSkipToast("Видеопоток ещё не готов ⚠️");
            return;
        }

        isRecordingGif = true;
        gifSecondsElapsed = 0;
        gifFrames = [];

        const targetWidth = Math.min(640, video.videoWidth);
        const targetHeight = Math.round((targetWidth / video.videoWidth) * video.videoHeight);

        const canvas = document.createElement("canvas");
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext("2d");

        gifInterval = setInterval(() => {
            if (!isRecordingGif || !video || video.paused || video.ended) return;

            try {
                ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
                const frameData = canvas.toDataURL("image/jpeg", 0.82);
                gifFrames.push(frameData);

                gifSecondsElapsed += 0.1;
                if (gifSecondsElapsed >= 5.0 || gifFrames.length >= 50) {
                    stopGifRecordingAndSave();
                }
            } catch (err) {
                console.error("Frame capture error:", err);
                stopGifRecordingAndSave();
            }
        }, 100);
    }

    function updatePlayerDiscordRpc(isPlaying = true) {
        if (args?.isOffline || !args?.release) return;
        const ep = currentEpisode || args?.currentEpisode;
        const releaseTitle = (args.release.title_ru || args.release.title || "Аниме").slice(0, 127);
        const epTitle = ep?.name ? String(ep.name).slice(0, 127) : "Серия";

        const activity = {
            type: 3,
            state: isPlaying ? epTitle : `${epTitle} (Пауза)`,
            details: releaseTitle,
            largeImageKey: "anidesk-transparent",
            largeImageText: "Anisu - Anixart Client",
            instance: true,
            buttons: [
                {
                    label: "Открыть релиз",
                    url: `https://anixart.app/release/${args.release.id}`,
                },
                {
                    label: "О клиенте",
                    url: "https://github.com/Ar3sSs-dev/re-AniDesk",
                },
            ],
        };

        if (isPlaying && video) {
            const now = Date.now();
            const ct = Number(video.currentTime) || 0;
            const start = Math.floor(now - ct * 1000);
            if (Number.isFinite(start) && start > 0) {
                activity.startTimestamp = start;
            }
            const dur = Number(video.duration);
            if (Number.isFinite(dur) && dur > ct && dur > 0) {
                const end = Math.floor(now + (dur - ct) * 1000);
                if (Number.isFinite(end) && end > start) {
                    activity.endTimestamp = end;
                }
            }
        }

        discordRPC.setActivity(activity);
    }

    async function loadAniSkip(rel, ep) {
        currentAniSkip = { op: null, ed: null };
        hasSkippedOp = false;
        hasSkippedEd = false;
        if (!rel || !ep) return;
        try {
            const epNum = ep.position;
            const duration = (video && video.duration) ? video.duration : 0;
            const res = await aniskipService.getEpisodeSkips(rel, epNum, duration);
            if (res) {
                currentAniSkip = res;
            }
        } catch (e) {
            console.warn("[AniSkip] Error fetching skip times:", e);
        }
    }

    function getSkipIntervals(ep, argsData) {
        const intervals = [];
        const sources = [ep, argsData?.currentEpisode, argsData].filter(Boolean);

        for (const src of sources) {
            if (Array.isArray(src.skips)) {
                for (const item of src.skips) {
                    if (item && typeof item === 'object') {
                        const start = item.start ?? item.start_time ?? item[0];
                        const end = item.end ?? item.end_time ?? item[1];
                        if (typeof start === 'number' && typeof end === 'number' && end > start) {
                            intervals.push({ start, end });
                        }
                    }
                }
            }
            const op = src.opening || src.op;
            if (op) {
                if (Array.isArray(op) && op.length >= 2 && typeof op[0] === 'number' && typeof op[1] === 'number') {
                    if (op[1] > op[0]) intervals.push({ start: op[0], end: op[1] });
                } else if (typeof op === 'object') {
                    const start = op.start ?? op.start_time;
                    const end = op.end ?? op.end_time;
                    if (typeof start === 'number' && typeof end === 'number' && end > start) {
                        intervals.push({ start, end });
                    }
                }
            }
            const ed = src.ending || src.ed;
            if (ed) {
                if (Array.isArray(ed) && ed.length >= 2 && typeof ed[0] === 'number' && typeof ed[1] === 'number') {
                    if (ed[1] > ed[0]) intervals.push({ start: ed[0], end: ed[1] });
                } else if (typeof ed === 'object') {
                    const start = ed.start ?? ed.start_time;
                    const end = ed.end ?? ed.end_time;
                    if (typeof start === 'number' && typeof end === 'number' && end > start) {
                        intervals.push({ start, end });
                    }
                }
            }
            const opStart = src.op_start ?? src.opStart;
            const opEnd = src.op_end ?? src.opEnd;
            if (typeof opStart === 'number' && typeof opEnd === 'number' && opEnd > opStart) {
                intervals.push({ start: opStart, end: opEnd });
            }
            const edStart = src.ed_start ?? src.edStart;
            const edEnd = src.ed_end ?? src.edEnd;
            if (typeof edStart === 'number' && typeof edEnd === 'number' && edEnd > edStart) {
                intervals.push({ start: edStart, end: edEnd });
            }
        }
        return intervals;
    }

    function updateSleepTimer(settingValue) {
        const timerVal = Number(settingValue) || 0;
        if (timerVal === currentSleepTimerSetting) return;
        currentSleepTimerSetting = timerVal;

        if (sleepTimerInterval) {
            clearInterval(sleepTimerInterval);
            sleepTimerInterval = null;
        }

        if (timerVal > 0) {
            sleepTimerRemainingSeconds = timerVal * 60;
            sleepTimerInterval = setInterval(() => {
                if (sleepTimerRemainingSeconds > 0) {
                    sleepTimerRemainingSeconds -= 1;
                    if (sleepTimerRemainingSeconds <= 0) {
                        if (video && typeof video.pause === 'function') {
                            video.pause();
                        }
                        playerSettings.sleepTimer = 0;
                        currentSleepTimerSetting = 0;
                        playerSettingsRaw.set({ ...playerSettings });
                        if (sleepTimerInterval) {
                            clearInterval(sleepTimerInterval);
                            sleepTimerInterval = null;
                        }
                    }
                }
            }, 1000);
        }
    }

    $: if (playerSettings) {
        updateSleepTimer(playerSettings.sleepTimer);
    }

    let isHidden, isPaused, isTimePosClick, isFullscreen;
    let pressedKeys = new Set();

    const playerSettingsRaw = localStorageWritable(
        "playerSettings",
        utils.playerDefaultSettings,
    );

    playerSettingsRaw.subscribe((value) => {
        playerSettings = value;
    });

    const playingSettingsRaw = localStorageWritable(
        "playingSettings",
        utils.playingDefaultSettings,
    );

    playingSettingsRaw.subscribe((value) => {
        playingSettings = value;
    });

    const upscaleSettingsRaw = localStorageWritable(
        "upscaleSettings",
        utils.upscaleDefaultSettings,
    );

    upscaleSettingsRaw.subscribe((value) => {
        upscaleSettings = value;
    });

    let savedTimes;
    const savedTimesRaw = localStorageWritable(
        "savedVideoTimes",
        {},
    );

    savedTimesRaw.subscribe((value) => {
        savedTimes = value;
    });

    let upscaleEnabled = upscaleSettings.enabled;
    let isUpscaleRunning = false;
    let activeUpscaleSession = null;

    function stopUpscale() {
        if (activeUpscaleSession) {
            activeUpscaleSession.active = false;
            if (activeUpscaleSession.frameCallbackId && video && typeof video.cancelVideoFrameCallback === 'function') {
                try { video.cancelVideoFrameCallback(activeUpscaleSession.frameCallbackId); } catch (_) {}
            }
            if (activeUpscaleSession.device) {
                try { activeUpscaleSession.device.destroy(); } catch (_) {}
            }
            activeUpscaleSession = null;
        }
        isUpscaleRunning = false;
    }

    $: isOfflineMode = Boolean(
        args?.isOffline ||
        (args?.src && (args.src.startsWith('anisu-offline://') || args.src.startsWith('anidesk-offline://'))) ||
        (currentEpisode?.url && (currentEpisode.url.startsWith('anisu-offline://') || currentEpisode.url.startsWith('anidesk-offline://')))
    );

    $: isUpscaleActive = Boolean(upscaleEnabled) && Boolean(hasGPU) && Boolean(isUpscaleRunning);

    async function changeUpscale(enabled) {
        upscaleEnabled = enabled;
        if (enabled) {
            await renderUpscale();
        } else {
            stopUpscale();
        }
    }

    $: currentAspectClass = (() => {
        const val = playerSettings?.defaultAspectRatio || "original";
        if (val === "fit" || val === "stretch") return "aspect-stretch";
        if (val === "16-9" || val === "16:9") return "aspect-16-9";
        if (val === "4-3" || val === "4:3") return "aspect-4-3";
        if (val === "cover") return "aspect-cover";
        return "aspect-original";
    })();

    function changeAspectRatio(aspect) {
        if (!playerSettings) playerSettings = { ...utils.playerDefaultSettings };
        playerSettings.defaultAspectRatio = aspect;
        playerSettingsRaw.set({ ...playerSettings });
    }

    let loading = true;

    function hideOnIdle() {
        if (timeout) {
            clearTimeout(timeout);
        }

        timeout = setTimeout(() => {
            if (!isHidden) {
                isHidden = true;
            }
        }, playerSettings.timeHideInterface);

        if (isHidden) {
            isHidden = false;
        }
    }

    function handleResize(event) {
        isFullscreen = window.innerHeight === screen.height;
    }

    document.addEventListener("mousemove", hideOnIdle);

    window.addEventListener("resize", handleResize);

    onMount(async () => {
        hasGPU = await utils.checkGPUSupport().catch(() => false);
        init();
    });

    onDestroy(() => {
        // Сохранение времени ПЕРЕД сбросом видео
        let ep = currentEpisode || args?.currentEpisode;
        if (playerSettings.rememberTime && video && ep && !video.ended && video.duration - video.currentTime > 10) {
            const timeKey = `${args?.release?.id}_${ep.position}`;
            if (args?.release?.id) {
                savedTimes[timeKey] = video.currentTime;
                savedTimesRaw.set({ ...savedTimes });
            }
        }

        if (video) {
            video.pause();
            video.removeAttribute('src');
            video.load();
            video.onpause = null;
            video.onplay = null;
            video.onseeked = null;
            video.ontimeupdate = null;
            video.onloadedmetadata = null;
            video.onwaiting = null;
            video.onplaying = null;
            video = null;
        }
        if (hls) {
            hls.detachMedia();
            hls.destroy();
            hls = null;
        }
        if (sleepTimerInterval) {
            clearInterval(sleepTimerInterval);
            sleepTimerInterval = null;
        }
        if (gifInterval) {
            clearInterval(gifInterval);
            gifInterval = null;
        }
        document.removeEventListener("mousemove", hideOnIdle);
        window.removeEventListener("resize", handleResize);
        window.onwheel = null;
        window.onkeydown = null;
        window.onkeyup = null;
        window.onblur = null;

        if ('mediaSession' in navigator) {
            navigator.mediaSession.metadata = null;
            navigator.mediaSession.playbackState = "none";
        }

        if (volControl) volControl.oninput = null;
        clearTimeout(timeout);
        if (skipToastTimeout) clearTimeout(skipToastTimeout);
        watchParty.leaveRoom();
        prebufferService.clear();
        stopUpscale();
    });

    function resolveEpisodeSource(episode) {
        let source = episode?.source;
        if (!source && args.source && typeof args.source === "object") {
            source = args.source;
        }
        if (!source && args.episodes?.[0]?.source) {
            source = args.episodes[0].source;
        }
        if (typeof source === "number") {
            const found = args.episodes?.find((x) => x.source && (x.source["@id"] == source || x.source.id == source));
            source = found ? found.source : null;
        }
        return source;
    }

    async function resolveEpisodeStreams(episode) {
        const source = resolveEpisodeSource(episode);
        if (!source) return null;

        let avaliableQuality;
        switch (source.name) {
            case "Kodik": {
                const aQ = {};
                const kLinks = await window.mediaParser.kodik(episode.url);
                for (const [key, value] of Object.entries(kLinks)) {
                    aQ[key] = { src: value[0].src };
                }
                avaliableQuality = aQ;
                break;
            }
            case "Liberty":
            case "Libria":
                await utils.fallback(async () => {
                    avaliableQuality = await window.mediaParser.libria(episode.url);
                    return true;
                }, 3);
                break;
            case "Sibnet":
                await utils.fallback(async () => {
                    const parsed = await Sibnet.Parse(episode.url);
                    if (!parsed) return false;
                    avaliableQuality = { "720": { src: parsed } };
                    return true;
                }, 3);
                break;
        }

        if (!avaliableQuality) throw new Error("No video quality links resolved");
        const qualityKeys = Object.keys(avaliableQuality);
        let selectedQuality = String(playingSettings.defaultQuality);
        if (!avaliableQuality[selectedQuality]?.src) {
            selectedQuality = avaliableQuality["720"]?.src ? "720" : (qualityKeys.length > 0 ? qualityKeys[qualityKeys.length - 1] : null);
        }

        const url = selectedQuality ? avaliableQuality[selectedQuality]?.src : null;
        if (!url) throw new Error("No valid quality URL found");

        const link = `${URL.canParse(url) ? url : `https:${url}`}`;
        return { avaliableQuality, selectedQuality, link, source };
    }

    async function playVideo(episode) {
        stopUpscale();
        prebufferService.cancel();
        loadAniSkip(args?.release, episode);
        try {
            // For offline episodes use src directly, skip HLS
            if (args.isOffline || (episode.url && (episode.url.startsWith('anisu-offline://') || episode.url.startsWith('anidesk-offline://')))) {
                stopUpscale();
                const src = episode.url || args.src;
                video.src = src;
                args.src = src;
                args.avaliableQuality = { "720": { src } };
                if (playerSettings.rememberTime) {
                    const timeKey = `${args.release.id}_${episode.position}`;
                    if (savedTimes && savedTimes[timeKey]) {
                        seekTarget = savedTimes[timeKey];
                    } else {
                        seekTarget = 0;
                    }
                }
                await video.play();
                if (upscaleEnabled && hasGPU) await renderUpscale();
                return;
            }

            let resolved = prebufferService.getResolvedEpisode(args?.release?.id, episode.position);
            if (!resolved) {
                resolved = await resolveEpisodeStreams(episode);
                if (!resolved) {
                    console.error("Episode source not found in episodes list");
                    loading = false;
                    return;
                }
                prebufferService.setResolvedEpisode(args?.release?.id, episode.position, resolved);
            }

            const { avaliableQuality, selectedQuality, link, source } = resolved;
            args.avaliableQuality = avaliableQuality;
            args.currentQuality = selectedQuality;

            loadedPercent = 0;
            if (Hls.isSupported() && !new URL(link).pathname.endsWith(".mp4")) {
                if (hls) {
                    hls.detachMedia();
                    hls.destroy();
                }

                hls = new Hls();

                hls.loadSource(link);
                hls.attachMedia(video);
            } else {
                video.src = link;
            }

            args.src = link;

            if (playerSettings.rememberTime) {
                const timeKey = `${args.release.id}_${episode.position}`;
                if (savedTimes[timeKey]) {
                    seekTarget = savedTimes[timeKey];
                } else {
                    seekTarget = 0;
                }
            }

            await video.play();

            if (upscaleEnabled && typeof avaliableGPU !== 'undefined' && avaliableGPU) await renderUpscale();

            if (!playingSettings.disableHistory && !args.isOffline) {
                anixApi.release.markEpisodeAsWatched(
                    args.release.id,
                    args.episodes[0].source.id,
                    currentEpisode.position,
                );
                anixApi.release.addToHistory(
                    args.release.id,
                    args.episodes[0].source.id,
                    currentEpisode.position,
                );
            }

            if (source) {
                analytics.trackEvent("play_anime", {
                    source: source.name || "Unknown",
                    name: episode.name,
                    releaseTitle: args.release.title_ru,
                    dubber: source.type?.name || "Unknown",
                });
            }

            startTimestamp = Date.now();
        } catch (e) {
            console.error("Error in playVideo:", e);
            loading = false;
        }
    }

    async function renderUpscale() {
        if (!hasGPU || !upscaleEnabled) {
            stopUpscale();
            return;
        }
        stopUpscale();

        if (!canvas || !video) {
            return;
        }

        if (!video.videoWidth || !video.videoHeight) {
            await new Promise((resolve) => {
                if (video.videoWidth && video.videoHeight) return resolve();
                video.addEventListener('loadedmetadata', resolve, { once: true });
                setTimeout(resolve, 800);
            });
        }

        if (!video.videoWidth || !video.videoHeight) {
            console.warn("[Anime4K] Video dimensions not ready, fallback to native video");
            return;
        }

        const session = { active: true, frameCallbackId: null, device: null };
        activeUpscaleSession = session;

        try {
            const width = video.videoWidth;
            const height = video.videoHeight;
            const adapter = await navigator.gpu.requestAdapter();
            if (!adapter || !session.active) return;

            const device = await adapter.requestDevice();
            if (!session.active) {
                try { device.destroy(); } catch (_) {}
                return;
            }
            session.device = device;

            const context = canvas.getContext("webgpu");
            if (!context) {
                stopUpscale();
                return;
            }
            const format = navigator.gpu.getPreferredCanvasFormat();
            context.configure({ device, format, alphaMode: "premultiplied" });

            const inputTexture = device.createTexture({
                size: [width, height, 1],
                format: "rgba16float",
                usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT
            });

            const nativeDimensions = { width, height };
            const targetDimensions = { width: defaultCanvasSize.width, height: defaultCanvasSize.height };

            const ModeClass = upscaleModeMap[upscaleSettings.mode] || CNNx2UL;
            const pipelines = [
                upscaleEnabled
                    ? new ModeClass({ device, inputTexture, nativeDimensions, targetDimensions })
                    : new Original({ device, inputTexture, nativeDimensions, targetDimensions })
            ];

            const vertexShaderWGSL = `
                struct VertexOutput {
                    @builtin(position) Position : vec4<f32>,
                    @location(0) fragUV : vec2<f32>,
                }
                @vertex
                fn vert_main(@builtin(vertex_index) VertexIndex : u32) -> VertexOutput {
                    const pos = array(
                        vec2( 1.0,  1.0), vec2( 1.0, -1.0), vec2(-1.0, -1.0),
                        vec2( 1.0,  1.0), vec2(-1.0, -1.0), vec2(-1.0,  1.0),
                    );
                    const uv = array(
                        vec2(1.0, 0.0), vec2(1.0, 1.0), vec2(0.0, 1.0),
                        vec2(1.0, 0.0), vec2(0.0, 1.0), vec2(0.0, 0.0),
                    );
                    var output : VertexOutput;
                    output.Position = vec4(pos[VertexIndex], 0.0, 1.0);
                    output.fragUV = uv[VertexIndex];
                    return output;
                }
            `;

            const fragmentShaderWGSL = `
                @group(0) @binding(1) var mySampler: sampler;
                @group(0) @binding(2) var myTexture: texture_2d<f32>;
                @fragment
                fn main(@location(0) fragUV : vec2f) -> @location(0) vec4f {
                    return textureSampleBaseClampToEdge(myTexture, mySampler, fragUV);
                }
            `;

            const bindGroupLayout = device.createBindGroupLayout({
                label: "Render Bind Group Layout",
                entries: [
                    { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
                    { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: {} }
                ]
            });

            const pipelineLayout = device.createPipelineLayout({
                label: "Render Pipeline Layout",
                bindGroupLayouts: [bindGroupLayout]
            });

            const renderPipeline = device.createRenderPipeline({
                layout: pipelineLayout,
                vertex: {
                    module: device.createShaderModule({ code: vertexShaderWGSL }),
                    entryPoint: "vert_main"
                },
                fragment: {
                    module: device.createShaderModule({ code: fragmentShaderWGSL }),
                    entryPoint: "main",
                    targets: [{ format }]
                },
                primitive: { topology: "triangle-list" }
            });

            const sampler = device.createSampler({ magFilter: "linear", minFilter: "linear" });
            const bindGroup = device.createBindGroup({
                layout: bindGroupLayout,
                entries: [
                    { binding: 1, resource: sampler },
                    { binding: 2, resource: pipelines[pipelines.length - 1].getOutputTexture().createView() }
                ]
            });

            function frameLoop() {
                if (!session.active) return;
                if (!video || video.paused || video.ended) {
                    if (session.active && video && typeof video.requestVideoFrameCallback === 'function') {
                        session.frameCallbackId = video.requestVideoFrameCallback(frameLoop);
                    }
                    return;
                }

                try {
                    device.queue.copyExternalImageToTexture({ source: video }, { texture: inputTexture }, [width, height]);
                    const commandEncoder = device.createCommandEncoder();
                    pipelines.forEach((p) => p.pass(commandEncoder));
                    const renderPass = commandEncoder.beginRenderPass({
                        colorAttachments: [{
                            view: context.getCurrentTexture().createView(),
                            clearValue: { r: 0, g: 0, b: 0, a: 1 },
                            loadOp: "clear",
                            storeOp: "store"
                        }]
                    });
                    renderPass.setPipeline(renderPipeline);
                    renderPass.setBindGroup(0, bindGroup);
                    renderPass.draw(6);
                    renderPass.end();
                    device.queue.submit([commandEncoder.finish()]);
                } catch (err) {
                    console.warn("[Anime4K] Error during frame render, falling back to native video:", err);
                    stopUpscale();
                    return;
                }

                if (session.active && video && typeof video.requestVideoFrameCallback === 'function') {
                    session.frameCallbackId = video.requestVideoFrameCallback(frameLoop);
                }
            }

            if (typeof video.requestVideoFrameCallback === 'function') {
                session.frameCallbackId = video.requestVideoFrameCallback(frameLoop);
                isUpscaleRunning = true;
            } else {
                console.warn("[Anime4K] requestVideoFrameCallback is not supported in this environment");
                stopUpscale();
            }
        } catch (e) {
            console.error("[Anime4K] Init failed, falling back to native video:", e);
            stopUpscale();
        }
    }

    async function changeQuality(quality) {
        stopUpscale();
        const qualitySrc = args.avaliableQuality[String(quality)]?.src;
        if (!qualitySrc) return;

        const url = URL.canParse(qualitySrc)
            ? qualitySrc
            : `https:${qualitySrc}`;

        loadedPercent = 0;
        if (Hls.isSupported()) {
            const currentTime = video.currentTime;
            const isPausedNow = video.paused;

            if (hls) {
                hls.detachMedia();
                hls.destroy();
            }

            hls = new Hls();

            hls.loadSource(url);
            hls.attachMedia(video);

            hls.on(Hls.Events.MANIFEST_PARSED, () => {
                video.currentTime = currentTime;
                if (!isPausedNow) {
                    video.play();
                }
            });
        } else {
            video.src = url;
            video.play();
        }

        if (upscaleEnabled && hasGPU) await renderUpscale();

        args.src = url;
        args.currentQuality = quality;
    }

    async function init() {
        mainDiv = await waitForElm(".anidesk-player");
        video = await waitForElm(".player-video");

        currentEpisode = args.currentEpisode;

        video.volume = playerSettings.saveUserVolume.enabled
            ? (playerSettings.saveUserVolume.lastValue ??
              playerSettings.defaultVolume / 100)
            : playerSettings.defaultVolume / 100;

        volControl = await waitForElm("#volume-position");

        volControl.value = video.volume;
        volPercent = video.volume * 100;

        volControl.oninput = () => {
            video.volume = volControl.value;

            if (playerSettings.saveUserVolume.enabled) {
                playerSettings.saveUserVolume.lastValue = volControl.value;
                playerSettingsRaw.set({ ...playerSettings });
            }
        };

        video.onloadedmetadata = () => {
            loading = false;
            durationTime = utils.returnFormatedTime(video.duration);
            if (video.videoWidth && video.videoHeight) {
                videoAspect = video.videoWidth / video.videoHeight;
            }
            if (seekTarget > 0) {
                video.currentTime = seekTarget;
                seekTarget = 0;
            }
            if (video && !video.paused) {
                updatePlayerDiscordRpc(true);
            updateSMTC(true);
                updateSMTC(true);
            }
        };

        video.onwaiting = () => {
            loading = true;
        };

        video.onplaying = () => {
            loading = false;
        };

        window.onwheel = (e) => {
            switch (true) {
                case e.deltaY > 0 && volControl.value > 0:
                    volControl.value = volControl.value - 0.05;
                    video.volume -= 0.05;
                    volPercent = video.volume * 100;
                    break;

                case e.deltaY < 0 && volControl.value < 1:
                    volControl.value = parseFloat(volControl.value) + 0.05;
                    video.volume += 0.05;
                    volPercent = video.volume * 100;
                    break;
            }
        };

        window.onkeydown = (e) => {
            if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) || document.activeElement?.isContentEditable) return;

            // 4K Screenshot: Shift + S / Shift + Ы
            if (playerSettings?.enableScreenshot && (e.code === "KeyS" || e.key === "S" || e.key === "s" || e.key === "Ы" || e.key === "ы") && e.shiftKey && !e.ctrlKey && !e.altKey) {
                e.preventDefault();
                e.stopPropagation();
                takeScreenshot();
                return;
            }

            // GIF-мейкер: Shift + G / Shift + П
            if (playerSettings?.enableGifMaker && (e.code === "KeyG" || e.key === "G" || e.key === "g" || e.key === "П" || e.key === "п") && e.shiftKey && !e.ctrlKey && !e.altKey) {
                e.preventDefault();
                e.stopPropagation();
                toggleGifRecording();
                return;
            }

            pressedKeys.add(e.code);

            for (const [action, keys] of Object.entries(
                playerSettings.hotkeys,
            )) {
                if (keys.length !== pressedKeys.size) continue;

                if (keys.every((key) => pressedKeys.has(key))) {
                    switch (action) {
                        case "hotkeyPlayPause":
                            isPaused ? video.play() : video.pause();
                            break;

                        case "hotkeyMute":
                            video.muted = !video.muted;
                            break;

                        case "hotkeyFullscreen":
                            isFullscreen
                                ? elecWindow.exitFullscreen()
                                : elecWindow.enterFullscreen();
                            break;

                        case "hotkeyForward":
                            video.currentTime += 10;
                            break;

                        case "hotkeyBackward":
                            video.currentTime -= 10;
                            break;

                        case "hotkeySkipOpening":
                            if (currentAniSkip?.op?.end && video.currentTime < currentAniSkip.op.end) {
                                video.currentTime = currentAniSkip.op.end;
                                triggerSkipToast("Пропущен опенинг");
                            } else {
                                video.currentTime += 85;
                            }
                            break;

                        case "hotkeyNextEpisode":
                            let e =
                                args.episodes[
                                    args.episodes.findIndex(
                                        (x) =>
                                            x.position ==
                                            currentEpisode.position,
                                    ) + 1
                                ];

                            if (e) {
                                currentEpisode = e;
                                playVideo(currentEpisode);
                            }
                            break;

                        case "hotkeyPrevEpisode":
                            let p =
                                args.episodes[
                                    args.episodes.findIndex(
                                        (x) =>
                                            x.position ==
                                            currentEpisode.position,
                                    ) - 1
                                ];

                            if (p) {
                                currentEpisode = p;
                                playVideo(currentEpisode);
                            }
                            break;
                    }

                    pressedKeys.clear();
                    break;
                }
            }

            switch (e.code) {
                case "Escape":
                    if (isFullscreen) {
                        elecWindow.exitFullscreen();
                    }
                    if (args.isOffline) {
                        updateViewportComponent(13); // back to Offline page
                    } else {
                        updateViewportComponent(8, { id: args.release.id });
                    }
                    break;
            }
        };

        window.onkeyup = (e) => {
            pressedKeys.delete(e.code);
        };

        window.onblur = () => {
            pressedKeys.clear();
        }

        durationTime = "00:00";
        startTimestamp = Date.now();

        video.onpause = () => {
            isPaused = true;
            loading = false;

            let ep = currentEpisode || args.currentEpisode;
            if (playerSettings.rememberTime && ep && video.duration - video.currentTime > 10) {
                const timeKey = `${args.release.id}_${ep.position}`;
                savedTimes[timeKey] = video.currentTime;
                savedTimesRaw.set({ ...savedTimes });
            }

            updatePlayerDiscordRpc(false);
            updateSMTC(false);
            emitWatchPartySync("pause");
        };

        video.onplay = () => {
            isPaused = false;
            loading = false;
            startTimestamp = Date.now();
            updatePlayerDiscordRpc(true);
            emitWatchPartySync("play");
        };

        video.onseeked = () => {
            emitWatchPartySync("seek");
        };



        video.onended = async () => {
            let ep = currentEpisode || args.currentEpisode;
            if (playerSettings.rememberTime && ep) {
                const timeKey = `${args.release.id}_${ep.position}`;
                if (savedTimes[timeKey]) {
                    delete savedTimes[timeKey];
                    savedTimesRaw.set({ ...savedTimes });
                }
            }

            if (playerSettings.autoplayEpisode) {
                const nextEp = args.episodes.find(
                    (x) => x.position == (ep?.position ?? -1) + 1,
                );

                if (nextEp) {
                    currentEpisode = nextEp;
                    await playVideo(currentEpisode);
                }
            }
        };

        video.onerror = () => {
            loading = false;
            console.error('Video load error:', video.error?.message);
        };

        video.ontimeupdate = () => {
            currentTime = utils.returnFormatedTime(video.currentTime);
            progressPercent = (video.currentTime / video.duration) * 100;

            const canSkip = video && !video.paused && !video.seeking;
            const ct = video.currentTime;

            // 1. Автопропуск опенингов AniSkip
            if (canSkip && playerSettings?.autoSkipOpening !== false && currentAniSkip?.op && !hasSkippedOp) {
                if (ct >= currentAniSkip.op.start && ct < currentAniSkip.op.end - 0.3) {
                    hasSkippedOp = true;
                    video.currentTime = currentAniSkip.op.end;
                    triggerSkipToast("Пропущен опенинг");
                    return;
                }
            }

            // 2. Автопропуск эндингов AniSkip
            if (canSkip && playerSettings?.autoSkipEnding !== false && currentAniSkip?.ed && !hasSkippedEd) {
                if (ct >= currentAniSkip.ed.start && ct < currentAniSkip.ed.end - 0.3) {
                    hasSkippedEd = true;
                    video.currentTime = currentAniSkip.ed.end;
                    triggerSkipToast("Пропущен эндинг");
                    return;
                }
            }

            // 3. Фоллбэк для старых встроенных интервалов (если есть)
            if (canSkip && (playerSettings?.aniSkipEnabled ?? true)) {
                const ep = currentEpisode || args?.currentEpisode;
                const intervals = getSkipIntervals(ep, args);
                for (const interval of intervals) {
                    if (ct >= interval.start && ct < interval.end - 0.2) {
                        video.currentTime = interval.end;
                        break;
                    }
                }
            }

            // 4. Instant Pre-Buffering следующей серии (при >= 70%)
            const epNow = currentEpisode || args?.currentEpisode;
            const ratio = video.duration > 30 ? (ct / video.duration) : 0;
            if ((playerSettings?.enableNextEpisodePrebuffer ?? true) && !args.isOffline && ratio >= 0.70 && epNow) {
                const nextEp = args.episodes?.find((x) => x.position == epNow.position + 1);
                if (nextEp && !prebufferService.hasPrebuffered(args?.release?.id, nextEp.position)) {
                    prebufferService.startPrebuffer(args?.release?.id, nextEp, resolveEpisodeStreams);
                }
            }

            // 5. Автосинхронизация Shikimori (при >= 75%)
            if (ratio >= 0.75 && epNow) {
                syncShikimoriEpisode(epNow);
            }
        };

        video.onprogress = () => {
            if (video.duration && video.buffered.length > 0) {
                let bufferedEnd = 0;
                const ct = video.currentTime;
                for (let i = 0; i < video.buffered.length; i++) {
                    if (video.buffered.start(i) <= ct && ct <= video.buffered.end(i)) {
                        bufferedEnd = video.buffered.end(i);
                        break;
                    }
                }
                loadedPercent = (bufferedEnd / video.duration) * 100;
            }
        };

        let source;
        if (!args.isOffline) {
            source = args.currentEpisode.source;
            if (typeof source === "number") {
                const found = args.episodes.find(
                    (x) => x.source && (x.source["@id"] == source || x.source.id == source)
                );
                source = found ? found.source : null;
            }
        }

        if (!args.isOffline && source) {
            analytics.trackEvent("play_anime", {
                source: source.name || "Unknown",
                name: args.currentEpisode.name,
                releaseTitle: args.release.title_ru,
                dubber: source.type?.name || "Unknown",
            });
        }

        // If src is already provided, load it, otherwise fetch dynamically
        loadAniSkip(args?.release, currentEpisode);

        if (args.src) {
            if (args.isOffline || args.src.startsWith('anisu-offline://') || args.src.startsWith('anidesk-offline://')) {
                video.src = args.src;
            } else if (Hls.isSupported() && !new URL(args.src).pathname.endsWith(".mp4")) {
                hls = new Hls();
                hls.loadSource(args.src);
                hls.attachMedia(video);
            } else {
                video.src = args.src;
            }

            if (playerSettings.rememberTime) {
                const timeKey = `${args.release.id}_${args.currentEpisode.position}`;
                if (savedTimes[timeKey]) {
                    seekTarget = savedTimes[timeKey];
                } else {
                    seekTarget = 0;
                }
            }

            try {
                await video.play();
            } catch (e) {
                console.error("Failed to play video automatically", e);
            }

            if (!isOfflineMode && upscaleEnabled && hasGPU) {
                try { await renderUpscale(); } catch (e) { console.error('Upscale error:', e); }
            }

            if (!playingSettings.disableHistory && !args.isOffline) {
                anixApi.release.markEpisodeAsWatched(
                    args.release.id,
                    args.episodes[0].source.id,
                    currentEpisode.position,
                );
                anixApi.release.addToHistory(
                    args.release.id,
                    args.episodes[0].source.id,
                    currentEpisode.position,
                );
            }
        } else {
            // Fetch dynamically on first load
            try {
                await playVideo(currentEpisode);
            } catch (e) {
                console.error("Failed to load video on init", e);
                loading = false;
            }
        }
    }


</script>

<div class="anisu-player anidesk-player full" style="--video-aspect: {videoAspect};">
    <PlayerGui
        {playVideo}
        {args}
        {isHidden}
        {isFullscreen}
        {isPaused}
        {video}
        {progressPercent}
        {loadedPercent}
        {currentTime}
        {durationTime}
        bind:cEpisode={currentEpisode}
        transparentPercent={playerSettings.opacityInterface}
        {changeQuality}
        {changeUpscale}
        {upscaleEnabled}
        {changeAspectRatio}
        aspectRatio={utils.aspectRatioValues.find(
            (x) => x.value == playerSettings.defaultAspectRatio,
        )?.label ?? (playerSettings.defaultAspectRatio === 'fit' ? 'Растянуть' : (playerSettings.defaultAspectRatio === '16-9' ? '16:9' : (playerSettings.defaultAspectRatio === '4-3' ? '4:3' : 'Оригинальное')))}
        bind:volumePercent={volPercent}
        avaliableGPU={hasGPU}
        {currentAniSkip}
        {wpStatus}
        {wpStatusDetail}
        {wpRoomId}
        {wpIsHost}
        {wpRttMs}
        onForceSync={() => emitWatchPartySync("heartbeat")}
    />

    <span class:hide={!loading} class="loader"></span>

    {#if skipToastText}
        <div class="skip-toast-badge">
            <span class="skip-toast-icon">⚡</span>
            <span>{skipToastText}</span>
        </div>
    {/if}

    {#if isRecordingGif}
        <div class="gif-recording-badge flex-row align-center">
            <span class="rec-dot"></span>
            <span class="rec-title">REC GIF</span>
            <span class="rec-timer">{gifSecondsElapsed.toFixed(1)}s / 5.0s</span>
        </div>
    {/if}

    <canvas
        bind:this={canvas}
        class="player-canvas {currentAspectClass}"
        width={defaultCanvasSize.width}
        height={defaultCanvasSize.height}
        class:hide={!isUpscaleActive}
    ></canvas>
    <video
        bind:this={video}
        class="player-video {currentAspectClass}"
        crossorigin="anonymous"
        class:hide={isUpscaleActive}
    ></video>
</div>

<style>
    .full {
        width: 100%;
        height: 100%;
        overflow: hidden;
    }

    .loader {
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        width: 30px;
        height: 30px;
        border: 3px solid var(--player-timeline-progress-color);
        border-bottom-color: transparent;
        border-radius: 50%;
        display: inline-block;
        box-sizing: border-box;
        animation: rotation 1s linear infinite;
        z-index: 1;
    }

    @keyframes rotation {
        0% {
            transform: translate(-50%, -50%) rotate(0deg);
        }
        100% {
            transform: translate(-50%, -50%) rotate(360deg);
        }
    }

    canvas,
    video {
        cursor: none;
    }

    .anidesk-player {
        position: relative;
        background-color: black;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        width: 100%;
        height: 100%;
    }

    .player-canvas,
    .player-video {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        cursor: none;
        box-sizing: border-box;
    }

    .aspect-original {
        width: 100%;
        height: 100%;
        max-width: 100%;
        max-height: 100%;
        object-fit: contain;
    }

    .aspect-16-9 {
        width: min(100%, calc(100vh * (16 / 9)));
        height: min(100%, calc(100vw * (9 / 16)));
        max-width: 100%;
        max-height: 100%;
        aspect-ratio: 16 / 9;
        object-fit: fill;
    }

    .aspect-4-3 {
        width: min(100%, calc(100vh * (4 / 3)));
        height: min(100%, calc(100vw * (3 / 4)));
        max-width: 100%;
        max-height: 100%;
        aspect-ratio: 4 / 3;
        object-fit: fill;
    }

    .aspect-stretch,
    .aspect-fit {
        width: 100%;
        height: 100%;
        max-width: 100%;
        max-height: 100%;
        object-fit: fill;
    }

    .aspect-cover {
        width: 100%;
        height: 100%;
        max-width: 100%;
        max-height: 100%;
        object-fit: cover;
    }

    .skip-toast-badge {
        position: absolute;
        top: 28px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(20, 20, 20, 0.9);
        border: 1px solid rgba(255, 107, 74, 0.5);
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.6);
        backdrop-filter: blur(12px);
        color: #ffffff;
        font-size: 13.5px;
        font-weight: 600;
        padding: 8px 18px;
        border-radius: 20px;
        display: flex;
        align-items: center;
        gap: 8px;
        z-index: 100;
        animation: toastFade 0.25s ease;
        pointer-events: none;
    }

    .skip-toast-icon {
        color: #ff6b4a;
        font-size: 15px;
    }

    @keyframes toastFade {
        from { opacity: 0; transform: translate(-50%, -8px); }
        to { opacity: 1; transform: translate(-50%, 0); }
    }
    .gif-recording-badge {
        position: absolute;
        top: 24px;
        right: 24px;
        z-index: 10000;
        background: rgba(18, 18, 18, 0.88);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(229, 57, 53, 0.45);
        box-shadow: 0 4px 20px rgba(229, 57, 53, 0.25), 0 4px 16px rgba(0, 0, 0, 0.5);
        border-radius: 20px;
        padding: 6px 14px;
        gap: 8px;
        font-size: 13px;
        font-weight: 500;
        color: #ffffff;
        pointer-events: none;
    }

    .rec-dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: #e53935;
        box-shadow: 0 0 10px #e53935;
        animation: recDotPulse 1s infinite alternate ease-in-out;
    }

    .rec-title {
        color: #e53935;
        font-weight: 700;
        letter-spacing: 0.5px;
    }

    .rec-timer {
        color: rgba(255, 255, 255, 0.85);
        font-variant-numeric: tabular-nums;
    }

    @keyframes recDotPulse {
        0% { opacity: 0.4; transform: scale(0.85); }
        100% { opacity: 1; transform: scale(1.15); }
    }
</style>
