{
/* Une brève histoire de l'atome : navigation, frise, bulles, notes, sommaire.
   Les textes du site viennent de site.json, la liste des épisodes de articles/index.json
   (généré par build.py à partir des fichiers Word). */
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
// emblem.js (accueil) et chaine.js (Des brevets visionnaires) : chaque page publiée ne charge que celui dont elle a besoin ;
// en passant d'une page à l'autre sans rechargement, le script manquant est chargé à ce moment-là.
const scriptsCharges = {};
const avecScript = (nom, src, box, fn) => {
  if (window[nom]) return fn();
  (scriptsCharges[src] ||= new Promise(ok => { const s = el('script'); s.src = src; s.onload = s.onerror = ok; document.head.append(s); }))
    .then(() => { if (window[nom] && box.isConnected) fn(); });
};
const view = $('#view');
let SITE = {}, EPS = [], pendingAnchor = null, pendingY = null, cleanup = [];
const typo = s => s.replace(/'/g, '’');

/* Bouton mode clair / sombre (en-tête) : suit l'appareil par défaut ; le choix du lecteur est retenu.
   Attribut propre (data-mode) + color-scheme en style : la page hôte peut gérer data-theme de son côté. */
(() => {
  const b = $('#theme-btn'); if (!b) return;
  const root = document.documentElement, mq = matchMedia('(prefers-color-scheme: dark)');
  const sombre = () => {
    if (root.dataset.mode) return root.dataset.mode === 'dark';
    const cs = getComputedStyle(root).colorScheme.trim();
    return cs === 'dark' ? true : cs === 'light' ? false : mq.matches;
  };
  const maj = () => { const d = sombre(); root.classList.toggle('mode-sombre', d); b.setAttribute('aria-label', d ? 'Switch to light mode' : 'Switch to dark mode'); };
  b.onclick = () => {
    const t = sombre() ? 'light' : 'dark';
    root.dataset.mode = t; root.style.setProperty('color-scheme', t, 'important');
    try { localStorage.setItem('theme', t); } catch (e) {}
    maj();
  };
  mq.addEventListener?.('change', maj);
  new MutationObserver(maj).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  maj();
})();


/* Textes modifiés en ligne (mode édition) : stockés dans la base, collection « articles ».
   Ils remplacent la version issue du fichier Word tant qu'ils existent. */
const OVR = {};
let FRISE_OVR = null;
const TXT = {};   // textes de l'accueil modifiés en ligne (document reglages/accueil)
const CT_DEF = {
  phrase: 'Une remarque sur cet épisode ?', lien: 'Écrivez-moi', kicker: 'Une remarque',
  label_message: 'Votre message', placeholder: 'Une question, une précision, une coquille, une idée pour la suite…',
  label_email: 'Votre adresse mail', facultatif: '(facultatif, pour vous répondre)',
  label_fichier: 'Des fichiers', fichier_aide: '(facultatif : images ou PDF, 10 Mo au total)',
  envoyer: 'Envoyer', merci: 'Merci, votre message est bien parti.', merci_suite: 'Je le lis avec attention.', kicker_merci: '', fermer: 'Close', joindre: 'Joindre' };
const CTXT = {};   // textes du contact modifiés dans Réglages > Contact (document reglages/contact)
const contactCfg = () => Object.assign({}, CT_DEF, SITE.contact || {}, CTXT);
const TXT_CLES = ['titre', 'devise', 'intro', 'episodes_titre', 'hors_series_titre', 'apropos_titre', 'apropos', 'pied'];
const TAILLES = {};   // taille des images choisie en ligne (document reglages/images {tailles:{'slug/image3':'large'|'pleine'}})
const PUB = {};   // dates de publication saisies en ligne (document reglages/publications)   // frise modifiée en ligne (document reglages/frise)
async function loadOverrides() {
  try {
    const use = window.claude?.use; if (!use) return;
    const db = await Promise.race([use('db'), new Promise(r => setTimeout(() => r(null), 4000))]);
    if (!db) return;
    const q = await Promise.race([db.collection('articles').get(), new Promise(r => setTimeout(() => r(null), 4000))]);
    q?.docs.forEach(d => { if (d.exists) OVR[d.id] = d.data(); });
    const f = await Promise.race([db.doc('reglages/frise').get(), new Promise(r => setTimeout(() => r(null), 4000))]);
    if (f?.exists) FRISE_OVR = f.data();
    const ac = await Promise.race([db.doc('reglages/accueil').get(), new Promise(r => setTimeout(() => r(null), 4000))]);
    if (ac?.exists) Object.assign(TXT, ac.data().textes || {});
    if (TXT.titre) TXT.titre = TXT.titre.replace(/(\S)(of\s+the\s+atom)$/i, '$1 $2');   // titre enregistré sans l'espace du retour à la ligne
    const ct = await Promise.race([db.doc('reglages/contact').get(), new Promise(r => setTimeout(() => r(null), 4000))]);
    if (ct?.exists) Object.assign(CTXT, ct.data().textes || {});
    const pb = await Promise.race([db.doc('reglages/publications').get(), new Promise(r => setTimeout(() => r(null), 4000))]);
    if (pb?.exists) Object.assign(PUB, pb.data().dates || {});
    const im = await Promise.race([db.doc('reglages/images').get(), new Promise(r => setTimeout(() => r(null), 4000))]);
    if (im?.exists) Object.assign(TAILLES, im.data().tailles || {});
  } catch (e) {}
}
function patchEps() {
  EPS.forEach(e => {
    if (!e._orig) e._orig = { title: e.title, subtitle: e.subtitle, publication: e.publication };
    e.publication = PUB[e.slug] ?? e._orig.publication;
    const o = OVR[e.slug];
    e.title = o?.titre || e._orig.title; e.subtitle = o?.sous_titre ?? e._orig.subtitle;
  });
}
// nettoie un HTML enregistré : pas de script, pas d'attribut on…, pas de lien javascript:
function sanitize(html) {
  const t = document.createElement('template'); t.innerHTML = html;
  t.content.querySelectorAll('script,iframe,object,embed,link,meta,style,form,input,textarea').forEach(n => n.remove());
  t.content.querySelectorAll('*').forEach(n => [...n.attributes].forEach(a => {
    if (/^on/i.test(a.name) || (/^(href|src|xlink:href)$/i.test(a.name) && /^\s*(javascript|data:text)/i.test(a.value))) n.removeAttribute(a.name);
  }));
  return t.innerHTML;
}
let FRISE = null;
/* ---- taille des images : actuelle (colonne), plus large, pleine largeur ---- */
function cleImage(fig) {
  const src = fig.querySelector('img')?.getAttribute('src') || '';
  const m = src.match(/img\/([^/]+)\/([^/.]+)\.\w+$/); return m ? m[1] + '/' + m[2] : null;
}
function geometrieImages() {
  const post = document.querySelector('article.post'); if (!post) return;
  const r = post.getBoundingClientRect(), vw = document.documentElement.clientWidth, g = vw < 600 ? 16 : 24;
  const pos = W => { const left = Math.min(Math.max(g, r.left + r.width / 2 - W / 2), vw - g - W); return left - r.left; };
  const WL = Math.min(vw - 2 * g, Math.max(r.width, r.width * 1.5));
  post.style.setProperty('--img-large-w', WL + 'px'); post.style.setProperty('--img-large-ml', pos(WL) + 'px');
  post.style.setProperty('--img-pleine-w', vw + 'px'); post.style.setProperty('--img-pleine-ml', -r.left + 'px');
}
function appliquerTailles() {
  document.querySelectorAll('article.post > figure').forEach(f => {
    const k = cleImage(f), v = k && TAILLES[k];
    if (v) f.dataset.taille = v; else delete f.dataset.taille;
  });
  geometrieImages();
}
addEventListener('resize', () => { geometrieImages(); centrerToc(); });
// sommaire flottant (ordinateur) : centré verticalement dans la fenêtre, sous la barre du haut
function centrerToc() {
  const t = document.querySelector('.toc'); if (!t || !t.offsetHeight) return;
  const barre = document.querySelector('header.bar')?.offsetHeight || 60;
  t.style.top = Math.max(barre + 16, barre + (innerHeight - barre - t.offsetHeight) / 2) + 'px';
}

function boot() {
  Promise.all([fetch('site.json').then(r => r.json()), fetch('articles/index.json').then(r => r.json()), loadOverrides()])
    .then(([s, e]) => {
      SITE = s; EPS = e; patchEps();
      SITE._orig = {}; TXT_CLES.forEach(k => { SITE._orig[k] = s[k]; if (TXT[k] != null) s[k] = TXT[k]; });
      FRISE = JSON.parse(JSON.stringify(FRISE_OVR || { titre: s.frise.titre, evenements: s.frise.evenements || [], version: s.frise.version }));
      // frise enregistrée avant l'ajout du catalogue : on y ajoute, masqués, les événements qui lui manquent
      if (FRISE_OVR && (FRISE.version || 1) < (s.frise.version || 1)) {
        const vu = new Set(FRISE.evenements.map(e => e.date + '|' + (e.court || '')));
        (s.frise.evenements || []).forEach(e => { if (!vu.has(e.date + '|' + (e.court || ''))) FRISE.evenements.push({ ...e, affiche: false }); });
        FRISE.version = s.frise.version;
      }
      // style du bandeau d'accueil (site.json, remplacé par les Réglages s'ils en ont un)
      window.SITE_BANDEAU = s.accueil?.bandeau || 'vert';
      window.SITE_DATE = s.article?.date_ce_jour_la === 'ephemeride-ancienne' ? 'ancienne' : '';
      if (!window.RG?.cur?.bandeau) document.documentElement.dataset.bandeau = window.SITE_BANDEAU;
      window.SITE_FRISE = s.accueil?.frise || 'papier';
      if (!window.RG?.cur?.frise) document.documentElement.dataset.frise = window.SITE_FRISE;
      $('#brand-name').textContent = typo(s.titre); $('#foot').textContent = typo(s.pied); $('#foot').dataset.texte = 'pied';
      // nom de l'auteur cliquable vers son LinkedIn (Bap 3/12)
      if (s.auteur && s.auteur_lien) { const f = $('#foot'), t = f.textContent, i = t.indexOf(s.auteur);
        if (i >= 0) { const a = el('a', 'lien-auteur', t.slice(i, i + s.auteur.length)); a.href = s.auteur_lien; a.target = '_blank'; a.rel = 'noopener';
          f.textContent = ''; f.append(t.slice(0, i), a, t.slice(i + s.auteur.length)); } }
      // devise d'Aristote au pied de page, en latin, en romain entre guillemets (Bap 13/12)
      if (s.pied_devise && !$('footer .foot-devise')) { const dv = el('div', 'wrap foot-devise', s.pied_devise); dv.lang = 'la'; $('#foot').after(dv); }
      // copyright : de l'année de création à l'année en cours (calculée automatiquement)
      if (s.copyright) { const an = new Date().getFullYear(), d = s.copyright.debut || an;
        const c = el('div', 'wrap copyright', `© ${d < an ? d + '–' + an : an} ${s.copyright.titulaire ?? ''}`.trim()); $('footer').append(c);
        // pied centré (choix de Bap 3/12) : emblème, titre, ligne d'auteur, puis « © … · Mentions légales »
        const m = $('footer .mentions'); if (m) { c.append(' · ', ...m.childNodes); m.remove(); } }
      if (!$('footer .foot-emb')) { const fe = el('div', 'foot-emb'); fe.innerHTML = '<svg aria-hidden="true" viewBox="0 0 64 64"><circle cx="32" cy="32" r="31.5" fill="var(--sceau-rouge)"/><circle cx="32" cy="32" r="27" fill="var(--sceau-creme)"/><circle cx="17.60" cy="32.00" r="6.8" fill="var(--sceau-rouge)" stroke="var(--sceau-rouge)" stroke-width="0"/><circle cx="24.80" cy="44.47" r="6.8" fill="var(--sceau-creme)" stroke="var(--sceau-rouge)" stroke-width="1.6"/><circle cx="24.80" cy="19.53" r="6.8" fill="var(--sceau-rouge)" stroke="var(--sceau-rouge)" stroke-width="0"/><circle cx="32.00" cy="32.00" r="6.8" fill="var(--sceau-creme)" stroke="var(--sceau-rouge)" stroke-width="1.6"/><circle cx="39.20" cy="44.47" r="6.8" fill="var(--sceau-rouge)" stroke="var(--sceau-rouge)" stroke-width="0"/><circle cx="39.20" cy="19.53" r="6.8" fill="var(--sceau-creme)" stroke="var(--sceau-rouge)" stroke-width="1.6"/><circle cx="46.40" cy="32.00" r="6.8" fill="var(--sceau-creme)" stroke="var(--sceau-rouge)" stroke-width="1.6"/></svg>'; // noyau du favicon (Bap 3/12)
        $('#foot').before(fe, el('div', 'wrap foot-titre', typo(s.titre))); } document.title = typo(s.titre);
      window.typoFr?.($('header.bar')); window.typoFr?.($('footer'));
      route(); rchBouton(); rchCible();
    })
    .catch(() => { view.textContent = 'Unable to load the page.'; });
}
// Site public : chaque épisode a sa propre adresse (/slug/), les ancres de l'accueil restent en #.
const ROUTE = () => { const m = location.pathname.match(/^\/en\/([a-z0-9-]+)\/?$/); return m ? m[1] : location.hash.slice(1); };
function ALLER(cible) {
  const ep = EPS.find(e => e.slug === cible);
  history.pushState(null, '', ep ? '/en/' + cible + '/' : '/en/' + (cible ? '#' + cible : ''));
  route();
}
document.addEventListener('click', ev => {
  if (ev.defaultPrevented || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
  const a = ev.target.closest('a[href^="#"], a[href^="/en/"]'); if (!a || a.dataset.anchor) return;
  const h = a.getAttribute('href'), m = h.match(/^\/en\/([a-z0-9-]+)\/$/);
  if (h[0] !== '#' && !(m && EPS.some(e => e.slug === m[1]))) return;
  ev.preventDefault(); ALLER(h[0] === '#' ? h.slice(1) : m[1]);
});
// Référencement (7/12) : les liens vers un épisode deviennent de vraies adresses (/fr/slug/), que Google suit.
const LIENS_PROPRES = root => root.querySelectorAll('a[href^="#"]:not([data-anchor])').forEach(a => {
  const s = a.getAttribute('href').slice(1); if (EPS.some(e => e.slug === s)) a.setAttribute('href', '/en/' + s + '/'); });
new MutationObserver(() => LIENS_PROPRES(view)).observe(view, { childList: true, subtree: true });
addEventListener('popstate', route);
addEventListener('hashchange', () => { if (EPS.some(e => e.slug === location.hash.slice(1))) history.replaceState(null, '', '/en/' + location.hash.slice(1) + '/'); route(); });
// ancienne adresse /#slug : on passe à /slug/
{ const h = location.hash.slice(1); if (/^\/(en\/?)?$/.test(location.pathname) && /^[a-z0-9-]+$/.test(h)) window.__ancienne = h; }

function route() {
  if (window.__ancienne && EPS.some(e => e.slug === window.__ancienne)) { history.replaceState(null, '', '/en/' + window.__ancienne + '/'); } window.__ancienne = null;
  cleanup.forEach(f => f()); cleanup = []; hidePop(true);
  const slug = ROUTE();
  const ep = EPS.find(e => e.slug === slug);
  if (ep) { renderArticle(ep); rchCible(); } else { renderHome(slug); window.typoFr?.(view); }
}
/* ------------------------------------------------------------ recherche (proposition, Bap 11/12)
   Loupe dans l'en-tête ; index des textes fabriqué à la première ouverture (articles/<slug>.html) ;
   résultats par épisode, mot surligné ; clic → le bon paragraphe, surligné un instant. */
const RCH = { idx: null, prom: null, ouvert: false };
const RCH_GREC = { 'α': 'alpha', 'β': 'beta', 'γ': 'gamma' };
const rchNorm = s => {   // sans accents ni casse ; « koenig » = « Kœnig », « IVe » = « IVᵉ », « 239Pu » = « ²³⁹Pu », « 3300 » = « 3 300 » ou « 3,300 », « alpha » = « α » (Bap 20/12)
  let n = '', map = [];
  for (let i = 0; i < s.length; i++) {
    let c = s[i].normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
    if (c === 'œ') c = 'oe'; else if (c === 'æ') c = 'ae'; else if (RCH_GREC[c] && !/[\u0370-\u03ff\u1f00-\u1fff]/.test((s[i - 1] || '') + (s[i + 1] || ''))) c = RCH_GREC[c];   // α seul, pas dans « ἄτομος »
    if (/[\s  ]/.test(c)) c = ' '; else if (c === '’') c = "'";
    if ((c === ' ' || c === ',') && /\d$/.test(n) && /^\d{3}(?!\d)/.test(s.slice(i + 1, i + 5).normalize('NFKD'))) continue;
    for (const x of c) { n += x; map.push(i); }
  }
  return { n, map };
};
const rchAnalyse = q => {   // entre guillemets (« », " ", “ ”) : expression exacte, casse et accents compris, mots entiers (Bap 15/12)
  const strict = [];
  const libre = q.replace(/[«"“„]\s*([^«»"“”„]+?)\s*[»"”“]/g, (_, x) => { const p = x.replace(/[\s\u00a0\u202f]+/g, ' ').replace(/’/g, "'").trim(); if (p) strict.push(p); return ' '; }).replace(/[«»"“”„]/g, ' ');
  return { strict, libre };
};
const rchExact = (it, ph) => { const s = it.s ??= it.t.replace(/’/g, "'"), out = [], lettre = c => !!c && /[\p{L}\p{N}]/u.test(c); let k = s.indexOf(ph); while (k >= 0) { const e = k + ph.length; if (!lettre(s[k - 1]) && !lettre(s[e])) out.push([k, e]); k = s.indexOf(ph, k + 1); } return out; };
const RCH_SEL = 'h2, h3, p, li, figcaption, blockquote, summary';
function rchBlocs(racine) { return [...racine.querySelectorAll(RCH_SEL)].filter(b => !b.closest('.sources, nav, .partage-ligne, .contact-ligne, aside') && !b.parentElement.closest('p, li, figcaption, blockquote')); }
function rchAnnexes(racine) {   // notes et sources (Bap 22/12) ; g = « n3 » (3ᵉ note), « s5 » (5ᵉ référence) : la place compte, deux références peuvent commencer pareil
  const liste = (sel, k) => [...racine.querySelectorAll(sel)].map((b, i) => ({ b, g: k + (i + 1) }));
  return [...liste('.fn-note', 'n'), ...liste('.sources:not(.notes) li', 's')];
}
function rchTexte(b) { const c = b.cloneNode(true); if (c.matches('.fn-note')) c.querySelector(':scope > b:first-child')?.remove(); c.querySelectorAll('.fn, .fn-note, .a-lire-texte, button, .m sup').forEach(x => x.remove());   /* exposants gardés hors formules : « IVᵉ », « 1ᵉʳ », « nᵒ » (Bap 20/12) */ c.querySelectorAll('.credit').forEach(x => x.before(' ')); c.querySelectorAll('.kicker').forEach(x => x.after(' · '));   /* « Pour les Curie-eux · Vous avez dit… » (Bap 11/12) */ c.querySelectorAll('br').forEach(x => x.replaceWith(' ')); return c.textContent.replace(/[\s  ]+/g, ' ').trim(); }
function rchIndex() {
  if (RCH.prom) return RCH.prom;
  return RCH.prom = Promise.all(EPS.filter(e => !e.pending).map(ep => {
    const o = OVR[ep.slug];
    return (o?.html ? Promise.resolve(sanitize(o.html)) : fetch(`articles/${ep.slug}.html`).then(r => r.ok ? r.text() : '')).then(h => {
      const d = new DOMParser().parseFromString(h, 'text/html'); let sec = ''; const out = [];
      rchBlocs(d.body).forEach(b => {
        const t = rchTexte(b); if (!t) return;
        if (/^H[23]$/.test(b.tagName)) sec = t.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').trim();
        if (t.length < 3) return;
        out.push({ ep, sec: /^H[23]$/.test(b.tagName) ? '' : sec, t, ...rchNorm(t) });
      });
      const L = SITE.libelles || {};
      rchAnnexes(d.body).forEach(({ b, g }) => {
        const t = rchTexte(b); if (t.length < 3) return;
        const lib = g[0] === 'n' ? (L.recherche_note || 'Note {n}').replace('{n}', b.querySelector(':scope > b:first-child')?.textContent.trim() || g.slice(1)) : (L.recherche_sources || 'Sources');
        out.push({ ep, sec: lib, g, t, ...rchNorm(t) });
      });
      return out;
    }).catch(() => []);
  })).then(r => RCH.idx = r.flat());
}
function rchExtrait(it, mots, strict = []) {
  const zones = [];
  mots.forEach(m => { let k = it.n.indexOf(m); while (k >= 0) { if (!k || !/[a-z0-9]/.test(it.n[k - 1])) zones.push([it.map[k], it.map[k + m.length - 1] + 1]); k = it.n.indexOf(m, k + m.length); } });
  strict.forEach(ph => zones.push(...rchExact(it, ph)));
  zones.sort((x, y) => x[0] - y[0]);
  const o0 = zones.length ? zones[0][0] : 0, deb = Math.max(0, o0 - 60), fin = Math.min(it.t.length, o0 + 110);
  let a = deb ? it.t.lastIndexOf(' ', deb) + 1 || deb : 0, z = fin < it.t.length ? (it.t.indexOf(' ', fin) + 1 || it.t.length) : it.t.length;
  const f = document.createDocumentFragment(); let cur = a;
  if (a > 0) f.append('… ');
  zones.forEach(([s, e]) => { if (e <= cur || s >= z) return; s = Math.max(s, cur); f.append(it.t.slice(cur, s), el('mark', null, it.t.slice(s, Math.min(e, z)))); cur = Math.min(e, z); });
  f.append(it.t.slice(cur, z)); if (z < it.t.length) f.append(' …');
  return f;
}
function rchAller(ep, texte, g) {
  rchFermer();
  try { sessionStorage.setItem('rch-cible', JSON.stringify({ slug: ep.slug, t: texte.slice(0, 80), g })); } catch (e) {}
  const base = document.querySelector('base[href]'); if (base) { location.href = new URL(ep.slug + '/', base.href).href; return; }
  if (location.hash.slice(1) === ep.slug) rchCible(); else location.hash = ep.slug;
}
const rchLien = (ep, t, g) => { const base = document.querySelector('base[href]'); return base ? new URL(ep.slug + '/?rch=' + encodeURIComponent([...t].slice(0, 80).join('')) + (g ? '&rchn=' + g : ''), base.href).href : '#' + ep.slug; };   // vraie adresse du résultat (coupée par caractères : un emoji n'est jamais coupé en deux, sinon encodeURIComponent échoue) : Ctrl + clic l'ouvre dans un nouvel onglet (Bap 15/12)
function rchCible(essai = 0, avant = view.firstElementChild, c = null) {
  if (!c) {   // cible venue d'un nouvel onglet (?rch=…) ou de la même page (sessionStorage)
    const u = new URLSearchParams(location.search), q = u.get('rch');
    if (q) { c = { t: q, g: u.get('rchn') }; try { history.replaceState(history.state, '', location.pathname + location.hash); } catch (e) {} }
    else try { c = JSON.parse(sessionStorage.getItem('rch-cible') || 'null'); } catch (e) {}
  }
  if (!c) return;
  const post = view.querySelector('.post');   // on attend le rendu de l'épisode (la page pré-affichée est remplacée)
  if (!post || (view.firstElementChild === avant && essai < 15)) { if (essai < 40) setTimeout(() => rchCible(essai + 1, avant, c), 100); return; }
  sessionStorage.removeItem('rch-cible');
  const cle = rchNorm(c.t).n.slice(0, 60);
  const a = x => rchNorm(rchTexte(x)).n.includes(cle);
  let b;
  if (c.g) { const an = rchAnnexes(post).filter(x => x.g[0] === c.g[0]), place = an.find(x => x.g === c.g); b = (place && a(place.b) ? place : an.find(x => a(x.b)) || place)?.b; }
  else b = rchBlocs(post).find(a);
  if (!b) return;
  b.closest('details')?.setAttribute('open', '');
  if (b.matches('.fn-note') && innerWidth < 1320) {   // pas de note en marge : on va à l'appel [n] et on ouvre sa bulle, une fois le défilement fini
    const r = b.parentElement.querySelector('.fn-ref'); r.scrollIntoView({ block: 'center' });
    setTimeout(() => showPop(r), 250); return;
  }
  b.scrollIntoView({ block: 'center' }); b.classList.remove('rch-trouve'); void b.offsetWidth; b.classList.add('rch-trouve');
  setTimeout(() => b.classList.remove('rch-trouve'), 2600);
}
function rchChercher(q, liste) {
  const L = SITE.libelles || {}, { strict, libre } = rchAnalyse(q), mots = rchNorm(libre.trim()).n.split(' ').filter(m => m.length > 1);
  liste.innerHTML = '';
  if (!mots.length && !strict.length) return;
  const debut = (n, m) => { let k = n.indexOf(m); while (k >= 0) { if (!k || !/[a-z0-9]/.test(n[k - 1])) return true; k = n.indexOf(m, k + 1); } return false; };
  const phrase = mots.join(' ');
  const rang = it => !it.g ? 0 : it.g[0] === 'n' ? 1 : 2;
  const trouves = RCH.idx.filter(it => strict.every(ph => rchExact(it, ph).length) && mots.every(m => debut(it.n, m))).sort((x, y) => rang(x) - rang(y) || (debut(y.n, phrase) ? 1 : 0) - (debut(x.n, phrase) ? 1 : 0));
  if (!trouves.length) { liste.append(el('p', 'rch-vide', L.recherche_aucun || 'Aucun résultat.')); return; }
  const par = new Map(); trouves.forEach(it => { if (!par.has(it.ep)) par.set(it.ep, []); par.get(it.ep).push(it); });
  EPS.filter(e => par.has(e)).sort((x, y) => (rang(par.get(x)[0]) ? 1 : 0) - (rang(par.get(y)[0]) ? 1 : 0)).forEach(ep => {
    const its = par.get(ep), g = el('section', 'rch-groupe');
    const tete = el('p', 'rch-ep'); tete.append(el('span', 'rch-num', ep.numero || '')); if (ep.numero) tete.append(el('span', 'rch-sep', '·')); tete.append(el('span', 'rch-titre', ep.title)); g.append(tete);
    const ajoute = it => {
      const a = el('a', 'rch-res'); a.href = rchLien(ep, it.t, it.g);
      if (it.sec) a.append(el('span', 'rch-sec', it.sec));
      const x = el('span', 'rch-txt'); x.append(rchExtrait(it, mots, strict)); a.append(x);
      a.onclick = ev => { if (ev.ctrlKey || ev.metaKey || ev.shiftKey) return; ev.preventDefault(); rchAller(ep, it.t, it.g); };   // Ctrl / Cmd / Maj + clic : nouvel onglet, la recherche reste ouverte
      g.append(a);
    };
    its.slice(0, 3).forEach(ajoute);
    if (its.length > 3) { const n = its.length - 3, pl = el('button', 'rch-plus', (n > 1 ? (L.recherche_autres || '+ {n} autres passages') : (L.recherche_autre || '+ 1 autre passage')).replace('{n}', n)); pl.type = 'button'; pl.onclick = () => { pl.remove(); its.slice(3).forEach(ajoute); window.typoFr?.(g); }; g.append(pl); }
    liste.append(g);
  });
  window.typoFr?.(liste);
}
let rchPanneau = null;
function rchOuvrir() {
  const L = SITE.libelles || {};
  if (!rchPanneau) {
    rchPanneau = el('div', 'rch'); rchPanneau.setAttribute('role', 'dialog'); rchPanneau.setAttribute('aria-modal', 'true'); rchPanneau.setAttribute('aria-label', L.recherche || 'Rechercher');
    const w = el('div', 'wrap rch-in'), lig = el('div', 'rch-ligne');
    const ip = el('input'); ip.type = 'search'; ip.placeholder = L.recherche_placeholder || 'Un nom, un lieu, une notion…'; ip.setAttribute('aria-label', L.recherche || 'Rechercher'); ip.autocomplete = 'off';
    const x = el('button', 'rch-x', '×'); x.type = 'button'; x.setAttribute('aria-label', L.recherche_fermer || 'Fermer la recherche'); x.onclick = rchRendre;
    const liste = el('div', 'rch-liste'); liste.setAttribute('aria-live', 'polite');
    lig.append(RCH_LOUPE_EL(), ip, x); w.append(lig, liste); rchPanneau.append(w);
    let t; ip.oninput = () => { clearTimeout(t); t = setTimeout(() => rchIndex().then(() => rchChercher(ip.value, liste)), 120); };
    ip.onkeydown = e => { if (e.key === 'Enter') { const a = liste.querySelector('.rch-res'); a?.click(); } };
    rchPanneau.addEventListener('keydown', e => {   // Tab reste dans le panneau tant qu'il est ouvert (audit 11/12)
      if (e.key !== 'Tab') return; const f = [...rchPanneau.querySelectorAll('input,button,a[href]')].filter(n => n.offsetParent); if (!f.length) return;
      const p = f[0], d = f[f.length - 1];
      if (e.shiftKey && document.activeElement === p) { e.preventDefault(); d.focus(); } else if (!e.shiftKey && document.activeElement === d) { e.preventDefault(); p.focus(); }
    });
    document.body.append(rchPanneau);
    const voile = el('div', 'rch-voile'); voile.onclick = rchRendre; document.body.append(voile);
  }
  RCH.ouvert = true; document.documentElement.classList.add('rch-on');
  const h = $('header.bar')?.getBoundingClientRect().bottom || 60; rchPanneau.style.top = Math.max(0, h) + 'px';
  rchIndex(); setTimeout(() => rchPanneau.querySelector('input').focus(), 30);
}
function rchFermer() { RCH.ouvert = false; document.documentElement.classList.remove('rch-on'); }
function rchRendre() { rchFermer(); $('.rch-btn')?.focus(); }   // fermeture par le lecteur : le clavier revient sur la loupe (audit 11/12)
const RCH_LOUPE = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>';
function RCH_LOUPE_EL() { const s = el('span', 'rch-loupe'); s.innerHTML = RCH_LOUPE; return s; }
function rchBouton() {
  // la loupe est déjà dans l'en-tête HTML (Bap 23/12 : elle arrivait après le reste du menu) ; ici on la rend active
  const b = $('header.bar .rch-btn'); if (!b) return; const L = SITE.libelles || {};
  b.setAttribute('aria-label', L.recherche || 'Rechercher'); b.title = L.recherche || 'Rechercher';
  b.onclick = () => RCH.ouvert ? rchRendre() : rchOuvrir();
  if (b.dataset.attente) { delete b.dataset.attente; rchOuvrir(); }   // clic fait pendant le chargement
  addEventListener('keydown', e => { if (e.key === 'Escape' && RCH.ouvert) rchRendre(); else if ((e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName) && !document.activeElement?.isContentEditable) || (e.key === 'k' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); rchOuvrir(); } });
  addEventListener('hashchange', () => { if (RCH.ouvert) rchFermer(); });
}


/* ------------------------------------------------------------ accueil */
const ACCUEIL_ECOUTE = {};   // écouteurs de l'accueil affiché, retirés au retour suivant sur l'accueil (audit 10/12 soir)
function renderHome(anchor) {
  document.body.dataset.vue = 'accueil';
  $('#progress').style.width = '0';
  document.title = typo(SITE.titre);
  view.replaceChildren();
  const hero = el('section', 'hero');
  const w = el('div', 'wrap'); hero.append(w);
  const g = el('div', 'hero-grid'); w.append(g);
  const txt = el('div');
  const T = (tag, cls, k) => { const n = el(tag, cls, typo(SITE[k] || '')); n.dataset.texte = k; return n; };
  // grand titre : « de l’atome » toujours sur une deuxième ligne (demande de Bap, 3/12)
  const h1 = T('h1', null, 'titre'); const mt = h1.textContent.match(/^(.*\S)\s+(of\s+the\s+atom)$/i);
  if (mt) h1.replaceChildren(mt[1], el('br'), mt[2]);
  txt.append(h1, T('p', 'devise', 'devise'), T('p', 'intro', 'intro'));
  const emb = el('div', 'emblem'); avecScript('fission', 'emblem.js', emb, () => window.fission(emb, cleanup));
  g.append(txt, emb);
  const cap = el('p', 'frise-cap', typo(FRISE.titre || '')); cap.dataset.texte = 'frise';
  const fr = el('div', 'frise');
  const det = el('div', 'frise-detail'); det.setAttribute('aria-live', 'polite');
  // la frise se place dans le bandeau ou dans sa propre bande (Réglages > Couleurs > Frise)
  const zone = el('section', 'frise-zone'); const wz = el('div', 'wrap'); zone.append(wz);
  friseZone = { hero: w, zone, wz, els: [cap, fr, det] };
  view.append(hero, zone); placeFrise();

  const sec = el('section', 'episodes'); sec.id = 'episodes';
  const w2 = el('div', 'wrap'); sec.append(w2);
  const grids = {}; const TOUS = SITE.accueil_eps ? SITE.accueil_eps.map(x => EPS.find(e => e.slug === x.slug) || x) : EPS;
  for (const [k, cle, id] of [[false, 'episodes_titre', ''], [true, 'hors_series_titre', 'hors-series']]) {
    if (!TOUS.some(e => !!e.hors_serie === k)) continue;
    const h = el('h2', 'section-title', SITE[cle]); h.dataset.texte = cle; if (id) { h.id = id; h.style.marginTop = '56px'; }
    grids[k] = el('div', 'grid'); w2.append(h, grids[k]);
  }
  // ordre des vignettes : site.json « accueil.ordre » = "decroissant" (dernier épisode en premier) ou "croissant"
  const liste = (SITE.accueil?.ordre || 'decroissant') === 'croissant' ? TOUS : [...TOUS].reverse();
  liste.forEach((e, i) => {
    const grid = grids[!!e.hors_serie];
    const a = el('a', 'card'); a.href = e.vf ? '/fr/' + e.slug + '/' : '#' + e.slug; if (e.vf) { a.hreflang = 'fr'; a.classList.add('card-vf'); }
    const ph = el('div', 'ph');
    if (e.cover) { const im = el('img'); let pic = im; if (/\.jpg$/.test(e.cover)) { const v = s => e.cover.replace(/\.jpg$/, '-vignette' + s + '.jpg'); im.sizes = '(max-width: 743px) 90vw, (max-width: 1155px) 44vw, 365px'; im.srcset = `${v('-400')} 400w, ${v('-600')} 600w, ${v('')} 800w, ${e.cover} 1200w`; im.src = v(''); pic = el('picture'); const so = el('source'); so.type = 'image/avif'; so.sizes = im.sizes; so.srcset = ['-400 400w', '-600 600w', ' 800w', '-1200 1200w'].map(x => { const [s, w] = x.split(' '); return e.cover.replace(/\.jpg$/, '-vignette' + s + '.avif') + ' ' + w; }).join(', '); pic.append(so, im); } else im.src = e.cover; im.alt = `Cover: ${e.numero ? e.numero + ', ' : ''}“${e.title}”`; im.loading = 'lazy'; ph.append(pic); }
    // titre et sous-titre au-dessus de l'image, date · lecture · auteur en dessous
    const tete = el('div', 'tete'); tete.append(el('h3', null, e.title), el('p', null, e.subtitle)); if (e.vf) ph.append(el('span', 'vf', SITE.libelles.en_francais || 'In French'));
    a.append(tete, ph, el('span', 'date', [e.publication && pubFr(e.publication), `${e.minutes} ${SITE.libelles.lecture}`].filter(Boolean).join(' · ')), el('span', 'sep'));
    grid.append(a);
  });
  view.append(sec);
  // abonnement sous la grille des épisodes, avant « À propos » (Bap 10/12)
  { const ab0 = abonnementBloc(null); if (ab0) { const s0 = el('section', 'abo-accueil'); const w0 = el('div', 'wrap'); const bx = el('aside', 'next abo-seul'); bx.append(ab0); w0.append(el('span', 'abo-sep'), bx); s0.append(w0); view.append(s0); } }
  // pas de séparateur sous la dernière rangée de vignettes de chaque section (demande de Bap, 4/12)
  const derniereRangee = () => Object.values(grids).forEach(g => {
    const c = [...g.children]; if (!c.length) return; const haut = c.at(-1).offsetTop;
    c.forEach(x => x.classList.toggle('derniere-rangee', Math.abs(x.offsetTop - haut) < 4));
  });
  // encart d'abonnement de l'accueil : largeur de deux vignettes (deux colonnes et l'espace entre), centrée sur la dernière rangée (Bap 10/12)
  const alignerAbo = () => { const s0 = view.querySelector('.abo-accueil'), g = Object.values(grids).filter(x => x.children.length).at(-1); if (!s0 || !g) return;
    const der = [...g.querySelectorAll('.card.derniere-rangee')]; const w0 = s0.querySelector('.wrap');
    if (innerWidth < 760 || !der.length) { w0.style.removeProperty('--abo-g'); w0.style.removeProperty('--abo-l'); return; }
    const r0 = der[0].getBoundingClientRect(), r1 = der.at(-1).getBoundingClientRect(), rg = g.getBoundingClientRect();
    const gap = parseFloat(getComputedStyle(g).columnGap) || 0, l = Math.min(2 * r0.width + gap, rg.width);
    const gauche = Math.max(0, Math.min(rg.width - l, (r0.left + r1.right) / 2 - rg.left - l / 2));
    w0.style.setProperty('--abo-g', gauche + 'px'); w0.style.setProperty('--abo-l', l + 'px'); };
  const derniereRangee2 = () => { derniereRangee(); alignerAbo(); };
  requestAnimationFrame(derniereRangee2); if (document.readyState !== 'complete') addEventListener('load', derniereRangee2, { once: true });
  // iPhone : après une rotation, « resize » arrive avant la nouvelle mise en page → on recalcule quand la grille change vraiment de taille, et encore un peu après
  ACCUEIL_ECOUTE.fin?.();
  const surResize = () => { derniereRangee2(); setTimeout(derniereRangee2, 250); }; addEventListener('resize', surResize);
  const roGrille = window.ResizeObserver ? new ResizeObserver(() => derniereRangee2()) : null; if (roGrille) Object.values(grids).forEach(g => roGrille.observe(g));
  ACCUEIL_ECOUTE.fin = () => { removeEventListener('resize', surResize); roGrille?.disconnect(); };

  const ab = el('section', 'about'); ab.id = 'a-propos';
  const w3 = el('div', 'wrap'); ab.append(w3);
  w3.append(T('h2', 'section-title', 'apropos_titre'), T('p', null, 'apropos'));
  // encarts dépliables d'À propos : site.json « apropos_encart », « apropos_encart_2 »…
  // plus de 3 coulisses : un seul encart, étiquette une fois, sujets en liste, les 3 premiers visibles puis « Voir toutes les coulisses (N) » (piste 3, Bap 9/12)
  const COUL = [['apropos_encart_3', 'encart-titre'], ['apropos_encart', 'encart-secret'], ['apropos_encart_2', 'encart-recherches'], ['apropos_encart_4', 'encart-ecrin']]
    .filter(([cle]) => SITE[cle] && SITE[cle].paragraphes && SITE[cle].paragraphes.length);
  const groupe = COUL.length > 3;
  const VISIBLES = 4;   // jusqu'à 4 coulisses : toutes visibles, sans « Voir toutes » (Bap 9/12) ; au-delà, les 4 premières puis le lien
  let boite = w3;
  if (groupe) {
    boite = el('div', 'coulisses'); w3.append(boite);
    const id0 = COUL[0][1], k0 = TXT[id0 + '.k'] != null ? TXT[id0 + '.k'] : (SITE[COUL[0][0]].kicker || '');
    boite.append(el('span', 'kicker', typo(k0)));
  }
  COUL.forEach(([cle, id], rang) => {
  const ae = SITE[cle];
  {
    const d = el('details', groupe ? 'encart encart-apropos coulisse' : 'encart encart-apropos'); d.id = id;
    if (groupe && COUL.length > VISIBLES && rang >= VISIBLES) d.classList.add('coulisse-cachee');
    // chaque texte de l'encart est modifiable à la main (mode Texte) : clés « <id>.k », « <id>.q », « <id>.p0 »… (Bap, 7/12)
    const ov = (k, def) => (TXT[id + '.' + k] != null ? [TXT[id + '.' + k], true] : [def, false]);
    const tag = (n, k, plain) => { n.dataset.texte = id + '.' + k; n.dataset.orig = plain; return n; };
    const s = el('summary');
    { const [kt] = ov('k', ae.kicker || ''), [qt] = ov('q', ae.question || '');
      const sk = el('span', 'kicker', typo(kt)), sq = el('span', 'q', typo(qt));
      s.append(tag(sk, 'k', sk.textContent), tag(sq, 'q', sq.textContent)); }
    // le corps de l'encart est un seul bloc modifiable : « Entrée » y crée un nouveau paragraphe (clé « <id>.corps », paragraphes séparés par une ligne vide)
    const b = el('div', 'encart-body'); const [corps, surcharge] = ov('corps', null);
    if (surcharge) String(corps).split(/\n{2,}/).map(x => x.trim()).filter(Boolean).forEach(t => b.append(el('p', null, typo(t))));
    else ae.paragraphes.forEach(t => { const q = el('p'); q.innerHTML = typo(t); b.append(q); }); // <em> permis (titres de revues, latin)
    tag(b, 'corps', [...b.children].map(p => p.textContent).join('\n\n'));
    lienEncart(b, ae.liens);   // titres d'ouvrages : italique + lien, même après une retouche en mode Texte
    d.append(s, b); boite.append(d);
  }
  });
  if (groupe && COUL.length > VISIBLES) {
    const tout = el('button', 'coulisses-tout', `${(SITE.libelles && SITE.libelles.coulisses_tout) || 'Voir toutes les coulisses'} (${COUL.length})`);
    tout.type = 'button';
    tout.onclick = () => { boite.querySelectorAll('.coulisse-cachee').forEach(x => x.classList.remove('coulisse-cachee')); tout.remove(); };
    boite.append(tout);
    // un lien vers une coulisse cachée (#encart-ecrin…) l'affiche
    const montrer = () => { const c = location.hash && boite.querySelector(location.hash.replace(/[^#\w-]/g, '') + '.coulisse-cachee'); if (c) tout.click(); };
    montrer(); addEventListener('hashchange', montrer);
  }
  view.append(ab);

  drawFrise(fr, det, cap);
  const t = anchor && document.getElementById(anchor);
  if (t) t.scrollIntoView(); else scrollTo(0, 0);
}

/* Frise : événements de l'histoire de l'atome (site.json « frise.evenements »,
   ou version modifiée en ligne). Espacement régulier, étiquettes en quinconce. */
const MOIS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MOIS_C = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
function dateFr(d, court, fin) { // fin = « AAAA-MM » : période de mois, ex. nov.-déc. 1954 (Bap 11/12)
  const [y, m, j] = String(d || '').split('-').map(Number); if (!y) return '';
  const M = court ? MOIS_C : MOIS;
  const [y2, m2] = String(fin || '').split('-').map(Number);
  if (m && y2 === y && m2 && m2 !== m) return M[m - 1] + '–' + M[m2 - 1] + ' ' + y;
  return (j ? j + ' ' : '') + (m ? M[m - 1] + ' ' : '') + y;
}
// date de publication → « Publié le jj/mm/aaaa » (accepte 2025-03-12, 12/03/2025 ou 12 mars 2025)
function pubFr(v) {
  const s = String(v).trim(); let d, m, y, k;
  if ((k = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) [y, m, d] = [k[1], k[2], k[3]];
  else if ((k = s.match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})$/))) [d, m, y] = [k[1], k[2], k[3]];
  else if ((k = s.match(/^(\d{1,2})(?:er|ᵉʳ)?\s+(\S+)\s+(\d{4})$/i)) && MOIS.indexOf(k[2].toLowerCase()) >= 0) [d, m, y] = [k[1], MOIS.indexOf(k[2].toLowerCase()) + 1, k[3]];
  else return `${SITE.libelles.publie} ${s}`;
  const z = n => String(n).padStart(2, '0');
  return `${SITE.libelles.publie} ${+d} ${MOIS[m - 1]} ${y}`;
}
let friseCtx = null, friseZone = null;
function placeFrise() {
  const z = friseZone; if (!z || !document.body.contains(z.zone)) return;
  const dans = (document.documentElement.dataset.frise || 'papier') === 'bandeau';
  (dans ? z.hero : z.wz).append(...z.els); z.zone.hidden = dans;
}
function redrawFrise() { if (friseCtx && document.body.contains(friseCtx.box)) drawFrise(friseCtx.box, friseCtx.det, friseCtx.cap); }
function drawFrise(box, det, cap) {
  friseCtx = { box, det, cap };
  if (cap) cap.textContent = typo(FRISE.titre || '');
  const evs = [...(FRISE.evenements || [])].filter(e => e.affiche !== false && /^\d{4}/.test(e.date || '')).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  box.replaceChildren(); det.replaceChildren();
  if (!evs.length) { box.hidden = true; return; } box.hidden = false;
  const track = el('div', 'frise-track'); const axe = el('div', 'frise-axe'); track.append(axe); box.append(track);
  const NIV = ['haut-1', 'bas-1', 'haut-2', 'bas-2'];
  const btns = evs.map((e, i) => {
    const b = el('button', 'frise-ev ' + NIV[i % 4]); b.type = 'button';
    b.append(el('span', 'fe-date', dateFr(e.date, true, e.fin)), el('span', 'fe-nom', typo(e.court || e.titre || '')));
    let prevY = i && evs[i - 1].date.slice(0, 4);
    if (!i || prevY !== e.date.slice(0, 4)) b.classList.add('an');   // première date de l'année : point plus marqué
    b.onclick = () => show(i, true);
    track.append(b); return b;
  });
  function show(i, fix) {
    const e = evs[i];
    btns.forEach((b, k) => b.classList.toggle('on', k === i));
    det.replaceChildren(); det.classList.remove('vide');
    const c = el('div', 'fd-card');
    c.append(el('span', 'fd-date', dateFr(e.date, false, e.fin)), el('b', null, typo(e.titre || e.court || '')));
    if (e.texte) c.append(el('p', null, typo(e.texte)));
    if (e.suspense) { // événement d'un épisode à paraître : encart flouté, pour le suspense (Bap 11/12). Retirer « suspense » à la parution.
      c.classList.add('fd-suspense'); [...c.children].slice(1).forEach(x => { x.classList.add('fd-flou'); x.setAttribute('aria-hidden', 'true'); });
      c.append(el('p', 'fd-suite', typo(SITE.frise?.suspense_texte || '…')));
    }
    const ep = e.article && EPS.find(x => x.slug === e.article);
    if (ep) { const a = el('a', null, `${ep.numero}: ${ep.title} →`); a.href = '#' + ep.slug; c.append(a); }
    else if (e.article && SITE.episodes_fr?.[e.article]) { const x = SITE.episodes_fr[e.article]; const a = el('a', null, `${x.numero}: ${x.title} (in French) →`); a.href = '/fr/' + e.article + '/'; a.hreflang = 'fr'; c.append(a); }
    det.append(c, aide); window.typoFr?.(c);
    if (fix && !matchMedia('(hover: hover)').matches) btns[i].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }
  // espacement : « mixte » (par défaut, choix de Bap 3/12 : moitié rang, moitié temps), « reguliere » ou « temps » (à l'échelle)
  const echelle = new URLSearchParams(location.search).get('frise') || FRISE.echelle || 'mixte';
  const tps = e => { const [y, m, j] = e.date.split('-').map(Number); return y + ((m || 1) - 1) / 12 + ((j || 1) - 1) / 365; };
  let centree = false;
  const layout = () => {
    const W = box.clientWidth, n = evs.length, pad = 56;
    let xs;
    if (echelle === 'reguliere' || n < 2) {
      const step = Math.max(n > 1 ? (W - 2 * pad) / (n - 1) : 0, 54);
      xs = evs.map((e, i) => n > 1 ? pad + i * step : W / 2);
    } else {
      const a = echelle === 'temps' ? 0 : 0.5, t0 = tps(evs[0]), t1 = tps(evs[n - 1]) || t0 + 1, ecart = echelle === 'temps' ? 8 : 54;
      // on resserre la largeur de base tant que les écarts minimum font déborder la frise
      let L = W - 2 * pad;
      for (let k = 0; k < 12; k++) {
        xs = evs.map((e, i) => pad + (a * i / (n - 1) + (1 - a) * (tps(e) - t0) / (t1 - t0)) * L);
        for (let i = 1; i < n; i++) xs[i] = Math.max(xs[i], xs[i - 1] + ecart);
        const trop = xs[n - 1] - (W - pad); if (trop <= 0.5 || L < ecart * (n - 1)) break;
        L -= trop;
      }
    }
    track.style.width = Math.max(W, xs[n - 1] + pad) + 'px';
    // à l'arrivée, frise centrée sur l'événement choisi (site.json frise.centre = date, Bap 11/12 : 1er brevet de Joliot)
    if (!centree && W > 0) { centree = true; const k = evs.findIndex(e => e.date === SITE.frise?.centre); if (k >= 0) box.scrollLeft = Math.max(0, xs[k] - W / 2); }
    requestAnimationFrame(() => box.classList.toggle('defile', box.scrollWidth > box.clientWidth + 2));
    btns.forEach((b, i) => {
      const g = Math.min(i ? xs[i] - xs[i - 1] : 1e9, i < n - 1 ? xs[i + 1] - xs[i] : 1e9);
      b.style.left = xs[i] + 'px'; b.style.setProperty('--lmax', Math.max(40, Math.min(240, g * 2 - 6)) + 'px');
    });
  };
  layout(); const ro = new ResizeObserver(layout); ro.observe(box); cleanup.push(() => ro.disconnect());
  // l'encart du premier événement est affiché d'emblée ; un clic (ou un toucher) sur un autre le remplace
  // aucun encart tant qu'on n'a pas cliqué : seulement l'invitation ; après un clic, l'encart et l'aide
  const aide = el('p', 'fd-aide', typo('Click on an event to find out more.'));
  det.classList.add('vide'); det.append(el('p', 'fd-aide fd-invite', typo('Click on an event to find out more.')));
}

/* ------------------------------------------------------------ article */
function renderArticle(ep) {
  const o = OVR[ep.slug];
  (o?.html ? Promise.resolve(sanitize(o.html)) : fetch(`articles/${ep.slug}.html`).then(r => r.text())).then(html => {
    const i = EPS.indexOf(ep), L = SITE.libelles;
    const w = el('div', 'wrap');
    const head = el('header', 'post-head');
    const meta = el('div', 'meta'); const A = SITE.article || {};
    if (A.numero !== false) meta.append(el('span', 'num', ep.numero));
    // « Publié le jj/mm/aaaa », sans le nom de l'auteur (Bap 9/12) ; date manquante : texte de rappel
    const par = '';
    meta.append(el('span', ep.publication ? null : 'manque', (ep.publication ? pubFr(ep.publication) : L.publication_manquante) + par));
    if (A.temps_de_lecture !== false) meta.append(el('span', null, `${ep.minutes} ${L.lecture}`));
    head.append(meta, el('h1', null, ep.title), el('p', 'sub', ep.subtitle));
    if (ep.fr) { const o = el('p', 'original', (L.ecrit_en_francais || 'Originally written in French') + ' · '); const a = el('a', null, L.lire_original || 'Read the original'); a.href = '/fr/' + ep.fr + '/'; a.hreflang = 'fr'; o.append(a); head.append(o); }
    if (ep.cover && A.couverture) { const f = el('figure', 'cover'); const im = el('img'); im.src = ep.cover; im.alt = `Cover: ${ep.numero ? ep.numero + ', ' : ''}“${ep.title}”`; f.append(im); w.append(f); }

    const lay = el('div', 'layout');
    const toc = el('nav', 'toc'); toc.setAttribute('aria-label', L.sommaire); toc.append(el('p', null, L.sommaire));   // zones de navigation nommées pour les lecteurs d'écran (audit 14/12)
    const ol = el('ol'); toc.append(ol);
    const tm = el('details', 'toc-mobile'); tm.append(el('summary', null, L.sommaire)); const ol2 = el('ol'); tm.append(ol2);
    ep.toc.filter(([, , niveau]) => niveau !== 3).forEach(([id, label, niveau]) => {   // sommaire : grands titres seulement, sans les intertitres (Bap 10/12)
      for (const list of [ol, ol2]) { const li = el('li', niveau === 3 ? 'sous' : null); const a = el('a', null, typo(label)); a.href = '#' + ep.slug; a.dataset.anchor = id; li.append(a); list.append(li); }
    });
    const main = el('div'); main.innerHTML = html;   // contenu produit par build.py (ou modifié en ligne)
    main.querySelectorAll('svg.reaction-chaine').forEach(s => { s.replaceChildren(); avecScript('reactionChaine', 'chaine.js', s, () => window.reactionChaine(s, cleanup)); });   // animation réaction en chaîne (chaine.js)
    if (o?.html) {
      // sommaire recalculé à partir des intertitres modifiés ; polices choisies dans le texte chargées
      for (const list of [ol, ol2]) list.replaceChildren();
      main.querySelectorAll('.post h2[id]').forEach(h => {   // sans les intertitres h3 (Bap 10/12)
        const c = h.cloneNode(true); c.querySelectorAll('.h-icon').forEach(x => x.remove());
        for (const list of [ol, ol2]) { const li = el('li', h.tagName === 'H3' ? 'sous' : null); const a = el('a', null, c.textContent.trim()); a.href = '#' + ep.slug; a.dataset.anchor = h.id; li.append(a); list.append(li); }
      });
      (html.match(/font-family:\s*&quot;([^&]+)&quot;|font-family:\s*"([^"]+)"/g) || []).forEach(m => { const f = m.match(/(?:&quot;|")([^&"]+)/); if (f) window.RG?.loadFont(f[1]); });
    }
    // la date « Ce jour-là » ouvre l'article
    const art = main.querySelector('.post'), styleDate = (A.date_ce_jour_la || 'ephemeride').startsWith('ephemeride') ? 'ephemeride' : A.date_ce_jour_la;
    if ((A.date_ce_jour_la || '') === 'ephemeride-ancienne' && !document.documentElement.dataset.date) document.documentElement.dataset.date = 'ancienne';
    if (styleDate === 'ephemeride') {
      // feuille d'éphéméride : mois, jour, année
      const m = ep.date.match(/^(\S+)\s+(\S+)\s+(\d{4})$/);
      if (m) {
        const f = el('div', 'ephemeride'); f.setAttribute('role', 'img'); f.setAttribute('aria-label', ep.date);
        f.append(el('span', 'eph-mois', m[2]), el('span', 'eph-jour', m[1]), el('span', 'eph-an', m[3]));
        // variante « ancienne » : feuille jaunie, jour de la semaine, chiffres Didot
        const [y, mo, d] = ep.iso.split('-').map(Number);
        const jourSem = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(Date.UTC(y, mo - 1, d)).getUTCDay()];
        const g = el('div', 'ephemeride-ancienne'); g.setAttribute('role', 'img'); g.setAttribute('aria-label', `${jourSem} ${ep.date}`);
        g.append(el('span', 'epa-an', m[3]), el('span', 'epa-mois', m[2]), el('span', 'epa-jour', m[1]), el('span', 'epa-sem', jourSem));
        art.prepend(f, g);
      }
    }
    main.prepend(head, tm);   // titre et sous-titre alignés sur la colonne de texte
    const A2 = SITE.article || {};
    main.querySelectorAll('details.sources:not(.notes)').forEach(d => d.open = A2.sources_ouvertes !== false);
    main.querySelectorAll('details.notes').forEach(d => d.open = A2.notes_ouvertes !== false);
    // bloc « Notes » en fin d'article : masqué (Bap, 7/12) ; chaque note reste lisible au survol, au clic sur [n] et dans la marge. Rétablir : site.json article.bloc_notes = true
    if (A2.bloc_notes === false) main.querySelectorAll('details.notes').forEach(d => d.remove());
    // sources : pas d'espace avant le texte ; la recommandation de lecture finale devient l'étiquette « À lire absolument » (plus bas)
    main.querySelectorAll('details.sources:not(.notes) li').forEach(li => { const t = li.firstChild; if (t?.nodeType === 3) t.nodeValue = t.nodeValue.replace(/^[\s\u00a0\u202f]+/, ''); });
    // le doigt 👉 des renvois vers un autre article devient la flèche des sources, en sarcelle
    main.querySelectorAll('.renvoi').forEach(n => n.replaceWith((n.querySelector('.renvoi-av')?.textContent || '') + '👉'));   // versions retouchées en ligne enregistrées avec la flèche
    { const w = document.createTreeWalker(main, NodeFilter.SHOW_TEXT, { acceptNode: n => n.nodeValue.includes('👉') ? 1 : 2 }); const ns = []; while (w.nextNode()) ns.push(w.currentNode);
      // la parenthèse (ou le crochet) ouvrante qui précède la flèche reste collée à elle : jamais « ( » seule en fin de ligne (Bap, 8/12)
      ns.forEach(n => { const parts = n.nodeValue.split('👉'); const f = document.createDocumentFragment(); let av = '';
        parts.forEach((x, i) => { if (i) { const t = document.createElement('template'); t.innerHTML = '<span class="renvoi">' + (av ? '<span class="renvoi-av">' + av + '</span>' : '') + '<span class="fl-renvoi" role="img" aria-label="see" style="display:inline-block;width:.95em;height:.95em;border-radius:.23em;background:#1f6461;background:var(--sarcelle,#1f6461);vertical-align:-.12em;margin-left:.3em;position:relative"></span>\u00a0</span>'; f.append(t.content.firstChild); x = x.replace(/^[\s\u00a0\u202f]+/, ''); }
          av = '';
          if (i < parts.length - 1) { const m = x.match(/[(\[][\s\u00a0\u202f]*$/); if (m) { av = m[0].trim(); x = x.slice(0, m.index); } }
          if (x) f.append(x); });
        n.replaceWith(f); }); }
    // flèche façon emoji ➡️ : SVG en ligne, net à toutes les tailles
    main.querySelectorAll('details.sources:not(.notes) li').forEach(li => { if (li.querySelector(':scope > .fl')) return;
      const t = document.createElement('template'); t.innerHTML = '<svg class="fl" viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="5.5"/><path d="M5.5 12h12M12.5 6.5l5.5 5.5-5.5 5.5"/></svg>'; li.prepend(t.content.firstChild); });
    main.querySelectorAll('details.sources:not(.notes)').forEach(d => {
      let p = d.querySelector(':scope > ul + p');
      const li = d.querySelector(':scope > ul > li:last-child');
      if (!p && li && li.textContent.length > 150 && /ouvrage|livre|mémoires|retrace|récit|book|memoir|traces/i.test(li.textContent)) {
        p = el('p'); li.querySelector(':scope > .fl')?.remove(); p.append(...li.childNodes); li.closest('ul').after(p); li.remove();
      }
      if (p) {   // « À lire absolument » : une étiquette sur LA référence, texte au survol (Bap 11/12) ; l'ancien encart en bas de page n'existe plus (Bap 13/12)
        const nz = s => s.replace(/[’']/g, "'").replace(/[\s  ]+/g, ' ').trim().toLowerCase();
        const titres = [...p.querySelectorAll('em, i')].map(x => nz(x.textContent)).filter(x => x.length > 6);
        const lis = [...d.querySelectorAll(':scope > ul > li')];
        let refs = lis.filter(x => titres.some(t => nz(x.textContent).includes(t))).slice(0, 1);
        if (!refs.length) {   // pas de titre en italique (ex. conférences Nobel) : la ou les références qui partagent le plus de mots avec le texte
          const mots = new Set(nz(p.textContent).split(/[^a-zà-ÿ0-9]+/).filter(m => m.length > 3));
          const sc = lis.map(x => new Set(nz(x.textContent).split(/[^a-zà-ÿ0-9]+/).filter(m => mots.has(m))).size), max = Math.max(0, ...sc);
          if (max >= 3) refs = lis.filter((x, i) => sc[i] === max).slice(0, 2);
        }
        refs.forEach((ref, k) => { if (ref.classList.contains('a-lire')) return;
          ref.classList.add('a-lire');   // étiquette = vrai bouton : Tab + Entrée ouvrent la bulle, texte lu par les lecteurs d'écran (audit 13/12)
          const tag = el('button', 'a-lire-tag', (L.pour_aller_plus_loin || 'À lire absolument')); tag.type = 'button'; tag.setAttribute('aria-expanded', 'false');
          const fl = ref.querySelector(':scope > .fl'); if (fl) fl.after(tag); else ref.prepend(tag);
          const tx = el('span', 'a-lire-texte'); tx.hidden = true; tx.id = 'a-lire-texte-' + k; tag.setAttribute('aria-describedby', tx.id); tx.append(...[...p.childNodes].map(n => n.cloneNode(true))); ref.append(tx);
        });
        p.remove();
      }
    });
    { // « Une remarque sur cet épisode ? » : juste après « Ce jour-là », au-dessus de « À lire absolument » (Bap 10/12)
      main.querySelectorAll('.contact-ligne').forEach(n => n.remove());   // une version enregistrée en mode Texte peut en contenir une
      const cl = contactLigne(ep), sg = main.querySelector('.post > p.signature');
      if (cl) { const cible = main.querySelector('.post aside.next') || main.querySelector('details.notes, details.sources'); if (sg) sg.after(cl); else if (cible) cible.before(cl); else (main.querySelector('.post') || main).append(cl); }
    }
    { // boutons de partage discrets, juste sous « Une remarque ? » (Bap 10/12 : copier, email, LinkedIn, X)
      main.querySelectorAll('.partage-ligne').forEach(n => n.remove());
      const pl = partageLigne(ep), avant = main.querySelector('.post > .contact-ligne') || main.querySelector('.post > p.signature');
      if (pl) { if (avant) avant.after(pl); else (main.querySelector('.post') || main).append(pl); }
    }
    { // abonnement par email : encart à part, juste sous « Au prochain numéro » (Bap 10/12)
      main.querySelectorAll('.abo').forEach(n => n.remove());
      const ab = abonnementBloc(ep);
      if (ab) { const nx = main.querySelector('.post aside.next'); if (nx) { const box = el('aside', 'next abo-seul'); box.append(ab); nx.after(box); } else { const c = main.querySelector('details.notes, details.sources'); const box = el('aside', 'next abo-seul'); box.append(ab); if (c) c.before(box); else (main.querySelector('.post') || main).append(box); } }
    }
    { // ordre de fin (Bap 10/12, « article d'abord ») : Ce jour-là, remarque et partage (placés ci-dessus), notes, sources, au prochain numéro, abonnement
      const post = main.querySelector('.post') || main, sg = post.querySelector(':scope > p.signature');
      const der = [...post.querySelectorAll(':scope > details.notes, :scope > details.sources')].pop();
      // sans « Ce jour-là », la remarque et le partage suivent les sources
      const fin = [...(sg ? [] : [post.querySelector(':scope > .contact-ligne'), post.querySelector(':scope > .partage-ligne')]), post.querySelector(':scope > aside.next:not(.abo-seul)'), post.querySelector(':scope > aside.abo-seul')];
      if (der) { let ap = der; fin.forEach(n => { if (n) { ap.after(n); ap = n; } }); }
    }
    lay.append(toc, main, el('div'));
    w.append(lay);

    const pg = el('nav', 'pager'); pg.setAttribute('aria-label', /^fr/.test(document.documentElement.lang) ? 'Autres épisodes' : 'Other episodes');
    const mk = (e, _lab, cls) => { const lab = (cls === 'pv' ? '← ' : '') + e.numero + (cls === 'nx' ? ' →' : ''); return mk2(e, lab, cls); };
    const mk2 = (e, lab, cls) => { const a = el('a', cls); a.href = '#' + e.slug; a.append(el('small', null, lab), el('b', null, e.title)); return a; };
    if (EPS[i - 1]) pg.append(mk(EPS[i - 1], '← ' + L.precedent, 'pv'));
    else { const a = el('a', 'pv'); a.href = '#episodes'; a.append(el('small', null, '←'), el('b', null, L.retour)); pg.append(a); }
    if (EPS[i + 1]) pg.append(mk(EPS[i + 1], L.suivant + ' →', 'nx'));
    main.append(pg);   // centré sur le corps de l’article (Bap, 4/12)
    window.typoFr?.(w);   // espaces insécables : toujours appliquées, quel que soit le texte
    collerNotes(w);
    view.replaceChildren(w);
    document.body.dataset.vue = 'article';
    document.title = `${ep.title} · ${typo(SITE.titre)}`;

    appliquerTailles(); requestAnimationFrame(geometrieImages);
    setupTocSpy(toc, main); requestAnimationFrame(centrerToc);
    setupProgress(main);
    emoDessiner(main, ep);   // émotions sur un passage (Bap 14/12)
    if (pendingY !== null) { const y = pendingY; pendingY = null; requestAnimationFrame(() => scrollTo(0, y)); }
    else if (pendingAnchor) { const a = pendingAnchor; pendingAnchor = null; requestAnimationFrame(() => goAnchor(a)); } else scrollTo(0, 0);
  });
}

function goAnchor(id) {
  const t = document.getElementById(id); if (!t) return;
  if (t.tagName === 'DETAILS') { t.open = true; t.classList.add('flash'); setTimeout(() => t.classList.remove('flash'), 1600); }
  t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  placerRetour(id);
}

function setupTocSpy(toc, main) {
  const links = [...toc.querySelectorAll('a')], ids = new Set(links.map(a => a.dataset.anchor));
  const titre = new Map(); let sec = null;   // chaque intertitre h3 renvoie au grand titre h2 qui le précède : le sommaire n'affiche que les h2, la barre moutarde y reste (Bap 18/12)
  main.querySelectorAll('h2[id], h3[id]').forEach(h => { if (ids.has(h.id)) sec = h.id; titre.set(h, ids.has(h.id) ? h.id : sec); });
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { const id = titre.get(e.target); links.forEach(a => a.classList.toggle('on', a.dataset.anchor === id)); }
  }), { rootMargin: '-10% 0px -75% 0px' });
  titre.forEach((_, h) => io.observe(h));
  cleanup.push(() => io.disconnect());
}

function setupProgress(main) {
  const bar = $('#progress');
  // bouton « retour en haut » : apparaît une fois le début de l'article dépassé
  let haut = $('#haut');
  if (!haut) { haut = el('button', 'haut'); haut.id = 'haut'; haut.type = 'button'; haut.title = haut.ariaLabel = 'Back to top';
    haut.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 14l6-6 6 6"/></svg>'; document.body.append(haut);
    haut.onclick = () => scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  const on = () => { const r = main.getBoundingClientRect(); const p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight))); bar.style.width = (p * 100).toFixed(1) + '%';
    haut.classList.toggle('vu', scrollY > innerHeight * 0.9); };
  addEventListener('scroll', on, { passive: true }); on();
  cleanup.push(() => { removeEventListener('scroll', on); haut.classList.remove('vu'); });
}

/* ------------------------------------------------------------ clics */
document.addEventListener('click', ev => {
  const a = ev.target.closest('a[data-anchor]');
  if (a && /^\/fr\//.test(a.getAttribute('href'))) { if (a.classList.contains('term') && matchMedia('(hover: none)').matches && popFor !== a) { ev.preventDefault(); showPop(a); } return; }
  if (a) {
    const touch = matchMedia('(hover: none)').matches;
    if (a.classList.contains('term') && touch && popFor !== a) { ev.preventDefault(); showPop(a); return; }
    const slug = a.getAttribute('href').slice(1), id = a.dataset.anchor;
    const lien = a.classList.contains('term') ? a : a.closest('.pop') ? popFor : null;
    ev.preventDefault(); hidePop(true);
    if (lien) memoriserLecture(lien, slug, id);
    if (ROUTE() === slug) goAnchor(id); else { pendingAnchor = id; ALLER(slug); }
    return;
  }
  const al = ev.target.closest('.post li.a-lire .a-lire-tag')?.closest('li.a-lire');   // « À lire absolument » au doigt : un toucher ouvre, un second ferme
  if (al && !ev.target.closest('a')) { if (popFor === al) hidePop(true); else showPop(al); return; }
  const fn = ev.target.closest('.fn-ref');
  if (fn) {
    if (innerWidth >= 1320) { const f = fn.parentElement; f.classList.add('hl'); setTimeout(() => f.classList.remove('hl'), 1400); }
    else if (popFor === fn) hidePop(true); else showPop(fn);
    return;
  }
  const im = ev.target.closest('.post figure:not(.eq) img');
  if (im) { $('#lb img').src = im.src; const fc = im.closest('figure').querySelector('figcaption'); $('#lb p').replaceChildren(...(fc ? [...fc.childNodes].map(n => n.cloneNode(true)) : [])); $('#lb').showModal(); document.activeElement?.blur?.(); return; }
  if (ev.target.closest('#lb')) { $('#lb').close(); return; }
  if (!ev.target.closest('.pop')) hidePop(true);
});


/* ------------------------------------------------------------ retour à la lecture */
// quand on suit un encart, on garde l'endroit où l'on lisait : un bouton se place juste sous
// l'encart, et une pastille flottante prend le relais dès que ce bouton sort de l'écran
let retour = null, rlIO = null;
const pastille = el('div', 'retour-lecture'); pastille.hidden = true; document.body.append(pastille);
const RL_ICONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>';
function rlBouton(cls) {
  const ep = EPS.find(e => e.slug === retour.slug);
  const b = el('button', cls); b.type = 'button'; b.innerHTML = RL_ICONE;
  const t = el('span', null); t.append(el('b', null, 'Back to where I was'), el('small', null, typo(ep.title))); b.append(t);
  b.onclick = revenirLecture; return b;
}
function oublierLecture() {
  retour = null; pastille.classList.remove('vu'); rlIO?.disconnect(); rlIO = null;
  document.querySelectorAll('.rl-encart').forEach(e => e.remove());
}
// pas de bouton quand l'encart suit de près le mot (même article, moins de 3/4 d'écran d'écart)
function encartProche(lien, slugCible, id) {
  if (slugCible !== ROUTE() || !lien) return false;
  const c = document.getElementById(id); if (!c) return false;
  const r = lien.getBoundingClientRect(), e = c.getBoundingClientRect();
  return e.top >= r.top - 40 && e.top - r.bottom < innerHeight * 0.75;
}
function memoriserLecture(lien, slugCible, id) {
  const slug = ROUTE(); if (!EPS.some(e => e.slug === slug)) return;
  oublierLecture(); if (encartProche(lien, slugCible, id)) return;
  retour = { slug, y: scrollY };
  const x = el('button', 'rl-x', '×'); x.type = 'button'; x.title = x.ariaLabel = 'Close'; x.onclick = oublierLecture;
  pastille.replaceChildren(rlBouton('rl-go'), x); pastille.hidden = false;
}
// appelé une fois l'encart affiché : bouton sous l'encart + pastille si on s'en éloigne
function placerRetour(id) {
  if (!retour) return;
  const cible = document.getElementById(id);
  if (!cible || !cible.matches('.encart')) { pastille.classList.add('vu'); return; }
  document.querySelectorAll('.rl-encart').forEach(e => e.remove());
  const w = el('div', 'rl-encart'); w.append(rlBouton('rl-in')); cible.after(w);
  rlIO?.disconnect();
  rlIO = new IntersectionObserver(([e]) => pastille.classList.toggle('vu', !!retour && !e.isIntersecting));
  rlIO.observe(w);
}
function revenirLecture() {
  if (!retour) return; const { slug, y } = retour; oublierLecture();
  if (ROUTE() === slug) scrollTo({ top: y, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  else { pendingY = y; ALLER(slug); }
}

/* ------------------------------------------------------------ contact : une remarque sur l'épisode (Bap, 4/12) */
// une ligne discrète juste après « Ce jour-là » ; au clic, une petite fenêtre : message, adresse en option, pièce jointe.
// Envoi par Basin (site.json « contact.action » = https://usebasin.com/f/<id>) : l'adresse de Bap n'est jamais dans la page.
const CT_PLUME = '<svg class="ct-plume" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 3.5c-7 0-12.5 4-13.5 11.5l-1.5 4.5 4.5-1.5c7.5-1 11.5-6.5 10.5-14.5z"/><path d="M5.5 19.5 15 10"/></svg>';
// abonnement par email (Brevo, choix de Bap 10/12) : encart à part (aside.next.abo-seul) sous « Au prochain numéro » et sur l'accueil. site.json « abonnement » :
// textes + action (adresse du formulaire Brevo). Sans action : aperçu dans la maquette, rien sur le site public (publier.py).
function abonnementBloc(ep) {
  if (!SITE.abonnement) return null;
  // textes modifiables dans Réglages > Contact (clés abo_… du document reglages/contact), sinon ceux de site.json (Bap 10/12)
  const A = { ...SITE.abonnement }; ['titre', 'texte', 'placeholder', 'bouton', 'merci', 'erreur'].forEach(k => { if (CTXT['abo_' + k]) A[k] = CTXT['abo_' + k]; });
  const d = el('div', 'abo');
  d.append(el('p', 'abo-titre', typo(A.titre || 'Recevoir le prochain épisode')));
  if (A.texte) d.append(el('p', 'abo-texte', typo(A.texte)));
  const f = el('form', 'abo-form'); f.method = 'post'; f.action = A.action || '#';
  const lab = el('label', 'abo-champ'); lab.append(el('span', 'abo-cache', A.placeholder || 'Votre adresse email'));
  const inp = el('input'); inp.type = 'email'; inp.name = 'EMAIL'; inp.required = true; inp.autocomplete = 'email'; inp.placeholder = A.placeholder || 'Votre adresse email'; lab.append(inp);
  const piege = el('input', 'abo-cache'); piege.type = 'text'; piege.name = 'email_address_check'; piege.value = ''; piege.tabIndex = -1; piege.autocomplete = 'off'; piege.setAttribute('aria-hidden', 'true');
  const b = el('button', 'abo-bouton', A.bouton || 'M’abonner'); b.type = 'submit';
  const st = el('p', 'abo-statut'); st.setAttribute('role', 'status');
  f.append(lab, piege, b, st); d.append(f);
  const dire = (t, err) => { st.textContent = typo(t); st.classList.toggle('erreur', !!err); };
  f.onsubmit = async ev => {
    ev.preventDefault(); if (!inp.checkValidity()) { inp.reportValidity(); return; }
    // hors du site public (maquette, aperçu local) : rien n'est envoyé à Brevo
    if (!A.action || !/(^|\.)histoiredelatome\.com$/.test(location.hostname)) { dire(A.apercu || 'Aperçu : rien n’est envoyé depuis la maquette.'); return; }
    b.disabled = true;
    const fd = new FormData(f); fd.append('locale', document.documentElement.lang || 'fr'); fd.append('html_type', 'simple');
    try {
      // point 4 (audit 10/12 soir, Bap) : on lit la réponse de Brevo ; adresse refusée → message d'erreur au lieu de « Merci ».
      // Si le navigateur ne peut pas lire la réponse, envoi « à l'aveugle » comme avant (une coupure réseau donne toujours l'erreur).
      const url = A.action + (A.action.includes('?') ? '&' : '?') + 'isAjax=1';
      let refus = false;
      try { const r = await fetch(url, { method: 'POST', body: fd }); const j = await r.json().catch(() => null); refus = !r.ok || j?.success === false; }
      catch (e) { await fetch(url, { method: 'POST', body: fd, mode: 'no-cors' }); }
      if (refus) { b.disabled = false; dire(A.erreur || 'L’inscription n’a pas abouti. Réessayez dans un instant.', true); return; }
      d.classList.add('abo-ok'); f.replaceChildren(st); dire(A.merci || 'Merci ! Un email de confirmation vient de vous être envoyé.');
      window.umami?.track?.('Abonnement', { episode: ep?.title || '' });
    } catch (e) { b.disabled = false; dire(A.erreur || 'L’inscription n’a pas abouti. Réessayez dans un instant.', true); }
  };
  return d;
}
const PT_ICO = {
  lien: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"/></svg>',
  mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.5 7 8.5 6.5L20.5 7"/></svg>',
  linkedin: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3.5"/><path d="M8 10.5V17M8 7.4v.1M12 17v-6.5M12 13.4c0-1.7 1-2.9 2.5-2.9s2.5 1 2.5 2.9V17"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 4h4.2l10.8 16h-4.2z"/><path d="M19.2 4l-5.9 6.7M10.7 13.3 4.8 20"/></svg>',
  natif: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3.5M7.5 8 12 3.5 16.5 8"/><path d="M8 11H6.5A1.5 1.5 0 0 0 5 12.5v7A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5H16"/></svg>'
};
function partageUrl(ep) {
  if (/(^|\.)histoiredelatome\.com$/.test(location.hostname) && !/\/(fr|en)\/?$/.test(location.pathname)) return location.origin + location.pathname;
  return 'https://histoiredelatome.com/' + (document.documentElement.lang === 'en' ? 'en' : 'fr') + '/' + ep.slug + '/';
}
function partageLigne(ep) {
  if (!ep || ep.pending) return null;
  const L = SITE.libelles || {}, url = partageUrl(ep), titre = ep.title;
  // les deux libellés occupent la même case : « Lien copié » remplace « Partager cet épisode » sans rien décaler (Bap 11/12)
  const p = el('div', 'partage-ligne'), lab = el('span', 'partage-label'), copie = L.partage_copie || 'Lien copié';
  const vivant = el('span', 'pt-vivant'); vivant.setAttribute('aria-live', 'polite');   // « Lien copié » annoncé aux lecteurs d'écran (audit 10/12 soir)
  const lc = el('span', 'pl-copie', copie); lc.setAttribute('aria-hidden', 'true');
  lab.append(el('span', 'pl-partage', L.partage || 'Partager cet épisode'), lc, vivant);
  const ico = el('span', 'partage-icones');
  const bouton = (cle, nom, tag) => { const b = el(tag || 'a', 'partage-btn pt-' + cle); b.innerHTML = PT_ICO[cle]; b.setAttribute('aria-label', nom); b.title = nom; return b; };
  const cp = bouton('lien', L.partage_copier || 'Copier le lien', 'button'); cp.type = 'button';
  cp.onclick = async () => {
    try { await navigator.clipboard.writeText(url); } catch (e) { const t = el('textarea'); t.value = url; document.body.append(t); t.select(); try { document.execCommand('copy'); } catch (e2) {} t.remove(); }
    vivant.textContent = copie; p.classList.add('copie'); clearTimeout(cp._t);
    cp._t = setTimeout(() => { vivant.textContent = ''; p.classList.remove('copie'); }, 2200);
  };
  const ml = bouton('mail', L.partage_email || 'Envoyer par email'); const remp = t => t.replace(/\{titre\}/g, titre).replace(/\{serie\}/g, (SITE.titre || '').replace(/'/g, '\u2019')).replace(/\{url\}/g, url);
  ml.href = 'mailto:?subject=' + encodeURIComponent(remp(L.partage_email_objet || 'À lire\u00a0: «\u00a0{titre}\u00a0»')) + '&body=' + encodeURIComponent(remp(L.partage_email_texte || 'Je pense que cet épisode d’{serie} va te plaire\u00a0: «\u00a0{titre}\u00a0».\n\n{url}'));
  const li = bouton('linkedin', L.partage_linkedin || 'Partager sur LinkedIn'); li.href = 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(url);
  const xx = bouton('x', L.partage_x || 'Partager sur X'); xx.href = 'https://x.com/intent/post?text=' + encodeURIComponent(titre) + '&url=' + encodeURIComponent(url);
  [li, xx].forEach(a => { a.target = '_blank'; a.rel = 'noopener nofollow'; });
  ico.append(cp, ml, li, xx);
  const nt = el('button', 'partage-natif'); nt.type = 'button'; nt.innerHTML = PT_ICO.natif; nt.append(el('span', null, L.partage_natif || 'Partager'));
  nt.onclick = () => navigator.share({ title: titre, url }).catch(() => {});
  if (navigator.share) p.classList.add('peut-partager');
  p.setAttribute('role', 'group'); p.setAttribute('aria-label', L.partage || 'Partager cet épisode');
  p.append(lab, ico, nt); return p;
}
function contactLigne(ep) {
  if (!SITE.contact) return null; const C = contactCfg();
  const p = el('p', 'contact-ligne');
  p.append((C.phrase || 'Une remarque sur cet épisode ?') + ' ');
  const b = el('button', 'contact-lien'); b.type = 'button'; b.innerHTML = CT_PLUME; b.append(el('span', null, C.lien || 'Écrivez-moi'));
  b.onclick = () => ouvrirContact(ep);
  p.append(b); return p;
}
let ctDlg = null;
function ouvrirContact(ep) {
  const C = contactCfg();
  if (!ctDlg) { ctDlg = el('dialog', 'contact-dlg'); document.body.append(ctDlg); ctDlg.addEventListener('click', e => { if (e.target === ctDlg) ctDlg.close(); }); }
  const d = ctDlg, MAX = 10 * 1024 * 1024;
  d.innerHTML = '<form class="contact-form" enctype="multipart/form-data">'
    + '<button type="button" class="ct-x" aria-label="Close">×</button>'
    + '<p class="ct-kicker">' + (C.kicker || 'Une remarque') + '</p><h2 class="ct-titre"></h2>'
    + '<label class="ct-champ"><span>' + (C.label_message || 'Votre message') + '</span><textarea name="message" rows="6" maxlength="5000" required placeholder="' + (C.placeholder || 'Une question, une précision, une coquille, une idée pour la suite…') + '"></textarea></label>'
    + '<label class="ct-champ"><span>' + (C.label_email || 'Votre adresse mail') + ' <i>' + (C.facultatif || '(facultatif, pour vous répondre)') + '</i></span><input type="email" name="email" autocomplete="email"></label>'
    + '<div class="ct-champ"><span>' + (C.label_fichier || 'Des fichiers') + ' <i>' + (C.fichier_aide || '(facultatif : images ou PDF, 10 Mo au total)') + '</i></span>'
    + '<label class="ct-fichier"><input type="file" name="attachments[]" multiple accept="image/*,.pdf"><b>' + (C.joindre || 'Joindre') + '</b><em></em></label></div>'
    + '<input type="text" name="site_web" tabindex="-1" autocomplete="off" class="ct-piege" aria-hidden="true">'
    + '<input type="hidden" name="sujet"><input type="hidden" name="episode">'
    + '<p class="ct-statut" role="status"></p>'
    + '<div class="ct-actions"><button type="submit" class="ct-envoyer">' + (C.envoyer || 'Envoyer') + '</button></div></form>';
  const f = d.querySelector('form'), st = d.querySelector('.ct-statut'), nom = f.querySelector('.ct-fichier em');
  d.querySelector('.ct-titre').textContent = ep.title;
  f.sujet.value = 'À propos de (EN) : ' + ep.title; f.episode.value = ep.title;
  const say = (t, err) => { st.textContent = t; st.classList.toggle('err', !!err); };
  f.querySelector('.ct-x').onclick = () => d.close();
  const pj = f.querySelector('input[type=file]');
  pj.onchange = () => { const xs = [...pj.files], tot = xs.reduce((s, x) => s + x.size, 0); nom.textContent = xs.map(x => x.name).join(', '); if (tot > MAX) { say(xs.length > 1 ? 'These files exceed 10 MB in total: please choose fewer.' : 'This file exceeds 10 MB: please choose a smaller one.', true); pj.value = ''; nom.textContent = ''; } else say(''); };
  f.onsubmit = async ev => {
    ev.preventDefault();
    if (!C.action) { say('Preview: sending will be enabled before going live.'); return; }
    const b = f.querySelector('.ct-envoyer'); b.disabled = true; say('Sending…');
    const fd = new FormData(f); const piege = fd.get('site_web'); fd.delete('site_web');   // champ piège : rempli seulement par les robots
    if (!fd.getAll('attachments[]').some(x => x.size)) fd.delete('attachments[]');
    try {
      const r = piege ? { ok: true, json: async () => ({}) } : await fetch(C.action, { method: 'POST', body: fd, headers: { Accept: 'application/json' } });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || String(j.success) === 'false') throw new Error(j.message || r.status);
      f.innerHTML = '<button type="button" class="ct-x" aria-label="Close">×</button><p class="ct-kicker">' + (C.kicker_merci || C.kicker || 'Une remarque') + '</p><h2 class="ct-titre">' + (C.merci || 'Merci, votre message est bien parti.') + '</h2><p class="ct-merci">' + (C.merci_suite || 'Je le lis avec attention.') + '</p><div class="ct-actions"><button type="button" class="ct-envoyer">' + (C.fermer || 'Close') + '</button></div>';
      f.querySelectorAll('.ct-x,.ct-envoyer').forEach(x => x.onclick = () => d.close());
    } catch (e) { b.disabled = false; say('Sending failed. Please try again in a moment.', true); }
  };
  d.showModal(); f.message.focus();
}

/* ------------------------------------------------------------ bulles au survol */
const pop = el('div', 'pop'); pop.hidden = true; document.body.append(pop);
let popFor = null, hideT = 0;
function showPop(t) {
  clearTimeout(hideT);
  const L = SITE.libelles;
  if (popFor && popFor !== t) lireOuvert(false);
  pop.replaceChildren(); pop.classList.remove('pop-lire');
  if (t.matches('li.a-lire')) {
    const tx = t.querySelector('.a-lire-texte'); if (!tx) return;
    pop.classList.add('pop-lire'); pop.append(el('span', 'pop-kicker', (L.pour_aller_plus_loin || 'À lire absolument')), ...[...tx.childNodes].map(n => n.cloneNode(true)));
  } else if (t.classList.contains('term')) {
    pop.append(el('b', null, t.dataset.term.replace(/^[a-zà-ÿ]/, c => c.toUpperCase())), document.createTextNode(t.dataset.def));
    const ep = EPS.find(e => e.slug === t.dataset.from);
    const f = el('span', 'from');
    const go = el('a', null, L.lire_encart + ' →'); go.href = t.getAttribute('href'); go.dataset.anchor = t.dataset.anchor;
    f.append(go);
    if (ep && ep.slug !== ROUTE()) f.append(document.createTextNode(` (${L.encart_dans} “${ep.title}”)`));
    pop.append(f);
  } else if (t.classList.contains('xref')) {
    const ep = EPS.find(e => ['#' + e.slug, '/en/' + e.slug + '/'].includes(t.getAttribute('href'))); if (!ep) return;
    if (ep.cover) { const im = el('img'); im.src = ep.cover; im.alt = ''; pop.append(im); }
    pop.append(el('span', 'from', `${ep.numero} · ${ep.date}`), el('b', null, ep.title), document.createTextNode(ep.subtitle));
  } else if (t.classList.contains('fn-ref')) {
    if (innerWidth >= 1320) return;
    const n = t.nextElementSibling.cloneNode(true); n.removeAttribute('id');
    pop.append(n);
  } else return;
  popFor = t; lireOuvert(true); pop.style.left = '0px'; pop.style.top = '0px'; pop.hidden = false;
  const W = document.documentElement.clientWidth, H = document.documentElement.clientHeight;
  const r = (t.matches('li.a-lire') && t.querySelector('.a-lire-tag') || t).getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
  const left = Math.min(Math.max(16, r.left + r.width / 2 - pw / 2), W - pw - 16);
  let top = r.bottom + 10; if (top + ph > H - 10) top = r.top - ph - 10;
  pop.style.left = left + 'px'; pop.style.top = Math.max(10, top) + 'px';
}
function lireOuvert(v) { if (popFor?.matches?.('li.a-lire')) popFor.querySelector('.a-lire-tag')?.setAttribute('aria-expanded', v); }   // « À lire absolument » : état de la bulle pour les lecteurs d'écran
function hidePop(now) {
  clearTimeout(hideT);
  const h = () => { lireOuvert(false); pop.hidden = true; popFor = null; };
  if (now) h(); else hideT = setTimeout(h, 220);
}
const POPS = '.post a.term, .post a.xref:not(.next-link), .fn-ref, .post li.a-lire .a-lire-tag';   // pas de bulle sur le bouton « Lire … » d'Au prochain numéro (Bap 10/12)
document.addEventListener('mouseover', e => {
  if (!matchMedia('(hover: hover)').matches) return;
  if (e.target.closest('.pop')) { clearTimeout(hideT); return; }
  let t = e.target.closest(POPS); if (t?.classList.contains('a-lire-tag')) t = t.closest('li.a-lire');   // « À lire absolument » : bulle au survol de l'étiquette seulement (Bap 13/12)
  if (t && t !== popFor) showPop(t); else if (t) clearTimeout(hideT);
});
document.addEventListener('mouseout', e => {
  if (!matchMedia('(hover: hover)').matches) return;
  if (e.target.closest(POPS + ', .pop')) hidePop(false);
});
// au doigt aussi : la bulle se ferme dès qu'on fait défiler la page (sinon elle reste collée à l'écran)
let popY = 0; new MutationObserver(() => { if (!pop.hidden) popY = scrollY; }).observe(pop, { attributes: true, attributeFilter: ['hidden'] });
addEventListener('scroll', () => { if (popFor && (matchMedia('(hover: hover)').matches || Math.abs(scrollY - popY) > 60)) hidePop(true); }, { passive: true });
addEventListener('keydown', e => { if (e.key === 'Escape') hidePop(true); });
document.addEventListener('focusout', e => { if (e.target.matches?.('.a-lire-tag') && popFor === e.target.closest('li.a-lire')) hidePop(false); });   // au clavier : la bulle se ferme quand on quitte l'étiquette


// ——— Émotions sur un passage (Bap 14/12) ———
// Le lecteur sélectionne un passage ; une petite barre propose 4 émotions ; l'icône et le compteur s'affichent dans la marge
// à la hauteur de la phrase (sur téléphone : le total du paragraphe, sous le paragraphe). Comptage PAR PHRASE depuis le 21/12 (Bap) :
// une émotion par lecteur et par phrase, plusieurs phrases possibles dans un paragraphe.
// Site public : compteurs partagés via le service Cloudflare (site.json « reactions.api ») ; maquette (sans adresse) :
// aperçu avec compteurs fictifs, choix gardés dans le navigateur. Les mots choisis ne sont visibles que du lecteur
// (et de Bap, par son lien privé ?reactions=CLE).
const EMO = [   // (Bap 14/12) clé coeur = mains qui applaudissent « Quel exploit ! » (Phosphor « hands-clapping »), clé bravo = ampoule « Je l’ignorais ! » (Phosphor « lightbulb »), tristesse (visage triste, sans larme), interrogation ; clés gardées pour le service Cloudflare ; icônes Phosphor sous licence MIT
  ['coeur', 'Quel exploit', '<g transform="scale(.09375)"><path class="plein" d="M160.22,24V8a8,8,0,0,1,16,0V24a8,8,0,0,1-16,0ZM196.1,41a7.91,7.91,0,0,0,4.17,1.17,8,8,0,0,0,6.84-3.83l8-13.11a8,8,0,0,0-13.68-8.33l-8,13.1A8,8,0,0,0,196.1,41Zm47.51,12.59a8,8,0,0,0-10.08-5.16l-15.06,4.85a8,8,0,0,0,2.46,15.62,8.15,8.15,0,0,0,2.46-.39l15.05-4.85A8,8,0,0,0,243.61,53.55ZM217,97.58a80.22,80.22,0,0,1-10.22,94c-.34,1.73-.72,3.46-1.19,5.18A80.17,80.17,0,0,1,58.77,216L23.5,155a26,26,0,0,1,19.24-38.79l-3-5.2a26,26,0,0,1,19.2-38.78L58.24,71A26,26,0,0,1,95.47,36.53,26.06,26.06,0,0,1,140.3,37l12.26,21.2A26.07,26.07,0,0,1,195.81,61ZM109.07,55l0,0h0l25,43.17a26,26,0,0,1,17.33-10L126.42,45a10,10,0,1,0-17.35,10ZM72.12,63l6.46,11.17a26.05,26.05,0,0,1,17.32-10L89.45,53A10,10,0,1,0,72.12,63Zm111.54,81-20.22-35a10,10,0,0,0-17.74,9.25L158.3,140a8,8,0,0,1-13.87,8l-36.5-63A10,10,0,1,0,90.58,95l26.05,45a8,8,0,0,1-13.87,8L71,93h0l0,0a10,10,0,0,0-17.33,10l35.22,61A8,8,0,0,1,75,172L54.72,137a10,10,0,0,0-17.34,10l35.27,61a64.12,64.12,0,0,0,117.42-15.44A63.52,63.52,0,0,0,183.66,144Zm19.41-38.42L181.93,69A10,10,0,0,0,164.55,79l33,57.05A80.2,80.2,0,0,1,207,161.51,64.23,64.23,0,0,0,203.07,105.58Z"/></g>'],
  ['bravo', 'Je l’ignorais', '<g transform="scale(.09375)"><path class="plein" d="M176,232a8,8,0,0,1-8,8H88a8,8,0,0,1,0-16h80A8,8,0,0,1,176,232Zm40-128a87.55,87.55,0,0,1-33.64,69.21A16.24,16.24,0,0,0,176,186v6a16,16,0,0,1-16,16H96a16,16,0,0,1-16-16v-6a16,16,0,0,0-6.23-12.66A87.59,87.59,0,0,1,40,104.49C39.74,56.83,78.26,17.14,125.88,16A88,88,0,0,1,216,104Zm-16,0a72,72,0,0,0-73.74-72c-39,.92-70.47,33.39-70.26,72.39a71.65,71.65,0,0,0,27.64,56.3A32,32,0,0,1,96,186v6h64v-6a32.15,32.15,0,0,1,12.47-25.35A71.65,71.65,0,0,0,200,104Zm-16.11-9.34a57.6,57.6,0,0,0-46.56-46.55,8,8,0,0,0-2.66,15.78c16.57,2.79,30.63,16.85,33.44,33.45A8,8,0,0,0,176,104a9,9,0,0,0,1.35-.11A8,8,0,0,0,183.89,94.66Z"/></g>'],
  ['triste', 'Triste', '<circle cx="12" cy="12" r="8.6"/><circle class="plein" cx="9" cy="10" r="1"/><circle class="plein" cx="15" cy="10" r="1"/><path d="M8.6 16.4a4.6 4.6 0 0 1 6.8 0"/>'],
  ['question', 'Je m’interroge', '<circle cx="12" cy="12" r="8.6"/><path d="M9.6 9.6a2.5 2.5 0 0 1 4.8.9c0 1.6-2.4 2-2.4 3.4"/><circle class="plein" cx="12" cy="16.6" r="1"/>']
];
const EMO_DEMO = [[1, 0, { coeur: 12, bravo: 3 }], [1, 2, { question: 2 }], [4, 1, { triste: 7, coeur: 5 }], [8, 0, { question: 4 }]];   // compteurs fictifs de l'aperçu (maquette) : [rang du paragraphe, rang de la phrase, compteurs]
const EMO_P = '.post p:not(.signature):not(.contact-ligne)';   // paragraphe d’ouverture « Ce jour-là… » compris (Bap 14/12)
const EMO_HORS = '.sources, .notes, aside, .abo, .partage-ligne, figure, .ephemeride, .ephemeride-ancienne, nav, .pager, .pop';
const emoLib = k => (SITE.libelles?.emotions || {})[k] || (EMO.find(e => e[0] === k) || [])[1] || k;
const emoCourt = k => emoLib(k).replace(/[\s\u00a0\u202f]*[!?]$/, '');   // sans le point d’exclamation, pour les lecteurs d’écran
const emoSurSite = () => /(^|\.)histoiredelatome\.com$|^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const emoApi = () => emoSurSite() ? ((SITE.reactions && SITE.reactions.api) || '').replace(/\/$/, '') : '';   // le service n'accepte que histoiredelatome.com : la maquette reste en aperçu
const emoApercu = () => /[?&]emotions-apercu\b/.test(location.search) || !emoSurSite();   // maquette : compteurs fictifs ; site public sans adresse de service : fonction absente
const emoLs = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } };
function emoIcone(k) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'emo-ico'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = EMO.find(e => e[0] === k)[2]; return s; }
const emoStock = () => emoApi() ? 'emotions' : 'emotions-apercu-2';
function emoEtat() { try { return JSON.parse(emoLs(emoStock()) || '{}'); } catch (e) { return {}; } }
function emoSauver(s) { emoLs(emoStock(), JSON.stringify(s)); }
function emoJeton() {   // tiré au hasard, gardé dans le navigateur : permet de retirer sa réaction et de ne compter qu'une fois
  let j = emoLs('emotions-jeton');
  if (!j || !/^[a-z0-9]{16,40}$/.test(j)) { j = [...crypto.getRandomValues(new Uint8Array(24))].map(b => (b % 36).toString(36)).join(''); emoLs('emotions-jeton', j); }
  return j;
}
const EMO_FILTRE = '.fn-note, .fn-ref, .emo-marque';   // ni notes ni compteurs dans le texte des phrases
function emoDebut(p) {   // 80 premiers caractères du paragraphe, sans notes ni espaces multiples (clé des réactions par paragraphe, jusqu’au 21/12)
  const c = p.cloneNode(true); c.querySelectorAll(EMO_FILTRE).forEach(n => n.remove());
  return c.textContent.replace(/[\s  ]+/g, ' ').trim().slice(0, 80);
}
const emoHache = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) >>> 0; return h.toString(36); };
const emoCle = p => emoHache(emoDebut(p));
const emoEligible = p => p && p.matches(EMO_P) && !p.closest(EMO_HORS) && !p.isContentEditable;
function emoTexte(p) {   // texte du paragraphe (sans notes ni compteurs) et ses nœuds texte, avec leur rang dans ce texte
  const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT, { acceptNode: x => x.parentElement.closest(EMO_FILTRE) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  const nn = []; let tout = ''; while (w.nextNode()) { nn.push([w.currentNode, tout.length]); tout += w.currentNode.data; }
  return { nn, tout };
}
function emoRange({ nn }, i, fin) {   // la plage [i, fin) de ce texte, dans la page
  const debut = nn.findLast(([, o]) => o <= i), der = nn.findLast(([, o]) => o < fin); if (!debut || !der) return null;
  const r = new Range(); r.setStart(debut[0], i - debut[1]); r.setEnd(der[0], fin - der[1]); return r;
}
function emoRang({ nn }, node, off) {   // un point de la page (nœud, décalage) → son rang dans ce texte
  const r = new Range(); try { r.setStart(node, off); } catch (e) { return 0; } let n = 0;
  for (const [t, o] of nn) { if (t === node) return o + Math.min(off, t.length); if (r.comparePoint(t, t.length) <= 0) n = o + t.length; else break; }
  return n;
}
function emoPlage(p, t) {   // le passage t dans le paragraphe p, en ignorant notes et compteurs
  const x = emoTexte(p), i = t ? x.tout.indexOf(t) : -1; return i < 0 ? null : emoRange(x, i, i + t.length);
}
// Découpage en phrases (Bap 21/12) : fait maison plutôt que par le navigateur, pour que chaque phrase ait la même clé partout
const EMO_ABREV = new Set('M MM Mme Mmes Mlle Mlles Mgr Me Dr Pr St Ste av apr cf vol p pp éd ibid op cit art Art chap fig Fig env réf t Mr Mrs Ms Jr Sr Prof Gen Col Lt Capt Sgt Gov Sen No Nos no nos co Co vs e.g i.e ca approx'.split(' '));
function emoPhrases(t) {   // [début, fin) de chaque phrase du texte t
  const res = [], re = /[.!?…]+(?:[\s\u00a0\u202f]*[»”"’)\]])*(?=\s)/g; let d = 0, m;
  while ((m = re.exec(t))) {
    const f = m.index + m[0].length, s = t.slice(f).match(/^\s+/), n = s ? f + s[0].length : f, c = t[n];
    if (!c || !/[A-ZÀ-ÖØ-Þ0-9«“"‘(¡¿]/.test(c)) continue;   // une phrase commence par une majuscule, un chiffre ou un guillemet
    if (m[0] === '.') { const tok = t.slice(d, m.index).match(/[^\s(«“"'’]*$/)[0];   // « M. », « J.-F. », « U.S. », « Art. », « no. »…
      if (/^[A-ZÀ-ÖØ-Þ]$/.test(tok) || /^(?:[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]?\.-?)+[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]?$/.test(tok) || EMO_ABREV.has(tok)) continue; }
    res.push([d, f]); d = n;
  }
  if (d < t.length) res.push([d, t.length]);
  const out = [];   // un morceau sans lettre ni chiffre (« […] ») rejoint la phrase précédente
  res.forEach(([a, b]) => { while (a < b && /\s/.test(t[a])) a++; while (b > a && /\s/.test(t[b - 1])) b--;
    if (b <= a) return; if (out.length && !/[\p{L}\p{N}]/u.test(t.slice(a, b))) out.at(-1)[1] = b; else out.push([a, b]); });
  return out;
}
const EMO_MARGE = matchMedia('(min-width: 900px)');
EMO_MARGE.addEventListener?.('change', () => emoTout());
const EMO_VUE = { ep: null, post: null, par: new Map(), phr: new Map(), pars: [], parDe: new Map(), demo: new Map(), serveur: {} };
const emoCles = S => [S.cle, ...S.anciennes];   // clé de la phrase (+ ancienne clé du paragraphe, pour sa première phrase)
function emoComptes(S) {
  const etat = emoEtat()[EMO_VUE.ep?.slug] || {}, cles = emoCles(S), moi = {}, n = {};
  cles.forEach(c => Object.assign(moi, etat[c]?.e));
  const ajouter = o => Object.entries(o || {}).forEach(([k, v]) => { n[k] = (n[k] || 0) + v; });
  if (emoApi()) { cles.forEach(c => ajouter(EMO_VUE.serveur[c])); Object.keys(moi).forEach(k => { if (!n[k]) n[k] = 1; }); }
  else { ajouter(EMO_VUE.demo.get(S.cle)); Object.keys(moi).forEach(k => { n[k] = (n[k] || 0) + 1; }); }
  return { n, moi };
}
function emoMesMots(S, k) {   // les mots que j'ai choisis en réagissant à cette phrase (avec l'émotion k, si elle est donnée), s'ils s'y trouvent encore
  const etat = emoEtat()[EMO_VUE.ep?.slug] || {};
  const t = emoCles(S).map(c => etat[c]).find(m => m?.t && (k ? m.e[k] : Object.keys(m.e).length))?.t; if (!t) return null;
  const x = emoTexte(S.p), q = t.replace(/\s+/g, ' ').trim(), rang = []; let n = '';   // espaces (insécables, retours…) ramenés à une seule, comme dans le texte enregistré
  for (let i = 0; i < x.tout.length; i++) { const c = x.tout[i]; if (/\s/.test(c)) { if (n.endsWith(' ')) continue; n += ' '; } else n += c; rang.push(i); }
  if (!q) return null; let j = n.indexOf(q, Math.max(0, rang.findIndex(i => i >= S.deb))); if (j < 0) j = n.indexOf(q); if (j < 0) return null;
  return emoRange(x, rang[j], rang[j + q.length - 1] + 1);
}
function emoPhraseVoir(S, k) {   // éclaire une phrase (ou une liste de phrases) : survol des compteurs sur ordinateur, 1er toucher sur téléphone ; mes propres mots ressortent plus foncés (Bap 21/12)
  if (!window.Highlight || !CSS.highlights) return;
  const L = [].concat(S || []).filter(x => x.p.isConnected);
  const rr = L.map(x => emoRange(emoTexte(x.p), x.deb, x.fin)).filter(Boolean), mm = L.map(x => emoMesMots(x, k)).filter(Boolean);
  if (rr.length) CSS.highlights.set('emo-phrase', new Highlight(...rr)); else CSS.highlights.delete('emo-phrase');
  if (mm.length) { const h = new Highlight(...mm); h.priority = 1; CSS.highlights.set('emo-moi', h); } else CSS.highlights.delete('emo-moi');
}
let EMO_ARME = null;   // téléphone (Bap 21/12) : 1er toucher sur un compteur = ses phrases s'éclairent ; 2e toucher sur le même = ajouter ou retirer sa réaction
function emoDesarmer() { clearTimeout(EMO_VUE.arme); if (!EMO_ARME) return; EMO_ARME.classList.remove('emo-arme'); EMO_ARME = null; emoPhraseVoir(null); }
function emoArmer(b, p) {
  emoDesarmer(); const par = EMO_VUE.parDe.get(p), k = b.dataset.emo; if (!par) return;
  const moi = par.phrases.some(S => emoComptes(S).moi[k]), fr = /^fr/.test(document.documentElement.lang);
  emoPhraseVoir(par.phrases.filter(S => emoComptes(S).n[k]), k);
  b.dataset.bulleArme = emoLib(k) + ' (' + (fr ? (moi ? 'touchez encore pour retirer votre réaction' : 'touchez encore pour réagir') : (moi ? 'tap again to remove your reaction' : 'tap again to react')) + ')';   // entre parenthèses, comme « (votre réaction) » (Bap 21/12)
  EMO_ARME = b; b.classList.add('emo-arme'); EMO_VUE.arme = setTimeout(emoDesarmer, 6000);
}
function emoMarqueEl(n, moi, S) {
  const m = el('span', 'emo-marque'); m.contentEditable = 'false';
  EMO.forEach(([k]) => { if (!n[k]) return;
    const b = el('button', 'emo-n' + (moi[k] ? ' moi' : '')); b.type = 'button'; b.dataset.emo = k;
    b.dataset.bulle = emoLib(k) + (moi[k] ? ' (' + emoLib('vous') + ')' : ''); b.setAttribute('aria-label', emoCourt(k) + (/^fr/.test(document.documentElement.lang) ? '\u00a0: ' : ': ') + n[k]); b.setAttribute('aria-pressed', moi[k] ? 'true' : 'false');
    b.append(emoIcone(k), el('span', 'emo-c', String(n[k]))); m.append(b); });
  if (S) { m.dataset.phr = S.cle; ['mouseenter', 'focusin'].forEach(t => m.addEventListener(t, () => emoPhraseVoir(S))); ['mouseleave', 'focusout'].forEach(t => m.addEventListener(t, () => emoPhraseVoir(null))); }
  return m;
}
function emoMarque(par) {   // ordinateur : un groupe de compteurs par phrase, dans la marge ; téléphone : le total du paragraphe, sous le paragraphe
  const p = par.p; p.querySelectorAll(':scope > .emo-marque').forEach(x => x.remove());
  const avec = par.phrases.map(S => [S, emoComptes(S)]).filter(([, c]) => EMO.some(([k]) => c.n[k]));
  p.classList.toggle('emo-p', avec.length > 0); if (!avec.length) return;
  if (!EMO_MARGE.matches) { const n = {}, moi = {};
    avec.forEach(([, c]) => EMO.forEach(([k]) => { if (c.n[k]) n[k] = (n[k] || 0) + c.n[k]; if (c.moi[k]) moi[k] = 1; }));
    const m = emoMarqueEl(n, moi); if (p.firstChild && p.firstChild.nodeType === 1) p.firstChild.after(m); else p.prepend(m); return; }   // en tête aussi, en position absolue (CSS) : sous le texte à droite
  const ms = avec.map(([S, c]) => emoMarqueEl(c.n, c.moi, S));
  if (p.firstChild && p.firstChild.nodeType === 1) p.firstChild.after(...ms); else p.prepend(...ms);   // en tête, mais après un premier élément (« Ce jour-là » en strong:first-child garde son style) ; position absolue (en fin de paragraphe, Chrome étirait la dernière ligne justifiée)
}
function emoPlacer() {   // ordinateur : chaque groupe à la hauteur de la première ligne de sa phrase, poussé vers le bas s'il touche un groupe au-dessus
  if (!EMO_VUE.post || !EMO_MARGE.matches) return; const L = [];
  EMO_VUE.pars.forEach(par => {
    const ms = par.p.querySelectorAll(':scope > .emo-marque[data-phr]'); if (!ms.length) return;
    const pr = par.p.getBoundingClientRect(); if (!pr.height || par.p.closest('details:not([open])')) return;   // paragraphe caché (encart replié : invisible mais encore mesuré, il repoussait les compteurs voisins ; audit 21/12)
    const x = emoTexte(par.p);
    ms.forEach(m => {
      const S = EMO_VUE.phr.get(m.dataset.phr), r = S && emoRange(x, S.deb, S.deb + 1)?.getClientRects()[0], h = m.firstChild?.offsetHeight || 16, b = m.getBoundingClientRect();
      L.push({ m, base: pr.top, y: r ? r.top - pr.top + (r.height - h) / 2 : 0, g: b.left, d: b.right, h: m.offsetHeight });
    });
  });
  L.sort((a, b) => (a.base + a.y) - (b.base + b.y));   // écart entre deux groupes : 16 px, plus que entre deux icônes d'un groupe (9 px), pour voir quelle icône va avec quelle phrase (audit 21/12)   // dans l'ordre de la page (un encart peut s'afficher après le paragraphe qui le suit)
  L.forEach((o, i) => {
    for (let j = 0; j < i; j++) { const q = L[j]; if (q.g < o.d && o.g < q.d) { const e = q.base + q.y + q.h + 16 - (o.base + o.y); if (e > 0) o.y += e; } }
    o.m.style.top = o.y + 'px';
  });
}
const emoTout = () => { EMO_VUE.pars.forEach(emoMarque); emoPlacer(); };
function emoDessiner(main, ep) {
  if (!emoApi() && !emoApercu()) return;
  Object.assign(EMO_VUE, { ep, post: main.querySelector('.post') || main, par: new Map(), phr: new Map(), pars: [], parDe: new Map(), demo: new Map(), serveur: {} });
  [...EMO_VUE.post.querySelectorAll(EMO_P)].filter(emoEligible).forEach((p, rang) => {
    const { tout } = emoTexte(p), par = { p, rang, phrases: [] };
    emoPhrases(tout).forEach(([deb, fin]) => {
      const txt = tout.slice(deb, fin).replace(/[\s  ]+/g, ' ').trim(), base = emoHache(txt.slice(0, 80)); let cle = base, k = 1;
      while (EMO_VUE.phr.has(cle)) cle = base + 'z' + (++k);   // phrase qui commence de la même façon ailleurs dans l'épisode
      const S = { cle, p, deb, fin, debut: txt.slice(0, 120), anciennes: [] }; par.phrases.push(S); EMO_VUE.phr.set(cle, S); EMO_VUE.par.set(cle, p);
    });
    if (!par.phrases.length) return;
    const a = emoCle(p); if (!EMO_VUE.par.has(a)) { par.phrases[0].anciennes.push(a); EMO_VUE.par.set(a, p); }   // réactions d'avant le 21/12 (par paragraphe) : sur sa première phrase
    EMO_VUE.pars.push(par); EMO_VUE.parDe.set(p, par);
  });
  EMO_DEMO.forEach(([r, i, c]) => { const par = EMO_VUE.pars.find(x => x.rang === r), S = par && (par.phrases[i] || par.phrases.at(-1)); if (S) EMO_VUE.demo.set(S.cle, { ...EMO_VUE.demo.get(S.cle), ...c }); });
  emoTout();   // plus de surlignage permanent des mots choisis : la sélection disparaît après la réaction (Bap 21/12)
  const api = emoApi(), slug = ep.slug;
  if (api) fetch(`${api}/comptes?slug=${encodeURIComponent(slug)}`).then(r => r.ok ? r.json() : {}).then(c => { if (EMO_VUE.ep?.slug !== slug) return; EMO_VUE.serveur = c || {}; emoTout(); }).catch(() => { });
  const ro = window.ResizeObserver ? new ResizeObserver(() => { cancelAnimationFrame(EMO_VUE.raf); EMO_VUE.raf = requestAnimationFrame(emoPlacer); }) : null;   // largeur, polices, encarts dépliés : les lignes bougent
  ro?.observe(EMO_VUE.post); document.fonts?.ready.then(() => { if (EMO_VUE.ep === ep) emoPlacer(); });
  emoBap();
  cleanup.push(() => { ro?.disconnect(); emoCacher(); emoDesarmer(); ['emo', 'emo-phrase', 'emo-moi', 'emo-l1', 'emo-l2', 'emo-l3'].forEach(h => CSS.highlights?.delete(h)); document.querySelectorAll('.emo-bap, .emo-panneau').forEach(n => n.remove()); Object.assign(EMO_VUE, { ep: null, post: null, par: new Map(), phr: new Map(), pars: [], parDe: new Map() }); });
}
function emoBasculer(S, k, texte) {   // une émotion par lecteur et par PHRASE (Bap 21/12 ; par paragraphe depuis le 14/12) : en choisir une autre remplace la première ; recliquer sur la sienne la retire
  const s = emoEtat(), slug = EMO_VUE.ep.slug, e = s[slug] ||= {}, cles = emoCles(S), envois = [];
  const avant = cles.some(c => e[c]?.e[k]), retirer = avant && texte === undefined;
  cles.forEach(c => { const m = e[c]; if (m) Object.keys(m.e).forEach(x => { if (retirer ? x === k : x !== k) { delete m.e[x]; envois.push([c, x, true]); } }); });
  if (!retirer) { let c0 = cles.find(c => e[c]?.e[k]);   // déjà choisie (peut-être sous l'ancienne clé du paragraphe)
    if (!c0) { c0 = S.cle; (e[c0] ||= { e: {} }).e[k] = 1; envois.push([c0, k, false]); }
    if (texte) e[c0].t = texte; }
  cles.forEach(c => { if (e[c] && !Object.keys(e[c].e).length) delete e[c]; });
  emoSauver(s);
  const api = emoApi();
  if (api) envois.forEach(([c, x, ret]) => {   // service partagé ; compteur mis à jour tout de suite
    const n = EMO_VUE.serveur[c] ||= {}; n[x] = Math.max(0, (n[x] || 0) + (ret ? -1 : 1));
    fetch(`${api}/reagir`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
      body: JSON.stringify({ slug, p: c, emo: x, jeton: emoJeton(), texte: ret ? '' : (texte || ''), debut: S.debut, retirer: ret }) })
      .then(r => { if (!r.ok) throw r.status; }).catch(() => { });
  });
  const par = EMO_VUE.parDe.get(S.p); if (par) emoMarque(par); emoPlacer();
  if (!S.p.querySelector(`:scope > .emo-marque[data-phr="${S.cle}"]`)) emoPhraseVoir(null);
  const b = S.p.querySelector(`:scope > .emo-marque[data-phr="${S.cle}"] [data-emo="${k}"], :scope > .emo-marque:not([data-phr]) [data-emo="${k}"]`); if (b) { b.classList.add('emo-pulse'); setTimeout(() => b.classList.remove('emo-pulse'), 500); }
}
function emoBasculerPar(p, k) {   // téléphone : toucher un compteur du paragraphe retire sa réaction, ou s'ajoute à la phrase qui en a le plus
  const par = EMO_VUE.parDe.get(p); if (!par) return;
  const miennes = par.phrases.filter(S => emoComptes(S).moi[k]); if (miennes.length) return miennes.forEach(S => emoBasculer(S, k));
  const nb = S => emoComptes(S).n[k] || 0; emoBasculer(par.phrases.reduce((a, S) => nb(S) > nb(a) ? S : a), k);
}
function emoPhraseSel(p, r) {   // la phrase qui contient la plus grande partie de la sélection
  const par = EMO_VUE.parDe.get(p); if (!par) return null;
  const x = emoTexte(p), a = emoRang(x, r.startContainer, r.startOffset), z = p.contains(r.endContainer) ? emoRang(x, r.endContainer, r.endOffset) : x.tout.length;
  let best = par.phrases[0], max = -Infinity; par.phrases.forEach(S => { const o = Math.min(z, S.fin) - Math.max(a, S.deb); if (o > max) { max = o; best = S; } });
  return best;
}
let EMO_BARRE = null, EMO_SOURIS = null;
function emoBarre() {
  if (EMO_BARRE) return EMO_BARRE;
  const b = el('div', 'emo-barre'); b.setAttribute('role', 'toolbar'); b.setAttribute('aria-label', emoLib('barre')); b.hidden = true;
  EMO.forEach(([k]) => { const x = el('button'); x.type = 'button'; x.dataset.emo = k; x.dataset.bulle = emoLib(k); x.setAttribute('aria-label', emoCourt(k)); x.append(emoIcone(k)); b.append(x); });
  b.addEventListener('mousedown', e => e.preventDefault());   // garder la sélection au clic
  b.addEventListener('click', e => { const x = e.target.closest('button'); if (!x || !b._S) return;
    const t = (getSelection()?.toString() || '').replace(/\s+/g, ' ').trim().slice(0, 300);
    emoBasculer(b._S, x.dataset.emo, t); getSelection()?.removeAllRanges(); emoCacher(); });
  document.body.append(b); return EMO_BARRE = b;
}
function emoCacher() { if (EMO_BARRE) { EMO_BARRE.hidden = true; EMO_BARRE._p = EMO_BARRE._S = null; } }
function emoSelection() {
  const s = getSelection(); if (!EMO_VUE.post || !s || s.isCollapsed || !s.rangeCount) return emoCacher();
  const r = s.getRangeAt(0), n = r.startContainer, p = (n.nodeType === 1 ? n : n.parentElement)?.closest('p');
  if (!emoEligible(p) || !EMO_VUE.post.contains(p) || s.toString().trim().length < 3) return emoCacher();
  const S = emoPhraseSel(p, r); if (!S) return emoCacher();
  const b = emoBarre(); b._p = p; b._S = S; b.hidden = false;
  const moi = emoComptes(S).moi;   // l'émotion déjà choisie pour cette phrase, mise en évidence
  b.querySelectorAll('button').forEach(x => { const on = !!moi[x.dataset.emo]; x.classList.toggle('moi', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  const rr = [...r.getClientRects()].filter(x => x.width), haut = rr[0] || r.getBoundingClientRect(), bas = rr.at(-1) || haut;
  const tactile = matchMedia('(pointer: coarse)').matches, bw = b.offsetWidth, bh = b.offsetHeight;
  const x = Math.min(Math.max(8, (tactile ? document.documentElement.clientWidth / 2 : (haut.left + haut.right) / 2) - bw / 2), document.documentElement.clientWidth - bw - 8);
  let y = tactile ? bas.bottom + 14 : (haut.top - bh - 10 < 8 ? bas.bottom + 10 : haut.top - bh - 10);   // téléphone : sous la sélection, pour laisser le menu Copier au-dessus
  let xx = x; const vw = document.documentElement.clientWidth, vh = innerHeight, s0 = EMO_SOURIS;
  if (!tactile && s0 && Date.now() - s0.t < 1500) {   // ordinateur : en bas à droite de la souris (Bap 14/12), à l'écart du menu de sélection du navigateur
    xx = s0.x + 12 + bw > vw - 8 ? Math.max(8, s0.x - bw - 12) : s0.x + 12;
    y = s0.y + 18 + bh > vh - 8 ? s0.y - bh - 14 : s0.y + 18;
  }
  b.style.left = (xx + scrollX) + 'px'; b.style.top = (y + scrollY) + 'px';
}
{ let t = 0;
  document.addEventListener('mouseup', e => { if (e.target.closest?.('.emo-barre')) return; EMO_SOURIS = { x: e.clientX, y: e.clientY, t: Date.now() }; setTimeout(emoSelection, 0); });
  document.addEventListener('keyup', e => { if (e.shiftKey || e.key === 'Shift') emoSelection(); if (e.key === 'Escape') emoCacher(); });
  document.addEventListener('selectionchange', () => { clearTimeout(t); t = setTimeout(() => { const s = getSelection(); if (!s || s.isCollapsed) emoCacher(); else if (matchMedia('(pointer: coarse)').matches) emoSelection(); }, 300); });
  // copier un passage : les compteurs n'entrent jamais dans le texte copié (audit 14/12) ; masqués le temps de lire la sélection, sans affichage entre-temps
  document.addEventListener('copy', e => {
    const s = getSelection(); if (!EMO_VUE.post || !s || s.isCollapsed || !s.rangeCount || !e.clipboardData) return;
    const rs = [...Array(s.rangeCount)].map((_, i) => s.getRangeAt(i));   // (containsNode ignore les éléments hors sélection)
    if (![...EMO_VUE.post.querySelectorAll('.emo-marque')].some(m => rs.some(r => r.intersectsNode(m)))) return;
    const d = document.documentElement; d.classList.add('emo-copie');
    const txt = s.toString(), div = document.createElement('div'); rs.forEach(r => div.append(r.cloneContents()));
    d.classList.remove('emo-copie'); div.querySelectorAll('.emo-marque').forEach(n => n.remove());
    e.clipboardData.setData('text/plain', txt); e.clipboardData.setData('text/html', div.innerHTML); e.preventDefault();
  });
  document.addEventListener('click', e => { const b = e.target.closest?.('.emo-marque .emo-n'); if (!b || !EMO_VUE.ep) return; const S = EMO_VUE.phr.get(b.closest('.emo-marque').dataset.phr);
    if (S) return emoBasculer(S, b.dataset.emo);
    const p = b.closest('p'); if (!p) return; if (EMO_ARME !== b) return emoArmer(b, p);   // téléphone : voir d'abord, agir ensuite
    emoDesarmer(); emoBasculerPar(p, b.dataset.emo); });
  document.addEventListener('pointerdown', e => { if (EMO_ARME && e.target.closest?.('.emo-n') !== EMO_ARME) emoDesarmer(); });
  document.addEventListener('mouseover', e => {   // ordinateur : bulle à droite du compteur (elle cachait la phrase, Bap 21/12), au-dessus s'il manque de place
    const b = e.target.closest?.('.post .emo-marque .emo-n'); if (!b) return;
    b.classList.toggle('bulle-h', b.getBoundingClientRect().right + 34 + 6.6 * (b.dataset.bulle || '').length > document.documentElement.clientWidth); });
  addEventListener('scroll', () => { if (EMO_ARME && !EMO_ARME.isConnected) emoDesarmer(); }, { passive: true });
  addEventListener('resize', emoCacher);
  // lien privé de Bap : ?reactions=CLE (gardé dans ce navigateur) ; ?reactions=non l'oublie
  const q = new URLSearchParams(location.search).get('reactions');
  if (q) { emoLs('reactions-cle', q === 'non' ? null : q); const u = new URL(location.href); u.searchParams.delete('reactions'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); }
}
// Vue de Bap : bouton « Réactions », panneau des passages classés, interrupteur pour les voir surlignés dans le texte
function emoBap() {
  const cle = emoLs('reactions-cle'), api = emoApi(), ep = EMO_VUE.ep; if (!cle || !api || !ep) return;
  const slug = ep.slug, btn = el('button', 'emo-bap', 'Réactions'), pan = el('aside', 'emo-panneau');
  btn.type = 'button'; pan.hidden = true; pan.setAttribute('aria-label', 'Réactions des lecteurs'); document.body.append(btn, pan);
  let lignes = null, voir = false;
  const charger = () => fetch(`${api}/details?slug=${encodeURIComponent(slug)}&cle=${encodeURIComponent(cle)}`, { cache: 'no-store' })
    .then(r => r.ok ? r.json() : Promise.reject(r.status)).then(x => { lignes = x; btn.textContent = `Réactions (${x.length})`; if (voir) emoChaleur(); if (!pan.hidden) remplir(); });
  charger().catch(s => { btn.textContent = s === 403 ? 'Réactions : clé refusée' : 'Réactions : service injoignable'; });
  btn.onclick = () => { pan.hidden = !pan.hidden; if (!pan.hidden) { remplir(); charger().catch(() => { }); } };
  function groupes() {
    const g = new Map();
    (lignes || []).forEach(r => { const x = g.get(r.p) || { p: r.p, debut: r.debut, n: {}, textes: new Map(), total: 0 };
      x.n[r.emo] = (x.n[r.emo] || 0) + 1; x.total++; if (r.texte) x.textes.set(r.texte, (x.textes.get(r.texte) || 0) + 1); if (!x.debut && r.debut) x.debut = r.debut; g.set(r.p, x); });
    return [...g.values()].sort((a, b) => b.total - a.total);
  }
  function emoChaleur() {   // passages choisis par les lecteurs : surlignage d'autant plus fort qu'ils reviennent souvent
    if (!window.Highlight || !CSS.highlights) return;
    const h = { 'emo-l1': new Highlight(), 'emo-l2': new Highlight(), 'emo-l3': new Highlight() };
    if (voir) groupes().forEach(x => { const p = EMO_VUE.par.get(x.p); if (!p) return;
      x.textes.forEach((n, t) => { const r = emoPlage(p, t); if (r) h[n >= 5 ? 'emo-l3' : n >= 2 ? 'emo-l2' : 'emo-l1'].add(r); }); });
    Object.entries(h).forEach(([k, v]) => CSS.highlights.set(k, v));
  }
  function remplir() {
    pan.replaceChildren();
    const h = el('h2', null, 'Réactions des lecteurs'); const f = el('button', 'emo-fermer', '×'); f.type = 'button'; f.setAttribute('aria-label', 'Fermer'); f.onclick = () => { pan.hidden = true; btn.focus(); }; h.append(f);
    const lab = el('label'); const cb = el('input'); cb.type = 'checkbox'; cb.checked = voir; cb.onchange = () => { voir = cb.checked; emoChaleur(); }; lab.append(cb, ' Voir les passages des lecteurs dans le texte');
    pan.append(h, lab);
    const gs = groupes(); if (!lignes) { pan.append(el('p', 'emo-vide', 'Chargement…')); return; }
    if (!gs.length) { pan.append(el('p', 'emo-vide', 'Aucune réaction pour cet épisode pour l’instant.')); return; }
    gs.forEach(x => { const b = el('button', 'emo-pp'); b.type = 'button';
      const n = el('span', 'emo-pp-n'); EMO.forEach(([k]) => { if (x.n[k]) { const s = el('span'); s.title = emoLib(k); s.append(emoIcone(k), ' ' + x.n[k]); n.append(s); } });
      b.append(n, el('span', 'emo-pp-debut', (x.debut || '') + '…'));
      [...x.textes].sort((a, c) => c[1] - a[1]).slice(0, 5).forEach(([t, k]) => { const d = el('span', 'emo-pp-q'); d.append(el('q', null, t)); if (k > 1) d.append(el('small', null, ' ×' + k)); b.append(d); });
      const p = EMO_VUE.par.get(x.p), S = EMO_VUE.phr.get(x.p) || (p && EMO_VUE.parDe.get(p)?.phrases[0]); if (!p) b.append(el('small', 'emo-pp-perdu', 'Phrase modifiée depuis : introuvable dans le texte actuel.'));
      b.onclick = () => { if (!p) return; p.scrollIntoView({ behavior: 'smooth', block: 'center' }); if (S && window.Highlight) { emoPhraseVoir(S); clearTimeout(EMO_VUE.voir); EMO_VUE.voir = setTimeout(() => emoPhraseVoir(null), 2200); } else { p.classList.remove('emo-flash'); void p.offsetWidth; p.classList.add('emo-flash'); } };
      pan.append(b); });
  }
}

boot();
}

// Appel de note [n] : jamais seul en début de ligne (Bap, 7/12) — le dernier mot et la note forment un bloc insécable
function collerNotes(root) {
  root.querySelectorAll('.fn').forEach(fn => {
    let box = fn.parentElement.closest('.fn-mot');
    if (!box) {
      const p = fn.previousSibling; if (!p) return;
      box = document.createElement('span'); box.className = 'fn-mot';
      if (p.nodeType === 3) {
        const m = p.nodeValue.match(/(\S+)$/); if (!m) return;
        const mot = p.splitText(p.nodeValue.length - m[1].length);
        fn.before(box); box.append(mot, fn);
      } else if (p.nodeType === 1 && !p.matches('.fn, .fn-mot') && (p.textContent || '').length < 60) {
        fn.before(box); box.append(p, fn);
      } else return;
    }
    // la ponctuation collée à l'appel (virgule, point, parenthèse…) reste sur la même ligne (Bap, 20/12)
    const n = box.nextSibling;
    if (n && n.nodeType === 3) {
      const q = n.nodeValue.match(/^[.,;:!?…)\]»”’"']+/);
      if (q) { if (q[0].length < n.nodeValue.length) n.splitText(q[0].length); box.append(n); }
    }
  });
}

// Encarts d'À propos : « liens » de site.json = { "texte exact": "url" } → première occurrence en italique et cliquable
function lienEncart(root, liens) {
  for (const [txt, url] of Object.entries(liens || {})) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) {
      const i = n.nodeValue.indexOf(txt); if (i < 0 || n.parentElement.closest('a')) continue;
      const mid = n.splitText(i); mid.splitText(txt.length);
      const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener';
      if (mid.parentElement.closest('em, i')) { mid.before(a); a.append(mid); }
      else { const em = document.createElement('em'); mid.before(a); a.append(em); em.append(mid); }
      break;
    }
  }
}

// Formules sur une seule ligne sur téléphone (Bap 9/12) : si une formule dépasse la largeur, sa taille est réduite juste assez pour tenir
(() => {
  const ajusterFormules = () => document.querySelectorAll('.formule-encart .formule').forEach(f => {
    f.style.fontSize = '';
    if (innerWidth > 600 || !f.offsetWidth) return;
    for (let k = 0; k < 2; k++) { const w = f.clientWidth, s = f.scrollWidth; if (s > w + 1) f.style.fontSize = (parseFloat(getComputedStyle(f).fontSize) * w / s) + 'px'; }
  });
  let rq = 0; const plus_tard = () => { cancelAnimationFrame(rq); rq = requestAnimationFrame(ajusterFormules); };
  new MutationObserver(plus_tard).observe(document.documentElement, { childList: true, subtree: true });
  addEventListener('resize', plus_tard); document.addEventListener('toggle', plus_tard, true); document.fonts?.ready.then(plus_tard);
})();

// Photos Getty Images intégrées (<div class="getty-cadre"><iframe 594×452>) : le module Getty plafonne l'image à 594 px,
// on agrandit donc le cadre entier à la largeur du texte (Bap 19/12, test validé sur /fr/test-getty.html).
(() => {
  let rq = 0;
  const ajusterGetty = () => document.querySelectorAll('.getty-cadre').forEach(c => {
    const f = c.querySelector('iframe'); if (f && c.clientWidth) f.style.transform = `scale(${c.clientWidth / 594})`;
  });
  const plus_tard = () => { cancelAnimationFrame(rq); rq = requestAnimationFrame(ajusterGetty); };
  new MutationObserver(plus_tard).observe(document.documentElement, { childList: true, subtree: true });
  addEventListener('resize', plus_tard);
})();
