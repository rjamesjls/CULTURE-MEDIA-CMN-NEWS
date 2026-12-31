import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { postgres, identity } from '../radio/runtime.mjs';
import '../radio/register.mjs';
process.env.RADIO_DATABASE_URL = 'postgresql://local-test-only';
await postgres.exec('CREATE ROLE anon;CREATE ROLE authenticated;CREATE SCHEMA storage;CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);');
for (const f of ['20260927120000_afoluku_radio', '20261231090000_antenne', '20261231090000_antenne', '20261231150000_voix', '20261231150000_voix']) await postgres.exec(await readFile(new URL(`../../supabase/migrations/${f}.sql`, import.meta.url), 'utf8'));
const etat = await import('../../src/app/api/antenne/etat/route.js');
const regie = await import('../../src/app/api/antenne/regie/route.js');
const titres = await import('../../src/app/api/antenne/titres/route.js');
const A = '00000000-0000-4000-8000-0000000000a1', B = '00000000-0000-4000-8000-0000000000b2', J = '00000000-0000-4000-8000-0000000000c3';
for (const [id, title, d, mime, kind] of [[A, 'Lantje - Na so a libi de (Clip)', 225, 'video/mp4', 'music'], [B, 'BREAKING 2', 49, 'audio/mpeg', 'music'], [J, 'Jingle un', 5, 'audio/mpeg', 'jingle']]) await postgres.query('INSERT INTO afoluku_radio.tracks(id,title,duration,bytes,mime,content_kind,created_at) VALUES($1,$2,$3,1,$4,$5,1)', [id, title, d, mime, kind]);
const url = 'https://afolukutv.test/api/antenne/regie';
const lire = async (r) => ({ status: r.status, data: await r.json() });
const poster = async (data, entetes = {}) => lire(await regie.POST(new Request(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...entetes }, body: JSON.stringify(data) })));
const charger = async (appareil = 'appareil-un') => lire(await regie.GET(new Request(`${url}?appareil=${appareil}`)));
const heure = Date.now; let now = 1800000000000; Date.now = () => now;

assert.equal((await lire(await etat.GET())).data.revision, 0);
identity.user = null;
assert.equal((await charger()).status, 401);
assert.equal((await poster({ action: 'enregistrer' })).status, 401);
identity.user = { id: 'x' }; identity.profile.role = 'reader';
assert.equal((await charger()).status, 403);
identity.profile.role = 'admin';
assert.equal((await poster({ action: 'enregistrer' }, { origin: 'https://ailleurs.test' })).status, 403);

let r = await charger();
assert.equal(r.data.bibliotheque.length, 3);
assert.deepEqual({ nom: r.data.bibliotheque.find((t) => t.id === A).nom, artiste: r.data.bibliotheque.find((t) => t.id === A).artiste }, { nom: 'Na so a libi de', artiste: 'Lantje' });
const programme = { titres: [{ uid: 'u-0001', id: A, nom: 'faux', coupes: [{ a: 0, b: 10 }], bips: [], tr: { type: 'Jingle', id: J } }, { uid: 'u-0002', id: B }], debut: now, trDef: { type: 'Fondu', sec: 3 }, inconnu: 'non', bande: { id: 'animateur', haut: 'RJ', bas: 'x'.repeat(900) } };
r = await poster({ action: 'enregistrer', appareil: 'appareil-un', revision: 0, programme, reglages: { listeB: [] } });
assert.equal(r.status, 200); assert.equal(r.data.revision, 1);
const publie = (await lire(await etat.GET())).data;
assert.equal(publie.programme.titres[0].nom, 'Na so a libi de', 'les infos viennent de la bibliothèque, pas du navigateur');
assert.deepEqual(publie.programme.jingles, [{ id: J, nom: 'Jingle un', total: 5 }]);
assert.equal(publie.programme.inconnu, undefined); assert.equal(publie.programme.bande.bas.length, 300);
assert.equal(publie.reglages, undefined, 'les réglages de la régie restent privés');

assert.equal((await poster({ action: 'enregistrer', appareil: 'appareil-un', revision: 0, programme })).status, 409);
for (const faux of [{ ...programme, titres: [{ uid: 'u-0001', id: crypto.randomUUID() }] }, { ...programme, titres: [programme.titres[0], programme.titres[0]] }, { ...programme, titres: [{ uid: 'u-0001', id: B, coupes: [{ a: 0, b: 49 }] }] }, { ...programme, trDef: { type: 'Magie' } }, null]) assert.equal((await poster({ action: 'enregistrer', appareil: 'appareil-un', revision: 1, programme: faux })).status, 400);

// Une seule régie à la fois.
assert.equal((await charger('appareil-deux')).data.occupee, true);
assert.equal((await poster({ action: 'enregistrer', appareil: 'appareil-deux', revision: 1, programme })).status, 423);
assert.equal((await poster({ action: 'presence', appareil: 'appareil-deux' })).data.occupee, true);
assert.equal((await poster({ action: 'presence', appareil: 'appareil-deux', prendre: true })).data.occupee, false);
assert.equal((await poster({ action: 'presence', appareil: 'appareil-un' })).data.occupee, true);
now += 26000;
assert.equal((await poster({ action: 'presence', appareil: 'appareil-un' })).data.occupee, false);

const corriger = async (data) => lire(await titres.PATCH(new Request('https://afolukutv.test/api/antenne/titres', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })));
r = await corriger({ id: B, nom: 'Breaking 2', artiste: 'YoungBoss', sorte: 'music' });
assert.equal(r.data.bibliotheque.find((t) => t.id === B).artiste, 'YoungBoss');
assert.equal((await corriger({ id: B, nom: ' ', artiste: '', sorte: 'music' })).status, 400);
assert.equal((await postgres.query('SELECT title FROM afoluku_radio.tracks WHERE id=$1', [B])).rows[0].title, 'BREAKING 2', 'la radio actuelle garde son titre');
// Carton d'une scène.
{
  const ici = (await charger('appareil-un')).data;
  const pose = async (ecran, revision) => (await poster({ action: 'enregistrer', appareil: 'appareil-un', revision, programme: { ...ici.programme, ecran } })).data.programme.ecran;
  assert.deepEqual(await pose({ titre: 'Pause', texte: 'x'.repeat(200), couleur: 'Rose', piege: 1 }, ici.revision), { titre: 'Pause', texte: 'x'.repeat(120), couleur: 'Jaune' });
  assert.equal(await pose({ titre: '  ' }, ici.revision + 1), null);
}
// Compteur d'auditeurs.
const auditeurs = await import('../../src/app/api/antenne/auditeurs/route.js');
const signe = async (viewerId, sessionId, sequence, active, entetes = {}) => (await auditeurs.POST(new Request('https://afolukutv.test/api/antenne/auditeurs', { method: 'POST', headers: { 'Content-Type': 'application/json', ...entetes }, body: JSON.stringify({ viewerId, sessionId, sequence, active }) }))).status;
const nombre = async () => (await poster({ action: 'presence', appareil: 'appareil-un' })).data.auditeurs;
const enCours = (await charger('appareil-un')).data;
await poster({ action: 'enregistrer', appareil: 'appareil-un', revision: enCours.revision, programme: { ...enCours.programme, debut: now, pause: 0, boucle: 1 } });
const [v1, v2, s1, s2, s3] = Array.from({ length: 5 }, () => crypto.randomUUID());
assert.equal(await nombre(), 0);
assert.equal(await signe(v1, s1, 1, true), 200); await signe(v1, s2, 1, true); await signe(v2, s3, 1, true);
assert.equal(await nombre(), 2, 'deux onglets de la même personne comptent une fois');
await signe(v2, s3, 3, false); await signe(v2, s3, 2, true);
assert.equal(await nombre(), 1, 'un message en retard ne ramène pas un auditeur parti');
assert.equal(Number((await postgres.query('SELECT count(*) n FROM afoluku_radio.listener_sessions WHERE active=1')).rows[0].n), 0, 'la radio actuelle ne compte pas ces auditeurs');
assert.equal(await signe('x', s1, 2, true), 400); assert.equal(await signe(v1, s1, 2, true, { origin: 'https://ailleurs.test' }), 403);
now += 46000;
assert.equal(await nombre(), 0, 'sans signe de vie, l’auditeur est parti');
// Direct : la régie parle, le public écoute, et rien ne continue sans régie.
{
  const direct = await import('../../src/app/api/antenne/direct/route.js');
  const etat = await import('../../src/app/api/antenne/etat/route.js');
  const demander = async (d) => { const r = await direct.POST(new Request('https://afolukutv.test/api/antenne/direct', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) })); return { status: r.status, data: await r.json() }; };
  Object.assign(process.env, { LIVEKIT_URL: 'wss://essai.test', LIVEKIT_API_KEY: 'cle', LIVEKIT_API_SECRET: 'secret-de-test-assez-long-pour-signer' });
  const droits = (d) => JSON.parse(Buffer.from(d.token.split('.')[1], 'base64url')).video;
  assert.equal((await demander({ action: 'ecouter' })).status, 409, 'pas de relais hors direct');
  const la = (await charger('appareil-un')).data;
  await poster({ action: 'enregistrer', appareil: 'appareil-un', revision: la.revision, programme: { ...la.programme, direct: true, camera: true, bande: { id: 'animateur', haut: 'RJ', bas: '', emi: '' } } });
  assert.equal((await demander({ action: 'parler', appareil: 'appareil-deux' })).status, 423);
  const regie = droits((await demander({ action: 'parler', appareil: 'appareil-un' })).data), publique = droits((await demander({ action: 'ecouter' })).data);
  assert.equal(regie.canPublish, true); assert.equal(publique.canPublish, false); assert.equal(publique.canSubscribe, true); assert.equal(regie.room, publique.room);
  assert.equal((await (await etat.GET()).json()).programme.direct, true);
  // Invité : un lien secret, seulement pendant que l'animateur a ouvert les coulisses.
  assert.equal(regie.canSubscribe, true, 'la régie reçoit l’invité');
  const code = 'c'.repeat(32), id = `invite-${crypto.randomUUID()}`;
  assert.equal((await demander({ action: 'inviter', code: '', nom: 'Kévin' })).status, 404, 'sans lien créé, personne n’entre');
  const montage = { type: 'Duo', titre: '', texte: '', couleur: 'Noir', nom: 'RJ', cadre: 'Jaune' };
  const garder = async (coulisses, plus = {}) => { const x = (await charger('appareil-un')).data; return poster({ action: 'enregistrer', appareil: 'appareil-un', revision: x.revision, programme: { ...x.programme, ...plus }, reglages: { ...x.reglages, invitation: code, coulisses } }); };
  assert.equal((await garder(false)).status, 200);
  assert.equal((await demander({ action: 'inviter', code, nom: 'Kévin' })).status, 425);
  await garder(true, { montage, defile: ' Bonsoir ', invites: [...Array(6)].map((_, i) => ({ id: i ? `invite-${crypto.randomUUID()}` : id, nom: 'Kévin', micro: true, volume: 80 })) });
  assert.equal((await demander({ action: 'inviter', code: 'autre', nom: 'Kévin' })).status, 404);
  assert.equal((await demander({ action: 'inviter', code, nom: ' ' })).status, 400);
  const venu = await demander({ action: 'inviter', code, nom: 'Kévin' });
  assert.equal(venu.status, 200); assert.equal(droits(venu.data).room, regie.room); assert.equal(droits(venu.data).canPublishData, false);
  const vu = await (await etat.GET()).json();
  assert.deepEqual([vu.programme.montage, vu.programme.defile, vu.programme.invites[0].id, vu.programme.invites.length], [montage, 'Bonsoir', id, 4]);
  assert.ok(!JSON.stringify(vu).includes(code), 'le lien d’invitation ne sort jamais vers le public');
  now += 26000;
  const seul = (await (await etat.GET()).json()).programme;
  assert.deepEqual([seul.direct, seul.camera, seul.bande, seul.montage, seul.invites], [false, false, null, null, []], 'sans régie, le direct s’arrête');
  assert.equal((await demander({ action: 'ecouter' })).status, 409);
}
// Voix off en ligne : chacun chez soi, versions, place comptée et ménage.
{
  const voix = await import('../../src/app/api/antenne/voix/route.js');
  const u = 'https://afolukutv.test/api/antenne/voix';
  const dire = async (d, entetes = {}) => lire(await voix.POST(new Request(u, { method: 'POST', headers: { 'Content-Type': 'application/json', ...entetes }, body: JSON.stringify(d) })));
  const voir = async (i) => lire(await voix.GET(new Request(i ? `${u}?id=${i}` : u)));
  const nb = async () => Number((await postgres.query('SELECT COUNT(*) AS n FROM afoluku_radio.voix_sons')).rows[0].n);
  const moi = identity.user, V = crypto.randomUUID(), s1 = crypto.randomUUID(), s2 = crypto.randomUUID();
  const projet = (morceaux) => ({ nom: 'Essai', morceaux, prises: [{ id: s1, nom: 'Prise 1', n: 100 }, { id: s2, nom: 'Prise 2', n: 50 }], reglages: {}, style: '', fond: {}, texte: '' });
  identity.user = null; assert.equal((await voir()).status, 401); assert.equal((await dire({ action: 'effacer', id: V })).status, 401); identity.user = moi;
  assert.equal((await dire({ action: 'effacer', id: V }, { origin: 'https://ailleurs.test' })).status, 403);
  assert.equal((await dire({ action: 'garder', id: V, version: 0, projet: projet([{ prise: s1, de: 0, a: 9 }]) })).status, 409, 'le son d’abord');
  for (const son of [s1, s2]) assert.equal((await dire({ action: 'envoi', voix: V, son, taille: 1000 })).status, 200);
  let g = await dire({ action: 'garder', id: V, version: 0, projet: projet([{ prise: s1, de: 0, a: 9 }, { prise: s2, de: 0, a: 9 }]) });
  assert.equal(g.status, 200); assert.equal(g.data.version, 1); assert.equal(await nb(), 2);
  g = await dire({ action: 'garder', id: V, version: 1, projet: projet([{ prise: s2, de: 0, a: 9 }]) });
  assert.deepEqual(g.data, { version: 2, sons: [s2] }); assert.equal(await nb(), 1, 'la prise remplacée part tout de suite');
  assert.equal((await dire({ action: 'garder', id: V, version: 1, projet: projet([]) })).status, 412, 'modifié ailleurs');
  assert.equal((await voir(V)).data.projet.prises.length, 1); assert.equal((await voir()).data.projets.length, 1);
  assert.equal((await dire({ action: 'envoi', voix: V, son: s1, taille: 41 * 1024 * 1024 })).status, 400);
  await postgres.query('UPDATE afoluku_radio.voix_sons SET taille=$1', [150 * 1024 * 1024]);
  assert.equal((await dire({ action: 'envoi', voix: crypto.randomUUID(), son: s1, taille: 1000 })).status, 507);
  identity.user = { id: '00000000-0000-4000-8000-0000000000ff' };
  assert.equal((await voir(V)).status, 404); assert.equal((await dire({ action: 'effacer', id: V })).status, 404); assert.equal((await dire({ action: 'garder', id: V, version: 2, projet: projet([]) })).status, 404); assert.equal((await voir()).data.projets.length, 0);
  identity.user = moi; now += 31 * 86400000;
  assert.equal((await voir()).data.projets.length, 0, 'oublié 30 jours'); assert.equal(await nb(), 0);
}
// Messages du public.
{
  const vers = await import('../../src/app/api/antenne/messages/route.js'), son = await import('../../src/app/api/antenne/messages/[id]/route.js');
  const u = 'https://afolukutv.test/api/antenne/messages', moi = identity.user, W1 = crypto.randomUUID(), W2 = crypto.randomUUID();
  const poste = async (d, h = {}) => lire(await vers.POST(new Request(u, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(d) })));
  const envoyer = async (d, h = {}) => { const f = new FormData(); for (const [k, v] of Object.entries(d)) f.append(k, v instanceof Uint8Array ? new Blob([v], { type: 'audio/mpeg' }) : v); return lire(await vers.POST(new Request(u, { method: 'POST', headers: { 'x-forwarded-for': '1.2.3.4', ...h }, body: f }))); };
  const boite = async () => lire(await vers.GET()), entendre = async (i) => (await son.GET(new Request(`${u}/${i}`), { params: Promise.resolve({ id: i }) })).status;
  const poser = async (plus) => { const x = (await charger('appareil-un')).data; return (await poster({ action: 'enregistrer', appareil: 'appareil-un', revision: x.revision, programme: { ...x.programme, ...plus } })).data; };
  const mp3 = (s) => { const x = new Uint8Array(s * 8000); x[0] = 0xff; x[1] = 0xfb; return x; };
  // Avant la création des tables : la radio marche, les messages sont simplement fermés.
  await poser({ direct: true });
  assert.equal((await lire(await etat.GET())).status, 200); assert.equal((await boite()).data.absent, true);
  assert.equal((await envoyer({ visiteur: W1, sorte: 'texte', nom: 'Marie', texte: 'Bonsoir' })).status, 503);
  for (let k = 0; k < 2; k++) await postgres.exec(await readFile(new URL('../../supabase/migrations/20261231170000_messages.sql', import.meta.url), 'utf8'));
  await poser({ direct: false });
  assert.equal((await envoyer({ visiteur: W1, sorte: 'texte', nom: 'Marie', texte: 'Bonsoir' })).status, 409, 'seulement en direct');
  await poser({ direct: true }); identity.user = null;
  assert.equal((await boite()).status, 401);
  assert.equal((await envoyer({ visiteur: W1, sorte: 'texte', nom: 'Marie', texte: 'Bonsoir' }, { origin: 'https://ailleurs.test' })).status, 403);
  for (const faux of [{ visiteur: 'x', sorte: 'texte', nom: 'M', texte: 'a' }, { visiteur: W1, sorte: 'bloque', nom: 'M' }, { visiteur: W1, sorte: 'texte', nom: ' ', texte: 'a' }, { visiteur: W1, sorte: 'texte', nom: 'M', texte: ' ' }, { visiteur: W1, sorte: 'dedicace', nom: 'M', texte: 'a' }, { visiteur: W1, sorte: 'vocal', nom: 'M', son: new Uint8Array(9000) }, { visiteur: W1, sorte: 'vocal', nom: 'M', son: mp3(70) }]) assert.equal((await envoyer(faux)).status, 400);
  assert.equal((await envoyer({ visiteur: W1, sorte: 'texte', nom: 'Marie', texte: `Bon\u202Esoir ${'x'.repeat(300)}` })).status, 200); now += 1;
  assert.equal((await envoyer({ visiteur: W1, sorte: 'dedicace', nom: 'Marie', pour: 'sa mère à Mana', texte: '' })).status, 200); now += 1;
  assert.equal((await envoyer({ visiteur: W2, sorte: 'vocal', nom: 'Kévin', son: mp3(5) })).status, 200);
  for (const action of ['passe', 'effacer', 'vider', 'bloquer', 'constructor']) assert.equal((await poste({ action })).status, 401);
  identity.user = moi;
  let b = (await boite()).data.messages; const [voc, ded, txt] = b;
  assert.deepEqual([voc.sorte, voc.duree, ded.pour, txt.texte.length, txt.texte.slice(0, 9), txt.visiteur], ['vocal', 5, 'sa mère à Mana', 200, 'Bon soir ', undefined]);
  // Le son reste privé jusqu'au passage à l'antenne.
  assert.equal(await entendre(voc.id), 307); identity.user = null; assert.equal(await entendre(voc.id), 401); identity.user = moi;
  assert.deepEqual((await poser({ vocal: { id: voc.id, nom: 'Kévin', de: now, duree: 5, piege: 1 } })).programme.vocal, { id: voc.id, nom: 'Kévin', de: now, duree: 5 });
  identity.user = null; assert.equal(await entendre(voc.id), 307); assert.equal(await entendre(crypto.randomUUID()), 401); identity.user = moi;
  assert.equal((await poste({ action: 'passe', id: voc.id })).status, 200); assert.equal((await boite()).data.messages[0].etat, 'passe');
  await poser({ messages: false }); assert.equal((await envoyer({ visiteur: W2, sorte: 'texte', nom: 'K', texte: 'a' })).status, 409); await poser({ messages: true });
  // Réactions et votes : seulement des totaux.
  const S = { id: crypto.randomUUID(), question: 'Quel son ?', choix: ['Kaséko', 'Aléké', ' '], ouvert: true, image: true };
  assert.deepEqual((await poser({ sondage: S })).programme.sondage.choix, ['Kaséko', 'Aléké']);
  assert.equal((await poste({ action: 'reagir', visiteur: W1, envois: { '🔥': 999, '💣': 3 } })).status, 200); assert.equal((await poste({ action: 'reagir', visiteur: W1, envois: { '💣': 3 } })).status, 400);
  await poste({ action: 'voter', visiteur: W1, sondage: S.id, choix: 0 }); await poste({ action: 'voter', visiteur: W2, sondage: S.id, choix: 0 });
  assert.deepEqual((await poste({ action: 'voter', visiteur: W1, sondage: S.id, choix: 1 })).data.votes, [1, 1], 'on change d’avis, on ne vote pas deux fois');
  assert.equal((await poste({ action: 'voter', visiteur: W1, sondage: S.id, choix: 2 })).status, 400);
  now += 2000; const vu = (await lire(await etat.GET())).data; assert.deepEqual(vu.ambiance, { reactions: { '🔥': 15 }, votes: [1, 1] }); assert.ok(!JSON.stringify(vu).includes('Marie'));
  await poser({ sondage: { ...S, ouvert: false } }); assert.equal((await poste({ action: 'voter', visiteur: W1, sondage: S.id, choix: 0 })).status, 409);
  // Freins, blocage et ménage.
  for (let k = 0; k < 3; k++) assert.equal((await envoyer({ visiteur: W1, sorte: 'texte', nom: 'Marie', texte: 'encore' })).status, 200);
  assert.equal((await envoyer({ visiteur: W1, sorte: 'texte', nom: 'Marie', texte: 'encore' })).status, 429);
  assert.equal((await poste({ action: 'bloquer', id: txt.id })).status, 200); b = (await boite()).data.messages; assert.equal(b.length, 1);
  assert.equal((await envoyer({ visiteur: W1, sorte: 'texte', nom: 'Marie', texte: 'encore' })).status, 200); assert.equal((await boite()).data.messages.length, 1, 'bloquée : rien n’arrive');
  assert.equal((await poste({ action: 'effacer', id: voc.id })).status, 200); assert.equal((await poste({ action: 'effacer', id: voc.id })).status, 404);
  await envoyer({ visiteur: W2, sorte: 'texte', nom: 'K', texte: 'a' }); assert.equal((await boite()).data.messages.length, 1);
  now += 8 * 86400000; assert.equal((await boite()).data.messages.length, 0, 'effacé après sept jours');
  assert.equal(Number((await postgres.query("SELECT COUNT(*) n FROM afoluku_radio.messages")).rows[0].n), 1, 'le blocage dure trente jours');
  // Demandes pour monter dans l'émission.
  const direct = await import('../../src/app/api/antenne/direct/route.js'), W3 = crypto.randomUUID(), W4 = crypto.randomUUID();
  const entrer = async (demande) => lire(await direct.POST(new Request('https://afolukutv.test/api/antenne/direct', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'monter', demande }) })));
  const demande = (visiteur, plus = {}) => poste({ action: 'demander', visiteur, nom: 'Tina', mode: 'audio', mot: 'Bonsoir', ...plus });
  const suite = async (demande) => (await poste({ action: 'suivreDemande', demande })).data.etat, attente = async () => (await boite()).data.demandes;
  await poser({ direct: false }); assert.equal((await demande(W3)).status, 409, 'seulement en direct');
  await poser({ direct: true, monter: false }); assert.equal((await demande(W3)).status, 409, 'fermé par la régie'); assert.equal((await lire(await etat.GET())).data.programme.monter, false);
  await poser({ monter: true });
  for (const faux of [{ mode: 'tv' }, { nom: ' ' }, { visiteur: 'x' }]) assert.equal((await demande(W3, faux)).status, 400);
  identity.user = null; const d1 = (await demande(W3)).data.demande; now += 1; const d2 = (await demande(W3, { mode: 'video' })).data.demande; now += 1; const d3 = (await demande(W4, { nom: 'Paul' })).data.demande;
  for (const action of ['accepter', 'refuser', 'bloquerDemande']) assert.equal((await poste({ action, id: d2 })).status, 401);
  assert.equal((await entrer(d2)).status, 403, 'pas encore accepté'); assert.equal((await entrer(crypto.randomUUID())).status, 404); identity.user = moi;
  let f = await attente(); assert.deepEqual(f.map((x) => [x.id, x.nom, x.mode, x.etat]), [[d2, 'Tina', 'video', 'attente'], [d3, 'Paul', 'audio', 'attente']], 'une seule demande par personne'); assert.equal(f[0].visiteur, undefined);
  assert.equal((await poste({ action: 'suivreDemande', demande: d1 })).status, 404); assert.equal(await suite(d2), 'attente');
  await poser({ monter: false }); assert.equal(await suite(d2), 'fermee'); await poser({ monter: true });
  await poste({ action: 'accepter', id: d2 }); assert.equal(await suite(d2), 'acceptee');
  await poste({ action: 'refuser', id: d3 }); assert.equal(await suite(d3), 'refusee'); await poste({ action: 'accepter', id: d3 }); assert.equal(await suite(d3), 'refusee', 'un refus reste un refus'); assert.equal((await demande(W4)).status, 429);
  Object.assign(process.env, { LIVEKIT_URL: 'wss://essai.invalid', LIVEKIT_API_KEY: 'cle-essai', LIVEKIT_API_SECRET: 'x'.repeat(40) });
  const contenu = (j) => JSON.parse(Buffer.from(j.split('.')[1], 'base64url')); let a = (await entrer(d2)).data;
  assert.ok(contenu(a.token).video.canPublishSources.length === 2 && !contenu(a.token).metadata); assert.equal((await attente()).length, 0, 'arrivée : plus dans la file');
  await direct.POST(new Request('https://afolukutv.test/api/antenne/direct', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'sortir', identite: a.identite }) }));
  assert.equal(await suite(d2), 'finie'); assert.equal((await entrer(d2)).status, 403, 'raccroché : ne revient pas seul');
  now += 4 * 60000; await poser({}); const d4 = (await demande(W4)).data.demande; await poste({ action: 'accepter', id: d4 }); a = (await entrer(d4)).data; assert.deepEqual([contenu(a.token).video.canPublishSources, contenu(a.token).metadata], [['microphone'], 'audio'], 'audio : micro seulement');
  const d5 = (await demande(W3)).data.demande; now += 21000; assert.equal((await attente()).length, 0, 'page fermée : sort de la file'); await suite(d5); assert.equal((await attente()).length, 1);
  await poste({ action: 'annulerDemande', demande: d5 }); assert.equal((await attente()).length, 0);
  const d6 = (await demande(W3)).data.demande; await poste({ action: 'bloquerDemande', id: d6 }); assert.equal(await suite(d6), 'refusee'); now += 5 * 60000; await poser({}); assert.equal((await demande(W3)).status, 409, 'bloqué');
}
Date.now = heure;
console.log('API antenne : ok');
await postgres.close();
