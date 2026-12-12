const { FusesPlugin } = require('@electron-forge/plugin-fuses');
const { FuseV1Options, FuseVersion } = require('@electron/fuses');
const package = require('./package.json');

module.exports = {
  packagerConfig: {
    arch: 'x64',
    asar: {
      unpack: "**/{@ffmpeg-installer/**,*.node}",
    },
    appBundleId: "com.ar3sss.anisu",
    name: "Anisu",
    appCopyright: "Ar3sSs-dev",
    icon: "icon/icon",
  },
  rebuildConfig: {},
  makers: [
    {
      name: '@electron-forge/maker-squirrel',
      config: {
        arch: 'x64',
        name: 'Anisu',
        iconUrl: "https://raw.githubusercontent.com/Ar3sSs-dev/re-AniDesk/main/icon/icon.ico",
        setupExe: `${package.name}-${package.version}-x64.exe`,
        setupIcon: 'icon/icon.ico',
        loadingGif: 'icon/install-anim.gif'
      },
    },
    {
      name: '@electron-forge/maker-zip',
      platforms: ['win32', 'darwin', 'linux'],
    },
    {
      name: '@electron-forge/maker-deb',
      config: {
        options: {
          name: "anisu",
          productName: "Anisu",
          icon: "icon/icon.ico",
          maintainer: 'Ar3sSs-dev',
          homepage: "https://github.com/Ar3sSs-dev/re-AniDesk",
        }
      },
    },
    {
      name: '@electron-forge/maker-rpm',
      config: {},
    },
  ],
  plugins: [
    {
      name: '@electron-forge/plugin-auto-unpack-natives',
      config: {},
    },
    // Fuses are used to enable/disable various Electron functionality
    // at package time, before code signing the application
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};
