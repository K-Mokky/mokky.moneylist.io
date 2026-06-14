import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createManualExpense,
  expenseToCompactText,
  formatCurrency,
  inferCategory,
  parseExpenseSentence,
  parseItems,
  parseKoreanDate,
  parseKoreanTime,
  sortExpenses,
  summarizeByCategory
} from '../src/parser.js';

const FIXED_NOW = new Date('2026-06-14T09:00:00+09:00');

test('사용자 예시 문장을 날짜, 시간, 장소, 식비, 품목별 금액으로 등록한다', () => {
  const expense = parseExpenseSentence('6월 27일 15시 39분에 김밥천국에서 3000원짜리 김밥 1개, 4500원짜리 라면 1개를 먹었어.', {
    now: FIXED_NOW,
    id: 'fixed-id',
    createdAt: '2026-06-14T00:00:00.000Z'
  });

  assert.equal(expense.date, '2026-06-27');
  assert.equal(expense.time, '15:39');
  assert.equal(expense.merchant, '김밥천국');
  assert.equal(expense.category, '식비');
  assert.equal(expense.amount, 7500);
  assert.deepEqual(expense.items, [
    { name: '김밥', amount: 3000 },
    { name: '라면', amount: 4500 }
  ]);
  assert.equal(expenseToCompactText(expense), '6/27, 15:39 김밥천국 식비 김밥 3,000원, 라면 4,500원');
});

test('오후/저녁 표현은 24시간제로 변환하고 분이 없으면 00분으로 처리한다', () => {
  assert.equal(parseKoreanTime('오후 3시 5분에 커피'), '15:05');
  assert.equal(parseKoreanTime('저녁 7시에 라면'), '19:00');
  assert.equal(parseKoreanTime('08:30 버스'), '08:30');
});

test('날짜가 없으면 오늘 날짜를 사용하고 상대 날짜도 처리한다', () => {
  assert.deepEqual(parseKoreanDate('오늘 커피 4500원', FIXED_NOW), {
    year: 2026,
    month: 6,
    day: 14,
    matchedText: '오늘'
  });
  assert.deepEqual(parseKoreanDate('어제 택시 12000원', FIXED_NOW), {
    year: 2026,
    month: 6,
    day: 13,
    matchedText: '어제'
  });
});

test('품목명 먼저 쓰는 문장도 금액을 추출한다', () => {
  assert.deepEqual(parseItems('스타벅스에서 아메리카노 4500원, 케이크 6500원 결제'), [
    { name: '아메리카노', amount: 4500 },
    { name: '케이크', amount: 6500 }
  ]);
});

test('직접 입력은 날짜, 선택 시간, 내용, 제목, 가격을 지출로 만든다', () => {
  const expense = createManualExpense(
    {
      date: '2026-06-27',
      time: '',
      title: '점심 식사',
      content: '김밥천국에서 김밥과 라면',
      amount: '7500',
      category: '자동'
    },
    { id: 'manual-id', createdAt: '2026-06-14T00:00:00.000Z' }
  );

  assert.equal(expense.source, 'manual');
  assert.equal(expense.date, '2026-06-27');
  assert.equal(expense.time, null);
  assert.equal(expense.title, '점심 식사');
  assert.equal(expense.content, '김밥천국에서 김밥과 라면');
  assert.equal(expense.amount, 7500);
  assert.equal(expense.category, '식비');
});

test('분류 추론, 통화 포맷, 월 목록 정렬/요약을 제공한다', () => {
  assert.equal(inferCategory('택시 타고 집에 옴'), '교통');
  assert.equal(formatCurrency(1234567), '1,234,567원');

  const expenses = sortExpenses([
    { id: '1', date: '2026-06-01', time: null, category: '식비', amount: 3000 },
    { id: '2', date: '2026-06-02', time: '09:00', category: '교통', amount: 1200 },
    { id: '3', date: '2026-06-02', time: '18:00', category: '식비', amount: 5000 }
  ]);

  assert.deepEqual(expenses.map((expense) => expense.id), ['3', '2', '1']);
  assert.deepEqual(summarizeByCategory(expenses), { 식비: 8000, 교통: 1200 });
});

test('금액이 없는 문장은 등록하지 않는다', () => {
  assert.throws(() => parseExpenseSentence('6월 27일 김밥천국에서 김밥 먹었어', { now: FIXED_NOW }), /금액/);
});
