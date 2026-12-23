// Windows shell: starts the bundled server on this PC and opens the game window.
const { app, BrowserWindow, ipcMain, utilityProcess, shell } = require('electron');
const path = require('node:path'), fs = require('node:fs'), net = require('node:net'), os = require('node:os');
const conf = path.join(app.getPath('userData'), 'window.json'); let cfg = {}; try { cfg = JSON.parse(fs.readFileSync(conf, 'utf8')); } catch {}
if (cfg.vsync === false) { app.commandLine.appendSwitch('disable-gpu-vsync'); app.commandLine.appendSwitch('disable-frame-rate-limit'); }
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
let srv, port, win, lan = false;
const free = p => new Promise(r => { const s = net.createServer().once('error', () => r(p < 8190 ? free(p + 1) : 0)).once('listening', () => s.close(() => r(p))).listen(p, '0.0.0.0'); });
const start = host => new Promise((res, rej) => {
  srv = utilityProcess.fork(path.join(__dirname, '..', 'server', 'server.js'), [], { env: { ...process.env, PORT: String(port), HOST: host, DATA_DIR: path.join(app.getPath('userData'), 'server') }, stdio: 'pipe' });
  srv.stdout.once('data', () => res()); srv.once('exit', c => rej(new Error('server exited ' + c))); srv.stderr.on('data', d => console.error(String(d)));
});
if (!app.requestSingleInstanceLock()) app.quit(); else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(async () => {
    port = await free(8090); const up = start('127.0.0.1');   // the window appears at once while the server starts
    win = new BrowserWindow({ width: 1280, height: 720, minWidth: 800, minHeight: 500, backgroundColor: '#1b1030', autoHideMenuBar: true, title: 'Zawbaa Kart', webPreferences: { preload: path.join(__dirname, 'preload.cjs'), backgroundThrottling: false } });
    win.setMenu(null); const splash = win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent('<body style="margin:0;height:100vh;display:grid;place-items:center;background:#1b1030;color:#ffc93c;font:700 44px Tahoma" dir=rtl>زوبعة كارت… بنحمّل</body>')).catch(() => {}); const home = `http://localhost:${port}/`;
    win.webContents.on('will-navigate', (e, u) => { if (!u.startsWith(home)) e.preventDefault(); }); win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
    win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') win.setFullScreen(!win.isFullScreen()); });
    await Promise.all([up, splash]); await win.loadURL(home);
  }).catch(e => { require('electron').dialog.showErrorBox('Zawbaa Kart', String(e.message || e)); app.quit(); });
  ipcMain.on('quit', () => app.quit()); ipcMain.on('vsync', (_, v) => { cfg.vsync = !!v; fs.writeFileSync(conf, JSON.stringify(cfg)); });
  ipcMain.handle('lan', async () => { if (!lan) { srv.removeAllListeners('exit'); await new Promise(r => { srv.once('exit', r); srv.kill(); }); await start('0.0.0.0'); lan = true; } return Object.values(os.networkInterfaces()).flat().filter(i => i.family === 'IPv4' && !i.internal).map(i => `http://${i.address}:${port}`); });
  app.on('window-all-closed', () => { srv?.removeAllListeners('exit'); srv?.kill(); app.quit(); });
}
