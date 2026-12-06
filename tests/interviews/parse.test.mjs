import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseInterviewText, splitPastedQuestions } from '../../src/lib/interviews/parse.js';

test('texte PRIME : accueil, 5 sections de questions, 1 section documents, consignes', () => {
  const r = parseInterviewText(readFileSync(new URL('./prime.txt', import.meta.url), 'utf8'));
  assert.match(r.description, /^Bonjour à tous,\nPour avancer/);
  assert.deepEqual(r.sections.map((s) => s.section), [
    'Votre histoire personnelle', 'Votre histoire commune', 'La naissance de PRIME',
    'Votre parcours entrepreneurial', 'Votre identité et vos ambitions', 'Photos, vidéos et archives',
  ]);
  assert.deepEqual(r.sections.map((s) => s.questions.length), [4, 7, 7, 6, 5, 9]);
  assert.deepEqual(r.sections.map((s) => s.kind), ['questions', 'questions', 'questions', 'questions', 'questions', 'documents']);
  assert.equal(r.sections[0].questions[0], 'Quels sont vos noms, prénoms et âges respectifs ?');
  assert.equal(r.sections[5].intro, 'Dans la mesure du possible, nous aimerions également récupérer :');
  assert.equal(r.sections[5].questions[0], 'Des photos de votre enfance et de votre adolescence');
  assert.match(r.outro, /^Vous pouvez nous transmettre/);
  assert.match(r.outro, /Merci à vous pour votre contribution\.$/);
  assert.equal(r.questionCount, 29);
  assert.equal(r.itemCount, 9);
});

test('liste numérotée de questions sans section', () => {
  const r = parseInterviewText('1. Qui êtes-vous ?\n2) Que faites-vous\nà Saint-Laurent ?\n3. Vos projets ?');
  assert.equal(r.sections.length, 1);
  assert.deepEqual(r.sections[0].questions, ['Qui êtes-vous ?', 'Que faites-vous à Saint-Laurent ?', 'Vos projets ?']);
});

test('titres en majuscules, markdown et « Partie »', () => {
  const r = parseInterviewText('PARCOURS\n- Où avez-vous grandi ?\n## Projets\nQuel est le prochain ?\nPartie 3 : Message\n- Un mot pour la jeunesse ?');
  assert.deepEqual(r.sections.map((s) => s.section), ['Parcours', 'Projets', 'Message']);
  assert.deepEqual(r.sections.map((s) => s.questions.length), [1, 1, 1]);
});

test('collage de plusieurs questions dans un champ', () => {
  assert.deepEqual(splitPastedQuestions('Qui ?\nQuoi ?'), ['Qui ?', 'Quoi ?']);
  assert.equal(splitPastedQuestions('Une seule question ?'), null);
});
