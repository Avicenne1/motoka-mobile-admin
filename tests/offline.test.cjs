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
