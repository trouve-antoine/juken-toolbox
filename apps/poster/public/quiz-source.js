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
    const characters = [...word];
    const sounds = reading.split(/\s*・\s*/);
    if (!/^\p{Script=Han}+$/u.test(word) || sounds.length !== characters.length) {
      throw new Error(`Line ${index + 1}: enter a kanji word followed by one reading per kanji, separated by ・.`);
    }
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

