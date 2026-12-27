{
/* Emblème animé : un neutron frappe un noyau, qui se déforme puis fissionne en deux
   fragments en éjectant trois neutrons. Style « sceau » des couvertures (rouge brique,
   fond crème, grain). Couleurs : --sceau-rouge et --sceau-creme dans theme.css.
   Durée du cycle : DUREE (ms). Si l'utilisateur réduit les animations, l'état final est affiché. */
const DUREE = 8000;
const DEPART = 0.05;   // instant du premier cycle, le même que le dessin déjà écrit dans index.html : pas de saut à l'ouverture
const NS = 'http://www.w3.org/2000/svg';
const C = 100, R = 6.5, PAS = 11.3, ECART = 44, COMBLE = 2.5;
const d = (() => { const x = 1, y = -0.42, n = Math.hypot(x, y); return [x / n, y / n]; })(); // axe de fission
const NEUTRONS = [[-0.74, -0.67, 64], [0.05, -1, 66], [0.62, 0.78, 64]];               // direction + distance
const ENTREE = { de: [36, 54] };

// nucléons pleins (rouges), du centre vers le bord : 12 sur 37, répartis régulièrement
// dans le noyau entier et dans chacun des deux fragments
const PLEINS = new Set([0, 6, 8, 9, 13, 19, 24, 26, 29, 31, 33, 35]);

// n places rangées en anneaux concentriques (1 + 6 + 12 + 18…), pour un contour rond ;
// chaque anneau est un peu tourné pour ne pas aligner les nucléons en rayons.
const DECALAGE = [0, 0.1, 0.23, 0.06];
const anneaux = n => {
  const places = [[0, 0]];
  for (let k = 1; places.length < n; k++) {
    const m = Math.min(6 * k, n - places.length);
    for (let i = 0; i < m; i++) { const a = 2 * Math.PI * i / m + DECALAGE[k]; places.push([Math.cos(a) * PAS * k, Math.sin(a) * PAS * k]); }
  }
  return places;
};

// les 37 nucléons du noyau, découpés par l'axe de fission
const nucleons = anneaux(37).map(([x, y], i) => ({ x, y, plein: PLEINS.has(i), cote: x * d[0] + y * d[1] >= 0 ? 1 : -1, dedans: Math.hypot(x, y) < PAS * 2.5 }));

// Après la fission, chaque fragment se regroupe en disque compact : on calcule pour
// chaque nucléon une place finale dans des anneaux centrés sur son fragment.
for (const k of [-1, 1]) {
  const moi = nucleons.filter(p => p.cote === k);
  const gx = moi.reduce((a, p) => a + p.x, 0) / moi.length, gy = moi.reduce((a, p) => a + p.y, 0) / moi.length;
  const cible = anneaux(moi.length);
  const cx = cible.reduce((a, q) => a + q[0], 0) / cible.length, cy = cible.reduce((a, q) => a + q[1], 0) / cible.length;
  const libres = [...moi];
  for (const [qx, qy] of cible) {      // du centre vers le bord : le nucléon le plus proche prend la place
    let best = 0, bd = Infinity;
    libres.forEach((p, i) => { const dd = Math.hypot(p.x - gx - (qx - cx), p.y - gy - (qy - cy)); if (dd < bd) { bd = dd; best = i; } });
    const p = libres.splice(best, 1)[0];
    p.fx = qx - cx; p.fy = qy - cy; p.fdedans = Math.hypot(qx, qy) < PAS * 1.5;
  }
}

const ease = t => 1 - Math.pow(1 - t, 3);
const seg = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const lignes = (x, y, dx, dy, long, ecart, n, cls) => {   // traits de vitesse derrière un objet
  const px = -dy, py = dx; let s = '';
  for (let i = 0; i < n; i++) {
    const o = (i - (n - 1) / 2) * ecart;
    s += `<line class="${cls}" x1="${x - dx * 8 + px * o}" y1="${y - dy * 8 + py * o}" x2="${x - dx * (8 + long) + px * o}" y2="${y - dy * (8 + long) + py * o}"/>`;
  }
  return s;
};

window.fission = (box, cleanup) => {
  box.innerHTML = `<svg viewBox="0 0 200 200" role="img" aria-label="Un neutron frappe un noyau d’uranium qui se scinde en deux">
  <defs>
    <clipPath id="sc-in"><circle cx="100" cy="100" r="82"/></clipPath>
    <clipPath id="sc-all"><circle cx="100" cy="100" r="98"/></clipPath>
    <filter id="sc-grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" seed="3"/>
      <feColorMatrix values="0 0 0 0 1  0 0 0 0 .95  0 0 0 0 .88  0 0 0 -2.4 1.25"/></filter>
  </defs>
  <circle cx="100" cy="100" r="98" fill="var(--sceau-rouge)"/>
  <circle cx="100" cy="100" r="90" fill="var(--sceau-creme)"/>
  <circle cx="100" cy="100" r="85.5" fill="none" stroke="var(--sceau-rouge)" stroke-width="2.2"/>
  <g clip-path="url(#sc-in)" class="sc-scene"></g>
  <rect width="200" height="200" filter="url(#sc-grain)" clip-path="url(#sc-all)" opacity=".4" style="mix-blend-mode:screen"/>
  </svg>`;
  const scene = box.querySelector('.sc-scene');
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Séquence (t de 0 à 1) : 0-0.20 le neutron arrive et s'enfonce dans le noyau ;
  // 0.20-0.38 le noyau tremble et s'étire ; 0.38-0.64 fission : fragments, 3 neutrons,
  // éclat d'énergie ; 0.64-0.88 pause ; puis fondu et nouveau cycle.
  const frame = t => {
    let s = '';
    const fondu = t < 0.05 ? t / 0.05 : t > 0.88 ? 1 - seg(t, 0.88, 0.97) : 1;
    const ang = Math.atan2(d[1], d[0]) * 180 / Math.PI;

    // 1. le neutron incident, dessiné SOUS le noyau : il disparaît en y entrant
    const pIn = (u => u * u * (3 - 2 * u))(seg(t, 0.02, 0.2));
    if (t < 0.22) {
      const [x0, y0] = ENTREE.de, x1 = C, y1 = C;
      const x = x0 + (x1 - x0) * pIn, y = y0 + (y1 - y0) * pIn;
      const n = Math.hypot(x1 - x0, y1 - y0), dx = (x1 - x0) / n, dy = (y1 - y0) / n;
      const a = 1 - seg(t, 0.16, 0.21);
      s += `<g opacity="${a}">` + lignes(x, y, dx, dy, 13, 5.5, 2, 'sc-trait') + `<circle class="sc-n" cx="${x}" cy="${y}" r="5"/></g>`;
    }

    // 2. tremblement puis étirement
    const tr = seg(t, 0.2, 0.38), sep = ease(seg(t, 0.38, 0.64));
    const amp = t > 0.2 && t < 0.38 ? 1.8 * Math.sin(tr * Math.PI) : 0;
    const jx = amp * Math.sin(t * 900), jy = amp * Math.cos(t * 1130);
    const etire = 0.24 * Math.pow(tr, 2) * (1 - sep);

    // 3. éclat d'énergie (rayons + ondes) derrière les fragments
    const en = seg(t, 0.37, 0.66);
    if (en > 0 && en < 1) {
      const e = ease(en), op = 1 - en;
      let r = '';
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8 + 0.2, long = i % 2 ? 0.6 : 1;
        const r0 = 12 + e * 34, r1 = r0 + (10 + e * 26) * long;
        r += `<line class="sc-ray" x1="${C + Math.cos(a) * r0}" y1="${C + Math.sin(a) * r0}" x2="${C + Math.cos(a) * r1}" y2="${C + Math.sin(a) * r1}"/>`;
      }
      for (const k of [0, 0.18]) {
        const ek = ease(Math.max(0, en - k) / (1 - k));
        if (ek > 0) r += `<circle class="sc-onde" cx="${C}" cy="${C}" r="${10 + ek * 64}" opacity="${1 - ek}"/>`;
      }
      s += `<g opacity="${op}">${r}</g>`;
      // petit éclair au centre au tout début
      if (en < 0.35) s += `<circle cx="${C}" cy="${C}" r="${4 + en * 30}" fill="var(--sceau-rouge)" opacity="${1 - en / 0.35}"/>`;
    }

    // 4. le noyau puis les deux fragments, en trois couches : un fond rouge sous les nucléons
    // intérieurs (il comble les petits vides entre les anneaux), les pleins, puis les vides,
    // qui restent ainsi bien ronds
    for (const couche of ['fond', 'sc-p', 'sc-v']) for (const k of [-1, 1]) {
      const ox = d[0] * ECART * sep * k + jx, oy = d[1] * ECART * sep * k + jy;
      if (couche === 'fond' && sep > 0 && sep < 1) {
        const fx = C + ox, fy = C + oy, a = 1 - seg(t, 0.56, 0.7);
        s += `<g opacity="${a}">` + lignes(fx - d[0] * k * 18, fy - d[1] * k * 18, d[0] * k, d[1] * k, 22, 9, 3, 'sc-trait') + '</g>';
      }
      s += `<g transform="translate(${C + ox} ${C + oy}) rotate(${ang}) scale(${1 + etire} ${1 - etire * 0.55}) rotate(${-ang})">`;
      for (const p of nucleons) if (p.cote === k) {
        const rx = p.x + (p.fx - p.x) * sep, ry = p.y + (p.fy - p.y) * sep;
        if (couche === 'fond') {
          const comble = (p.dedans ? 1 - sep : 0) + (p.fdedans ? sep : 0);
          if (comble) s += `<circle class="sc-p" cx="${rx}" cy="${ry}" r="${R + COMBLE * comble}"/>`;
        } else if (couche === (p.plein ? 'sc-p' : 'sc-v')) s += `<circle class="${couche}" cx="${rx}" cy="${ry}" r="${R}"/>`;
      }
      s += '</g>';
    }

    // 5. trois neutrons émis
    const ej = ease(seg(t, 0.39, 0.64));
    if (ej > 0) for (const [dx0, dy0, dist] of NEUTRONS) {
      const n = Math.hypot(dx0, dy0), dx = dx0 / n, dy = dy0 / n;
      const x = C + dx * (14 + (dist - 14) * ej), y = C + dy * (14 + (dist - 14) * ej);
      s += lignes(x, y, dx, dy, 11 + 6 * (1 - ej), 5.5, 2, 'sc-trait') + `<circle class="sc-n" cx="${x}" cy="${y}" r="5"/>`;
    }
    scene.setAttribute('opacity', fondu.toFixed(3));
    scene.innerHTML = s;
  };

  box.fissionAt = frame;   // pour les tests : affiche l'instant t
  if (reduit) { frame(0.75); return; }
  let raf = 0, t0 = performance.now() - DEPART * DUREE, visible = true;
  const loop = now => { frame(((now - t0) % DUREE) / DUREE); raf = requestAnimationFrame(loop); };
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting; cancelAnimationFrame(raf);
    if (visible) raf = requestAnimationFrame(loop);
  });
  io.observe(box); frame(DEPART);
  cleanup.push(() => { cancelAnimationFrame(raf); io.disconnect(); });
};
}
