/**
 * Instant Pre-Buffering Service for Anisu Player (Block 5.2)
 * Pre-resolves next episode direct links and warms up HTTP/browser cache
 * for the first ~30% of HLS segments (or initial MP4 byte range) once the
 * current episode reaches 70% playback progress.
 */

const MAX_PREBUFFER_SEGMENTS = 12;
const MIN_PREBUFFER_SEGMENTS = 2;
const PREBUFFER_SEGMENT_RATIO = 0.30;
const MP4_PREBUFFER_BYTES = 4 * 1024 * 1024; // 4 MB warm-up
const RESOLVED_TTL_MS = 10 * 60 * 1000;

function resolveRelativeUrl(uri, baseUrl) {
    try {
        return new URL(uri, baseUrl).href;
    } catch (e) {
        console.warn('[PreBuffer] Invalid segment URL:', uri, e);
        return null;
    }
}

export function extractMediaPlaylistUrl(masterText, baseUrl) {
    const lines = masterText.split(/\r?\n/).map((l) => l.trim());
    let bestUrl = null;
    let bestBandwidth = -1;

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line.startsWith('#EXT-X-STREAM-INF')) continue;

        const bwMatch = line.match(/BANDWIDTH=(\d+)/);
        const bw = bwMatch ? Number(bwMatch[1]) : 0;
        const nextLine = lines[i + 1];
        if (!nextLine || nextLine.startsWith('#')) continue;

        if (bw >= bestBandwidth) {
            bestBandwidth = bw;
            bestUrl = resolveRelativeUrl(nextLine, baseUrl);
        }
    }
    return bestUrl;
}

export function parseHlsSegmentUrls(playlistText, baseUrl) {
    const urls = [];
    const lines = playlistText.split(/\r?\n/).map((l) => l.trim());

    for (const line of lines) {
        if (!line || line.startsWith('#')) continue;
        const resolved = resolveRelativeUrl(line, baseUrl);
        if (resolved) urls.push(resolved);
    }
    return urls;
}

export function computePrebufferCount(totalSegments) {
    if (!Number.isFinite(totalSegments) || totalSegments <= 0) return 0;
    const raw = Math.ceil(totalSegments * PREBUFFER_SEGMENT_RATIO);
    return Math.min(totalSegments, Math.max(MIN_PREBUFFER_SEGMENTS, Math.min(MAX_PREBUFFER_SEGMENTS, raw)));
}

class PrebufferService {
    constructor() {
        this.activeController = null;
        this.resolvedCache = new Map();
        this.prebufferedKeys = new Set();
        this.currentKey = null;
    }

    getCacheKey(releaseId, position) {
        return `${releaseId ?? 'unknown'}_${position ?? 0}`;
    }

    getResolvedEpisode(releaseId, position) {
        const key = this.getCacheKey(releaseId, position);
        const entry = this.resolvedCache.get(key);
        if (!entry) return null;
        if (Date.now() - entry.timestamp > RESOLVED_TTL_MS) {
            this.resolvedCache.delete(key);
            return null;
        }
        return entry;
    }

    setResolvedEpisode(releaseId, position, data) {
        const key = this.getCacheKey(releaseId, position);
        this.resolvedCache.set(key, {
            ...data,
            timestamp: Date.now(),
        });
    }

    hasPrebuffered(releaseId, position) {
        return this.prebufferedKeys.has(this.getCacheKey(releaseId, position));
    }

    cancel() {
        if (this.activeController) {
            this.activeController.abort();
            this.activeController = null;
        }
    }

    clear() {
        this.cancel();
        this.resolvedCache.clear();
        this.prebufferedKeys.clear();
        this.currentKey = null;
    }

    async fetchTextWithSignal(url, signal) {
        const resp = await fetch(url, { signal, priority: 'low' });
        if (!resp.ok) {
            throw new Error(`HTTP ${resp.status} fetching ${url}`);
        }
        return await resp.text();
    }

    async prebufferHls(manifestUrl, signal) {
        let playlistUrl = manifestUrl;
        let playlistText = await this.fetchTextWithSignal(playlistUrl, signal);

        if (playlistText.includes('#EXT-X-STREAM-INF')) {
            const subUrl = extractMediaPlaylistUrl(playlistText, playlistUrl);
            if (!subUrl) return 0;
            playlistUrl = subUrl;
            playlistText = await this.fetchTextWithSignal(playlistUrl, signal);
        }

        const segments = parseHlsSegmentUrls(playlistText, playlistUrl);
        const targetCount = computePrebufferCount(segments.length);
        let fetched = 0;

        for (let i = 0; i < targetCount; i++) {
            if (signal.aborted) break;
            const segUrl = segments[i];
            const segResp = await fetch(segUrl, { signal, priority: 'low' });
            if (segResp.ok) {
                await segResp.arrayBuffer();
                fetched++;
            }
        }
        return fetched;
    }

    async prebufferMp4(url, signal) {
        const resp = await fetch(url, {
            signal,
            priority: 'low',
            headers: { Range: `bytes=0-${MP4_PREBUFFER_BYTES - 1}` },
        });
        if (!resp.ok && resp.status !== 206) {
            throw new Error(`HTTP ${resp.status} prebuffering MP4`);
        }
        await resp.arrayBuffer();
        return 1;
    }

    async startPrebuffer(releaseId, episode, resolveStreamsFn, onComplete = null) {
        if (!episode || !resolveStreamsFn) return false;
        const key = this.getCacheKey(releaseId, episode.position);
        if (this.prebufferedKeys.has(key) || this.currentKey === key) return false;

        this.cancel();
        this.currentKey = key;
        const controller = new AbortController();
        this.activeController = controller;

        try {
            let resolved = this.getResolvedEpisode(releaseId, episode.position);
            if (!resolved) {
                resolved = await resolveStreamsFn(episode);
                if (controller.signal.aborted || !resolved?.link) return false;
                this.setResolvedEpisode(releaseId, episode.position, resolved);
            }

            const link = resolved.link;
            const isMp4 = new URL(link).pathname.toLowerCase().endsWith('.mp4');
            const count = isMp4
                ? await this.prebufferMp4(link, controller.signal)
                : await this.prebufferHls(link, controller.signal);

            if (!controller.signal.aborted) {
                this.prebufferedKeys.add(key);
                console.log(`[PreBuffer] Ready ep ${episode.position} (${count} chunk(s) warmed)`);
                if (typeof onComplete === 'function') onComplete(episode, count);
                return true;
            }
            return false;
        } catch (err) {
            if (err?.name !== 'AbortError') {
                console.warn('[PreBuffer] Background prebuffer failed:', err?.message || err);
            }
            return false;
        } finally {
            if (this.activeController === controller) {
                this.activeController = null;
            }
            if (this.currentKey === key) {
                this.currentKey = null;
            }
        }
    }
}

export const prebufferService = new PrebufferService();
