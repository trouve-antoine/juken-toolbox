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
    const [word, ...readingParts] = line.split(/\s+/);
    const characters = [...word];
    const sounds = readingParts.join(' ').split('・').map(sound => sound.trim());
    if (!/^\p{Script=Han}+$/u.test(word) || sounds.length !== characters.length || sounds.some(sound => !sound || /\s/.test(sound))) {
      throw new Error(`Line ${index + 1}: enter a kanji word followed by one reading per kanji, separated by ・.`);
    }
    cards.push({ title, section, word, characters, sounds });
  }
  if (!cards.length) throw new Error('Enter at least one kanji word and its readings.');
  return cards;
}

