// Projets de voix off, gardés dans ce navigateur (IndexedDB). Rien ne part sur Internet tant qu'on n'ajoute pas à la bibliothèque.
let base;
const ouvrir = () => (base ||= new Promise((ok, non) => {
  const r = indexedDB.open('afoluku-voix', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('projets', { keyPath: 'id' }); r.result.createObjectStore('sons'); };
  r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); base = null; }; ok(r.result); };
  r.onerror = () => { base = null; non(new Error('Ce navigateur ne laisse pas garder les projets. Quitte la navigation privée.')); };
}));
async function agir(magasins, mode, fait) {
  const b = await ouvrir();
  return new Promise((ok, non) => {
    const t = b.transaction(magasins, mode), r = fait((m) => t.objectStore(m));
    t.oncomplete = () => ok(r?.result);
    t.onabort = t.onerror = () => non(new Error(t.error?.name === 'QuotaExceededError' ? 'Il n’y a plus de place sur cet appareil. Supprime un ancien projet.' : 'Le projet n’a pas pu être gardé.'));
  });
}
export const lister = async () => (await agir(['projets'], 'readonly', (m) => m('projets').getAll())).sort((a, b) => b.maj - a.maj);
export const garder = (p) => agir(['projets'], 'readwrite', (m) => m('projets').put(p));
export const garderSon = (cle, pcm) => { navigator.storage?.persist?.().catch(() => {}); return agir(['sons'], 'readwrite', (m) => m('sons').put(pcm, cle)); };
export const lireSon = (cle) => agir(['sons'], 'readonly', (m) => m('sons').get(cle));
export const effacerSon = (cle) => agir(['sons'], 'readwrite', (m) => m('sons').delete(cle));
// Une copie partage ses prises avec l'original : on n'efface que celles qui ne servent plus à personne.
export async function effacer(p) {
  const autres = new Set((await lister()).filter((q) => q.id !== p.id).flatMap((q) => q.prises.map((x) => x.id)));
  return agir(['projets', 'sons'], 'readwrite', (m) => { p.prises.forEach((x) => { if (!autres.has(x.id)) m('sons').delete(x.id); }); return m('projets').delete(p.id); });
}
