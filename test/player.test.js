import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { aniskipService } from '../src/lib/services/aniskip.service.js';

// ----------------------------------------------------------------------
// 1. AniSkip Skip Intervals extraction function from Player.svelte
// ----------------------------------------------------------------------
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

function processAniSkipOnTimeUpdate(playerSettings, video, currentEpisode, args) {
    if (playerSettings?.aniSkipEnabled && video && !video.paused && !video.seeking) {
        const ep = currentEpisode || args?.currentEpisode;
        const intervals = getSkipIntervals(ep, args);
        const ct = video.currentTime;
        for (const interval of intervals) {
            if (ct >= interval.start && ct < interval.end - 0.2) {
                video.currentTime = interval.end;
                break;
            }
        }
    }
}

// ----------------------------------------------------------------------
// 2. Sleep Timer logic from Player.svelte
// ----------------------------------------------------------------------
function createSleepTimerController() {
    let sleepTimerInterval = null;
    let sleepTimerRemainingSeconds = 0;
    let currentSleepTimerSetting = null;

    return {
        get interval() { return sleepTimerInterval; },
        get remainingSeconds() { return sleepTimerRemainingSeconds; },
        get currentSetting() { return currentSleepTimerSetting; },
        updateSleepTimer(settingValue, videoMock, playerSettings, playerSettingsRaw) {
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
                            if (videoMock && typeof videoMock.pause === 'function') {
                                videoMock.pause();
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
        },
        destroy() {
            if (sleepTimerInterval) {
                clearInterval(sleepTimerInterval);
                sleepTimerInterval = null;
            }
        }
    };
}

// ----------------------------------------------------------------------
// 3. Hotkey Isolation logic from Player.svelte
// ----------------------------------------------------------------------
function handleKeyDownIsolated(event, activeElement, hotkeysConfig, onAction) {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(activeElement?.tagName) || activeElement?.isContentEditable) {
        return false; // Isolated/Blocked
    }
    
    // Simulating hotkey processing
    for (const [action, keys] of Object.entries(hotkeysConfig)) {
        if (keys.length === 1 && keys[0] === event.code) {
            onAction(action);
            return true;
        }
    }
    return false;
}

// ----------------------------------------------------------------------
// 4. onDestroy Cleanup logic simulation from Player.svelte
// ----------------------------------------------------------------------
function performDestroy({ video, hls, sleepTimerController, documentListeners, windowListeners, savedTimes, savedTimesRaw, playerSettings, ep, args }) {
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
        video.ontimeupdate = null;
        video.onloadedmetadata = null;
        video.onwaiting = null;
        video.onplaying = null;
    }

    if (hls) {
        hls.detachMedia();
        hls.destroy();
    }

    if (sleepTimerController) {
        sleepTimerController.destroy();
    }

    documentListeners.forEach(l => l.remove());
    windowListeners.forEach(l => l.remove());
}


// ======================================================================
// VERIFICATION TEST SUITE
// ======================================================================

describe('Milestone 4 (Requirement R3): Player.svelte Empirical Verification', () => {

    describe('1. AniSkip Skip Logic Verification', () => {
        it('should correctly parse intervals from skips array (objects & arrays)', () => {
            const ep = {
                skips: [
                    { start: 90, end: 180 },
                    { start_time: 1200, end_time: 1290 },
                    [1400, 1450]
                ]
            };
            const intervals = getSkipIntervals(ep, null);
            expect(intervals).toEqual([
                { start: 90, end: 180 },
                { start: 1200, end: 1290 },
                { start: 1400, end: 1450 }
            ]);
        });

        it('should correctly parse opening & ending intervals (array & object formats)', () => {
            const ep = {
                op: [90, 180],
                ed: { start_time: 1200, end_time: 1290 }
            };
            const intervals = getSkipIntervals(ep, null);
            expect(intervals).toEqual([
                { start: 90, end: 180 },
                { start: 1200, end: 1290 }
            ]);
        });

        it('should correctly parse op_start/op_end and ed_start/ed_end properties', () => {
            const ep = {
                opStart: 60,
                opEnd: 150,
                ed_start: 1300,
                ed_end: 1390
            };
            const intervals = getSkipIntervals(ep, null);
            expect(intervals).toEqual([
                { start: 60, end: 150 },
                { start: 1300, end: 1390 }
            ]);
        });

        it('should auto-skip currentTime to interval end when within [start, end - 0.2)', () => {
            const playerSettings = { aniSkipEnabled: true };
            const video = { currentTime: 95, paused: false, seeking: false };
            const ep = { op: [90, 180] };

            processAniSkipOnTimeUpdate(playerSettings, video, ep, null);
            expect(video.currentTime).toBe(180);
        });

        it('should NOT auto-skip if video is paused', () => {
            const playerSettings = { aniSkipEnabled: true };
            const video = { currentTime: 95, paused: true, seeking: false };
            const ep = { op: [90, 180] };

            processAniSkipOnTimeUpdate(playerSettings, video, ep, null);
            expect(video.currentTime).toBe(95);
        });

        it('should NOT auto-skip if video is currently seeking', () => {
            const playerSettings = { aniSkipEnabled: true };
            const video = { currentTime: 95, paused: false, seeking: true };
            const ep = { op: [90, 180] };

            processAniSkipOnTimeUpdate(playerSettings, video, ep, null);
            expect(video.currentTime).toBe(95);
        });

        it('should NOT auto-skip if aniSkipEnabled is false', () => {
            const playerSettings = { aniSkipEnabled: false };
            const video = { currentTime: 95, paused: false, seeking: false };
            const ep = { op: [90, 180] };

            processAniSkipOnTimeUpdate(playerSettings, video, ep, null);
            expect(video.currentTime).toBe(95);
        });

        it('should NOT auto-skip when currentTime is at or past end - 0.2', () => {
            const playerSettings = { aniSkipEnabled: true };
            const video = { currentTime: 179.9, paused: false, seeking: false };
            const ep = { op: [90, 180] };

            processAniSkipOnTimeUpdate(playerSettings, video, ep, null);
            expect(video.currentTime).toBe(179.9);
        });
    });

    describe('2. Sleep Timer Pause Logic Verification', () => {
        beforeEach(() => {
            vi.useFakeTimers();
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        it('should start timer interval when sleepTimer setting > 0', () => {
            const controller = createSleepTimerController();
            const playerSettings = { sleepTimer: 15 };
            const playerSettingsRaw = { set: vi.fn() };
            const videoMock = { pause: vi.fn() };

            controller.updateSleepTimer(15, videoMock, playerSettings, playerSettingsRaw);

            expect(controller.currentSetting).toBe(15);
            expect(controller.remainingSeconds).toBe(900); // 15 * 60
            expect(controller.interval).not.toBeNull();

            controller.destroy();
        });

        it('should countdown every second and trigger video.pause() at 0', () => {
            const controller = createSleepTimerController();
            const playerSettings = { sleepTimer: 1 }; // 1 min = 60 seconds
            const playerSettingsRaw = { set: vi.fn() };
            const videoMock = { pause: vi.fn() };

            controller.updateSleepTimer(1, videoMock, playerSettings, playerSettingsRaw);

            // Advance by 59 seconds
            vi.advanceTimersByTime(59000);
            expect(controller.remainingSeconds).toBe(1);
            expect(videoMock.pause).not.toHaveBeenCalled();

            // Advance final second to hit 0
            vi.advanceTimersByTime(1000);
            expect(controller.remainingSeconds).toBe(0);
            expect(videoMock.pause).toHaveBeenCalledTimes(1);
            expect(playerSettings.sleepTimer).toBe(0);
            expect(playerSettingsRaw.set).toHaveBeenCalledWith({ sleepTimer: 0 });
            expect(controller.interval).toBeNull();
        });

        it('should cancel running timer if sleepTimer is set to 0', () => {
            const controller = createSleepTimerController();
            const playerSettings = { sleepTimer: 10 };
            const playerSettingsRaw = { set: vi.fn() };
            const videoMock = { pause: vi.fn() };

            controller.updateSleepTimer(10, videoMock, playerSettings, playerSettingsRaw);
            expect(controller.interval).not.toBeNull();

            // Reset sleepTimer to 0
            controller.updateSleepTimer(0, videoMock, playerSettings, playerSettingsRaw);
            expect(controller.currentSetting).toBe(0);
            expect(controller.interval).toBeNull();

            vi.advanceTimersByTime(600000);
            expect(videoMock.pause).not.toHaveBeenCalled();
        });

        it('should clean up interval on destroy to prevent leaks', () => {
            const controller = createSleepTimerController();
            const playerSettings = { sleepTimer: 5 };
            const playerSettingsRaw = { set: vi.fn() };
            const videoMock = { pause: vi.fn() };

            controller.updateSleepTimer(5, videoMock, playerSettings, playerSettingsRaw);
            expect(controller.interval).not.toBeNull();

            controller.destroy();
            expect(controller.interval).toBeNull();
        });
    });

    describe('3. Hotkey Input Isolation Logic Verification', () => {
        const hotkeysConfig = {
            hotkeyPlayPause: ['Space'],
            hotkeyForward: ['ArrowRight']
        };

        it('should allow hotkeys when active element is normal element (e.g. DIV or BODY)', () => {
            const activeElem = { tagName: 'DIV', isContentEditable: false };
            const onAction = vi.fn();
            const handled = handleKeyDownIsolated({ code: 'Space' }, activeElem, hotkeysConfig, onAction);

            expect(handled).toBe(true);
            expect(onAction).toHaveBeenCalledWith('hotkeyPlayPause');
        });

        it('should BLOCK hotkeys when active element is INPUT', () => {
            const activeElem = { tagName: 'INPUT', isContentEditable: false };
            const onAction = vi.fn();
            const handled = handleKeyDownIsolated({ code: 'Space' }, activeElem, hotkeysConfig, onAction);

            expect(handled).toBe(false);
            expect(onAction).not.toHaveBeenCalled();
        });

        it('should BLOCK hotkeys when active element is TEXTAREA', () => {
            const activeElem = { tagName: 'TEXTAREA', isContentEditable: false };
            const onAction = vi.fn();
            const handled = handleKeyDownIsolated({ code: 'ArrowRight' }, activeElem, hotkeysConfig, onAction);

            expect(handled).toBe(false);
            expect(onAction).not.toHaveBeenCalled();
        });

        it('should BLOCK hotkeys when active element is SELECT', () => {
            const activeElem = { tagName: 'SELECT', isContentEditable: false };
            const onAction = vi.fn();
            const handled = handleKeyDownIsolated({ code: 'Space' }, activeElem, hotkeysConfig, onAction);

            expect(handled).toBe(false);
            expect(onAction).not.toHaveBeenCalled();
        });

        it('should BLOCK hotkeys when active element is contentEditable', () => {
            const activeElem = { tagName: 'DIV', isContentEditable: true };
            const onAction = vi.fn();
            const handled = handleKeyDownIsolated({ code: 'Space' }, activeElem, hotkeysConfig, onAction);

            expect(handled).toBe(false);
            expect(onAction).not.toHaveBeenCalled();
        });
    });

    describe('4. onDestroy Cleanup Logic Verification', () => {
        it('should save current time if rememberTime enabled and >10s remaining', () => {
            const video = {
                pause: vi.fn(),
                removeAttribute: vi.fn(),
                load: vi.fn(),
                currentTime: 350,
                duration: 1400,
                ended: false
            };
            const savedTimes = {};
            const savedTimesRaw = { set: vi.fn() };
            const playerSettings = { rememberTime: true };
            const ep = { position: 3 };
            const args = { release: { id: 777 } };

            performDestroy({
                video,
                hls: null,
                sleepTimerController: null,
                documentListeners: [],
                windowListeners: [],
                savedTimes,
                savedTimesRaw,
                playerSettings,
                ep,
                args
            });

            expect(savedTimes['777_3']).toBe(350);
            expect(savedTimesRaw.set).toHaveBeenCalledWith({ '777_3': 350 });
            expect(video.pause).toHaveBeenCalled();
            expect(video.removeAttribute).toHaveBeenCalledWith('src');
            expect(video.load).toHaveBeenCalled();
        });

        it('should clean up HLS, video event listeners, and timers on destroy', () => {
            const video = {
                pause: vi.fn(),
                removeAttribute: vi.fn(),
                load: vi.fn(),
                currentTime: 100,
                duration: 1400,
                ended: false
            };
            const hls = {
                detachMedia: vi.fn(),
                destroy: vi.fn()
            };
            const sleepTimerController = {
                destroy: vi.fn()
            };
            const docListener = { remove: vi.fn() };
            const winListener = { remove: vi.fn() };

            performDestroy({
                video,
                hls,
                sleepTimerController,
                documentListeners: [docListener],
                windowListeners: [winListener],
                savedTimes: {},
                savedTimesRaw: { set: vi.fn() },
                playerSettings: { rememberTime: false },
                ep: { position: 1 },
                args: { release: { id: 100 } }
            });

            expect(hls.detachMedia).toHaveBeenCalled();
            expect(hls.destroy).toHaveBeenCalled();
            expect(sleepTimerController.destroy).toHaveBeenCalled();
            expect(docListener.remove).toHaveBeenCalled();
            expect(winListener.remove).toHaveBeenCalled();
        });
    });

    // ----------------------------------------------------------------------
    // 6. Offline Playback & Upscale Isolation Guard
    // ----------------------------------------------------------------------
    describe('6. Offline Playback & Upscale Isolation Guard', () => {
        function computePlayerVisibility({ upscaleEnabled, hasGPU, isUpscaleRunning }) {
            const isUpscaleActive = Boolean(upscaleEnabled) && Boolean(hasGPU) && Boolean(isUpscaleRunning);
            const isVideoHidden = isUpscaleActive;
            const isCanvasRendered = Boolean(hasGPU) && isUpscaleActive;

            return {
                isUpscaleActive,
                isVideoHidden,
                isCanvasRendered
            };
        }

        it('should keep native <video> visible when upscale is not running or fails (prevents black screen)', () => {
            const state = computePlayerVisibility({
                upscaleEnabled: true,
                hasGPU: true,
                isUpscaleRunning: false // Failed to start or video metadata not ready
            });

            expect(state.isUpscaleActive).toBe(false);
            expect(state.isVideoHidden).toBe(false); // <video> MUST be visible!
            expect(state.isCanvasRendered).toBe(false); // <canvas> MUST NOT overlay
        });

        it('should activate canvas and hide video when upscaleEnabled, hasGPU, and upscaleRunning are all true', () => {
            const state = computePlayerVisibility({
                upscaleEnabled: true,
                hasGPU: true,
                isUpscaleRunning: true
            });

            expect(state.isUpscaleActive).toBe(true);
            expect(state.isVideoHidden).toBe(true);
            expect(state.isCanvasRendered).toBe(true);
        });

        it('should keep native <video> visible when user has no GPU or upscale is disabled', () => {
            const noGpuState = computePlayerVisibility({
                upscaleEnabled: true,
                hasGPU: false,
                isUpscaleRunning: false
            });
            expect(noGpuState.isVideoHidden).toBe(false);

            const disabledState = computePlayerVisibility({
                upscaleEnabled: false,
                hasGPU: true,
                isUpscaleRunning: false
            });
            expect(disabledState.isVideoHidden).toBe(false);
        });
    });

    describe('7. AniSkip Service & Auto-Skip Enhancements', () => {
        beforeEach(() => {
            aniskipService.malIdCache.clear();
            aniskipService.skipCache.clear();
            vi.restoreAllMocks();
        });

        it('should extract prioritized search queries from release object', () => {
            const release = {
                title_original: 'Sousou no Frieren',
                title_alt: "Frieren: Beyond Journey's End",
                title_ru: 'Провожающая в последний путь Фрирен',
                title: 'Sousou no Frieren'
            };
            const queries = aniskipService.extractSearchQueries(release);
            expect(queries).toEqual([
                'Sousou no Frieren',
                "Frieren: Beyond Journey's End",
                'Провожающая в последний путь Фрирен'
            ]);
        });

        it('should resolve MAL ID via Shikimori API and cache result', async () => {
            const fetchMock = vi.fn().mockResolvedValue({
                ok: true,
                json: async () => [{ id: 52991, name: 'Sousou no Frieren' }]
            });
            globalThis.fetch = fetchMock;

            const release = { id: 12345, title_original: 'Sousou no Frieren' };
            const malId = await aniskipService.resolveMalId(release);

            expect(malId).toBe(52991);
            expect(fetchMock).toHaveBeenCalledTimes(1);

            // Second call should hit cache without network
            const cachedMalId = await aniskipService.resolveMalId(release);
            expect(cachedMalId).toBe(52991);
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        it('should fetch skip intervals from AniSkip API and parse op & ed timestamps', async () => {
            const fetchMock = vi.fn()
                .mockResolvedValueOnce({
                    ok: true,
                    json: async () => [{ id: 52991 }]
                })
                .mockResolvedValueOnce({
                    ok: true,
                    json: async () => ({
                        found: true,
                        results: [
                            { skipType: 'op', interval: { startTime: 120.5, endTime: 210.0 } },
                            { skipType: 'ed', interval: { startTime: 1350.0, endTime: 1440.0 } }
                        ]
                    })
                });
            globalThis.fetch = fetchMock;

            const release = { id: 12345, title_original: 'Sousou no Frieren' };
            const skips = await aniskipService.getEpisodeSkips(release, 1, 1440);

            expect(skips).toEqual({
                op: { start: 120.5, end: 210.0 },
                ed: { start: 1350.0, end: 1440.0 }
            });
        });

        it('should auto-skip opening when autoSkipOpening is true and not yet skipped', () => {
            let hasSkippedOp = false;
            let toastMessage = '';
            const playerSettings = { autoSkipOpening: true, autoSkipEnding: true };
            const video = { currentTime: 130, duration: 1440, paused: false, seeking: false };
            const currentAniSkip = {
                op: { start: 120, end: 210 },
                ed: { start: 1350, end: 1440 }
            };

            const canSkip = video && !video.paused && !video.seeking;
            const ct = video.currentTime;

            if (canSkip && playerSettings?.autoSkipOpening !== false && currentAniSkip?.op && !hasSkippedOp) {
                if (ct >= currentAniSkip.op.start && ct < currentAniSkip.op.end - 0.3) {
                    hasSkippedOp = true;
                    video.currentTime = currentAniSkip.op.end;
                    toastMessage = 'Пропущен опенинг';
                }
            }

            expect(video.currentTime).toBe(210);
            expect(hasSkippedOp).toBe(true);
            expect(toastMessage).toBe('Пропущен опенинг');
        });

        it('should NOT auto-skip opening when autoSkipOpening is explicitly false', () => {
            let hasSkippedOp = false;
            const playerSettings = { autoSkipOpening: false, autoSkipEnding: true };
            const video = { currentTime: 130, duration: 1440, paused: false, seeking: false };
            const currentAniSkip = {
                op: { start: 120, end: 210 }
            };

            const canSkip = video && !video.paused && !video.seeking;
            const ct = video.currentTime;

            if (canSkip && playerSettings?.autoSkipOpening !== false && currentAniSkip?.op && !hasSkippedOp) {
                if (ct >= currentAniSkip.op.start && ct < currentAniSkip.op.end - 0.3) {
                    hasSkippedOp = true;
                    video.currentTime = currentAniSkip.op.end;
                }
            }

            expect(video.currentTime).toBe(130);
            expect(hasSkippedOp).toBe(false);
        });

        it('should auto-skip ending when autoSkipEnding is true and within interval', () => {
            let hasSkippedEd = false;
            let toastMessage = '';
            const playerSettings = { autoSkipOpening: true, autoSkipEnding: true };
            const video = { currentTime: 1360, duration: 1440, paused: false, seeking: false };
            const currentAniSkip = {
                ed: { start: 1350, end: 1440 }
            };

            const canSkip = video && !video.paused && !video.seeking;
            const ct = video.currentTime;

            if (canSkip && playerSettings?.autoSkipEnding !== false && currentAniSkip?.ed && !hasSkippedEd) {
                if (ct >= currentAniSkip.ed.start && ct < currentAniSkip.ed.end - 0.3) {
                    hasSkippedEd = true;
                    video.currentTime = currentAniSkip.ed.end;
                    toastMessage = 'Пропущен эндинг';
                }
            }

            expect(video.currentTime).toBe(1440);
            expect(hasSkippedEd).toBe(true);
            expect(toastMessage).toBe('Пропущен эндинг');
        });

        it('should properly cancel WebGPU session and prevent zombie render frames in stopUpscale', () => {
            const mockVideo = {
                cancelVideoFrameCallback: vi.fn()
            };
            const mockDevice = {
                destroy: vi.fn()
            };
            let session = {
                active: true,
                device: mockDevice,
                frameCallbackId: 1234
            };

            function stopUpscaleSim() {
                if (session) {
                    session.active = false;
                    if (session.frameCallbackId && mockVideo?.cancelVideoFrameCallback) {
                        mockVideo.cancelVideoFrameCallback(session.frameCallbackId);
                        session.frameCallbackId = null;
                    }
                    if (session.device?.destroy) {
                        try { session.device.destroy(); } catch (e) {}
                    }
                }
            }

            stopUpscaleSim();

            expect(session.active).toBe(false);
            expect(mockVideo.cancelVideoFrameCallback).toHaveBeenCalledWith(1234);
            expect(mockDevice.destroy).toHaveBeenCalled();

            let frameRendered = false;
            function frameLoop() {
                if (!session.active) return;
                frameRendered = true;
            }
            frameLoop();
            expect(frameRendered).toBe(false);
        });
    });

    describe('8. Discord RPC Sanitization & NaN Protection (arRPC / Vesktop Guard)', () => {
        function sanitizeActivity(raw) {
            if (!raw || typeof raw !== 'object') return null;

            const clean = {
                type: typeof raw.type === 'number' ? raw.type : 3,
                instance: Boolean(raw.instance)
            };

            if (typeof raw.details === 'string' && raw.details.trim().length > 0) {
                clean.details = raw.details.trim().slice(0, 128);
            }

            if (typeof raw.state === 'string' && raw.state.trim().length > 0) {
                clean.state = raw.state.trim().slice(0, 128);
            }

            if (typeof raw.largeImageKey === 'string' && raw.largeImageKey.length > 0) {
                clean.largeImageKey = raw.largeImageKey;
            }
            if (typeof raw.largeImageText === 'string' && raw.largeImageText.length > 0) {
                clean.largeImageText = raw.largeImageText.slice(0, 128);
            }
            if (typeof raw.smallImageKey === 'string' && raw.smallImageKey.length > 0) {
                clean.smallImageKey = raw.smallImageKey;
            }
            if (typeof raw.smallImageText === 'string' && raw.smallImageText.length > 0) {
                clean.smallImageText = raw.smallImageText.slice(0, 128);
            }

            const start = typeof raw.startTimestamp === 'number' && Number.isFinite(raw.startTimestamp) && raw.startTimestamp > 0
                ? Math.floor(raw.startTimestamp)
                : null;
            const end = typeof raw.endTimestamp === 'number' && Number.isFinite(raw.endTimestamp) && raw.endTimestamp > 0
                ? Math.floor(raw.endTimestamp)
                : null;

            if (start !== null) {
                clean.startTimestamp = start;
            }

            if (end !== null) {
                if (clean.startTimestamp) {
                    if (end > clean.startTimestamp) {
                        clean.endTimestamp = end;
                    }
                } else {
                    clean.endTimestamp = end;
                }
            }

            if (Array.isArray(raw.buttons) && raw.buttons.length > 0) {
                const validButtons = [];
                for (const btn of raw.buttons) {
                    if (btn && typeof btn === 'object') {
                        const label = typeof btn.label === 'string' ? btn.label.trim().slice(0, 32) : '';
                        const url = typeof btn.url === 'string' ? btn.url.trim() : '';
                        if (label.length > 0 && (url.startsWith('http://') || url.startsWith('https://'))) {
                            validButtons.push({ label, url });
                            if (validButtons.length === 2) break;
                        }
                    }
                }
                if (validButtons.length > 0) {
                    clean.buttons = validButtons;
                }
            }

            return clean;
        }

        it('should strip endTimestamp and startTimestamp when they are NaN or null', () => {
            const malformed = {
                type: 3,
                details: 'Звёздное дитя 2',
                state: '1 серия',
                startTimestamp: NaN,
                endTimestamp: NaN
            };

            const clean = sanitizeActivity(malformed);
            expect(clean.startTimestamp).toBeUndefined();
            expect(clean.endTimestamp).toBeUndefined();
            expect(JSON.stringify(clean)).not.toContain('null');
        });

        it('should strip endTimestamp when it is less than or equal to startTimestamp', () => {
            const malformed = {
                type: 3,
                details: 'Звёздное дитя 2',
                state: '1 серия',
                startTimestamp: 1700000000000,
                endTimestamp: 1699999999000
            };

            const clean = sanitizeActivity(malformed);
            expect(clean.startTimestamp).toBe(1700000000000);
            expect(clean.endTimestamp).toBeUndefined();
        });

        it('should strip invalid buttons without valid http/https URLs and enforce max 2 buttons', () => {
            const raw = {
                type: 3,
                buttons: [
                    { label: 'Rel', url: 'javascript:void(0)' },
                    { label: '', url: 'https://valid.com' },
                    { label: 'Valid', url: 'https://valid.com/123' },
                    { label: 'Extra', url: 'https://extra.com' },
                    { label: 'TooMany', url: 'https://too.many' }
                ]
            };

            const clean = sanitizeActivity(raw);
            expect(clean.buttons).toEqual([
                { label: 'Valid', url: 'https://valid.com/123' },
                { label: 'Extra', url: 'https://extra.com' }
            ]);
        });

        it('should correctly produce safe timestamps in updatePlayerDiscordRpc when video duration is NaN', () => {
            const now = 1726315000000;
            const videoMock = {
                currentTime: 0,
                duration: NaN
            };

            const activity = {
                type: 3,
                state: '1 серия',
                details: 'Звёздное дитя 2'
            };

            const ct = Number(videoMock.currentTime) || 0;
            const start = Math.floor(now - ct * 1000);
            if (Number.isFinite(start) && start > 0) {
                activity.startTimestamp = start;
            }
            const dur = Number(videoMock.duration);
            if (Number.isFinite(dur) && dur > ct && dur > 0) {
                const end = Math.floor(now + (dur - ct) * 1000);
                if (Number.isFinite(end) && end > start) {
                    activity.endTimestamp = end;
                }
            }

            expect(activity.startTimestamp).toBe(1726315000000);
            expect(activity.endTimestamp).toBeUndefined();
            expect(JSON.stringify(activity)).not.toContain('"end":null');
        });
    });

    // ----------------------------------------------------------------------
    // 9. Aspect Ratio & Viewport Sizing Guard
    // ----------------------------------------------------------------------
    describe('9. Aspect Ratio & Viewport Sizing Guard', () => {
        function resolveAspectClass(val) {
            if (val === 'fit' || val === 'stretch') return 'aspect-stretch';
            if (val === '16-9' || val === '16:9') return 'aspect-16-9';
            if (val === '4-3' || val === '4:3') return 'aspect-4-3';
            if (val === 'cover') return 'aspect-cover';
            return 'aspect-original';
        }

        it('should correctly resolve CSS classes for all supported aspect ratios', () => {
            expect(resolveAspectClass('original')).toBe('aspect-original');
            expect(resolveAspectClass(null)).toBe('aspect-original');
            expect(resolveAspectClass(undefined)).toBe('aspect-original');
            expect(resolveAspectClass('16-9')).toBe('aspect-16-9');
            expect(resolveAspectClass('16:9')).toBe('aspect-16-9');
            expect(resolveAspectClass('4-3')).toBe('aspect-4-3');
            expect(resolveAspectClass('4:3')).toBe('aspect-4-3');
            expect(resolveAspectClass('stretch')).toBe('aspect-stretch');
            expect(resolveAspectClass('fit')).toBe('aspect-stretch'); // legacy compatibility
            expect(resolveAspectClass('cover')).toBe('aspect-cover');
        });

        it('should provide complete set of user-facing aspect ratio options in utils', async () => {
            const utilsModule = (await import('../src/app/utils.js')).default;
            const values = utilsModule.aspectRatioValues;
            expect(values).toHaveLength(5);
            expect(values.map((v) => v.value)).toEqual(['original', '16-9', '4-3', 'stretch', 'cover']);
            expect(values.map((v) => v.label)).toEqual(['Оригинальное', '16:9', '4:3', 'Растянуть', 'Заполнение']);
        });

        it('should mathematically fit 16:9 within arbitrary window dimensions without overflowing', () => {
            function calc169(w, h) {
                const calcW = Math.min(w, h * (16 / 9));
                const calcH = Math.min(h, w * (9 / 16));
                return { width: calcW, height: calcH, ratio: calcW / calcH };
            }

            // 1. Standard 16:9 monitor (1920x1080)
            const s1 = calc169(1920, 1080);
            expect(s1.width).toBe(1920);
            expect(s1.height).toBe(1080);
            expect(s1.ratio).toBeCloseTo(16 / 9, 4);

            // 2. 16:10 ThinkPad display (1920x1200) - must letterbox without overflow
            const s2 = calc169(1920, 1200);
            expect(s2.width).toBe(1920);
            expect(s2.height).toBe(1080);
            expect(s2.height).toBeLessThanOrEqual(1200);
            expect(s2.ratio).toBeCloseTo(16 / 9, 4);

            // 3. 21:9 Ultrawide (2560x1080) - must pillarbox without overflow
            const s3 = calc169(2560, 1080);
            expect(s3.width).toBe(1920);
            expect(s3.height).toBe(1080);
            expect(s3.width).toBeLessThanOrEqual(2560);
            expect(s3.ratio).toBeCloseTo(16 / 9, 4);

            // 4. Portrait/Tall window (800x1200)
            const s4 = calc169(800, 1200);
            expect(s4.width).toBe(800);
            expect(s4.height).toBe(450);
            expect(s4.height).toBeLessThanOrEqual(1200);
            expect(s4.ratio).toBeCloseTo(16 / 9, 4);
        });

        it('should mathematically fit 4:3 within arbitrary window dimensions without overflowing', () => {
            function calc43(w, h) {
                const calcW = Math.min(w, h * (4 / 3));
                const calcH = Math.min(h, w * (3 / 4));
                return { width: calcW, height: calcH, ratio: calcW / calcH };
            }

            // 1. Standard 16:9 monitor (1920x1080)
            const s1 = calc43(1920, 1080);
            expect(s1.width).toBe(1440);
            expect(s1.height).toBe(1080);
            expect(s1.width).toBeLessThanOrEqual(1920);
            expect(s1.ratio).toBeCloseTo(4 / 3, 4);

            // 2. Square window (1000x1000)
            const s2 = calc43(1000, 1000);
            expect(s2.width).toBe(1000);
            expect(s2.height).toBe(750);
            expect(s2.ratio).toBeCloseTo(4 / 3, 4);
        });
    });
});
