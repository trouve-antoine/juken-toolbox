import { parseCustomSheet } from '../public/custom-sheet-input.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trainingLayout, selectedCharacters } from '../public/training-layout.js';

test('training grid fills the printable width with the maximum whole square rows', () => {
  for (let columns = 5; columns <= 10; columns++) {
    const layout = trainingLayout(new URLSearchParams({ n: columns }));
    assert.ok(layout.square * columns <= 276 && layout.square * columns > 275.99);
    assert.ok(layout.square * layout.rows <= 189);
    assert.ok(layout.square * (layout.rows + 1) > 189);
    assert.equal(layout.blanks, layout.rows - 2);
    assert.ok(layout.blanks >= 1);
  }
});
test('training settings reject fractional and out-of-range column counts', () => {
  for (const query of ['n=1', 'n=4', 'n=5.5', 'n=11', 'n=']) {
    assert.throws(() => trainingLayout(new URLSearchParams(query)));
  }
});
test('selection survives URL encoding, removes duplicates, and retains supplementary kanji', () => {
  const params = new URLSearchParams({ selected: '一𠮟二一' });
  assert.deepEqual(selectedCharacters(new URLSearchParams(params.toString())), ['一', '𠮟', '二']);
  assert.deepEqual(selectedCharacters(new URLSearchParams()), []);
});


test('custom headings reserve space while preserving square grid geometry', () => {
  for (let n = 5; n <= 10; n++) {
    const layout = trainingLayout(new URLSearchParams({ n }), 28);
    assert.ok(layout.rows * layout.square + 28 <= 189);
    assert.ok((layout.rows + 1) * layout.square + 28 > 189);
    assert.ok(layout.blanks >= 0);
  }
});


test('custom input ignores optional words and preserves sentences, order, duplicates and blank lines', () => {
  assert.deepEqual(parseCustomSheet('令 命令 友達に命令（めいれい）する\n\n漁 漁業（ぎょぎょう）\r\n令 命令をする'), [
    { character: '令', sentence: '友達に命令（めいれい）する' },
    { character: '漁', sentence: '漁業（ぎょぎょう）' },
    { character: '令', sentence: '命令をする' },
  ]);
  assert.deepEqual(parseCustomSheet('𠮟 しかる'), [{ character: '𠮟', sentence: 'しかる' }]);
  assert.deepEqual(parseCustomSheet('  \n'), []);
  assert.throws(() => parseCustomSheet('一 文\n二'), /Line 2/);
  assert.throws(() => parseCustomSheet('abc text'), /Line 1/);
});


test('compact headings reclaim a full practice row when space allows', () => {
  const params = new URLSearchParams({ n: 6 });
  const compact = trainingLayout(params, 4);
  const previous = trainingLayout(params, 28);
  assert.equal(compact.blanks, previous.blanks + 1);
  assert.ok(compact.rows * compact.square + 4 <= 189);
  for (const height of [4, 8, 12, 20, 28]) {
    const layout = trainingLayout(params, height);
    assert.ok(layout.rows * layout.square + height <= 189);
  }
});
