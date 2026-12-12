const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('titleBarAPI', {
  minimize: () => ipcRenderer.invoke('window:minimize'),
  maximize: () => ipcRenderer.invoke('window:maximize'),
  close: () => ipcRenderer.invoke('window:close'),
});

contextBridge.exposeInMainWorld('analytics', {
  trackEvent: () => {}
});

contextBridge.exposeInMainWorld('offlineApi', {
  getLibrary: () => ipcRenderer.invoke('offline:getLibrary'),
  openFolder: () => ipcRenderer.invoke('offline:openFolder'),
  deleteEpisode: (animeId, episodeId) => ipcRenderer.invoke('offline:deleteEpisode', animeId, episodeId),
  deleteAllEpisodes: (animeId) => ipcRenderer.invoke('offline:deleteAllEpisodes', animeId),
  downloadEpisode: (animeMeta, episodeMeta, url) => ipcRenderer.invoke('offline:downloadEpisode', animeMeta, episodeMeta, url),
  cancelDownload: (animeId, episodeId) => ipcRenderer.invoke('offline:cancelDownload', animeId, episodeId),
  cancelAllDownloads: (animeId) => ipcRenderer.invoke('offline:cancelAllDownloads', animeId),
  getActiveDownloads: () => ipcRenderer.invoke('offline:getActiveDownloads'),
  onProgress: (callback) => ipcRenderer.on('offline:progress', (_event, data) => callback(data)),
  onError: (callback) => ipcRenderer.on('offline:error', (_event, data) => callback(data)),
});

contextBridge.exposeInMainWorld('winApi', {
  openLink: (link) => ipcRenderer.invoke('winApi:openLink', link),
  reload: () => ipcRenderer.invoke('winApi:reload'),
});

contextBridge.exposeInMainWorld('Sibnet', {
  Parse: (link) => ipcRenderer.invoke('sibnet:parse', link),
});

contextBridge.exposeInMainWorld('anixartBridge', {
  request: (host, token, group, method, args) =>
    ipcRenderer.invoke('anixart:request', host, token, group, method, args),
});

contextBridge.exposeInMainWorld('mediaParser', {
  kodik: (url) => ipcRenderer.invoke('mediaParser:kodik', url),
  libria: (url) => ipcRenderer.invoke('mediaParser:libria', url),
  sibnet: (url) => ipcRenderer.invoke('mediaParser:sibnet', url),
});

contextBridge.exposeInMainWorld('elecWindow', {
  getSize: () => ipcRenderer.invoke('window:getSize'),
  exitFullscreen: () => ipcRenderer.invoke('window:leaveFullScreen'),
  enterFullscreen: () => ipcRenderer.invoke('window:enterFullScreen'),
});

contextBridge.exposeInMainWorld('netElec', {
  fetch: (url, requestInfo) => ipcRenderer.invoke('netElec:fetch', url, requestInfo),
});

contextBridge.exposeInMainWorld('prc', {
  getVersions: () => ipcRenderer.invoke('prc:getVersions'),
});

contextBridge.exposeInMainWorld('discordRPC', {
  setActivity: (activity) => ipcRenderer.invoke('discordRPC:setActivity', activity),
  login: () => ipcRenderer.invoke('discordRPC:login'),
  destroy: () => ipcRenderer.invoke('discordRPC:destroy'),
});

contextBridge.exposeInMainWorld('settings', {
  getAll: () => ipcRenderer.invoke('settings:getAll'),
  get: (key) => ipcRenderer.invoke('settings:get', key),
  set: (key, value) => ipcRenderer.invoke('settings:set', key, value),
});

contextBridge.exposeInMainWorld('notificationsApi', {
  get: () => ipcRenderer.invoke('notifications:get'),
  save: (data) => ipcRenderer.invoke('notifications:save', data),
});

contextBridge.exposeInMainWorld('appApi', {
  checkUpdates: () => ipcRenderer.invoke('app:checkUpdates'),
  onNavigate: (callback) => ipcRenderer.on('navigate', (_event, page) => callback(page)),
});

contextBridge.exposeInMainWorld('profileApi', {
  uploadAvatar: (params) => ipcRenderer.invoke('profile:uploadAvatar', params),
  deleteAvatar: (params) => ipcRenderer.invoke('profile:deleteAvatar', params),
});

contextBridge.exposeInMainWorld('playerApi', {
  saveScreenshot: (dataUrl, title) => ipcRenderer.invoke('player:saveScreenshot', dataUrl, title),
  generateGif: (frames, title) => ipcRenderer.invoke('player:generateGif', frames, title),
});

contextBridge.exposeInMainWorld('shikimoriApi', {
  oauthLogin: (params) => ipcRenderer.invoke('shikimori:oauthLogin', params),
  exchangeToken: (params) => ipcRenderer.invoke('shikimori:exchangeToken', params),
  refreshToken: (params) => ipcRenderer.invoke('shikimori:refreshToken', params),
});