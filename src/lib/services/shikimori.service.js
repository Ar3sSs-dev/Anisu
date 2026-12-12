/**
 * Shikimori API, OAuth2 & Fuzzy Match Sync Service for Anisu (Block 5.2)
 */

const SHIKIMORI_BASE = 'https://shikimori.one/api';
const DEFAULT_REDIRECT_URI = 'urn:ietf:wg:oauth:2.0:oob';
const MIN_FUZZY_CONFIDENCE = 0.55;

const STATUS_MAP_ANIX_TO_SHIKI = {
    1: 'watching',
    2: 'planned',
    3: 'completed',
    4: 'on_hold',
    5: 'dropped',
};

export function normalizeAnimeTitle(raw) {
    if (!raw || typeof raw !== 'string') return '';
    return raw
        .toLowerCase()
        .replace(/ё/g, 'е')
        .replace(/\[[^\]]*\]/g, ' ')
        .replace(/\(\s*(?:19|20)\d{2}\s*\)/g, ' ')
        .replace(/\b(tv|тв)\b/gi, ' ')
        .replace(/[^a-zа-я0-9\s]/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function getBigrams(str) {
    const bigrams = new Map();
    if (str.length < 2) return bigrams;
    for (let i = 0; i < str.length - 1; i++) {
        const bg = str.slice(i, i + 2);
        bigrams.set(bg, (bigrams.get(bg) || 0) + 1);
    }
    return bigrams;
}

export function diceSimilarity(a, b) {
    const s1 = normalizeAnimeTitle(a);
    const s2 = normalizeAnimeTitle(b);
    if (!s1 || !s2) return 0;
    if (s1 === s2) return 1;
    if (s1.length < 2 || s2.length < 2) {
        return s1 === s2 ? 1 : 0;
    }

    const bg1 = getBigrams(s1);
    const bg2 = getBigrams(s2);
    let intersection = 0;

    for (const [bg, count1] of bg1.entries()) {
        const count2 = bg2.get(bg) || 0;
        intersection += Math.min(count1, count2);
    }

    const total = (s1.length - 1) + (s2.length - 1);
    return total > 0 ? (2 * intersection) / total : 0;
}

function extractYear(val) {
    if (!val) return null;
    const match = String(val).match(/(19|20)\d{2}/);
    return match ? Number(match[0]) : null;
}

export function scoreReleaseMatch(anixRelease, shikiAnime) {
    if (!anixRelease || !shikiAnime) return 0;

    const anixTitles = [
        anixRelease.title_original,
        anixRelease.title_ru,
        anixRelease.title_alt,
    ].filter(Boolean);

    const shikiTitles = [
        shikiAnime.name,
        shikiAnime.russian,
        ...(Array.isArray(shikiAnime.english) ? shikiAnime.english : []),
    ].filter(Boolean);

    let bestTitleScore = 0;
    for (const at of anixTitles) {
        for (const st of shikiTitles) {
            const sim = diceSimilarity(at, st);
            if (sim > bestTitleScore) bestTitleScore = sim;
        }
    }

    let score = bestTitleScore;
    const anixYear = extractYear(anixRelease.year);
    const shikiYear = extractYear(shikiAnime.aired_on);

    if (anixYear && shikiYear) {
        const diff = Math.abs(anixYear - shikiYear);
        if (diff === 0) score += 0.12;
        else if (diff === 1) score += 0.04;
        else if (diff === 2) score -= 0.08;
        else if (diff >= 3) score -= 0.18;
    }

    const anixEps = Number(anixRelease.episodes_total_count || anixRelease.episodes_released_count || 0);
    const shikiEps = Number(shikiAnime.episodes || 0);
    if (anixEps > 0 && shikiEps > 0) {
        if (anixEps === shikiEps) score += 0.06;
        else if (Math.abs(anixEps - shikiEps) >= 6) score -= 0.06;
    }

    return Math.max(0, score);
}

export function selectBestShikimoriMatch(anixRelease, candidates) {
    if (!Array.isArray(candidates) || candidates.length === 0) return null;

    let best = null;
    let bestScore = -1;

    for (const item of candidates) {
        const sc = scoreReleaseMatch(anixRelease, item);
        if (sc > bestScore) {
            bestScore = sc;
            best = item;
        }
    }

    if (!best || bestScore < MIN_FUZZY_CONFIDENCE) return null;
    return { anime: best, confidence: Number(Math.min(1, bestScore).toFixed(3)) };
}

class ShikimoriService {
    constructor() {
        this.token = this.loadJson('shikimori_token', null);
        this.config = this.loadJson('shikimori_config', {
            clientId: '',
            clientSecret: '',
            redirectUri: DEFAULT_REDIRECT_URI,
            autoSync: true,
        });
        this.releaseMap = this.loadJson('shikimori_release_map', {});
        this.cachedUser = this.loadJson('shikimori_user', null);
        this.refreshPromise = null;
    }

    loadJson(key, fallback) {
        if (typeof localStorage === 'undefined') return fallback;
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (err) {
            console.warn(`[Shikimori] Corrupt storage key "${key}":`, err);
            return fallback;
        }
    }

    saveJson(key, value) {
        if (typeof localStorage === 'undefined') return;
        try {
            if (value === null) localStorage.removeItem(key);
            else localStorage.setItem(key, JSON.stringify(value));
        } catch (err) {
            console.error(`[Shikimori] Failed saving "${key}":`, err);
        }
    }

    getConfig() {
        return { ...this.config };
    }

    saveConfig(partial) {
        this.config = {
            ...this.config,
            ...partial,
            redirectUri: (partial.redirectUri || this.config.redirectUri || DEFAULT_REDIRECT_URI).trim(),
        };
        this.saveJson('shikimori_config', this.config);
        return this.getConfig();
    }

    saveToken(token) {
        this.token = token;
        this.saveJson('shikimori_token', token);
    }

    clearSession() {
        this.token = null;
        this.cachedUser = null;
        this.saveJson('shikimori_token', null);
        this.saveJson('shikimori_user', null);
    }

    isAuthenticated() {
        return Boolean(this.token?.access_token);
    }

    isTokenExpired() {
        if (!this.token?.created_at || !this.token?.expires_in) return false;
        const expiresAt = Number(this.token.created_at) + Number(this.token.expires_in);
        return Math.floor(Date.now() / 1000) >= expiresAt - 90;
    }

    async ensureValidToken() {
        if (!this.isAuthenticated()) return false;
        if (!this.isTokenExpired()) return true;
        if (!this.token?.refresh_token || !this.config?.clientId || !this.config?.clientSecret) {
            return Boolean(this.token?.access_token);
        }

        if (!this.refreshPromise) {
            this.refreshPromise = this.refreshAccessToken().finally(() => {
                this.refreshPromise = null;
            });
        }
        return await this.refreshPromise;
    }

    async refreshAccessToken() {
        if (typeof window === 'undefined' || !window.shikimoriApi?.refreshToken) {
            return false;
        }
        try {
            const res = await window.shikimoriApi.refreshToken({
                clientId: this.config.clientId,
                clientSecret: this.config.clientSecret,
                refreshToken: this.token.refresh_token,
            });
            if (res?.access_token) {
                this.saveToken(res);
                return true;
            }
            return false;
        } catch (err) {
            console.error('[Shikimori] Token refresh failed:', err);
            return false;
        }
    }

    async loginWithOAuth() {
        const { clientId, clientSecret, redirectUri } = this.config;
        if (!clientId || !clientSecret) {
            throw new Error('Укажите Client ID и Client Secret вашего OAuth-приложения Shikimori');
        }
        if (typeof window === 'undefined' || !window.shikimoriApi?.oauthLogin) {
            throw new Error('OAuth-мост Electron недоступен. Перезапустите приложение.');
        }

        const effectiveRedirect = redirectUri || DEFAULT_REDIRECT_URI;
        const result = await window.shikimoriApi.oauthLogin({
            clientId,
            redirectUri: effectiveRedirect,
        });

        if (!result?.code) {
            throw new Error(result?.error || 'Авторизация отменена пользователем');
        }
        return await this.exchangeCodeForToken(result.code, effectiveRedirect);
    }

    async exchangeCodeForToken(code, redirectUri = this.config.redirectUri || DEFAULT_REDIRECT_URI) {
        const { clientId, clientSecret } = this.config;
        if (!clientId || !clientSecret) {
            throw new Error('Не заполнены Client ID / Client Secret');
        }
        if (typeof window === 'undefined' || !window.shikimoriApi?.exchangeToken) {
            throw new Error('OAuth-мост Electron недоступен');
        }

        const tokenData = await window.shikimoriApi.exchangeToken({
            clientId,
            clientSecret,
            code: String(code).trim(),
            redirectUri,
        });

        if (!tokenData?.access_token) {
            throw new Error(tokenData?.error_description || tokenData?.error || 'Не удалось получить токен Shikimori');
        }

        this.saveToken(tokenData);
        const user = await this.getCurrentUser(true);
        await this.flushOfflineQueue();
        return { token: tokenData, user };
    }

    async apiFetch(path, options = {}) {
        await this.ensureValidToken();
        const headers = {
            'User-Agent': 'Anisu-Desktop-App',
            ...(options.headers || {}),
        };
        if (this.token?.access_token) {
            headers['Authorization'] = `Bearer ${this.token.access_token}`;
        }

        const resp = await fetch(`${SHIKIMORI_BASE}${path}`, {
            ...options,
            headers,
            signal: options.signal || AbortSignal.timeout(12000),
        });

        if (resp.status === 401 && this.token?.refresh_token) {
            const refreshed = await this.refreshAccessToken();
            if (refreshed) {
                headers['Authorization'] = `Bearer ${this.token.access_token}`;
                return await fetch(`${SHIKIMORI_BASE}${path}`, {
                    ...options,
                    headers,
                    signal: options.signal || AbortSignal.timeout(12000),
                });
            }
        }
        return resp;
    }

    async getCurrentUser(force = false) {
        if (!this.isAuthenticated()) return null;
        if (!force && this.cachedUser) return this.cachedUser;
        try {
            const resp = await this.apiFetch('/users/whoami');
            if (!resp.ok) return null;
            const user = await resp.json();
            this.cachedUser = user;
            this.saveJson('shikimori_user', user);
            return user;
        } catch (err) {
            console.error('[Shikimori] whoami error:', err);
            return null;
        }
    }

    async searchAnime(query) {
        if (!query) return [];
        try {
            const resp = await this.apiFetch(`/animes?search=${encodeURIComponent(query)}&limit=8`);
            if (!resp.ok) return [];
            return await resp.json();
        } catch (err) {
            console.error('[Shikimori] Search error:', err);
            return [];
        }
    }

    getMappedRelease(anixReleaseId) {
        return this.releaseMap[String(anixReleaseId)] || null;
    }

    linkRelease(anixReleaseId, shikiAnime, confidence = 1) {
        if (!anixReleaseId || !shikiAnime?.id) return null;
        const entry = {
            shikiId: shikiAnime.id,
            name: shikiAnime.name,
            russian: shikiAnime.russian || shikiAnime.name,
            episodes: Number(shikiAnime.episodes || 0),
            confidence,
            updatedAt: Date.now(),
        };
        this.releaseMap[String(anixReleaseId)] = entry;
        this.saveJson('shikimori_release_map', this.releaseMap);
        return entry;
    }

    async findBestMatch(anixRelease) {
        if (!anixRelease?.id) return null;
        const cached = this.getMappedRelease(anixRelease.id);
        if (cached) return cached;

        const queries = [anixRelease.title_original, anixRelease.title_ru].filter(Boolean);
        const allCandidates = [];
        const seenIds = new Set();

        for (const q of queries) {
            const list = await this.searchAnime(q);
            for (const item of list) {
                if (item?.id && !seenIds.has(item.id)) {
                    seenIds.add(item.id);
                    allCandidates.push(item);
                }
            }
            const early = selectBestShikimoriMatch(anixRelease, allCandidates);
            if (early && early.confidence >= 0.85) {
                return this.linkRelease(anixRelease.id, early.anime, early.confidence);
            }
        }

        const matched = selectBestShikimoriMatch(anixRelease, allCandidates);
        if (!matched) return null;
        return this.linkRelease(anixRelease.id, matched.anime, matched.confidence);
    }

    async syncEpisodeProgress(anixRelease, episodeNumber, totalEpisodes = 0) {
        if (!this.config?.autoSync || !this.isAuthenticated() || !anixRelease) {
            return { skipped: true };
        }

        const matched = await this.findBestMatch(anixRelease);
        if (!matched?.shikiId) {
            return { matched: false };
        }

        const epNum = Math.max(0, Number(episodeNumber) || 0);
        const total = Number(totalEpisodes || matched.episodes || 0);
        const status = total > 0 && epNum >= total ? 'completed' : 'watching';

        return await this.updateStatus(matched.shikiId, 'Anime', status, epNum, anixRelease.title_ru || matched.russian);
    }

    async updateStatus(targetId, targetType, status, episodesWatched = 0, label = '') {
        const normalizedStatus = STATUS_MAP_ANIX_TO_SHIKI[status] || status || 'watching';
        const item = {
            target_id: targetId,
            target_type: targetType || 'Anime',
            status: normalizedStatus,
            episodes: episodesWatched,
            label,
            timestamp: Date.now(),
        };

        if ((typeof navigator !== 'undefined' && !navigator.onLine) || !this.isAuthenticated()) {
            this.enqueueOfflineSync(item);
            return { queued: true };
        }

        try {
            const user = await this.getCurrentUser();
            if (!user?.id) {
                this.enqueueOfflineSync(item);
                return { queued: true };
            }

            const existingResp = await this.apiFetch(
                `/v2/user_rates?user_id=${user.id}&target_id=${targetId}&target_type=Anime`
            );
            let finalEpisodes = episodesWatched;
            let finalStatus = normalizedStatus;

            if (existingResp.ok) {
                const existing = await existingResp.json();
                if (Array.isArray(existing) && existing[0]) {
                    finalEpisodes = Math.max(Number(existing[0].episodes || 0), episodesWatched);
                    if (existing[0].status === 'completed') finalStatus = 'completed';
                }
            }

            const resp = await this.apiFetch('/v2/user_rates', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user_rate: {
                        user_id: user.id,
                        target_id: targetId,
                        target_type: 'Anime',
                        status: finalStatus,
                        episodes: finalEpisodes,
                    },
                }),
            });

            if (!resp.ok) {
                throw new Error(`Shikimori HTTP ${resp.status}`);
            }

            return { success: true, queued: false, status: finalStatus, episodes: finalEpisodes, label };
        } catch (err) {
            console.error('[Shikimori] Sync failed, queueing offline:', err);
            this.enqueueOfflineSync(item);
            return { queued: true };
        }
    }

    getOfflineQueue() {
        return this.loadJson('shikimoriSyncQueue', []);
    }

    enqueueOfflineSync(item) {
        const queue = this.getOfflineQueue();
        const existingIdx = queue.findIndex((q) => q.target_id === item.target_id);
        if (existingIdx >= 0) {
            queue[existingIdx] = {
                ...item,
                episodes: Math.max(Number(queue[existingIdx].episodes || 0), Number(item.episodes || 0)),
            };
        } else {
            queue.push(item);
        }
        this.saveJson('shikimoriSyncQueue', queue);
    }

    async flushOfflineQueue() {
        if ((typeof navigator !== 'undefined' && !navigator.onLine) || !this.isAuthenticated()) {
            return { flushed: 0, remaining: this.getOfflineQueue().length };
        }

        const queue = this.getOfflineQueue();
        if (queue.length === 0) return { flushed: 0, remaining: 0 };

        const remaining = [];
        let flushed = 0;

        for (const item of queue) {
            const res = await this.updateStatus(item.target_id, item.target_type, item.status, item.episodes, item.label);
            if (res?.queued) remaining.push(item);
            else if (res?.success) flushed++;
        }

        this.saveJson('shikimoriSyncQueue', remaining);
        return { flushed, remaining: remaining.length };
    }
}

export const shikimori = new ShikimoriService();
