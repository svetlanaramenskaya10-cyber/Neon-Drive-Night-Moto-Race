async (page) => {
  const cdp = await page.context().newCDPSession(page);
  const reqs = [];
  const tStart = Date.now();
  page.on('response', async (res) => {
    const url = res.url();
    if (!url.includes('127.0.0.1:3000')) return;
    if (url.includes('three.module') || url.includes('.glb') || url.includes('draco') || url.includes('urbanLife') || url.includes('garageWorldSync') || url.includes('ferrariGlb')) {
      reqs.push({
        u: url.replace('http://127.0.0.1:3000', '').slice(0, 70),
        st: res.status(),
        kb: Math.round(Number(res.headers()['content-length'] || 0) / 1024),
        enc: res.headers()['content-encoding'] || '-',
        t: Number(((Date.now() - tStart)/1000).toFixed(2)),
      });
    }
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript(() => {
    window.__t0 = performance.now();
    window.__sc = [];
    window.__sp = [];
    window.__fr = 0;
    const origGetProg = WebGL2RenderingContext.prototype.getProgramParameter;
    WebGL2RenderingContext.prototype.getProgramParameter = function (p, pname) {
      if (pname === 0x8B82) {
        const s = performance.now();
        const r = origGetProg.call(this, p, pname);
        const d = Math.round(performance.now() - s);
        if (d > 15) window.__sc.push(`${((s - window.__t0)/1000).toFixed(1)}s:${d}ms`);
        return r;
      }
      return origGetProg.call(this, p, pname);
    };
    const origRaf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => origRaf((ts) => {
      const s = performance.now();
      try { cb(ts); } finally {
        const d = Math.round(performance.now() - s);
        window.__fr++;
        if (d >= 80) window.__sp.push(`f${window.__fr}@${((s - window.__t0)/1000).toFixed(1)}s:${d}ms`);
      }
    });
  });

  await cdp.send('Profiler.enable');
  await page.goto('http://127.0.0.1:3000', { waitUntil: 'domcontentloaded' });
  const btn = page.getByRole('button', { name: 'NIGHT MOTO RACE' });
  await btn.waitFor({ timeout: 30000 });
  const tMenu = Date.now() - tStart;
  await btn.click();
  await page.waitForSelector('text=Карта города', { timeout: 60000 });
  const tHud = Date.now() - tStart;

  await cdp.send('Profiler.setSamplingInterval', { interval: 2000 });
  await cdp.send('Profiler.start');
  await page.waitForTimeout(30000);
  const { profile } = await cdp.send('Profiler.stop');

  const nodes = new Map(profile.nodes.map(n => [n.id, n]));
  const samples = profile.samples || [];
  const deltas = profile.timeDeltas || [];
  const selfMs = new Map();
  for (let i = 0; i < samples.length; i++) {
    const cf = nodes.get(samples[i]).callFrame;
    const key = `${cf.functionName || '(anon)'}@${(cf.url||'').replace('http://127.0.0.1:3000','').split('?')[0]}:${cf.lineNumber+1}`;
    selfMs.set(key, (selfMs.get(key) || 0) + (deltas[i] || 0) / 1000);
  }
  const topSelf = [...selfMs.entries()]
    .filter(([k]) => !k.startsWith('(idle)@'))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([k, v]) => `${Math.round(v)}ms ${k}`);

  // Burst #1 and #2
  let runMs = 0, runT = 0, accT = 0;
  const bursts = [];
  const fns = new Map();
  for (let i = 0; i < samples.length; i++) {
    const dt = (deltas[i] || 0) / 1000;
    accT += dt;
    const cf = nodes.get(samples[i]).callFrame;
    const name = cf.functionName || '(anon)';
    if (name !== '(idle)') {
      if (runMs === 0) runT = accT;
      runMs += dt;
      const k = `${name}@${(cf.url||'').replace('http://127.0.0.1:3000','').split('?')[0]}:${cf.lineNumber+1}`;
      fns.set(k, (fns.get(k) || 0) + dt);
    } else if (runMs > 0) {
      if (runMs >= 300) {
        bursts.push({ t: Number((runT/1000).toFixed(1)), ms: Math.round(runMs), top: [...fns.entries()].sort((a,b)=>b[1]-a[1]).slice(0,4).map(([k,v])=>`${Math.round(v)}ms ${k}`) });
      }
      runMs = 0; fns.clear();
    }
  }
  bursts.sort((a,b)=>b.ms-a.ms);

  const diag = await page.evaluate(() => ({
    fr: window.__fr,
    sp: window.__sp,
    sc: window.__sc,
    mb: performance.memory ? Math.round(performance.memory.usedJSHeapSize/1048576) : 0,
  }));
  await cdp.detach();
  return { tMenu, tHud, diag, reqs, topSelf, topBursts: bursts.slice(0, 5) };
}
