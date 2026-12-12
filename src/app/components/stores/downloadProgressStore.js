import { writable } from 'svelte/store';

// Maps downloadId (animeId_episodeId) to percent (0-100, -1 error, -2 queued)
export const downloadProgressStore = writable({});

// Event stream for download lifecycle changes (start, progress, complete, cancel, error)
export const downloadEventStore = writable(null);

if (window.offlineApi) {
    offlineApi.getLibrary().then(library => {
        downloadProgressStore.update(store => {
            for (const anime of library) {
                for (const ep of anime.episodes) {
                    store[`${anime.id}_${ep.id}`] = 100;
                }
            }
            return store;
        });
    }).catch(() => {});

    offlineApi.getActiveDownloads().then(active => {
        if (Array.isArray(active) && active.length > 0) {
            downloadProgressStore.update(store => {
                for (const d of active) {
                    const id = d.downloadId || `${d.animeMeta?.id}_${d.episodeMeta?.id}`;
                    if (store[id] !== 100) {
                        store[id] = d.percent ?? -2;
                    }
                }
                return store;
            });
            downloadEventStore.set({ type: 'init', active });
        }
    }).catch(() => {});

    window.offlineApi.onProgress((data) => {
        const id = `${data.animeId}_${data.episodeId}`;
        downloadProgressStore.update(store => {
            if (data.percent === -1) {
                delete store[id]; // Cancelled — reset button to idle
            } else {
                store[id] = data.percent;
            }
            return { ...store };
        });
        downloadEventStore.set({ type: 'progress', ...data, id });
    });

    window.offlineApi.onError((data) => {
        const id = `${data.animeId}_${data.episodeId}`;
        downloadProgressStore.update(store => {
            store[id] = -1; // Indicates error
            return { ...store };
        });
        downloadEventStore.set({ type: 'error', ...data, id });
    });
}

