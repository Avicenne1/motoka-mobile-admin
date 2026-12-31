import { read, write } from './storage';

export function draftKey(server: string, id: number, role: string, agency: number, branch: number, form: string) {
  const host = Array.from(server, c => c.codePointAt(0)!.toString(36)).join('-');
  return ['draft.v1',host,id,role,agency,branch,form].join('.');
}

let queue: Promise<void> = Promise.resolve();
function serial<T>(job: () => Promise<T>) {
  const result = queue.then(job);
  queue = result.then(() => {}, () => {});
  return result;
}

export type Draft<T> = { at: number; value: T };
export function loadDraft<T>(key: string) {
  return serial(async () => {
    const record = await read<Draft<T>>(key);
    if (record) await indexTrip(key, true).catch(() => {});
    return record;
  });
}

export function saveDraft<T>(key: string, value: T) {
  const record = { at: Date.now(), value };
  return serial(async () => {
    await indexTrip(key, true);
    await write(key, record);
  });
}

export function clearDraft(key: string) {
  return serial(async () => {
    await write(key, null);
    await indexTrip(key, false).catch(() => {});
  });
}

async function indexTrip(key: string, add: boolean) {
  const match = /parcel\.trip\.([1-9]\d*)$/.exec(key);
  if (!match) return;
  const index = key.slice(0, match.index) + 'trips';
  const id = Number(match[1]);
  const ids = await read<number[]>(index) ?? [];
  if (ids.includes(id) !== add) await write(index, add ? [...ids,id] : ids.filter(n => n !== id));
}

export type DraftEntry = { form: string; at: number; trip?: number };

export function listDrafts(prefix: string) {
  return serial(async () => {
    const entries: DraftEntry[] = [];
    let incomplete = false;
    const ids = await read<number[]>(prefix + 'trips').catch(() => {
      incomplete = true;
      return [];
    }) ?? [];
    for (const form of ['course','parcel',...ids.map(id => 'parcel.trip.' + id)]) {
      try {
        const record = await read<Draft<unknown>>(prefix + form);
        if (record) entries.push({form, at: record.at, trip: form.startsWith('parcel.trip.') ? Number(form.slice(12)) : undefined});
      } catch { incomplete = true; }
    }
    return {entries: entries.sort((a,b) => b.at - a.at), incomplete};
  });
}
