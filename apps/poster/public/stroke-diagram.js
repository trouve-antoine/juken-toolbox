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
