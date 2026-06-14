import {
  SENTENCE_EXAMPLE,
  createManualExpense,
  displayDate,
  expenseToCompactText,
  formatCurrency,
  parseExpenseSentence,
  sortExpenses,
  summarizeByCategory
} from './parser.js';

const STORAGE_KEY = 'moneylist.expenses.v1';

const state = {
  expenses: readExpenses(),
  visibleMonth: new Date()
};

const elements = {
  currentMonthLabel: document.querySelector('#currentMonthLabel'),
  monthlyExpense: document.querySelector('#monthlyExpense'),
  monthlyCount: document.querySelector('#monthlyCount'),
  prevMonth: document.querySelector('#prevMonth'),
  nextMonth: document.querySelector('#nextMonth'),
  sentenceTab: document.querySelector('#sentenceTab'),
  manualTab: document.querySelector('#manualTab'),
  sentencePanel: document.querySelector('#sentencePanel'),
  manualPanel: document.querySelector('#manualPanel'),
  sentenceInput: document.querySelector('#sentenceInput'),
  manualDate: document.querySelector('#manualDate'),
  manualTime: document.querySelector('#manualTime'),
  manualTitle: document.querySelector('#manualTitle'),
  manualContent: document.querySelector('#manualContent'),
  manualAmount: document.querySelector('#manualAmount'),
  manualCategory: document.querySelector('#manualCategory'),
  parsePreview: document.querySelector('#parsePreview'),
  loadExample: document.querySelector('#loadExample'),
  clearAll: document.querySelector('#clearAll'),
  categorySummary: document.querySelector('#categorySummary'),
  ledgerList: document.querySelector('#ledgerList'),
  emptyState: document.querySelector('#emptyState'),
  ledgerItemTemplate: document.querySelector('#ledgerItemTemplate')
};

initialize();

function initialize() {
  elements.manualDate.value = toInputDate(new Date());
  bindEvents();
  render();
}

function bindEvents() {
  elements.prevMonth.addEventListener('click', () => moveMonth(-1));
  elements.nextMonth.addEventListener('click', () => moveMonth(1));
  elements.sentenceTab.addEventListener('click', () => setEntryMode('sentence'));
  elements.manualTab.addEventListener('click', () => setEntryMode('manual'));
  elements.loadExample.addEventListener('click', fillExample);
  elements.sentencePanel.addEventListener('submit', handleSentenceSubmit);
  elements.manualPanel.addEventListener('submit', handleManualSubmit);
  elements.clearAll.addEventListener('click', clearVisibleMonth);
}

function moveMonth(delta) {
  state.visibleMonth = new Date(state.visibleMonth.getFullYear(), state.visibleMonth.getMonth() + delta, 1);
  render();
}

function setEntryMode(mode) {
  const isSentence = mode === 'sentence';
  elements.sentenceTab.classList.toggle('active', isSentence);
  elements.sentenceTab.setAttribute('aria-selected', String(isSentence));
  elements.manualTab.classList.toggle('active', !isSentence);
  elements.manualTab.setAttribute('aria-selected', String(!isSentence));
  elements.sentencePanel.classList.toggle('hidden', !isSentence);
  elements.manualPanel.classList.toggle('hidden', isSentence);
}

function fillExample() {
  setEntryMode('sentence');
  elements.sentenceInput.value = SENTENCE_EXAMPLE;
  elements.sentenceInput.focus();
  showPreview('예시 문장을 채웠어요. “문장 분석해서 등록”을 눌러보세요.', 'info');
}

function handleSentenceSubmit(event) {
  event.preventDefault();
  try {
    const expense = parseExpenseSentence(elements.sentenceInput.value);
    addExpense(expense);
    elements.sentenceInput.value = '';
    showPreview(`등록 완료: ${expenseToCompactText(expense)}`, 'success');
  } catch (error) {
    showPreview(error.message, 'error');
  }
}

function handleManualSubmit(event) {
  event.preventDefault();
  try {
    const expense = createManualExpense({
      date: elements.manualDate.value,
      time: elements.manualTime.value,
      title: elements.manualTitle.value,
      content: elements.manualContent.value,
      amount: elements.manualAmount.value,
      category: elements.manualCategory.value
    });
    addExpense(expense);
    elements.manualTitle.value = '';
    elements.manualContent.value = '';
    elements.manualAmount.value = '';
    elements.manualTime.value = '';
    elements.manualCategory.value = '자동';
    showPreview(`등록 완료: ${expenseToCompactText(expense)}`, 'success');
  } catch (error) {
    showPreview(error.message, 'error');
  }
}

function addExpense(expense) {
  state.expenses = sortExpenses([expense, ...state.expenses]);
  state.visibleMonth = new Date(`${expense.date}T00:00:00`);
  persistExpenses();
  render();
}

function clearVisibleMonth() {
  const visible = expensesForVisibleMonth();
  if (visible.length === 0) {
    showPreview('삭제할 내역이 없어요.', 'info');
    return;
  }
  state.expenses = state.expenses.filter((expense) => !isVisibleMonth(expense));
  persistExpenses();
  render();
  showPreview('현재 달의 지출 내역을 모두 삭제했어요.', 'success');
}

function deleteExpense(id) {
  const target = state.expenses.find((expense) => expense.id === id);
  state.expenses = state.expenses.filter((expense) => expense.id !== id);
  persistExpenses();
  render();
  if (target) showPreview(`삭제 완료: ${target.title}`, 'success');
}

function render() {
  const visibleExpenses = expensesForVisibleMonth();
  const monthFormatter = new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'long' });
  elements.currentMonthLabel.textContent = `${monthFormatter.format(state.visibleMonth)} 가계부`;
  elements.monthlyExpense.textContent = formatCurrency(visibleExpenses.reduce((sum, expense) => sum + expense.amount, 0));
  elements.monthlyCount.textContent = `${visibleExpenses.length}건`;
  renderCategorySummary(visibleExpenses);
  renderLedger(visibleExpenses);
}

function renderCategorySummary(expenses) {
  const summary = summarizeByCategory(expenses);
  const entries = Object.entries(summary).sort(([, a], [, b]) => b - a);
  elements.categorySummary.replaceChildren();
  if (entries.length === 0) {
    const chip = document.createElement('span');
    chip.className = 'category-chip muted';
    chip.textContent = '분류 요약 없음';
    elements.categorySummary.append(chip);
    return;
  }
  for (const [category, amount] of entries) {
    const chip = document.createElement('span');
    chip.className = 'category-chip';
    chip.innerHTML = `<strong>${category}</strong> ${formatCurrency(amount)}`;
    elements.categorySummary.append(chip);
  }
}

function renderLedger(expenses) {
  elements.ledgerList.replaceChildren();
  elements.emptyState.classList.toggle('hidden', expenses.length > 0);
  for (const expense of sortExpenses(expenses)) {
    const node = elements.ledgerItemTemplate.content.firstElementChild.cloneNode(true);
    node.querySelector('[data-day]').textContent = displayDate(expense.date);
    node.querySelector('[data-time]').textContent = expense.time ?? '시간 없음';
    node.querySelector('[data-title]').textContent = expense.title;
    node.querySelector('[data-merchant]').textContent = expense.merchant ? expense.merchant : expense.source === 'sentence' ? '문장 입력' : '직접 입력';
    node.querySelector('[data-amount]').textContent = formatCurrency(expense.amount);
    node.querySelector('[data-content]').textContent = expense.content || '내용 없음';
    node.querySelector('[data-category]').textContent = expense.category;
    node.querySelector('[data-items]').textContent = expense.items?.map((item) => `${item.name} ${formatCurrency(item.amount)}`).join(' · ') ?? '';
    node.querySelector('[data-delete]').addEventListener('click', () => deleteExpense(expense.id));
    elements.ledgerList.append(node);
  }
}

function expensesForVisibleMonth() {
  return state.expenses.filter(isVisibleMonth);
}

function isVisibleMonth(expense) {
  const date = new Date(`${expense.date}T00:00:00`);
  return date.getFullYear() === state.visibleMonth.getFullYear() && date.getMonth() === state.visibleMonth.getMonth();
}

function showPreview(message, tone = 'info') {
  elements.parsePreview.dataset.tone = tone;
  elements.parsePreview.querySelector('p').textContent = message;
}

function readExpenses() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistExpenses() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.expenses));
}

function toInputDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
