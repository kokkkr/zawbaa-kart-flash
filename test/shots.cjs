// Opens the real game (server must be on 8090), drives it, saves screenshots and measures frame rate.
const { app, BrowserWindow } = require('electron'); const fs = require('node:fs'), path = require('node:path');
const out = process.argv[2] || 'shots', what = (process.argv[3] || 'oasis,souq,harbor,snow,sweets').split(','), wait = ms => new Promise(r => setTimeout(r, ms));
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion'); app.setPath('userData', path.join(app.getPath('temp'), 'zk-shots-' + process.pid)); fs.mkdirSync(out, { recursive: true });
app.whenReady().then(async () => {
  const w = new BrowserWindow({ width: 1280, height: 720, useContentSize: true, webPreferences: { backgroundThrottling: false } }), js = c => w.webContents.executeJavaScript(c), errs = []; w.webContents.setAudioMuted(true); w.webContents.on('console-message', e => { if (e.level === 'error' || e.level === 'warning') errs.push(e.message); });
  const snap = async n => fs.writeFileSync(path.join(out, n + '.png'), (await w.webContents.capturePage()).toPNG()); await w.loadURL('http://localhost:' + (process.env.ZK_PORT || 8290) + '/'); await wait(1500);
  await js(`window.auto=()=>{const r=__zk.race,o=r.w.step.bind(r.w);r.w.step=()=>{for(const v of r.views)if(!v.k.finish)r.w.think(v.k);o()}};window.meas=async s=>{const a=[];let l=performance.now();const e=l+s*1000;await new Promise(d=>{const f=n=>{a.push(n-l);l=n;n<e?requestAnimationFrame(f):d()};requestAnimationFrame(f)});a.shift();a.sort((x,y)=>x-y);const i=__zk.stage.r.info.render;return{fps:+(1000*a.length/a.reduce((x,y)=>x+y,0)).toFixed(1),p99ms:+a[Math.floor(a.length*.99)].toFixed(1),cpu:+__zk.stage.ms.toFixed(1),calls:i.calls,tris:i.triangles}};1`);
  const T = ['oasis', 'souq', 'harbor', 'snow', 'sweets'], L = n => JSON.stringify([0, 1, 2, 3].slice(0, n).map(i => ({ char: i * 2, kart: i, paint: i, hat: i })));
  for (const t of what) {
    if (t === 'menus') { await snap('menu'); const click = s => js(`[...document.querySelectorAll('#ui button')].find(b=>b.textContent.includes('${s}')).click();1`); for (const [b, n] of [['الجراج', 'garage'], ['رجوع', 0], ['سباق سريع', 0], ['يلا', 'tracks'], ['رجوع', 0], ['رجوع', 0], ['شاشة مقسومة', 'split'], ['رجوع', 0], ['الإعدادات', 'settings'], ['التحكم', 'controls'], ['رجوع', 0], ['أونلاين', 'online']]) { await click(b); await wait(n ? 900 : 250); if (n) await snap(n); } continue; }
    const m = t.match(/^(\w+?)(\d)?(h|l)?$/), n = +(m[2] || 1), i = T.indexOf(m[1]); await js(`__zk.opt.sbots=${8 - n};__zk.S.quality=${m[3] === 'h' ? 2 : m[3] === 'l' ? 0 : 1};__zk.stage.config(__zk.S);window.t0=performance.now();__zk.launch('${n > 1 ? 'split' : 'quick'}',${i},${L(n)},${n > 1 ? JSON.stringify(Array(n).fill({ keys: [], pad: null })) : 'null'});auto();window.loadMs=performance.now()-window.t0;1`);
    await wait(5500); await snap(t + '-a'); console.log(t, JSON.stringify(await js('meas(4)')), 'load', await js('Math.round(loadMs)') + 'ms'); await snap(t + '-b'); await wait(1500); await snap(t + '-c');
  }
  console.log('heap MB', await js('Math.round(performance.memory.usedJSHeapSize/1e6)'), 'errors', JSON.stringify([...new Set(errs)])); app.exit(0);
});
