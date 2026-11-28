import { readFile } from 'node:fs/promises';
import { parse } from 'yaml';

let strokeData, exampleData;
export function loadStrokeData() {
  strokeData ??= readFile(new URL('../../../datasets/japanese/stokes.yaml', import.meta.url), 'utf8')
    .then(parse).catch(error => { strokeData = undefined; throw error; });
  return strokeData;
}

export async function kanjiCard(entry) {
  exampleData ??= readFile(new URL('../../../datasets/japanese/card-examples.json', import.meta.url), 'utf8')
    .then(JSON.parse).catch(error => { exampleData = undefined; throw error; });
  const [strokes, examples] = await Promise.all([loadStrokeData(), exampleData]);
  return {
    ...entry,
    readings: entry.readings.map(reading => ({
      ...reading, examples: examples[entry.character]?.[reading.text] ?? [],
    })),
    strokes: { ...strokes.kanji[entry.character], viewbox: strokes.viewbox, source: strokes.source },
  };
}
