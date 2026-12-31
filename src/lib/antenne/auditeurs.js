// Compte les personnes qui écoutent la nouvelle radio.
// Même table que la radio actuelle, avec active=2 : les deux compteurs ne se mélangent pas.
import { db, check } from '@/lib/afoluku-radio/server';
import { ligne } from './serveur';
import { situer } from './programme';

const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
// Un auditeur donne signe de vie toutes les 15 secondes ; après trois oublis, il est parti.
export const DELAI_AUDITEUR = 45000;

const diffuse = (programme, maintenant) => programme.direct || (!programme.pause && !!situer(programme, maintenant));

export async function compter(programme) {
  const maintenant = Date.now();
  if (!diffuse(programme, maintenant)) return 0;
  const r = await db().prepare('SELECT COUNT(DISTINCT viewer_id) AS n FROM afoluku_radio.listener_sessions WHERE active=2 AND updated_at>=?').bind(maintenant - DELAI_AUDITEUR).first();
  return Number(r?.n || 0);
}

export async function signaler(data) {
  const { viewerId, sessionId, sequence, active } = data || {};
  check(typeof viewerId === 'string' && UUID.test(viewerId) && typeof sessionId === 'string' && UUID.test(sessionId), 'Identifiant invalide.');
  check(Number.isSafeInteger(sequence) && sequence > 0 && typeof active === 'boolean', 'Présence invalide.');
  const maintenant = Date.now();
  const ecoute = active && diffuse((await ligne()).programme, maintenant);
  // L'ordre des messages compte : un signe de vie en retard n'annule pas un départ.
  await db().batch([
    db().prepare(`INSERT INTO afoluku_radio.listener_sessions(id,viewer_id,sequence,active,updated_at) VALUES(?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET sequence=excluded.sequence,active=excluded.active,updated_at=excluded.updated_at
      WHERE listener_sessions.sequence<excluded.sequence AND listener_sessions.viewer_id=excluded.viewer_id`).bind(sessionId, viewerId, sequence, ecoute ? 2 : 0, maintenant),
    db().prepare('DELETE FROM afoluku_radio.listener_sessions WHERE updated_at<?').bind(maintenant - 300000),
  ]);
}
