/* Contenu enregistré dans la maquette, figé pour le site public (lecture seule).
   Généré par publier.py : ne pas modifier à la main. */
(() => {
const D = {
 "reglages/theme": {
  "maj": "2026-12-07T20:59:41.149Z",
  "vars": {
   "--taille-legende": "0.85rem",
   "--taille-sources": "0.98em",
   "bandeau": "vert",
   "styles": {}
  }
 },
 "reglages/images": {
  "maj": "2026-12-19T16:09:32.225Z",
  "tailles": {
   "au-dela-du-monde-connu/image3": "reduite",
   "au-dela-du-monde-connu/image4": "reduite",
   "des-bagages-radioactifs/image5": "large",
   "des-brevets-visionnaires/image2": "reduite",
   "des-brevets-visionnaires/image5": "large",
   "des-brevets-visionnaires/image6": "large",
   "l-odyssee-du-moderateur/image3": "reduite",
   "l-odyssee-du-moderateur/image5": "reduite",
   "un-rongeur-detonant/image10": "reduite",
   "un-rongeur-detonant/image5": "pleine",
   "un-rongeur-detonant/image5-en": "pleine",
   "une-nouvelle-ere/ragazzi-di-via-panisperna": "reduite"
  }
 },
 "reglages/publications": {
  "dates": {
   "beyond-the-known-world": "2022-09-10",
   "radioactive-luggage": "2020-11-08",
   "visionary-patents": "2022-01-21",
   "atomic-ambition": "2026-06-14",
   "the-moderators-odyssey": "2021-01-16",
   "the-battle-of-france": "2020-12-13",
   "a-new-era": "2021-10-23"
  }
 },
 "reglages/contact": {
  "textes": {
   "phrase": "Any thoughts on this episode?",
   "lien": "Write to me",
   "kicker": "Letters from readers",
   "kicker_merci": "",
   "label_message": "Your message",
   "placeholder": "A question, a detail, a typo, an idea…",
   "label_email": "Your email address",
   "facultatif": "(optional, so I can reply)",
   "label_fichier": "Your files",
   "fichier_aide": "(optional: images or PDF, 10 MB in total)",
   "joindre": "Attach",
   "envoyer": "Send",
   "merci": "Thank you, your message is on its way.",
   "merci_suite": "It will be read with all the attention it deserves.",
   "fermer": "Close"
  }
 }
};
const snap = (id, v) => ({ id, exists: v != null, data: () => JSON.parse(JSON.stringify(v)) });
const refuse = async () => { throw { code: 'lecture-seule' }; };
const db = {
  doc: p => ({ get: async () => snap(p.split('/').pop(), D[p]), set: refuse, update: refuse, delete: refuse }),
  collection: c => ({ get: async () => ({ docs: Object.keys(D).filter(k => k.startsWith(c + '/')).map(k => snap(k.slice(c.length + 1), D[k])) }) }),
};
window.claude = { use: async k => (k === 'db' ? db : null) };
})();
