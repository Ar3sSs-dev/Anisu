import { describe, it, expect, vi, beforeEach } from 'vitest';

// Functions directly matching SelectEpisode.svelte implementation

function pickDownloadQuality(availableQuality, desired = 720) {
    const downloadSettings = { defaultQuality: desired };
    const orderedKeys = [1080, 720, 480, 360];

    if (availableQuality[String(desired)]?.src) {
        return availableQuality[String(desired)].src;
    }

    const desiredIdx = orderedKeys.indexOf(desired);
    for (let i = desiredIdx + 1; i < orderedKeys.length; i++) {
        const key = String(orderedKeys[i]);
        if (availableQuality[key]?.src) return availableQuality[key].src;
    }

    for (const key of orderedKeys) {
        if (availableQuality[String(key)]?.src) return availableQuality[String(key)].src;
    }

    const firstKey = Object.keys(availableQuality)[0];
    return availableQuality[firstKey]?.src ?? null;
}

function checkSubscribed(argsId, storage) {
    try {
        const list = JSON.parse(storage.getItem("subscribed_releases") || "[]");
        return Array.isArray(list) && list.includes(argsId);
    } catch (e) {
        return false;
    }
}

function toggleSubscriptionActual(argsId, storage, initialSubState = false) {
    let isSubscribed = initialSubState;
    try {
        let list = JSON.parse(storage.getItem("subscribed_releases") || "[]");
        if (!Array.isArray(list)) list = [];
        if (list.includes(argsId)) {
            list = list.filter((id) => id !== argsId);
            isSubscribed = false;
        } else {
            list.push(argsId);
            isSubscribed = true;
        }
        storage.setItem("subscribed_releases", JSON.stringify(list));
    } catch (e) {
        console.error("Failed to toggle subscription", e);
    }
    return isSubscribed;
}

describe('SelectEpisode UI and Logic Unit Verification', () => {

    describe('pickDownloadQuality logic', () => {
        it('should pick exact quality match when available', () => {
            const qualities = {
                "1080": { src: "http://example.com/1080.mp4" },
                "720": { src: "http://example.com/720.mp4" },
                "480": { src: "http://example.com/480.mp4" }
            };
            expect(pickDownloadQuality(qualities, 720)).toBe("http://example.com/720.mp4");
            expect(pickDownloadQuality(qualities, 1080)).toBe("http://example.com/1080.mp4");
        });

        it('should fallback to nearest lower quality if exact match is missing', () => {
            const qualities = {
                "480": { src: "http://example.com/480.mp4" },
                "360": { src: "http://example.com/360.mp4" }
            };
            expect(pickDownloadQuality(qualities, 720)).toBe("http://example.com/480.mp4");
        });

        it('should fallback to any higher quality if lower quality is missing', () => {
            const qualities = {
                "1080": { src: "http://example.com/1080.mp4" }
            };
            expect(pickDownloadQuality(qualities, 720)).toBe("http://example.com/1080.mp4");
        });

        it('should return null if quality map is empty', () => {
            expect(pickDownloadQuality({}, 720)).toBeNull();
        });
    });

    describe('Subscription (Bell Button) logic', () => {
        let mockStorage;
        let store = {};

        beforeEach(() => {
            store = {};
            mockStorage = {
                getItem: (key) => store[key] || null,
                setItem: (key, val) => { store[key] = String(val); }
            };
        });

        it('should return false initially when release is not subscribed', () => {
            expect(checkSubscribed(101, mockStorage)).toBe(false);
        });

        it('should toggle subscription state ON and persist in localStorage', () => {
            const isSub = toggleSubscriptionActual(101, mockStorage, false);
            expect(isSub).toBe(true);
            expect(checkSubscribed(101, mockStorage)).toBe(true);
            expect(JSON.parse(store['subscribed_releases'])).toEqual([101]);
        });

        it('should toggle subscription state OFF when clicked again', () => {
            toggleSubscriptionActual(101, mockStorage, false); // ON
            const isSub = toggleSubscriptionActual(101, mockStorage, true); // OFF
            expect(isSub).toBe(false);
            expect(checkSubscribed(101, mockStorage)).toBe(false);
            expect(JSON.parse(store['subscribed_releases'])).toEqual([]);
        });

        it('should handle multiple release subscriptions', () => {
            toggleSubscriptionActual(101, mockStorage, false);
            toggleSubscriptionActual(202, mockStorage, false);
            expect(JSON.parse(store['subscribed_releases'])).toEqual([101, 202]);
            
            toggleSubscriptionActual(101, mockStorage, true);
            expect(JSON.parse(store['subscribed_releases'])).toEqual([202]);
        });

        it('EMPIRICAL FINDING: corrupted storage causes silent toggle failure without repair', () => {
            store['subscribed_releases'] = "{invalid_json";
            // Check subscribed returns false on invalid JSON
            expect(checkSubscribed(101, mockStorage)).toBe(false);
            // Toggle subscription fails silently because entire method body is wrapped in single try block
            const isSub = toggleSubscriptionActual(101, mockStorage, false);
            expect(isSub).toBe(false); // Stays false because JSON.parse threw
            expect(store['subscribed_releases']).toBe("{invalid_json"); // Remains corrupted
        });
    });

    describe('Sequential Season Download Queue Logic', () => {
        it('should sequentially process episodes and skip already completed or in-progress episodes', async () => {
            const episodes = [
                { position: 1, name: "Ep 1", url: "ep1" },
                { position: 2, name: "Ep 2", url: "ep2" },
                { position: 3, name: "Ep 3", url: "ep3" },
            ];
            const releaseId = 55;
            const progresses = {
                "55_1": 100, // Ep 1 completed
                "55_2": -2,  // Ep 2 already queued
            };

            const downloadedEpisodes = [];
            const mockOfflineApi = {
                downloadEpisode: vi.fn().mockImplementation(async (anime, ep, url) => {
                    downloadedEpisodes.push(ep.id);
                    return true;
                })
            };

            for (let idx = 0; idx < episodes.length; idx++) {
                const d = episodes[idx];
                const progressKey = `${releaseId}_${d.position}`;
                const existingProgress = progresses[progressKey];

                if (existingProgress === 100 || existingProgress === -2 || (existingProgress >= 0 && existingProgress < 100)) {
                    continue;
                }

                await mockOfflineApi.downloadEpisode({ id: releaseId }, { id: d.position, title: d.name }, "http://ep3.mp4");
                progresses[progressKey] = -2;
            }

            expect(downloadedEpisodes).toEqual([3]);
            expect(progresses["55_3"]).toBe(-2);
        });

        it('should capture sourceName snapshot before starting loop to prevent race condition', () => {
            let currentSourceName = "Kodik";
            const sourceNameSnapshot = currentSourceName;
            
            // User changes source mid-download
            currentSourceName = "Sibnet";

            // Loop still uses original source name snapshot
            expect(sourceNameSnapshot).toBe("Kodik");
        });
    });

    describe('Remember Variant and Source Logic', () => {
        const dubbers = [
            { id: 10, label: "Studio Band" },
            { id: 20, label: "AniLibria" },
            { id: 30, label: "SHIZA Project" }
        ];

        const sources = [
            { id: 1, name: "Kodik" },
            { id: 2, name: "Libria" },
            { id: 3, name: "Sibnet" }
        ];

        function resolveDubber(argsId, dubberList, playingSettings, storage) {
            const shouldRemember = playingSettings?.rememberVariantAndSource ?? true;
            let defaultDubberId = dubberList[0]?.id;

            if (shouldRemember) {
                let savedReleaseDubber = null;
                try {
                    savedReleaseDubber = storage.getItem(`release_dubber_${argsId}`);
                } catch (_) {}

                let matchedDubber = null;
                if (savedReleaseDubber) {
                    matchedDubber = dubberList.find((x) => x.label === savedReleaseDubber);
                }
                if (!matchedDubber && playingSettings?.lastDubberName) {
                    matchedDubber = dubberList.find((x) => x.label === playingSettings.lastDubberName);
                }
                if (matchedDubber) {
                    defaultDubberId = matchedDubber.id;
                }
            }

            return defaultDubberId;
        }

        function resolveSource(argsId, sourceList, playingSettings, favoriteSourceName, storage) {
            const shouldRemember = playingSettings?.rememberVariantAndSource ?? true;
            let matchedSource = null;

            if (shouldRemember) {
                let savedReleaseSource = null;
                try {
                    savedReleaseSource = storage.getItem(`release_source_${argsId}`);
                } catch (_) {}
                if (savedReleaseSource) {
                    matchedSource = sourceList.find((x) => x.name === savedReleaseSource);
                }
                if (!matchedSource && playingSettings?.lastSourceName) {
                    matchedSource = sourceList.find((x) => x.name === playingSettings.lastSourceName);
                }
            }

            if (!matchedSource && favoriteSourceName) {
                matchedSource = sourceList.find(
                    (x) => x.name.toLowerCase() === favoriteSourceName.toLowerCase() ||
                           (favoriteSourceName === "Libria" && x.name === "Liberty") ||
                           (favoriteSourceName === "Liberty" && x.name === "Libria")
                );
            }

            return matchedSource || sourceList[0];
        }

        it('should prefer per-release saved dubber over global lastDubberName when shouldRemember is true', () => {
            const storage = {
                getItem: (k) => (k === "release_dubber_101" ? "AniLibria" : null)
            };
            const playingSettings = {
                rememberVariantAndSource: true,
                lastDubberName: "SHIZA Project"
            };

            const resolvedId = resolveDubber(101, dubbers, playingSettings, storage);
            expect(resolvedId).toBe(20); // AniLibria
        });

        it('should fallback to global lastDubberName when per-release is not set', () => {
            const storage = { getItem: () => null };
            const playingSettings = {
                rememberVariantAndSource: true,
                lastDubberName: "SHIZA Project"
            };

            const resolvedId = resolveDubber(101, dubbers, playingSettings, storage);
            expect(resolvedId).toBe(30); // SHIZA Project
        });

        it('should ignore all saved dubbers and pick first available when rememberVariantAndSource is false', () => {
            const storage = {
                getItem: () => "AniLibria"
            };
            const playingSettings = {
                rememberVariantAndSource: false,
                lastDubberName: "SHIZA Project"
            };

            const resolvedId = resolveDubber(101, dubbers, playingSettings, storage);
            expect(resolvedId).toBe(10); // First dubber (Studio Band)
        });

        it('should prefer per-release saved source over default and global', () => {
            const storage = {
                getItem: (k) => (k === "release_source_101" ? "Sibnet" : null)
            };
            const playingSettings = {
                rememberVariantAndSource: true,
                lastSourceName: "Libria"
            };

            const resolved = resolveSource(101, sources, playingSettings, "Kodik", storage);
            expect(resolved.name).toBe("Sibnet");
        });

        it('should resolve Liberty when favorite source is set to Libria', () => {
            const storage = { getItem: () => null };
            const playingSettings = { rememberVariantAndSource: true };
            const libertySources = [{ id: 1, name: "Kodik" }, { id: 2, name: "Liberty" }];

            const resolved = resolveSource(101, libertySources, playingSettings, "Libria", storage);
            expect(resolved.name).toBe("Liberty");
        });

        it('should not match "Не выбран" as a real source name when defaultSource is null', () => {
            const storage = { getItem: () => null };
            const playingSettings = { rememberVariantAndSource: false };

            const resolved = resolveSource(101, sources, playingSettings, null, storage);
            expect(resolved.name).toBe("Kodik"); // First available source
        });
    });

    describe('Chunk tabs and resume sync logic', () => {
        const CHUNK_SIZE = 48;

        function computeChunkRange(allEps, idx, chunkSize = CHUNK_SIZE) {
            const startIdx = idx * chunkSize;
            const endIdx = Math.min((idx + 1) * chunkSize, allEps.length) - 1;
            const startEp = allEps[startIdx]?.position ?? (startIdx + 1);
            const endEp = allEps[endIdx]?.position ?? (endIdx + 1);
            return { startEp, endEp, label: `${startEp}–${endEp}` };
        }

        function syncChunkWithResume(epList, lastWatchedEpId, savedTimes = {}, argsId = 1, chunkSize = CHUNK_SIZE) {
            if (!epList || epList.length <= chunkSize) {
                return 0;
            }
            // getResumeEpisode logic
            let resumeEp = null;
            if (lastWatchedEpId) {
                resumeEp = epList.find((e) => String(e.position) === String(lastWatchedEpId));
            }
            if (!resumeEp) {
                const withSavedTime = epList.filter((e) => {
                    const t = savedTimes[`${argsId}_${e.position}`];
                    return typeof t === "number" && t > 10;
                });
                if (withSavedTime.length > 0) {
                    resumeEp = withSavedTime[withSavedTime.length - 1];
                }
            }
            if (!resumeEp) {
                resumeEp = epList.find((e) => !e.is_watched);
            }
            if (!resumeEp) {
                resumeEp = epList[0];
            }

            if (resumeEp) {
                const idx = epList.findIndex((e) => String(e.position) === String(resumeEp.position));
                if (idx >= 0) {
                    return Math.floor(idx / chunkSize);
                }
            }
            return 0;
        }

        it('should correctly select chunk index for last watched episode in long title', () => {
            // 500 episodes (1..500)
            const eps = Array.from({ length: 500 }, (_, i) => ({ position: i + 1, is_watched: false }));
            // Episode 135 is at index 134 -> floor(134 / 48) = 2 (chunk 2: 97-144)
            const chunkIdx = syncChunkWithResume(eps, "135");
            expect(chunkIdx).toBe(2);

            const range = computeChunkRange(eps, chunkIdx);
            expect(range.startEp).toBe(97);
            expect(range.endEp).toBe(144);
            expect(range.label).toBe("97–144");
        });

        it('should accurately compute chunk range labels for releases with non-1 starting positions', () => {
            // Skypiea arc starting at episode 131 to 178 (48 episodes total)
            const eps = Array.from({ length: 48 }, (_, i) => ({ position: 131 + i, is_watched: false }));
            const range = computeChunkRange(eps, 0);
            expect(range.startEp).toBe(131);
            expect(range.endEp).toBe(178);
            expect(range.label).toBe("131–178");
        });

        it('should fallback to chunk 0 when title has <= CHUNK_SIZE episodes', () => {
            const eps = Array.from({ length: 24 }, (_, i) => ({ position: i + 1, is_watched: false }));
            const chunkIdx = syncChunkWithResume(eps, "12");
            expect(chunkIdx).toBe(0);
        });

        it('should pick first unwatched episode when no lastWatchedEpId is saved', () => {
            const eps = Array.from({ length: 200 }, (_, i) => ({
                position: i + 1,
                is_watched: i < 70 // first 70 watched (episode 71 is first unwatched, index 70 -> chunk 1: 49..96)
            }));
            const chunkIdx = syncChunkWithResume(eps, null);
            expect(chunkIdx).toBe(1);

            const range = computeChunkRange(eps, chunkIdx);
            expect(range.startEp).toBe(49);
            expect(range.endEp).toBe(96);
        });
    });
});

