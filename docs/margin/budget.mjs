export const EXAMPLE = Object.freeze({
  name: "上海实习",
  question: "去上海实习，房租 1,500 元，每月能存下 1,000 元吗？",
  mode: "intern",
  daily: 180,
  salary: 7000,
  days: 22,
  rent: 1500,
  living: 1200,
  months: 3,
  target: 1000,
});

export const BLANK = Object.freeze({
  name: "",
  question: "",
  mode: "intern",
  daily: 0,
  salary: 0,
  days: 22,
  rent: 0,
  living: 0,
  months: 1,
  target: 0,
});

export const FIELDS = {
  daily: { label: "实习日薪", unit: "元 / 天", interval: 5 },
  days: { label: "每月出勤", unit: "天", interval: 1, max: 31, integer: true },
  salary: { label: "转正月薪", unit: "元 / 月", interval: 100 },
  rent: { label: "房租", unit: "元 / 月", interval: 50 },
  living: { label: "生活费", unit: "元 / 月", interval: 50 },
  months: { label: "实习时长", unit: "个月", interval: 0.5 },
  target: { label: "储蓄目标", unit: "元 / 月", interval: 50 },
};

const NUMERIC_LIMIT = Math.floor(Number.MAX_SAFE_INTEGER / 100);
const numbers = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 });
const compactNumbers = new Intl.NumberFormat("zh-CN", { notation: "compact", maximumFractionDigits: 1 });

export function decimal(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function number(value) {
  return numbers.format(value);
}

export function money(value) {
  return (value < 0 ? "−" : "") + "¥" + number(Math.abs(value));
}

export function shortNumber(value) {
  return Math.abs(value) >= 10000 ? compactNumbers.format(value) : number(value);
}

export function shortMoney(value) {
  return (value < 0 ? "−" : "") + "¥" + shortNumber(Math.abs(value));
}

export function calculations(plan) {
  const income = decimal(plan.mode === "intern" ? plan.daily * plan.days : plan.salary);
  const expenses = decimal(plan.rent + plan.living);
  const surplus = decimal(income - expenses);
  const margin = decimal(surplus - plan.target);
  return {
    income,
    expenses,
    surplus,
    margin,
    total: decimal(surplus * plan.months),
    totalTarget: decimal(plan.target * plan.months),
  };
}

export function normalizeDraft(saved) {
  if (!saved || typeof saved !== "object") return { ...EXAMPLE };
  const draft = { ...BLANK };
  for (const key of Object.keys(FIELDS)) {
    const value = saved[key];
    if (Number.isFinite(value)) draft[key] = limitValue(key, value);
  }
  draft.mode = saved.mode === "monthly" ? "monthly" : "intern";
  if (typeof saved.name === "string") draft.name = saved.name.slice(0, 40);
  if (typeof saved.question === "string") draft.question = saved.question.slice(0, 300);
  if (typeof saved.recordId === "string") draft.recordId = saved.recordId;
  if (saved.kind === "actual") draft.kind = "actual";
  return draft;
}

export function limitValue(key, value) {
  const field = FIELDS[key];
  const safe = Math.max(0, Math.min(field.max ?? NUMERIC_LIMIT, value));
  return field.integer ? Math.round(safe) : decimal(safe);
}

export function readNumber(key, input) {
  const raw = input.normalize("NFKC").replace(/,/g, "").trim();
  const value = Number(raw);
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw) || !Number.isFinite(value) || value > NUMERIC_LIMIT) {
    return { error: "请输入有效的非负数字。" };
  }
  const field = FIELDS[key];
  if (field.integer && (!Number.isInteger(value) || value > field.max)) {
    return { error: "请输入 0 到 31 之间的整数。" };
  }
  return { value: limitValue(key, value) };
}

export function chartScale(values) {
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  const estimate = (high - low || 1) / 3;
  const magnitude = 10 ** Math.floor(Math.log10(estimate));
  const factor = [1, 2, 2.5, 5, 10].find((item) => item >= estimate / magnitude) ?? 10;
  const spacing = factor * magnitude;
  const tickMin = Math.floor(low / spacing);
  const tickMax = Math.max(tickMin + 1, Math.ceil((high || (low === 0 ? 1 : 0)) / spacing));
  const bottom = tickMin * spacing;
  const range = (tickMax - tickMin) * spacing;
  const ticks = Array.from({ length: tickMax - tickMin + 1 }, (_, offset) => (
    Number(((tickMin + offset) * spacing).toPrecision(12))
  ));
  return { ticks, point: (value) => 100 * (value - bottom) / range };
}
