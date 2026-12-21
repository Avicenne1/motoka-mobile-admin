export const months = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
export const pad = (n: number) => String(n).padStart(2, '0');
export const monthSize = (year: number, month: number) => new Date(year, month + 1, 0, 12).getDate();
export const iso = (year: number, month: number, day: number) =>
  [year, pad(month + 1), pad(Math.min(day, monthSize(year, month)))].join('-');
export function grid(year: number, month: number) {
  const gap = (new Date(year, month, 1, 12).getDay() + 6) % 7;
  const size = monthSize(year, month);
  return Array.from({ length: Math.ceil((gap + size)/7)*7 }, (_, i) =>
    i < gap || i >= gap + size ? 0 : i - gap + 1);
}
export function pretty(value: string) {
  const [date, clock] = value.split(' ');
  const [year, month, day] = date.split('-');
  if (!month) return year;
  const label = months[Number(month)-1];
  if (!day) return label + ' ' + year;
  return Number(day) + ' ' + label.toLowerCase() + ' ' + year + (clock ? ' · ' + clock : '');
}
