import { cubicOut } from "svelte/easing";

/**
 * High-performance GPU-composited drawer transition for sidebars and docked panels.
 * Animates width and opacity monotonically, eliminating flexbox layout snapping and CLS.
 */
export function drawerTransition(node, { width = 320, duration = 280 } = {}) {
    return {
        duration,
        easing: cubicOut,
        css: (t) => `
            width: ${t * width}px;
            min-width: 0px;
            max-width: ${width}px;
            opacity: ${t};
            overflow: hidden;
            will-change: width, opacity;
        `
    };
}
