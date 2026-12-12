import { writable } from 'svelte/store';

export const pageHistory = writable([]);
export const pageForwardHistory = writable([]);