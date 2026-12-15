import { balance } from './stats.js';

const isYen = (n) => Number.isInteger(n) && n >= 0;

export function validateVisit(v) {
  const errors = [];
  if (!v.customerId) errors.push('お客様を選んでください');
  if (!v.date) errors.push('日付を入れてください');
  const yen = [v.amount, v.dohan?.cost ?? 0, v.after?.cost ?? 0, v.urikake?.amount ?? 0,
    ...(v.urikake?.payments.map((p) => p.amount) ?? [])];
  if (v.dohan && v.dohan.cost === null) yen.push(null);
  if (v.after && v.after.cost === null) yen.push(null);
  if (v.urikake && v.urikake.amount === null) yen.push(null);
  if (!yen.every(isYen)) return [...errors, '金額は0以上の数字で入れてください'];
  if (v.amount === 0 && !v.dohan && !v.after) errors.push('使用金額を入れてください');
  if (v.urikake) {
    if (v.urikake.amount > v.amount) errors.push('売掛が使用金額を超えています');
    else if (balance(v.urikake) < 0) errors.push('入金の合計が売掛の金額を超えています');
  }
  return errors;
}

// Payments already saved that the new version of the visit would erase.
export const removedPayments = (before, after) => (before?.urikake?.payments ?? [])
  .filter((p) => !after.urikake?.payments.some((q) => q.id === p.id)).length;

export const validateCustomer = (c) => (c.name?.trim() ? [] : ['名前を入れてください']);
