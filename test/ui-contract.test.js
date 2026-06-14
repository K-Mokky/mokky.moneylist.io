import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');

test('앱 스크립트가 참조하는 주요 DOM id가 HTML에 존재한다', () => {
  const idSelectors = [...app.matchAll(/querySelector\('\#([A-Za-z0-9_-]+)'\)/g)].map((match) => match[1]);
  assert.ok(idSelectors.length > 0);
  for (const id of idSelectors) {
    assert.match(html, new RegExp(`id="${id}"`), `${id} id가 index.html에 있어야 합니다`);
  }
});

test('두 가지 등록 방식의 입력 필드가 화면 계약에 포함된다', () => {
  for (const id of ['sentenceInput', 'manualDate', 'manualTime', 'manualTitle', 'manualContent', 'manualAmount']) {
    assert.match(html, new RegExp(`id="${id}"`));
  }

  assert.match(html, /문장 입력/);
  assert.match(html, /직접 입력/);
  assert.match(html, /시간 <span class="optional">선택<\/span>/);
  assert.match(html, /문장 분석해서 등록/);
  assert.match(html, /직접 입력으로 등록/);
});
