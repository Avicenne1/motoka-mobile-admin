// Calendar days for the financial journal use Lubumbashi time (UTC+2).
export function journalDay(value:string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time+7200000).toISOString().slice(0,10) : '';
}

export function cashDifference(delta:number) {
  return delta > 0 ? 'Excédent' : delta < 0 ? 'Manquant' : 'Caisse équilibrée';
}

export function balanceDelta(current:number,previous:number) {
  return (Math.round(current*100)-Math.round(previous*100))/100;
}
