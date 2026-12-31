import axios from 'axios';
import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { apiClient } from '../api/client';
import type { User, CourseDetail } from '../types/models';
import type { CreateDepenseRequest } from '../api/depenses';
import { read, write } from './storage';

type Owner = Pick<User,'id'|'role_enum'|'Idagence'|'Idsuccursale'>;
type Step = 'depart' | 'arrivee';
type Operation = { key: string; at: string; error?: string } & (
  { kind: 'signal'; trip: number; step: Step } | { kind: 'expense'; body: CreateDepenseRequest }
);
export type Copy = {
  id: number; name: string; route: string; status: string; departure?: string | null;
  saved: number; depart?: string | null; arrivee?: string | null;
  passengers?: string[]; parcels?: string[];
};
type Data = { copies: Copy[]; operations: Operation[]; last?: number };
type State = Data & { owner?: Owner; offline: boolean; busy: boolean; visible: boolean; issue?: string };
const empty = (): State => ({ copies: [], operations: [], offline: false, busy: false, visible: false });
export const useJournal = create<State>(() => empty());
const state = useJournal.getState;
const set = useJournal.setState;
const identity = 'motoka.offline.account.v1';
const server = apiClient.defaults.baseURL ?? '';
const scope = (o: Owner) => ['motoka30',o.id,o.role_enum,o.Idagence || 0,o.Idsuccursale || 0].join('.');
const sessionId = (token: string) => token.split('|')[0];
let generation = 0;
let token = '';
let chain: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>) {
  const result = chain.then(fn,fn);
  chain = result.catch(() => {});
  return result;
}

export async function connect(user: Owner, bearer: string, offline = false) {
  const { id, role_enum, Idagence, Idsuccursale } = user;
  const owner = { id, role_enum, Idagence, Idsuccursale };
  const epoch = ++generation;
  token = bearer;
  set(empty(),true);
  await serial(async () => {
    if (generation !== epoch) return;
    const data = await read<Data & { server: string }>(scope(owner));
    if (data && data.server !== server) throw new Error('Serveur différent de la session enregistrée.');
    const now = Date.now();
    if (!offline) await SecureStore.setItemAsync(identity, JSON.stringify({ owner, server, at: now, session: sessionId(bearer) }));
    if (generation !== epoch) return;
    const copies = (data?.copies ?? []).filter(c => now >= c.saved && now - c.saved < 86400000);
    if (data && copies.length !== data.copies.length) await write(scope(owner), { ...data, copies });
    if (generation !== epoch) return;
    set({ owner, offline, copies, operations: data?.operations ?? [], last: data?.last });
  });
}

export function disconnect() {
  generation++;
  token = '';
  set(empty(), true);
  return serial(() => SecureStore.deleteItemAsync(identity));
}

export async function restoreBook(bearer: string) {
  const raw = await SecureStore.getItemAsync(identity);
  if (!raw) return;
  const saved = JSON.parse(raw);
  if (saved.server !== server || saved.session !== sessionId(bearer) || Date.now() - saved.at >= 86400000 || saved.at > Date.now()) return;
  await connect(saved.owner, bearer, true);
}

function update(edit: (data: Data) => Partial<Data>, epoch = generation) {
  return serial(async () => {
    const { owner, copies, operations, last } = state();
    if (!owner || generation !== epoch) throw new Error('Session hors connexion indisponible.');
    const data = { copies, operations, last };
    const next = { ...data, ...edit(data) };
    await write(scope(owner), { ...next, server });
    if (generation === epoch) set(next);
  });
}

export function snapshot(trip: CourseDetail): Copy {
  return {
    id: trip.Idcource, name: trip.nomCourse, route: trip.AdresseDepart + ' → ' + trip.AdresseArrive,
    status: trip.statut_enum, saved: Date.now(), departure: trip.departureTime,
    depart: trip.depart_signale_le, arrivee: trip.arrivee_signale_le,
    passengers: trip.passagers?.filter(p => !p.annule_le).map(p =>
      [p.nomPassager, p.sieges?.length ? 'Places ' + p.sieges.join(', ') : p.nombre_sieges + ' place(s)'].join(' · ')),
    parcels: trip.colis?.map(p => p.CodeColis + ' · ' + p.statut_enum.replace(/_/g, ' ')),
  };
}

export function saveTrip(trip: CourseDetail, viewer = state().owner) {
  if (!viewer || viewer !== state().owner || (viewer.role_enum !== 'superAdmin' && Number(trip.Idagence) !== Number(viewer.Idagence))) {
    throw new Error('Session différente de celle du téléchargement.');
  }
  const copy = snapshot(trip);
  if (viewer.role_enum === 'chauffeur') {
    delete copy.passengers;
    delete copy.parcels;
  }
  return update(({ copies }) => {
    const others = copies.filter(c => c.id !== copy.id && Date.now() - c.saved < 86400000);
    if (others.length >= 15) throw new Error('Retirez une course téléchargée avant d’en ajouter une autre.');
    return { copies: [copy, ...others] };
  });
}

export const removeTrip = (id: number) => update(d => ({ copies: d.copies.filter(c => c.id !== id) }));
export const discard = (key: string) => update(d => ({ operations: d.operations.filter(op => op.key !== key) }));
// Only the existing journal can replay writes. Keep sales and creations interactive.
export function installOfflineGuard() {
  const id = apiClient.interceptors.request.use(config => {
    if (!state().offline || !state().owner || config.method?.toLowerCase() === 'get') return config;
    const path = config.url?.split('?')[0] ?? '';
    if (/^\/(courses|colis|passagers)(\/|$)/.test(path) && !/^\/courses\/\d+\/signaler$/.test(path)) {
      throw new Error('Hors connexion. Aucun envoi effectué. Gardez le formulaire ouvert et réessayez après reconnexion.');
    }
    return config;
  });
  return () => apiClient.interceptors.request.eject(id);
}

export function unavailable(e: unknown) {
  return axios.isAxiosError(e) && !axios.isCancel(e) && (!e.response || [502,503,504].includes(e.response.status));
}

function enqueue(op: Operation) {
  return update(({ operations }) => {
    if (operations.some(row => row.key === op.key)) throw new Error('Cette opération figure déjà dans le suivi hors connexion.');
    if (operations.length >= 50) throw new Error('Synchronisez les opérations en attente avant de continuer.');
    return { operations: [...operations, op] };
  });
}

export function signal(trip: number, step: Step) {
  if (state().owner?.role_enum !== 'chauffeur') throw new Error('Action réservée au chauffeur.');
  return submit({ kind: 'signal', trip, step, key: 'signal-' + trip + '-' + step, at: new Date().toISOString() });
}

export function expense(body: CreateDepenseRequest) {
  return submit({ kind: 'expense', body, key: body.reference_saisie, at: new Date().toISOString() });
}

async function submit(op: Operation) {
  const epoch = generation;
  await enqueue(op);
  if (epoch !== generation) throw new Error('Session interrompue. Vérifiez le suivi avant de réessayer.');
  let approval=false;
  if (generation === epoch && !state().offline) await synchronize(undefined,key=>{if(key===op.key) approval=true;});
  if (epoch !== generation) throw new Error('Session interrompue. Vérifiez le suivi avant de réessayer.');
  const pending = state().operations.find(row => row.key === op.key);
  return pending?.error ? 'rejected' : pending ? 'queued' : approval ? 'approval' : 'sent';
}

export async function synchronize(retry?: string, onApproval?:(key:string)=>void) {
  const { owner, busy } = state();
  if (!owner || !token || busy) return;
  const epoch = generation;
  const headers = { Authorization: 'Bearer ' + token };
  let verified = false;
  set({ busy: true, issue: undefined });
  try {
    const me = (await apiClient.get<User>('/me', { headers, timeout: 7000 })).data;
    if (generation !== epoch) return;
    if (scope(me) !== scope(owner)) {
      await disconnect();
      set({ issue: 'Affectation modifiée. Reconnectez-vous avant de synchroniser.' });
      return;
    }
    verified = true;
    set({ offline: false });
    for (const row of state().operations) {
      if (generation !== epoch) return;
      if (row.error && retry !== row.key) continue;
      try {
        if (row.kind === 'expense') {
          const response=await apiClient.post('/depenses', row.body, { headers });
          if (response?.status===202 && generation===epoch) onApproval?.(row.key);
        }
        else await apiClient.post('/courses/' + row.trip + '/signaler', {
          etape: row.step, signale_le: row.at, reference_mobile: row.key + '-' + row.at,
        }, { headers });
      } catch (e) {
        if (generation !== epoch) return;
        if (!axios.isAxiosError(e) || !e.response || e.response.status >= 500 || [401,408,429].includes(e.response.status)) throw e;
        await update(d => ({ operations: d.operations.map(op => op.key === row.key ? { ...op, error: e.message } : op) }),epoch);
        continue;
      }
      await update(d => ({
        operations: d.operations.filter(op => op.key !== row.key),
        copies: row.kind === 'signal' ? d.copies.map(c => c.id === row.trip ? { ...c, [row.step]: row.at } : c) : d.copies,
        last: Date.now(),
      }), epoch);
    }
  } catch (e) {
    if (generation !== epoch) return;
    if (!verified && axios.isAxiosError(e) && [401,403].includes(e.response?.status ?? 0)) {
      await disconnect();
      set({ issue: 'Accès expiré. Reconnectez-vous.' });
    } else if (unavailable(e)) set({ offline: true });
    else set({ issue: e instanceof Error ? e.message : 'Synchronisation impossible.' });
  } finally {
    if (generation === epoch) set({ busy: false });
  }
}
