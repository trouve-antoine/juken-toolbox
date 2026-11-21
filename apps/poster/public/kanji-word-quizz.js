import { strokes } from './training.js';
import { strokeDiagram } from './stroke-diagram.js';

const form = document.querySelector('#quiz-input');
const input = document.querySelector('#quiz-text');
const preset = document.querySelector('#quiz-preset');
const presetStatus = document.querySelector('#quiz-preset-status');
const presetEndpoint = '/api/v1/kanji-word-quizzes';
const lineNumbers = document.querySelector('#quiz-line-numbers');
const textSize = document.querySelector('#quiz-text-size');
const error = document.querySelector('#quiz-error');
const quiz = document.querySelector('#quiz');
const title = document.querySelector('#quiz-title');
const section = document.querySelector('#quiz-section');
const position = document.querySelector('#quiz-position');
const readings = document.querySelector('#quiz-readings');
const answer = document.querySelector('#quiz-answer');
const previous = document.querySelector('#quiz-previous');
const next = document.querySelector('#quiz-next');
const random = document.querySelector('#quiz-random');
const edit = document.querySelector('#quiz-edit');
let cards = [];
let index = 0;
let revealAll;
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

function parseCards(text) {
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

function showCard() {
  const card = cards[index];
  title.textContent = card.title || 'Kanji word';
  section.textContent = card.section;
  section.hidden = !card.section;
  position.textContent = `${index + 1} of ${cards.length}`;
  previous.disabled = index === 0;
  next.disabled = index === cards.length - 1;
  const alternatives = [];
  cards.forEach((candidate, candidateIndex) => {
    if (candidate.word !== card.word) alternatives.push(candidateIndex);
  });
  random.disabled = alternatives.length === 0;
  random.onclick = () => {
    if (!alternatives.length) return;
    const target = alternatives[Math.floor(Math.random() * alternatives.length)];
    navigate(target - index);
  };
  answer.removeAttribute('aria-disabled');
  readings.style.setProperty('--reading-count', card.sounds.length);

  const reveals = [];
  let shown = 0;
  readings.replaceChildren();
  card.sounds.forEach((sound, i) => {
    const character = card.characters[i];
    const item = document.createElement('div');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = sound;
    const diagram = document.createElement('div');
    diagram.className = 'diagram stroke-panel';
    diagram.id = `quiz-stroke-${i}`;
    diagram.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', diagram.id);

    let loading;
    function setRevealed(revealed) {
      if (diagram.hidden === !revealed) return;
      diagram.hidden = !revealed;
      button.setAttribute('aria-expanded', String(revealed));
      shown += revealed ? 1 : -1;
      if (shown === card.sounds.length) answer.setAttribute('aria-disabled', 'true');
      else answer.removeAttribute('aria-disabled');

      if (revealed) {
        loading ??= strokes(character).then(data => {
          if (data.paths?.length) diagram.append(strokeDiagram(data, character).svg);
        }).catch(() => {
          // Leave an empty placeholder and let the next reveal retry.
          loading = undefined;
        });
      }
    }

    reveals.push(setRevealed);
    button.addEventListener('click', () => setRevealed(diagram.hidden));
    item.append(button, diagram);
    readings.append(item);
  });
  revealAll = () => reveals.forEach(reveal => reveal(true));
}

form.addEventListener('submit', event => {
  event.preventDefault();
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
  index = 0;
  form.hidden = true;
  quiz.hidden = false;
  showCard();
  title.focus();
});

answer.addEventListener('click', () => revealAll());
function navigate(offset) {
  index += offset;
  showCard();
  title.focus();
}
previous.addEventListener('click', () => navigate(-1));
next.addEventListener('click', () => navigate(1));
edit.addEventListener('click', () => {
  quiz.hidden = true;
  form.hidden = false;
  input.focus();
});
