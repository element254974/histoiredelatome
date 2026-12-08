{
/* Panneau « Réglages » : couleurs, polices et tailles modifiables en direct.
   Les réglages enregistrés sont stockés dans la base de l'artifact (document reglages/theme)
   et appliqués à tous les visiteurs par-dessus theme.css. Claude peut les relire
   pour les recopier définitivement dans theme.css. */
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

const COULEURS = [
  ['--papier', "Fond de l'accueil"], ['--papier-article', 'Fond des articles'], ['--encre', 'Texte'],
  ['--encre-douce', 'Texte secondaire'], ['--sarcelle', 'Couleur principale (liens, dates)'],
  ['--sarcelle-fond', "Bandeau de l'accueil"], ['--sarcelle-pale', 'Fond des encarts'],
  ['--moutarde', 'Accent (devise, frise, progression)'], ['--couleur-losange', 'Losange des sous-titres'], ['--couleur-episode', '« Épisode N » en tête d’article'], ['--couleur-fleche', 'Flèche des sources'],
  ['--tomate', 'Tampon de date'], ['--sceau-rouge', 'Sceau : rouge'], ['--sceau-creme', 'Sceau : crème'],
  ['--sceau-energie', "Sceau : éclat d'énergie"],
];
const PRESETS = [
  ['A. Actuelle', {}],
  ['B. Formica', { '--papier': '#fbfaf6', '--sarcelle': '#2f7a66', '--sarcelle-fond': '#2b6a5a', '--sarcelle-pale': '#e2f1ea', '--moutarde': '#ec8a2f' }],
  ['C. Affiche', { '--papier': '#ffffff', '--sarcelle': '#1f5a41', '--sarcelle-fond': '#173f2f', '--sarcelle-pale': '#e4eee7', '--moutarde': '#df6a1e' }],
  ['D. Olive', { '--papier': '#fdfcf7', '--sarcelle': '#5a6b2c', '--sarcelle-fond': '#46531f', '--sarcelle-pale': '#eef1dc', '--moutarde': '#ee9a3e' }],
  ['E. Turquoise', { '--papier': '#ffffff', '--sarcelle': '#13817d', '--sarcelle-fond': '#0f6461', '--sarcelle-pale': '#ddf1ef', '--moutarde': '#f2782a' }],
];
const BANDEAUX = [['vert', 'Vert (actuel)'], ['journal', 'Journal'], ['affiche', 'Affiche'], ['atomique', 'Atomique'], ['soleil', 'Soleil']];
const FRISES = [['papier', 'Papier, sous le bandeau'], ['blanc', 'Blanc à filets'], ['sarcelle', 'Sarcelle pâle'], ['moutarde', 'Moutarde pâle'], ['bandeau', 'Dans le bandeau']];
const POLICES_TITRE = ['Jost', 'Josefin Sans', 'League Spartan', 'Montserrat', 'Poppins', 'Bebas Neue', 'Playfair Display', 'Newsreader'];
const POLICES_TEXTE = ['Newsreader', 'Source Serif 4', 'Literata', 'Lora', 'Libre Baskerville', 'EB Garamond', 'Crimson Pro', 'Jost'];
const POLICES = [
  ['--police-titre', 'Titres', POLICES_TITRE, 'sans-serif'],
  ['--police-texte', 'Texte courant', POLICES_TEXTE, 'serif'],
];
// [variable, libellé, min, max, pas, unité]
const TAILLES = [
  ['--texte', 'Texte des articles', 0.9, 1.5, 0.025, 'rem'],
  ['--texte-mobile', 'Texte sur téléphone', 0.85, 1.3, 0.025, 'rem'],
  ['--interligne', 'Interligne', 1.3, 2, 0.02, ''],
  ['--largeur-texte', 'Largeur de la colonne de texte', 32, 50, 0.5, 'rem'],
  ['--taille-titre-article', "Titre d'un article", 2, 5.5, 0.05, 'rem'],
  ['--taille-sous-titre', 'Sous-titre', 1, 2.2, 0.025, 'rem'],
  ['--taille-intertitre', 'Intertitres', 1.2, 2.6, 0.025, 'rem'],
  ['--taille-sous-intertitre', 'Sous-titres (losange)', 1, 2, 0.025, 'rem'],
  ['--taille-chapo', 'Premier paragraphe', 0.9, 1.4, 0.01, 'em'],
  ['--taille-encart', 'Texte des encarts', 0.75, 1.1, 0.01, 'em'],
  ['--taille-citation', 'Citations', 0.8, 1.2, 0.01, 'em'],
  ['--taille-legende', 'Légendes des images', 0.7, 1.1, 0.01, 'rem'],
  ['--taille-note-marge', 'Notes dans la marge', 0.7, 1.1, 0.01, 'rem'],
  ['--taille-sources', 'Notes de fin et sources', 0.75, 1.2, 0.01, 'em'],
  ['--taille-tampon', 'Tampon de date', 0.8, 1.6, 0.025, 'rem'],
  ['--taille-titre-site', "Titre de l'accueil", 2.4, 6, 0.05, 'rem'],
  ['--taille-titre-vignette', 'Titres des vignettes', 1.1, 2.2, 0.025, 'rem'],
  ['--taille-rubrique', 'Titres de rubrique (accueil)', 0.8, 2.4, 0.025, 'rem'],
];
const GRAISSES = [['--graisse-titre', 'Épaisseur des titres'], ['--graisse-sous-titre', 'Épaisseur du sous-titre']];

let saved = {}, cur = {}, dbDoc = null, canSave = false;
const style = el('style'); style.id = 'rg-style'; document.body.append(style);   // après theme.css pour l'emporter
const fontsLoaded = new Set(['Jost', 'Newsreader']);

function loadFont(name) {
  if (fontsLoaded.has(name)) return;
  fontsLoaded.add(name);
  const l = document.createElement('link'); l.rel = 'stylesheet';
  return; // site public : polices locales (polices/polices.css)
  document.head.append(l);
}
const clean = v => String(v).replace(/[;{}<>]/g, '');
function apply(vars) {
  const all = [], light = [];
  for (const [k, v] of Object.entries(vars)) {
    if (!/^--[a-z0-9-]+$/.test(k)) continue;
    if (k === 'date' || k === 'bandeau' || k === 'rubrique' || k === 'frise') continue;
    if (k.startsWith('--police-')) { const f = String(v).match(/^"([^"]+)"/); if (f) loadFont(f[1]); }
    (COULEURS.some(c => c[0] === k) ? light : all).push(`${k}:${clean(v)}`);
  }
  // date par défaut = celle de site.json (SITE_DATE) ; tant qu'elle n'est pas connue, garder celle posée dans la page (évite le flash de l'ancienne éphéméride, Bap 8/12)
  const dd = vars.date || window.SITE_DATE;
  if (dd) document.documentElement.dataset.date = dd; else if (window.SITE_DATE !== undefined) delete document.documentElement.dataset.date;
  document.documentElement.dataset.bandeau = vars.bandeau || window.SITE_BANDEAU || 'vert';
  document.documentElement.dataset.frise = vars.frise || window.SITE_FRISE || 'papier'; window.ATOME?.placeFrise?.();
  if (vars.rubrique) document.documentElement.dataset.rubrique = vars.rubrique; else delete document.documentElement.dataset.rubrique;
  // les couleurs choisies s'appliquent au mode clair ; le mode sombre garde celles de theme.css
  style.textContent = `:root{${all.join(';')}}
@media (prefers-color-scheme: light){:root:not([data-theme=dark]):not([data-mode=dark]){${light.join(';')}}}
:root[data-theme=light]:not([data-mode=dark]),:root[data-mode=light]{${light.join(';')}}
${window.RG_STYLES ? window.RG_STYLES.css(vars.styles || {}) : ''}`;
}
async function saveTheme() {
  await dbDoc.set({ vars: cur, maj: new Date().toISOString() }); saved = JSON.parse(JSON.stringify(cur));
}
const computed = k => getComputedStyle(document.documentElement).getPropertyValue(k).trim();
function toHex(c) {
  const cv = document.createElement('canvas').getContext('2d'); cv.fillStyle = '#000'; cv.fillStyle = c; return cv.fillStyle;
}
function current(k) {
  if (cur[k] != null) return cur[k];
  const probe = el('span'); probe.style.color = `var(${k})`; document.body.append(probe);
  const c = getComputedStyle(probe).color; probe.remove(); return c;
}

/* ---------- panneau ---------- */
const btn = el('button', 'rg-open', 'Réglages'); btn.type = 'button'; btn.hidden = true;
const pan = el('aside', 'rg'); pan.hidden = true; pan.setAttribute('aria-label', 'Réglages du site');
document.body.append(btn, pan);
btn.onclick = () => { pan.hidden = false; btn.hidden = true; render(); };

let onglet = 'couleurs';
function render() {
  pan.replaceChildren();
  const head = el('div', 'rg-head'); head.append(el('b', null, 'Réglages'));
  const x = el('button', 'rg-x', 'Fermer'); x.type = 'button'; x.onclick = () => { pan.hidden = true; btn.hidden = false; };
  const ed = el('button', 'rg-x', '✎ Modifier sur la page'); ed.type = 'button';
  ed.onclick = () => { pan.hidden = true; btn.hidden = false; window.EDITION?.start(); };
  head.append(ed, x); pan.append(head);
  const tabs = el('div', 'rg-tabs');
  for (const [k, lab] of [['couleurs', 'Couleurs'], ['polices', 'Polices'], ['tailles', 'Tailles'], ['contact', 'Contact'], ['google', 'Google']]) {
    const b = el('button', null, lab); b.type = 'button'; b.setAttribute('aria-pressed', k === onglet); b.onclick = () => { onglet = k; render(); }; tabs.append(b);
  }
  pan.append(tabs);
  const body = el('div', 'rg-body'); pan.append(body);
  const set = (k, v) => { cur[k] = v; apply(cur); status(); };

  if (onglet === 'couleurs') {
    body.append(el('p', 'rg-h', 'Bandeau de l’accueil'));
    const bd = el('div', 'rg-presets');
    BANDEAUX.forEach(([v, lab]) => {
      const b = el('button', null, lab); b.type = 'button';
      b.setAttribute('aria-pressed', (cur.bandeau || window.SITE_BANDEAU || 'vert') === v);
      b.onclick = () => { cur.bandeau = v; apply(cur); render(); status(); if (document.body.dataset.vue !== 'accueil') location.hash = ''; };
      bd.append(b);
    });
    body.append(bd, el('p', 'rg-h', 'Frise chronologique'));
    const fz = el('div', 'rg-presets');
    FRISES.forEach(([v, lab]) => {
      const b = el('button', null, lab); b.type = 'button';
      b.setAttribute('aria-pressed', (cur.frise || window.SITE_FRISE || 'papier') === v);
      b.onclick = () => { cur.frise = v; apply(cur); render(); status(); if (document.body.dataset.vue !== 'accueil') location.hash = ''; else document.querySelector('.frise')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
      fz.append(b);
    });
    body.append(fz, el('p', 'rg-h', 'Palettes proposées'));
    const pr = el('div', 'rg-presets');
    PRESETS.forEach(([lab, vals]) => {
      const b = el('button', null, lab); b.type = 'button';
      b.onclick = () => { for (const k of PRESETS.flatMap(p => Object.keys(p[1]))) delete cur[k]; Object.assign(cur, vals); apply(cur); render(); status(); };
      pr.append(b);
    });
    body.append(pr, el('p', 'rg-h', 'Couleurs une à une (mode clair)'));
    COULEURS.forEach(([k, lab]) => {
      const row = el('label', 'rg-row'); const i = el('input'); i.type = 'color'; i.value = toHex(current(k));
      i.oninput = () => set(k, i.value); row.append(i, el('span', null, lab)); body.append(row);
    });
  }
  if (onglet === 'polices') {
    POLICES.forEach(([k, lab, list, fb]) => {
      const row = el('label', 'rg-col'); row.append(el('span', null, lab));
      const s = el('select'); const now = (cur[k] || computed(k)).match(/"([^"]+)"/)?.[1];
      list.forEach(f => { const o = el('option', null, f); o.value = f; if (f === now) o.selected = true; s.append(o); });
      s.onchange = () => set(k, `"${s.value}", ${fb}`); row.append(s); body.append(row);
    });
    GRAISSES.forEach(([k, lab]) => {
      const row = el('label', 'rg-col'); row.append(el('span', null, lab));
      const s = el('select'); const now = cur[k] || computed(k);
      [['400', 'Normal'], ['500', 'Moyen'], ['600', 'Demi-gras'], ['700', 'Gras']].forEach(([v, t]) => { const o = el('option', null, t); o.value = v; if (v === now) o.selected = true; s.append(o); });
      s.onchange = () => set(k, s.value); row.append(s); body.append(row);
    });
    { const row = el('label', 'rg-col'); row.append(el('span', null, 'Date « Ce jour-là » en tête d’article'));
      const s = el('select'); [['moderne', 'Éphéméride années 1950'], ['ancienne', 'Éphéméride ancienne (jaunie)']].forEach(([v, t]) => { const o = el('option', null, t); o.value = v; if ((cur.date || 'moderne') === v) o.selected = true; s.append(o); });
      s.onchange = () => { if (s.value === 'moderne') delete cur.date; else cur.date = s.value; apply(cur); status(); }; row.append(s); body.append(row); }
    { const row = el('label', 'rg-col'); row.append(el('span', null, 'Titres de rubrique de l’accueil (« Les épisodes »…)'));
      const sel = el('select'); [['rubrique', 'Petites capitales avec filet'], ['grand', 'Grand titre (ancien style)']].forEach(([v, t]) => { const o = el('option', null, t); o.value = v; if ((cur.rubrique || 'rubrique') === v) o.selected = true; sel.append(o); });
      sel.onchange = () => { if (sel.value === 'rubrique') delete cur.rubrique; else cur.rubrique = sel.value; apply(cur); status(); }; row.append(sel); body.append(row); }
    { const k = '--separateur-vignettes'; const row = el('label', 'rg-col'); row.append(el('span', null, 'Séparateur entre les épisodes (accueil)'));
      const sel = el('select'); const now = cur[k] || computed(k) || 'block';
      [['block', 'Filet avec losange'], ['none', 'Aucun']].forEach(([v, t]) => { const o = el('option', null, t); o.value = v; if (v === now) o.selected = true; sel.append(o); });
      sel.onchange = () => set(k, sel.value); row.append(sel); body.append(row); }
    { const k = '--alignement-texte'; const row = el('label', 'rg-col'); row.append(el('span', null, 'Alignement des paragraphes'));
      const sel = el('select'); const now = cur[k] || computed(k) || 'justify';
      [['justify', 'Justifié'], ['left', 'Aligné à gauche']].forEach(([v, t]) => { const o = el('option', null, t); o.value = v; if (v === now) o.selected = true; sel.append(o); });
      sel.onchange = () => set(k, sel.value); row.append(sel); body.append(row); }
    { const k = '--coupure-mots'; const row = el('label', 'rg-col'); row.append(el('span', null, 'Coupure des mots en fin de ligne'));
      const sel = el('select'); const now = cur[k] || computed(k) || 'manual';
      [['manual', 'Jamais : le mot entier passe à la ligne'], ['auto', 'Automatique (avec trait d’union)']].forEach(([v, t]) => { const o = el('option', null, t); o.value = v; if (v === now) o.selected = true; sel.append(o); });
      sel.onchange = () => set(k, sel.value); row.append(sel); body.append(row); }
    body.append(el('p', 'rg-note', 'Les polices viennent de Google Fonts. Pour en essayer une autre, demande-la à Claude.'));
  }
  if (onglet === 'tailles') {
    TAILLES.forEach(([k, lab, min, max, step, u]) => {
      const row = el('label', 'rg-col');
      const v0 = parseFloat(cur[k] ?? computed(k).replace(/.*,\s*([\d.]+)rem\)$/, '$1')) || min;
      const val = el('output', null, (+v0).toFixed(2).replace(/\.?0+$/, '') + u);
      const top = el('span', 'rg-top'); top.append(el('span', null, lab), val);
      const r = el('input'); r.type = 'range'; r.min = min; r.max = max; r.step = step; r.value = v0;
      r.oninput = () => { val.textContent = (+r.value).toFixed(2).replace(/\.?0+$/, '') + u; set(k, r.value + u); };
      row.append(top, r); body.append(row);
    });
  }

  if (onglet === 'contact') {
    const A = window.ATOME, T = A?.contact; if (!T) { body.append(el('p', null, 'Le contact n’est pas disponible ici.')); }
    else {
      const CHAMPS = [['phrase', 'Phrase sous l’épisode'], ['lien', 'Lien cliquable'], ['kicker', 'Petit titre de la fenêtre'],
        ['label_message', 'Intitulé du message'], ['placeholder', 'Texte d’aide dans le message'], ['label_email', 'Intitulé de l’adresse mail'], ['facultatif', 'Précision sous l’adresse mail'],
        ['label_fichier', 'Intitulé du fichier'], ['fichier_aide', 'Précision sous le fichier'], ['joindre', 'Bouton pour joindre'], ['envoyer', 'Bouton d’envoi'],
        ['kicker_merci', 'Après envoi : petit titre (vide = le même qu’avant)'], ['merci', 'Après envoi : titre'], ['merci_suite', 'Après envoi : texte'], ['fermer', 'Après envoi : bouton']];
      const brouillon = { ...T.def, ...(A.site().contact || {}), ...T.textes };
      body.append(el('p', 'rg-h', 'Textes du formulaire de contact'));
      body.append(el('p', null, 'Modifie les textes ci-dessous, puis « Enregistrer les textes ». Laisse un champ vide pour revenir au texte d’origine.'));
      CHAMPS.forEach(([k, lab]) => {
        const row = el('label', 'rg-col'); row.append(el('span', null, lab));
        const i = el(k === 'placeholder' || k === 'merci_suite' ? 'textarea' : 'input'); if (i.tagName === 'INPUT') i.type = 'text'; else i.rows = 2;
        i.value = brouillon[k] || ''; i.style.cssText = 'font:inherit;font-size:16px;padding:7px 8px;border:1px solid var(--filet);border-radius:6px;background:var(--fond);color:var(--encre);width:100%;box-sizing:border-box';
        i.oninput = () => { brouillon[k] = i.value; };
        row.append(i); body.append(row);
      });
      const sv = el('button', 'rg-save', 'Enregistrer les textes'); sv.type = 'button'; sv.disabled = !canSave; sv.style.marginTop = '14px';
      const m2 = el('p', 'rg-msg');
      sv.onclick = async () => {
        sv.disabled = true; m2.textContent = 'Enregistrement…';
        try {
          const t = {}; CHAMPS.forEach(([k]) => { const v = (brouillon[k] || '').trim(); if (v && v !== T.def[k]) t[k] = window.typoTexte ? window.typoTexte(v) : v; });
          const db = await window.claude?.use?.('db');
          await db.doc('reglages/contact').set({ textes: t, maj: new Date().toISOString() });
          T.set(t); A.rerender(); m2.textContent = 'Enregistré. Les textes du contact sont à jour.';
        } catch (e) { m2.textContent = 'Échec de l’enregistrement (' + (e?.code || 'erreur') + ').'; }
        sv.disabled = !canSave;
      };
      body.append(sv, m2);
    }
  }
  if (onglet === 'google') {
    // Résumés pour Google (balise « description » de chaque page du site public), 7/12.
    // Enregistrés dans le document reglages/referencement ; publier.py les écrit dans les pages.
    const A = window.ATOME;
    const plat = h => { const d = document.createElement('div'); d.innerHTML = h || ''; return (d.textContent || '').replace(/\s+/g, ' ').trim(); };
    const coupe = (t, n = 160, maxi = 160) => {
      let out = '';
      for (const ph of (t.match(/.+?[.!?…](?=\s|$)|.+$/g) || [])) { if (out && out.length + ph.length > n) break; out = (out + ' ' + ph.trim()).trim(); }
      if (out.length > maxi) out = out.slice(0, maxi - 1).replace(/\s+\S*$/, '').replace(/[ ,;:]+$/, '') + '…';
      return out;
    };
    const auto = async slug => {
      if (slug === 'accueil') {
        const S = A.site(), T = { ...S, ...(A.TXT || {}) };
        return coupe(plat(T.intro).split(/(?<=[.!?])\s/)[0] || '') || plat(T.devise);
      }
      const ep = A.episodes().find(e => e.slug === slug);
      let h = A.OVR?.[slug]?.html;
      if (!h) { try { h = await (await fetch('articles/' + slug + '.html')).text(); } catch (e) { h = ''; } }
      const d = document.createElement('div'); d.innerHTML = h; const p = d.querySelector('p');
      let t = p ? plat(p.innerHTML) : '';
      if (ep?.date) t = t.replace(/^Ce jour-là/, 'Le ' + ep.date.replace('1ᵉʳ', '1er'));
      t = t.replace(/\s*\(?👉[^)]*\)?/g, '');
      return coupe(t) || ep?.subtitle || '';
    };
    const pages = [['accueil', 'Accueil']].concat((A?.episodes() || []).map(e => [e.slug, (e.numero ? e.numero + ' · ' : '') + e.title]));
    body.append(el('p', 'rg-h', 'Résumés affichés par Google'));
    body.append(el('p', null, 'Dans les résultats de recherche, Google affiche sous le titre de la page un court résumé, idéalement de 120 à 160 signes. Par défaut, c’est la première phrase de l’épisode, « Ce jour-là » étant remplacé par la date (pour l’accueil, la première phrase de la présentation). Écris un autre résumé pour le remplacer, ou laisse le champ vide pour garder le résumé automatique (affiché en gris).'));
    const brouillon = {}, zone = el('div'); body.append(zone);
    const sv = el('button', 'rg-save', 'Enregistrer les résumés'); sv.type = 'button'; sv.disabled = !canSave; sv.style.marginTop = '14px';
    const m2 = el('p', 'rg-msg'); body.append(sv, m2);
    (async () => {
      let db = null, ref = {};
      try { db = await window.claude?.use?.('db'); const d = await db?.doc('reglages/referencement').get(); if (d?.exists) ref = d.data().descriptions || {}; } catch (e) {}
      for (const [k, lab] of pages) {
        const row = el('label', 'rg-col'); row.append(el('span', null, lab));
        const i = el('textarea'); i.rows = 3; i.value = ref[k] || ''; brouillon[k] = i.value;
        i.style.cssText = 'font:inherit;font-size:16px;padding:7px 8px;border:1px solid var(--filet);border-radius:6px;background:var(--fond);color:var(--encre);width:100%;box-sizing:border-box';
        const n = el('small'); n.style.cssText = 'opacity:.7';
        const compte = () => { const v = i.value.trim() || i.placeholder; const L = v.length; n.textContent = L + ' signes' + (L > 165 ? ' : un peu long, Google risque de couper la fin' : L < 70 ? ' : un peu court' : ''); };
        i.oninput = () => { brouillon[k] = i.value; compte(); };
        row.append(i, n); zone.append(row);
        auto(k).then(v => { i.placeholder = v; compte(); });
      }
    })();
    sv.onclick = async () => {
      sv.disabled = true; m2.textContent = 'Enregistrement…';
      try {
        const t = {}; Object.entries(brouillon).forEach(([k, v]) => { v = (v || '').trim().replace(/\s+/g, ' '); if (v) t[k] = window.typoTexte ? window.typoTexte(v) : v; });
        const db = await window.claude?.use?.('db');
        await db.doc('reglages/referencement').set({ descriptions: t, maj: new Date().toISOString() });
        m2.textContent = 'Enregistré. Les résumés seront dans le site à la prochaine mise en ligne.';
      } catch (e) { m2.textContent = 'Échec de l’enregistrement (' + (e?.code || 'erreur') + ').'; }
      sv.disabled = !canSave;
    };
  }
  const foot = el('div', 'rg-foot');
  const msg = el('p', 'rg-msg'); msg.id = 'rg-msg';
  const save = el('button', 'rg-save', 'Enregistrer'); save.type = 'button'; save.disabled = !canSave;
  save.onclick = async () => {
    save.disabled = true; msg.textContent = 'Enregistrement…';
    try { await saveTheme(); msg.textContent = 'Enregistré. Tous les visiteurs voient ces réglages.'; }
    catch (e) { msg.textContent = 'Échec de l’enregistrement (' + (e?.code || 'erreur') + ').'; }
    save.disabled = !canSave;
  };
  const undo = el('button', null, 'Annuler les changements'); undo.type = 'button';
  undo.onclick = () => { cur = JSON.parse(JSON.stringify(saved)); apply(cur); render(); status(); };
  const reset = el('button', null, 'Revenir au thème d’origine'); reset.type = 'button';
  reset.onclick = () => { cur = {}; apply(cur); render(); status(); };
  foot.append(save, undo, reset, msg);
  if (!canSave) msg.textContent = 'Aperçu seulement : tu n’as pas les droits pour enregistrer.';
  pan.append(foot);
  status();
}
function status() {
  const m = $('#rg-msg'); if (!m || !canSave) return;
  const changed = JSON.stringify(cur) !== JSON.stringify(saved);
  if (changed) m.textContent = 'Modifications non enregistrées.';
}

/* ---------- chargement ---------- */
(async () => {
  const user = await window.claude?.use?.('user');
  const db = await window.claude?.use?.('db');
  if (db) {
    dbDoc = db.doc('reglages/theme');
    try {
      const snap = await dbDoc.get();
      if (snap.exists) { const v = snap.data().vars; if (v && typeof v === 'object') { saved = JSON.parse(JSON.stringify(v)); cur = JSON.parse(JSON.stringify(v)); apply(cur); } }
    } catch (e) {}
  }
  canSave = !!dbDoc && ((await user?.canEdit?.()) ?? false);
  if (false) { btn.hidden = false; document.dispatchEvent(new CustomEvent('rg:pret')); }
})();
/* accès pour le mode édition (edition.js) */
window.RG = {
  get cur() { return cur; }, get canSave() { return canSave; }, get db() { return dbDoc; },
  apply: () => { apply(cur); status(); }, save: saveTheme, loadFont, render: () => { if (!pan.hidden) render(); },
  polices: [...new Set([...POLICES_TITRE, ...POLICES_TEXTE, 'Bodoni Moda', 'Special Elite'])],
  dirty: () => JSON.stringify(cur) !== JSON.stringify(saved),
  openPanel: () => btn.onclick(),
};
}
