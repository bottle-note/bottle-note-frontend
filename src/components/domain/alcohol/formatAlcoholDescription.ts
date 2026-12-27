function formatAbv(value?: string | null) {
  const abv = value?.trim().replace(/(\s*%)+$/, '');
  return abv && /^\d+(\.\d+)?$/.test(abv) ? `${abv}%` : null;
}

export function formatAlcoholDescription(category?: string, value?: string) {
  const abv = formatAbv(value);
  if (!category) return abv && `도수 ${abv}`;
  return abv ? `${category} · ${abv}` : category;
}
