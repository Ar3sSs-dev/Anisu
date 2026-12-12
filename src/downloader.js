const { ipcMain, app, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const { spawn } = require('child_process');
let ffmpegPath = null;
try {
    const ffmpegInstaller = require('@ffmpeg-installer/ffmpeg');
    ffmpegPath = ffmpegInstaller.path;
    if (ffmpegPath && ffmpegPath.includes('app.asar')) {
        ffmpegPath = ffmpegPath.replace('app.asar', 'app.asar.unpacked');
    }
} catch (err) {
    console.warn('[Downloader] ffmpeg unavailable:', err?.message || err);
}

// ── paths ────────────────────────────────────────────────────────────────────
const offlineLibraryPath = path.join(app.getPath("userData"), "offline_library.json");
const offlineStoragePath = path.join(app.getPath("userData"), "offline_storage");
const logFilePath       = path.join(app.getPath("userData"), "anisu_downloads.log");

if (!fs.existsSync(offlineStoragePath)) {
    fs.mkdirSync(offlineStoragePath, { recursive: true });
}

// ── log helper ───────────────────────────────────────────────────────────────
function logDownload(tag, message) {
    const line = `[${new Date().toISOString()}] [${tag}] ${message}\n`;
    console.log(line.trim());
    try { fs.appendFileSync(logFilePath, line, 'utf8'); } catch (_) {}
}

// ── path sanitization & folder resolution ──────────────────────────────────
function sanitizeFileSystemName(name, maxLength = 50) {
    if (!name || typeof name !== 'string') return 'anime';
    let clean = name.replace(/[/\\?%*:|"<>]/g, '_')
                    .replace(/[\x00-\x1f\x80-\x9f]/g, '')
                    .trim()
                    .replace(/\.+$/, '');
    if (!clean) clean = 'anime';
    if (clean.length > maxLength) {
        clean = clean.substring(0, maxLength).trim().replace(/\.+$/, '');
    }
    return clean || 'anime';
}

function getAnimeFolderPath(animeMeta) {
    const safeTitle = sanitizeFileSystemName(animeMeta.title || animeMeta.name || animeMeta.title_ru || 'anime', 50);
    return path.join(offlineStoragePath, `${animeMeta.id}_${safeTitle}`);
}

function resolveAnimeFolder(animeId, animeMeta, existingLibrary = []) {
    const existing = existingLibrary.find(a => String(a.id) === String(animeId));
    if (existing && Array.isArray(existing.episodes) && existing.episodes.length > 0) {
        for (const ep of existing.episodes) {
            if (ep.filePath) {
                const dir = path.dirname(ep.filePath);
                if (path.resolve(dir).toLowerCase() !== path.resolve(offlineStoragePath).toLowerCase() && fs.existsSync(dir)) {
                    return dir;
                }
            }
        }
    }
    return getAnimeFolderPath(animeMeta);
}

async function migrateOfflineStorage() {
    if (!fs.existsSync(offlineLibraryPath)) return;
    try {
        const data = await fs.promises.readFile(offlineLibraryPath, 'utf8');
        let lib = JSON.parse(data);
        if (!Array.isArray(lib) || lib.length === 0) return;

        let hasChanges = false;
        let successCount = 0;
        let skippedCount = 0;
        let lockedCount = 0;

        logDownload('MIGRATE', `=== Checking offline storage structure ===`);

        for (const anime of lib) {
            const animeId = anime.id;
            const safeTitle = sanitizeFileSystemName(anime.title || anime.title_ru || 'anime', 50);
            const targetFolder = path.join(offlineStoragePath, `${animeId}_${safeTitle}`);
            if (fs.existsSync(targetFolder) && anime.image && anime.image.startsWith('http')) {
                const localPoster = path.join(targetFolder, 'poster.jpg');
                if (!fs.existsSync(localPoster)) {
                    savePosterLocally(anime.image, targetFolder).catch(() => {});
                }
            }

            for (const ep of (anime.episodes || [])) {
                if (!ep.filePath) continue;

                const currentDir = path.dirname(ep.filePath);
                if (path.resolve(currentDir).toLowerCase() === path.resolve(offlineStoragePath).toLowerCase()) {
                    if (!fs.existsSync(ep.filePath)) {
                        logDownload('MIGRATE', `SKIP: [${animeId}] File missing on disk: ${ep.filePath}`);
                        skippedCount++;
                        continue;
                    }

                    if (!fs.existsSync(targetFolder)) {
                        fs.mkdirSync(targetFolder, { recursive: true });
                    }

                    const safeEpisodeName = sanitizeFileSystemName(ep.title || `Episode_${ep.id}`, 50);
                    let newFileName = `${safeEpisodeName}.mp4`;
                    let newFilePath = path.join(targetFolder, newFileName);

                    if (fs.existsSync(newFilePath) && path.resolve(newFilePath).toLowerCase() !== path.resolve(ep.filePath).toLowerCase()) {
                        newFileName = `${safeEpisodeName}_${ep.id}.mp4`;
                        newFilePath = path.join(targetFolder, newFileName);
                    }

                    try {
                        fs.renameSync(ep.filePath, newFilePath);
                        logDownload('MIGRATE', `SUCCESS: [${animeId}] "${ep.title}" -> ${path.relative(offlineStoragePath, newFilePath)}`);
                        ep.filePath = newFilePath;
                        delete ep.migrationError;
                        hasChanges = true;
                        successCount++;
                    } catch (moveErr) {
                        logDownload('MIGRATE', `WARN: [${animeId}] "${ep.title}" locked (${moveErr.message}). Kept in root.`);
                        ep.migrationError = moveErr.message;
                        lockedCount++;
                    }
                } else {
                    skippedCount++;
                }
            }
        }

        if (hasChanges) {
            await saveLibrary(lib);
            logDownload('MIGRATE', `Library updated with migrated file paths.`);
        }

        logDownload('MIGRATE', `=== Migration finished: Moved: ${successCount}, Current: ${skippedCount}, Locked: ${lockedCount} ===`);
    } catch (err) {
        logDownload('MIGRATE', `Global migration error: ${err.message}`);
    }
}

// ── offline poster helper ───────────────────────────────────────────────────
async function savePosterLocally(imageUrl, animeFolder) {
    if (!imageUrl || typeof imageUrl !== 'string' || !imageUrl.startsWith('http')) return null;
    const posterPath = path.join(animeFolder, 'poster.jpg');
    if (fs.existsSync(posterPath)) return posterPath;

    try {
        if (!fs.existsSync(animeFolder)) {
            fs.mkdirSync(animeFolder, { recursive: true });
        }
        const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
        let referer = 'https://anixart.tv/';
        try {
            const host = new URL(imageUrl).hostname;
            if (host.includes('anixart')) referer = 'https://anixart.tv/';
        } catch (_) {}

        const buffer = await fetchBufferWithRedirect(imageUrl, {
            'User-Agent': userAgent,
            'Referer': referer
        }, 5, 2);
        if (buffer && buffer.length > 0) {
            await fs.promises.writeFile(posterPath, buffer);
            logDownload('POSTER', `Saved poster to: ${posterPath}`);
            return posterPath;
        }
    } catch (e) {
        logDownload('POSTER', `Failed to save poster (${imageUrl}): ${e.message}`);
    }
    return null;
}

// ── library I/O ──────────────────────────────────────────────────────────────
let saveLock = Promise.resolve();

async function getLibrary() {
    if (!fs.existsSync(offlineLibraryPath)) return [];
    try {
        const data = await fs.promises.readFile(offlineLibraryPath, 'utf8');
        const lib = JSON.parse(data);
        let modified = false;

        for (let i = lib.length - 1; i >= 0; i--) {
            const item = lib[i];
            item.title_ru = item.title_ru || item.title || 'Аниме';
            const hadEpisodes = Array.isArray(item.episodes) && item.episodes.length > 0;
            const validEpisodes = [];

            for (const ep of (item.episodes || [])) {
                if (ep.filePath && fs.existsSync(ep.filePath)) {
                    try {
                        ep.fileSize = fs.statSync(ep.filePath).size;
                    } catch (_) {}
                    validEpisodes.push(ep);
                } else {
                    modified = true;
                    logDownload('LIBRARY', `Auto-pruning missing file from disk: [${item.id}] ${ep.title} (${ep.filePath})`);
                }
            }

            item.episodes = validEpisodes;
            const hasActiveDownload = typeof activeDownloads === 'object' && Object.values(activeDownloads).some(d => d && d.animeId === item.id);
            if (hadEpisodes && item.episodes.length === 0 && !hasActiveDownload) {
                lib.splice(i, 1);
                modified = true;
                logDownload('LIBRARY', `Auto-pruning anime without files: [${item.id}] ${item.title_ru}`);
            }
        }

        if (modified) {
            await saveLibrary(lib);
        }

        for (const item of lib) {
            const animeFolder = resolveAnimeFolder(item.id, item, lib);
            const localPoster = path.join(animeFolder, 'poster.jpg');
            if (fs.existsSync(localPoster)) {
                item.localImage = 'anisu-offline://' + Buffer.from(localPoster, 'utf8').toString('hex');
                item.image = item.localImage;
            } else if (item.image && typeof item.image === 'string' && item.image.startsWith('http')) {
                savePosterLocally(item.image, animeFolder).catch(() => {});
            }
        }

        return lib;
    } catch (e) {
        logDownload('LIBRARY', `Parse error: ${e.message}`);
        return [];
    }
}

function saveLibrary(lib) {
    saveLock = saveLock.then(async () => {
        const tmpPath = offlineLibraryPath + '.tmp';
        try {
            await fs.promises.writeFile(tmpPath, JSON.stringify(lib, null, 2));
            await fs.promises.rename(tmpPath, offlineLibraryPath);
        } catch (e) {
            logDownload('LIBRARY', `Write error: ${e.message}`);
            await fs.promises.unlink(tmpPath).catch(() => {});
        }
    }).catch((e) => { logDownload('LIBRARY', 'Queue error: ' + e); });
    return saveLock;
}

// ── HTTP helpers with redirect & retry support ──────────────────────────────
function fetchBufferWithRedirect(url, headers = {}, maxRedirects = 5, retries = 3, abortSignal = null) {
    return new Promise((resolve, reject) => {
        function attempt(attemptsLeft) {
            if (abortSignal && abortSignal.cancelled) {
                return reject(new Error('Cancelled'));
            }
            if (maxRedirects <= 0) return reject(new Error('Too many redirects'));
            let parsed;
            try {
                parsed = new URL(url);
            } catch (err) {
                return reject(err);
            }
            const client = parsed.protocol === 'https:' ? https : http;
            const req = client.get(url, { headers, timeout: 20000 }, (res) => {
                if ([301, 302, 303, 307, 308].includes(res.statusCode)) {
                    const loc = new URL(res.headers.location, url).href;
                    res.resume();
                    return resolve(fetchBufferWithRedirect(loc, headers, maxRedirects - 1, retries, abortSignal));
                }
                if (res.statusCode !== 200) {
                    res.resume();
                    if (attemptsLeft > 0 && !abortSignal?.cancelled) {
                        setTimeout(() => attempt(attemptsLeft - 1), 600);
                    } else {
                        reject(new Error(`HTTP ${res.statusCode} for ${url}`));
                    }
                    return;
                }
                const chunks = [];
                res.on('data', c => chunks.push(c));
                res.on('end', () => resolve(Buffer.concat(chunks)));
                res.on('error', err => {
                    if (attemptsLeft > 0 && !abortSignal?.cancelled) {
                        setTimeout(() => attempt(attemptsLeft - 1), 600);
                    } else {
                        reject(err);
                    }
                });
            });

            if (abortSignal) {
                abortSignal.activeRequests.push(req);
            }

            req.on('timeout', () => {
                req.destroy();
                if (attemptsLeft > 0 && !abortSignal?.cancelled) {
                    setTimeout(() => attempt(attemptsLeft - 1), 600);
                } else {
                    reject(new Error('Request timed out for ' + url));
                }
            });

            req.on('error', err => {
                if (attemptsLeft > 0 && !abortSignal?.cancelled) {
                    setTimeout(() => attempt(attemptsLeft - 1), 600);
                } else {
                    reject(err);
                }
            });
        }
        attempt(retries);
    });
}

async function parseM3u8Playlist(initialUrl, headers, abortSignal) {
    const buf = await fetchBufferWithRedirect(initialUrl, headers, 5, 3, abortSignal);
    const body = buf.toString('utf8');
    if (!body.includes('#EXTM3U')) {
        throw new Error('Not a valid M3U8 playlist');
    }

    // Handle master playlist
    if (body.includes('#EXT-X-STREAM-INF')) {
        const lines = body.split(/\r?\n/);
        let bestUrl = null;
        let bestBandwidth = -1;
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();
            if (line.startsWith('#EXT-X-STREAM-INF')) {
                const bwMatch = line.match(/BANDWIDTH=(\d+)/i);
                const bw = bwMatch ? parseInt(bwMatch[1], 10) : 0;
                let nextUri = '';
                for (let j = i + 1; j < lines.length; j++) {
                    const l = lines[j].trim();
                    if (l && !l.startsWith('#')) {
                        nextUri = l;
                        break;
                    }
                }
                if (nextUri && bw >= bestBandwidth) {
                    bestBandwidth = bw;
                    bestUrl = new URL(nextUri, initialUrl).href;
                }
            }
        }
        if (bestUrl) {
            return parseM3u8Playlist(bestUrl, headers, abortSignal);
        }
    }

    // Media playlist with segments
    const lines = body.split(/\r?\n/);
    const segments = [];
    for (const l of lines) {
        const line = l.trim();
        if (line && !line.startsWith('#')) {
            segments.push(new URL(line, initialUrl).href);
        }
    }
    return segments;
}

// ── ffmpeg remux helper with fallbacks and logging ───────────────────────────
function runFfmpegRemux(args, label, item) {
    return new Promise((resolve, reject) => {
        logDownload('FFMPEG_REMUX', `Starting ${label}: ffmpeg ${args.join(' ')}`);
        const proc = spawn(ffmpegPath, args);
        item.ffmpegProc = proc;

        let stderrLog = '';
        proc.stderr.on('data', d => {
            const text = d.toString();
            stderrLog += text;
            if (stderrLog.length > 4000) stderrLog = stderrLog.slice(-2000);
        });

        proc.on('close', code => {
            item.ffmpegProc = null;
            if (code === 0) {
                logDownload('FFMPEG_REMUX', `Success (${label})`);
                resolve();
            } else {
                logDownload('FFMPEG_REMUX', `Failed (${label}) with code ${code}. Stderr:\n${stderrLog.trim()}`);
                reject(new Error(`ffmpeg ${label} exited with code ${code}`));
            }
        });

        proc.on('error', (err) => {
            item.ffmpegProc = null;
            logDownload('FFMPEG_REMUX', `Process error (${label}): ${err.message}`);
            reject(err);
        });
    });
}

async function remuxTsToMp4(tsPath, mp4Path, item) {
    // Attempt 1: Stream copy with aac_adtstoasc bitstream filter
    try {
        await runFfmpegRemux([
            '-i', tsPath,
            '-map', '0:v:0',
            '-map', '0:a:0?',
            '-c', 'copy',
            '-bsf:a', 'aac_adtstoasc',
            '-movflags', '+faststart',
            '-f', 'mp4',
            mp4Path,
            '-y'
        ], 'copy+bsf', item);
        return;
    } catch (err1) {
        if (item.cancelled) throw err1;
        logDownload('FFMPEG_REMUX', 'Attempt 1 (copy+bsf) failed, trying without bsf filter...');
    }

    if (fs.existsSync(mp4Path)) {
        try { fs.unlinkSync(mp4Path); } catch (_) {}
    }

    // Attempt 2: Stream copy without bitstream filter
    try {
        await runFfmpegRemux([
            '-i', tsPath,
            '-map', '0:v:0',
            '-map', '0:a:0?',
            '-c', 'copy',
            '-movflags', '+faststart',
            '-f', 'mp4',
            mp4Path,
            '-y'
        ], 'copy_no_bsf', item);
        return;
    } catch (err2) {
        if (item.cancelled) throw err2;
        logDownload('FFMPEG_REMUX', 'Attempt 2 (copy_no_bsf) failed, trying with audio re-encode...');
    }

    if (fs.existsSync(mp4Path)) {
        try { fs.unlinkSync(mp4Path); } catch (_) {}
    }

    // Attempt 3: Copy video stream, transcode audio to standard AAC
    await runFfmpegRemux([
        '-i', tsPath,
        '-map', '0:v:0',
        '-map', '0:a:0?',
        '-c:v', 'copy',
        '-c:a', 'aac',
        '-b:a', '192k',
        '-movflags', '+faststart',
        '-f', 'mp4',
        mp4Path,
        '-y'
    ], 'copy_v_reencode_a', item);
}

// ── active downloads registry ────────────────────────────────────────────────
const activeDownloads = {};

function initDownloader(mainWindow) {
    // Run background migration for flat legacy storage to subfolders
    migrateOfflineStorage().catch(err => logDownload('MIGRATE', 'Init migration failed: ' + err.message));

    ipcMain.handle("offline:getLibrary", () => getLibrary());

    ipcMain.handle("offline:openFolder", () => shell.openPath(offlineStoragePath));

    ipcMain.handle("offline:deleteEpisode", async (_, animeId, episodeId) => {
        const lib = await getLibrary();
        const animeIndex = lib.findIndex(a => a.id === animeId);
        if (animeIndex !== -1) {
            const anime = lib[animeIndex];
            const epIndex = anime.episodes.findIndex(e => e.id === episodeId);
            if (epIndex !== -1) {
                const ep = anime.episodes[epIndex];
                let fileDeleted = true;
                if (fs.existsSync(ep.filePath)) {
                    try {
                        await fs.promises.unlink(ep.filePath);
                    } catch (err) {
                        logDownload('LIBRARY', `Delete file error for ep ${episodeId}: ${err.message}`);
                        fileDeleted = false;
                    }
                }
                if (fileDeleted) {
                    anime.episodes.splice(epIndex, 1);
                    if (anime.episodes.length === 0) {
                        lib.splice(animeIndex, 1);
                        // Cleanup empty anime folder if no episodes left
                        const dir = path.dirname(ep.filePath);
                        if (path.resolve(dir).toLowerCase() !== path.resolve(offlineStoragePath).toLowerCase() && fs.existsSync(dir)) {
                            try {
                                const remaining = await fs.promises.readdir(dir);
                                if (remaining.length === 1 && remaining[0] === 'poster.jpg') {
                                    await fs.promises.unlink(path.join(dir, 'poster.jpg')).catch(() => {});
                                    await fs.promises.rmdir(dir);
                                    logDownload('LIBRARY', `Removed empty anime folder with poster: ${dir}`);
                                } else if (remaining.length === 0) {
                                    await fs.promises.rmdir(dir);
                                    logDownload('LIBRARY', `Removed empty anime folder: ${dir}`);
                                }
                            } catch (_) {}
                        }
                    }
                    await saveLibrary(lib);
                    return true;
                }
                return false;
            }
        }
        return false;
    });

    ipcMain.handle("offline:deleteAllEpisodes", async (_, animeId) => {
        const lib = await getLibrary();
        const animeIndex = lib.findIndex(a => String(a.id) === String(animeId));
        if (animeIndex !== -1) {
            const anime = lib[animeIndex];
            let animeDir = null;

            for (const ep of (anime.episodes || [])) {
                if (ep.filePath) {
                    if (!animeDir) {
                        const dir = path.dirname(ep.filePath);
                        if (path.resolve(dir) !== path.resolve(offlineStoragePath)) {
                            animeDir = dir;
                        }
                    }
                    if (fs.existsSync(ep.filePath)) {
                        try {
                            await fs.promises.unlink(ep.filePath);
                            logDownload('LIBRARY', `Deleted file for anime ${animeId}: ${ep.filePath}`);
                        } catch (err) {
                            logDownload('LIBRARY', `Error deleting file: ${err.message}`);
                        }
                    }
                }
            }

            if (animeDir && fs.existsSync(animeDir)) {
                try {
                    const remaining = await fs.promises.readdir(animeDir);
                    for (const f of remaining) {
                        await fs.promises.unlink(path.join(animeDir, f)).catch(() => {});
                    }
                    await fs.promises.rmdir(animeDir);
                    logDownload('LIBRARY', `Removed empty anime folder: ${animeDir}`);
                } catch (_) {}
            }

            lib.splice(animeIndex, 1);
            await saveLibrary(lib);
            logDownload('LIBRARY', `All episodes deleted for anime ${animeId}`);
            return true;
        }
        return false;
    });

    // ── queue ────────────────────────────────────────────────────────────────
    const MAX_CONCURRENT = 2;
    const downloadQueue  = [];
    let activeDownloadsCount = 0;

    function processQueue() {
        if (activeDownloadsCount >= MAX_CONCURRENT || downloadQueue.length === 0) return;

        const downloadId = downloadQueue.shift();
        if (!activeDownloads[downloadId]) {
            processQueue(); // was cancelled while in queue
            return;
        }

        activeDownloadsCount++;
        const item = activeDownloads[downloadId];
        item.percent = 0;

        logDownload('QUEUE', `Starting download: ${downloadId} | URL: ${item.url}`);

        let lastProgressTime = 0;
        let lastProgressPercent = 0;

        // ── helpers ──────────────────────────────────────────────────────────
        const sendProgress = (percent) => {
            const now = Date.now();
            if (percent < 0 || percent === 100 || percent === 0 || 
                now - lastProgressTime >= 400 || 
                Math.abs(percent - lastProgressPercent) >= 1) {
                
                lastProgressTime = now;
                lastProgressPercent = percent;

                if (mainWindow && !mainWindow.isDestroyed()) {
                    mainWindow.webContents.send('offline:progress', {
                        animeId:   item.animeMeta.id,
                        episodeId: item.episodeMeta.id,
                        percent
                    });
                }
            }
        };

        const sendError = (errorMsg) => {
            if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.send('offline:error', {
                    animeId:   item.animeMeta.id,
                    episodeId: item.episodeMeta.id,
                    error:     errorMsg || 'Unknown error'
                });
            }
        };

        sendProgress(0);

        const finishDownload = () => {
            logDownload('FINISH', `Done: ${downloadId}`);
            const tmpPath = item.filePath + '.tmp';
            if (fs.existsSync(tmpPath)) {
                try {
                    if (fs.existsSync(item.filePath)) {
                        fs.unlinkSync(item.filePath);
                    }
                    fs.renameSync(tmpPath, item.filePath);
                } catch (rErr) {
                    logDownload('ERROR', `Rename tmp to target failed ${downloadId}: ${rErr.message}`);
                }
            }

            if (!fs.existsSync(item.filePath)) {
                logDownload('ERROR', `Target file missing after rename: ${item.filePath}`);
                failDownload(new Error('Не удалось сохранить файл серии'));
                return;
            }

            // Capture item before async operations
            const capturedItem = item;

            saveLock = saveLock.then(async () => {
                const lib = await getLibrary();
                let anime = lib.find(a => a.id === capturedItem.animeMeta.id);
                if (!anime) {
                    anime = {
                        id:             capturedItem.animeMeta.id,
                        title:          capturedItem.animeMeta.title,
                        image:          capturedItem.animeMeta.image,
                        episodes_total: capturedItem.animeMeta.episodes_total || null,
                        episodes:       []
                    };
                    lib.push(anime);
                } else if (capturedItem.animeMeta.episodes_total && !anime.episodes_total) {
                    anime.episodes_total = capturedItem.animeMeta.episodes_total;
                }
                anime.episodes = anime.episodes.filter(e => e.id !== capturedItem.episodeMeta.id);
                anime.episodes.push({
                    id:       capturedItem.episodeMeta.id,
                    title:    capturedItem.episodeMeta.title,
                    filePath: capturedItem.filePath
                });
                const tmpLibPath = offlineLibraryPath + '.tmp';
                await fs.promises.writeFile(tmpLibPath, JSON.stringify(lib, null, 2));
                // Atomic rename — overwrites destination on Windows without a gap
                await fs.promises.rename(tmpLibPath, offlineLibraryPath);

                // Only send 100% AFTER library is confirmed written
                delete activeDownloads[downloadId];
                if (mainWindow && !mainWindow.isDestroyed()) {
                    mainWindow.webContents.send('offline:progress', {
                        animeId:   capturedItem.animeMeta.id,
                        episodeId: capturedItem.episodeMeta.id,
                        percent:   100
                    });
                }
            }).catch((saveErr) => {
                logDownload('ERROR', `Library save failed for ${downloadId}: ${saveErr.message}`);
                // File is on disk but not in library — report error so user can retry
                delete activeDownloads[downloadId];
                if (mainWindow && !mainWindow.isDestroyed()) {
                    mainWindow.webContents.send('offline:error', {
                        animeId:   capturedItem.animeMeta.id,
                        episodeId: capturedItem.episodeMeta.id,
                        error:     'Файл скачан, но не удалось записать в библиотеку: ' + saveErr.message
                    });
                }
            }).finally(() => {
                activeDownloadsCount--;
                processQueue();
            });
        };


        const failDownload = async (err, silent = false) => {
            silent = silent || item.cancelled;
            const msg = err ? err.message || String(err) : 'Cancelled';
            if (!silent) logDownload('ERROR', `Failed ${downloadId}: ${msg}`);
            else         logDownload('CANCEL', `Cancelled ${downloadId}`);

            item.cancelled = true;
            if (item.abortSignal) {
                item.abortSignal.cancelled = true;
                for (const r of item.abortSignal.activeRequests) {
                    try { r.destroy(); } catch (_) {}
                }
            }

            if (item.writeStream && !item.writeStream.closed) {
                try { item.writeStream.destroy(); } catch (_) {}
            }

            if (item.ffmpegProc) {
                try { item.ffmpegProc.kill('SIGKILL'); } catch (_) {}
            }

            // Cleanup all temporary files
            for (const tf of (item.tmpFiles || [])) {
                if (fs.existsSync(tf)) {
                    try { await fs.promises.unlink(tf); } catch (_) {}
                }
            }
            const tmpPath = item.filePath + '.tmp';
            if (fs.existsSync(tmpPath)) {
                try { await fs.promises.unlink(tmpPath); } catch (_) {}
            }
            if (fs.existsSync(item.filePath)) {
                try { await fs.promises.unlink(item.filePath); } catch (_) {}
            }

            delete activeDownloads[downloadId];
            
            if (silent) {
                sendProgress(-1);
            } else {
                sendError(msg);
            }
            
            activeDownloadsCount--;
            processQueue();
        };

        // ── headers ──────────────────────────────────────────────────────────
        const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

        let referer = 'https://kodik.info/';
        try {
            const host = new URL(item.url).hostname;
            if (host.includes('sibnet.ru'))       referer = 'https://video.sibnet.ru/';
            else if (host.includes('libria') ||
                     host.includes('anilibria'))   referer = 'https://anilibria.tv/';
        } catch (_) {}

        logDownload('INFO', `Headers — UA: ${userAgent} | Referer: ${referer}`);

        // ── m3u8 HLS segment downloader + fast ffmpeg remux ─────────────────
        if (item.url.includes('.m3u8')) {
            (async () => {
                try {
                    logDownload('HLS', `Parsing M3U8 for ${downloadId}: ${item.url}`);
                    const headers = { 'User-Agent': userAgent, 'Referer': referer };
                    const segments = await parseM3u8Playlist(item.url, headers, item.abortSignal);

                    if (item.cancelled) return;
                    if (!segments || segments.length === 0) {
                        throw new Error('Не найдены видео-сегменты в потоке');
                    }

                    logDownload('HLS', `Segments detected: ${segments.length} for ${downloadId}`);
                    const tmpTsPath = item.filePath + '.ts.tmp';
                    item.tmpFiles.push(tmpTsPath);

                    const outStream = fs.createWriteStream(tmpTsPath);
                    item.writeStream = outStream;

                    const totalSegments = segments.length;
                    const CONCURRENCY = 4;
                    let queueIdx = 0;
                    let nextWriteIndex = 0;
                    let completedSegments = 0;
                    const downloadedChunks = new Map();

                    await new Promise((resolve, reject) => {
                        let activeReqs = 0;
                        let hasError = false;

                        outStream.on('error', (err) => {
                            hasError = true;
                            reject(err);
                        });

                        outStream.on('close', () => {
                            resolve();
                        });

                        function launchNext() {
                            if (item.cancelled) {
                                return reject(new Error('Cancelled'));
                            }
                            if (completedSegments === totalSegments && nextWriteIndex === totalSegments) {
                                outStream.end();
                                return;
                            }
                            while (activeReqs < CONCURRENCY && queueIdx < totalSegments && !hasError) {
                                const idx = queueIdx++;
                                activeReqs++;
                                fetchBufferWithRedirect(segments[idx], headers, 5, 3, item.abortSignal)
                                    .then(buffer => {
                                        activeReqs--;
                                        if (item.cancelled) return;
                                        completedSegments++;
                                        downloadedChunks.set(idx, buffer);

                                        while (downloadedChunks.has(nextWriteIndex)) {
                                            outStream.write(downloadedChunks.get(nextWriteIndex));
                                            downloadedChunks.delete(nextWriteIndex);
                                            nextWriteIndex++;
                                        }

                                        const pct = Math.min(Math.floor((completedSegments / totalSegments) * 98), 98);
                                        item.percent = pct;
                                        sendProgress(pct);

                                        launchNext();
                                    })
                                    .catch(err => {
                                        activeReqs--;
                                        if (!hasError && !item.cancelled) {
                                            hasError = true;
                                            reject(err);
                                        }
                                    });
                            }
                        }

                        launchNext();
                    });

                    if (item.cancelled) return;
                    item.writeStream = null;

                    // Delay to ensure Windows Defender / OS completely releases file lock on .ts.tmp
                    await new Promise(r => setTimeout(r, 600));

                    logDownload('HLS', `All ${totalSegments} segments downloaded. Remuxing to MP4...`);
                    sendProgress(98);

                    const tmpMp4Path = item.filePath + '.tmp';
                    item.tmpFiles.push(tmpMp4Path);

                    await remuxTsToMp4(tmpTsPath, tmpMp4Path, item);

                    // Remove temporary TS concat file
                    try { await fs.promises.unlink(tmpTsPath); } catch (_) {}

                    finishDownload();
                } catch (err) {
                    failDownload(err);
                }
            })();

        // ── direct HTTP download ─────────────────────────────────────────────
        } else {
            logDownload('HTTP', `Direct download: ${item.url}`);

            let parsedOptions;
            try {
                parsedOptions = new URL(item.url);
            } catch (parseErr) {
                logDownload('HTTP', `URL parse failed: ${parseErr.message}`);
                failDownload(new Error(`Invalid URL: ${parseErr.message}`));
                return;
            }

            const reqOptions = {
                hostname: parsedOptions.hostname,
                path:     parsedOptions.pathname + parsedOptions.search,
                port:     parsedOptions.port || (parsedOptions.protocol === 'https:' ? 443 : 80),
                protocol: parsedOptions.protocol,
                headers: {
                    'User-Agent': userAgent,
                    'Referer':    referer,
                    'Accept':     '*/*'
                }
            };

            const makeRequest = (url, redirectCount = 0) => {
                if (redirectCount > 5) {
                    failDownload(new Error('Too many redirects'));
                    return;
                }

                const reqOpts = (() => {
                    try {
                        const u = new URL(url);
                        return {
                            hostname: u.hostname,
                            path:     u.pathname + u.search,
                            port:     u.port || (u.protocol === 'https:' ? 443 : 80),
                            headers:  reqOptions.headers
                        };
                    } catch (_) { return null; }
                })();

                if (!reqOpts) { failDownload(new Error('Invalid redirect URL')); return; }

                const proto = url.startsWith('https') ? https : http;

                const request = proto.get({ ...reqOpts }, (response) => {
                    logDownload('HTTP', `Status: ${response.statusCode} for ${url}`);

                    if ([301, 302, 303, 307, 308].includes(response.statusCode)) {
                        const loc = response.headers['location'];
                        if (loc) {
                            logDownload('HTTP', `Redirect → ${loc}`);
                            response.resume();
                            makeRequest(loc.startsWith('http') ? loc : `https://${parsedOptions.hostname}${loc}`, redirectCount + 1);
                            return;
                        }
                    }

                    if (response.statusCode !== 200) {
                        logDownload('HTTP', `Non-200 status: ${response.statusCode}`);
                        response.resume();
                        failDownload(new Error(`HTTP ${response.statusCode}`));
                        return;
                    }

                    const totalBytes = parseInt(response.headers['content-length'], 10) || 0;
                    let downloadedBytes = 0;

                    const tmpPath = item.filePath + '.tmp';
                    item.tmpFiles.push(tmpPath);
                    const file = fs.createWriteStream(tmpPath);
                    item.writeStream = file;

                    response.on('data', (chunk) => {
                        downloadedBytes += chunk.length;
                        if (totalBytes > 0) {
                            const pct = Math.min((downloadedBytes / totalBytes) * 100, 99);
                            item.percent = pct;
                            sendProgress(pct);
                        }
                    });

                    response.on('error', (err) => {
                        logDownload('HTTP', `Response stream error: ${err.message}`);
                        file.destroy();
                        failDownload(err);
                    });

                    file.on('error', (err) => {
                        logDownload('HTTP', `File write error: ${err.message}`);
                        failDownload(err);
                    });

                    file.on('finish', () => {
                        file.close(() => {
                            logDownload('HTTP', `File written: ${item.filePath}`);
                            finishDownload();
                        });
                    });

                    response.pipe(file);
                });

                request.on('error', (err) => {
                    logDownload('HTTP', `Request error: ${err.message} (code: ${err.code})`);
                    failDownload(err);
                });

                request.setTimeout(60000, () => {
                    logDownload('HTTP', `Request timed out for ${url}`);
                    request.destroy(new Error('Request timed out'));
                });

                item.abortSignal.activeRequests.push(request);
            };

            makeRequest(item.url);
        }
    }

    // ── IPC: start download ──────────────────────────────────────────────────
    ipcMain.handle("offline:downloadEpisode", async (_, animeMeta, episodeMeta, url) => {
        const downloadId = `${animeMeta.id}_${episodeMeta.id}`;

        if (activeDownloads[downloadId]) {
            logDownload('IPC', `Already active: ${downloadId}`);
            return false;
        }

        logDownload('IPC', `Queuing: ${downloadId} | url=${url}`);

        const animeFolder = resolveAnimeFolder(animeMeta.id, animeMeta, await getLibrary());
        if (!fs.existsSync(animeFolder)) {
            fs.mkdirSync(animeFolder, { recursive: true });
        }

        if (animeMeta && animeMeta.image) {
            savePosterLocally(animeMeta.image, animeFolder).catch(() => {});
        }

        const safeEpisodeName = sanitizeFileSystemName(episodeMeta.title || `Episode_${episodeMeta.id}`, 50);
        const fileName = `${safeEpisodeName}.mp4`;
        const filePath = path.join(animeFolder, fileName);

        activeDownloads[downloadId] = {
            animeMeta,
            episodeMeta,
            url,
            filePath,
            percent: -2,
            cancelled: false,
            abortSignal: { cancelled: false, activeRequests: [] },
            writeStream: null,
            ffmpegProc: null,
            tmpFiles: []
        };

        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('offline:progress', {
                animeId:   animeMeta.id,
                episodeId: episodeMeta.id,
                percent:   -2
            });
        }

        downloadQueue.push(downloadId);
        processQueue();
        return true;
    });

    // ── IPC: cancel ──────────────────────────────────────────────────────────
    ipcMain.handle("offline:cancelDownload", (_, animeId, episodeId) => {
        const downloadId = `${animeId}_${episodeId}`;
        const item = activeDownloads[downloadId];
        if (!item) return false;

        logDownload('CANCEL', `User cancelled: ${downloadId}`);
        item.cancelled = true;

        if (item.abortSignal) {
            item.abortSignal.cancelled = true;
            for (const r of item.abortSignal.activeRequests) {
                try { r.destroy(); } catch (_) {}
            }
        }
        if (item.writeStream && !item.writeStream.closed) {
            try { item.writeStream.destroy(); } catch (_) {}
        }
        if (item.ffmpegProc) {
            try { item.ffmpegProc.kill('SIGKILL'); } catch (_) {}
        }

        const qIdx = downloadQueue.indexOf(downloadId);
        if (qIdx !== -1) downloadQueue.splice(qIdx, 1);

        for (const tf of (item.tmpFiles || [])) {
            if (fs.existsSync(tf)) {
                try { fs.unlinkSync(tf); } catch (_) {}
            }
        }
        if (fs.existsSync(item.filePath + '.tmp')) {
            try { fs.unlinkSync(item.filePath + '.tmp'); } catch (_) {}
        }

        delete activeDownloads[downloadId];
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('offline:progress', {
                animeId, episodeId, percent: -1
            });
        }
        return true;
    });

    // ── IPC: cancel all downloads for an anime (batch cancel) ────────────────
    ipcMain.handle("offline:cancelAllDownloads", (_, animeId) => {
        logDownload('CANCEL', `User cancelled all downloads for anime: ${animeId}`);
        const prefix = `${animeId}_`;

        for (let i = downloadQueue.length - 1; i >= 0; i--) {
            if (downloadQueue[i].startsWith(prefix)) {
                const qId = downloadQueue[i];
                downloadQueue.splice(i, 1);
                if (activeDownloads[qId]) {
                    delete activeDownloads[qId];
                }
                const parts = qId.split('_');
                if (mainWindow && !mainWindow.isDestroyed()) {
                    mainWindow.webContents.send('offline:progress', {
                        animeId: Number(parts[0]) || animeId,
                        episodeId: Number(parts[1]) || parts[1],
                        percent: -1
                    });
                }
            }
        }

        for (const [id, item] of Object.entries(activeDownloads)) {
            if (id.startsWith(prefix)) {
                item.cancelled = true;
                if (item.abortSignal) {
                    item.abortSignal.cancelled = true;
                    for (const r of item.abortSignal.activeRequests) {
                        try { r.destroy(); } catch (_) {}
                    }
                }
                if (item.writeStream && !item.writeStream.closed) {
                    try { item.writeStream.destroy(); } catch (_) {}
                }
                if (item.ffmpegProc) {
                    try { item.ffmpegProc.kill('SIGKILL'); } catch (_) {}
                }
                for (const tf of (item.tmpFiles || [])) {
                    if (fs.existsSync(tf)) {
                        try { fs.unlinkSync(tf); } catch (_) {}
                    }
                }
                if (fs.existsSync(item.filePath + '.tmp')) {
                    try { fs.unlinkSync(item.filePath + '.tmp'); } catch (_) {}
                }
                delete activeDownloads[id];
            }
        }
        return true;
    });

    // ── IPC: getters ─────────────────────────────────────────────────────────
    ipcMain.handle("offline:getActiveDownloads", () => {
        return Object.entries(activeDownloads)
            .filter(([, d]) => d.animeMeta)
            .map(([id, d]) => ({
                downloadId:  id,
                animeMeta:   d.animeMeta,
                episodeMeta: d.episodeMeta,
                percent:     d.percent
            }));
    });
}

module.exports = { initDownloader, getLibrary, saveLibrary };
