import { PREREGLAGES, reconnaitre, valeurs } from '../../src/lib/antenne/voix/prereglages.js';
import { limiteurValide } from '../../src/lib/antenne/voix/traitement.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { limiterSortie, reglagesValides, filtresEq, reponse, actifs, baisseComp, reglageComp, FE, STYLES, NATUREL, niveau, crete, limiter, deesser, compresser, porte, traiter, mixer, filtre, passer } from '../../src/lib/antenne/voix/traitement.js';
import { assemblerCotes, avecPistes, blocs, deplacer, poserSur, prisesUtiles, replier, duree, couper, supprimer, taire, extraire, remplacer, volume, fondu, assembler, silences, joints } from '../../src/lib/antenne/voix/montage.js';

const sinus = (f, s, g = 0.5) => Float32Array.from({ length: s * FE }, (_, i) => g * Math.sin((2 * Math.PI * f * i) / FE));
const rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / (b - a)); };
const dB = (a, b) => 20 * Math.log10(a / b);
// Fausse voix : syllabes de 200 Hz et harmoniques, avec des pauses.
const voix = (s = 6) => Float32Array.from({ length: s * FE }, (_, i) => { const t = i / FE; if (t % 2 > 1.4) return 0.0004 * Math.sin(i * 1.7); const e = 0.5 + 0.5 * Math.sin(2 * Math.PI * 4 * t); return 0.15 * e * [1, 2, 3, 5, 9].reduce((v, h) => v + Math.sin(2 * Math.PI * 180 * h * t) / h, 0); });

test('niveau perçu : référence de la norme', () => {
  assert.ok(Math.abs(niveau([sinus(997, 5, 1), new Float32Array(5 * FE)]) + 3.01) < 0.1); // un canal plein = -3,01 LUFS
});
test('filtres : le grondement part, la voix reste', () => {
  const f = filtre('haut', 75);
  assert.ok(dB(rms(passer(sinus(20, 1), f)), rms(sinus(20, 1))) < -20);
  assert.ok(Math.abs(dB(rms(passer(sinus(1000, 1), f)), rms(sinus(1000, 1)))) < 0.2);
});
test('limiteur : jamais au-dessus du plafond', () => {
  const x = sinus(300, 2, 1.8); x[5000] = 6; limiter([x], 0.84); assert.ok(crete(x) <= 0.8401);
  const calme = sinus(300, 1, 0.3), avant = calme.slice(); limiter([calme], 0.84); assert.ok(calme.every((v, i) => Math.abs(v - avant[i]) < 1e-5), 'un son calme ne change pas');
});
test('dé-esseur : baisse les « s », pas la voix', () => {
  const s = sinus(7500, 1, 0.2), v = sinus(400, 1, 0.2);
  assert.ok(dB(rms(deesser(s.slice(), 1), 4800), rms(s, 4800)) < -6); assert.ok(Math.abs(dB(rms(deesser(v.slice(), 1), 4800), rms(v, 4800))) < 0.5);
});
test('compresseur et porte', () => {
  const x = Float32Array.from([...sinus(300, 1, 0.05), ...sinus(300, 1, 0.8)]), y = compresser(x.slice(), 1);
  assert.ok(dB(rms(x, FE * 1.5), rms(x, 0, FE)) - dB(rms(y, FE * 1.5), rms(y, 0, FE)) > 6);
  const z = voix(), p = porte(z, 1); assert.ok(dB(rms(p, FE * 1.7, FE * 1.95), rms(z, FE * 1.7, FE * 1.95)) < -10); assert.ok(Math.abs(dB(rms(p, FE * 0.2, FE), rms(z, FE * 0.2, FE))) < 0.5);
});
test('tous les styles : niveau juste, sans saturation ni valeur folle', () => {
  for (const [nom, s] of Object.entries(STYLES)) {
    const c = traiter(voix(), { ...NATUREL, ...s });
    for (const x of c) assert.ok(x.every(Number.isFinite) && crete(x) <= 0.8415, nom);
    assert.ok(Math.abs(niveau(c) + 16) < 1.2, `${nom} : ${niveau(c).toFixed(1)}`);
  }
  const extreme = traiter(voix(), { ...NATUREL, graves: 12, presence: 12, brillance: 12, deesseur: 100, compression: 100, chaleur: 100, reverb: 100, reverbTaille: 100, echo: 100, echoRetour: 100, echoTemps: 1000 });
  assert.ok(extreme.every((x) => x.every(Number.isFinite) && crete(x) <= 0.8415));
  const muet = traiter(new Float32Array(FE), NATUREL); assert.ok(muet.every((x) => crete(x) < 0.01), 'un silence reste un silence');
  assert.equal(traiter(new Float32Array(0), NATUREL)[0].length, 0);
});
test('la réverb et l’écho ont une fin naturelle', () => {
  const c = traiter(voix(2), { ...NATUREL, reverb: 60, reverbTaille: 60 }); const n = c[0].length;
  assert.ok(n > 2.5 * FE); assert.ok(rms(c[0], n - 2400) < 0.01); assert.ok(rms(c[0], 1.55 * FE, 1.7 * FE) > 0.004);
});
test('musique de fond : elle descend sous la voix', () => {
  const v = [voix(8).fill(0, 4 * FE), voix(8).fill(0, 4 * FE)], c = mixer(v.map((x) => x.map(() => 0).map((_, i) => x[i])), [sinus(1000, 3, 0.3), sinus(1000, 3, 0.3)], { volume: 40, creux: 100, intro: 2, fin: 1 });
  assert.equal(c[0].length, 11 * FE); const seule = rms(c[0], 1.6 * FE, 1.65 * FE), apres = rms(c[0], 7.5 * FE, 8 * FE);
  const fondSous = mixer([new Float32Array(FE), new Float32Array(FE)], [sinus(1000, 3, 0.3)], { volume: 40 }); assert.ok(rms(fondSous[0]) > 0.01); assert.ok(apres > 0.02 && seule > 0.01);
});
test('montage : couper, supprimer, reprendre, sans toucher aux prises', () => {
  const l = [{ prise: 'a', de: 0, a: 1000 }, { prise: 'b', de: 50, a: 550 }];
  assert.equal(duree(l), 1500); assert.deepEqual(joints(couper(l, 400)), [400, 1000]); assert.equal(duree(couper(l, 1000)), 1500); assert.equal(couper(l, 1000).length, 2);
  assert.deepEqual(supprimer(l, 900, 1100), [{ prise: 'a', de: 0, a: 900 }, { prise: 'b', de: 150, a: 550 }]);
  assert.deepEqual(taire(l, 100, 200)[1], { silence: 100 }); assert.deepEqual(extraire(l, 1000, 1001), [{ prise: 'b', de: 50, a: 51 }]);
  assert.deepEqual(remplacer(l, 200, 300, [{ prise: 'c', de: 0, a: 5 }]).map((m) => m.prise), ['a', 'c', 'a', 'b']);
  assert.equal(volume(l, 0, 500, 2)[0].gain, 2); assert.equal(fondu(l, 0, 500, 'entree')[0].entree, 500); assert.equal(l[0].gain, undefined);
  assert.equal(couper(fondu(l, 0, 500, 'entree'), 200)[1].entree, undefined);
});
test('assemblage : coupes sans clic, volume et silence respectés', () => {
  const p = new Map([['a', new Float32Array(FE).fill(0.5)]]), y = assembler([{ prise: 'a', de: 0, a: 4800 }, { silence: 100 }, { prise: 'a', de: 100, a: 4900, gain: 0.5 }], p);
  assert.equal(y.length, 9700); assert.equal(y[2000], 0.5); assert.equal(y[4850], 0); assert.equal(y[7000], 0.25);
  for (let i = 1; i < y.length; i++) assert.ok(Math.abs(y[i] - y[i - 1]) < 0.006);
});
test('silences : raccourcis, la parole reste', () => {
  const x = new Float32Array(10 * FE), v = sinus(300, 2, 0.3); for (let i = 0; i < x.length; i++) x[i] = 0.001 * Math.sin(i * 2.1); x.set(v, FE); x.set(v, 6 * FE);
  const z = silences(x); assert.equal(z.length, 3); let l = [{ prise: 'a', de: 0, a: x.length }]; for (const [a, b] of z) l = supprimer(l, a, b);
  assert.ok(Math.abs(duree(l) / FE - (4 + 0.12 + 0.35 + 0.25)) < 0.05, duree(l) / FE); assert.deepEqual(silences(new Float32Array(FE)), []); assert.deepEqual(silences(sinus(300, 3)), []);
});
test('courbes affichées : exactement ce qui est appliqué', () => {
  const r = reglagesValides({ ...NATUREL, grondement: true, graves: 6, mediums: -5, presence: 4, brillance: 3 });
  for (const f of [40, 100, 450, 1000, 3300, 10000]) {
    const x = sinus(f, 1, 0.1), y = x.slice(); for (const c of filtresEq(r)) passer(y, c);
    assert.ok(Math.abs(dB(rms(y, 24000), rms(x, 24000)) - filtresEq(r).reduce((s, c) => s + reponse(c, f), 0)) < 0.15, `${f} Hz`);
  }
  assert.equal(filtresEq(actifs({ ...r, grondement: false, eteint: ['eq'] })).length, 0);
  assert.ok(baisseComp(-10, reglageComp(1)) > 10 && baisseComp(-60, reglageComp(1)) === 0);
});
test('mesures : les aiguilles suivent les effets', () => {
  const m = {}; traiter(voix(), { ...NATUREL, compression: 80, souffles: 60 }, m);
  assert.ok(m.compression.some((v) => v > 3) && m.souffles.some((v) => v > 5) && m.deesseur.length === m.compression.length);
  const n = {}; traiter(voix(), { ...NATUREL, eteint: ['compression', 'souffles', 'deesseur'] }, n); assert.deepEqual(n, {});
});
test('pistes : poser et déplacer sans décaler la suite', () => {
  const a = { prise: 'a', de: 0, a: 100 }, b = { prise: 'b', de: 0, a: 50 };
  const l = poserSur([], 200, [a]); assert.deepEqual(l, [{ silence: 200 }, a]); assert.deepEqual(blocs(l), [[200, 300]]);
  const m = poserSur(l, 0, [b]); assert.deepEqual(m, [b, { silence: 150 }, a]);
  assert.deepEqual(deplacer(m, 200, 300, 60), [b, { silence: 10 }, a]); assert.deepEqual(deplacer(m, 0, 50, 400), [{ silence: 200 }, a, { silence: 100 }, b]);
  assert.deepEqual(poserSur(l, 250, [b]), [{ silence: 200 }, { ...a, a: 50 }, b]); assert.equal(duree(deplacer(m, 200, 300, -5)), 100);
  const p = avecPistes({ id: 'x', morceaux: [a], reglages: { cible: -14 }, style: 'Radio' }); assert.equal(p.cible, -14); assert.equal(p.pistes[0].morceaux[0], a);
  const q = replier({ ...p, morceaux: [b] }); assert.deepEqual(q.pistes[0].morceaux, [b]); assert.deepEqual(prisesUtiles({ pistes: [...p.pistes, { morceaux: [b] }] }), ['a', 'b']);
  assert.equal(avecPistes({ ...q, active: 'disparue' }).active, q.pistes[0].id);
});
test('limiteur final : plus fort, jamais au-dessus du plafond', () => {
  const v = () => { const x = voix(); return [x, x.slice()]; }, avant = v(), m = {}, apres = limiterSortie(v(), { gain: 12, plafond: -3 }, m);
  assert.ok(crete(apres[0]) <= 10 ** (-3 / 20) + 1e-4); assert.ok(niveau(apres) > niveau(avant) + 5); assert.ok(m.limiteur.some((x) => x > 1));
  const off = limiterSortie(v(), { actif: false, gain: 12, plafond: -12 }); assert.ok(Math.abs(niveau(off) - niveau(avant)) < 0.3);
});

test('stéréo : les côtés restent séparés, une prise mono reste au centre, les effets ne déplacent rien', () => {
  const g = voix(), d = g.map((v) => v * 0.5), l = [{ prise: 'a', de: 0, a: g.length }];
  assert.equal(assemblerCotes(l, new Map([['a', g]])).length, 1);
  const [x, y] = assemblerCotes(l, new Map([['a', g], ['a/d', d]])); assert.ok(Math.abs(crete(y) / crete(x) - 0.5) < 0.01);
  const [p, q] = traiter([x, y], NATUREL); let e = 0, f = 0; for (let i = 0; i < p.length; i++) { e += p[i] ** 2; f += q[i] ** 2; }
  assert.ok(Math.abs(10 * Math.log10(e / f) - 6.02) < 0.3, `${10 * Math.log10(e / f)}`); assert.ok(Math.abs(niveau([p, q]) + 16) < 0.6);
  // Le même son des deux côtés doit donner exactement le résultat mono.
  const m = traiter(voix(), { ...NATUREL, chaleur: 30, reverb: 20 }), s = traiter([voix(), voix()], { ...NATUREL, chaleur: 30, reverb: 20 }); let pire = 0; for (let i = 0; i < m[0].length; i++) pire = Math.max(pire, Math.abs(m[0][i] - s[0][i])); assert.ok(pire < 1e-3, `${pire}`);
});

test('préréglages : vingt par effet, tous différents, valides, sans saturer', () => {
  assert.equal(Object.keys(PREREGLAGES).length, 10);
  for (const [m, { cles, liste }] of Object.entries(PREREGLAGES)) {
    assert.equal(liste.length, 20, m); assert.equal(new Set(liste.map((l) => l[0])).size, 20, m);
    liste.forEach((l, k) => {
      assert.equal(l.length, cles.length + 1, l[0]); const v = valeurs(m, k); assert.equal(reconnaitre(m, v), k, `${m} ${l[0]}`);
      if (m === 'fond') return assert.ok(v.volume <= 100 && v.creux <= 100 && v.intro <= 15 && v.fin <= 15);
      const garde = m === 'limiteur' ? limiteurValide(v) : reglagesValides({ ...NATUREL, ...v }); for (const c of cles) assert.equal(garde[c], v[c], `${m} ${l[0]} ${c}`);
      if (m !== 'limiteur') { const [x] = traiter(voix(1), { ...NATUREL, ...v }); assert.ok(x.every(Number.isFinite) && crete(x) <= 10 ** (-1.5 / 20) + 1e-4 && crete(x) > 0.05, `${m} ${l[0]}`); }
    });
  }
});
