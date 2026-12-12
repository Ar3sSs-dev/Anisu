/**
 * AniSkip & Shikimori resolution service for Anisu
 * Resolves MyAnimeList ID and fetches opening/ending skip intervals via api.aniskip.com
 */

class AniSkipService {
    constructor() {
        this.malIdCache = new Map();
        this.skipCache = new Map();
    }

    /**
     * Extracts search terms from Anixart release metadata
     */
    extractSearchQueries(release) {
        if (!release) return [];
        const queries = [];
        if (release.title_original && typeof release.title_original === 'string') {
            queries.push(release.title_original.trim());
        }
        if (release.title_alt && typeof release.title_alt === 'string') {
            queries.push(release.title_alt.trim());
        }
        if (release.title_ru && typeof release.title_ru === 'string') {
            queries.push(release.title_ru.trim());
        }
        if (release.title && typeof release.title === 'string') {
            queries.push(release.title.trim());
        }
        return Array.from(new Set(queries.filter(q => q.length > 0)));
    }

    /**
     * Resolves MyAnimeList ID for a given release using Shikimori API
     */
    async resolveMalId(release) {
        if (!release) return null;
        const releaseId = release.id || release['@id'];
        if (releaseId && this.malIdCache.has(`rel_${releaseId}`)) {
            return this.malIdCache.get(`rel_${releaseId}`);
        }

        const queries = this.extractSearchQueries(release);
        if (queries.length === 0) return null;

        for (const query of queries) {
            try {
                const url = `https://shikimori.one/api/animes?search=${encodeURIComponent(query)}&limit=1`;
                const resp = await fetch(url, {
                    headers: { 'User-Agent': 'Anisu-App/3.1 (Desktop Electron Client)' }
                });
                if (!resp.ok) continue;
                const list = await resp.json();
                if (Array.isArray(list) && list.length > 0 && list[0]?.id) {
                    const malId = Number(list[0].id);
                    if (malId > 0) {
                        if (releaseId) this.malIdCache.set(`rel_${releaseId}`, malId);
                        this.malIdCache.set(query, malId);
                        return malId;
                    }
                }
            } catch (e) {
                console.warn('[AniSkip] Shikimori search failed for query:', query, e);
            }
        }

        return null;
    }

    /**
     * Fetches opening (op) and ending (ed) skip timestamps from AniSkip API
     * @param {Object} release - Anixart release object
     * @param {number|string} episodeNumber - Episode number (position)
     * @param {number} [episodeLength=0] - Video duration in seconds
     * @returns {Promise<{ op: { start: number, end: number } | null, ed: { start: number, end: number } | null } | null>}
     */
    async getEpisodeSkips(release, episodeNumber, episodeLength = 0) {
        const epNum = Number(episodeNumber);
        if (!epNum || epNum <= 0) return null;

        const malId = await this.resolveMalId(release);
        if (!malId) return null;

        const cacheKey = `${malId}_${epNum}`;
        if (this.skipCache.has(cacheKey)) {
            return this.skipCache.get(cacheKey);
        }

        try {
            const lengthParam = Math.round(Number(episodeLength)) || 0;
            const url = `https://api.aniskip.com/v2/skip-times/${malId}/${epNum}?types=op&types=ed&episodeLength=${lengthParam}`;
            const resp = await fetch(url);
            if (!resp.ok) {
                this.skipCache.set(cacheKey, null);
                return null;
            }

            const data = await resp.json();
            if (!data || !data.found || !Array.isArray(data.results)) {
                this.skipCache.set(cacheKey, null);
                return null;
            }

            let opInterval = null;
            let edInterval = null;

            for (const item of data.results) {
                if (item.skipType === 'op' && item.interval) {
                    const s = Number(item.interval.startTime);
                    const e = Number(item.interval.endTime);
                    if (!isNaN(s) && !isNaN(e) && e > s) {
                        opInterval = { start: s, end: e };
                    }
                } else if (item.skipType === 'ed' && item.interval) {
                    const s = Number(item.interval.startTime);
                    const e = Number(item.interval.endTime);
                    if (!isNaN(s) && !isNaN(e) && e > s) {
                        edInterval = { start: s, end: e };
                    }
                }
            }

            const result = { op: opInterval, ed: edInterval };
            this.skipCache.set(cacheKey, result);
            return result;
        } catch (err) {
            console.warn('[AniSkip] Failed to fetch skip times from api.aniskip.com:', err);
            return null;
        }
    }
}

export const aniskipService = new AniSkipService();