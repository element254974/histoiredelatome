/* Typographie française, appliquée automatiquement à chaque affichage :
   à tout le texte du site, aux articles issus de Word comme aux textes modifiés en ligne.
   Fine insécable (U+202F) : avant ; ! ? », après «, dans les nombres (1 000), avant %.
   Insécable (U+00A0) : avant :, entre nombre et unité ou mot (12 km, 33 ans, 17 juin),
   mois et année, siècle, initiales (F. Joliot), titres (M., Mme, Dr…), tirets, isotopes et éléments (uranium 235). */
(() => {
const F = ' ', N = ' ', SP = '[     ]';
const MOIS = 'janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre';
const ABBR = 'M\\.|MM\\.|Mme|Mmes|Mlle|Mlles|Me|Dr|Pr|Mgr|St|Ste|n°|N°|no|p\\.|pp\\.|art\\.|Art\\.|vol\\.|chap\\.|fig\\.|t\\.|§';
const RULES = [
  [/'/g, '’'],
  [/\.\.\./g, '…'],
  // guillemets français : fine insécable à l'intérieur
  [new RegExp('«' + SP + '*', 'g'), '«' + F],
  [new RegExp(SP + '*»', 'g'), F + '»'],
  [new RegExp('‹' + SP + '*', 'g'), '‹' + F],
  [new RegExp(SP + '*›', 'g'), F + '›'],
  // ponctuation haute
  [new RegExp(SP + '+([;!?])', 'g'), F + '$1'],
  [new RegExp(SP + '+:', 'g'), N + ':'],
  // nombres : séparateur de milliers, pourcentages, unités et mots qui suivent
  [/(\d)[  ](\d{3})(?!\d)/g, '$1' + F + '$2'],
  [/(\d)[  ](\d{3})(?!\d)/g, '$1' + F + '$2'],
  [/(\d)[  ]*([%‰])/g, '$1' + F + '$2'],
  [/(\d)[  ]*(€|\$|£)/g, '$1' + N + '$2'],
  [/(?<![\d,.])(?!1[0-9]\d\d\b|20\d\d\b)(\d+(?:[,.]\d+)?) (?=[a-zA-Zà-ÿÀ-Ÿμµ°Ω])/g, '$1' + N],
  [/(\d)[ \u00a0](h|min) (\d)/g, '$1' + N + '$2' + N + '$3'],
  // dates
  [new RegExp('(\\d)(?:er|ᵉʳ)? (' + MOIS + ')', 'g'), (m, d, mo) => m.replace(' ', N)],
  [new RegExp('\\b(' + MOIS + ') (\\d{4})\\b', 'gi'), '$1' + N + '$2'],
  // ordinaux et siècles
  [/\b(\d+)er\b/g, '$1ᵉʳ'],
  [/\b(\d+)re\b/g, '$1ʳᵉ'],
  [/\b(\d+)(?:e|ème|eme)\b/g, '$1ᵉ'],
  [/\b([IVXLC]{1,6})(?:e|ème)(?=[  ]+siècles?)/g, '$1ᵉ'],
  [/ᵉ (siècles?|arrondissement|République|édition)/g, 'ᵉ' + N + '$1'],
  [/\b([IVXLC]{1,6}ᵉ) /g, '$1' + N],
  // titres, abréviations, initiales
  [new RegExp('(^|[\\s(« ])(' + ABBR + ') ', 'g'), '$1$2' + N],
  [/\b([A-ZÀ-Ý]\.) (?=[A-ZÀ-Ý])/g, '$1' + N],
  // isotopes, éléments, articles, sigles suivis d'un numéro ou d'une lettre : uranium 235, élément 94, bombe H, B III, Mirage IV (relecture 2/1)
  [/(?<![a-zà-ÿ])(uranium|plutonium|neptunium|thorium|protactinium|carbone|iode|isotopes?|[ÉéEe]l[ée]ments?|[Aa]rticles?)[ \u00a0](\d{1,3})(?!\d|,\d)(\u00a0(?=[a-zà-ÿ]))?/g,
    (m, mot, n, apres) => mot + N + n + (apres ? ' ' : '')],   // le mot d'après reste libre : « uranium 235 | et »
  [/\b([Bb]ombes?|heure) (?=[AH](?![\wà-ÿ’']))/g, '$1' + N],
  [/\b(Mirage|Acte|B|Q) (?=(?:[IVX]+|\d+)\b)/g, '$1' + N],
  // égalités dans les formules (A = Z + N, Z = 92) : pas de coupure autour du signe =
  [/([\wα-ω)]) = (?=[\wα-ω(])/g, '$1' + N + '=' + N],
  // tirets d'incise et de dialogue
  [/[    ]+([—–])[   ]+/g, N + '$1 '],
  [/^([—–]) /, '$1' + N],
];
// ; ! ? collés au mot (« ok! ») : on ajoute la fine insécable, sauf dans les adresses web
const COLLE = /([^\s  ;!?(\[«'’"/=&-])([;!?]+)(?=[\s »)\]]|$)/g;
const SKIP = 'script,style,code,pre,textarea,svg title,[data-typo=non]';
const BLOCS = 'p,li,h1,h2,h3,h4,h5,h6,figcaption,blockquote,summary,td,th,dd,dt,.fn-note,.sub';

function texte(s) {
  // anglais : apostrophe et points de suspension typographiques ; insécable entre nombre et unité ou mois, isotope, élément,
  // article ou abréviation et son numéro, initiale et nom (relecture 2/1) ; rien d'autre
  if (document.documentElement.lang === 'en') return s.replace(/'/g, '’').replace(/\.\.\./g, '…')
    .replace(/(\d) (km|kg|g|mg|t|m|cm|mm|MB|MW|kW|°C|%)(?![\w])/g, '$1\u00a0$2').replace(/(\d) (\d{3})(?!\d)/g, '$1,$2')
    .replace(new RegExp('(\\d) (min|h|s|kt|eV|keV|MeV|MWe|MWth|GWd/t|million|billion|a\\.m\\.|p\\.m\\.|January|February|March|April|May|June|July|August|September|October|November|December|' + MOIS + ')(?!\\w)', 'g'), '$1' + N + '$2')
    .replace(/([Ee]lements?|isotopes?|[Aa]rticles?) (?=\d{1,3}(?!\d))/g, '$1' + N)
    .replace(/\b(Mirage|Act|B|Q) (?=(?:[IVX]+|\d+)\b)/g, '$1' + N)
    .replace(/(^|[\s(“\[])([Nn]os?\.|n°|vol\.|pp?\.) (?=[\dIVX])/g, '$1$2' + N)
    .replace(/\b(H|M\.|[A-Z]\.) (?=[A-Z][a-zé])/g, '$1' + N);
  for (const [re, to] of RULES) s = s.replace(re, to);
  if (!/https?:|www\.|\?\w+=/.test(s)) s = s.replace(COLLE, '$1' + F + '$2');
  return s;
}
function nodes(root) {
  const out = [], w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const n = w.currentNode; if (!n.parentElement?.closest(SKIP)) out.push(n); }
  return out;
}
function typoFr(root) {
  if (!root) return;
  parentheses(root);
  crochets(root);
  // guillemets droits "…" → « … » quand ils vont par paires dans un même paragraphe
  const blocs = root.matches?.(BLOCS) ? [root, ...root.querySelectorAll(BLOCS)] : [...root.querySelectorAll(BLOCS)];
  blocs.forEach(b => {
    const ns = nodes(b).filter(n => n.parentElement.closest(BLOCS) === b && n.nodeValue.includes('"'));
    const total = ns.reduce((k, n) => k + (n.nodeValue.match(/"/g) || []).length, 0);
    if (!total || total % 2) return;
    let open = true;
    ns.forEach(n => { n.nodeValue = n.nodeValue.replace(/"/g, () => { const c = document.documentElement.lang === 'en' ? (open ? '“' : '”') : (open ? '«' : '»'); open = !open; return c; }); });
  });
  nodes(root).forEach(n => { const v = texte(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; });
  // espaces à cheval sur deux balises (« <em>Élément 93</em> de », « <a>titre</a> » …)
  const ns = nodes(root);
  for (let i = 0; i + 1 < ns.length; i++) {
    const a = ns[i], z = ns[i + 1];
    if (a.parentElement?.closest(BLOCS) !== z.parentElement?.closest(BLOCS)) continue;
    const av = a.nodeValue, zv = z.nodeValue;
    // deux espaces de part et d'autre d'une balise (« critique  » ») : on n'en garde qu'une
    if (/[\s\u00a0\u202f]$/.test(av) && /^[\s\u00a0\u202f]/.test(zv)) {
      if (/^[\u00a0\u202f]/.test(zv)) a.nodeValue = av.replace(/[\s\u00a0\u202f]+$/, '');
      else z.nodeValue = zv.replace(/^[\s\u00a0\u202f]+/, '');
      continue;
    }
    if (document.documentElement.lang === 'en') continue;   // anglais : rien d'autre
    if (/(?<![\d,.])(?!1[0-9]\d\d$|20\d\d$)\d+(?:[,.]\d+)?$/.test(av) && /^ [a-zA-Zà-ÿÀ-Ÿμµ°Ω]/.test(zv)) z.nodeValue = N + zv.slice(1);
    else if (/(?<![\d,.])(?!1[0-9]\d\d |20\d\d )\d+(?:[,.]\d+)? $/.test(av) && /^[a-zA-Zà-ÿÀ-Ÿμµ°Ω]/.test(zv)) a.nodeValue = av.slice(0, -1) + N;
    else if (/(^|[\s(«  ])(p\.|pp\.|vol\.|n°|t\.) $/.test(av) && /^\d/.test(zv)) a.nodeValue = av.slice(0, -1) + N;
    else if (/[«‹]$/.test(av) && /^\S/.test(zv) && !/^[  ]/.test(zv)) a.nodeValue = av + F;
    else if (/^[»›;!?]/.test(zv) && /\S$/.test(av) && !/[  ]$/.test(av)) z.nodeValue = F + zv;
    else if (/^:/.test(zv) && /[^\s  ]$/.test(av)) { /* « : » collé : laissé tel quel (heures, URL) */ }
    else if (/^ :/.test(zv)) z.nodeValue = N + zv.slice(1);
    else if (/ $/.test(av) && /^[;!?»]/.test(zv)) a.nodeValue = av.slice(0, -1) + F;
  }
  ordinaux(root);
  indices(root);
}
// chiffres en exposant ou en indice Unicode (²³⁹U, β⁻, H₂O) : absents de Newsreader, le navigateur les prenait dans une autre police → vrais <sup>/<sub> (Bap 14/12)
const EXP = '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻', IND = '₀₁₂₃₄₅₆₇₈₉₊₋';
function indices(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), cibles = [];
  while (w.nextNode()) { const n = w.currentNode; if (/[⁰¹²³⁴-⁹⁺⁻₀-₋]/.test(n.nodeValue) && !n.parentElement?.closest('sup,sub,.formule,.formule-encart,.formule-bloc,.formule-note,.nuc,' + SKIP)) cibles.push(n); }
  const norm = (s, t) => [...s].map(c => '0123456789+−'[t.indexOf(c)]).join('');
  cibles.forEach(n => {
    const frag = document.createDocumentFragment();
    n.nodeValue.split(/([⁰¹²³⁴-⁹⁺⁻]+|[₀-₋]+)/).forEach((m, k) => {
      if (!m) return;
      if (k % 2) { const e = /[₀-₋]/.test(m[0]); const el = document.createElement(e ? 'sub' : 'sup'); el.className = 'chim'; el.textContent = norm(m, e ? IND : EXP); frag.append(el); }
      else frag.append(m);
    });
    n.replaceWith(frag);
  });
}
// parenthèses en romain autour d'un texte en italique : « (texte) » → (« texte » en italique)
// crochets dans les citations et l'italique : « […] », « [uranium] » toujours en romain
// exposants : « 1ᵉʳ », « XXᵉ », « 1ʳᵉ » en vrai exposant (les lettres-exposants Unicode s'affichent mal dans certaines polices)
const ORD = { 'ᵉʳ': 'er', 'ʳᵉ': 're', 'ᵉ': 'e', 'ᵈ': 'd', 'ˢ': 's' };
function ordinaux(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), cibles = [];
  while (w.nextNode()) { const n = w.currentNode; if (/[ᵉʳᵈˢ]/.test(n.nodeValue) && !n.parentElement?.closest('sup,' + SKIP)) cibles.push(n); }
  cibles.forEach(n => {
    const frag = document.createDocumentFragment();
    n.nodeValue.split(/(ᵉʳ|ʳᵉ|ᵉ|ᵈ|ˢ)/).forEach((m, k) => {
      if (!m) return;
      if (k % 2) { const sp = document.createElement('sup'); sp.className = 'ord'; sp.textContent = ORD[m]; frag.append(sp); }
      else frag.append(m);
    });
    n.replaceWith(frag);
  });
}
function crochets(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), cibles = [];
  while (w.nextNode()) {
    const n = w.currentNode, el = n.parentElement;
    if (!el || !/[\[\]]/.test(n.nodeValue) || el.closest('.romain,' + SKIP)) continue;
    if (el.closest('blockquote,em,i,cite,q')) cibles.push(n);
  }
  cibles.forEach(n => {
    const frag = document.createDocumentFragment();
    n.nodeValue.split(/(\[[^\[\]]*\]|[\[\]])/).forEach((morceau, k) => {
      if (!morceau) return;
      if (k % 2) { const sp = document.createElement('span'); sp.className = 'romain'; sp.textContent = morceau; frag.append(sp); }
      else frag.append(morceau);
    });
    n.replaceWith(frag);
  });
  // « […] » coupé par l'italique (<em>[</em>…<em>]</em>) : les points de suspension entre les crochets en romain aussi (Bap 9/12)
  const w2 = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), seuls = [];
  while (w2.nextNode()) {
    const n = w2.currentNode, el = n.parentElement;
    if (!el || !/^\s*(…|\.\.\.)\s*$/.test(n.nodeValue) || el.closest('.romain,' + SKIP) || !el.closest('blockquote,em,i,cite,q')) continue;
    const av = n.previousSibling?.textContent || '', ap = n.nextSibling?.textContent || '';
    if (/\[\s*$/.test(av) && /^\s*\]/.test(ap)) seuls.push(n);
  }
  seuls.forEach(n => { const sp = document.createElement('span'); sp.className = 'romain'; n.replaceWith(sp); sp.append(n); });
}
function parentheses(root) {
  const its = root.matches?.('em,i') ? [root] : [];
  its.push(...root.querySelectorAll('em,i'));
  its.forEach(e => {
    if (e.closest(SKIP)) return;
    const premier = () => { let n = e.firstChild; while (n && n.nodeType !== 3) n = n.firstChild; return n; };
    const dernier = () => { let n = e.lastChild; while (n && n.nodeType !== 3) n = n.lastChild; return n; };
    // Bap 22/12 : une parenthèse qui fait partie du titre en italique, « Pendant la guerre (1940-1946) », reste en italique ;
    // seules sortent celles qui entourent tout l'italique ou dont la paire est dehors
    const nx = e.nextSibling;
    if (nx && nx.nodeType === 3 && nx.nodeValue.startsWith(')')) {   // « (1940-1946</em>) » : la fermante rejoint sa paire
      let p = 0; for (const c of e.textContent) p += c === '(' ? 1 : c === ')' ? -1 : 0;
      const z = dernier(); if (p > 0 && z) { z.nodeValue += ')'; nx.nodeValue = nx.nodeValue.slice(1); }
    }
    const t = e.textContent, i0 = t.search(/\S/), i1 = t.search(/\S\s*$/);
    const paire = (i, pas) => { let p = 0; for (let k = i; k >= 0 && k < t.length; k += pas) { p += t[k] === '(' ? pas : t[k] === ')' ? -pas : 0; if (!p) return k; } return -1; };
    const ouvre = t[i0] === '(' ? paire(i0, 1) : null, ferme = t[i1] === ')' ? paire(i1, -1) : null;
    const a = premier(); if (a && ouvre !== null && (ouvre < 0 || ouvre === i1) && /^\s*\(/.test(a.nodeValue)) { const m = a.nodeValue.match(/^(\s*\()/)[1]; a.nodeValue = a.nodeValue.slice(m.length); e.before(document.createTextNode(m)); }
    const z = dernier(); if (z && ferme !== null && (ferme < 0 || ferme === i0) && /\)\s*$/.test(z.nodeValue)) { const m = z.nodeValue.match(/(\)\s*)$/)[1]; z.nodeValue = z.nodeValue.slice(0, -m.length); e.after(document.createTextNode(m)); }
  });
}
window.typoFr = typoFr; window.typoTexte = texte;
})();
