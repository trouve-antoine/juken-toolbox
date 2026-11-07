// With two fields, all text after the kanji is the sentence/heading.
// With three or more, the second field is ignored and the rest is the sentence.
export function parseCustomSheet(text) {
  return text.split(/\r?\n/).flatMap((line, index) => {
    const fields = line.trim().split(/\s+/u);
    if (!line.trim()) return [];
    const [character, ...rest] = fields;
    if (Array.from(character).length !== 1 || !/\p{Script=Han}/u.test(character) || !rest.length) {
      throw new Error(`Line ${index + 1}: enter one kanji followed by a sentence (and optionally a word).`);
    }
    if (rest.length > 1) rest.shift();
    return [{ character, sentence: rest.join(' ') }];
  });
}
