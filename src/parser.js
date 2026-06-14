const DEFAULT_LOCALE = 'ko-KR';

export const SENTENCE_EXAMPLE = '6월 27일 15시 39분에 김밥천국에서 3000원짜리 김밥 1개, 4500원짜리 라면 1개를 먹었어.';

const CATEGORY_RULES = [
  ['카페/간식', ['카페', '커피', '라떼', '아메리카노', '스타벅스', '투썸', '이디야', '디저트', '빵', '베이커리', '간식']],
  ['식비', ['먹', '식사', '점심', '저녁', '아침', '김밥', '라면', '국밥', '치킨', '피자', '식당', '분식', '밥', '고기', '회', '초밥']],
  ['교통', ['택시', '버스', '지하철', '기차', 'KTX', '주유', '주차', '교통', '카카오T']],
  ['쇼핑', ['쇼핑', '구매', '샀', '옷', '신발', '쿠팡', '네이버페이', '무신사', '마트']],
  ['생활', ['생활', '세제', '휴지', '편의점', '다이소', '문구', '약국', '병원']],
  ['문화', ['영화', '전시', '공연', '책', '도서', '게임', '구독', '넷플릭스', '유튜브']]
];

export function formatCurrency(value, locale = DEFAULT_LOCALE) {
  const number = Number(value) || 0;
  return `${new Intl.NumberFormat(locale).format(number)}원`;
}

export function normalizeMoney(value) {
  if (typeof value === 'number') return Math.max(0, Math.round(value));
  const digits = String(value ?? '').replace(/[^0-9]/g, '');
  return digits ? Number(digits) : 0;
}

export function toIsoDate({ year, month, day }) {
  const paddedMonth = String(month).padStart(2, '0');
  const paddedDay = String(day).padStart(2, '0');
  return `${year}-${paddedMonth}-${paddedDay}`;
}

export function displayDate(date) {
  const [, month, day] = String(date).split('-');
  return `${Number(month)}/${Number(day)}`;
}

export function todayParts(now = new Date()) {
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate()
  };
}

export function parseKoreanDate(sentence, now = new Date()) {
  const text = String(sentence ?? '');
  const current = todayParts(now);

  if (/그저께/.test(text)) {
    const date = new Date(current.year, current.month - 1, current.day - 2);
    return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate(), matchedText: '그저께' };
  }
  if (/어제/.test(text)) {
    const date = new Date(current.year, current.month - 1, current.day - 1);
    return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate(), matchedText: '어제' };
  }
  if (/오늘/.test(text)) {
    return { ...current, matchedText: '오늘' };
  }

  const fullDate = text.match(/(20\d{2})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일?/);
  if (fullDate) {
    return {
      year: Number(fullDate[1]),
      month: Number(fullDate[2]),
      day: Number(fullDate[3]),
      matchedText: fullDate[0]
    };
  }

  const koreanDate = text.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일?/);
  if (koreanDate) {
    return {
      year: current.year,
      month: Number(koreanDate[1]),
      day: Number(koreanDate[2]),
      matchedText: koreanDate[0]
    };
  }

  const slashDate = text.match(/(\d{1,2})\s*[\/.]\s*(\d{1,2})/);
  if (slashDate) {
    return {
      year: current.year,
      month: Number(slashDate[1]),
      day: Number(slashDate[2]),
      matchedText: slashDate[0]
    };
  }

  return { ...current, matchedText: null };
}

export function parseKoreanTime(sentence) {
  const text = String(sentence ?? '');
  const meridiem = text.match(/(오전|아침|새벽|오후|저녁|밤)/)?.[1] ?? null;

  const colonTime = text.match(/(\d{1,2})\s*[:：]\s*(\d{2})/);
  const koreanTime = text.match(/(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분?)?/);
  const match = colonTime ?? koreanTime;
  if (!match) return null;

  let hour = Number(match[1]);
  const minute = Number(match[2] ?? 0);
  if (['오후', '저녁', '밤'].includes(meridiem) && hour < 12) hour += 12;
  if (['오전', '아침', '새벽'].includes(meridiem) && hour === 12) hour = 0;

  if (hour > 23 || minute > 59) return null;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function inferCategory(text) {
  const normalized = String(text ?? '').toLowerCase();
  for (const [category, keywords] of CATEGORY_RULES) {
    if (keywords.some((keyword) => normalized.includes(keyword.toLowerCase()))) {
      return category;
    }
  }
  return '기타';
}

function cleanItemName(name) {
  return String(name ?? '')
    .replace(/^.+?에서\s+/g, '')
    .replace(/^[,\s]*(에서|에|은|는|이|가|그리고|또|와|과|랑|하고|및)\s*/g, '')
    .replace(/(을|를|은|는|이|가|도|만|으로|로|에|에서)$/g, '')
    .replace(/\b\d+\s*(개|잔|병|인분|그릇|봉|팩|장|줄|개입)\b/g, '')
    .replace(/[.,!?~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isLikelyNoise(name) {
  if (!name) return true;
  const normalized = name.replace(/\s/g, '');
  return /^(원짜리|짜리|총|합계|가격|먹었어|샀어|구매했어|결제했어|결제|구매|사용)$/.test(normalized);
}

export function parseItems(sentence) {
  const text = String(sentence ?? '').replace(/\s+/g, ' ');
  const items = [];
  const seen = new Set();

  const pushItem = (name, amount) => {
    const cleanedName = cleanItemName(name);
    const normalizedAmount = normalizeMoney(amount);
    if (isLikelyNoise(cleanedName) || normalizedAmount <= 0) return;
    const key = `${cleanedName}-${normalizedAmount}`;
    if (seen.has(key)) return;
    seen.add(key);
    items.push({ name: cleanedName, amount: normalizedAmount });
  };

  const priceFirst = /([0-9][0-9,]*)\s*원\s*(?:짜리|인|하는)\s*([^,.;]+?)(?:\s*\d+\s*(?:개|잔|병|인분|그릇|봉|팩|장|줄|개입))?(?=\s*(?:,|그리고|또|와|과|랑|하고|및|을|를|먹|샀|구매|결제|$))/gi;
  for (const match of text.matchAll(priceFirst)) {
    pushItem(match[2], match[1]);
  }

  const nameFirst = /([^,.;0-9]+?)\s*(?:은|는|이|가|가격은|가격이)?\s*([0-9][0-9,]*)\s*원(?=\s*(?:,|그리고|또|와|과|랑|하고|및|먹|샀|구매|결제|사용|$))/gi;
  for (const match of text.matchAll(nameFirst)) {
    pushItem(match[1], match[2]);
  }

  if (items.length === 0) {
    const firstPrice = text.match(/([0-9][0-9,]*)\s*원/);
    if (firstPrice) pushItem('지출', firstPrice[1]);
  }

  return items;
}

export function parseMerchant(sentence) {
  const text = String(sentence ?? '')
    .replace(/(20\d{2}\s*년\s*)?\d{1,2}\s*월\s*\d{1,2}\s*일?/g, ' ')
    .replace(/\d{1,2}\s*[\/.]\s*\d{1,2}/g, ' ')
    .replace(/(오전|오후|아침|저녁|밤|새벽)?\s*\d{1,2}\s*시(?:\s*\d{1,2}\s*분?)?/g, ' ')
    .replace(/\d{1,2}\s*[:：]\s*\d{2}/g, ' ')
    .replace(/오늘|어제|그저께/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const merchantMatch = text.match(/([^,.;!?]+?)\s*(?:에서|에 가서|에서\s*)\s+/);
  if (merchantMatch) return cleanItemName(merchantMatch[1]);

  const cardMatch = text.match(/([^,.;!?]+?)\s*(?:결제|썼|사용|샀|먹)/);
  if (cardMatch) return cleanItemName(cardMatch[1]);

  return '';
}

function buildTitle({ merchant, items, category }) {
  if (merchant && items.length > 0) return `${merchant} ${items[0].name}`;
  if (merchant) return merchant;
  if (items.length > 0) return items.map((item) => item.name).join(', ');
  return `${category} 지출`;
}

export function parseExpenseSentence(sentence, options = {}) {
  const trimmed = String(sentence ?? '').trim();
  if (!trimmed) {
    throw new Error('문장을 입력해주세요.');
  }

  const now = options.now ?? new Date();
  const dateParts = parseKoreanDate(trimmed, now);
  const time = parseKoreanTime(trimmed);
  const items = parseItems(trimmed);
  const amount = items.reduce((sum, item) => sum + item.amount, 0);
  if (amount <= 0) {
    throw new Error('문장에서 금액을 찾지 못했어요. 예: 3000원짜리 김밥');
  }

  const merchant = parseMerchant(trimmed);
  const category = inferCategory(`${trimmed} ${merchant} ${items.map((item) => item.name).join(' ')}`);
  const date = toIsoDate(dateParts);

  return {
    id: options.id ?? cryptoSafeId(),
    source: 'sentence',
    date,
    time,
    merchant,
    category,
    title: buildTitle({ merchant, items, category }),
    content: trimmed,
    amount,
    items,
    createdAt: options.createdAt ?? new Date().toISOString()
  };
}

export function createManualExpense(fields, options = {}) {
  const date = String(fields.date ?? '').trim();
  const title = String(fields.title ?? '').trim();
  const content = String(fields.content ?? '').trim();
  const amount = normalizeMoney(fields.amount);
  const time = String(fields.time ?? '').trim() || null;
  const baseText = `${title} ${content}`;
  const category = fields.category && fields.category !== '자동' ? fields.category : inferCategory(baseText);

  if (!date) throw new Error('날짜를 입력해주세요.');
  if (!title) throw new Error('제목을 입력해주세요.');
  if (amount <= 0) throw new Error('가격을 1원 이상 입력해주세요.');

  return {
    id: options.id ?? cryptoSafeId(),
    source: 'manual',
    date,
    time,
    merchant: '',
    category,
    title,
    content,
    amount,
    items: [{ name: title, amount }],
    createdAt: options.createdAt ?? new Date().toISOString()
  };
}

export function sortExpenses(expenses) {
  return [...expenses].sort((a, b) => {
    const aKey = `${a.date}T${a.time ?? '99:99'}:${a.createdAt ?? ''}`;
    const bKey = `${b.date}T${b.time ?? '99:99'}:${b.createdAt ?? ''}`;
    return bKey.localeCompare(aKey);
  });
}

export function summarizeByCategory(expenses) {
  return expenses.reduce((summary, expense) => {
    summary[expense.category] = (summary[expense.category] ?? 0) + expense.amount;
    return summary;
  }, {});
}

export function expenseToCompactText(expense) {
  const itemText = expense.items?.map((item) => `${item.name} ${formatCurrency(item.amount)}`).join(', ') ?? '';
  const time = expense.time ? `, ${expense.time}` : '';
  const merchant = expense.merchant ? `${expense.merchant} ` : '';
  return `${displayDate(expense.date)}${time} ${merchant}${expense.category} ${itemText}`.replace(/\s+/g, ' ').trim();
}

function cryptoSafeId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `expense-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
