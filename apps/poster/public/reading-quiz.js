import { strokes } from './training.js';
import { strokeDiagram } from './stroke-diagram.js';

export function initReadingQuiz(quiz, { randomStart, fallbackTitle = 'Kanji word', showTitle = true } = {}) {
  const title = quiz.querySelector('#quiz-title');
  const section = quiz.querySelector('#quiz-section');
  const position = quiz.querySelector('#quiz-position');
  title.hidden = !showTitle;
  const focusTarget = showTitle ? title : position;
  if (!showTitle) position.tabIndex = -1;
  const readings = quiz.querySelector('#quiz-readings');
  const sentence = quiz.querySelector('#quiz-sentence');
  const answer = quiz.querySelector('#quiz-answer');
  const previous = quiz.querySelector('#quiz-previous');
  const next = quiz.querySelector('#quiz-next');
  const randomNext = quiz.querySelector('#quiz-random-next');
  const sectionPicker = quiz.querySelector('.quiz-sections');
  const sectionButton = sectionPicker.querySelector('button');
  const sectionMenu = sectionPicker.querySelector('[popover]');
  let cards = [];
  let history = [];
  let historyIndex = 0;
  let setAnswer;
  let toggleCharacters = [];

  function randomCard(excludedWord) {
    const choices = [];
    cards.forEach((card, index) => {
      if (card.word !== excludedWord) choices.push(index);
    });
    return choices[Math.floor(Math.random() * choices.length)];
  }

  function updateNavigation() {
    const index = history[historyIndex];
    previous.disabled = historyIndex === 0;
    if (historyIndex < history.length - 1) {
      next.disabled = false;
    } else if (randomNext.checked) {
      next.disabled = !cards.some(card => card.word !== cards[index].word);
    } else {
      next.disabled = index === cards.length - 1;
    }
  }

  randomStart?.addEventListener('change', () => {
    randomNext.checked = randomStart.checked;
  });
  randomNext.addEventListener('change', () => {
    if (randomStart) randomStart.checked = randomNext.checked;
    updateNavigation();
  });

  function showCard() {
    const index = history[historyIndex];
    const card = cards[index];
    if (showTitle) title.textContent = card.title || fallbackTitle;
    section.textContent = card.section;
    section.hidden = !card.section;
    position.textContent = `${index + 1} of ${cards.length}`;
    if (sentence) {
      sentence.textContent = card.sentence ?? '';
      sentence.hidden = !card.sentence;
    }
    updateNavigation();
    answer.removeAttribute('aria-disabled');
    readings.style.setProperty('--reading-count', card.sounds.length);

    const reveals = [];
    toggleCharacters = [];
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
      diagram.textContent = character;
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
            if (data.paths?.length) diagram.replaceChildren(strokeDiagram(data, character).svg);
          }).catch(() => {
            // Keep the glyph visible and let the next reveal retry.
            loading = undefined;
          });
        }
      }

      reveals.push(setRevealed);
      const toggle = () => setRevealed(diagram.hidden);
      toggleCharacters.push(toggle);
      button.addEventListener('click', toggle);
      item.append(button, diagram);
      readings.append(item);
    });
    setAnswer = (reveal = shown < reveals.length) => {
      reveals.forEach(setRevealed => setRevealed(reveal));
    };
  }

  answer.addEventListener('click', () => setAnswer(true));
  function navigate(offset, { focus = true } = {}) {
    const control = offset < 0 ? previous : next;
    if (control.disabled) return;
    if (offset > 0 && historyIndex === history.length - 1) {
      const index = history[historyIndex];
      history.push(randomNext.checked ? randomCard(cards[index].word) : index + 1);
    }
    historyIndex += offset;
    showCard();
    if (focus) focusTarget.focus();
  }
  previous.addEventListener('click', () => navigate(-1));
  next.addEventListener('click', () => navigate(1));

  document.addEventListener('keydown', event => {
    if (quiz.hidden || !cards.length || event.defaultPrevented || event.isComposing ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        event.target.closest?.('input, textarea, select, .quiz-sections, [contenteditable], dialog')) return;

    let action;
    if (/^[1-9]$/.test(event.key)) action = toggleCharacters[Number(event.key) - 1];
    else if (event.key === 'ArrowLeft') action = () => navigate(-1, { focus: false });
    else if (event.key === 'ArrowRight') action = () => navigate(1, { focus: false });
    else if (event.key === ' ') action = () => setAnswer();
    if (!action) return;
    event.preventDefault();
    if (!event.repeat) action();
  });

  function startRound(entries) {
    cards = entries;
    quiz.hidden = !cards.length;
    if (!cards.length) return;
    history = [randomNext.checked ? randomCard() : 0];
    historyIndex = 0;
    showCard();
  }

  const groupKey = ({ title, section }) => JSON.stringify([title, section]);
  return function start(entries, { focus = true } = {}) {
    const groups = new Map(entries.map(card => [groupKey(card), card]));
    const selectedSections = new Set(groups.keys());
    const checkboxes = new Map();
    sectionMenu.hidePopover();
    sectionPicker.hidden = !entries.some(card => card.section);
    sectionMenu.replaceChildren();

    function updateSectionControl() {
      sectionButton.textContent = `Sections (${selectedSections.size}/${groups.size})`;
      for (const [key, checkbox] of checkboxes) {
        checkbox.disabled = selectedSections.size === 1 && selectedSections.has(key);
      }
    }

    for (const [key, { title, section }] of groups) {
      const label = document.createElement('label');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = true;
      label.append(checkbox, [title, section || 'No section'].filter(Boolean).join(' — '));
      sectionMenu.append(label);
      checkboxes.set(key, checkbox);
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) selectedSections.add(key);
        else selectedSections.delete(key);
        updateSectionControl();
        startRound(entries.filter(card => selectedSections.has(groupKey(card))));
      });
    }
    updateSectionControl();
    if (randomStart) randomNext.checked = randomStart.checked;
    startRound(entries);
    if (focus && entries.length) focusTarget.focus();
  };
}
