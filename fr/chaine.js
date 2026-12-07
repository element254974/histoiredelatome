(() => { 'use strict';   // fonctions locales : ne pas écraser window.fission (emblème, emblem.js)
/* Animation « réaction en chaîne » (Des brevets visionnaires, à la place de la vue d'artiste ; Bap, 7/12).
   Génération 1 : un neutron entre dans un noyau, qui vibre, se scinde en deux et libère 3 neutrons.
   Génération 2 : l'un s'échappe, les deux autres font fissionner deux noyaux (6 neutrons).
   Génération 3 : trois de ces neutrons font fissionner trois noyaux, les trois autres s'échappent.
   Tous les neutrons vont à la même vitesse. Chaque fission dégage de l'énergie : halo doré et onde.
   Un clic met en pause. Fichier généré par outils/chaine_depuis_maquette.py depuis apercus/fission/index.html. */
const NS = 'http://www.w3.org/2000/svg';
const mk = (tag, at, parent) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (parent) parent.append(e); return e; };
const clamp = x => Math.max(0, Math.min(1, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const ease = x => 1 - (1 - x) ** 3;
const lerp = (a, b, k) => a + (b - a) * k;

// motifs de remplissage : relief (dégradés), plat (aplats cernés), trait (contours)
function defs(svg) {
  const d = mk('defs', {}, svg);
  for (const [id, c] of [['p', '--sceau-rouge'], ['n', '--sarcelle']]) {
    const g = mk('radialGradient', { id: svg.id + id, cx: '35%', cy: '30%', r: '75%' }, d);
    mk('stop', { offset: '0', style: 'stop-color:#fff;stop-opacity:.85' }, g);
    mk('stop', { offset: '.35', style: `stop-color:var(${c})` }, g);
    mk('stop', { offset: '1', style: `stop-color:color-mix(in srgb,var(${c}) 70%,#000)` }, g);
  }
  const f = mk('radialGradient', { id: svg.id + 'f' }, d);
  mk('stop', { offset: '0', style: 'stop-color:#fff' }, f);
  mk('stop', { offset: '.4', style: 'stop-color:var(--moutarde)' }, f);
  mk('stop', { offset: '1', style: 'stop-color:var(--moutarde);stop-opacity:0' }, f);
}
const fill = (svg, style, kind) => style === 'relief' ? `url(#${svg.id}${kind})` : style === 'plat' ? `var(${kind === 'p' ? '--sceau-rouge' : '--sarcelle'})` : 'var(--papier-article, var(--papier))';
const strokeOf = (style, kind) => style === 'trait' ? `var(${kind === 'p' ? '--sceau-rouge' : '--sarcelle'})` : style === 'plat' ? 'var(--papier-article, var(--papier))' : 'none';

// noyau : nucléons en spirale (phyllotaxie), protons et neutrons mêlés
function noyau(svg, parent, R, n, style, seed) {
  const g = mk('g', {}, parent); let s = seed;
  const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  const rb = R * 1.05 / Math.sqrt(n);
  const pts = [];
  for (let i = n - 1; i >= 0; i--) { const r = R * Math.sqrt((i + .5) / n) * .92, a = i * 2.39996; pts.push([r * Math.cos(a), r * Math.sin(a), rnd() < .44 ? 'p' : 'n']); }
  for (const [x, y, k] of pts) mk('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: rb.toFixed(1), fill: fill(svg, style, k), stroke: strokeOf(style, k), 'stroke-width': style === 'trait' ? 1.6 : 1 }, g);
  return g;
}
function neutron(svg, parent, r, style) {
  const g = mk('g', {}, parent);
  const tr = mk('line', { x1: 0, y1: 0, x2: 0, y2: 0, stroke: 'var(--sarcelle)', 'stroke-width': r * 1.2, 'stroke-linecap': 'round', opacity: .22, 'stroke-dasharray': style === 'plat' ? '2 7' : 'none' }, g);
  mk('circle', { r, fill: fill(svg, style, 'n'), stroke: style === 'trait' ? 'var(--sarcelle)' : 'none', 'stroke-width': 2 }, g);
  return { g, tr };
}
function vague(parent, len, amp, ang, x, y) {
  let d = 'M0 0'; for (let i = 1; i <= 60; i++) { const u = i / 60; d += ` L${(u * len).toFixed(1)} ${(Math.sin(u * 14 * Math.PI) * amp * (1 - u * .7)).toFixed(1)}`; }
  const p = mk('path', { d, fill: 'none', stroke: 'var(--moutarde)', 'stroke-width': 3.5, 'stroke-linecap': 'round', transform: `translate(${x} ${y}) rotate(${ang})` }, parent);
  const L = p.getTotalLength(); p.setAttribute('stroke-dasharray', L); p.setAttribute('stroke-dashoffset', L); p.L = L; return p;
}
const place = (el, x, y, sc = 1, op = 1) => { el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${sc.toFixed(3)})`); el.setAttribute('opacity', op.toFixed(2)); };

// une fission complète, jouée sur t ∈ [0,1]
function fission(svg, o) {
  const L = mk('g', {}, svg);
  // éclat d'énergie (halo + onde), dessiné sous les noyaux
  const halo = o.eclat ? mk('circle', { r: o.R * 1.5, fill: `url(#${svg.id}f)`, opacity: 0 }, L) : null;
  const onde = o.eclat ? mk('circle', { r: o.R, fill: 'none', stroke: 'var(--moutarde)', 'stroke-width': 3, opacity: 0 }, L) : null;
  const nin0 = o.entre ? neutron(svg, L, o.rn, o.style) : null;   // dessiné sous le noyau : il y entre
  const big = noyau(svg, L, o.R, o.n, o.style, o.seed);
  const fa = noyau(svg, L, o.R * .74, Math.round(o.n * .52), o.style, o.seed + 7);
  const fb = noyau(svg, L, o.R * .66, Math.round(o.n * .42), o.style, o.seed + 13);
  const star = mk('g', {}, L);
  if (o.style === 'relief') mk('circle', { r: o.R * 1.3, fill: `url(#${svg.id}f)` }, star);
  let pts = ''; for (let i = 0; i < 20; i++) { const r = i % 2 ? o.R * .45 : o.R * (i % 4 ? 1.05 : 1.35), a = i * Math.PI / 10; pts += `${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)} `; }
  mk('polygon', { points: pts, fill: o.style === 'trait' ? 'none' : 'var(--moutarde)', stroke: 'var(--sceau-rouge)', 'stroke-width': 2, 'stroke-linejoin': 'round' }, star);
  const gam = o.gamma ? [vague(L, o.R * 3.4, 9, -100, o.at[0], o.at[1]), vague(L, o.R * 3.4, 9, 168, o.at[0], o.at[1])] : [];
  const nin = nin0 || neutron(svg, L, o.rn, o.style);
  const outs = o.outs.map(() => neutron(svg, L, o.rn, o.style));
  if (o.trail === false) [nin, ...outs].forEach(n => n.tr.remove());   // pas de traîne (Bap, 7/12)
  const bord = o.entre ? 0 : o.R * .9;
  const [x, y] = o.at, ang = o.axe * Math.PI / 180;
  // o.vit : vitesse constante des neutrons (px par durée de fission) ; arr[i] = arrivée du neutron sortant i
  const arr = o.outs.map(([tx, ty], i) => o.vit ? .48 + i * .02 + Math.hypot(tx - x, ty - y) / o.vit : .82 + i * .02);
  const din = Math.hypot(x - o.from[0], y - o.from[1]);
  const maj = t => {
    // 1. le neutron arrive
    const a = o.vit ? seg(t, .3 - din / o.vit, .3) : ease(seg(t, 0, .3)), nx = lerp(o.from[0], x - bord * Math.cos(Math.atan2(y - o.from[1], x - o.from[0])), a), ny = lerp(o.from[1], y - bord * Math.sin(Math.atan2(y - o.from[1], x - o.from[0])), a);
    place(nin.g, nx, ny, 1, !o.cache && (o.vit ? a > 0 : t > 0) && t < .31 ? 1 : 0);
    nin.tr.setAttribute('x2', ((o.from[0] - nx) * .25).toFixed(1)); nin.tr.setAttribute('y2', ((o.from[1] - ny) * .25).toFixed(1));
    // 2. capture : le noyau tremble puis s'étire
    const w = seg(t, .3, .46), st = seg(t, .4, .47);
    const wob = 1 + Math.sin(w * Math.PI * 6) * .05 * (1 - w);
    big.setAttribute('transform', `translate(${x} ${y}) rotate(${o.axe}) scale(${(wob * (1 + st * .35)).toFixed(3)} ${(wob * (1 - st * .2)).toFixed(3)})`);
    big.setAttribute('opacity', t < .47 ? 1 : 0);
    // 3. scission : deux fragments s'écartent, éclair, rayons gamma, neutrons libérés
    const s = ease(seg(t, .46, 1)), on = t >= .46 ? 1 : 0, D = o.R * .45 + s * o.dist;
    place(fa, x - Math.cos(ang) * D, y - Math.sin(ang) * D, 1, on * (1 - seg(t, .9, 1) * o.fade));
    place(fb, x + Math.cos(ang) * D, y + Math.sin(ang) * D, 1, on * (1 - seg(t, .9, 1) * o.fade));
    if (o.eclat) {
      const h = seg(t, .44, .7), r = seg(t, .46, .8);
      place(halo, x, y, .3 + ease(h) * 1.1, t > .44 ? Math.sin(h * Math.PI) : 0);
      place(onde, x, y, .4 + ease(r) * 1.7, t > .46 ? (1 - r) * .9 : 0); onde.setAttribute('stroke-width', (3.5 * (1 - r) + .5).toFixed(2));
    }
    const f = seg(t, .45, .62); place(star, x, y, .3 + ease(f) * .9, o.etoile !== false && t > .45 ? Math.sin(f * Math.PI) : 0);   // B : pas d'étoile (Bap, 7/12)
    gam.forEach(p => p.setAttribute('stroke-dashoffset', (p.L * (1 - ease(seg(t, .46, .7)))).toFixed(1)));
    gam.forEach(p => p.setAttribute('opacity', 1 - seg(t, .85, 1)));
    o.outs.forEach(([tx, ty], i) => {
      const k0 = seg(t, .48 + i * .02, arr[i]), k = o.lin ? k0 : ease(k0), px = lerp(x, tx, k), py = lerp(y, ty, k);
      place(outs[i].g, px, py, 1, t > .48 && k < 1 ? 1 : 0);
      outs[i].tr.setAttribute('x2', ((x - px) * .2).toFixed(1)); outs[i].tr.setAttribute('y2', ((y - py) * .2).toFixed(1));
    });
  };
  maj.arr = arr; return maj;
}

function boucle(svg, duree, maj, cleanup) {
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let t0 = performance.now(), pause = reduit, tp = reduit ? .62 * duree : 0, raf, vu = true;
  svg.addEventListener('click', () => { pause = !pause; if (!pause) t0 = performance.now() - tp; });
  // hors de l'écran, l'animation ne calcule rien
  const io = new IntersectionObserver(([e]) => { vu = e.isIntersecting; if (vu) t0 = performance.now() - tp; }); io.observe(svg);
  const tick = now => { if (!pause && vu) { tp = (now - t0) % duree; maj(tp / duree); } raf = requestAnimationFrame(tick); };
  maj(tp / duree); raf = requestAnimationFrame(tick);
  cleanup?.push(() => { cancelAnimationFrame(raf); io.disconnect(); });
}

window.reactionChaine = (svg, cleanup) => {
/* B — réaction en chaîne (version de Bap, 7/12) :
   1 neutron → 1 fission → 3 neutrons ; l’un s’échappe, les deux autres entrent dans deux noyaux
   → 2 fissions, 6 neutrons → 3 entrent dans 3 noyaux qui fissionnent, 3 s’échappent.
   Tous les neutrons vont à la même vitesse constante V. */
{ const s = svg; defs(s); svg.parentNode.querySelector('.chaine-etape')?.remove();
  const cpt = document.createElement('p'); cpt.className = 'chaine-etape'; cpt.setAttribute('aria-live', 'off'); svg.after(cpt);
  const D = 3000, CAP = .3 * D, V = .17, vit = V * D;   // durée d'une fission (ms), capture, vitesse (px/ms)
  const NR = 28, NN = 54;   // tous les noyaux de la même taille (Bap, 7/12)
  const G1 = [145, 200];
  const G2 = [[290, 110], [290, 290]];
  const G3 = [[467, 64, 0], [467, 160, 0], [467, 298, 1]];          // x, y, noyau de 2e génération d'où vient le neutron
  const fuites2 = [[[640, 110]], [[640, 230], [640, 400]]];        // neutrons de 2e génération qui s'échappent
  const base = { etoile: false, style: 'plat', gamma: false, fade: .8, trail: false, entre: true, eclat: true, lin: true, rn: 6, vit };
  const ev = [];   // [début (ms), fonction]
  ev.push([0, fission(s, { ...base, from: [G1[0] - .3 * vit, G1[1]], at: G1, R: NR, n: NN, seed: 5, axe: -60, dist: 20,
    outs: [...G2, [640, 200]] })]);
  const outs2 = G2.map((c, i) => [...G3.filter(g => g[2] === i).map(([a, b]) => [a, b]), ...fuites2[i]]);
  G2.forEach(([x, y], i) => ev.push([ev[0][0] + ev[0][1].arr[i] * D - CAP, fission(s, { ...base, cache: true, from: G1, at: [x, y], R: NR, n: NN, seed: 21 + i * 5, axe: -60 + i * 70, dist: 20,
    outs: outs2[i] })]));
  G3.forEach(([x, y, i], j) => { const [t1, f1] = ev[1 + i], rang = outs2[i].findIndex(c => c[0] === x && c[1] === y);
    ev.push([t1 + f1.arr[rang] * D - CAP, fission(s, { ...base, cache: true, from: G2[i], at: [x, y], R: NR, n: NN, seed: 40 + j * 7, axe: -70 + j * 40, dist: 20,
      outs: [-26, 0, 26].map(d => [640, y + d * 1.4]) })]); });
  const total = Math.max(...ev.map(([t0, f]) => t0 + D * Math.max(1, ...f.arr))) + 600;
  boucle(s, total, t => {
    const ms = t * total; ev.forEach(([t0, f]) => f(Math.max(0, (ms - t0) / D)));
    cpt.textContent = ms < ev[1][0] + CAP ? 'Génération 1\u00a0: 1 fission (3 neutrons émis, 1 s’échappe)' : ms < ev[3][0] + CAP ? 'Génération 2\u00a0: 2 fissions (6 neutrons émis, 3 s’échappent)' : 'Génération 3\u00a0: 3 fissions (9 neutrons émis)';
  }, cleanup);
}
};
})();
