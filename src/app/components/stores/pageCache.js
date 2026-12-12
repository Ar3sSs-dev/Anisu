import { writable } from 'svelte/store';

export const pageCache = writable({});

export function clearPageCache(prefix = null) {
    pageCache.update(cache => {
        if (!prefix) return {};
        const newCache = {};
        for (const key of Object.keys(cache)) {
            if (!key.startsWith(prefix)) {
                newCache[key] = cache[key];
            }
        }
        return newCache;
    });
}

export function updateCachedReleaseStatus(releaseId, status, isFavorite = null) {
    pageCache.update(cache => {
        for (const pageKey of Object.keys(cache)) {
            const entry = cache[pageKey];
            if (!entry) continue;

            const updateItem = (item) => {
                if (!item || (item.id !== releaseId && item.release?.id !== releaseId)) return item;
                const target = item.release || item;
                if (status !== null && status !== undefined) {
                    target.profile_list_status = status;
                }
                if (isFavorite !== null && isFavorite !== undefined) {
                    target.is_favorite = isFavorite;
                }
                return item;
            };

            if (Array.isArray(entry.allData)) {
                entry.allData = entry.allData.map(updateItem);
            }
            if (entry.firstDataResolved && Array.isArray(entry.firstDataResolved.content)) {
                entry.firstDataResolved.content = entry.firstDataResolved.content.map(updateItem);
            }
        }
        return cache;
    });
}
