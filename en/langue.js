/* Interrupteur FR | EN : l'autre langue de la page affichée (anglais.py). */
(() => {
const M = {"des-bagages-radioactifs": "radioactive-luggage"}, ICI = 'en';
const cible = () => {
  const m = location.pathname.match(/^\/(fr|en)\/([a-z0-9-]+)\/?$/), s = m && m[2];
  if (ICI === 'fr') return s && M[s] ? '/en/' + M[s] + '/' : '/en/';
  const fr = s && Object.keys(M).find(k => M[k] === s); return fr ? '/fr/' + fr + '/' : '/fr/';
};
const maj = () => { const a = document.querySelector('.langue a'); if (a) a.href = cible(); };
maj(); addEventListener('popstate', maj);
const v = document.getElementById('view'); if (v) new MutationObserver(maj).observe(v, { childList: true });
})();
