import { initReadingQuiz } from './reading-quiz.js';
import { parseCards } from './quiz-source.js';
import { applyTheme, selectedTheme } from './themes.js';

applyTheme(selectedTheme(new URLSearchParams(location.search))).catch(console.error);

const form = document.querySelector('#quiz-input');
const input = document.querySelector('#quiz-text');
const preset = document.querySelector('#quiz-preset');
const presetStatus = document.querySelector('#quiz-preset-status');
const presetEndpoint = '/api/v1/kanji-word-quizzes';
const lineNumbers = document.querySelector('#quiz-line-numbers');
const textSize = document.querySelector('#quiz-text-size');
const error = document.querySelector('#quiz-error');
const quiz = document.querySelector('#quiz');
const randomStart = document.querySelector('#quiz-random-start');
const edit = document.querySelector('#quiz-edit');
const start = initReadingQuiz(quiz, { randomStart, showTitle: false });
let presetRequest;

function updateLineNumbers() {
  const count = input.value.split(/\r\n?|\n/).length;
  lineNumbers.textContent = Array.from({ length: count }, (_, index) => index + 1).join('\n');
  // A final space gives the sizing element a row after a trailing newline.
  textSize.textContent = `${input.value} `;
}

async function loadPresetList() {
  try {
    const response = await fetch(presetEndpoint);
    if (!response.ok) throw new Error();
    const { data: files } = await response.json();
    for (const name of files) {
      const option = document.createElement('option');
      option.value = option.textContent = name;
      preset.append(option);
    }
    preset.disabled = files.length === 0;
    if (!files.length) presetStatus.textContent = 'No default quiz files available.';
  } catch {
    presetStatus.textContent = 'Could not load the default quiz files.';
  }
}

preset.addEventListener('change', async () => {
  presetRequest?.abort();
  const name = preset.value;
  presetStatus.textContent = '';
  if (!name) return;
  presetRequest = new AbortController();
  const { signal } = presetRequest;
  presetStatus.textContent = 'Loading file…';
  try {
    const response = await fetch(`${presetEndpoint}?${new URLSearchParams({ name })}`, { signal });
    if (!response.ok) throw new Error();
    const content = await response.text();
    if (signal.aborted) return;
    input.value = content;
    error.textContent = '';
    updateLineNumbers();
    input.closest('.quiz-editor').scrollTo(0, 0);
    presetStatus.textContent = '';
  } catch {
    if (signal.aborted) return;
    preset.value = '';
    presetStatus.textContent = 'Could not load the selected file.';
  } finally {
    if (presetRequest?.signal === signal) presetRequest = undefined;
  }
});

input.addEventListener('input', () => {
  presetRequest?.abort();
  preset.value = '';
  presetStatus.textContent = '';
  updateLineNumbers();
});
window.addEventListener('pageshow', updateLineNumbers);
updateLineNumbers();
loadPresetList();

form.addEventListener('submit', event => {
  event.preventDefault();
  let cards;
  try {
    cards = parseCards(input.value);
  } catch (problem) {
    error.textContent = problem.message;
    input.focus();
    return;
  }
  if (presetRequest) {
    presetRequest.abort();
    preset.value = '';
    presetStatus.textContent = '';
  }
  error.textContent = '';
  form.hidden = true;
  start(cards);
});

edit.addEventListener('click', () => {
  quiz.hidden = true;
  form.hidden = false;
  input.focus();
});
