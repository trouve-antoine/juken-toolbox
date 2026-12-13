const kanji = /^\p{Script=Han}$/u;

export function parseCards(text) {
  let title = '';
  let section = '';
  const cards = [];
  for (const [index, raw] of text.split(/\r\n?|\n/).entries()) {
    const line = raw.trim();
    if (!line) continue;
    const heading = /^(#{1,2})\s+(.+)$/.exec(line);
    if (heading) {
      if (heading[1] === '#') {
        title = heading[2];
        section = '';
      } else {
        section = heading[2];
      }
      continue;
    }
    const [, word = '', reading = '', sentence] = /^(\S+)\s+([^\s・]+(?:\s*・\s*[^\s・]+)*)(?:\s+([^・\s].*))?$/.exec(line) ?? [];
    const parts = word.match(/\p{Script=Han}|[\p{Script=Hiragana}\p{Script=Katakana}ー]+/gu) ?? [];
    const readings = reading.split(/\s*・\s*/);
    const characters = parts.filter(part => kanji.test(part));
    if (!characters.length || parts.join('') !== word || readings.length !== parts.length ||
        parts.some((part, i) => !kanji.test(part) && part !== readings[i])) {
      throw new Error(`Line ${index + 1}: separate the readings for each kanji and kana group with ・ (e.g. 食べる　た・べる).`);
    }
    // Keep one reveal per kanji while retaining the full spoken word.
    const sounds = [];
    let leadingKana = '';
    parts.forEach((part, i) => {
      if (kanji.test(part)) {
        sounds.push(leadingKana + readings[i]);
        leadingKana = '';
      } else if (sounds.length) {
        sounds[sounds.length - 1] += part;
      } else {
        leadingKana += part;
      }
    });
    if (sentence && sentence.split('【　】').length !== 2) {
      throw new Error(`Line ${index + 1}: use exactly one 【　】 in place of the word.`);
    }
    if (sentence && characters.some(character => sentence.includes(character))) {
      throw new Error(`Line ${index + 1}: replace any kanji from the answer word in the sentence with kana.`);
    }
    cards.push({ title, section, word, characters, sounds, ...(sentence ? { sentence } : {}) });
  }
  if (!cards.length) throw new Error('Enter at least one kanji word and its readings.');
  return cards;
}

