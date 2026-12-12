async (page) => {
  const GAME = '__GAME__';
  const cdp = await page.context().newCDPSession(page);
  await page.setViewportSize({ width: 412, height: 915 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto(`__BASE_URL__/juegos/${GAME}/jugar`, { waitUntil: 'load' });
  await page.waitForSelector('canvas'); await page.waitForTimeout(2500);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
  await cdp.send('Profiler.start');
  const keys = ['ArrowUp','ArrowLeft','ArrowRight','ArrowDown',' '];
  const t0 = Date.now(); let i = 0;
  while (Date.now() - t0 < 8000) {
    const b = page.locator('.modal-bd button', { hasText: /JUGAR DE NUEVO/i });
    if (await b.count()) await b.first().click({ timeout: 1500 }).catch(() => {});
    await page.keyboard.press(keys[i++ % keys.length]); await page.waitForTimeout(150);
  }
  const { profile } = await cdp.send('Profiler.stop');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const byId = new Map(profile.nodes.map(n => [n.id, n]));
  const self = new Map();
  const dt = profile.timeDeltas;
  profile.samples.forEach((id, k) => { self.set(id, (self.get(id) || 0) + (dt[k] || 0)); });
  const agg = {};
  for (const [id, us] of self) {
    const cf = byId.get(id).callFrame;
    const key = `${cf.functionName || '(anon)'} ${cf.url.split('/').slice(-2).join('/')}:${cf.lineNumber}`;
    agg[key] = (agg[key] || 0) + us / 1000;
  }
  const top = Object.entries(agg).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${v.toFixed(0)}ms ${k}`);
  return { GAME, totalMs: +(profile.samples.length ? (dt.reduce((a,b)=>a+b,0)/1000).toFixed(0) : 0), top };
}
