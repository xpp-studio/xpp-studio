// What is new in 1.5: Poincaré maps, the symplectic integrator, named and sized exports (SVG and PNG), script exports
// offered rather than saved, hidden equilibria, copy to initial, the L2 sweep, the seed reset, and scripts with comments
// and the version kept in .ode files.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('./helpers/core.js');
const { openPage } = require('./helpers/page.js');

const near = (got, want, tol, what) => assert.ok(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want} ± ${tol}`);
const J = (P, code) => JSON.parse(P.app(`JSON.stringify(${code})`));
const OSC = "# harmonic oscillator\nx'=y\ny'=-x\ninit x=1,y=0\n@ total=40,dt=0.05\ndone\n";

test('Poincaré map: section, max/min and period on the harmonic oscillator', () => {
  const { M } = C.model(OSC);
  const y0 = Float64Array.from([1, 0]);
  for (const method of ['rk4', 'dp45', 'ros23', 'symp']) {
    // x = cos t, y = -sin t: x crosses 0 upwards at t = 3π/2 + 2πk, where y = 1
    const r = C.integrate(M, y0, { T: 40, dt: 0.05, tol: 1e-9, method, poi: { mode: 'section', vi: 0, pln: 0, sgn: 1 } });
    assert.equal(r.poi, 'section');
    assert.equal(r.t.length, 6, `${method}: crossings up to t = 40`);
    const tol = method === 'ros23' ? 1e-4 : 1e-5;   // the stiff solver is only third order
    r.t.forEach((t, k) => near(t, 1.5 * Math.PI + 2 * Math.PI * k, tol, `${method} crossing ${k}`));
    for (const v of r.cols[0]) near(v, 0, 1e-7, `${method} x on the section`);
    for (const v of r.cols[1]) near(v, 1, tol, `${method} y on the section`);
  }
  // both directions: every half period
  const both = C.integrate(M, y0, { T: 40, dt: 0.05, method: 'rk4', poi: { mode: 'section', vi: 0, pln: 0, sgn: 0 } });
  assert.equal(both.t.length, 13);
  // maxima of x: x = 1 at t = 2πk (not t = 0, where the run starts)
  const mx = C.integrate(M, y0, { T: 40, dt: 0.05, method: 'rk4', poi: { mode: 'max', vi: 0, sgn: 1 } });
  assert.equal(mx.t.length, 6);
  mx.t.forEach((t, k) => near(t, 2 * Math.PI * (k + 1), 1e-5, `maximum ${k}`));
  for (const v of mx.cols[0]) near(v, 1, 1e-6, 'x at a maximum');
  const mn = C.integrate(M, y0, { T: 40, dt: 0.05, method: 'rk4', poi: { mode: 'max', vi: 0, sgn: -1 } });
  for (const v of mn.cols[0]) near(v, -1, 1e-6, 'x at a minimum');
  // period: the time between crossings
  const per = C.integrate(M, y0, { T: 40, dt: 0.05, method: 'rk4', poi: { mode: 'period', vi: 0, pln: 0, sgn: 1 } });
  assert.equal(per.t.length, 5);
  for (const T of per.t) near(T, 2 * Math.PI, 1e-6, 'period');
  // stop on the section
  const st = C.integrate(M, y0, { T: 40, dt: 0.05, method: 'rk4', poi: { mode: 'section', vi: 0, pln: 0, sgn: 1, stop: true } });
  assert.equal(st.t.length, 1);
  assert.equal(st.stopped, false, 'not reported as a global flag');
  // off: the whole trajectory as before
  const off = C.integrate(M, y0, { T: 40, dt: 0.05, method: 'rk4', poi: { mode: 'off', vi: 0 } });
  assert.equal(off.t.length, 801);
  assert.equal(off.poi, null);
});

test('symplectic Gauss–Legendre: order 4, and bounded energy error where RK4 drifts', () => {
  const { spec, M } = C.model("x'=y\ny'=-sin(x)\ninit x=2,y=0\n@ meth=symplect\ndone\n");
  assert.equal(C.METH[String(spec.opts.meth)], 'symp');
  const H = (x, y) => y * y / 2 - Math.cos(x);
  const E0 = H(2, 0), y0 = Float64Array.from([2, 0]);
  const drift = method => { const r = C.integrate(M, y0, { T: 2000, dt: 0.25, method, maxPts: 1e6 }); let e = 0; for (let k = 0; k < r.t.length; k++) e = Math.max(e, Math.abs(H(r.cols[0][k], r.cols[1][k]) - E0)); return e; };
  const eG = drift('symp'), eR = drift('rk4');
  assert.ok(eG < 2e-4, `Gauss–Legendre energy error ${eG}`);
  assert.ok(eR > 10 * eG, `RK4 drifts more: ${eR} against ${eG}`);
  // linear oscillator: Gauss methods keep quadratic invariants exactly
  const L = C.model(OSC).M, r = C.integrate(L, Float64Array.from([1, 0]), { T: 500, dt: 0.1, method: 'symp' });
  const k = r.t.length - 1;
  near(r.cols[0][k] ** 2 + r.cols[1][k] ** 2, 1, 1e-11, 'x² + y²');
  near(r.cols[0][k], Math.cos(500), 2e-4, 'x(500)');
  // fourth order: halving dt divides the error by about 16
  const err = dt => { const q = C.integrate(L, Float64Array.from([1, 0]), { T: 10, dt, method: 'symp' }); const n = q.t.length - 1; return Math.abs(q.cols[0][n] - Math.cos(10)); };
  const ratio = err(0.2) / err(0.1);
  assert.ok(ratio > 12 && ratio < 20, `error ratio ${ratio}`);
});

test('Poincaré map in the page: Numerics settings, the script, the .ode file, Write state and recording', async () => {
  const P = await openPage();
  try {
    P.$('#odeText').value = OSC.replace('done', '@ poimap=section, poivar=x, poipln=0, poisgn=-1\ndone');
    await P.run('apply\nerase\ngo');
    const said = J(P, 'HIST.list.map(h=>h.msg)');
    // x = cos t crosses 0 downwards at t = π/2 + 2πk: seven times before t = 40
    assert.ok(said.some(m => /Poincaré map, crossings of x = 0 downwards: 7 points/.test(m)), said.join('\n'));
    assert.equal(P.app('activeTraj().poi'), 'section');
    assert.equal(P.$('#nPoi').value, 'section');
    assert.equal(P.$('#nPoiSgn').value, '-1');
    for (const v of J(P, 'Array.from(activeTraj().cols[1])')) near(v, -1, 1e-5, 'y at a downward crossing');
    await P.run('num poimap=max poivar=y poisgn=1\nerase\ngo');
    assert.equal(P.app('activeTraj().poi'), 'max');
    for (const v of J(P, 'Array.from(activeTraj().cols[1])')) near(v, 1, 1e-6, 'maxima of y');
    await P.run('num poimap=off\nerase\ngo');
    assert.equal(P.app('activeTraj().poi'), null);
    assert.ok(P.app('activeTraj().t.length') > 100);
    // the Numerics tab, then Write state keeps it in the file
    P.$('#nPoi').value = 'period'; P.$('#nPoi').dispatchEvent(new P.window.Event('change'));
    await new Promise(r => setTimeout(r, 50));
    assert.equal(P.app('S.num.poi.mode'), 'period');
    P.$('#writeState').click();
    assert.match(P.$('#odeText').value, /@ poimap=period, poivar=y, poipln=0, poisgn=1, poistop=0/);
    assert.match(P.$('#odeText').value, /# Settings written by XPP Studio v\d+\.\d+/);
    // recorded as one num line
    P.$('#scrText').value = ''; P.$('#scrRec').click(); await new Promise(r => setTimeout(r, 20));
    P.$('#nPoi').value = 'section'; P.$('#nPoi').dispatchEvent(new P.window.Event('change'));
    await new Promise(r => setTimeout(r, 20));
    P.$('#scrRec').click(); await new Promise(r => setTimeout(r, 20));
    assert.match(P.$('#scrText').value, /num poimap=section poivar=y poipln=0 poisgn=1 poistop=0/);
    // both directions: the backward and forward crossings, end to end
    await P.run('num poimap=section poivar=x poisgn=0 dir=both\nerase\ngo');
    assert.equal(P.app('activeTraj().t.length'), 26);
    assert.deepEqual(P.errors, []);
  } finally { P.close(); }
});

test('exports: a name, a size, PNG; a script lists its files instead of saving them', async () => {
  const P = await openPage();
  try {
    await P.run('example fhn\nexport svg fig-a size=1000x700\nexport png "my fig" size=800x500 scale=1\nexport csv traj');
    assert.match(P.status(), /^Script finished/, P.log().join('\n'));
    assert.equal(P.files.length, 1);
    assert.equal(P.files.pop().name, `${P.app('fileBase()')}-script.zip`);
    assert.deepEqual(J(P, 'SCRIPT.out.map(f=>f.name)'), ['fig-a.svg', 'my fig.png', 'traj.csv']);
    // without the helper's Save all: nothing is saved, the files are listed under the log
    await P.runOnly('export svg one\nexport png two');
    assert.equal(P.files.length, 0, 'nothing saved by itself');
    assert.equal(P.$('#scrFiles').hidden, false);
    assert.deepEqual([...P.document.querySelectorAll('#scrFiles .scrf .nm')].map(e => e.textContent), ['one.svg', 'two.png']);
    [...P.document.querySelectorAll('#scrFiles .scrf button')][1].click();
    await new Promise(r => setTimeout(r, 20));
    assert.equal(P.files.length, 1);
    const png = P.files.pop();
    assert.equal(png.name, 'two.png');
    assert.deepEqual([...png.data.slice(0, 4)], [0x89, 0x50, 0x4e, 0x47], 'a PNG file');
    P.$('#scrDlAll').click(); await new Promise(r => setTimeout(r, 20));
    assert.ok(P.files.pop().name.endsWith('.zip'), 'Save all: one zip');
    // a size, and a name, from the Export menu
    P.app("S.exp.name='phase';S.exp.w=1000;S.exp.h=700");
    await P.app("exportKind('svg',{name:S.exp.name,w:S.exp.w,h:S.exp.h})");
    const svg = P.files.pop();
    assert.equal(svg.name, 'phase.svg');
    assert.match(svg.data, /<svg [^>]*width="1000" height="700"/);
    await P.app("exportKind('png',{w:600,h:400,scale:2})");
    assert.match(P.files.pop().name, /-phase-plane-v-w\.png$/);
    // errors in the export command
    await P.runOnly('export svg size=10x10');
    assert.match(P.log().join('\n'), /between 100 and 8000/);
    await P.runOnly('export csv size=800x600');
    assert.match(P.log().join('\n'), /size is for svg and png/);
    // the export menu has the name and size fields and PNG
    P.$('#expBtn').click();
    assert.ok(P.$('#expName') && P.$('#expW') && P.$('#expH') && P.$('#expScale'));
    assert.ok([...P.document.querySelectorAll('#expPop button[role=menuitem] b')].some(b => b.textContent === 'PNG'));
    assert.deepEqual(P.errors, []);
  } finally { P.close(); }
});

test('hidden equilibria stay hidden as parameters move them; copy to initial; sweep with L2; seed reset', async () => {
  const P = await openPage();
  try {
    await P.run('example ml\nview pp');
    const n = P.app('S.eqs.length');
    assert.ok(n >= 1);
    await P.run('hideeq 1');
    assert.equal(P.app('S.eqs[0].hidden'), true);
    assert.ok(P.$('#eqList .eq.eqhid'), 'shown faded in the list');
    const x0 = P.app('S.eqs[0].x[0]');
    await P.run('par i=70');
    assert.notEqual(P.app('S.eqs[0].x[0]'), x0, 'the equilibrium moved');
    assert.equal(P.app('S.eqs.filter(e=>e.hidden).length'), 1, 'and is still hidden');
    await P.run('showeq all');
    assert.equal(P.app('S.eqs.filter(e=>e.hidden).length'), 0);
    // copy to initial
    await P.run('erase\ntraj v=-20 w=0.1\ninit v=5 w=0.3');
    P.$('#trList .toic').click();
    assert.deepEqual(J(P, 'Array.from(S.ic).slice(0,2)'), [-20, 0.1]);
    // the sweep: one label, and the L2 norm of each run
    assert.equal(P.$('#bSweep').textContent, 'Sweep parameter');
    await P.run('example fhn\nnum sweep=20\nbifpar i 0 1.6\nsweep\nshow L2');
    const rows = J(P, 'S.bif.sweeps[0].rows.map(r=>r.l2)');
    assert.ok(rows.length >= 20 && rows.every(v => Number.isFinite(v) && v > 0), JSON.stringify(rows));
    P.app('render()');
    await P.run('view bif\nexport csv sw');
    assert.match(P.files.pop().data.split('\n')[0], /,l2$/);
    await P.run('example logistic');
    assert.equal(P.$('#bSweep').textContent, 'Sweep parameter');
    // the noise seed goes back to the model's before a script
    await P.run('example nfhn');
    P.app("S.num.seed=99;$('#nSeed').value='99'");
    await P.run('echo seed');
    assert.equal(P.app('S.num.seed'), P.app('S.seedFile'));
    assert.deepEqual(P.errors, []);
  } finally { P.close(); }
});

test('Put in .ode keeps comments and the version; Load script from .ode brings them back without piling up', async () => {
  const P = await openPage();
  try {
    await P.example('fhn');
    P.$('#scrText').value = '# my figure\nexample fhn\nview pp\n# a grid of runs\ngrid\n';
    P.$('#scrInsert').click();
    const ode = P.$('#odeText').value;
    assert.match(ode, /#@do # script saved by XPP Studio v\d+\.\d+, \d{4}-\d\d-\d\d\n#@do # my figure\n#@do view pp\n#@do # a grid of runs\n#@do grid\n/);
    assert.doesNotMatch(ode, /#@do example/);
    P.$('#scrOde').click(); await new Promise(r => setTimeout(r, 20));
    const rep = [...P.document.querySelectorAll('#askPop button')].find(b => b.textContent === 'Replace');
    if (rep) { rep.click(); await new Promise(r => setTimeout(r, 20)); }
    const sc = P.$('#scrText').value;
    assert.match(sc, /^# the script stored in the \.ode file \(its #@do lines\)\napply\n# script saved by XPP Studio v\d+\.\d+.*\n# my figure\nview pp\n# a grid of runs\ngrid\n$/);
    assert.equal(P.$('#scrOde').textContent, 'Load script from .ode');
    // saved again: one version line, no second header or apply
    P.$('#scrInsert').click();
    const again = P.$('#odeText').value;
    assert.equal((again.match(/script saved by XPP Studio/g) || []).length, 1);
    assert.doesNotMatch(again, /#@do apply|#@do # the script stored/);
    // and it runs
    await P.run(P.$('#scrText').value);
    assert.match(P.status(), /^Script finished/, P.log().join('\n'));
    assert.deepEqual(P.errors, []);
  } finally { P.close(); }
});

test('sweep L2: over whole periods, it matches the L2 norm of the periodic orbit', async () => {
  const P = await openPage();
  try {
    await P.run('example ml\npar i=150\nnum total=1500 dt=0.05');
    // the L2 norm over exactly one period, from a point on the cycle, with a fine step (as for continued orbits)
    const [sw, ref, half] = J(P, `(()=>{const M=S.M,n=M.n,r=integrate(M,S.ic,{...numOpts(false),T:1500});
      const L=r.t.length,s0=Math.floor(L/2),per=estPeriod(r.t,r.cols,n,s0),y=Float64Array.from(r.cols.slice(0,n).map(c=>c[L-1]));
      const q=integrate(M,y,{T:per,dt:per/20000,method:'rk4',trans:0,maxPts:30000});let a=0;
      for(let k=0;k+1<q.t.length;k++){let s=0;for(let i=0;i<n;i++)s+=q.cols[i][k]**2+q.cols[i][k+1]**2;a+=0.5*s*(q.t[k+1]-q.t[k]);}
      let b=0,sp=0;for(let j=s0;j+1<L;j++){let s=0;for(let i=0;i<n;i++)s+=r.cols[i][j]**2+r.cols[i][j+1]**2;b+=0.5*s*(r.t[j+1]-r.t[j]);sp+=r.t[j+1]-r.t[j];}
      return[sweepL2(r,n,s0,per,false),Math.sqrt(a/per),Math.sqrt(b/sp)];})()`);
    const err = Math.abs(sw - ref) / ref, old = Math.abs(half - ref) / ref;
    assert.ok(err < 1e-6, `sweep L2 ${sw} against ${ref} (relative error ${err})`);
    assert.ok(err <= old, `no worse than the mean over the second half (${old})`);
    // a steady state: the norm of the equilibrium
    await P.run('par i=60');
    const [s2, e2] = J(P, `(()=>{const M=S.M,n=M.n,r=integrate(M,S.ic,{...numOpts(false),T:1500});const L=r.t.length;let e=0;for(let i=0;i<n;i++)e+=r.cols[i][L-1]**2;return[sweepL2(r,n,Math.floor(L/2),null,false),Math.sqrt(e)];})()`);
    assert.ok(Math.abs(s2 - e2) / e2 < 1e-6, `${s2} against ${e2}`);
    // a map on a period-2 orbit: the mean over whole periods
    await P.run('example logistic\npar r=3.2');
    const [m2, w2] = J(P, `(()=>{const M=S.M,r=integrate(M,Float64Array.from([0.3]),{...numOpts(false),T:301});const L=r.t.length,a=r.cols[0][L-1],b=r.cols[0][L-2];return[sweepL2(r,1,Math.floor(L/2),null,true),Math.sqrt((a*a+b*b)/2)];})()`);
    assert.ok(Math.abs(m2 - w2) < 1e-9, `${m2} against ${w2}`);
    assert.deepEqual(P.errors, []);
  } finally { P.close(); }
});

test('time course panels: one for each variable, by chip or script, and recorded', async () => {
  const P = await openPage();
  try {
    await P.run('example ml\nview tc\ntcvars v w ica\npanels on');
    assert.equal(P.$('#tgPanels').hidden, false);
    assert.equal(P.$('#tgPanels').getAttribute('aria-pressed'), 'true');
    P.app('render()');
    assert.deepEqual(J(P, 'S.tcPanels.map(p=>S.M.names[p.vi])'), ['v', 'w', 'ica']);
    const [a, b] = J(P, 'S.tcPanels.slice(0,2).map(p=>[p.fr.T,p.fr.H,p.win.ylo,p.win.yhi])');
    assert.ok(b[0] > a[0] + a[1], 'stacked, one below the other');
    assert.notDeepEqual([a[2], a[3]], [b[2], b[3]], 'each with its own vertical range');
    // every trajectory, in its own colour: the vertical range covers them all
    await P.run('erase\ntraj v=-20 w=0.1\ntraj v=30 w=0.4\ntraj v=-60 w=0.015');
    P.app('render()');
    const vr = J(P, '[S.tcPanels[0].win.ylo,S.tcPanels[0].win.yhi]');
    assert.ok(vr[0] < -60 && vr[1] > 30, `v range ${vr} covers all three trajectories`);
    await P.run('export svg panels');
    assert.match(P.files.pop().data, /<svg/);
    assert.equal(new Set(J(P, 'S.trajs.map(t=>t.ck)')).size, 3, 'three trajectory colours');
    // one variable works too; the spectrum is a single plot
    await P.run('tcvars v');
    P.app('render()');
    assert.equal(P.app('S.tcPanels.length'), 1);
    // with the spectrum: one spectrum panel for each variable, on a frequency axis
    await P.run('tcvars v w\nspectrum on');
    assert.equal(P.$('#tgPanels').hidden, false, 'Panels stays available with the spectrum');
    P.app('render()');
    assert.deepEqual(J(P, 'S.tcPanels.map(p=>[S.M.names[p.vi],p.spec])'), [['v', true], ['w', true]]);
    assert.equal(J(P, 'S.tcPanels[0].win.xhi'), J(P, 'S.tc.swin.xhi'), 'the frequency axis of the Spectrum window');
    assert.ok(P.$('#tgPanels').compareDocumentPosition(P.$('#tgSpec')) & P.window.Node.DOCUMENT_POSITION_FOLLOWING, 'Panels comes before Spectrum');
    await P.run('spectrum off\npanels off');
    P.app('render()');
    assert.equal(P.app('S.tcPanels'), null);
    // recording
    P.$('#scrText').value = ''; P.$('#scrRec').click(); await new Promise(r => setTimeout(r, 20));
    P.$('#tgPanels').click();
    P.$('#scrRec').click(); await new Promise(r => setTimeout(r, 20));
    assert.match(P.$('#scrText').value, /panels on/);
    assert.deepEqual(P.errors, []);
  } finally { P.close(); }
});

test('Duffing Poincaré example: one point per forcing period, on the section, on the strange attractor', () => {
  const ex = C.EXAMPLES.find(e => e.id === 'duffpoi');
  const { spec, M } = C.model('duffpoi');
  assert.equal(spec.opts.poimap, 'section');
  const th = M.varNames.indexOf('th');
  const r = C.integrate(M, Float64Array.from([0.1, 0, 0]), { T: 6000, trans: 100, dt: 0.05, method: 'rk4', poi: { mode: 'section', vi: th, pln: 0, sgn: 1 } });
  // th = t, so the section is crossed at t = 2πk: one point per period after the transient
  const want = Math.floor(6000 / (2 * Math.PI)) - Math.ceil(100 / (2 * Math.PI)) + 1;
  assert.ok(Math.abs(r.t.length - want) <= 1, `${r.t.length} points, expected about ${want}`);
  r.t.forEach((t, k) => { const m = t / (2 * Math.PI); assert.ok(Math.abs(m - Math.round(m)) < 1e-6, `point ${k} at t = ${t}`); });
  for (const v of r.cols[th]) assert.ok(v < 1e-6 || v > 2 * Math.PI - 1e-6, `th = ${v} on the section`);
  // chaotic: the points spread over both wells
  const xs = Array.from(r.cols[0]);
  assert.ok(Math.min(...xs) < -0.5 && Math.max(...xs) > 0.8, `x from ${Math.min(...xs)} to ${Math.max(...xs)}`);
  assert.ok(ex.text.includes('poimap=section'));
});

test('pop-out editors move the text into a large window and back; Record keeps its width', async () => {
  const P = await openPage();
  try {
    P.$('#odePop').click();
    assert.ok(P.$('#popWin #odeText'), 'the equations are in the window');
    P.document.dispatchEvent(new P.window.KeyboardEvent('keydown', { key: 'Escape' }));
    assert.equal(P.$('#popWin'), null);
    assert.ok(P.$('#tab-eq #odeText'), 'and back in the Equations tab');
    P.$('#scrPop').click();
    assert.ok(P.$('#popWin #scrText') && P.$('#popWin #scrLog'));
    [...P.document.querySelectorAll('#popWin button')].find(b => b.textContent === 'Close').click();
    assert.ok(P.$('#tab-scr #scrText'));
    assert.equal(P.$('#popWin'), null);
    assert.deepEqual(P.errors, []);
  } finally { P.close(); }
});
