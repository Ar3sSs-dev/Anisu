import { writable } from "svelte/store";

const ANIMATION_COOLDOWN = 320; // 280ms duration + 40ms safety buffer for 60Hz frame pacing

function createEpisodesPanelStore() {
    const { subscribe, set, update } = writable({
        isOpen: false,
        release: null,
    });

    let lockedUntil = 0;

    return {
        subscribe,
        isLocked: () => Date.now() < lockedUntil,
        open: (release, force = false) => {
            const now = Date.now();
            if (!force && now < lockedUntil) return;
            lockedUntil = now + ANIMATION_COOLDOWN;

            update((state) => ({
                isOpen: true,
                release: release || state.release,
            }));
        },
        close: (force = false) => {
            const now = Date.now();
            if (!force && now < lockedUntil) return;
            lockedUntil = force ? 0 : now + ANIMATION_COOLDOWN;

            update((state) => ({
                ...state,
                isOpen: false,
            }));
        },
        toggle: (release, force = false) => {
            const now = Date.now();
            if (!force && now < lockedUntil) return;
            lockedUntil = now + ANIMATION_COOLDOWN;

            update((state) => {
                const isSameRelease =
                    !release || (state.release && state.release.id === release.id);
                if (state.isOpen && isSameRelease) {
                    return { ...state, isOpen: false };
                }
                return {
                    isOpen: true,
                    release: release || state.release,
                };
            });
        },
        reset: () => {
            lockedUntil = 0;
            set({ isOpen: false, release: null });
        },
    };
}

export const episodesPanelStore = createEpisodesPanelStore();
