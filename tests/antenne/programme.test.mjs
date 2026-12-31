import test from 'node:test';
import assert from 'node:assert/strict';
import { situer, departs, dureeNette, dansLeFichier, passages, separerTitre, imagePublique, programmeVide, estBip, composer, geometrie } from '../../src/lib/antenne/programme.js';

const t = (uid, total, plus = {}) => ({ uid, id: uid, nom: uid, artiste: '', mime: 'video/mp4', total, ...plus });
const prog = (plus) => ({ ...programmeVide(), trDef: { type: 'Coupe' }, debut: 1000, ...plus });
const a = (s) => 1000 + s * 1000;
const cle = (r) => r && `${r.jingle ? 'jingle ' : ''}${r.titres[0].uid}@${+r.pos.toFixed(3)}`;

test('coupes : durée et position dans le fichier', () => {
  const x = t('x', 100, { coupes: [{ a: 0, b: 10 }, { a: 40, b: 50 }, { a: 45, b: 60 }] });
  assert.equal(dureeNette(x), 70);
  assert.deepEqual(passages(x), [{ a: 10, b: 40 }, { a: 60, b: 100 }]);
  assert.equal(dansLeFichier(x, 0), 10);
  assert.equal(dansLeFichier(x, 29), 39);
  assert.equal(dansLeFichier(x, 30), 60);
});

test('enchaînement simple et boucle', () => {
  const p = prog({ titres: [t('a', 100), t('b', 50)] });
  assert.equal(cle(situer(p, a(99))), 'a@99');
  assert.equal(cle(situer(p, a(100))), 'b@0');
  assert.equal(cle(situer(p, a(150))), 'a@0');
  assert.equal(cle(situer(p, a(150 * 100000 + 120))), 'b@20');
});

test('sans boucle, la musique s’arrête à la fin', () => {
  const p = prog({ boucle: 0, titres: [t('a', 100), t('b', 50)] });
  assert.equal(cle(situer(p, a(149))), 'b@49');
  assert.equal(situer(p, a(150)), null);
});

test('boucle sur un seul titre', () => {
  const p = prog({ boucle: 2, titres: [t('a', 100), t('b', 50)], trDef: { type: 'Fondu', sec: 5 } });
  assert.equal(cle(situer(p, a(250))), 'a@50');
});

test('un titre décoché ne revient pas', () => {
  const p = prog({ titres: [t('a', 10, { garder: false }), t('b', 10), t('c', 10)] });
  assert.deepEqual(situer(p, a(35)).titres.map((x) => x.uid), ['b', 'c']);
});

test('fondu : le suivant démarre avant la fin et les deux se croisent', () => {
  const p = prog({ titres: [t('a', 100), t('b', 60)], trDef: { type: 'Fondu', sec: 4 } });
  assert.equal(cle(situer(p, a(95.9))), 'a@95.9');
  const r = situer(p, a(97));
  assert.equal(cle(r), 'b@1');
  assert.equal(r.avant.titre.uid, 'a');
  assert.equal(r.avant.pos, 97);
  assert.equal(r.avant.reste, 3);
  assert.equal(situer(p, a(100.5)).avant, null);
});

test('jingle entre deux titres', () => {
  const p = prog({ titres: [t('a', 100, { tr: { type: 'Jingle', id: 'j' } }), t('b', 60)], jingles: [{ id: 'j', nom: 'J', total: 5 }] });
  const r = situer(p, a(102));
  assert.equal(r.jingle.pos, 2);
  assert.equal(cle(situer(p, a(105))), 'b@0');
  assert.deepEqual(departs(p, a(10)), [0, 95]);
});

test('jingle supprimé : on enchaîne simplement', () => {
  const p = prog({ titres: [t('a', 100, { tr: { type: 'Jingle', id: 'absent' } }), t('b', 60)] });
  assert.equal(cle(situer(p, a(101))), 'b@1');
});

test('pause : la position ne bouge plus', () => {
  const p = prog({ pause: a(30), titres: [t('a', 100)] });
  assert.equal(cle(situer(p, a(9999))), 'a@30');
});

test('mélange : même tirage pour tout le monde, aucun titre perdu', () => {
  const p = prog({ melange: true, titres: ['a', 'b', 'c', 'd', 'e'].map((x) => t(x, 10)) });
  for (const s of [3, 57, 480, 5003]) {
    const r = situer(p, a(s));
    assert.deepEqual(r, situer(p, a(s)));
    assert.deepEqual(r.titres.map((x) => x.uid).sort(), ['a', 'b', 'c', 'd', 'e']);
  }
});

test('repartir du résultat donne la même suite (régie et auditeurs d’accord)', () => {
  const p = prog({ melange: true, trDef: { type: 'Fondu', sec: 3 }, titres: ['a', 'b', 'c', 'd'].map((x, i) => t(x, 20 + i)) });
  for (let s = 0; s < 400; s += 7) {
    const r = situer(p, a(s));
    const suite = { ...p, titres: r.titres, debut: r.debut };
    assert.equal(cle(situer(suite, a(s + 95))), cle(situer(p, a(s + 95))));
  }
});

test('programme vide ou arrêté', () => {
  assert.equal(situer(programmeVide(), 5), null);
  assert.equal(situer(prog({ debut: 0, titres: [t('a', 10)] }), 5), null);
  assert.deepEqual(departs(prog({ debut: 0, titres: [t('a', 10), t('b', 5)] }), 5), [0, 10]);
});

test('image du public, bips et titres', () => {
  const v = t('a', 10, { bips: [{ a: 2, b: 3 }] });
  assert.equal(imagePublique({ video: true, camera: true, direct: true }, v), 'Caméra');
  assert.equal(imagePublique({ video: true, camera: true, direct: false }, v), 'Clip');
  assert.equal(imagePublique({ video: false, camera: true, direct: true }, v), 'Onde');
  assert.equal(imagePublique({ video: true }, { mime: 'audio/mpeg' }), 'Onde');
  assert.ok(estBip(v, 2.5) && !estBip(v, 3));
  assert.deepEqual(separerTitre('Pachou Man - Nous la (Clip Officiel)'), { artiste: 'Pachou Man', nom: 'Nous la' });
  assert.deepEqual(separerTitre('Lowee - Top Melanin (Remix) ft YoungBoss [MUSIC VIDEO]'), { artiste: 'Lowee', nom: 'Top Melanin (Remix) ft YoungBoss' });
  assert.deepEqual(separerTitre('BREAKING 2'), { artiste: '', nom: 'BREAKING 2' });
});

test('image composée : qui est à l’image, et où', () => {
  const ids = ['i1', 'i2', 'i3', 'i4'], pip = (plus) => ({ type: 'Incrust', cadre: 'Jaune', grand: 'Clip', petit: 'Moi', coin: 'Bas droite', taille: 'Moyen', ...plus });
  assert.deepEqual(composer(null, { ids }), { grand: ['moi'], petits: [] });
  assert.deepEqual(composer(pip(), { clip: true }), { grand: ['clip'], petits: ['moi'] });
  assert.deepEqual(composer(pip(), { clip: false }), { grand: ['moi'], petits: [] }, 'titre sans vidéo : la caméra prend toute la place');
  assert.deepEqual(composer(pip({ petit: 'Ensemble' }), { ids, clip: true }).petits, ['moi', ...ids]);
  // Aucune case ne sort de l'image ni n'en recouvre une autre dans la grille.
  for (const cadre of ['Aucun', 'Jaune']) for (const vertical of [false, true]) for (const defile of [false, true]) for (let n = 0; n <= 4; n++) for (const m of [{ type: 'Duo', cadre }, pip({ cadre, petit: 'Ensemble', taille: 'Grand', coin: 'Haut gauche' })]) {
    const { cases, haut } = geometrie(m, { ids: ids.slice(0, n), clip: true, vertical, defile, bande: true });
    for (const k of cases) assert.ok(k.x >= -0.01 && k.y >= -0.01 && k.x + k.w <= 100.01 && k.y + k.h <= haut + 0.01 && k.w > 10 && k.h > 5, JSON.stringify({ m, n, vertical, k }));
    const g = cases.filter((k) => !k.petit);
    g.forEach((a, i) => g.slice(i + 1).forEach((b) => assert.ok(a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 || a.y + a.h <= b.y + 0.01 || b.y + b.h <= a.y + 0.01)));
  }
});
