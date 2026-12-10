// What is new in 1.6: branch switching for periodic orbits and boundary value problems, the full CSV with eigenvalues and
// Floquet multipliers, the Kepler example for the symplectic method, Numerics sub-tabs, button colours, large systems in
// the equilibria list, and time-course panels with their own vertical ranges.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('./helpers/core.js');
const { openPage } = require('./helpers/page.js');

const near = (got, want, tol, what) => assert.ok(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want} ± ${tol}`);
const J = (P, code) => JSON.parse(P.app(`JSON.stringify(${code})`));
const ok = P => { assert.match(P.status(), /^Script finished/, P.log().join('\n')); assert.deepEqual(P.errors, []); };

// a limit cycle of radius 1 in (x, y) drives z: the cycle z = 0 has a branch point at mu = 0
const cycles = kind => `x'=x-y-x*(x^2+y^2)\ny'=x+y-y*(x^2+y^2)\nz'=(mu+a*x)*z-z^${kind === 'pitchfork' ? 3 : 2}\npar mu=-0.5,a=0.5\ndone\n`;
function cycleFamily(ode) {
  const { spec, M } = C.model(ode), pi = C.parIndex(spec, 'mu');
  M.setParam(pi, -0.5);
  const tr = C.integrate(M, Float64Array.from([1, 0, 0.1]), { T: 60, dt: 0.01, method: 'rk4' });
  const o = { m: 20, ds: 0.02, dsmax: 0.1, dt: 0.05, maxPts: 200, pmin: -0.5, pmax: 0.6, Tmax: 5000, xscale: [0, 0, 0], stiff: false };
  const sts = C.poFromOrbit(M, pi, tr, o);
  for (const st of sts) while (C.poStep(st));
  const pts = [...sts[1].pts.slice().reverse(), ...sts[0].pts.slice(1)];
  return { M, pi, o, pts, xsig: sts[0].xsig };
}

test('periodic orbits: switching at a pitchfork of cycles gives both new families', () => {
  const { M, pi, o, pts, xsig } = cycleFamily(cycles('pitchfork'));
  const bp = C.poSpecial(pts).filter(s => s.type === 'BPC');
  assert.equal(bp.length, 1, 'one branch point');
  near(bp[0].p, 0, 1e-3, 'BP at mu = 0');
  const ns = C.poSwitch(M, pi, pts, bp[0].t < 0.5 ? bp[0].k : bp[0].k + 1, xsig, o);
  for (const st of ns) while (C.poStep(st));
  const ends = ns.map(st => st.pts[st.pts.length - 1]);
  for (const e of ends) { assert.ok(e.p > 0.5, `continued to mu = ${e.p}`); assert.ok(e.stable, 'the new cycles are stable'); }
  // one family with z > 0, the other its mirror image z < 0
  const zs = ends.map(e => [e.mn[2], e.mx[2]]).sort((a, b) => a[0] - b[0]);
  assert.ok(zs[0][1] < 0 && zs[1][0] > 0, `z ranges ${JSON.stringify(zs)}`);
  near(zs[0][0], -zs[1][1], 1e-3, 'symmetric families');
});

test('periodic orbits: at a transcritical of cycles the new family exchanges stability with the old', () => {
  const { M, pi, o, pts, xsig } = cycleFamily(cycles('transcritical'));
  const bp = C.poSpecial(pts).find(s => s.type === 'BPC');
  assert.ok(bp, 'a branch point');
  near(bp.p, 0, 1e-3, 'BP at mu = 0');
  const ns = C.poSwitch(M, pi, pts, bp.t < 0.5 ? bp.k : bp.k + 1, xsig, o);
  for (const st of ns) while (C.poStep(st));
  const all = ns.flatMap(st => st.pts);
  const right = all.filter(q => q.p > 0.2), left = all.filter(q => q.p < -0.2);
  assert.ok(right.length && left.length, 'the new family runs through the branch point');
  assert.ok(right.every(q => q.stable) && left.every(q => !q.stable), 'stable for mu > 0 only');
});

test('boundary value problems: Euler buckling has branch points at (k pi)^2, and Switch follows the buckled rod', async () => {
  const P = await openPage();
  try {
    await P.example('buckle');
    await P.run('view bif\nbifpar lam 5 45\ncontinuebvp');
    ok(P);
    const bps = J(P, "allSpecial().filter(s=>s.type==='BP').map(s=>s.p)");
    assert.equal(bps.length, 2);
    near(bps[0], Math.PI ** 2, 1e-3, 'BP1');
    near(bps[1], 4 * Math.PI ** 2, 1e-2, 'BP2');
    assert.ok([...P.document.querySelectorAll('#spList button')].some(b => b.textContent === 'Switch'), 'a Switch button');
    await P.run('switch BP1');
    ok(P);
    const nb = J(P, "S.bif.bvps.slice(-1).map(b=>({from:b.from,pmin:Math.min(...b.pts.map(q=>q.p)),v:b.pts.map(q=>q.x[1])}))[0]");
    assert.equal(nb.from, 'from BP1');
    assert.ok(nb.pmin > Math.PI ** 2 - 1e-3, 'the buckled branch lies beyond the first branch point');
    assert.ok(Math.min(...nb.v) < -5 && Math.max(...nb.v) > 5, 'both ways round');
  } finally { P.close(); }
});

test('periodic orbits in the page: Switch on a cycle BP by script', async () => {
  const P = await openPage();
  try {
    await P.example('cycpf');
    await P.run('view bif\nbifpar mu -0.5 0.6\nlimitcycle');
    ok(P);
    const bp = J(P, "allSpecial().filter(s=>s.cyc&&s.type==='BPC').map(s=>[s.label,s.p])");
    assert.equal(bp.length, 1);
    assert.equal(bp[0][0], 'BPC1');
    assert.equal(J(P, "allSpecial().filter(s=>s.cyc&&s.type==='BP').length"), 0, 'no BP label on cycles');
    near(bp[0][1], 0, 2e-3, 'BP of cycles at mu = 0');
    await P.run(`switch ${bp[0][0]}`);
    ok(P);
    assert.ok(J(P, "S.bif.cycles.some(c=>c.from==='" + bp[0][0] + "'&&c.pts.some(q=>q.mx[2]>0.3))"), 'new cycles with z > 0');
  } finally { P.close(); }
});

test('full CSV: eigenvalues of equilibria, Floquet multipliers and exponents of orbits', async () => {
  const P = await openPage();
  try {
    await P.run('example ml\nview bif\nbifpar i 0 300 ds=2\ncontinue\ncycles HB1\nexport fullcsv');
    ok(P);
    const f = P.files.pop();
    assert.match(f.name, /-bifurcation-full\.csv$/);
    const rows = f.data.trim().split('\n').map(r => r.split(','));
    const h = rows[0], col = k => h.indexOf(k);
    for (const k of ['eig1_re', 'eig1_im', 'eig2_re', 'mult1_re', 'mult1_im', 'mult2_re']) assert.ok(col(k) > 0, `column ${k}`);
    assert.ok(col('fexp1_re') < 0, 'no separate exponent columns');
    // an equilibrium: the eigenvalues are those of the Jacobian, the largest real part first
    const eq = rows.find(r => r[1] === 'equilibrium');
    assert.ok(+eq[col('eig1_re')] >= +eq[col('eig2_re')]);
    // a Hopf point: a pair with zero real part
    const hb = rows.find(r => r[2] === 'HB1');
    assert.ok(Math.abs(+hb[col('eig1_re')]) < 1e-3 && Math.abs(+hb[col('eig1_im')]) > 1e-3, `HB1 eigenvalues ${hb.slice(col('eig1_re'), col('eig1_re') + 4)}`);
    // an orbit (planar: multipliers 1 and mu): the eigenvalue columns hold the Floquet exponents (ln|mu| + i arg mu)/T,
    // the trivial exponent 0 included, and the mult columns the multipliers in the same order
    const po = rows.filter(r => r[1] === 'periodic orbit'), T = r => +r[col('period')];
    for (const r of po.slice(0, 5)) for (const i of [1, 2]) {
      const mu = Math.hypot(+r[col(`mult${i}_re`)], +r[col(`mult${i}_im`)]);
      near(+r[col(`eig${i}_re`)], Math.log(mu) / T(r), 1e-9 * (1 + Math.abs(Math.log(mu))), 'Floquet exponent');
    }
    const st = po.find(r => r[col('stability')] === 'stable');
    assert.ok(st, 'a stable orbit');
    near(+st[col('mult1_re')], 1, 1e-12, 'trivial multiplier first on a stable orbit');
    near(+st[col('eig1_re')], 0, 1e-12, 'trivial exponent');
    assert.ok(+st[col('eig2_re')] < 0, 'a stable orbit has a negative nontrivial exponent');
    assert.equal(st[col('eig3_re')] ?? '', '', 'no third exponent in the plane');
    // the ordinary CSV is unchanged
    await P.run('export csv');
    assert.doesNotMatch(P.files.pop().data.split('\n')[0], /eig1_re/);
    // the Export menu offers it in this view
    P.$('#expBtn').click();
    assert.ok([...P.document.querySelectorAll('#expPop button[role=menuitem] b')].some(b => b.textContent === 'CSV+'));
  } finally { P.close(); }
});

test('Kepler example: the symplectic method keeps the energy, RK4 with the same step does not', () => {
  const { spec, M } = C.model('kepler');
  assert.equal(C.METH[String(spec.opts.meth)], 'symp');
  const iH = M.names.indexOf('h'), iL = M.names.indexOf('l');
  const drift = method => { const r = C.integrate(M, Float64Array.from([0.4, 0, 0, 2]), { T: 1000, dt: 0.1, method, maxPts: 1e6 }); let dH = 0, dL = 0; for (let k = 0; k < r.t.length; k++) { dH = Math.max(dH, Math.abs(r.cols[iH][k] + 0.5)); dL = Math.max(dL, Math.abs(r.cols[iL][k] - 0.8)); } return [dH, dL]; };
  const [hS, lS] = drift('symp'), [hR] = drift('rk4');
  assert.ok(hS < 1e-4, `symplectic energy error ${hS}`);
  assert.ok(lS < 1e-12, `angular momentum kept exactly: ${lS}`);
  assert.ok(hR > 0.1, `RK4 loses energy: ${hR}`);
});

test('interface: Numerics sub-tabs, button colours, large equilibria shown in full on a click', async () => {
  const P = await openPage();
  try {
    // sub-tabs
    assert.equal(P.$('#numCont').hidden, true);
    P.$('.subtabs button[data-ntab=cont]').click();
    assert.equal(P.$('#numInt').hidden, true);
    assert.equal(P.$('#numCont').hidden, false);
    assert.ok(P.$('#numCont #cDs') && P.$('#numInt #nMeth') && P.$('#numInt #nPoi'));
    // blue buttons
    const blue = id => P.$(id).classList.contains('primary');
    assert.equal(blue('#applyBtn'), false);
    assert.equal(blue('#bRun'), false);
    assert.equal(blue('#scrStep1'), true);
    assert.equal(blue('#scrRec'), false);
    assert.equal(P.$('#scrEx'), null, 'no Example button in the Script tab');
    // a chain of 20 cells: the first 10 variables in the list, all of them in a window on a click
    await P.run('example chain\nfindeq');
    const card = P.$('#eqList .eq .eqx');
    assert.match(card.textContent, /… \(\d+ more\)$/);
    assert.equal(card.textContent.split(' · ').length, 11);
    card.click();
    const rows = P.document.querySelectorAll('#eqAllPop table')[0].querySelectorAll('tr');
    assert.equal(rows.length, P.app('S.M.n') + 1, 'every variable in the window');
    P.document.dispatchEvent(new P.window.KeyboardEvent('keydown', { key: 'Escape' }));
    assert.equal(P.$('#eqAllPop'), null);
    ok(P);
  } finally { P.close(); }
});

test('time-course panels: own vertical ranges, set in the Window dialog, kept, and Fit releases them; plain chips; too many panels', async () => {
  const P = await openPage();
  try {
    await P.run('example ml\nview tc\nerase\ngo\ntcvars v w\npanels on');
    P.app('render()');
    // the chips under the plot have no variable colours in panel view
    assert.equal(P.document.querySelectorAll('#varChips .chip i').length, 0);
    // the Window dialog has a row for each panel
    P.$('#winBtn').click();
    assert.equal(P.$('#wPanels').hidden, false);
    assert.equal(P.$('#wYlo').hidden, true);
    const ins = [...P.document.querySelectorAll('#wPanels input')];
    assert.equal(ins.length, 4);
    ins[0].value = '-80'; ins[1].value = '40';
    P.$('#winPop').dispatchEvent(new P.window.Event('submit', { cancelable: true }));
    P.app('render()');
    assert.deepEqual(J(P, 'S.tcPanels.map(p=>[p.win.ylo,p.win.yhi,p.own])'), [[-80, 40, true], [J(P, 'S.tcPanels[1].win.ylo'), J(P, 'S.tcPanels[1].win.yhi'), false]]);
    // a new run keeps the range set by hand
    await P.run('par i=100');
    P.app('render()');
    assert.deepEqual(J(P, '[S.tcPanels[0].win.ylo,S.tcPanels[0].win.yhi]'), [-80, 40]);
    // Fit makes it automatic again
    P.$('#fitBtn').click();P.app('render()');
    assert.equal(J(P, 'S.tcPanels[0].own'), false);
    // too many panels: a warning
    await P.run('example chain\nview tc\ntcvars ' + Array.from({ length: 12 }, (_, i) => `v${i + 1}`).join(' ') + '\npanels on');
    P.app('render()');
    assert.ok(P.app('S.tcPanels.length') === 12);
    P.$('#tgPanels').click(); P.$('#tgPanels').click();
    assert.match(P.status(), /too small to read/);
    // the chips get their colours back without panels
    P.$('#tgPanels').click();
    assert.ok(P.document.querySelectorAll('#varChips .chip i').length > 0);
    assert.deepEqual(P.errors, []);
  } finally { P.close(); }
});

test('an .ode file carrying a script: loading it offers the script, Load script being the default', async () => {
  const P = await openPage();
  const wait = () => new Promise(r => setTimeout(r, 30));
  try {
    const ode = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'examples', 'morris-lecar-figures.ode'), 'utf8');
    P.$('#scrText').value = '';
    P.$('#odeText').value = ode; P.$('#applyBtn').click(); await wait(); await wait();
    const pop = P.$('#askPop');
    assert.ok(pop, 'the question appears');
    assert.equal(P.document.activeElement.textContent, 'Load script', 'Load script is the default');
    P.document.activeElement.click(); await wait();
    assert.match(P.$('#scrText').value, /^# the script stored in the \.ode file[^\n]*\napply\npar i=60/);
    // applying the same equations again does not ask again
    P.$('#applyBtn').click(); await wait(); await wait();
    assert.equal(P.$('#askPop'), null, 'no second question');
    // Not now leaves the script box alone
    P.$('#scrText').value = '';
    P.$('#odeText').value = ode.replace('par i=60', 'par i=70'); P.$('#applyBtn').click(); await wait(); await wait();
    assert.ok(P.$('#askPop'), 'a changed script is offered');
    [...P.$('#askPop').querySelectorAll('button')].find(b => b.textContent === 'Not now').click(); await wait();
    assert.equal(P.$('#scrText').value, '');
    // a different model while a script is in the box: the keep question has Load script from .ode as its default
    P.$('#scrText').value = 'view pp\n';
    P.app("loadModel(EXAMPLES.find(e=>e.id==='fhn').text)"); await wait();
    P.$('#odeText').value = ode; P.$('#applyBtn').click(); await wait(); await wait();
    assert.equal(P.document.activeElement.textContent, 'Load script from .ode');
    assert.deepEqual(P.errors, []);
  } finally { P.close(); }
});
