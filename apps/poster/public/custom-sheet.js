import { sheets } from './training.js';
import { trainingLayout } from './training-layout.js';
import { parseCustomSheet } from './custom-sheet-input.js';

const form = document.querySelector('#custom-controls');
const source = document.querySelector('#source');
const columns = document.querySelector('#columns');
const target = document.querySelector('#training-pages');
const status = document.querySelector('#training-status');
const print = document.querySelector('#print');
let revision = 0;
function resize() {
  const sheet = target.querySelector('.sheet');
  if (sheet) target.style.setProperty('--training-scale', Math.min(1, target.clientWidth / sheet.offsetWidth));
}
new ResizeObserver(resize).observe(target);
function invalidate() {
  revision++;
  print.disabled = true;
  target.replaceChildren();
  status.textContent = 'Generate sheets to preview your changes.';
}
source.addEventListener('input', invalidate);
columns.addEventListener('input', invalidate);
form.addEventListener('submit', async event => {
  event.preventDefault();
  const current = ++revision;
  print.disabled = true;
  target.replaceChildren();
  try {
    const entries = parseCustomSheet(source.value);
    if (!entries.length) throw new Error('Enter at least one kanji and sentence.');
    const layout = trainingLayout(new URLSearchParams({ n: columns.value }));
    status.textContent = 'Loading stroke models…';
    const result = await sheets(entries.map(entry => entry.character), layout, entries);
    await document.fonts.ready;
    if (current !== revision) return;
    target.replaceChildren(result);
    resize();
    const overflow = [...target.querySelectorAll('.practice-heading')].find(node => node.scrollHeight > node.clientHeight + 1);
    if (overflow) {
      target.replaceChildren();
      throw new Error('A heading is too long to fit. Shorten the sentence or reduce kanji per sheet.');
    }
    status.textContent = `${entries.length} kanji · ${target.children.length} A4 landscape sheets · print at 100% with browser headers and footers off`;
    print.disabled = false;
  } catch (error) {
    if (current === revision) status.textContent = error.message;
  }
});
print.addEventListener('click', () => window.print());
