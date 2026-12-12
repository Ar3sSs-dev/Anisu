const { app, BrowserWindow, ipcMain, net, dialog, protocol, Tray, Menu, nativeImage, clipboard } = require('electron');
const path = require('node:path');
const { spawn } = require('child_process');

app.setName("Anisu");
if (process.platform === 'win32') {
  app.setAppUserModelId("com.ar3sss.anisu");
}
const crypto = require('crypto');
const o = require('openurl');
const serve = require('electron-serve').default;
const loadURL = serve({ directory: path.join(app.getAppPath(), 'public') });
const fs = require('fs');
const https = require('https');
const rpc = require("@xhayper/discord-rpc");
const { Anixart, KodikParser, SibnetParser, AniLibriaParser } = require('anixartjs');
const { isValidRequest } = require('./anixartBridge');
const { initDownloader } = require('./downloader');

// ── Auto-migration from legacy 'anidesk' data folder ───────────────────────────
(function migrateLegacyUserData() {
  try {
    const newUserData = app.getPath("userData");
    const oldUserData = path.join(app.getPath("appData"), "anidesk");

    if (fs.existsSync(oldUserData) && (!fs.existsSync(newUserData) || !fs.existsSync(path.join(newUserData, "settings.json")))) {
      if (!fs.existsSync(newUserData)) {
        fs.mkdirSync(newUserData, { recursive: true });
      }

      const itemsToMigrate = [
        "Local Storage",
        "Session Storage",
        "settings.json",
        "notifications.json",
        "offline_library.json",
        "offline_storage",
        "image_cache",
        "Network",
        "Preferences"
      ];

      for (const item of itemsToMigrate) {
        const srcPath = path.join(oldUserData, item);
        const dstPath = path.join(newUserData, item);
        if (fs.existsSync(srcPath) && !fs.existsSync(dstPath)) {
          if (fs.cpSync) {
            fs.cpSync(srcPath, dstPath, { recursive: true, errorOnExist: false });
          }
        }
      }
    }
  } catch (err) {
    // Non-fatal, continue startup
  }
})();

const logPath = path.join(app.getPath("userData"), "app.log");
try {
  fs.writeFileSync(logPath, `=== App Log Started ${new Date().toISOString()} ===\n`);
} catch (_) {}

const originalLog = console.log.bind(console);
const originalError = console.error.bind(console);
const originalWarn = console.warn.bind(console);

function logToFile(origFn, ...args) {
  try {
    origFn(...args);
  } catch (_) {}
  const msg = args.map(x => (typeof x === 'object' ? JSON.stringify(x) : x)).join(' ');
  try {
    fs.appendFileSync(logPath, `[${new Date().toISOString()}] ${msg}\n`);
  } catch (_) {}
}

console.log = (...args) => logToFile(originalLog, ...args);
console.error = (...args) => logToFile(originalError, ...args);
console.warn = (...args) => logToFile(originalWarn, ...args);

/**
 * @type {BrowserWindow}
 */
let mainWindow = null;
/**
 * @type {Tray}
 */
let appTray = null;

// ── High-DPI and GPU rendering optimizations ─────────────────────────────────
app.commandLine.appendSwitch('high-dpi-support', '1');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');

protocol.registerSchemesAsPrivileged([
  { scheme: 'anisu-cache', privileges: { secure: true, standard: true, supportFetchAPI: true, bypassCSP: true, corsEnabled: true } },
  { scheme: 'anisu-offline', privileges: { secure: true, standard: true, supportFetchAPI: true, bypassCSP: true, stream: true, corsEnabled: true } },
  { scheme: 'anidesk-cache', privileges: { secure: true, standard: true, supportFetchAPI: true, bypassCSP: true, corsEnabled: true } },
  { scheme: 'anidesk-offline', privileges: { secure: true, standard: true, supportFetchAPI: true, bypassCSP: true, stream: true, corsEnabled: true } }
]);

const UserAgent = "AnixartApp/9.0 BETA 3-25021818 (Android 9; SDK 28; x86_64; ROG ASUS AI2201_B; ru)";
const rpcClientId = '1372649290438148137';
const SettingsPath = path.join(app.getPath("userData"), "settings.json");
const NotificationsPath = path.join(app.getPath("userData"), "notifications.json");
const DefaultSettings = {
  AutoUpdate: true,
  EnableAnalytics: false,
  EnableRPC: false,
  EnableDevTools: false,
  MinimizeToTray: false,
  CloseToTray: false,
  EnableTouchpadNavigation: true,
  windowWidth: 1451,
  windowHeight: 910
};

const ImageCachePath = path.join(app.getPath("userData"), "image_cache");
if (!fs.existsSync(ImageCachePath)) {
  fs.mkdirSync(ImageCachePath, { recursive: true });
}

async function cleanupCache() {
  try {
    const files = await fs.promises.readdir(ImageCachePath);
    const now = Date.now();
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;

    await Promise.all(files.map(async (file) => {
      try {
        const filePath = path.join(ImageCachePath, file);
        const stats = await fs.promises.stat(filePath);
        if (now - stats.mtimeMs > thirtyDaysMs) {
          await fs.promises.unlink(filePath);
        }
      } catch (fileErr) {
        console.error(`Cache cleanup: skip ${file}:`, fileErr.message);
      }
    }));
  } catch (e) {
    console.error("Cache cleanup error:", e);
  }
}
cleanupCache().catch(e => console.error("Cache cleanup failed:", e));

let discordRpcClient = null;
let isLoggingIn = null;
let setActivityChain = Promise.resolve();

function getDiscordClient() {
  if (!discordRpcClient) {
    discordRpcClient = new rpc.Client({
      clientId: rpcClientId,
      transport: { type: 'ipc' }
    });
    discordRpcClient.on('ready', () => {
      console.log("[RPC] Hooked successfully!");
    });
    discordRpcClient.on('disconnected', () => {
      console.log("[RPC] Disconnected.");
    });
    discordRpcClient.on('error', (err) => {
      console.warn("[RPC] Socket error:", err?.message || err);
    });
  }
  return discordRpcClient;
}

async function ensureDiscordLogin(client) {
  if (client.user) return true;
  if (isLoggingIn) return isLoggingIn;
  isLoggingIn = client.login()
    .then(() => true)
    .catch((e) => {
      console.warn("[RPC] Login error:", e.message);
      return false;
    })
    .finally(() => {
      isLoggingIn = null;
    });
  return isLoggingIn;
}

function sanitizeActivity(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const clean = {
    type: typeof raw.type === 'number' ? raw.type : 3,
    instance: Boolean(raw.instance)
  };

  if (typeof raw.details === 'string' && raw.details.trim().length > 0) {
    clean.details = raw.details.trim().slice(0, 128);
  }

  if (typeof raw.state === 'string' && raw.state.trim().length > 0) {
    clean.state = raw.state.trim().slice(0, 128);
  }

  if (typeof raw.largeImageKey === 'string' && raw.largeImageKey.length > 0) {
    clean.largeImageKey = raw.largeImageKey;
  }
  if (typeof raw.largeImageText === 'string' && raw.largeImageText.length > 0) {
    clean.largeImageText = raw.largeImageText.slice(0, 128);
  }
  if (typeof raw.smallImageKey === 'string' && raw.smallImageKey.length > 0) {
    clean.smallImageKey = raw.smallImageKey;
  }
  if (typeof raw.smallImageText === 'string' && raw.smallImageText.length > 0) {
    clean.smallImageText = raw.smallImageText.slice(0, 128);
  }

  const start = typeof raw.startTimestamp === 'number' && Number.isFinite(raw.startTimestamp) && raw.startTimestamp > 0
    ? Math.floor(raw.startTimestamp)
    : null;
  const end = typeof raw.endTimestamp === 'number' && Number.isFinite(raw.endTimestamp) && raw.endTimestamp > 0
    ? Math.floor(raw.endTimestamp)
    : null;

  if (start !== null) {
    clean.startTimestamp = start;
  }

  if (end !== null) {
    if (clean.startTimestamp) {
      if (end > clean.startTimestamp) {
        clean.endTimestamp = end;
      }
    } else {
      clean.endTimestamp = end;
    }
  }

  if (Array.isArray(raw.buttons) && raw.buttons.length > 0) {
    const validButtons = [];
    for (const btn of raw.buttons) {
      if (btn && typeof btn === 'object') {
        const label = typeof btn.label === 'string' ? btn.label.trim().slice(0, 32) : '';
        const url = typeof btn.url === 'string' ? btn.url.trim() : '';
        if (label.length > 0 && (url.startsWith('http://') || url.startsWith('https://'))) {
          validButtons.push({ label, url });
          if (validButtons.length === 2) break;
        }
      }
    }
    if (validButtons.length > 0) {
      clean.buttons = validButtons;
    }
  }

  return clean;
}

const SettingsFirst = fs.existsSync(SettingsPath) ? JSON.parse(fs.readFileSync(SettingsPath, 'utf8')) : DefaultSettings;

if (require('electron-squirrel-startup')) app.quit();

const isFirstInstance = app.requestSingleInstanceLock();

if (!isFirstInstance) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (!mainWindow.isVisible()) mainWindow.show();
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

if (SettingsFirst.EnableRPC) {
  const client = getDiscordClient();
  ensureDiscordLogin(client).catch((e) => console.error("[RPC] Initial login error:", e.message));
}

function UpsertKeyValue(obj, keyToChange, value) {
  const keyToChangeLower = keyToChange.toLowerCase();
  for (const key of Object.keys(obj)) {
    if (key.toLowerCase() === keyToChangeLower) {
      obj[key] = value;
      return;
    }
  }
  obj[keyToChange] = value;
}

function createSystemTray() {
  if (appTray && !appTray.isDestroyed()) return;

  try {
    let trayIcon = null;
    const candidates = [
      path.join(app.getAppPath(), "icon", "icon.ico"),
      path.join(app.getAppPath(), "public", "assets", "icons", "anidesk-icon.png"),
      path.join(__dirname, "..", "icon", "icon.ico"),
      path.join(__dirname, "public", "assets", "icons", "anidesk-icon.png")
    ];
    for (const c of candidates) {
      if (fs.existsSync(c)) {
        trayIcon = nativeImage.createFromPath(c);
        break;
      }
    }

    if (!trayIcon) {
      console.error("[TRAY] No icon found for system tray");
      return;
    }

    appTray = new Tray(trayIcon);
    const contextMenu = Menu.buildFromTemplate([
      { label: 'Anisu v' + app.getVersion(), enabled: false },
      { type: 'separator' },
      {
        label: 'Показать окно',
        click: () => {
          if (mainWindow) {
            mainWindow.show();
            mainWindow.restore();
            mainWindow.focus();
          }
        }
      },
      {
        label: 'Загрузки / Оффлайн',
        click: () => {
          if (mainWindow) {
            mainWindow.show();
            mainWindow.restore();
            mainWindow.focus();
            mainWindow.webContents.send('navigate', 'offline');
          }
        }
      },
      { type: 'separator' },
      {
        label: 'Выход',
        click: () => {
          app.isQuitting = true;
          app.quit();
        }
      }
    ]);

    appTray.setToolTip('Anisu');
    appTray.setContextMenu(contextMenu);

    const restoreWindow = () => {
      if (mainWindow) {
        if (!mainWindow.isVisible() || mainWindow.isMinimized()) {
          mainWindow.show();
          mainWindow.restore();
          mainWindow.focus();
        } else {
          mainWindow.focus();
        }
      }
    };

    appTray.on('click', restoreWindow);
    appTray.on('double-click', restoreWindow);
    console.log("[TRAY] System tray active");
  } catch (err) {
    console.error("[TRAY] Tray creation error:", err);
  }
}

function destroySystemTray() {
  if (appTray) {
    try {
      appTray.destroy();
      console.log("[TRAY] System tray destroyed");
    } catch (e) {
      console.error("[TRAY] Error destroying tray:", e.message);
    }
    appTray = null;
  }
}

function createWindow() {
  let initialWidth = 1451;
  let initialHeight = 910;
  try {
    if (fs.existsSync(SettingsPath)) {
      const saved = JSON.parse(fs.readFileSync(SettingsPath, 'utf8'));
      if (saved?.windowWidth && saved?.windowHeight) {
        initialWidth = Math.max(1280, saved.windowWidth);
        initialHeight = Math.max(720, saved.windowHeight);
      }
    }
  } catch (e) {
    console.error("[SETTINGS] Error reading window dimensions:", e);
  }

  mainWindow = new BrowserWindow({
    title: "Anisu",
    titleBarStyle: 'hidden',
    backgroundColor: '#181615',
    width: initialWidth,
    height: initialHeight,
    minHeight: 720,
    minWidth: 1280,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      devTools: true
    },
    icon: path.join(app.getAppPath(), "public", "assets", "icons", "anidesk-icon.png"),
    show: false,
  });

  const saveWindowBounds = () => {
    if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isMaximized() || mainWindow.isMinimized() || mainWindow.isFullScreen()) return;
    try {
      const [w, h] = mainWindow.getSize();
      const current = fs.existsSync(SettingsPath) ? JSON.parse(fs.readFileSync(SettingsPath, 'utf8')) : { ...DefaultSettings };
      current.windowWidth = w;
      current.windowHeight = h;
      fs.writeFileSync(SettingsPath, JSON.stringify(current, null, 2), 'utf8');
    } catch (e) {
      console.error("[SETTINGS] Failed to save window dimensions:", e);
    }
  };

  let resizeDebounce = null;
  mainWindow.on('resize', () => {
    clearTimeout(resizeDebounce);
    resizeDebounce = setTimeout(saveWindowBounds, 400);
  });

  mainWindow.webContents.on('console-message', (event, level, message, line, sourceId) => {
    logToFile(`[RENDERER] [Level:${level}] ${message} (Source: ${sourceId}:${line})`);
  });

  mainWindow.webContents.on('before-input-event', (event, input) => {
    const isDevToolsKey = ((input.control || input.meta) && input.shift && input.key.toLowerCase() === 'i') || input.key === 'F12';
    if (isDevToolsKey) {
      const currentSettings = fs.existsSync(SettingsPath) ? JSON.parse(fs.readFileSync(SettingsPath, 'utf8')) : DefaultSettings;
      if (currentSettings?.EnableDevTools) {
        mainWindow.webContents.toggleDevTools();
      }
      event.preventDefault();
    }
  });

  loadURL(mainWindow);

  mainWindow.on('close', function (event) {
    saveWindowBounds();
    const currentSettings = fs.existsSync(SettingsPath) ? JSON.parse(fs.readFileSync(SettingsPath, 'utf8')) : DefaultSettings;
    const closeToTray = currentSettings?.CloseToTray !== undefined ? currentSettings.CloseToTray : DefaultSettings.CloseToTray;
    if (!app.isQuitting && closeToTray) {
      event.preventDefault();
      mainWindow.hide();
      createSystemTray();
      return false;
    }
    mainWindow = null;
  });

  mainWindow.on('minimize', function (event) {
    const currentSettings = fs.existsSync(SettingsPath) ? JSON.parse(fs.readFileSync(SettingsPath, 'utf8')) : DefaultSettings;
    const minimizeToTray = currentSettings?.MinimizeToTray !== undefined ? currentSettings.MinimizeToTray : DefaultSettings.MinimizeToTray;
    if (minimizeToTray) {
      event.preventDefault();
      mainWindow.hide();
      createSystemTray();
    }
  });

  mainWindow.once('ready-to-show', async () => {
    mainWindow.show();
    const currentSettings = fs.existsSync(SettingsPath) ? JSON.parse(fs.readFileSync(SettingsPath, 'utf8')) : DefaultSettings;
    if (currentSettings?.CloseToTray || currentSettings?.MinimizeToTray) {
      createSystemTray();
    }
  });

  initDownloader(mainWindow);

  mainWindow.webContents.session.webRequest.onBeforeRequest(
    { urls: ['*://*/*'] },
    (details, callback) => {
      const { url, resourceType } = details;
      
      try {
        if (url.startsWith('http') && resourceType === 'image') {
          const host = new URL(url).host;
          const isBlockedDomain = host.includes('kinopoisk') || 
                                  host.includes('yandex') || 
                                  host.includes('anixart') || 
                                  host.includes('shikimori') ||
                                  host.includes('anixmirai') ||
                                  host.includes('vk.com');
                                  
          if (isBlockedDomain) {
            const hexUrl = Buffer.from(url).toString('hex');
            return callback({ redirectURL: `anisu-cache://${hexUrl}` });
          }
        }
      } catch (e) {
        console.error("Proxy error:", e);
      }
      
      callback({});
    }
  );

  mainWindow.webContents.session.webRequest.onBeforeSendHeaders(
    (details, callback) => {
      const { url, requestHeaders } = details;
      const host = new URL(url).host;

      UpsertKeyValue(requestHeaders, 'Referer', null);

      if (host === "video.sibnet.ru") {
        UpsertKeyValue(requestHeaders, 'Referer', url);
      }

      if (host.includes("shikimori.one")) {
        UpsertKeyValue(requestHeaders, 'User-Agent', 'Anisu-Desktop-App');
      }
      callback({ requestHeaders });
    },
  );

  mainWindow.webContents.session.webRequest.onHeadersReceived((details, callback) => {
    const { responseHeaders, resourceType } = details;
    UpsertKeyValue(responseHeaders, 'Access-Control-Allow-Origin', ['*']);
    UpsertKeyValue(responseHeaders, 'Access-Control-Allow-Headers', ['*']);

    if (resourceType === 'image') {
      UpsertKeyValue(responseHeaders, 'Cache-Control', ['public, max-age=31536000, immutable']);
    }

    callback({
      responseHeaders,
    });
  });
}

app.on('ready', () => {
  const cacheInFlight = new Map();

  const handleCacheProtocol = async (req) => {
    try {
      const hexUrl = req.url.replace(/^(anisu|anidesk)-cache:\/\//, '').replace(/\/$/, '');
      const originalUrl = Buffer.from(hexUrl, 'hex').toString('utf8');
      const hash = crypto.createHash('md5').update(originalUrl).digest('hex');
      const urlObj = new URL(originalUrl);
      const ext = path.extname(urlObj.pathname) || '.jpg';
      const filePath = path.join(ImageCachePath, `${hash}${ext}`);
      const normalizedPath = filePath.replace(/\\/g, '/');

      if (fs.existsSync(filePath)) {
        return net.fetch(`file:///${normalizedPath}`);
      } else {
        if (!cacheInFlight.has(filePath)) {
          const isAnixImage = originalUrl.includes('anixmirai.com') || originalUrl.includes('anixart');
          const fetchUrl = isAnixImage ? `https://images.weserv.nl/?url=${encodeURIComponent(originalUrl)}&w=400&output=webp` : originalUrl;
          const bufferPromise = (async () => {
            try {
              let response = await net.fetch(fetchUrl, {
                headers: {
                  'User-Agent': UserAgent,
                  'Referer': 'https://anixart.tv/'
                }
              });
              if (!response.ok && isAnixImage) {
                response = await net.fetch(originalUrl, {
                  headers: {
                    'User-Agent': UserAgent,
                    'Referer': 'https://anixart.tv/'
                  }
                });
              }
              if (!response.ok) return null;
              const buffer = await response.arrayBuffer();
              await fs.promises.writeFile(filePath, Buffer.from(buffer));
              return buffer;
            } catch (fetchErr) {
              if (isAnixImage) {
                try {
                  const fallbackResp = await net.fetch(originalUrl, {
                    headers: { 'User-Agent': UserAgent, 'Referer': 'https://anixart.tv/' }
                  });
                  if (fallbackResp.ok) {
                    const fallbackBuffer = await fallbackResp.arrayBuffer();
                    await fs.promises.writeFile(filePath, Buffer.from(fallbackBuffer));
                    return fallbackBuffer;
                  }
                } catch (fallbackErr) {
                  console.error("Cache fallback error:", fallbackErr);
                }
              }
              return null;
            }
          })();
          bufferPromise.finally(() => cacheInFlight.delete(filePath));
          cacheInFlight.set(filePath, bufferPromise);
        }
        const buffer = await cacheInFlight.get(filePath);
        if (!buffer) return new Response(null, { status: 502 });
        return new Response(buffer, { headers: { 'Content-Type': 'image/jpeg' } });
      }
    } catch (e) {
      console.error("Cache protocol error:", e);
      return new Response(null, { status: 500 });
    }
  };

  protocol.handle('anisu-cache', handleCacheProtocol);
  protocol.handle('anidesk-cache', handleCacheProtocol);

  const handleOfflineProtocol = async (req) => {
    try {
      if (req.method === 'OPTIONS') {
        return new Response(null, {
          status: 204,
          headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
            'Access-Control-Allow-Headers': '*',
          },
        });
      }

      const hexPath = req.url.replace(/^(anisu|anidesk)-offline:\/\//, '').replace(/\/$/, '');
      const originalPath = Buffer.from(hexPath, 'hex').toString('utf8');
      const filePath = path.normalize(originalPath);

      let stat;
      try {
        stat = fs.statSync(filePath);
      } catch (statErr) {
        console.error('Offline protocol: file not found:', filePath, statErr.message);
        return new Response(null, {
          status: 404,
          headers: {
            'Access-Control-Allow-Origin': '*',
          },
        });
      }
      const fileSize = stat.size;

      const rangeHeader = req.headers.get('range');

      let start = 0;
      let end = fileSize - 1;

      if (rangeHeader) {
        const parts = rangeHeader.replace(/bytes=/, '').split('-');
        if (parts[0] === '') {
          const suffixLength = parseInt(parts[1], 10);
          start = Math.max(0, fileSize - suffixLength);
        } else {
          start = parseInt(parts[0], 10) || 0;
          end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
        }
        end = Math.min(end, fileSize - 1);
      }

      const chunkSize = end - start + 1;
      const { Readable } = require('stream');
      const fileStream = fs.createReadStream(filePath, { start, end });
      fileStream.on('error', () => { try { fileStream.destroy(); } catch (_) {} });
      const nodeReadable = Readable.toWeb(fileStream);

      const ext = path.extname(filePath).toLowerCase();
      let contentType = 'video/mp4';
      if (ext === '.jpg' || ext === '.jpeg') contentType = 'image/jpeg';
      else if (ext === '.png') contentType = 'image/png';
      else if (ext === '.webp') contentType = 'image/webp';
      else if (ext === '.mkv') contentType = 'video/x-matroska';

      const isRange = Boolean(rangeHeader);
      const responseHeaders = {
        'Accept-Ranges': 'bytes',
        'Content-Length': String(chunkSize),
        'Content-Type': contentType,
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
        'Access-Control-Allow-Headers': '*',
      };
      if (isRange) {
        responseHeaders['Content-Range'] = `bytes ${start}-${end}/${fileSize}`;
      }

      return new Response(nodeReadable, {
        status: isRange ? 206 : 200,
        headers: responseHeaders,
      });
    } catch (e) {
      console.error('Offline protocol error:', e);
      return new Response(null, {
        status: 500,
        headers: {
          'Access-Control-Allow-Origin': '*',
        },
      });
    }
  };



  protocol.handle('anisu-offline', handleOfflineProtocol);
  protocol.handle('anidesk-offline', handleOfflineProtocol);

  createWindow();
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', function () {
  if (mainWindow === null) createWindow();
});

app.on('certificate-error', (event, webContents, url, error, certificate, callback) => {
  event.preventDefault();
  callback(true);
});

// ── IPC Handlers ─────────────────────────────────────────────────────────────

// [FIX] Реализация netElec:fetch
ipcMain.handle("netElec:fetch", async (_, url, requestInfo = {}) => {
  try {
    const response = await net.fetch(url, {
      method: requestInfo.method || 'GET',
      headers: requestInfo.headers || {},
      body: requestInfo.body
    });
    const text = await response.text();
    const headers = {};
    response.headers.forEach((v, k) => { headers[k] = v; });
    return {
      ok: response.ok,
      status: response.status,
      statusText: response.statusText,
      headers,
      data: text
    };
  } catch (err) {
    console.error("netElec:fetch error:", err);
    return {
      ok: false,
      status: 500,
      statusText: err.message,
      error: err.message
    };
  }
});

// Нативная загрузка аватара с авторизационными заголовками мобильного приложения Anixart
ipcMain.handle("profile:uploadAvatar", async (_, { token, endpointUrl = "api-s.anixsekai.com", fileBase64, fileName = "avatar.jpg", mimeType = "image/jpeg" }) => {
  return new Promise((resolve) => {
    try {
      if (!token || !fileBase64) {
        return resolve({ code: 1, message: "Отсутствует токен или файл" });
      }
      const fileBuf = Buffer.from(fileBase64, "base64");
      if (fileBuf.length > 1800 * 1024) {
        console.warn(`[Avatar Upload] File too large: ${fileBuf.length} bytes (limit 1.8 MB)`);
        return resolve({ code: 1, message: "Файл превышает лимит сервера Anixart (макс. 1.8 МБ)" });
      }

      const boundary = "----WebKitFormBoundary" + Math.random().toString(36).substring(2);
      const safeFileName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_") || "avatar.jpg";

      const headerPart = `--${boundary}\r\nContent-Disposition: form-data; name="image"; filename="${safeFileName}"\r\nContent-Type: ${mimeType}\r\n\r\n`;
      const footerPart = `\r\n--${boundary}--\r\n`;

      const fullBody = Buffer.concat([
        Buffer.from(headerPart, "utf8"),
        fileBuf,
        Buffer.from(footerPart, "utf8")
      ]);

      const url = new URL("/profile/preference/avatar/edit", `https://${endpointUrl}`);
      url.searchParams.append("token", token);

      console.log(`[Avatar Upload] Sending ${fileBuf.length} bytes (${safeFileName}, ${mimeType}) to ${url.toString()}...`);

      const req = https.request(url.toString(), {
        method: "POST",
        headers: {
          "User-Agent": "AnixartApp/9.0 BETA 7-25082901 (Android 9; SDK 28; x86_64; ROG ASUS AI2201_B; ru)",
          "Sign": token,
          "Content-Type": `multipart/form-data; boundary=${boundary}`,
          "Content-Length": fullBody.length
        }
      }, (res) => {
        let data = "";
        res.on("data", chunk => data += chunk);
        res.on("end", () => {
          console.log(`[Avatar Upload] Server replied status ${res.statusCode}: ${data.slice(0, 160)}`);
          try {
            const json = JSON.parse(data);
            resolve(json);
          } catch (e) {
            resolve({ code: 1, message: `Ошибка ответа сервера: ${data.slice(0, 100)}` });
          }
        });
      });

      req.on("error", (e) => {
        console.error("[Avatar Upload] Request error:", e.message);
        resolve({ code: 1, message: `Ошибка сети: ${e.message}` });
      });

      req.write(fullBody);
      req.end();
    } catch (err) {
      console.error("[Avatar Upload] Fatal error:", err);
      resolve({ code: 1, message: err.message });
    }
  });
});

ipcMain.handle("player:saveScreenshot", async (_, dataUrl, title) => {
  try {
    if (!dataUrl) return { success: false, error: "No image data" };
    const img = nativeImage.createFromDataURL(dataUrl);
    clipboard.writeImage(img);

    const picturesDir = path.join(app.getPath("pictures"), "Anisu");
    if (!fs.existsSync(picturesDir)) {
      fs.mkdirSync(picturesDir, { recursive: true });
    }
    const safeTitle = (title || "Screenshot").replace(/[/\\?%*:|"<>]/g, '_').slice(0, 40);
    const dateStr = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `Anisu_${safeTitle}_${dateStr}.png`;
    const fullPath = path.join(picturesDir, filename);

    const base64Data = dataUrl.replace(/^data:image\/\w+;base64,/, "");
    await fs.promises.writeFile(fullPath, Buffer.from(base64Data, 'base64'));

    return { success: true, filePath: fullPath };
  } catch (err) {
    console.error("[Screenshot] Error saving screenshot:", err);
    return { success: false, error: err.message };
  }
});

ipcMain.handle("player:generateGif", async (_, frames, title) => {
  try {
    if (!frames || !Array.isArray(frames) || frames.length === 0) {
      return { success: false, error: "Нет кадров для записи" };
    }

    const ffmpegInstaller = require('@ffmpeg-installer/ffmpeg');
    let ffmpegPath = ffmpegInstaller.path;
    if (ffmpegPath.includes('app.asar')) {
      ffmpegPath = ffmpegPath.replace('app.asar', 'app.asar.unpacked');
    }

    const tempDir = path.join(app.getPath("temp"), `anisu_gif_${Date.now()}`);
    await fs.promises.mkdir(tempDir, { recursive: true });

    for (let i = 0; i < frames.length; i++) {
      const base64Data = frames[i].replace(/^data:image\/\w+;base64,/, "");
      const framePath = path.join(tempDir, `frame_${String(i).padStart(4, '0')}.jpg`);
      await fs.promises.writeFile(framePath, Buffer.from(base64Data, 'base64'));
    }

    const picturesDir = path.join(app.getPath("pictures"), "Anisu");
    if (!fs.existsSync(picturesDir)) {
      await fs.promises.mkdir(picturesDir, { recursive: true });
    }
    const safeTitle = (title || "Animation").replace(/[/\\?%*:|"<>]/g, '_').slice(0, 40);
    const dateStr = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `Anisu_GIF_${safeTitle}_${dateStr}.gif`;
    const fullPath = path.join(picturesDir, filename);

    await new Promise((resolve, reject) => {
      const args = [
        "-framerate", "10",
        "-i", path.join(tempDir, "frame_%04d.jpg"),
        "-vf", "split[s0][s1];[s0]palettegen=max_colors=128:reserve_transparent=0[p];[s1][p]paletteuse=dither=bayer:bayer_scale=3",
        "-y", fullPath
      ];
      const proc = spawn(ffmpegPath, args);
      let stderr = "";
      proc.stderr.on("data", d => stderr += d.toString());
      proc.on("close", code => {
        if (code === 0) resolve();
        else reject(new Error(`ffmpeg exited with code ${code}: ${stderr}`));
      });
      proc.on("error", reject);
    });

    try {
      await fs.promises.rm(tempDir, { recursive: true, force: true });
    } catch (_) {}

    try {
      const gifBuf = await fs.promises.readFile(fullPath);
      clipboard.writeBuffer("image/gif", gifBuf);
    } catch (clipErr) {
      console.warn("[GIF] Clipboard write warning:", clipErr);
    }

    return { success: true, filePath: fullPath };
  } catch (err) {
    console.error("[GIF] Error generating gif:", err);
    return { success: false, error: err.message };
  }
});

ipcMain.handle("profile:deleteAvatar", async (_, { token, endpointUrl = "api-s.anixsekai.com" }) => {
  return new Promise((resolve) => {
    try {
      if (!token) return resolve({ code: 1, message: "Токен не найден" });
      const url = new URL("/profile/preference/avatar/delete", `https://${endpointUrl}`);
      url.searchParams.append("token", token);

      const req = https.request(url.toString(), {
        method: "POST",
        headers: {
          "User-Agent": "AnixartApp/9.0 BETA 7-25082901 (Android 9; SDK 28; x86_64; ROG ASUS AI2201_B; ru)",
          "Sign": token
        }
      }, (res) => {
        let data = "";
        res.on("data", chunk => data += chunk);
        res.on("end", () => {
          try {
            const json = JSON.parse(data);
            resolve(json);
          } catch (e) {
            resolve({ code: 1, message: `Ошибка парсинга ответа сервера: ${data.slice(0, 100)}` });
          }
        });
      });

      req.on("error", (e) => {
        resolve({ code: 1, message: `Ошибка сети: ${e.message}` });
      });

      req.end();
    } catch (err) {
      resolve({ code: 1, message: err.message });
    }
  });
});

// Update Checker (GitHub Releases)
ipcMain.handle("app:checkUpdates", async () => {
  try {
    const resp = await net.fetch('https://api.github.com/repos/Ar3sSs-dev/re-AniDesk/releases/latest', {
      headers: { 'User-Agent': 'Anisu-App' }
    });
    if (!resp.ok) return { hasUpdate: false };
    const release = await resp.json();
    const latestVersion = release.tag_name ? release.tag_name.replace(/^v/, '') : null;
    const currentVersion = app.getVersion();

    return {
      hasUpdate: Boolean(latestVersion && latestVersion !== currentVersion),
      currentVersion,
      latestVersion,
      releaseName: release.name || release.tag_name,
      releaseNotes: release.body || '',
      releaseUrl: release.html_url || 'https://github.com/Ar3sSs-dev/re-AniDesk/releases'
    };
  } catch (e) {
    console.error("Update check failed:", e.message);
    return { hasUpdate: false, error: e.message };
  }
});

ipcMain.handle("settings:get", (_, key) => {
  try {
    const settings = fs.existsSync(SettingsPath) ? JSON.parse(fs.readFileSync(SettingsPath, 'utf8')) : DefaultSettings;
    return settings?.[key] ?? null;
  } catch (e) {
    console.error('settings:get error:', e.message);
    return DefaultSettings?.[key] ?? null;
  }
});

ipcMain.handle("settings:set", (_, key, value) => {
  try {
    const settings = fs.existsSync(SettingsPath) ? JSON.parse(fs.readFileSync(SettingsPath, 'utf8')) : { ...DefaultSettings };
    settings[key] = value;
    fs.writeFileSync(SettingsPath, JSON.stringify(settings, null, 2));

    // Динамическая реакция на тумблеры трея
    if (key === 'MinimizeToTray' || key === 'CloseToTray') {
      const minToTray = key === 'MinimizeToTray' ? Boolean(value) : Boolean(settings.MinimizeToTray);
      const clsToTray = key === 'CloseToTray' ? Boolean(value) : Boolean(settings.CloseToTray);
      if (!minToTray && !clsToTray) {
        destroySystemTray();
      } else {
        createSystemTray();
      }
    } else if (key === 'EnableDevTools') {
      if (!value && mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents.isDevToolsOpened()) {
        mainWindow.webContents.closeDevTools();
      }
    } else if (key === 'EnableRPC') {
      if (!value && discordRpcClient) {
        discordRpcClient.destroy().catch(() => {});
        discordRpcClient = null;
      } else if (value) {
        const client = getDiscordClient();
        ensureDiscordLogin(client).catch((e) => console.warn("[RPC] Login error:", e.message));
      }
    }

    return true;
  } catch (e) {
    console.error('settings:set error:', e.message);
    return false;
  }
});

ipcMain.handle("settings:getAll", (_) => {
  try {
    return fs.existsSync(SettingsPath) ? JSON.parse(fs.readFileSync(SettingsPath, 'utf8')) : { ...DefaultSettings };
  } catch (e) {
    console.error('settings:getAll error:', e.message);
    return { ...DefaultSettings };
  }
});

ipcMain.handle("notifications:get", (_) => {
  try {
    return fs.existsSync(NotificationsPath) ? JSON.parse(fs.readFileSync(NotificationsPath, 'utf8')) : [];
  } catch (e) {
    console.error('notifications:get error:', e.message);
    return [];
  }
});

ipcMain.handle("notifications:save", (_, data) => {
  try {
    fs.writeFileSync(NotificationsPath, JSON.stringify(data, null, 2));
    return true;
  } catch (e) {
    console.error('notifications:save error:', e.message);
    return false;
  }
});

ipcMain.handle("window:minimize", (_) => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.handle("window:maximize", (_) => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow.maximize();
  }
});

ipcMain.handle("window:close", (_) => {
  if (mainWindow) mainWindow.close();
});

ipcMain.handle("window:getSize", (_) => {
  return mainWindow ? mainWindow.getSize() : [1280, 720];
});

ipcMain.handle("window:enterFullScreen", (_) => {
  if (mainWindow) mainWindow.setFullScreen(true);
});

ipcMain.handle("window:leaveFullScreen", (_) => {
  if (mainWindow) mainWindow.setFullScreen(false);
});

let anixartConnection = null;

function isValidHttpsUrl(link) {
  if (typeof link !== "string" || !link.length) return false;
  try {
    const parsed = new URL(link);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

ipcMain.handle("anixart:request", async (_event, host, token, group, method, args) => {
  if (!isValidRequest(host, token, group, method, args)) {
    throw new Error("Invalid Anixart request");
  }

  const sessionToken = token ?? undefined;
  if (!anixartConnection || anixartConnection.host !== host || anixartConnection.token !== sessionToken) {
    anixartConnection = {
      host,
      token: sessionToken,
      client: new Anixart({
        baseUrl: `https://${host}`,
        token: sessionToken,
      }),
    };
  }

  try {
    return await anixartConnection.client.endpoints[group][method](...args);
  } catch (error) {
    const message = String(error?.message || error || "");
    if (message.includes("Unexpected token '<'") || message.includes("not valid JSON")) {
      throw new Error("Anixart API недоступен или вернул HTML вместо JSON");
    }
    const status = error?.status;
    if (Number.isInteger(status)) {
      throw new Error(`Anixart HTTP error (HTTP ${status})`);
    }
    throw new Error(message || "Anixart request failed");
  }
});

ipcMain.handle("mediaParser:kodik", async (_event, link) => {
  if (!isValidHttpsUrl(link)) throw new Error("Invalid media URL");
  return await KodikParser.getDirectLinks(link);
});

ipcMain.handle("mediaParser:libria", async (_event, link) => {
  if (!isValidHttpsUrl(link)) throw new Error("Invalid media URL");
  return await AniLibriaParser.getDirectLinks(link);
});

ipcMain.handle("mediaParser:sibnet", async (_event, link) => {
  if (!isValidHttpsUrl(link)) throw new Error("Invalid media URL");
  return await SibnetParser.getDirectLink(link);
});

ipcMain.handle("sibnet:parse", async (_, link) => {
  if (!isValidHttpsUrl(link)) throw new Error("Invalid media URL");
  const res = await SibnetParser.getDirectLink(link);
  return res;
});

ipcMain.handle("winApi:openLink", (_, link) => {
  o.open(link);
});

ipcMain.handle("winApi:reload", () => {
  mainWindow?.webContents?.reloadIgnoringCache();
});

ipcMain.handle("discordRPC:login", async () => {
  try {
    const client = getDiscordClient();
    return await ensureDiscordLogin(client);
  } catch (e) {
    console.error("[RPC] Login error:", e.message);
    return false;
  }
});

ipcMain.handle("discordRPC:destroy", async () => {
  try {
    if (discordRpcClient) {
      await discordRpcClient.destroy();
      discordRpcClient = null;
    }
    return true;
  } catch (e) {
    console.error("[RPC] Destroy error:", e.message);
    return false;
  }
});

ipcMain.handle("discordRPC:setActivity", async (_, activity) => {
  try {
    const currentSettings = fs.existsSync(SettingsPath) ? JSON.parse(fs.readFileSync(SettingsPath, 'utf8')) : DefaultSettings;
    if (!currentSettings?.EnableRPC) return false;

    const sanitized = sanitizeActivity(activity);
    if (!sanitized) return false;

    setActivityChain = setActivityChain.catch(() => {}).then(async () => {
      try {
        const client = getDiscordClient();
        const loggedIn = await ensureDiscordLogin(client);
        if (loggedIn && client.user) {
          await client.user.setActivity(sanitized);
          console.log("[RPC] Activity set successfully!");
          return true;
        }
      } catch (e) {
        console.warn("[RPC] SetActivity error:", e.message);
      }
      return false;
    });

    return await setActivityChain;
  } catch (e) {
    console.error("[RPC] SetActivity outer error:", e.message);
    return false;
  }
});

ipcMain.handle("prc:getVersions", (_) => {
  return {
    chrome: process.versions.chrome,
    electron: process.versions.electron,
    anidesk: app.getVersion(),
    anisu: app.getVersion(),
    node: process.versions.node
  };
});

function extractOAuthCodeFromUrl(targetUrl, redirectUri) {
  try {
    const parsed = new URL(targetUrl);
    const codeParam = parsed.searchParams.get('code');
    if (codeParam) return codeParam;

    if (parsed.hostname.includes('shikimori.one') && /^\/oauth\/authorize\/[A-Za-z0-9_-]{10,}/.test(parsed.pathname)) {
      return parsed.pathname.split('/').pop() || null;
    }

    if (redirectUri && targetUrl.startsWith(redirectUri)) {
      return parsed.searchParams.get('code');
    }
    return null;
  } catch (err) {
    console.warn('[Shikimori OAuth] Failed parsing URL:', targetUrl, err.message);
    return null;
  }
}

function postShikimoriOAuthForm(formParams) {
  return new Promise((resolve, reject) => {
    const body = new URLSearchParams(formParams).toString();
    const req = https.request({
      hostname: 'shikimori.one',
      path: '/oauth/token',
      method: 'POST',
      headers: {
        'User-Agent': 'Anisu-Desktop-App',
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(body)
      }
    }, (res) => {
      let raw = '';
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(raw));
        } catch (parseErr) {
          reject(new Error(`Invalid Shikimori JSON response (${res.statusCode}): ${raw.slice(0, 120)}`));
        }
      });
    });
    req.on('error', reject);
    req.setTimeout(15000, () => req.destroy(new Error('Shikimori OAuth timeout')));
    req.write(body);
    req.end();
  });
}

ipcMain.handle('shikimori:oauthLogin', (_, { clientId, redirectUri }) => {
  return new Promise((resolve) => {
    if (!clientId) {
      resolve({ error: 'Client ID не указан' });
      return;
    }

    const effRedirect = redirectUri || 'urn:ietf:wg:oauth:2.0:oob';
    const authUrl = `https://shikimori.one/oauth/authorize?client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent(effRedirect)}&response_type=code&scope=user_rates`;
    let settled = false;

    const authWin = new BrowserWindow({
      width: 520,
      height: 700,
      parent: mainWindow || undefined,
      title: 'Авторизация Shikimori',
      autoHideMenuBar: true,
      webPreferences: { nodeIntegration: false, contextIsolation: true }
    });

    const finish = (payload) => {
      if (settled) return;
      settled = true;
      if (!authWin.isDestroyed()) authWin.close();
      resolve(payload);
    };

    const inspectUrl = (ev, url) => {
      const code = extractOAuthCodeFromUrl(url, effRedirect);
      if (code) {
        if (ev && typeof ev.preventDefault === 'function' && !url.startsWith('https://shikimori.one/')) {
          ev.preventDefault();
        }
        finish({ code });
        return;
      }
      if (url.includes('error=access_denied')) {
        finish({ error: 'Доступ запрещён пользователем' });
      }
    };

    authWin.webContents.on('will-redirect', inspectUrl);
    authWin.webContents.on('will-navigate', inspectUrl);
    authWin.webContents.on('did-navigate', (_, url) => inspectUrl(null, url));
    authWin.on('closed', () => finish({ error: 'Окно авторизации закрыто' }));
    authWin.loadURL(authUrl).catch((err) => finish({ error: err.message }));
  });
});

ipcMain.handle('shikimori:exchangeToken', async (_, { clientId, clientSecret, code, redirectUri }) => {
  return await postShikimoriOAuthForm({
    grant_type: 'authorization_code',
    client_id: clientId,
    client_secret: clientSecret,
    code,
    redirect_uri: redirectUri || 'urn:ietf:wg:oauth:2.0:oob'
  });
});

ipcMain.handle('shikimori:refreshToken', async (_, { clientId, clientSecret, refreshToken }) => {
  return await postShikimoriOAuthForm({
    grant_type: 'refresh_token',
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken
  });
});

process.on('uncaughtException', (err) => {
  console.error("[Main Process] Uncaught Exception:", err);
});

process.on('unhandledRejection', (reason) => {
  console.error("[Main Process] Unhandled Rejection:", reason);
});