// Loads one track scene and prints any page error with its stack.
const { app, BrowserWindow } = require('electron'); app.setPath('userData', app.getPath('temp') + '/zk-err-' + process.pid);
app.whenReady().then(async () => { const w = new BrowserWindow({ width: 640, height: 360, show: false }); w.webContents.setAudioMuted(true); w.webContents.on('console-message', (e, l, m, n, s) => console.log('PAGE', m ?? e.message, n ?? e.lineNumber, s ?? e.sourceId));
  await w.loadURL('http://localhost:' + (process.env.ZK_PORT || 8290) + '/'); console.log(await w.webContents.executeJavaScript(`(async()=>{const {RaceScene}=await import('./js/scene.js'),{World}=await import('./js/world.js'),{TRACKS}=await import('./js/tracks.js');return TRACKS.map(d=>{try{const W=new World(d,[{kid:0,char:0,kart:0,paint:0}],{seed:1,laps:3});return d.id+' ok '+new RaceScene(W,1).scene.children.length}catch(e){return d.id+' '+e.stack}}).join('\\n')})()`));
  app.exit(0); });
