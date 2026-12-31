// Va-et-vient entre les projets de cet appareil et ceux gardés en ligne.
import { api } from '@/lib/afoluku-radio/audio';
import { createClient } from '@/utils/supabase/client';
import { decoder } from './studio';
import { prisesUtiles } from './montage';
import * as P from './projets';

const ADRESSE = '/api/antenne/voix';
export const contenu = ({ nom, pistes, cible, limiteur, fond, texte }) => JSON.stringify({ nom, pistes, cible, limiteur, fond, texte });
export const change = (p) => !p.sync || p.sync.contenu !== contenu(p);

/** Projets de l'appareil et projets en ligne, réunis. Sans réseau, ceux de l'appareil suffisent. */
export async function lister() {
  const ici = await P.lister();
  let la;
  try { la = (await api(ADRESSE)).projets; } catch { return ici.map((p) => ({ ...p, lieu: 'ici' })); }
  const liste = ici.map((p) => { const x = la.find((y) => y.id === p.id); return x && x.version > (p.sync?.version || 0) && !change(p) ? { ...p, ...x, lieu: 'plus-recent' } : { ...p, lieu: x && !change(p) ? 'partout' : 'ici' }; });
  return [...liste, ...la.filter((x) => !ici.some((p) => p.id === x.id)).map((x) => ({ ...x, lieu: 'en-ligne' }))].sort((a, b) => b.maj - a.maj);
}

// Le MP3 décale un peu le son, différemment selon les navigateurs. Un « clac » ajouté avant la voix à l'envoi
// permet de retrouver l'instant exact, sinon les coupes tomberaient à côté.
export const REPERE = 4800, APRES = 9600;
export function caler(x, n) {
  let k = 0; for (let i = 0; i < Math.min(x.length, REPERE + 4800); i++) if (Math.abs(x[i]) > Math.abs(x[k])) k = i;
  const y = new Float32Array(n); y.set(x.subarray(k + APRES, k + APRES + n)); return y;
}

/** Rapporte un projet sur cet appareil, avec les prises qui manquent. */
export async function rapporter(id, dire = () => {}) {
  const { version, projet, sons } = await api(`${ADRESSE}?id=${id}`);
  const ici = (await P.lister()).find((p) => p.id === id);
  let k = 0;
  for (const s of sons) {
    dire(k++ / sons.length);
    if (await P.lireSon(s.id)) continue;
    const prise = projet.prises.find((x) => x.id === s.id);
    if (!prise) continue;
    const r = await fetch(s.url);
    if (!r.ok) throw new Error('Une prise ne se télécharge pas. Réessaie dans un instant.');
    const canaux = await decoder(await r.arrayBuffer());
    await P.garderPrise(s.id, (prise.stereo ? canaux : canaux.slice(0, 1)).map((c) => caler(c, prise.n)));
  }
  const p = { ...ici, id, ...projet, prises: [...projet.prises, ...(ici?.prises || []).filter((x) => !projet.prises.some((y) => y.id === x.id))], maj: Date.now() };
  p.sync = { version, sons: sons.map((s) => s.id), contenu: contenu(p) };
  await P.garder(p);
  return p;
}

/** Envoie ce qui a changé et rend l'état en ligne du projet. */
export async function envoyer(p, atelier) {
  const la = new Set(p.sync?.sons || []), photo = contenu(p);
  for (const son of prisesUtiles(p)) {
    if (la.has(son)) continue;
    const { fichier } = await atelier.dire('compresser', { id: son });
    const t = await api(ADRESSE, 'POST', { action: 'envoi', voix: p.id, son, taille: fichier.size });
    const { error } = await createClient().storage.from('afoluku-radio').uploadToSignedUrl(t.chemin, t.jeton, fichier, { contentType: 'audio/mpeg' });
    if (error) throw new Error('L’envoi a été coupé.');
    la.add(son);
  }
  const { nom, pistes, active, cible, limiteur, morceaux, reglages, style, fond, texte, prises } = p;
  const r = await api(ADRESSE, 'POST', { action: 'garder', id: p.id, version: p.sync?.version || 0, projet: { nom, pistes, active, cible, limiteur, morceaux, reglages, style, fond, texte, prises } });
  return { version: r.version, sons: r.sons, contenu: photo };
}
export const effacer = (id) => api(ADRESSE, 'POST', { action: 'effacer', id });
