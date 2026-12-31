import test from 'node:test';
import assert from 'node:assert/strict';
import '../radio/register.mjs';
const { voix } = await import('../../src/lib/antenne/lecteur.js');
const { programmeVide } = await import('../../src/lib/antenne/programme.js');
const t = (uid, total, plus) => ({ uid, id: uid, total, ...plus });
const p = (plus) => ({ ...programmeVide(), debut: 1, titres: [t('a', 100, { coupes: [{ a: 0, b: 20 }] }), t('b', 60)], ...plus });
const vue = (r) => r.voix.map((v) => `${v.cle} ${+v.x.toFixed(2)} ${+v.gain.toFixed(2)}${v.attente ? ' attente' : ''}`);
test('un seul titre, position dans le fichier après coupe', () => assert.deepEqual(vue(voix(p(), 1 + 10000)), ['a:0 30 1']));
test('le suivant se prépare avant la fin', () => assert.deepEqual(vue(voix(p(), 1 + 70000)), ['a:0 90 1', 'b:0 0 0 attente']));
test('pendant le fondu, les deux s’entendent et la somme vaut 1', () => assert.deepEqual(vue(voix(p(), 1 + 78000)), ['b:0 1 0.33', 'a:0 98 0.67']));
test('en pause, silence', () => assert.deepEqual(voix(p({ pause: 5000 }), 9e6).voix, []));

test('un vocal du public se charge avant, part à l’heure et finit seul', () => {
  const base = { titres: [], debut: 0, direct: true, vocal: { id: 'v', nom: 'Marie', de: 100000, duree: 5 } };
  assert.equal(voix(base, 95000).voix.length, 0);
  assert.deepEqual([voix(base, 98000).voix[0].attente, voix(base, 98000).voix[0].x], [true, 0]);
  assert.deepEqual([voix(base, 102000).voix[0].attente, voix(base, 102000).voix[0].x], [false, 2]);
  assert.equal(voix(base, 105000).voix.length, 0); assert.equal(voix({ ...base, direct: false }, 102000).voix.length, 0);
});
