const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  platform: 'win32',
  isDesktop: true,
  version: '0.0.1',
});
