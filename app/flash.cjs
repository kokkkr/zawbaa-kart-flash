// Windows shell of the Flash edition: fewer processes than main.cjs, and it keeps trying on old graphics cards and slow PCs.
const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
const path = require('node:path'), fs = require('node:fs'), net = require('node:net'), os = require('node:os'), http = require('node:http'), { pathToFileURL } = require('node:url');
const conf = path.join(app.getPath('userData'), 'window.json'), wait = ms => new Promise(r => setTimeout(r, ms)); let cfg = {}; try { cfg = JSON.parse(fs.readFileSync(conf, 'utf8')); } catch {}
if (cfg.vsync === false) { app.commandLine.appendSwitch('disable-gpu-vsync'); app.commandLine.appendSwitch('disable-frame-rate-limit'); }
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('ignore-gpu-blocklist');        // old cards Chromium has given up on usually still manage this picture
app.commandLine.appendSwitch('enable-unsafe-swiftshader');   // no usable card at all: draw with the processor; only our own page is ever loaded here
let port, win, lanPort = 0, web;
const free = p => new Promise(r => { const s = net.createServer().once('error', () => r(p < 8290 ? free(p + 1) : 0)).once('listening', () => s.close(() => r(p))).listen(p, '0.0.0.0'); });
// The game files and same-network rooms are served from this process; its own server starts counting from another port than the normal edition.
const serve = async () => {
  port = await free(8190); Object.assign(process.env, { PORT: String(port), HOST: '127.0.0.1', DATA_DIR: path.join(app.getPath('userData'), 'server'), NO_ZIP: '1' });
  const listen = http.Server.prototype.listen; const up = new Promise(r => { http.Server.prototype.listen = function (...a) { web = this; this.once('listening', r); http.Server.prototype.listen = listen; return listen.apply(this, a); }; });
  await import(pathToFileURL(path.join(__dirname, '..', 'server', 'server.js')).href); await up;
};
if (!app.requestSingleInstanceLock()) app.quit(); else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(async () => {
    const up = serve(); win = new BrowserWindow({ width: 1280, height: 720, minWidth: 800, minHeight: 500, backgroundColor: '#1b1030', autoHideMenuBar: true, title: 'زوبعة كارت فلاش', webPreferences: { preload: path.join(__dirname, 'preload.cjs'), backgroundThrottling: false, spellcheck: false } }); win.setMenu(null); await up; const home = `http://localhost:${port}/`;
    win.webContents.on('will-navigate', (e, u) => { if (!u.startsWith(home)) e.preventDefault(); }); win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
    win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') win.setFullScreen(!win.isFullScreen()); });
    // a page that dies while opening gets a few more tries; one that dies later (graphics driver restart, no memory) comes back to the menu
    const open = async () => { for (let i = 1; ; i++) try { return await win.loadURL(home); } catch (e) { if (i === 4 || win.isDestroyed()) throw e; await wait(800 * i); } };
    await open(); let falls = 0; win.webContents.on('render-process-gone', (e, d) => { if (d.reason !== 'clean-exit' && ++falls < 4) setTimeout(() => open().catch(() => {}), 500); });
    for (let i = 0; i < 60; i++) { await wait(500); if (win.isDestroyed()) return; if (await win.webContents.executeJavaScript('!!window.__zk').catch(() => false)) return; }
    dialog.showErrorBox('زوبعة كارت فلاش', 'اللعبة مش قادرة تستخدم كارت الشاشة. حدّث تعريف كارت الشاشة أو الويندوز وجرّب تاني.');
  }).catch(e => { dialog.showErrorBox('زوبعة كارت فلاش', 'اللعبة ما فتحتش. اقفل البرامج التانية وجرّب تاني.\n\n' + String(e.message || e)); app.quit(); });
  ipcMain.on('quit', () => app.quit()); ipcMain.on('vsync', (_, v) => { cfg.vsync = !!v; fs.writeFileSync(conf, JSON.stringify(cfg)); });
  // friends on the same Wi-Fi reach the same rooms through a second door
  ipcMain.handle('lan', async () => { if (!lanPort) { const p = await free(port + 1), door = http.createServer((q, s) => web.emit('request', q, s)); door.on('upgrade', (q, s, h) => web.emit('upgrade', q, s, h)); await new Promise((r, x) => door.once('error', x).listen(p, '0.0.0.0', r)); lanPort = p; } return Object.values(os.networkInterfaces()).flat().filter(i => i.family === 'IPv4' && !i.internal).map(i => `http://${i.address}:${lanPort}`); });
  app.on('window-all-closed', () => app.quit());
}
