const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { secure } = require('./native-runtime.cjs');
const { AxiosError } = require('axios');
const { apiClient } = require('../src/api/client');
const journal = require('../src/offline/journal');
const { read, write } = require('../src/offline/storage');
const secureStore = require('expo-secure-store');
const user = { id: 5, Idagence: 7, Idsuccursale: 2, role_enum: 'chauffeur' };
const state = journal.useJournal.getState;
const bearer = '11|test';
const trip = { Idcource: 16, Idagence: 7, nomCourse: 'Nord', AdresseDepart: 'Beni', AdresseArrive: 'Goma', statut_enum: 'en_attente' };
const body = { Idagence: 7, Idcource: 16, Montant: '1000', Libelle: 'Route', reference_saisie: 'ref-001' };
const network = config => { throw new AxiosError('Network Error','ERR_NETWORK',config); };
const ok = (config, data = user) => ({ config, data, status: 200, headers: {} });
afterEach(async () => { await journal.disconnect(); secure.clear(); });

test('copie limitée aux données lisibles, restauration et isolation par compte', async () => {
  const admin = { ...user, role_enum: 'adminAgence' };
  await journal.connect(admin, bearer);
  await journal.saveTrip({ ...trip, passagers: [
    { nomPassager:'Aline', telephone:'secret', billet:'secret', sieges:[3] },
    { nomPassager:'Annulé', annule_le: 'hier' },
  ], colis:[{ CodeColis:'P12', statut_enum:'en_transit', otp:'secret' }], transactions:[{ montant:'secret' }] });
  assert.deepEqual(state().copies[0].passengers, ['Aline · Places 3']);
  assert.deepEqual(state().copies[0].parcels, ['P12 · en transit']);
  assert.ok(!JSON.stringify([...secure.values()]).includes('secret'));
  await journal.restoreBook(bearer);
  assert.equal(state().offline, true);
  assert.equal(state().copies.length, 1);
  await journal.connect(user, bearer);
  assert.equal(state().copies.length, 0);
  await journal.disconnect();
  await journal.restoreBook(bearer);
  assert.equal(state().owner, undefined);
});

test('rupture après envoi, redémarrage, rejeu avec la même référence et la même heure', async () => {
  const writes = [];
  await journal.connect(user,bearer);
  await journal.saveTrip(trip);
  apiClient.defaults.adapter = async config => {
    if (config.url === '/me') return ok(config);
    writes.push(JSON.parse(config.data));
    return network(config);
  };
  assert.equal(await journal.signal(16,'depart'), 'queued');
  await assert.rejects(journal.signal(16,'depart'), /déjà/);
  assert.equal(await journal.expense(body), 'queued');
  await journal.restoreBook(bearer);
  assert.equal(state().operations.length,2);
  apiClient.defaults.adapter = async config => {
    if (config.url !== '/me') writes.push(JSON.parse(config.data));
    return ok(config);
  };
  await Promise.all([journal.synchronize(),journal.synchronize()]);
  assert.equal(writes.length,3);
  assert.deepEqual(writes[0],writes[1]);
  assert.equal(writes[2].reference_saisie, body.reference_saisie);
  assert.equal(state().operations.length,0);
  assert.equal(state().copies[0].depart, writes[0].signale_le);
  await journal.connect(user,bearer);
  assert.equal(state().operations.length,0);
});

test('un refus métier est conservé sans boucle de renvoi', async () => {
  let attempts = 0;
  await journal.connect(user,bearer);
  apiClient.defaults.adapter = async config => {
    if (config.url === '/me') return ok(config);
    attempts++;
    throw new AxiosError('conflict','ERR_BAD_REQUEST',config,null,{ status:409, data:{message:'Caisse fermée'} });
  };
  assert.equal(await journal.expense(body),'rejected');
  await journal.synchronize();
  assert.equal(attempts,1);
  assert.equal(state().operations[0].error,'Caisse fermée');
  await journal.synchronize(body.reference_saisie);
  assert.equal(attempts,2);
  await journal.discard(body.reference_saisie);
  assert.equal(state().operations.length,0);
});

test('aucune écriture si le serveur a changé la succursale du compte', async () => {
  await journal.connect(user,bearer,true);
  await journal.expense(body);
  let writes = 0;
  apiClient.defaults.adapter = async config => {
    if (config.method === 'post') writes++;
    return ok(config, { ...user, Idsuccursale: 9 });
  };
  await journal.synchronize();
  assert.equal(writes,0);
  assert.equal(state().owner,undefined);
  await journal.connect(user,bearer);
  assert.equal(state().operations.length,1);
});

test('une interruption en cours de sauvegarde préserve la version précédente', async () => {
  const prev = secureStore.setItemAsync;
  await write('test', { name: 'Goma' });
  let calls = 0;
  try {
    secureStore.setItemAsync = async (k,v) => {
      if (++calls === 2) throw new Error('Panne');
      await prev(k,v);
    };
    await assert.rejects(write('test',{ name:'Beni'.repeat(400) }), /Panne/);
  } finally { secureStore.setItemAsync = prev; }
  assert.deepEqual(await read('test'),{ name:'Goma' });
});

test('les copies du chauffeur excluent les listes, expirent et restent liées à sa session', async () => {
  const now = Date.now;
  try {
    await journal.connect(user,bearer);
    await journal.saveTrip({ ...trip, passagers: [], colis: [] });
    assert.equal(state().copies[0].passengers, undefined);
    assert.equal(state().copies[0].parcels, undefined);
    await journal.connect({ ...user, id: 77 },'12|second');
    await journal.restoreBook(bearer);
    assert.equal(state().owner.id,77);
    Date.now = () => now() + 86400001;
    await journal.connect(user,bearer);
    assert.equal(state().copies.length,0);
  } finally { Date.now = now; }
});

test('coupure : aucune création ou vente différée, reprise après vérification du compte', async () => {
  const remove = journal.installOfflineGuard();
  const original = apiClient.defaults.adapter;
  try {
    await journal.connect(user, bearer);
    apiClient.defaults.adapter = network;
    await journal.synchronize();
    assert.equal(state().offline, true);
    const sent = [];
    apiClient.defaults.adapter = async config => { sent.push(config.url); return ok(config); };
    for (const url of ['/courses','/colis','/passagers/12/reglements','/colis/10/reglements']) {
      await assert.rejects(apiClient.post(url,{}), /Aucun envoi/);
    }
    assert.equal(state().operations.length, 0);
    assert.deepEqual(sent, []);
    await journal.synchronize();
    assert.equal(state().offline, false);
    assert.deepEqual(sent, ['/me']);
    await apiClient.post('/courses', {});
    assert.deepEqual(sent, ['/me','/courses']);
  } finally {
    remove();
    apiClient.defaults.adapter = original;
  }
});

const { draftKey, saveDraft, loadDraft, clearDraft } = require('../src/offline/drafts');
test('brouillons isolés par serveur, agent, rôle, agence, succursale et course', async () => {
  const args = ['https://beni/api', 5, 'adminAgence', 7, 2, 'parcel.trip.16'];
  const key = draftKey(...args);
  const data = { sender: 'Éric', reference: 'same-ref', description: '📦'.repeat(600), deposit: '50' };
  await saveDraft(key, data);
  assert.deepEqual((await loadDraft(key)).value, data);
  for (const [index, other] of ['https://goma/api',6,'dispatcher',8,3,'parcel.trip.17'].entries()) {
    const changed = [...args];
    changed[index] = other;
    assert.equal(await loadDraft(draftKey(...changed)), null);
  }
  await Promise.all([saveDraft(key,{sender:'A'}),saveDraft(key,{sender:'B'}),clearDraft(key)]);
  assert.equal(await loadDraft(key), null);
  assert.ok(![...secure.values()].some(value => value.includes('same-ref')));
});

test('une écriture interrompue conserve la dernière saisie complète', async () => {
  const key = draftKey('localhost',1,'superAdmin',0,0,'course');
  const first = { creationRef:'abc', formData:{nomCourse:'Beni'} };
  await saveDraft(key,first);
  const original = secureStore.setItemAsync;
  try {
    secureStore.setItemAsync = (k,v) => k === key ? Promise.reject(new Error('stockage plein')) : original(k,v);
    await assert.rejects(saveDraft(key,{creationRef:'abc',formData:{nomCourse:'Goma'}}),/stockage plein/);
  } finally { secureStore.setItemAsync = original; }
  assert.deepEqual((await loadDraft(key)).value, first);
});

test('centre : brouillons triés, dédoublonnés, isolés et retirés après confirmation', async () => {
  const {listDrafts} = require('../src/offline/drafts');
  const prefix = draftKey('localhost',1,'adminAgence',7,0,'');
  const other = draftKey('localhost',2,'adminAgence',7,0,'');
  await saveDraft(prefix+'parcel.trip.17',{reference:'private'});
  await saveDraft(prefix+'parcel.trip.17',{reference:'updated'});
  await saveDraft(other+'parcel.trip.88',{});
  await saveDraft(prefix+'parcel',{});
  await saveDraft(prefix+'course',{});
  const {entries,incomplete} = await listDrafts(prefix);
  assert.equal(incomplete,false);
  assert.equal(entries.length,3);
  assert.equal(entries.find(e=>e.trip)?.trip,17);
  assert.ok(entries.every((e,i)=>!i || e.at<=entries[i-1].at));
  assert.ok(!JSON.stringify(entries).includes('updated'));
  await clearDraft(prefix+'parcel.trip.17');
  assert.equal((await listDrafts(prefix)).entries.length,2);
  assert.equal((await listDrafts(other)).entries[0].trip,88);
});

test('centre : indexation des anciens colis ouverts et lecture partielle', async () => {
  const {listDrafts} = require('../src/offline/drafts');
  const prefix = draftKey('localhost',1,'adminAgence',7,0,'');
  await write(prefix+'parcel.trip.25',{at:1,value:{reference:'old'}});
  await loadDraft(prefix+'parcel.trip.25');
  secure.set(prefix+'course','broken');
  const result = await listDrafts(prefix);
  assert.equal(result.incomplete,true);
  assert.equal(result.entries[0].trip,25);
});
