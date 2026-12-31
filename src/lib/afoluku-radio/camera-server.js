import { AccessToken, RoomServiceClient, TrackSource } from 'livekit-server-sdk';
import { db, ApiError } from './server';
import { INVITES_MAX } from '@/lib/antenne/programme';
// Un espace ou un retour à la ligne copié avec la clé suffit à la rendre invalide.
const reglage = (nom) => (process.env[nom] || '').trim();
export function cameraConfigured() { return !!(reglage('LIVEKIT_URL') && reglage('LIVEKIT_API_KEY') && reglage('LIVEKIT_API_SECRET')); }
export function requireCameraConfig() {
    if (!cameraConfigured()) throw new ApiError(503, 'Le relais caméra reste à configurer : LIVEKIT_URL, LIVEKIT_API_KEY et LIVEKIT_API_SECRET dans Vercel. L’aperçu local reste disponible.');
    // Un serveur LiveKit de test sur la machine du développeur n'a pas de certificat.
    const essai = process.env.NODE_ENV !== 'production' && reglage('LIVEKIT_URL').startsWith('ws://localhost');
    if (!essai && !reglage('LIVEKIT_URL').startsWith('wss://')) throw new ApiError(503, 'LIVEKIT_URL doit commencer par wss://.');
}
let initialized;
export async function initializeCamera() {
    initialized ||= (async()=>{
    await db().prepare('CREATE TABLE IF NOT EXISTS afoluku_radio.camera_state (id integer PRIMARY KEY CHECK (id=1), session text NOT NULL, owner_id text NOT NULL, updated_at bigint NOT NULL, ready boolean NOT NULL DEFAULT false)').run();
    await db().prepare('REVOKE ALL ON afoluku_radio.camera_state FROM anon, authenticated').run();
    })().catch(error=>{initialized=undefined;throw error;});
    await initialized;
}
export async function cameraState() {
    if (!cameraConfigured()) return null;
    try {
        const row = await db().prepare('SELECT session FROM afoluku_radio.camera_state WHERE id=1 AND ready=true AND updated_at>?').bind(Date.now()-20000).first();
        return row ? { session: row.session } : null;
    } catch (error) { if (error.code === '42P01') return null; throw error; }
}
export async function cameraToken(session, publish = false, messages = false) {
    requireCameraConfig();
    const token = new AccessToken(reglage('LIVEKIT_API_KEY'), reglage('LIVEKIT_API_SECRET'), { identity: publish ? `studio-${session}` : `viewer-${crypto.randomUUID()}`, ttl: '5m' });
    token.addGrant({roomJoin:true,room:`afoluku-${session}`,canPublish:publish,canSubscribe:!publish || messages,canPublishData:publish && messages,...(publish?{canPublishSources:[TrackSource.CAMERA,TrackSource.MICROPHONE]}:{})});
    return { url:reglage('LIVEKIT_URL'), token:await token.toJwt(), session };
}
export async function removeCameraRoom(session) {
    if (!cameraConfigured()) return;
    const client = new RoomServiceClient(reglage('LIVEKIT_URL').replace('wss://','https://'),reglage('LIVEKIT_API_KEY'),reglage('LIVEKIT_API_SECRET'));
    try { await client.deleteRoom(`afoluku-${session}`); } catch { /* Expired rooms are also cleaned up by the provider. */ }
}

export async function stopCurrentCamera() {
 if(!cameraConfigured())return;
 try {
  const row=await db().prepare('DELETE FROM afoluku_radio.camera_state WHERE id=1 RETURNING session').first();
  if(row)await removeCameraRoom(row.session);
 }catch(error){if(error.code!=='42P01')throw error;}
}

const serviceSalles = () => new RoomServiceClient(reglage('LIVEKIT_URL').replace(/^ws/, 'http'), reglage('LIVEKIT_API_KEY'), reglage('LIVEKIT_API_SECRET'), { requestTimeout: 8 });

/** Invité d'une émission : il publie sa caméra et son micro, mais lui seul décide, avec la régie, qui peut les recevoir. */
export async function jetonInvite(session, nom, audio = false) {
    requireCameraConfig();
    const salle = `afoluku-${session}`;
    const presents = await serviceSalles().listParticipants(salle).catch(() => []);
    if (presents.filter((p) => p.identity.startsWith('invite-')).length >= INVITES_MAX) throw new ApiError(409, 'Il y a déjà quatre invités. Réessaie dans un instant.');
    const identite = `invite-${crypto.randomUUID()}`;
    const token = new AccessToken(reglage('LIVEKIT_API_KEY'), reglage('LIVEKIT_API_SECRET'), { identity: identite, name: nom, ttl: '5m', ...(audio ? { metadata: 'audio' } : {}) });
    token.addGrant({ roomJoin: true, room: salle, canPublish: true, canSubscribe: true, canPublishData: false, canPublishSources: audio ? [TrackSource.MICROPHONE] : [TrackSource.CAMERA, TrackSource.MICROPHONE] });
    return { url: reglage('LIVEKIT_URL'), token: await token.toJwt(), identite };
}
export async function sortirInvite(session, identite) {
    requireCameraConfig();
    await serviceSalles().removeParticipant(`afoluku-${session}`, identite).catch(() => {});
}

/** État du relais, sans donnée sensible : sert à dire ce qui bloque un direct. */
export async function etatRelais() {
    if (!cameraConfigured()) return 'absent';
    try {
        await serviceSalles().listRooms([]);
        return 'ok';
    } catch (e) {
        console.error('Relais LiveKit', new URL(reglage('LIVEKIT_URL')).host, e.status ?? '', e.code ?? e.cause?.code ?? '', e.message);
        if (e.status === 401 || e.status === 403) return 'cle';
        if (e.status === 404 || e.cause?.code === 'ENOTFOUND') return 'adresse';
        if (e.status === 429 || e.status === 402) return 'quota';
        return 'muet';
    }
}
