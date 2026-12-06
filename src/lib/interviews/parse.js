// Transforme un texte collé (mail, document Word, message WhatsApp…) en campagne
// d'interview : message d'accueil, sections, questions, éléments demandés et consignes.
//
// Reconnaît :
//  - titres de section : « 1. Votre histoire », « II - Parcours », « # Titre »,
//    « Partie 2 : … », lignes en MAJUSCULES, ligne courte terminée par « : » ;
//  - questions : puces (* • - – ▪ ◦ ·), « Q3. », numéros, ou toute ligne finissant par « ? » ;
//  - éléments demandés (puces sans « ? ») → section « documents » ;
//  - texte avant la 1re section → message d'accueil, texte après la dernière → consignes.

const BULLET = /^(?:[*•\-–—▪◦●·►➢✓✔→]+|\(?[a-z]\))\s+/i;
const NUMBERED = /^(?:(?:\d{1,2}|[IVXLC]{1,6}|[A-H])\s*[.)°\-–:](?!\d)|[Qq]\s*\d{1,2}\s*[.):\-–]?)\s*/;
const MD_HEADING = /^#{1,6}\s+/;
const PART_WORD = /^(?:partie|section|th[eè]me|chapitre|bloc|volet)\s+\S+\s*[:.\-–]?\s*/i;

const isQuestionText = (s) => /\?\s*[»"”)]*\s*$/.test(s) || /\?\s+\S/.test(s) && s.length < 400;
const stripEnd = (s) => s.replace(/\s*[;,]\s*$/, '').replace(/\s+/g, ' ').trim();
const hasLetters = (s) => /\p{L}/u.test(s);

function isUpperHeading(s) {
  const letters = s.replace(/[^\p{L}]/gu, '');
  return letters.length >= 4 && s.length <= 70 && letters === letters.toLocaleUpperCase('fr') && !s.includes('?');
}

function classify(raw) {
  const line = raw.replace(/ /g, ' ').trim();
  if (!line) return { type: 'blank' };

  if (MD_HEADING.test(line)) return { type: 'heading', text: line.replace(MD_HEADING, '').replace(/[*_]/g, '').trim() };

  const bullet = line.match(BULLET);
  if (bullet) {
    const text = line.slice(bullet[0].length).trim();
    if (!text) return { type: 'blank' };
    return isQuestionText(text) ? { type: 'question', text } : { type: 'item', text: stripEnd(text) };
  }

  const num = line.match(NUMBERED);
  if (num && hasLetters(line.slice(num[0].length))) {
    const text = line.slice(num[0].length).replace(/^[*_]+|[*_]+$/g, '').trim();
    if (isQuestionText(text)) return { type: 'question', text };
    if (text.length <= 90 && !/[.;]$/.test(text)) return { type: 'heading', text: text.replace(/\s*:$/, ''), numbered: true };
    return { type: 'item', text: stripEnd(text) };
  }

  if (PART_WORD.test(line) && line.length <= 90 && !line.includes('?')) {
    const rest = line.replace(PART_WORD, '').trim();
    return { type: 'heading', text: rest || line };
  }

  if (isQuestionText(line)) return { type: 'question', text: line, plain: true };
  if (isUpperHeading(line)) return { type: 'heading', text: line.charAt(0) + line.slice(1).toLocaleLowerCase('fr') };
  if (/:\s*$/.test(line)) return { type: 'colon', text: line };
  return { type: 'text', text: line };
}

export function parseInterviewText(input) {
  const lines = String(input || '').replace(/\r\n?/g, '\n').split('\n').map(classify);

  const intro = [];
  const sections = [];
  let pending = [];          // paragraphes pas encore rattachés
  let current = null;
  let lastQuestion = null;   // pour recoller une question coupée sur 2 lignes
  let prevType = 'blank';

  const newSection = (title) => {
    // Paragraphes entre deux sections : notes de fin de la section précédente → intro de la suivante
    current = { section: title, intro: '', kind: 'questions', questions: [], _items: 0, _q: 0 };
    if (pending.length) {
      if (sections.length === 0) intro.push(...pending);
      else current.intro = pending.join('\n');
      pending = [];
    }
    sections.push(current);
    lastQuestion = null;
  };

  const ensureSection = () => { if (!current) newSection(''); };

  for (const l of lines) {
    // « 2) Que faites-vous » + « à Saint-Laurent ? » : c'était une question numérotée, pas un titre
    if ((l.type === 'text' || l.plain) && prevType === 'heading' && current?._numbered && current.questions.length === 0 && /\?\s*$/.test(l.text)) {
      const text = `${current.section} ${l.text}`;
      sections.pop();
      current = sections[sections.length - 1] || null;
      ensureSection();
      current.questions.push(text);
      current._q++;
      prevType = 'question';
      continue;
    }
    switch (l.type) {
      case 'blank':
        lastQuestion = null;
        break;
      case 'heading':
        newSection(l.text);
        current._numbered = !!l.numbered;
        break;
      case 'colon': {
        // « Dans la mesure du possible, nous aimerions récupérer : » juste après un titre → intro
        if (current && current.questions.length === 0 && pending.length === 0) {
          current.intro = current.intro ? `${current.intro}\n${l.text}` : l.text;
        } else if (l.text.length <= 70) {
          newSection(l.text.replace(/\s*:\s*$/, ''));
        } else {
          pending.push(l.text);
        }
        lastQuestion = null;
        break;
      }
      case 'question':
      case 'item': {
        ensureSection();
        if (pending.length) {
          current.intro = [current.intro, ...pending].filter(Boolean).join('\n');
          pending = [];
        }
        current.questions.push(l.text);
        if (l.type === 'item') current._items++; else current._q++;
        lastQuestion = l.type === 'question' && !/\?\s*$/.test(l.text) ? current.questions.length - 1 : null;
        break;
      }
      case 'text': {
        // Suite d'une question coupée en deux lignes
        if (lastQuestion !== null && prevType !== 'blank' && current) {
          current.questions[lastQuestion] += ` ${l.text}`;
          if (/\?\s*$/.test(l.text)) lastQuestion = null;
        } else if (current && current.questions.length === 0 && pending.length === 0 && prevType !== 'blank' && !current.intro) {
          current.intro = l.text;
        } else {
          pending.push(l.text);
        }
        break;
      }
    }
    prevType = l.type;
  }

  for (const s of sections) {
    if (s._items > 0 && s._items >= s._q) s.kind = 'documents';
    if (!s.section) s.section = s.kind === 'documents' ? 'Documents à transmettre' : (sections.length === 1 ? 'Questions' : `Partie ${sections.indexOf(s) + 1}`);
    delete s._items; delete s._q; delete s._numbered;
  }

  const result = sections.filter((s) => s.questions.length || s.intro);
  return {
    description: intro.join('\n'),
    sections: result,
    outro: pending.join('\n'),
    questionCount: result.reduce((n, s) => n + (s.kind === 'questions' ? s.questions.length : 0), 0),
    itemCount: result.reduce((n, s) => n + (s.kind === 'documents' ? s.questions.length : 0), 0),
  };
}

// Pour un collage dans un champ « question » : découpe en plusieurs questions si besoin.
export function splitPastedQuestions(text) {
  const parsed = parseInterviewText(text);
  const all = parsed.sections.flatMap((s) => s.questions);
  return all.length > 1 ? all : null;
}
