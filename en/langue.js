/* Interrupteur FR | EN : l'autre langue de la page affichée (anglais.py). */
(() => {
const M = {"des-bagages-radioactifs": "radioactive-luggage", "l-odyssee-du-moderateur": "the-moderators-odyssey", "une-nouvelle-ere": "a-new-era", "des-brevets-visionnaires": "visionary-patents", "l-ambition-atomique": "atomic-ambition", "la-bataille-de-france": "the-battle-of-france", "au-dela-du-monde-connu": "beyond-the-known-world"}, ICI = 'en';
const cible = () => {
  const m = location.pathname.match(/^\/(fr|en)\/([a-z0-9-]+)\/?$/), s = m && m[2];
  if (ICI === 'fr') return s && M[s] ? '/en/' + M[s] + '/' : '/en/';
  const fr = s && Object.keys(M).find(k => M[k] === s); return fr ? '/fr/' + fr + '/' : '/fr/';
};
const maj = () => { const a = document.querySelector('.langue a'); if (a) a.href = cible(); };
maj(); addEventListener('popstate', maj);
const v = document.getElementById('view'); if (v) new MutationObserver(maj).observe(v, { childList: true });
// choix de langue fait avec l'interrupteur : retenu sur l'appareil ; histoiredelatome.com (la racine) y renvoie ensuite (audit 10/12)
document.addEventListener('click', e => { const a = e.target.closest?.('.langue a'); if (a) try { localStorage.setItem('langue', a.hreflang); } catch (x) {} }, true);
})();
