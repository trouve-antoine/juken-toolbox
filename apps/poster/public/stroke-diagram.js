export function strokeDiagram(strokes, character) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', strokes.viewbox.join(' '));
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${character} stroke order`);
  const paths = strokes.paths.map(d => {
    const path = document.createElementNS(ns, 'path');
    for (const [key, value] of Object.entries({ d, fill: 'none', stroke: '#284f40', 'stroke-width': '3', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) path.setAttribute(key, value);
    svg.append(path);
    return path;
  });
  const labels = strokes.labels.map(([x, y], index) => {
    const text = document.createElementNS(ns, 'text');
    text.setAttribute('x', x); text.setAttribute('y', y);
    text.setAttribute('font-size', '7'); text.setAttribute('fill', '#b05436');
    text.textContent = index + 1;
    svg.append(text);
    return text;
  });
  return { svg, paths, labels };
}
export async function loadPosterStrokes(characters) {
  const unique = [...new Set(characters)];
  const batches = [];
  for (let start = 0; start < unique.length; start += 250) {
    batches.push(unique.slice(start, start + 250).join(''));
  }
  const results = await Promise.all(batches.map(async batch => {
    const response = await fetch(`/api/v1/strokes?${new URLSearchParams({ characters: batch })}`);
    if (!response.ok) throw new Error('Could not load poster stroke diagrams. Please try again.');
    const { data, viewbox } = await response.json();
    return Object.entries(data).map(([character, strokes]) => [character, { ...strokes, viewbox }]);
  }));
  return new Map(results.flat());
}

export function posterStrokeModel(models, character) {
  const strokes = models.get(character);
  if (strokes?.paths?.length) return strokeDiagram(strokes, character).svg;
  const glyph = document.createElement('span');
  glyph.textContent = character;
  return glyph;
}

export function posterStrokeCredit() {
  const credit = document.createElement('span');
  const source = document.createElement('a');
  source.href = 'https://kanjivg.tagaini.net/';
  source.textContent = 'KanjiVG';
  const license = document.createElement('a');
  license.href = 'https://creativecommons.org/licenses/by-sa/3.0/';
  license.textContent = 'CC BY-SA 3.0';
  credit.append(source, ' © Ulrich Apel · ', license);
  return credit;
}
