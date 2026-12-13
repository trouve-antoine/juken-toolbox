import { parseCards } from './quiz-source.js';
import { initReadingQuiz } from './reading-quiz.js';
import { tracingModel } from './training.js';
import { addPosterOrnaments } from './themes.js';
import { loadPosterStrokes, posterStrokeCredit, posterStrokeModel } from './stroke-diagram.js';

const endpoint = '/api/v1/kanji-word-quizzes';
const customTextKey = 'juken-custom-word-markdown';
const posterColumns = 4;

function node(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function renderWordTile(card, models) {
  const tile = node('article', 'tile');
  const diagrams = node('div', 'poster-word-models');
  const glyphs = [...card.word];
  const columns = Math.min(glyphs.length, Math.max(4, Math.ceil(Math.sqrt(glyphs.length * 2))));
  diagrams.style.setProperty('--word-model-columns', columns);
  diagrams.append(...glyphs.map(character => posterStrokeModel(models, character)));
  const reading = node('span', 'word-poster-reading', `【${card.sounds.join('')}】`);
  const caption = node('div', 'readings word-poster-caption');
  const [before, after] = card.sentence?.split('【　】') ?? ['', ''];
  caption.append(before, reading, after);
  tile.append(diagrams, caption);
  return tile;
}

function paginateWordTiles(pages, tiles, rows) {
  const wordsPerPage = posterColumns * rows;
  const count = Math.ceil(tiles.length / wordsPerPage);
  pages.replaceChildren();
  for (let page = 0; page < count; page++) {
    const preview = node('div', 'sheet-preview');
    const sheet = node('section', 'sheet word-sheet');
    sheet.lang = 'ja';
    sheet.style.setProperty('--columns', posterColumns);
    sheet.style.setProperty('--rows', rows);
    const header = node('header', 'sheet-header');
    header.append(node('h2', '', '単語'), node('span', '', `${page + 1} / ${count}`));
    const grid = node('div', 'grid');
    grid.append(...tiles.slice(page * wordsPerPage, (page + 1) * wordsPerPage));
    const footer = node('footer', 'sheet-footer');
    footer.append(posterStrokeCredit());
    sheet.append(header, grid, footer);
    preview.append(sheet);
    pages.append(preview);
  }
}

function renderSheets(pages, cards, theme, models) {
  const tiles = cards.map(card => renderWordTile(card, models));
  let rows = 9;
  paginateWordTiles(pages, tiles, rows);
  // Measure wrapped captions at sheet size so longer sentences get taller tiles.
  while (rows > 1 && tiles.some(tile => {
    const style = getComputedStyle(tile);
    const contentHeight = [...tile.children].reduce((sum, child) => sum + child.offsetHeight, 0);
    return contentHeight + parseFloat(style.rowGap) + parseFloat(style.paddingTop)
      + parseFloat(style.paddingBottom) > tile.clientHeight;
  })) {
    paginateWordTiles(pages, tiles, --rows);
  }
  return addPosterOrnaments(pages, theme);
}

async function writingSheets(cards) {
  const wordsPerSheet = 5;
  const boxesPerWord = 8;
  const blocks = await Promise.all(cards.map(async card => {
    const block = node('section', 'word-practice-block');
    const heading = node('div', 'word-practice-heading');
    const reading = card.sounds.join('');
    const prompt = card.sentence?.replace('【　】', () => `【${reading}】`) ?? reading;
    heading.append(node('strong', '', card.word), node('span', '', prompt));
    const boxes = node('div', 'word-practice-boxes');
    boxes.style.setProperty('--word-length', card.characters.length);
    const models = await Promise.all([true, false].map(numbered =>
      Promise.all(card.characters.map(character => tracingModel(character, numbered))),
    ));
    for (let box = 0; box < boxesPerWord; box++) {
      const mode = box === 0 ? ' tracing numbered-model' : box === 1 ? ' tracing' : '';
      const cell = node('div', `word-practice-box${mode}`);
      card.characters.forEach((_, index) => {
        const slot = node('div', 'word-practice-slot');
        if (box < models.length) slot.append(models[box][index]);
        cell.append(slot);
      });
      boxes.append(cell);
    }
    block.append(heading, boxes);
    return block;
  }));
  const result = document.createDocumentFragment();
  for (let first = 0; first < blocks.length; first += wordsPerSheet) {
    const preview = node('div', 'training-sheet-preview');
    const sheet = node('section', 'sheet training-sheet word-training-sheet');
    sheet.lang = 'ja';
    sheet.append(...blocks.slice(first, first + wordsPerSheet));
    preview.append(sheet);
    result.append(preview);
  }
  return result;
}

export async function initWordPoster({ params, theme, quiz, training, printDocument, pages, status, printButton }) {
  const file = document.querySelector('#word-file');
  const selection = document.querySelector('#selected-words');
  const list = document.querySelector('#word-cards');
  const tools = document.querySelector('#selection-tools');
  tools.setAttribute('aria-label', 'Word selection');
  pages.setAttribute('aria-label', 'Printable word posters');
  const selectAll = document.querySelector('#select-all');
  const clear = document.querySelector('#clear-selection');
  const editor = document.querySelector('#word-editor');
  const text = document.querySelector('#word-text');
  const error = document.querySelector('#word-error');
  const startQuiz = initReadingQuiz(document.querySelector('#quiz'), { showTitle: false });
  const storage = localStorage;
  let source = '';
  let cards = [];
  let inputs = [];
  let request;
  let revision = 0;
  const target = training && !printDocument ? document.querySelector('#training-pages') : pages;
  let fileChanged = false;

  async function updateSelection() {
    const current = ++revision;
    const chosen = cards.filter((_, index) => inputs[index].checked);
    selection.value = chosen.length === cards.length
      ? 'all'
      : inputs.flatMap((input, index) => input.checked ? [index] : []).join(',');
    const url = new URL(location.href);
    url.searchParams.set('words', selection.value);
    history.replaceState(null, '', url);
    const summary = `${chosen.length} of ${cards.length} words selected`;
    selectAll.disabled = chosen.length === cards.length;
    clear.disabled = !chosen.length;
    printButton.disabled = true;
    target.replaceChildren();
    status.textContent = chosen.length ? `${summary} · Loading stroke models…` : summary;
    try {
      const result = await writingSheets(chosen);
      if (current !== revision) return;
      target.replaceChildren(result);
      status.textContent = `${summary} · ${target.children.length} A4 pages`;
    } catch (problem) {
      if (current === revision) status.textContent = problem.message;
      return;
    }
    resize();
    printButton.disabled = !target.children.length;
  }

  async function display(entries, name, savedSelection) {
    source = name;
    file.value = name;
    cards = entries;
    list.replaceChildren();
    const current = ++revision;
    target.replaceChildren();
    const url = new URL(location.href);
    if (source) url.searchParams.set('file', source);
    else url.searchParams.delete('file');
    if (savedSelection == null) url.searchParams.delete('words');
    else url.searchParams.set('words', savedSelection);
    history.replaceState(null, '', url);
    const showingCards = training && cards.length > 0;
    list.hidden = tools.hidden = !showingCards;
    if (training) document.querySelector('#training-preview').hidden = !showingCards;
    printButton.disabled = true;
    selection.value = savedSelection ?? 'all';
    status.textContent = cards.length ? '' : 'Choose a Markdown file or enter a custom word list.';
    if (quiz) {
      startQuiz(cards, { focus: false });
      return;
    }
    if (!training) {
      if (!entries.length) return;
      status.textContent = 'Loading stroke diagrams…';
      try {
        const models = await loadPosterStrokes(entries.flatMap(card => card.characters));
        if (current !== revision) return;
        await renderSheets(pages, entries, theme, models);
        if (current !== revision) return;
        resize();
        status.textContent = `${entries.length} words · ${pages.children.length} A4 pages`;
        printButton.disabled = false;
      } catch (problem) {
        if (current === revision) status.textContent = problem.message;
      }
      return;
    }
    if (!showingCards) return;
    const selected = new Set(savedSelection?.split(','));
    inputs = cards.map((card, index) => {
      const label = node('label', 'word-card');
      const input = node('input', '');
      input.type = 'checkbox';
      input.checked = savedSelection == null || savedSelection === 'all' || selected.has(String(index));
      input.addEventListener('change', updateSelection);
      const word = node('span', 'word-glyph', card.word);
      word.lang = 'ja';
      const reading = node('span', 'word-reading', card.sounds.join(''));
      reading.lang = 'ja';
      label.append(input, word, reading);
      list.append(label);
      return input;
    });
    updateSelection();
  }

  async function read(name, signal) {
    if (name === 'custom') return parseCards(storage.getItem(customTextKey) ?? '');
    const response = await fetch(`${endpoint}?${new URLSearchParams({ name })}`, { signal });
    if (!response.ok) throw new Error('Could not load the selected file.');
    return parseCards(await response.text());
  }

  if (printDocument) {
    const entries = await read(params.get('file'));
    const savedSelection = params.get('words');
    const selected = new Set(savedSelection?.split(','));
    const chosen = savedSelection === 'all' ? entries : entries.filter((_, index) => selected.has(String(index)));
    if (training) {
      document.documentElement.classList.add('training-print');
      pages.replaceChildren(await writingSheets(chosen));
    } else {
      const models = await loadPosterStrokes(entries.flatMap(card => card.characters));
      await renderSheets(pages, entries, theme, models);
    }
    await document.fonts.ready;
    if (pages.children.length) requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
    return;
  }

  if (training) document.querySelector('#print-hint').textContent = 'A4 landscape · print at 100% · turn off browser headers and footers';
  const resize = () => {
    const available = Math.max(0, target.clientWidth - (training ? 0 : 32));
    const width = target.querySelector('.sheet')?.offsetWidth || available;
    target.style.setProperty(training ? '--training-scale' : '--preview-scale', Math.min(1, available / (width || 1)));
  };
  new ResizeObserver(resize).observe(target);
  if (training) {
    selectAll.textContent = 'Select all words';
    function setAll(checked) {
      inputs.forEach(input => { input.checked = checked; });
      updateSelection();
    }
    selectAll.addEventListener('click', () => setAll(true));
    clear.addEventListener('click', () => setAll(false));
  }

  function openEditor() {
    text.value = storage.getItem(customTextKey) ?? '';
    error.textContent = '';
    editor.showModal();
  }
  document.querySelector('#cancel-word-edit').addEventListener('click', () => editor.close());
  editor.addEventListener('close', () => { file.value = source; });
  document.querySelector('#word-editor-form').addEventListener('submit', async event => {
    event.preventDefault();
    try {
      const entries = parseCards(text.value);
      storage.setItem(customTextKey, text.value);
      editor.close();
      await display(entries, 'custom');
    } catch (problem) {
      error.textContent = problem.message;
      text.focus();
    }
  });

  // The empty option stays available so a file can be cleared explicitly.
  const editOption = node('option', '', 'Edit custom text…');
  editOption.value = 'edit-custom';
  file.append(editOption);
  async function choose(name, savedSelection) {
    request?.abort();
    if (!name) {
      await display([], '');
      return;
    }
    const controller = new AbortController();
    request = controller;
    status.textContent = 'Loading words…';
    try {
      const entries = await read(name, controller.signal);
      if (!controller.signal.aborted) await display(entries, name, savedSelection);
    } catch (problem) {
      if (controller.signal.aborted) return;
      file.value = source;
      status.textContent = problem.message;
    }
  }

  file.addEventListener('change', () => {
    fileChanged = true;
    request?.abort();
    if (file.value === 'custom' || file.value === 'edit-custom') {
      file.value = source;
      openEditor();
    } else {
      choose(file.value);
    }
  });

  try {
    const response = await fetch(endpoint);
    if (!response.ok) throw new Error();
    const { data: names } = await response.json();
    names.forEach(name => {
      const option = node('option', '', name);
      option.value = name;
      file.insertBefore(option, file.querySelector('[value=custom]'));
    });
    if (!fileChanged) {
      await choose(params.get('file') ?? names[0], params.get('words'));
    }
  } catch {
    status.textContent = 'Could not load the Markdown files. Custom text is still available.';
    if (!fileChanged && params.get('file') === 'custom') await choose('custom', params.get('words'));
  }
}
