async (page) => {
  const GAME = '__GAME__';
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  const sampler = (ms) => new Promise(res => {
    const dts = []; const lt = [];
    const po = new PerformanceObserver(l => l.getEntries().forEach(e => lt.push(e.duration)));
    try { po.observe({ entryTypes: ['longtask'] }); } catch (e) {}
    let last = performance.now(); const t0 = last;
    const tick = (t) => { dts.push(t - last); last = t; if (t - t0 < ms) requestAnimationFrame(tick); else { po.disconnect(); res({ dts, lt }); } };
    requestAnimationFrame(tick);
  });
  const stats = ({ dts, lt }) => {
    const d = dts.slice(2).sort((a, b) => a - b);
    const sum = d.reduce((a, b) => a + b, 0);
    return { fps: +(d.length / (sum / 1000)).toFixed(1), p50: +d[Math.floor(d.length * .5)].toFixed(1), p95: +d[Math.floor(d.length * .95)].toFixed(1), max: +d[d.length - 1].toFixed(1), longtasks: lt.length, longtaskMs: +lt.reduce((a, b) => a + b, 0).toFixed(0), frames: d.length };
  };
  const restartIfModal = async () => {
    const btn = page.locator('.modal-bd button', { hasText: /JUGAR DE NUEVO/i });
    if (await btn.count()) { await btn.first().click({ timeout: 2000 }).catch(() => {}); return true; }
    return false;
  };
  let restarts = 0;
  const run = async (label, throttle, size, aMs, bMs) => {
    await page.setViewportSize(size);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
    await page.goto(`__BASE_URL__/juegos/${GAME}/jugar`, { waitUntil: 'load' });
    await page.waitForSelector('canvas');
    await page.waitForTimeout(2500);
    const keys = ['ArrowUp','ArrowLeft','ArrowUp','ArrowRight','ArrowUp','ArrowDown',' '];
    let stop = false; restarts = 0;
    const inputs = (async () => { let i = 0; while (!stop) { if (await restartIfModal()) restarts++; await page.keyboard.press(keys[i++ % keys.length]); await page.waitForTimeout(150); } })();
    const m0 = await metrics();
    const A = await page.evaluate(`(${sampler.toString()})(${aMs})`);
    stop = true; await inputs;
    const m1 = await metrics();
    const dm = (k) => +((m1[k] - m0[k]) * 1000 / (aMs / 1000)).toFixed(0);
    const breakdownA = { taskMsPerS: dm('TaskDuration'), scriptMsPerS: dm('ScriptDuration'), layoutMsPerS: dm('LayoutDuration'), styleMsPerS: dm('RecalcStyleDuration') };
    const rA = restarts;
    for (let k = 0; k < 6; k++) { await page.waitForTimeout(2200); if (!(await restartIfModal())) break; }
    await page.getByRole('button', { name: 'PAUSA' }).click({ timeout: 5000 });
    await page.waitForTimeout(500);
    const b0 = await metrics();
    const B = await page.evaluate(`(${sampler.toString()})(${bMs})`);
    const b1 = await metrics();
    const db = (k) => +((b1[k] - b0[k]) * 1000 / (bMs / 1000)).toFixed(0);
    const breakdownB = { taskMsPerS: db('TaskDuration'), scriptMsPerS: db('ScriptDuration'), layoutMsPerS: db('LayoutDuration'), styleMsPerS: db('RecalcStyleDuration') };
    return { label, restartsInA: rA, A: stats(A), breakdownA, B: stats(B), breakdownB };
  };
  const out = [];
  out.push(await run('mobile 412x915 CPU4x', 4, { width: 412, height: 915 }, 30000, 10000));
  out.push(await run('desktop 1280x800 CPU1x', 1, { width: 1280, height: 800 }, 10000, 5000));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  return { GAME, out };
}
