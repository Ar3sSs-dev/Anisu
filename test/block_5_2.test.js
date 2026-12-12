import { describe, it, expect } from 'vitest';
import {
    extractMediaPlaylistUrl,
    parseHlsSegmentUrls,
    computePrebufferCount,
} from '../src/lib/services/prebuffer.service.js';
import {
    normalizeAnimeTitle,
    diceSimilarity,
    selectBestShikimoriMatch,
} from '../src/lib/services/shikimori.service.js';
import {
    generateRoomCode,
    encodeManualSignal,
    decodeManualSignal,
    computeCompensatedTime,
} from '../src/lib/services/watchParty.service.js';

describe('Block 5.2 Services Verification', () => {
    describe('Instant Pre-Buffering (prebuffer.service.js)', () => {
        it('picks highest bandwidth variant from HLS master playlist', () => {
            const master = [
                '#EXTM3U',
                '#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360',
                '360/index.m3u8',
                '#EXT-X-STREAM-INF:BANDWIDTH=2400000,RESOLUTION=1920x1080',
                '1080/index.m3u8',
            ].join('\n');
            const url = extractMediaPlaylistUrl(master, 'https://cdn.example.com/hls/master.m3u8');
            expect(url).toBe('https://cdn.example.com/hls/1080/index.m3u8');
        });

        it('parses HLS media segment URLs and ignores comment directives', () => {
            const media = [
                '#EXTM3U',
                '#EXT-X-TARGETDURATION:10',
                '#EXTINF:10.0,',
                'seg_000.ts',
                '#EXTINF:10.0,',
                '/abs/seg_001.ts',
            ].join('\n');
            const segs = parseHlsSegmentUrls(media, 'https://cdn.example.com/hls/1080/index.m3u8');
            expect(segs).toEqual([
                'https://cdn.example.com/hls/1080/seg_000.ts',
                'https://cdn.example.com/abs/seg_001.ts',
            ]);
        });

        it('computes 30% segment count bounded cleanly between 2 and 12', () => {
            expect(computePrebufferCount(0)).toBe(0);
            expect(computePrebufferCount(1)).toBe(1);
            expect(computePrebufferCount(4)).toBe(2);
            expect(computePrebufferCount(20)).toBe(6);
            expect(computePrebufferCount(100)).toBe(12);
        });
    });

    describe('Shikimori Fuzzy Matcher (shikimori.service.js)', () => {
        it('normalizes Russian/English anime titles removing bracket tags', () => {
            expect(normalizeAnimeTitle('Провожающая в последний путь Фрирен [ТВ-1] (2023)'))
                .toBe('провожающая в последний путь фрирен');
            expect(normalizeAnimeTitle('Sousou no Frieren (TV)')).toBe('sousou no frieren');
        });

        it('computes Dice bigram similarity accurately', () => {
            expect(diceSimilarity('Attack on Titan', 'Attack on Titan')).toBe(1);
            expect(diceSimilarity('Steins;Gate', 'Steins Gate')).toBeGreaterThan(0.8);
            expect(diceSimilarity('Naruto', 'Bleach')).toBeLessThan(0.3);
        });

        it('selects best matching anime using title + release year disambiguation', () => {
            const anixRelease = {
                id: 123,
                title_original: 'Bocchi the Rock!',
                title_ru: 'Одинокий рокер!',
                year: '2022',
                episodes_total_count: 12,
            };
            const candidates = [
                { id: 1, name: 'Bocchi the Rock! Movie', russian: 'Одинокий рокер! Фильм', aired_on: '2024-06-07', episodes: 1 },
                { id: 47917, name: 'Bocchi the Rock!', russian: 'Одинокий рокер!', aired_on: '2022-10-09', episodes: 12 },
            ];
            const match = selectBestShikimoriMatch(anixRelease, candidates);
            expect(match).not.toBeNull();
            expect(match.anime.id).toBe(47917);
            expect(match.confidence).toBeGreaterThan(0.9);
        });

        it('returns null when no candidate meets minimum confidence threshold', () => {
            const match = selectBestShikimoriMatch(
                { title_original: 'Completely Unrelated Anime', year: '2025' },
                [{ id: 99, name: 'Dragon Ball Z', aired_on: '1989-04-26' }],
            );
            expect(match).toBeNull();
        });
    });

    describe('P2P Watch Party (watchParty.service.js)', () => {
        it('generates unambiguous 6-char room code', () => {
            const code = generateRoomCode(6);
            expect(code).toMatch(/^[A-Z2-9]{6}$/);
        });

        it('roundtrips manual SDP signal tokens safely', () => {
            const desc = { type: 'offer', sdp: 'v=0\r\no=- 123 2 IN IP4 127.0.0.1\r\n' };
            const token = encodeManualSignal(desc);
            expect(token.startsWith('ANISU-WP:')).toBe(true);
            expect(decodeManualSignal(token)).toEqual(desc);
        });

        it('compensates playback timestamp by half RTT only when playing', () => {
            expect(computeCompensatedTime({ time: 120.0, paused: false }, 100)).toBeCloseTo(120.05, 4);
            expect(computeCompensatedTime({ time: 120.0, paused: true }, 100)).toBe(120.0);
        });
    });
});
