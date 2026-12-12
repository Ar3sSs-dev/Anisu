import { describe, it, expect, beforeEach, vi } from 'vitest';
import { episodesPanelStore } from '../src/app/components/stores/episodesPanelStore.js';

describe('Episodes Panel & Notifications Cooldown Guard', () => {
    beforeEach(() => {
        episodesPanelStore.reset();
        vi.useRealTimers();
    });

    it('should open and close store normally with single clicks', () => {
        let state;
        const unsubscribe = episodesPanelStore.subscribe(val => state = val);

        expect(state.isOpen).toBe(false);

        episodesPanelStore.open({ id: 101, title: 'Release 101' });
        expect(state.isOpen).toBe(true);
        expect(state.release.id).toBe(101);

        unsubscribe();
    });

    it('should block rapid repeated toggles within the 320ms cooldown period', () => {
        let state;
        const unsubscribe = episodesPanelStore.subscribe(val => state = val);

        // Click 1 at t=0
        episodesPanelStore.toggle({ id: 101 });
        expect(state.isOpen).toBe(true);
        expect(episodesPanelStore.isLocked()).toBe(true);

        // Rapid click 2 at t=50ms (within cooldown) - must be rejected
        episodesPanelStore.toggle({ id: 101 });
        expect(state.isOpen).toBe(true); // Still open! Does not reset to false mid-animation

        // Rapid click 3 at t=150ms - must also be rejected
        episodesPanelStore.close();
        expect(state.isOpen).toBe(true); // Still open!

        unsubscribe();
    });

    it('should accept next toggle after cooldown period (> 320ms)', async () => {
        let state;
        const unsubscribe = episodesPanelStore.subscribe(val => state = val);

        // Click 1: open
        episodesPanelStore.toggle({ id: 202 });
        expect(state.isOpen).toBe(true);

        // Wait for cooldown to expire (330ms)
        await new Promise(resolve => setTimeout(resolve, 330));
        expect(episodesPanelStore.isLocked()).toBe(false);

        // Click 2: now accepted and closes smoothly
        episodesPanelStore.toggle({ id: 202 });
        expect(state.isOpen).toBe(false);

        unsubscribe();
    });

    it('should allow force=true to bypass cooldown on navigation or reset', () => {
        let state;
        const unsubscribe = episodesPanelStore.subscribe(val => state = val);

        episodesPanelStore.open({ id: 303 });
        expect(state.isOpen).toBe(true);
        expect(episodesPanelStore.isLocked()).toBe(true);

        // Immediate force close (e.g. user navigated to Search or Home)
        episodesPanelStore.close(true);
        expect(state.isOpen).toBe(false);
        expect(episodesPanelStore.isLocked()).toBe(false);

        unsubscribe();
    });
});
