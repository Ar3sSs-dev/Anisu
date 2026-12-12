import { writable } from 'svelte/store';

/**
 * Глобальная шина событий закладок и избранного
 * Передаёт объект: { releaseId, status, isFavorite, timestamp }
 */
export const bookmarkUpdateStore = writable(null);

export function notifyBookmarkChange(releaseId, status, isFavorite = null) {
    bookmarkUpdateStore.set({
        releaseId,
        status,
        isFavorite,
        timestamp: Date.now()
    });
}
