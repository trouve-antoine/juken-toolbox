import { addPosterOrnaments, applyTheme, selectedTheme, themes } from './themes.js';
import { posterReadings } from './readings.js';
import { initTraining, renderTrainingPrint } from './training.js';
import { openCard, setCardSequence } from './card.js';

import { initReadingQuiz } from './reading-quiz.js';
import { initWordPoster } from './word-poster.js';
import { loadPosterStrokes, posterStrokeCredit, posterStrokeModel } from './stroke-diagram.js';

const params = new URLSearchParams(location.search);
const words = params.get('study') === 'words';
const quiz = params.get('quiz') === '1' || params.get('mode') === 'quiz';
const view = quiz ? 'quiz' : params.get('mode') === 'training' ? 'training' : 'poster';
const training = view === 'training';
const controls = document.querySelector('#poster-controls');
const viewSelect = document.querySelector('#mode');
document.documentElement.classList.toggle('word-mode', words);
document.documentElement.classList.toggle('quiz-mode', quiz);
setupStudyLinks();

function setupStudyLinks() {
  const currentId = words ? 'word-mode' : 'character-mode';
  const otherId = words ? 'character-mode' : 'word-mode';
  const current = document.getElementById(currentId);
  const other = document.getElementById(otherId);
  const storageKey = 'juken-study-state:';
  const destination = new URL('/', location.href);

  current.setAttribute('aria-current', 'page');
  current.href = location.href;
  current.addEventListener('click', event => {
    if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) event.preventDefault();
  });

  try {
    destination.search = sessionStorage.getItem(storageKey + otherId) ?? '';
  } catch {
    // Navigation still works if the browser disables session storage.
  }
  destination.searchParams.set('mode', view);
  if (!words) destination.searchParams.set('study', 'words');
  const currentTheme = params.get('theme');
  if (currentTheme) destination.searchParams.set('theme', currentTheme);
  other.href = destination;

  other.addEventListener('click', () => {
    // The picker updates the URL as its selection changes, without a page load.
    const live = new URLSearchParams(location.search);
    const saved = new URLSearchParams();
    for (const name of words ? ['file', 'words'] : ['level', 'n', 'selected', 'showAll']) {
      if (live.has(name)) saved.set(name, live.get(name));
    }
    try {
      sessionStorage.setItem(storageKey + currentId, saved.toString());
    } catch {
      // Keep the link usable without storage.
    }
  });
}
if (words) {
  for (const id of ['study-mode', 'word-file', 'selected-words']) document.getElementById(id).disabled = false;
  document.querySelector('#study-mode').value = 'words';
  document.querySelector('#word-file-control').hidden = false;
  for (const id of ['level', 'columns', 'show-all', 'selected-kanji']) document.getElementById(id).disabled = true;
}
if (quiz) {
  document.querySelector('#print').hidden = true;
  document.querySelector('#columns').type = 'hidden';
}
if (training) {
  const pageStyle = document.createElement('style');
  pageStyle.textContent = '@page { size: 297mm 210mm; margin: 10mm; }';
  document.head.append(pageStyle);
}
viewSelect.value = view;
controls.addEventListener('change', event => {
  if (event.target.id !== 'word-file' && event.target.matches('select, input[type=number]') && event.currentTarget.reportValidity()) {
    event.currentTarget.requestSubmit();
  }
});
const selectedKanji = document.querySelector('#selected-kanji');
selectedKanji.value = params.get('selected') ?? '';
document.querySelector('#columns-label').textContent = training ? 'Kanji per sheet' : 'Columns';
document.querySelector('#columns').min = training ? '5' : '2';
document.querySelector('#selection-settings').hidden = !training || words;
if (training && !words) document.querySelector('#selection-settings').append(document.querySelector('#columns').closest('label'));
const theme = selectedTheme(params);
const showAll = params.get('showAll') === '1';
const printDocument = params.get('print') === '1';
document.documentElement.classList.toggle('print-document', printDocument);
const level = params.get('level') ?? 'e1';
const rawColumns = params.get('n') ?? '6';
const columns = Number(rawColumns);
const pages = document.querySelector('#pages');
const status = document.querySelector('#status');
const printButton = document.querySelector('#print');
document.querySelector('#columns').value = rawColumns;
const themeSelect = document.querySelector('#theme');
themeSelect.replaceChildren(...themes.map(({ id, label }) => {
  const option = element('option', '', label);
  option.value = id;
  return option;
}));
themeSelect.value = theme;
const allReadingsCheckbox = document.querySelector('#show-all');
allReadingsCheckbox.checked = showAll;
allReadingsCheckbox.addEventListener('change', () => controls.requestSubmit());

const themeReady = applyTheme(theme);
printButton.addEventListener('click', () => {
  const url = new URL(location.href);
  url.search = new URLSearchParams(new FormData(controls)).toString();
  url.hash = '';
  url.searchParams.set('print', '1');
  url.searchParams.set('theme', theme);
  // A separate document keeps app controls out of embedded-browser printing too.
  window.open(url, '_blank', 'noopener');
});

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function tile(entry, models) {
  const node = element('article', 'tile');
  node.lang = 'ja';
  if (!printDocument && !training) {
    node.tabIndex = 0;
    node.setAttribute('role', 'button');
    node.setAttribute('aria-label', `${entry.character} — open study card`);
    node.setAttribute('aria-haspopup', 'dialog');
    node.addEventListener('click', () => openCard(entry.character));
    node.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openCard(entry.character);
      }
    });
  }
  const character = element('div', 'character');
  character.append(models ? posterStrokeModel(models, entry.character) : entry.character);
  node.append(character);
  const readings = element('div', 'readings');
  // Year assignments describe characters, not reading mastery within that year.
  const selected = posterReadings(entry.readings, level, showAll);
  selected.forEach((reading, index) => {
    if (index) readings.append(document.createTextNode('・'));
    const label = element('span', `reading${reading.specialOrNarrowUse ? ' special-reading' : ''}`, reading.displayText);
    if (reading.specialOrNarrowUse) label.title = 'MEXT: special or narrowly used reading';
    readings.append(label);
  });
  node.append(readings);
  return node;
}

function posterTitle(level) {
  if (level === 'all') return '漢字：すべて';
  const school = { e: '小学校', j: '中学校', h: '高等学校' }[level[0]];
  const year = level[1] ? `${'０１２３４５６'[Number(level[1])]}年生` : '';
  return `漢字：${school}${year}`;
}

function render(entries, rows, models) {
  pages.replaceChildren();
  const capacity = columns * rows;
  const count = Math.ceil(entries.length / capacity);
  for (let page = 0; page < count; page++) {
    const sheet = element('section', 'sheet');
    sheet.style.setProperty('--columns', columns);
    sheet.style.setProperty('--rows', rows);
    sheet.style.setProperty('--kanji-size', `${Math.min(23, 95 / columns)}mm`);
    sheet.style.setProperty('--reading-size', `${Math.max(7, Math.min(10, 48 / columns))}pt`);
    const header = element('header', 'sheet-header');
    const title = element('h2', '', posterTitle(level));
    title.lang = 'ja';
    header.append(title, element('span', '', `${page + 1} / ${count}`));
    const grid = element('div', 'grid');
    entries.slice(page * capacity, (page + 1) * capacity).forEach(entry => grid.append(tile(entry, models)));
    const footer = element('footer', 'sheet-footer');
    footer.append(posterStrokeCredit(), element('span', '', `${columns} × ${rows}  ·  ${showAll ? '全音訓' : '音訓３つまで'}  ·  小さい字：特別・用法の狭い音訓`));
    sheet.append(header, grid, footer);
    const preview = element('div', 'sheet-preview');
    preview.append(sheet);
    pages.append(preview);
  }
}

async function start() {
  try {
    await themeReady;
    if (words) {
      await initWordPoster({ params, theme, quiz, training, printDocument, pages, status, printButton });
      return;
    }
    const levelsResponse = await fetch('/api/v1/levels');
    if (!levelsResponse.ok) throw new Error('Could not load levels. Please reload.');
    const { data: levels } = await levelsResponse.json();
    const select = document.querySelector('#level');
    select.replaceChildren(...levels.map(item => {
      const option = element('option', '', `${item.label} (${item.count})`);
      option.value = item.id;
      return option;
    }));
    select.value = level;
    const selected = levels.find(item => item.id === level);
    if (!selected) throw new Error('Unknown level. Choose a level above.');
    if (!quiz && (!/^\d+$/.test(rawColumns) || !Number.isInteger(columns) || columns < 2 || columns > 10)) {
      throw new Error('Columns (n) must be a whole number from 2 to 10.');
    }
    const response = await fetch(`/api/v1/kanji?level=${encodeURIComponent(level)}`);
    if (!response.ok) throw new Error('Could not load kanji. Please reload.');
    const { data: entries } = await response.json();
    if (training && printDocument) {
      await renderTrainingPrint(params, pages, entries);
      await document.fonts.ready;
      requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
      return;
    }
    if (!training) setCardSequence(entries.map(entry => entry.character));
    if (!entries.length) {
      status.textContent = 'No kanji assigned to this exact year. Try a school stage or an elementary year.';
      return;
    }
    if (quiz) {
      const cards = entries.flatMap(entry => {
        const sounds = posterReadings(entry.readings, level, showAll).map(reading => reading.displayText);
        return sounds.length ? [{
          word: entry.character,
          characters: [entry.character],
          sounds: [sounds.join('・')],
          title: posterTitle(level),
        }] : [];
      });
      status.textContent = cards.length ? '' : 'No readings available for this level.';
      initReadingQuiz(document.querySelector('#quiz'))(cards, { focus: false });
      return;
    }
    if (training) {
      const grid = element('div', 'kanji-picker');
      grid.append(...entries.map(entry => tile(entry)));
      pages.replaceChildren(grid);
      document.querySelector('.description').hidden = true;
      initTraining(params, entries, pages, printButton);
      return;
    }
    status.textContent = 'Loading stroke diagrams…';
    const models = await loadPosterStrokes(entries.map(entry => entry.character));
    let rows = Math.floor(255 / (190 / columns));
    render(entries, rows, models);
    await document.fonts.ready;
    // Measure actual Japanese glyphs and wrapped readings. Reduce row count until
    // every tile fits, keeping the selected readings and every character.
    while (rows > 1 && [...pages.querySelectorAll('.tile')].some(node => {
      const content = [...node.children].reduce((sum, child) => sum + child.getBoundingClientRect().height, 0);
      const style = getComputedStyle(node);
      return content + parseFloat(style.rowGap) + parseFloat(style.paddingTop) + parseFloat(style.paddingBottom)
        + parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth) + 1 > node.getBoundingClientRect().height;
    })) {
      render(entries, --rows, models);
    }
    await addPosterOrnaments(pages, theme);
    status.textContent = `${entries.length} kanji · ${columns} columns × ${rows} rows · ${pages.children.length} A4 pages. ${showAll ? 'All readings' : 'Up to 3 readings per kanji'} for the selected stage, in MEXT order with special/narrow-use readings last.`;
    printButton.disabled = false;

    if (!printDocument) {
      // Scale only after measuring the full-size A4 layout. The wrapper reserves
      // the scaled height, so pages stay together when the phone rotates.
      const resizePreview = () => {
        const style = getComputedStyle(pages);
        const available = pages.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        const sheetWidth = pages.querySelector('.sheet').offsetWidth;
        pages.style.setProperty('--preview-scale', Math.min(1, available / sheetWidth));
      };
      new ResizeObserver(resizePreview).observe(pages);
      resizePreview();
    }
    if (printDocument) {
      // Let layout and painting settle before opening the native print dialog.
      requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
    }
  } catch (error) {
    document.querySelector('.description').hidden = false;
    pages.replaceChildren();
    status.textContent = error.message;
  }
}
start();
