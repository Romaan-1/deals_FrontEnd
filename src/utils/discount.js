// Тип знижки для кольору бейджа (вимога 112): відсотки, «1+1», «Комбо», гривні, подарунок
export const discountTone = (value = '') => {
  const v = String(value).toLowerCase();
  if (/комбо|combo/.test(v)) return 'combo';
  if (/\d\s*\+\s*\d/.test(v)) return 'bundle';
  if (/подарун|безкошт|free|gift/.test(v)) return 'gift';
  if (/грн|₴|uah/.test(v)) return 'money';
  if (/%/.test(v)) return 'percent';
  return 'other';
};
