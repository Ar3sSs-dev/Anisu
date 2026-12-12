/**
 * P2P Watch Party Service via WebRTC DataChannel (Block 5.2)
 * Supports automatic 6-char room code signaling (ntfy.sh HTTPS/SSE relay)
 * plus manual SDP copy-paste fallback and RTT latency compensation.
 */

const SIGNAL_BASE = 'https://ntfy.sh';
const SIGNAL_PREFIX = 'anisu-wp-v1-';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ICE_GATHER_TIMEOUT_MS = 4500;
const PING_INTERVAL_MS = 4000;
export const SYNC_DEADBAND_SEC = 0.65;

export function generateRoomCode(length = 6) {
    let code = '';
    for (let i = 0; i < length; i++) {
        code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    return code;
}

export function encodeManualSignal(desc) {
    if (!desc) return '';
    const json = JSON.stringify({ type: desc.type, sdp: desc.sdp });
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return `ANISU-WP:${btoa(bin)}`;
}

export function decodeManualSignal(token) {
    const clean = String(token || '').trim().replace(/^ANISU-WP:/, '');
    if (!clean) throw new Error('Пустой код сигнала');
    const bin = atob(clean);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed?.type || !parsed?.sdp) {
        throw new Error('Некорректный формат SDP-сигнала');
    }
    return parsed;
}

export function computeCompensatedTime(msg, rttMs = 0) {
    const baseTime = Number(msg?.time || 0);
    if (msg?.paused) return baseTime;
    const halfRttSec = Math.max(0, Number(rttMs || 0)) / 2000;
    return baseTime + Math.min(halfRttSec, 2.0);
}

function waitForIceComplete(pc, timeoutMs = ICE_GATHER_TIMEOUT_MS) {
    if (pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise((resolve) => {
        const timer = setTimeout(() => {
            pc.removeEventListener('icegatheringstatechange', onChange);
            resolve();
        }, timeoutMs);
        const onChange = () => {
            if (pc.iceGatheringState === 'complete') {
                clearTimeout(timer);
                pc.removeEventListener('icegatheringstatechange', onChange);
                resolve();
            }
        };
        pc.addEventListener('icegatheringstatechange', onChange);
    });
}

class WatchPartyService {
    constructor() {
        this.peerConnection = null;
        this.dataChannel = null;
        this.eventSource = null;
        this.pingTimer = null;
        this.offerBroadcastTimer = null;
        this.isHost = false;
        this.roomId = null;
        this.peerId = Math.random().toString(36).slice(2, 10);
        this.status = 'idle'; // idle | signaling | waiting | connecting | connected | error | disconnected
        this.rttMs = 0;
        this.localOfferToken = '';
        this.onSyncCallback = null;
        this.onStatusChangeCallback = null;
        this.onMetricsCallback = null;
        this.iceServers = [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' },
        ];
    }

    setStatus(nextStatus, detail = '') {
        this.status = nextStatus;
        if (this.onStatusChangeCallback) {
            this.onStatusChangeCallback(nextStatus, detail);
        }
    }

    initPeerConnection() {
        this.peerConnection = new RTCPeerConnection({ iceServers: this.iceServers });
        this.peerConnection.ondatachannel = (event) => {
            this.dataChannel = event.channel;
            this.setupDataChannel(this.dataChannel);
        };
        this.peerConnection.onconnectionstatechange = () => {
            const state = this.peerConnection?.connectionState;
            if (state === 'failed' || state === 'disconnected') {
                this.setStatus('disconnected', 'P2P соединение потеряно');
            }
        };
    }

    setupDataChannel(channel) {
        channel.onopen = () => {
            this.stopSignaling();
            this.setStatus('connected', 'P2P канал открыт');
            this.startHeartbeat();
        };
        channel.onclose = () => {
            this.stopHeartbeat();
            this.setStatus('disconnected', 'Собеседник отключился');
        };
        channel.onmessage = (event) => this.handleDataMessage(event.data);
    }

    handleDataMessage(raw) {
        try {
            const msg = JSON.parse(raw);
            if (msg?.type === 'PING') {
                this.sendRaw({ type: 'PONG', sentAt: msg.sentAt });
                return;
            }
            if (msg?.type === 'PONG' && typeof msg.sentAt === 'number') {
                const sample = Math.max(0, Date.now() - msg.sentAt);
                this.rttMs = this.rttMs ? Math.round(this.rttMs * 0.6 + sample * 0.4) : sample;
                if (this.onMetricsCallback) this.onMetricsCallback({ rttMs: this.rttMs });
                return;
            }
            if (msg?.type === 'SYNC' && this.onSyncCallback) {
                const compensatedTime = computeCompensatedTime(msg, this.rttMs);
                this.onSyncCallback({ ...msg, compensatedTime });
            }
        } catch (err) {
            console.error('[WatchParty] Invalid P2P message:', err);
        }
    }

    sendRaw(obj) {
        if (!this.dataChannel || this.dataChannel.readyState !== 'open') return false;
        this.dataChannel.send(JSON.stringify(obj));
        return true;
    }

    startHeartbeat() {
        this.stopHeartbeat();
        this.sendRaw({ type: 'PING', sentAt: Date.now() });
        this.pingTimer = setInterval(() => {
            this.sendRaw({ type: 'PING', sentAt: Date.now() });
        }, PING_INTERVAL_MS);
    }

    stopHeartbeat() {
        if (this.pingTimer) {
            clearInterval(this.pingTimer);
            this.pingTimer = null;
        }
    }

    stopSignaling() {
        if (this.eventSource) {
            this.eventSource.close();
            this.eventSource = null;
        }
        if (this.offerBroadcastTimer) {
            clearInterval(this.offerBroadcastTimer);
            this.offerBroadcastTimer = null;
        }
    }

    async publishSignal(code, payload) {
        const resp = await fetch(`${SIGNAL_BASE}/${SIGNAL_PREFIX}${code}`, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ ...payload, peerId: this.peerId, ts: Date.now() }),
            signal: AbortSignal.timeout(8000),
        });
        if (!resp.ok) throw new Error(`Signaling HTTP ${resp.status}`);
    }

    parseNtfyEnvelope(rawData) {
        try {
            const outer = JSON.parse(rawData);
            if (!outer?.message) return null;
            return JSON.parse(outer.message);
        } catch (err) {
            console.warn('[WatchParty] Skip non-JSON ntfy packet:', err.message);
            return null;
        }
    }

    async hostRoom() {
        this.leaveRoom();
        this.isHost = true;
        this.roomId = generateRoomCode(6);
        this.setStatus('signaling', 'Подготовка комнаты...');
        this.initPeerConnection();

        this.dataChannel = this.peerConnection.createDataChannel('watchPartySync', { ordered: true });
        this.setupDataChannel(this.dataChannel);

        const offer = await this.peerConnection.createOffer();
        await this.peerConnection.setLocalDescription(offer);
        await waitForIceComplete(this.peerConnection);

        const fullOffer = this.peerConnection.localDescription;
        this.localOfferToken = encodeManualSignal(fullOffer);

        this.subscribeHostSignaling(this.roomId);
        await this.publishSignal(this.roomId, { role: 'host', type: 'offer', sdp: fullOffer });
        this.setStatus('waiting', `Ожидание зрителя (${this.roomId})...`);
        return { roomId: this.roomId, offerToken: this.localOfferToken };
    }

    subscribeHostSignaling(code) {
        if (typeof EventSource === 'undefined') return;
        this.eventSource = new EventSource(`${SIGNAL_BASE}/${SIGNAL_PREFIX}${code}/sse`);
        this.eventSource.onmessage = async (event) => {
            const inner = this.parseNtfyEnvelope(event.data);
            if (!inner || inner.peerId === this.peerId) return;
            if (inner.role === 'guest' && inner.type === 'answer' && inner.sdp && !this.peerConnection?.currentRemoteDescription) {
                try {
                    this.setStatus('connecting', 'Установка P2P канала...');
                    await this.peerConnection.setRemoteDescription(new RTCSessionDescription(inner.sdp));
                } catch (err) {
                    this.setStatus('error', err.message);
                }
            }
        };
        this.eventSource.onerror = () => {
            console.warn('[WatchParty] SSE signaling hiccup, fallback token still available');
        };
    }

    async fetchLatestOffer(code, timeoutMs = 15000) {
        const pollResp = await fetch(`${SIGNAL_BASE}/${SIGNAL_PREFIX}${code}/json?poll=1&since=30m`, {
            signal: AbortSignal.timeout(8000),
        });
        if (pollResp.ok) {
            const lines = (await pollResp.text()).split('\n').filter(Boolean);
            for (let i = lines.length - 1; i >= 0; i--) {
                const inner = this.parseNtfyEnvelope(lines[i]);
                if (inner?.role === 'host' && inner?.type === 'offer' && inner?.sdp) {
                    return inner.sdp;
                }
            }
        }
        return await this.waitForOfferViaSse(code, timeoutMs);
    }

    waitForOfferViaSse(code, timeoutMs) {
        if (typeof EventSource === 'undefined') {
            return Promise.reject(new Error('Комната не найдена'));
        }
        return new Promise((resolve, reject) => {
            const es = new EventSource(`${SIGNAL_BASE}/${SIGNAL_PREFIX}${code}/sse`);
            this.eventSource = es;
            const timer = setTimeout(() => {
                es.close();
                reject(new Error('Комната с таким кодом не найдена'));
            }, timeoutMs);
            es.onmessage = (event) => {
                const inner = this.parseNtfyEnvelope(event.data);
                if (inner?.role === 'host' && inner?.type === 'offer' && inner?.sdp) {
                    clearTimeout(timer);
                    es.close();
                    resolve(inner.sdp);
                }
            };
        });
    }

    async joinRoom(rawCode) {
        const code = String(rawCode || '').trim().toUpperCase();
        if (code.length < 4) throw new Error('Введите 6-значный код комнаты');

        this.leaveRoom();
        this.isHost = false;
        this.roomId = code;
        this.setStatus('signaling', 'Поиск комнаты...');
        this.initPeerConnection();

        const offerSdp = await this.fetchLatestOffer(code);
        this.setStatus('connecting', 'Подключение к хосту...');
        await this.peerConnection.setRemoteDescription(new RTCSessionDescription(offerSdp));

        const answer = await this.peerConnection.createAnswer();
        await this.peerConnection.setLocalDescription(answer);
        await waitForIceComplete(this.peerConnection);

        await this.publishSignal(code, {
            role: 'guest',
            type: 'answer',
            sdp: this.peerConnection.localDescription,
        });
        return { roomId: code };
    }

    async joinWithManualOffer(offerToken) {
        const offerSdp = decodeManualSignal(offerToken);
        this.leaveRoom();
        this.isHost = false;
        this.roomId = 'MANUAL';
        this.initPeerConnection();
        await this.peerConnection.setRemoteDescription(new RTCSessionDescription(offerSdp));
        const answer = await this.peerConnection.createAnswer();
        await this.peerConnection.setLocalDescription(answer);
        await waitForIceComplete(this.peerConnection);
        this.setStatus('waiting', 'Передайте Answer-код хосту');
        return encodeManualSignal(this.peerConnection.localDescription);
    }

    async acceptManualAnswer(answerToken) {
        if (!this.peerConnection) throw new Error('Сначала создайте комнату');
        const answerSdp = decodeManualSignal(answerToken);
        this.setStatus('connecting', 'Установка P2P...');
        await this.peerConnection.setRemoteDescription(new RTCSessionDescription(answerSdp));
    }

    sendSync(action, currentTime, isPaused, episodePosition = null) {
        return this.sendRaw({
            type: 'SYNC',
            action,
            time: currentTime,
            paused: isPaused,
            episode: episodePosition,
            sentAt: Date.now(),
        });
    }

    setSyncHandler(callback) {
        this.onSyncCallback = callback;
    }

    setStatusHandler(callback) {
        this.onStatusChangeCallback = callback;
    }

    setMetricsHandler(callback) {
        this.onMetricsCallback = callback;
    }

    leaveRoom() {
        this.stopSignaling();
        this.stopHeartbeat();
        if (this.dataChannel) {
            this.dataChannel.close();
            this.dataChannel = null;
        }
        if (this.peerConnection) {
            this.peerConnection.close();
            this.peerConnection = null;
        }
        this.roomId = null;
        this.isHost = false;
        this.rttMs = 0;
        this.localOfferToken = '';
        this.setStatus('idle', '');
    }
}

export const watchParty = new WatchPartyService();
