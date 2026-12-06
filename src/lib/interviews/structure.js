// Structure partagée (serveur + navigateur) des campagnes d'interview écrites.
//
// campaign.questions = [
//   { section: 'Votre histoire', intro?: '...', kind?: 'questions' | 'documents',
//     questions: ['Question 1 ?', ...] }   // pour 'documents' : éléments demandés
// ]
// (ancien format accepté : tableau de chaînes = une seule section)
//
// Clés des réponses (answers / voice_urls / file_urls) :
//   '<n>'      question n (index global, compatible avec les anciennes réponses)
//   's<i>'     réponse libre pour toute la section i
//   'd<i>_<j>' élément j demandé dans la section documents i
//   'general'  message libre / documents en fin de formulaire

export function normalizeSections(raw) {
  const list = Array.isArray(raw) ? raw : [];
  if (list.length === 0) return [];
  if (typeof list[0] !== 'object' || list[0] === null) {
    return [{ section: 'Questions', intro: '', kind: 'questions', questions: list.filter((q) => typeof q === 'string') }];
  }
  return list.map((s) => ({
    section: String(s.section || '').trim(),
    intro: String(s.intro || '').trim(),
    kind: s.kind === 'documents' ? 'documents' : 'questions',
    questions: (Array.isArray(s.questions) ? s.questions : []).map((q) => String(q ?? '')),
  }));
}

// Associe à chaque question son index global (seules les sections 'questions' comptent,
// pour rester compatible avec les réponses enregistrées avant la v2).
export function indexSections(sections) {
  let n = 0;
  return sections.map((s, sIdx) => ({
    ...s,
    sIdx,
    items: s.questions.map((text, qIdx) => {
      if (s.kind === 'documents') return { text, qIdx, key: `d${sIdx}_${qIdx}` };
      const key = String(n++);
      return { text, qIdx, key, num: n };
    }),
  }));
}

export function cleanSections(sections) {
  return normalizeSections(sections)
    .map((s) => ({ ...s, questions: s.questions.map((q) => q.trim()).filter(Boolean) }))
    .filter((s) => s.section || s.questions.length);
}

export function countQuestions(raw) {
  return normalizeSections(raw).reduce((n, s) => n + (s.kind === 'documents' ? 0 : s.questions.length), 0);
}

export function asList(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

export const MAX_FILE_BYTES = 50 * 1024 * 1024;
