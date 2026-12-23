const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('zk', { quit: () => ipcRenderer.send('quit'), vsync: v => ipcRenderer.send('vsync', v), lan: () => ipcRenderer.invoke('lan') });
