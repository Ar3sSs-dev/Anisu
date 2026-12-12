import { writable } from 'svelte/store';

const { subscribe, set } = writable(null);

let _instance = null;

const baseStore = {
    subscribe,
    init(instance) {
        _instance = instance;
        set(instance);
    },
    get() {
        if (_instance) return _instance;
        if (typeof window !== "undefined" && window.anixApi) return window.anixApi;
        throw new Error('[anixApi] API not initialized yet. Call anixApi.init() first.');
    }
};

export const anixApi = new Proxy(baseStore, {
    get(target, prop, receiver) {
        if (prop in target) {
            return Reflect.get(target, prop, receiver);
        }
        if (_instance && prop in _instance) {
            return _instance[prop];
        }
        if (typeof window !== "undefined" && window.anixApi && prop in window.anixApi) {
            return window.anixApi[prop];
        }
        return undefined;
    }
});
