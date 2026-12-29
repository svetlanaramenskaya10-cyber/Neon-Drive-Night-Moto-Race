async (page) => {
  const cdp = await page.context().newCDPSession(page);
  const reqs = [];
  page.on('response', async (res) => {
    const url = res.url();
    if (!url.includes('127.0.0.1:3000')) return;
    if (url.includes('three.module') || url.includes('.glb') || url.includes('draco') || url.includes('urbanLife') || url.includes('garageWorldSync') || url.includes('ferrariGlb')) {
      reqs.push({
        url: url.replace('http://127.0.0.1:3000', ''),
        status: res.status(),
        len: Number(res.headers()['content-length'] || 0),
        enc: res.headers()['content-encoding'] || '',
        fromServiceWorker: res.fromServiceWorker(),
        t: Math.round(Date.now() - tStart),
      });
    }
  });
  const tStart = Date.now();
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript(() => {
    window.__t0 = performance.now();
    window.__shaderCompiles = [];
    window.__spikes = [];
    window.__frames = 0;
    const origGetProg = WebGL2RenderingContext.prototype.getProgramParameter;
    WebGL2RenderingContext.prototype.getProgramParameter = function (p, pname) {
      if (pname === 0x8B82 /* LINK_STATUS */) {
        const s = performance.now();
        const r = origGetProg.call(this, p, pname);
        const d = performance.now() - s;
        if (d > 15) window.__shaderCompiles.push({ t: Number(((s - window.__t0)/1000).toFixed(2)), d: Math.round(d) });
        return r;
      }
      return origGetProg.call(this, p, pname);
    };
    const origRaf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => origRaf((ts) => {
      const s = performance.now();
      try { cb(ts); } finally {
        const d = Math.round(performance.now() - s);
        window.__frames++;
        if (d >= 80) window.__spikes.push({ f: window.__frames, s: Number(((s - window.__t0)/1000).toFixed(2)), ms: d });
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

  // Profile JS CPU from HUD ready for 34 seconds to catch t=9..40s spikes!
  await cdp.send('Profiler.setSamplingInterval', { interval: 2000 });
  await cdp.send('Profiler.start');
  await page.waitForTimeout(34000);
  const { profile } = await cdp.send('Profiler.stop');

  // Compute top self-time functions
  const nodes = new Map();
  for (const n of profile.nodes) nodes.set(n.id, n);
  const selfHits = new Map();
  const totalHits = new Map();
  const samples = profile.samples || [];
  for (const sid of samples) {
    selfHits.set(sid, (selfHits.get(sid) || 0) + 1);
  }
  const topSelf = [...selfHits.entries()]
    .map(([id, hits]) => {
      const cf = nodes.get(id).callFrame;
      return {
        msApprox: hits * 2,
        fn: cf.functionName || '(anon)',
        url: (cf.url || '').replace('http://127.0.0.1:3000', ''),
        line: cf.lineNumber + 1,
      };
    })
    .filter(x => x.fn !== '(idle)' && x.fn !== '(program)')
    .sort((a, b) => b.msApprox - a.msApprox)
    .slice(0, 20);

  // Also grab any "(garbage collector)" or "(program)" time
  const special = [...selfHits.entries()]
    .map(([id, hits]) => ({ fn: nodes.get(id).callFrame.functionName, msApprox: hits * 2 }))
    .filter(x => x.fn === '(idle)' || x.fn === '(program)' || x.fn === '(garbage collector)');

  // Find longest single busy burst between idle samples
  const timeDeltas = profile.timeDeltas || [];
  let runMs = 0;
  let runT = 0;
  let accT = 0;
  const bursts = [];
  const fnCountInRun = new Map();
  for (let i = 0; i < samples.length; i++) {
    const dtUs = timeDeltas[i] || 0;
    accT += dtUs / 1000;
    const cf = nodes.get(samples[i]).callFrame;
    const name = cf.functionName || '(anon)';
    if (name !== '(idle)') {
      if (runMs === 0) runT = accT;
      runMs += dtUs / 1000;
      const key = `${name} @ ${(cf.url || '').replace('http://127.0.0.1:3000', '').split('?')[0]}:${cf.lineNumber + 1}`;
      fnCountInRun.set(key, (fnCountInRun.get(key) || 0) + dtUs / 1000);
    } else if (runMs > 0) {
      if (runMs >= 180) {
        const top = [...fnCountInRun.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${k} (${Math.round(v)}ms)`);
        bursts.push({ tSec: Number((runT / 1000).toFixed(2)), durMs: Math.round(runMs), top });
      }
      runMs = 0;
      fnCountInRun.clear();
    }
  }
  bursts.sort((a, b) => b.durMs - a.durMs);

  const diag = await page.evaluate(() => ({
    frames: window.__frames,
    spikes: window.__spikes,
    shaderCompiles: window.__shaderCompiles,
    mem: performance.memory ? {
      usedMB: Math.round(performance.memory.usedJSHeapSize / 1048576),
      totalMB: Math.round(performance.memory.totalJSHeapSize / 1048576),
    } : null,
  }));

  await cdp.detach();
  return { tMenu, tHud, reqs, diag, special, topSelf: topSelf.slice(0, 15), topBursts: bursts.slice(0, 10) };
}
