import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { constants } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { levels, selectKanji } from './kanji.js';
import { themes } from '../public/themes.js';
import { kanjiCard, loadStrokeData } from './cards.js';

const quizDirectory = fileURLToPath(new URL('../../../datasets/japanese/kanji-word-quizzes/', import.meta.url));

const assets = new Map([
  ['/fonts/KleeOne-SemiBold.ttf', ['fonts/KleeOne-SemiBold.ttf', 'font/ttf']],
  ['/fonts/OFL-KleeOne.txt', ['fonts/OFL-KleeOne.txt', 'text/plain']],
  ['/', ['index.html', 'text/html']],
  ['/kanji-word-quizz', ['kanji-word-quizz.html', 'text/html']],
  ['/kanji-word-quizz.js', ['kanji-word-quizz.js', 'text/javascript']],
  ['/kanji-word-quizz.css', ['kanji-word-quizz.css', 'text/css']],
  ['/training.js', ['training.js', 'text/javascript']],
  ['/training-layout.js', ['training-layout.js', 'text/javascript']],
  ['/reading-quiz.js', ['reading-quiz.js', 'text/javascript']],
  ['/quiz-source.js', ['quiz-source.js', 'text/javascript']],
  ['/word-poster.js', ['word-poster.js', 'text/javascript']],
  ['/app.js', ['app.js', 'text/javascript']],
  ['/readings.js', ['readings.js', 'text/javascript']],
  ['/card.js', ['card.js', 'text/javascript']],
  ['/stroke-diagram.js', ['stroke-diagram.js', 'text/javascript']],
  ['/card.css', ['card.css', 'text/css']],
  ['/style.css', ['style.css', 'text/css']],
  ['/themes.js', ['themes.js', 'text/javascript']],
  ['/themes/ukiyo-e-landscape.webp', ['themes/ukiyo-e-landscape.webp', 'image/webp']],
  ...themes.map(({ id }) => [`/themes/${id}.css`, [`themes/${id}.css`, 'text/css']]),
  ...themes.filter(({ posterOrnament }) => posterOrnament).map(({ posterOrnament }) =>
    [`/themes/${posterOrnament}`, [`themes/${posterOrnament}`, 'image/webp']]),
]);

export function createApp(entries) {
  return createServer(async (request, response) => {
    const json = (status, value) => {
      response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      response.end(JSON.stringify(value));
    };
    try {
      if (!['GET', 'HEAD'].includes(request.method)) {
        response.setHeader('Allow', 'GET, HEAD');
        return json(405, { error: 'Method not allowed' });
      }
      const url = new URL(request.url, 'http://localhost');
      if (url.pathname === '/api/v1/kanji-word-quizzes') {
        const files = (await readdir(quizDirectory, { withFileTypes: true }))
          .filter(file => file.isFile() && file.name.endsWith('.md'))
          .map(file => file.name)
          .sort();
        const name = url.searchParams.get('name');
        if (name === null) return json(200, { data: files });
        if (!files.includes(name)) return json(404, { error: 'Quiz file not found' });
        const body = await readFile(join(quizDirectory, name), {
          flag: constants.O_RDONLY | constants.O_NOFOLLOW,
        });
        response.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
        return response.end(body);
      }
      if (url.pathname.startsWith('/api/v1/kanji/')) {
        let character;
        try { character = decodeURIComponent(url.pathname.slice('/api/v1/kanji/'.length)); }
        catch { return json(400, { error: 'Invalid character encoding' }); }
        const entry = entries.find(entry => entry.character === character);
        if (!entry) return json(404, { error: 'Kanji not found' });
        return json(200, { data: await kanjiCard(entry) });
      }
      if (url.pathname === '/api/v1/strokes') {
        const characters = [...new Set(url.searchParams.get('characters') ?? '')];
        if (!characters.length || characters.length > 250 || characters.some(character => !/^\p{Script=Han}$/u.test(character))) {
          return json(400, { error: 'Supply up to 250 kanji in characters.' });
        }
        const { kanji, viewbox } = await loadStrokeData();
        const data = Object.fromEntries(characters.filter(character => kanji[character]).map(character => [character, kanji[character]]));
        return json(200, { data, viewbox });
      }
      if (url.pathname === '/api/v1/levels') {
        return json(200, { data: levels.map(level => ({
          ...level, count: selectKanji(entries, level.id).length,
        })) });
      }
      if (url.pathname === '/api/v1/kanji') {
        const level = url.searchParams.get('level') ?? 'all';
        if (!levels.some(item => item.id === level)) return json(400, { error: 'Unknown level', allowed: levels.map(item => item.id) });
        const data = selectKanji(entries, level);
        return json(200, { data, meta: { level, total: data.length } });
      }
      if (url.pathname === '/poster') {
        response.writeHead(302, { Location: `/${url.search}` });
        return response.end();
      }
      const asset = assets.get(url.pathname);
      if (!asset) return json(404, { error: 'Not found' });
      const body = await readFile(new URL(`../public/${asset[0]}`, import.meta.url));
      response.writeHead(200, { 'Content-Type': asset[1].startsWith('text/') ? `${asset[1]}; charset=utf-8` : asset[1] });
      response.end(body);
    } catch (error) {
      console.error(error);
      if (!response.headersSent) json(500, { error: 'Internal server error' });
      else response.end();
    }
  });
}
