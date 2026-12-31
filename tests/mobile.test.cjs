// Run with node --test tests/mobile.test.cjs. Only native storage and HTTP are simulated.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { AxiosError } = require('axios');
const { legacy, secure } = require('./native-runtime.cjs');

const { apiClient } = require('../src/api/client');
const { useAuthStore: store } = require('../src/stores/authStore');
const { can } = require('../src/navigation/access');
const { pageOf, resource } = require('../src/api/response');
const { handleApiError } = require('../src/utils/apiError');

test('Laravel pagination and records', () => {
  const page = { data: [1], last_page: 3, current_page: 2, total: 30, per_page: 10 };
  for (const body of [page, { data: page }, { data: [1], meta: page }]) {
    assert.equal(pageOf(body).total, 30);
    assert.equal(pageOf(body).current_page, 2);
    assert.deepEqual(pageOf(body).data, [1]);
  }
  assert.equal(pageOf({ data: [1, 2] }).total, 2);
  assert.equal(resource({ data: { id: 2 } }).id, 2);
  assert.deepEqual(pageOf('\ufeff{"data":{"data":[1],"total":2}}').data,[1]);
  assert.equal(pageOf('[1,2]').total,2);
  assert.throws(() => pageOf('<html>'));
  assert.throws(() => pageOf({ success: false }));
});

test('access rules', () => {
  for (const role of ['superAdmin', 'adminAgence', 'adminSuccursale', 'dispatcher', 'chauffeur']) {
    assert.ok(can(role, 'More'));
    assert.equal(can(role, 'Agences'), role === 'superAdmin');
    assert.equal(can(role, 'Chauffeurs'), ['superAdmin', 'adminAgence', 'adminSuccursale'].includes(role));
  }
  assert.equal(can(null, 'Dashboard'), false);
});

test('restoration, outage, expiry, stale response, login and offline logout', async () => {
  const user = { id: 1, role_enum: 'adminAgence' };
  const calls = [];
  let status = 0;
  apiClient.defaults.adapter = async config => {
    calls.push(config.url);
    if (!status) throw new AxiosError('offline', 'ERR_NETWORK', config);
    if (status !== 200) throw new AxiosError('error', null, config, null, { status, data: {} });
    if (config.url === '/me') assert.equal(config.headers.Authorization, 'Bearer old');
    return { data: config.url === '/login' ? { user, token: 'new' } : user, status, config };
  };
  const state = store.getState;
  legacy.set('auth_token', 'old');
  await state().restoreSession();
  assert.ok(state().restoreError);
  assert.equal(secure.get('auth_token'), 'old');
  assert.equal(legacy.size, 0);
  status = 200;
  await state().restoreSession();
  assert.equal(state().role, 'adminAgence');
  status = 401;
  await assert.rejects(apiClient.get('/courses'));
  assert.equal(state().isAuthenticated, false);
  assert.equal(secure.size, 0);
  assert.ok(!calls.includes('/logout'));
  status = 200;
  await state().login('demo@example.org', 'test');
  status = 401;
  await assert.rejects(apiClient.get('/courses', { headers: { Authorization: 'Bearer old' } }));
  assert.ok(state().isAuthenticated);
  status = 0;
  await state().logout();
  assert.equal(secure.size, 0);
  assert.equal(state().token, null);
  assert.equal(calls.filter(x => x === '/logout').length, 1);
});

test('validation message and server error', () => {
  const failure = status => new AxiosError('error', null, null, null, {
    status, data: { errors: { email: ['Email invalide'] }, message: 'internal' },
  });
  assert.equal(handleApiError(failure(422)), 'Email invalide');
  assert.doesNotMatch(handleApiError(failure(500)), /internal/);
});

test('agency filters, response envelopes and admin assignment', async () => {
  const { agencesApi } = require('../src/api/agences');
  const original = apiClient.defaults.adapter;
  const calls = [];
  const agency = { Idagence: 7, nom: 'Beni' };
  apiClient.defaults.adapter = async config => {
    calls.push(config);
    const data = config.method === 'get' ? { data: [agency], total: 11, current_page: 2, last_page: 2 } : { agence: agency };
    return { data, status: 200, config };
  };
  try {
    const result = await agencesApi.getAll(2, 'actif', 'Beni', 'business');
    assert.equal(result.current_page, 2);
    assert.deepEqual(calls[0].params, { page: 2, statut_enum: 'actif', q: 'Beni', plan_enum: 'business' });
    assert.equal((await agencesApi.create({ nom: 'Beni' })).Idagence, 7);
    await agencesApi.updateStatus(7, 'suspendu');
    assert.equal(calls[2].url, '/agences/7');
    assert.equal(JSON.parse(calls[2].data).statut_enum, 'suspendu');
    await agencesApi.createAdminAgence({ Idagence: 7 });
    assert.equal(calls[3].url, '/admin/users/admin-agence');
    assert.equal(JSON.parse(calls[3].data).Idagence, 7);
    await agencesApi.delete(7);
    assert.equal(calls[4].method, 'delete');
  } finally {
    apiClient.defaults.adapter = original;
  }
});

test('subscription access and renewal request', async () => {
  const { subscriptions } = require('../src/api/abonnements');
  assert.equal(can('adminAgence', 'Abonnements'), true);
  assert.equal(can('superAdmin', 'Abonnements'), true);
  assert.ok(can('adminSuccursale', 'Abonnements'));
  for (const role of ['dispatcher', 'chauffeur']) assert.equal(can(role, 'Abonnements'), false);
  const previous = apiClient.defaults.adapter;
  const calls = [];
  apiClient.defaults.adapter = async config => {
    calls.push(config);
    return { data: { expiration: '2030-01-31' }, status: 200, config };
  };
  try {
    const current = { agence: { Idagence: 7 }, expiration: null,
      plan: { slug: 'starter', prix_mensuel: '49000.00', prix_annuel: '500000.00' } };
    await subscriptions.renew(current, 'annuel');
    assert.equal(calls[0].url, '/agences/7/renouveler');
    assert.deepEqual(JSON.parse(calls[0].data), { periode: 'annuel', expiration: null, plan: 'starter', tarif: '500000.00' });
    await subscriptions.change(7, 'business');
    assert.equal(calls[1].url, '/agences/7/update-plan');
    assert.deepEqual(JSON.parse(calls[1].data), { plan_enum: 'business' });
  } finally {
    apiClient.defaults.adapter = previous;
  }
});

test('branch permissions, search, creation and manager removal', async () => {
  const { succursalesApi } = require('../src/api/succursales');
  assert.ok(can('adminSuccursale', 'Succursales'));
  assert.equal(can('adminSuccursale', 'SuccursaleForm'), false);
  assert.ok(can('adminAgence', 'SuccursaleForm'));
  const previous = apiClient.defaults.adapter;
  const calls = [];
  apiClient.defaults.adapter = async config => {
    calls.push(config);
    return { data: { data: [], current_page: 2, last_page: 2, total: 16 }, status: 200, config };
  };
  try {
    assert.equal((await succursalesApi.getAll(2, 9, 'Beni')).total, 16);
    assert.deepEqual(calls[0].params, { page: 2, Idagence: 9, q: 'Beni' });
    await succursalesApi.managers(9, 5);
    assert.equal(calls[1].url, '/succursales/responsables');
    assert.deepEqual(calls[1].params, { Idagence: 9, Idsuccursale: 5 });
    const fields = { Idagence: 9, Idmanager: 3, nom: 'Centre', ville: 'Beni', adresse: 'Rue A', telephone: '123456789' };
    await succursalesApi.create(fields);
    assert.deepEqual(JSON.parse(calls[2].data), fields);
    await succursalesApi.update(5, { Idmanager: null });
    assert.equal(calls[3].url, '/succursales/5');
    assert.deepEqual(JSON.parse(calls[3].data), { Idmanager: null });
  } finally {
    apiClient.defaults.adapter = previous;
  }
});

test('staff routes, filters, status and profile password contract', async () => {
  const { usersApi } = require('../src/api/users');
  assert.ok(can('adminAgence', 'Users') && can('superAdmin', 'Users'));
  for (const role of ['dispatcher', 'chauffeur']) assert.equal(can(role, 'Users'), false);
  const calls = [];
  const original = apiClient.defaults.adapter;
  apiClient.defaults.adapter = async config => {
    calls.push(config);
    return { data: { user: { id: 3 }, data: [], total: 0 }, status: 200, config };
  };
  try {
    const fields = { name: 'Demo', Idagence: 12, Idsuccursale: 9 };
    for (const [role, path] of [['dispatcher', 'dispatcher'], ['adminAgence', 'admin-agence'], ['adminSuccursale', 'admin-succursale']]) {
      assert.equal((await usersApi.save(undefined, role, fields)).id, 3);
      assert.equal(calls.at(-1).url, '/admin/users/' + path);
    }
    await usersApi.list(2, { est_actif: 0, Idagence: 12 });
    assert.deepEqual(calls.at(-1).params, { page: 2, est_actif: 0, Idagence: 12 });
    await usersApi.save(3, 'dispatcher', fields);
    assert.equal(calls.at(-1).method, 'put');
    assert.equal(calls.at(-1).url, '/admin/users/3');
    await usersApi.setActive(3, false);
    assert.deepEqual(JSON.parse(calls.at(-1).data), { est_actif: false });
    await usersApi.changePassword('current', 'replacement', 'replacement');
    assert.equal(calls.at(-1).url, '/user/change-password');
    assert.equal(JSON.parse(calls.at(-1).data).new_password_confirmation, 'replacement');
    await usersApi.remove(3);
    assert.equal(calls.at(-1).method, 'delete');
  } finally {
    apiClient.defaults.adapter = original;
  }
});

test('Dossier par compte et affectation par identifiant chauffeur', async () => {
  const { chauffeursApi } = require('../src/api/chauffeurs');
  const { coursesApi } = require('../src/api/courses');
  assert.ok(can('chauffeur', 'DriverProfile'));
  assert.equal(can('dispatcher', 'DriverProfile'), false);
  const previous = apiClient.defaults.adapter;
  const calls = [];
  apiClient.defaults.adapter = async config => {
    calls.push([config.method, config.url]);
    let data = { data: [] };
    if (config.url === '/chauffeurs/disponibles') {
      const { page, Idagence, Idsuccursale } = config.params;
      assert.equal(Idagence, 3);
      assert.equal(Idsuccursale, 4);
      data = { current_page: page, last_page: 2, data: [{ Idchauffeur: page + 10 }] };
    }
    if (config.url === '/courses/6') assert.deepEqual(JSON.parse(config.data), { Idchauffeur: 12 });
    return { data, status: 200, statusText: 'OK', headers: {}, config };
  };
  try {
    await chauffeursApi.update(97, { numeroPermis: 'ABC123', DateValidite: '2030-12-31' });
    await chauffeursApi.getCourses(97);
    await chauffeursApi.getSalaires(97);
    await chauffeursApi.saveMine(false, { numeroPermis: 'ABC123' });
    await chauffeursApi.saveMine(true, { telephone: '12345678' });
    const options = await chauffeursApi.available(3, 4);
    await coursesApi.assignChauffeur(6, options[1].Idchauffeur);
    assert.deepEqual(calls, [
      ['put', '/admin/chauffeurs/97'], ['get', '/admin/chauffeurs/97/courses'],
      ['get', '/admin/chauffeurs/97/salaires'], ['post', '/chauffeur/complete-profile'],
      ['put', '/chauffeur/profile'], ['get', '/chauffeurs/disponibles'],
      ['get', '/chauffeurs/disponibles'], ['put', '/courses/6'],
    ]);
  } finally {
    apiClient.defaults.adapter = previous;
  }
});

test('Parc, disponibilité par agence et succursale, historiques et modification', async () => {
  const { vehiculesApi } = require('../src/api/vehicules');
  assert.ok(can('dispatcher', 'Vehicules'));
  assert.equal(can('dispatcher', 'VehiculeForm'), false);
  const original = apiClient.defaults.adapter;
  const calls = [];
  apiClient.defaults.adapter = async config => {
    calls.push(config.url);
    const item = { id: 7, agence_id: 3, succursale_id: 4 };
    if (config.url === '/vehicules/disponibles') assert.deepEqual(config.params, { Idagence: 3, Idsuccursale: 4 });
    if (config.url === '/vehicules') assert.deepEqual(config.params, { page: 2, statut_enum: 'maintenance', q: 'AB' });
    const data = config.method === 'put' ? { data: item } : { data: [item], meta: { current_page: 2, last_page: 3 } };
    return { data, status: 200, statusText: 'OK', headers: {}, config };
  };
  try {
    assert.equal((await vehiculesApi.getAll(2, 'maintenance', 'AB')).last_page, 3);
    assert.equal((await vehiculesApi.getDisponibles(3, 4))[0].id, 7);
    assert.equal((await vehiculesApi.update(7, { Idsuccursale: 4 })).succursale_id, 4);
    await vehiculesApi.getMaintenances(7);
    await vehiculesApi.getAlertes(7);
    assert.deepEqual(calls, ['/vehicules', '/vehicules/disponibles', '/vehicules/7', '/vehicules/7/maintenances', '/vehicules/7/alertes']);
  } finally {
    apiClient.defaults.adapter = original;
  }
});

test('Entretien, montant décimal et référence de nouvelle tentative', async () => {
  const { vehiculesApi } = require('../src/api/vehicules');
  const original = apiClient.defaults.adapter;
  const input = { reference: 'abc', Date_maintenance: '2026-12-12', Kilometrage: 4200,
    Type_Enum: 'pneus', CoutMaintenance: '200.25', prochain_km: 8700 };
  apiClient.defaults.adapter = async config => {
    assert.equal(config.method, 'post');
    assert.equal(config.url, '/vehicules/7/maintenances');
    assert.deepEqual(JSON.parse(config.data), input);
    return { data: { data: { IdMaintenance: 5, depense: { IdDepense: 9 } } },
      status: 201, statusText: 'Created', headers: {}, config };
  };
  try {
    assert.equal((await vehiculesApi.recordMaintenance(7, input)).depense.IdDepense, 9);
  } finally {
    apiClient.defaults.adapter = original;
  }
});

test('Course avec client, trajet, tarif et clôture confirmée', async () => {
  const { coursesApi } = require('../src/api/courses');
  const original = apiClient.defaults.adapter;
  const trip = { Idagence: 3, Idchauffeur: 45, Idclient: 9, nomCourse: 'Trajet', type_course: 'passager',
    AdresseDepart: 'A', AdresseArrive: 'B', LatitudeDepart: -11.665, LongitudeDepart: 27.4,
    LatitudeArrivee: -11.64, LongitudeArrive: 27.47, Distance_Km: 8, PrixEstime: 2000, passengers: 2 };
  const close = { statut_enum: 'termine', mode_paiement: 'm_pesa', part_confirmee: 2000 };
  const calls = [];
  apiClient.defaults.adapter = async config => {
    calls.push([config.method, config.url]);
    if (config.method === 'get') assert.equal(config.params.Idagence, 3);
    else assert.deepEqual(JSON.parse(config.data), config.method === 'post' ? trip : close);
    const data = config.method === 'get' ? [{ Idclient: 9 }] : { Idcource: 17 };
    return { data: { data }, status: 200, statusText: 'OK', headers: {}, config };
  };
  try {
    assert.equal((await coursesApi.clients(3))[0].Idclient, 9);
    assert.equal((await coursesApi.create(trip)).Idcource, 17);
    await coursesApi.update(17, close);
    assert.deepEqual(calls, [['get', '/courses/clients'], ['post', '/courses'], ['put', '/courses/17']]);
  } finally {
    apiClient.defaults.adapter = original;
  }
});

test('Itinéraires paginés et gestion selon le rôle', async () => {
  const { itinerariesApi } = require('../src/api/itineraries');
  assert.ok(can('adminSuccursale', 'Itineraries'));
  assert.ok(can('adminAgence', 'ItineraryForm'));
  assert.equal(can('dispatcher', 'ItineraryForm'), false);
  assert.equal(can('chauffeur', 'Itineraries'), false);
  const previous = apiClient.defaults.adapter;
  const calls = [];
  apiClient.defaults.adapter = async config => {
    calls.push([config.method, config.url]);
    const page = config.params?.page;
    if (page) assert.deepEqual(config.params, { page, Idagence: 2, Idsuccursale: 3 });
    const item = { Iditinerary: page || 1, prix_base_passager: '150.00' };
    const data = page ? { data: [item], last_page: 2, current_page: page } : item;
    return { data: { success: true, data }, status: 200, statusText: 'OK', headers: {}, config };
  };
  try {
    const options = await itinerariesApi.options(2, 3);
    assert.deepEqual(options.map(item => item.Iditinerary), [1, 2]);
    assert.equal((await itinerariesApi.update(1, { prix_base_passager: 150 })).prix_base_passager, '150.00');
    await itinerariesApi.delete(1);
    assert.deepEqual(calls.slice(-2), [['put', '/itineraries/1'], ['delete', '/itineraries/1']]);
  } finally {
    apiClient.defaults.adapter = previous;
  }
});

test('Billetterie, places et montants au centime près', async () => {
  const { ticketSummary, ticketText } = require('../src/screens/courses/tickets');
  const { passagersApi } = require('../src/api/passagers');
  const row = { Idpassager: 6, billet: 'MTK-TEST', nomPassager: 'Alice', telephone: '9999999',
    nombre_sieges: 3, tarif_unitaire: '14.10', devise: 'CDF' };
  const trip = { Idcource: 8, nomCourse: 'Trajet', AdresseDepart: 'A', AdresseArrive: 'B',
    capacite_sieges: 5, statut_enum: 'en_attente', passagers: [row, { ...row, annule_le: '2026-12-01' }] };
  assert.deepEqual(ticketSummary(trip), { seats: 3, remaining: 2, issuedSeats: 3, total: 42.3, allIssued: true });
  assert.match(ticketText(trip, row), /42.30 CDF/);
  const planned = ticketText({ ...trip, arrivalTime: '2026-12-23T10:00:00Z' }, { ...row, sieges: [2,3,4] });
  assert.match(planned, /Arrivée prévue/);
  assert.match(planned, /Sièges · 2, 3, 4/);
  assert.ok(!ticketText(trip, row).includes(row.telephone));
  assert.equal(ticketText(trip, trip.passagers[1]), '');
  assert.equal(ticketText({ ...trip, statut_enum: 'annulee' }, row), '');
  const previous = apiClient.defaults.adapter;
  const calls = [];
  apiClient.defaults.adapter = async config => {
    calls.push([config.method, config.url]);
    return { data: { data: row }, status: 200, statusText: 'OK', headers: {}, config };
  };
  try {
    await passagersApi.create({ nomPassager: 'Alice', Idcource: 8, tarif_unitaire: 14.1, nombre_sieges: 3, devise: 'CDF' });
    await passagersApi.update(6, { nombre_sieges: 2 });
    assert.equal((await passagersApi.issue(6)).billet, row.billet);
    await passagersApi.board(8, row.billet);
    await passagersApi.delete(6);
    assert.deepEqual(calls, [['post', '/passagers'], ['put', '/passagers/6'], ['post', '/passagers/6/billet'], ['post', '/courses/8/embarquement'], ['delete', '/passagers/6']]);
  } finally {
    apiClient.defaults.adapter = previous;
  }
});

test('Colis, filtres, prix au kilo et confirmation de remise', async () => {
  const { colisApi } = require('../src/api/colis');
  assert.ok(can('dispatcher', 'Parcels'));
  assert.equal(can('dispatcher', 'ParcelAdmin'), false);
  assert.equal(can('chauffeur', 'Parcels'), false);
  const previous = apiClient.defaults.adapter;
  const calls = [];
  apiClient.defaults.adapter = async config => {
    calls.push([config.method, config.url]);
    if (config.params) assert.equal(config.params.pour_course, 7);
    if (config.method === 'put') assert.deepEqual(JSON.parse(config.data), { statut_enum: 'livre', otp_saisi: '123456' });
    const item = { Idcolis: 3, CodeColis: 'TEST' };
    const data = config.method === 'get' ? { data: { data: [item], total: 1 } } : { data: item, otp: '123456' };
    return { data, status: 200, statusText: 'OK', headers: {}, config };
  };
  try {
    const result = await colisApi.create({ nomExpediteur: 'A', TelephoneExpedit: '123', nomDestinateur: 'B',
      reference: 'test', Idagence: 2, Poids: 3, tarif_kg: 120, methode_calcul_prix: 'poids', devise: 'CDF' });
    assert.equal(result.otp, '123456');
    assert.equal((await colisApi.getAll(1, 2, 'TEST', 'enregistre', 7)).data[0].Idcolis, 3);
    await colisApi.update(3, { statut_enum: 'livre', otp_saisi: result.otp });
    assert.equal(await colisApi.renew(3), '123456');
    assert.deepEqual(calls, [['post', '/colis'], ['get', '/colis'], ['put', '/colis/3'], ['post', '/colis/3/code']]);
  } finally {
    apiClient.defaults.adapter = previous;
  }
});

test('Bilan par devise, pagination, saisie et annulation financière', async () => {
  const { transactionsApi } = require('../src/api/transactions');
  const { depensesApi } = require('../src/api/depenses');
  assert.equal(can('chauffeur', 'Finance'), false);
  assert.equal(can('dispatcher', 'Finance'), false);
  assert.ok(can('adminSuccursale', 'Finance'));
  assert.equal(can('adminSuccursale', 'FinanceForm'), true);
  assert.ok(can('adminAgence', 'FinanceForm'));
  const previous = apiClient.defaults.adapter;
  const filters = { Idagence: 2, Idsuccursale: 4, du: '2026-01-01', au: '2026-02-01' };
  const calls = [];
  apiClient.defaults.adapter = async config => {
    calls.push([config.method, config.url]);
    let data;
    if (config.url === '/finances/rapport') {
      assert.deepEqual(config.params, filters);
      data = { CDF: { solde: 380 }, USD: { solde: -4.5 } };
    } else if (config.method === 'get') {
      assert.deepEqual(config.params, { ...filters, page: 2 });
      data = { data: [{ IdDepense: 7 }], current_page: 2, last_page: 3, total: 45 };
    } else {
      const payload = JSON.parse(config.data);
      if (config.url.endsWith('/annuler')) assert.equal(payload.motif_annulation, 'Erreur');
      else assert.equal(payload.reference_saisie, 'manual-1');
      data = { IdDepense: 7 };
    }
    return { data: { data }, status: 200, statusText: 'OK', headers: {}, config };
  };
  try {
    const report = await transactionsApi.report(filters);
    assert.equal(report.CDF.solde, 380);
    assert.equal(report.USD.solde, -4.5);
    assert.equal((await depensesApi.getAll(2, filters)).total, 45);
    assert.equal((await transactionsApi.getAll(2, filters)).last_page, 3);
    assert.equal((await depensesApi.create({ reference_saisie: 'manual-1', Montant: '4.50', devise: 'USD' })).IdDepense, 7);
    await depensesApi.cancel(7, 'Erreur');
    await transactionsApi.cancel(5, 'Erreur');
    assert.deepEqual(calls.slice(-2), [['post', '/depenses/7/annuler'], ['post', '/transactions-finances/5/annuler']]);
  } finally {
    apiClient.defaults.adapter = previous;
  }
});

test('monthly payroll and personal salary history', async () => {
  const { chauffeursApi } = require('../src/api/chauffeurs');
  assert.ok(can('chauffeur', 'MySalaries'));
  assert.equal(can('dispatcher', 'MySalaries'), false);
  const previous = apiClient.defaults.adapter;
  const calls = [];
  apiClient.defaults.adapter = async config => {
    calls.push([config.method, config.url, config.data && JSON.parse(config.data)]);
    return { status: 200, headers: {}, config, data: { data: config.method === 'get' ? [] : { IdSalaireChauffeur: 42, revision: 3 } } };
  };
  try {
    const input = { Mois: 9, Annee: 2026, Primes: '20', Deduction: '0' };
    const slip = await chauffeursApi.prepareSalary(7, input);
    await chauffeursApi.paySalary(7, slip, 'm_pesa');
    assert.deepEqual(await chauffeursApi.mySalaries(), []);
    assert.deepEqual(calls, [
      ['post', '/admin/chauffeurs/7/salaires', input],
      ['post', '/admin/chauffeurs/7/salaires/42/payer', { revision: 3, mode_paiement: 'm_pesa' }],
      ['get', '/chauffeur/salaires', undefined],
    ]);
  } finally {
    apiClient.defaults.adapter = previous;
  }
});

test('branch management, driver actions and course forms', async () => {
  const { coursesApi } = require('../src/api/courses');
  for (const key of ['CourseForm','Users','FinanceForm','Chauffeurs','VehiculeForm','ParcelAdmin','ItineraryForm']) {
    assert.ok(can('adminSuccursale', key));
    assert.equal(can('chauffeur', key), false);
  }
  assert.ok(can('chauffeur', 'Courses') && can('chauffeur', 'DriverExpense'));
  assert.equal(can('adminSuccursale', 'SuccursaleForm'), false);
  const old = apiClient.defaults.adapter;
  const calls = [];
  apiClient.defaults.adapter = async config => {
    calls.push([config.url, config.data && JSON.parse(config.data)]);
    return { status: 200, headers: {}, config, data: { data: { Idclient: 13 } } };
  };
  try {
    assert.equal((await coursesApi.createClient(1, 'Marie', '123')).Idclient, 13);
    await coursesApi.signal(4, 'depart');
    await coursesApi.signal(4, 'arrivee');
    assert.deepEqual(calls, [
      ['/courses/clients', { Idagence: 1, nomClient: 'Marie', telephoneClient: '123' }],
      ['/courses/4/signaler', { etape: 'depart' }],
      ['/courses/4/signaler', { etape: 'arrivee' }],
    ]);
  } finally { apiClient.defaults.adapter = old; }
});

test('Dashboard groups daily movements without losing cents or empty days', () => {
  const { periods } = require('../src/api/dashboard');
  for (const [size, width] of [[7, 1], [30, 3], [90, 10]]) {
    const days = Array.from({ length: size }, (_, i) => ({
      date: new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10),
      recettes: i < width ? 0.1 : 0, depenses: i === size - 1 ? 0.29 : 0,
    }));
    const groups = periods(days);
    assert.equal(groups.length, size / width);
    assert.equal(groups[0].income, width / 10);
    assert.equal(groups[0].to, days[width - 1].date);
    assert.equal(groups[1].income, 0);
    assert.equal(groups.at(-1).to, days.at(-1).date);
    assert.equal(groups.at(-1).costs, 0.29);
  }
});

test('Map keeps route order and guidance omits visited stops', () => {
  const { directions } = require('../src/screens/courses/directions');
  const line = { adresse_depart: 'A', adresse_arrivee: 'B',
    etapes: [{ adresse: 'Rue A & B', ville: 'Ville' }, { adresse: 'École', ville: 'Centre' }] };
  const preview = new URL(directions(line)).searchParams;
  assert.equal(preview.get('waypoints'), 'Rue A & B, Ville|École, Centre');
  const guide = new URL(directions(line, { passages: [{}], AdresseArrive: 'B' }, true)).searchParams;
  assert.equal(guide.get('waypoints'), 'École, Centre');
  assert.equal(guide.has('origin'), false);
  assert.equal(guide.get('destination'), 'B');
});


test('Fleet map is restricted to administrators', () => {
  for (const role of ['superAdmin', 'adminAgence', 'adminSuccursale']) assert.ok(can(role, 'Fleet'));
  for (const role of ['dispatcher', 'chauffeur']) assert.equal(can(role, 'Fleet'), false);
});

test('A group has independent tickets and a single fare total', () => {
  const { individual, manifest, currentTicket, ticketText, ticketSummary } = require('../src/screens/courses/tickets');
  const voyageurs = ['Alice','Sarah','Michel'].map((nom, i) => ({
    nom, siege: i+1, billet: 'MTK-' + i, embarque_le: i === 0 ? '2026-12-21' : null,
  }));
  const row = { Idpassager: 1, billet: 'MTK-0', nombre_sieges: 3, tarif_unitaire: 500, devise: 'CDF', voyageurs };
  const course = { statut_enum: 'en_attente', passagers: [row], capacite_sieges: 4 };
  assert.equal(manifest(course).present, 1);
  assert.equal(manifest(course).missing, 2);
  assert.equal(ticketSummary(course).total, 1500);
  assert.equal(currentTicket(course, individual(row, voyageurs[0])), undefined);
  const text = ticketText(course, currentTicket(course, individual(row, voyageurs[1])));
  assert.match(text, /Sarah/);
  assert.match(text, /MTK-1/);
  assert.match(text, /500.00 CDF/);
  assert.doesNotMatch(text, /Michel|MTK-0/);
  assert.equal(manifest({ ...course, statut_enum: 'annulee' }).missing, 0);
});

test('Ticket balances handle partial payments, decimals and receipt privacy', () => {
  const { balance, cents, receiptText } = require('../src/screens/courses/payments');
  const row = { Idcource: 4, Idpassager: 9, nombre_sieges: 2, tarif_unitaire: '500.20', tarif_paye: '600.35' };
  assert.equal(cents('0,07'), 7);
  assert.equal(cents('5.009'), 0);
  assert.equal(cents('-4'), 0);
  assert.deepEqual(balance(row), { paid: 60035, due: 40005 });
  assert.deepEqual(balance(row, { paye_centimes: 10015 }), { paid: 10015, due: 40005 });
  const text = receiptText({ id: 12, agent_id: 27, created_at: '2026-12-21', nature: 'paiement', mode: 'm_pesa',
    centimes: 10015, repartition: [{ billet: 'MTK-SECRET', siege: 4, centimes: 10015, solde_centimes: 40005 }] }, row);
  assert.match(text, /M-Pesa/);
  assert.match(text, /Siège 4/);
  assert.doesNotMatch(text, /MTK-SECRET/);
});

test('Only administrators can access daily cash reports', () => {
  for (const role of ['superAdmin','adminAgence','adminSuccursale']) assert.ok(can(role, 'CashDay'));
  for (const role of ['chauffeur','dispatcher']) assert.equal(can(role, 'CashDay'), false);
});

test('Report periods and authenticated document requests preserve filters and binary formats', async () => {
  const { period, download } = require('../src/api/documents');
  const today = '2026-12-21';
  assert.deepEqual(period(today,'Jour'), { du: today, au: today });
  assert.equal(period(today,'Mois').du, '2026-12-01');
  assert.equal(period(today,'Année').du, '2026-01-01');
  const previous = apiClient.defaults.adapter;
  try {
    apiClient.defaults.adapter = async config => {
      assert.equal(config.responseType, 'arraybuffer');
      assert.equal(config.url, '/documents/finances');
      assert.equal(config.params.Idsuccursale, 2);
      return { data: Buffer.from(config.params.format === 'xlsx' ? 'PKtest' : '%PDF-test') };
    };
    for (const format of ['xlsx', 'pdf']) assert.ok((await download('finances',undefined,{Idsuccursale:2},format)).length);
    apiClient.defaults.adapter = async () => ({data:Buffer.from('\n%PDF-test')});
    assert.equal(Buffer.from(await download('billet',42,{},'pdf')).toString(), '%PDF-test');
    apiClient.defaults.adapter = async () => ({data:Buffer.from('<html>')});
    await assert.rejects(download('billet',42,{voyageur:3},'pdf'), /invalide/);
  } finally { apiClient.defaults.adapter = previous; }
});

test('French calendar starts on Monday, handles leap years and keeps local time', () => {
  const { grid, iso, pretty } = require('../src/components/forms/calendar');
  assert.equal(grid(2026, 5)[0], 1);
  assert.equal(grid(2026, 2)[6], 1);
  assert.equal(grid(2024, 1).filter(Boolean).length, 29);
  assert.equal(iso(2025, 1, 31), '2025-02-28');
  assert.equal(pretty('2026-12-21 07:03'), '21 décembre 2026 · 07:03');
  assert.equal(pretty('2026-12'), 'Décembre 2026');
  assert.equal(pretty('2026'), '2026');
});

test('Driver dashboard prioritizes live trips, confirmations and timed departures', () => {
  const {driverSchedule, driverStep} = require('../src/screens/courses/driverTrip');
  const waiting = {Idcource:1,statut_enum:'en_attente'};
  const trips = [waiting,{...waiting,Idcource:2,departureTime:'2026-12-22T08:30:00Z'},
    {...waiting,Idcource:3,depart_signale_le:'2026-12-21T07:00:00Z'},
    {...waiting,Idcource:4,statut_enum:'en_cours',arrivee_signale_le:'2026-12-21T08:00:00Z'},
    {...waiting,Idcource:5,statut_enum:'termine'},{...waiting,Idcource:6,statut_enum:'annulee'},
    {...waiting,Idcource:7,departureTime:'2026-12-22T07:30:00Z'}];
  assert.deepEqual(driverSchedule(trips).map(t=>t.Idcource),[4,3,7,2,1]);
  assert.equal(driverStep(waiting).step,'depart');
  assert.equal(driverStep(trips[2]).sent,trips[2].depart_signale_le);
  assert.equal(driverStep(trips[3]).step,'arrivee');
  assert.equal(driverStep(trips[3]).sent,trips[3].arrivee_signale_le);
  assert.equal(driverStep(trips[4]),null);
  assert.deepEqual(driverSchedule([]),[]);
});

test('Journal groups receipts by Lubumbashi day and keeps date-only values', () => {
  const { journalDay } = require('../src/screens/dashboard/financeDisplay');
  assert.equal(journalDay('2026-12-31T21:59:59Z'),'2026-12-31');
  assert.equal(journalDay('2026-12-31T22:00:00Z'),'2027-01-01');
  assert.equal(journalDay('2026-12-31'),'2026-12-31');
});
test('Cash reconciliation distinguishes deficits, excesses and exact counts', () => {
  const { cashDifference, balanceDelta } = require('../src/screens/dashboard/financeDisplay');
  assert.equal(cashDifference(-1),'Manquant');
  assert.equal(cashDifference(1),'Excédent');
  assert.equal(cashDifference(0),'Caisse équilibrée');
  assert.equal(balanceDelta(3.20,3.10),0.10);
});

test('Visibilité des rôles et identification du responsable de succursale', () => {
  const { visibleRole, isManager } = require('../src/screens/users/accounts');
  assert.equal(visibleRole('adminSuccursale', 'adminSuccursale'), false);
  assert.equal(visibleRole('adminSuccursale', 'dispatcher'), true);
  assert.equal(visibleRole('adminAgence', 'superAdmin'), false);
  assert.equal(isManager({ id: 4, succursale: { Idmanager: '4' } }), true);
  assert.equal(isManager({ id: 5, succursale: { Idmanager: 4 } }), false);
  assert.equal(isManager({ id: 4 }), false);
});

test('Inscription agence, validation du code et ouverture de session', async () => {
  const { authApi } = require('../src/api/auth');
  const previous = apiClient.defaults.adapter;
  const admin = { id: 17, role_enum: 'adminAgence', Idagence: 8 };
  try {
    apiClient.defaults.adapter = async config => {
      if (config.url === '/register-agence/code') {
        assert.deepEqual(JSON.parse(config.data), { admin_email: 'admin@example.org' });
        return { data: { plan: { nomAgence: 'Starter' } }, status: 200, config };
      }
      assert.equal(config.url, '/register-agence');
      assert.equal(JSON.parse(config.data).code, '123456');
      return { data: { admin, token: 'signup-token' }, status: 201, config };
    };
    assert.equal((await authApi.requestCode('admin@example.org')).nomAgence, 'Starter');
    await store.getState().register({ code: '123456', admin_email: 'admin@example.org' });
    assert.equal(store.getState().isAuthenticated, true);
    assert.equal(store.getState().user.Idagence, 8);
    assert.equal(secure.get('auth_token'), 'signup-token');
    assert.equal(apiClient.defaults.headers.common.Authorization, 'Bearer signup-token');
  } finally {
    await store.getState().clearSession();
    apiClient.defaults.adapter = previous;
  }
});

test('Présentation au premier lancement, session restaurée et déconnexion', async () => {
  const { shouldWelcome, finishWelcome } = require('../src/utils/welcome');
  const { clearAuthData } = require('../src/utils/tokenManager');
  const key = 'motoka.welcome.seen';
  legacy.delete(key);
  assert.equal(await shouldWelcome(false), true);
  await finishWelcome();
  assert.equal(await shouldWelcome(false), false);
  legacy.delete(key);
  assert.equal(await shouldWelcome(true), false);
  await clearAuthData();
  assert.equal(await shouldWelcome(false), false);
  legacy.delete(key);
});

test('Plan des sièges, groupes, paiement individuel, annulation et édition', () => {
  const { seatStates, defaultLayout } = require('../src/screens/courses/seatStates');
  const { ticketSummary } = require('../src/screens/courses/tickets');
  const group = { Idpassager: 1, sieges: [1,3], billet: 'MTK', nombre_sieges: 2,
    tarif_unitaire: 500, tarif_paye: 500, voyageurs: [{siege:1,paye_centimes:50000},{siege:3,paye_centimes:0}] };
  const rows = [group, {Idpassager:2,sieges:[4],nombre_sieges:1}, {sieges:[5],annule_le:'2026-12-23'}];
  assert.deepEqual([...seatStates(rows)], [[1,'paid'],[3,'issued'],[4,'reserved']]);
  assert.deepEqual([...seatStates(rows,1)], [[4,'reserved']]);
  assert.equal(ticketSummary({capacite_sieges:5,plan_sieges:{bloques:[2]},passagers:rows}).remaining,1);
  assert.deepEqual([4,15,50].map(defaultLayout),['1+1','1+2','2+2']);
});

test('Les appels voyageurs isolent les jetons du personnel et du client', async () => {
  const { travellerApi } = require('../src/api/traveller');
  const { searchTrips } = require('../src/api/publicTrips');
  const original = apiClient.defaults.adapter;
  const headers = apiClient.defaults.headers.common;
  const previous = headers.Authorization;
  const requests = [];
  try {
    headers.Authorization = 'Bearer staff';
    apiClient.defaults.adapter = async config => {
      requests.push(config.headers.toJSON().Authorization);
      return {data:{}, status:200, statusText:'OK',headers:{},config};
    };
    await travellerApi.connect('guest@example.org','password');
    await travellerApi.profile('guest');
    await searchTrips({depart:'',arrivee:'',date:'',tri:'heure'},1);
    await apiClient.get('/me');
    assert.deepEqual(requests,[undefined,'Bearer guest',undefined,'Bearer staff']);
  } finally {
    apiClient.defaults.adapter = original;
    if (previous) headers.Authorization = previous;
    else delete headers.Authorization;
  }
});

test('Une reprise de paiement guichet conserve sa référence et son montant en centimes', async () => {
  const { passagersApi } = require('../src/api/passagers');
  const original = apiClient.defaults.adapter;
  const calls = [];
  try {
    apiClient.defaults.adapter = async config => {
      calls.push([config.url,JSON.parse(config.data)]);
      return {data:{},status:201,statusText:'Created',headers:{},config};
    };
    await passagersApi.collectAtCounter(42,500000);
    await passagersApi.collectAtCounter(42,500000);
    assert.deepEqual(calls[0],['/passagers/42/reglements',{
      reference:'guichet-42',paye_avant:0,dernier_recu:0,guichet:true,nature:'paiement',mode:'especes',centimes:500000,
    }]);
    assert.deepEqual(calls[1],calls[0]);
  } finally {apiClient.defaults.adapter = original;}
});

test('Billet individuel avec le jeton voyageur et contrôle du PDF', async () => {
  const { travellerTicket } = require('../src/api/documents');
  const original = apiClient.defaults.adapter;
  let body = '%PDF-1.7';
  try {
    apiClient.defaults.adapter = async config => {
      assert.equal(config.url, '/voyageur/reservations/7/billets/23');
      assert.equal(config.headers.Authorization, 'Bearer voyageur');
      return {data:Uint8Array.from(Buffer.from(body)).buffer,status:200,statusText:'OK',headers:{},config};
    };
    assert.equal(Buffer.from(await travellerTicket('voyageur',7,23)).toString(),body);
    body = '<html>';
    await assert.rejects(travellerTicket('voyageur',7,23), /Document invalide/);
  } finally {
    apiClient.defaults.adapter = original;
  }
});

test('Portefeuille limité à la session, au serveur et aux billets à venir',()=>{
  const {restoreWallet}=require('../src/api/wallet');
  const row={id:1,etat:'confirmee',depart_le:'2099-05-02T00:00:00Z',voyageurs:[{billet:'MTK',embarque:false}]};
  const raw=JSON.stringify({updated:Date.now(),token:'t',server:'a',rows:[
    row,{...row,id:2,etat:'annulee'},{...row,id:3,depart_le:'2000-05-02T00:00:00Z'},
    {...row,id:4,voyageurs:[{billet:'MTK',embarque:true}]},{...row,id:5,depart_le:'2099-05-01T00:00:00Z'}
  ]});
  assert.deepEqual(restoreWallet(raw,'t','a').rows.map(r=>r.id),[5,1]);
  assert.equal(restoreWallet(raw,'other','a'),undefined);
  assert.equal(restoreWallet(raw,'t','b'),undefined);
  assert.equal(restoreWallet('{','t','a'),undefined);
});

test('Compte à rebours du prochain départ en heure de Lubumbashi',()=>{
  const {countdown}=require('../src/api/wallet');
  const departure='2026-12-25T08:00:00+02:00';
  const start=Date.parse('2026-12-25T06:00:00Z');
  assert.equal(countdown(departure,start-90060000),'Dans 1 j 1 h 1 min');
  assert.equal(countdown(departure,start-1000),'Dans 1 min');
  assert.equal(countdown(departure,start),'Heure de départ atteinte');
});

test('Alertes de paiement, émission, report et suppression de la réservation',()=>{
  const {notices,reminders}=require('../src/api/travelAlerts');
  const now=Date.parse('2026-12-23T07:00Z');
  const trip={id:7,depart:'Beni',arrivee:'Goma',depart_le:'2026-12-25T07:00Z',echeance_le:'2026-12-24T07:00Z'};
  const pending=notices([trip],[],now);
  const free=notices([{...trip,gratuit:true}],[],now);
  assert.match(free[0].title,/Retrait/);
  assert.match(reminders(free,now)[0].title,/retirer/);
  assert.notEqual(reminders(free,now)[0].key,reminders(pending,now)[0].key);
  assert.equal(reminders(pending,now)[0].date,now+23*3600000);
  const paid=notices([{...trip,echeance_le:null}],pending,now);
  assert.equal(paid[0].title,'Billet émis');
  assert.deepEqual(reminders(paid,now).map(r=>r.date),[now+46*3600000,now+47.5*3600000]);
  const moved=notices([{...trip,depart_le:'2026-12-26T07:00Z',echeance_le:null}],paid,now);
  assert.equal(moved[0].changed,true);
  assert.deepEqual(notices([],moved,now),[]);
  assert.deepEqual(reminders(paid,now+48*3600000),[]);
});

test('Récupération anonyme dans les deux espaces',async()=>{
  const {recovery}=require('../src/api/recovery');
  const original=apiClient.defaults.adapter;
  const calls=[];
  try {
    apiClient.defaults.adapter=async config=>{
      assert.ok(!config.headers.Authorization);
      calls.push([config.url,JSON.parse(config.data)]);
      return {data:{},status:202,statusText:'Accepted',headers:{},config};
    };
    for(const space of ['professionnel','voyageur']) {
      await recovery.request(space,' client@example.org ');
      await recovery.reset(space,'client@example.org','123456','example123','example123');
      assert.deepEqual(calls.shift(),['/mot-de-passe/code',{espace:space,email:'client@example.org'}]);
      assert.deepEqual(calls.shift(),['/mot-de-passe/reinitialiser',{espace:space,email:'client@example.org',
        code:'123456',password:'example123',password_confirmation:'example123'}]);
    }
  } finally {apiClient.defaults.adapter=original;}
});

test('Consultation publique sans jeton, QR étranger et code de retrait refusés localement',async()=>{
  const {verify}=require('../src/api/verification');
  const original=apiClient.defaults.adapter;
  const sent=[];
  try {
    apiClient.defaults.adapter=async config=>{
      assert.equal(config.url,'/public/verification');
      assert.ok(!config.headers.Authorization);
      const {reference}=JSON.parse(config.data);
      sent.push(reference);
      const data=reference.startsWith('MTK-')?{type:'billet',etat:'valide'}:{type:'colis',etat:'disponible'};
      return {data,status:200,statusText:'OK',headers:{},config};
    };
    await assert.rejects(verify('123456'));
    await assert.rejects(verify('https://example.org'));
    await verify(' mot-aabbcc112233 ');
    await verify('MTK-ABCD1234ABCD1234');
    assert.deepEqual(sent,['MOT-AABBCC112233','MTK-ABCD1234ABCD1234']);
  } finally {apiClient.defaults.adapter=original;}
});

test('WhatsApp reçoit uniquement la référence publique du colis',()=>{
  const {parcelMessage}=require('../src/api/verification');
  assert.equal(parcelMessage('MOT-123456ABCDEF'),'whatsapp://send?text=MOT-123456ABCDEF');
  for(const value of ['123456','MTK-1234567890ABCDEF','MOT-123456ABCDEF&phone=1234'])
    assert.throws(()=>parcelMessage(value));
});

test('Tous les colis réessaie une page tronquée sans perdre la pagination',async()=>{
  const {colisApi}=require('../src/api/colis');
  const original=apiClient.defaults.adapter;
  let calls=0;
  try {
    apiClient.defaults.adapter=async config=>{
      assert.equal(config.params.compact,1);
      assert.equal(config.params.page,2);
      assert.equal(config.params.statut,undefined);
      const data=++calls===2?{data:{data:[{Idcolis:5}],total:21,current_page:2,last_page:2}}:'{"data":';
      return {data,status:200,statusText:'OK',headers:{},config};
    };
    const page=await colisApi.getAll(2);
    assert.equal(page.current_page,2);
    assert.equal(page.data[0].Idcolis,5);
    await assert.rejects(colisApi.getAll(2),/Réponse incomplète/);
    assert.equal(calls,4);
  } finally {apiClient.defaults.adapter=original;}
});

test('Transferts de caisse soumis au guichet et à un second agent',()=>{
  const {availableActions}=require('../src/api/cashTransfers');
  const row={origine:1,destination:2,envoi_par:10,etat:'envoye'};
  assert.deepEqual(availableActions(row,2,false,10),[]);
  assert.deepEqual(availableActions(row,1,false,11),[]);
  assert.deepEqual(availableActions(row,2,false,11),['confirmer','refuser']);
  assert.deepEqual(availableActions({...row,destination:null},undefined,true,11),['confirmer','refuser']);
  assert.deepEqual(availableActions({...row,etat:'demande'},1,false,11),['envoyer']);
  assert.deepEqual(availableActions({...row,etat:'refuse'},1,false,11),['retour']);
  assert.deepEqual(availableActions({...row,etat:'recu'},2,false,11),[]);
});

test('Agency themes preserve readable button fills and manager-only editing',()=>{
  const {accent,luminance,palettes}=require('../src/stores/brandColors');
  for(const hex of [...palettes.map(p=>p[1]),'#FFFFFF','#000000','#FFFA00','#00FF00','invalid']){
    for(const dark of [true,false]){
      const {primary,primaryDark}=accent(hex,dark);
      for(const fill of [primary,primaryDark]) {
        assert.match(fill,/^#[a-f0-9]{6}$/i);
        assert.ok(1.05/(luminance(fill)+0.05)>=4.5,fill);
      }
      if(dark) assert.ok(luminance(primary)>0.16);
    }
  }
  for(const role of ['superAdmin','adminAgence']) assert.equal(can(role,'Branding'),true);
  for(const role of ['adminSuccursale','chauffeur','dispatcher']) assert.equal(can(role,'Branding'),false);
});

test('Document previews send drafts only to the preview endpoint and require PDF bytes',async()=>{
  const {previewDocument}=require('../src/api/documents');
  const previous=apiClient.defaults.adapter;
  try {
    const textes={merci:'Merci de voyager avec nous'};
    apiClient.defaults.adapter=async config=>{
      assert.equal(config.method,'post');
      assert.equal(config.url,'/agences/24/documents/apercu');
      assert.deepEqual(JSON.parse(config.data),{type:'recu-colis',textes});
      assert.equal(config.responseType,'arraybuffer');
      return {data:Buffer.from('%PDF-example')};
    };
    assert.equal(Buffer.from(await previewDocument(24,'recu-colis',textes)).toString(),'%PDF-example');
    apiClient.defaults.adapter=async()=>({data:Buffer.from('<html>')});
    await assert.rejects(previewDocument(24,'billet',textes),/invalide/);
  } finally {apiClient.defaults.adapter=previous;}
});

test('Agency terms show the deposit rounded up to cents and a zero minute cutoff',()=>{
  const {minimum,ruleLines}=require('../src/api/salesRules');
  assert.equal(minimum(2500000,30),750000);
  assert.equal(minimum(101,25),26);
  assert.equal(minimum(101),101);
  assert.match(ruleLines({acompte:30,embarquement:0}).join(' '),/30 %.*au départ/);
  assert.ok(can('adminAgence','SalesRules') && !can('adminSuccursale','SalesRules'));
});

test('unread counter never resolves to undefined or mistakes invalid data for zero', async () => {
  const { notificationsApi } = require('../src/api/notifications');
  const original = apiClient.defaults.adapter;
  let data;
  try {
    apiClient.defaults.adapter = async config => ({data,status:200,headers:{},config});
    for (const body of [{non_lues:3},{data:{non_lues:'3'}},'\uFEFF{"non_lues":3}']) {
      data = body;
      assert.equal(await notificationsApi.count(),3);
    }
    data = {non_lues:0};
    assert.equal(await notificationsApi.count(),0);
    for (data of [undefined,null,{},'{"non_lues":',{non_lues:-1},{non_lues:null}]) {
      await assert.rejects(notificationsApi.count(),/Compteur/);
    }
  } finally { apiClient.defaults.adapter = original; }
});

test('reward catalog uses the selected agency and only sends a version on edit', async () => {
  const {benefit,rewards,saveReward}=require('../src/api/rewards');
  const original=apiClient.defaults.adapter;
  const calls=[];
  const offer={nom:'Départ',type:'gratuit',valeur:null,points:100,active:false};
  const row={...offer,id:6,version:1};
  try {
    apiClient.defaults.adapter=async config=>{
      calls.push([config.method,config.url,config.data && JSON.parse(config.data)]);
      return {data:{data:[row]},status:200,headers:{},config};
    };
    const path='/agences/9/fidelite/recompenses';
    assert.deepEqual(await rewards(9),[row]);
    await saveReward(9,offer);
    await saveReward(9,{...offer,active:true},row);
    assert.deepEqual(calls,[['get',path,undefined],['post',path,offer],['put',path+'/6',{...offer,active:true,version:1}]]);
    assert.equal(benefit(row),'Trajet gratuit');
    assert.match(benefit({...row,type:'montant',valeur:1500}),/CDF/);
    assert.match(benefit({...row,type:'pourcentage',valeur:25}),/25 %/);
  } finally {apiClient.defaults.adapter=original;}
});

test('loyalty at the counter sends only the confirmed quote and traveller credentials',async()=>{
  const {travellerApi,choice}=require('../src/api/traveller');
  const original=apiClient.defaults.adapter;
  const q={id:7,version:3,net:0,points:20,solde:25,remise:1500000,initial:1500000,nom:'Trajet gratuit'};
  const calls=[];
  try {
    apiClient.defaults.adapter=async config=>{
      calls.push([config.url,config.headers.Authorization,config.data&&JSON.parse(config.data)]);
      return {data:{offres:[q]},status:200,headers:{},config};
    };
    assert.deepEqual(choice(q),{id:7,version:3,net:0});
    assert.deepEqual(await travellerApi.offers('guest',10),[q]);
    await travellerApi.redeem('guest',10,q);
    const path='/voyageur/reservations/10/recompenses';
    assert.deepEqual(calls,[[path,'Bearer guest',undefined],[path,'Bearer guest',{avantage:choice(q)}]]);
  } finally {apiClient.defaults.adapter=original;}
});

test('loyalty report requests the selected agency and rejects incomplete results',async()=>{
  const {loyaltyStats}=require('../src/api/loyaltyStats');
  const original=apiClient.defaults.adapter;
  let data={membres:0,taux_retour:null,points:{distribues:0},voyageurs:[],recompenses:[]};
  try {
    apiClient.defaults.adapter=async config=>{
      assert.equal(config.url,'/agences/42/fidelite/statistiques');
      return {data,status:200,headers:{},config};
    };
    assert.equal((await loyaltyStats(42)).taux_retour,null);
    data={};
    await assert.rejects(loyaltyStats(42),/incomplètes/);
  } finally {apiClient.defaults.adapter=original;}
});

test('loyalty finance keeps the selected scope, date range, page and anomaly filter',async()=>{
  const {loyaltyFinance}=require('../src/api/loyaltyFinance');
  const original=apiClient.defaults.adapter;
  const filters={Idagence:3,Idsuccursale:9,du:'2026-12-01',au:'2026-12-31'};
  let data={bilan:{remises:120000},data:[],total:0};
  try {
    apiClient.defaults.adapter=async config=>{
      assert.equal(config.url,'/finances/fidelite');
      assert.deepEqual(config.params,{...filters,devise:'CDF',page:2,alertes:1});
      return {data,status:200,headers:{},config};
    };
    assert.equal((await loyaltyFinance(filters,2,true)).bilan.remises,120000);
    data={};
    await assert.rejects(loyaltyFinance(filters,2,true),/incomplet/);
  } finally {apiClient.defaults.adapter=original;}
});

test('loyalty feed uses the traveller token, partial preferences and explicit read ids',async()=>{
  const {loyaltyAlerts,expiryDates}=require('../src/api/loyaltyAlerts');
  const original=apiClient.defaults.adapter;
  const calls=[];
  const response={data:[],preferences:{gain:true},rappels:[]};
  try {
    apiClient.defaults.adapter=async config=>{
      assert.equal(config.url,'/voyageur/fidelite/alertes');
      assert.equal(config.headers.Authorization,'Bearer guest');
      calls.push([config.method,config.data&&JSON.parse(config.data)]);
      return {data:response,status:200,headers:{},config};
    };
    assert.deepEqual(await loyaltyAlerts('guest'),response);
    await loyaltyAlerts('guest',{preferences:{gain:false}});
    await loyaltyAlerts('guest',{lus:['gain-1']});
    assert.deepEqual(calls,[['get',undefined],['patch',{preferences:{gain:false}}],['patch',{lus:['gain-1']}]]);
    const date='2027-02-01T07:00:00Z';
    const scheduled=expiryDates([date,'invalid',date,'2020-01-01'],Date.parse('2026-12-26'));
    assert.equal(scheduled.length,1);
    assert.equal(scheduled[0].date,Date.parse(date));
    assert.match(scheduled[0].key,/^motoka-fidelite-/);
  } finally {apiClient.defaults.adapter=original;}
});

test('role changes preserve notification text without opening unavailable screens',()=>{
  const {canOpenNotification,canSellTickets,courseKey}=require('../src/navigation/access');
  for(const role of ['superAdmin','adminAgence','adminSuccursale','dispatcher','chauffeur','client',null]){
    const manager=['superAdmin','adminAgence','adminSuccursale'].includes(role);
    const staff=manager||role==='dispatcher';
    for(const kind of ['budget','controle','echeance','transfert','abonnement'])
      assert.equal(canOpenNotification(role,kind),manager);
    for(const kind of ['retrait','colis','vehicule'])
      assert.equal(canOpenNotification(role,kind),staff);
    assert.equal(canOpenNotification(role,'salaire'),role==='chauffeur');
    for(const kind of ['support','course']) assert.equal(canOpenNotification(role,kind),staff||role==='chauffeur');
    assert.equal(canOpenNotification(role,'unknown'),false);
    assert.equal(canSellTickets(role,5,5),staff);
    assert.equal(canSellTickets(role,5,8),role==='superAdmin');
  }
  assert.equal(canSellTickets('adminSuccursale',null,5),false);
  assert.equal(canSellTickets('adminAgence',null,5),true);
  const user={id:8,Idagence:3,Idsuccursale:1};
  const key=courseKey(20,user,'adminSuccursale');
  for(const change of [{id:9},{Idagence:7},{Idsuccursale:2}])
    assert.notDeepEqual(key,courseKey(20,{...user,...change},'adminSuccursale'));
  assert.notDeepEqual(key,courseKey(20,user,'chauffeur'));
});

test('course visibility errors stop retries but intermittent failures remain retryable',async()=>{
  const {coursesApi,CourseUnavailable,retryCourse}=require('../src/api/courses');
  const original=apiClient.defaults.adapter;
  try {
    for(const status of [403,404,503]){
      apiClient.defaults.adapter=async config=>{
        throw new AxiosError('error','ERR_BAD_RESPONSE',config,null,{config,status,data:{},headers:{}});
      };
      await assert.rejects(coursesApi.getById(17),error=>{
        assert.equal(error instanceof CourseUnavailable,status!==503);
        assert.equal(retryCourse(0,error),status===503);
        assert.equal(retryCourse(2,error),false);
        return true;
      });
    }
  } finally {apiClient.defaults.adapter=original;}
});

test('ticket payment snapshot checks net receipts and identifies reversals even at equal balance',()=>{
  const {paymentState}=require('../src/screens/courses/payments');
  assert.equal(paymentState(0,undefined),null);
  assert.deepEqual(paymentState(0,[]),{paye_avant:0,dernier_recu:0});
  const list=[{nature:'remboursement',id:14,centimes:500},{nature:'paiement',id:12,centimes:1500}];
  assert.deepEqual(paymentState(1000,list),{paye_avant:1000,dernier_recu:14});
  assert.equal(paymentState(1500,list),null);
  assert.equal(paymentState(0,[{nature:'incorrect',id:2,centimes:10}]),null);
});

test('list polling stops off screen and beyond page one, overlapping pages keep one updated row', () => {
  const {listInterval,uniqueRows} = require('../src/api/listPolicy');
  assert.equal(listInterval(true,1,20000),20000);
  assert.equal(listInterval(false,1,20000),false);
  assert.equal(listInterval(true,2,30000),false);
  const pages = [{data:[{id:1},{id:2}]},{data:[{id:2,paid:true},{id:3}]}];
  assert.deepEqual(uniqueRows(pages,row=>row.id),[{id:1},{id:2,paid:true},{id:3}]);
});

test('truncated course pages retain the retryable error type', async () => {
  const {coursesApi} = require('../src/api/courses');
  const {InvalidPageError} = require('../src/api/response');
  const adapter = apiClient.defaults.adapter;
  try {
    apiClient.defaults.adapter = async config => ({config,status:200,data:'{"data":',headers:{}});
    await assert.rejects(coursesApi.getAll(),InvalidPageError);
  } finally {
    apiClient.defaults.adapter = adapter;
  }
});

test('React key 22 stays unique across pages, options and mixed numeric IDs', () => {
  const {uniqueRows,uniqueItems} = require('../src/api/listPolicy');
  const rows = [{id:22,value:'old'},{id:23},{id:'22',value:'new'}];
  assert.deepEqual(uniqueRows([{data:rows.slice(0,2)},{data:rows.slice(2)}],r=>r.id),[rows[2],rows[1]]);
  assert.deepEqual(uniqueItems(rows,r=>r.id),[rows[2],rows[1]]);
  assert.equal(uniqueItems([{id:'d22'},{id:'r22'}],r=>r.id).length,2);
});

test('parcel form validates routes, decimal amounts and partial payment before sending', () => {
  const {parcelErrors} = require('../src/utils/parcelValidation');
  const input = {agency:'7',branch:'1',destination:'2',sender:'A',phone:'099',recipient:'B',
    weight:'0,1',amount:'10.50',byWeight:true,total:105,payer:'partage',initial:50};
  assert.deepEqual(parcelErrors(input),{});
  for (const [key,value] of Object.entries({destination:'1',weight:'0.09',amount:'10000000',sender:' ',phone:'',recipient:'',initial:105})) {
    assert.ok(parcelErrors({...input,[key]:value})[key],key);
  }
  assert.ok(parcelErrors({...input,amount:'1,234'}).amount);
  assert.deepEqual(parcelErrors({...input,total:0,initial:0,amount:'0'}),{});
});

test('course 422 errors retain individual messages and accept plain strings',async()=>{
  const {coursesApi,CourseValidationError} = require('../src/api/courses');
  const adapter=apiClient.defaults.adapter;
  try {
    apiClient.defaults.adapter=async config=>{throw new AxiosError('validation',null,config,null,{
      status:422,data:{errors:{Idchauffeur:['Chauffeur indisponible'],departureTime:'Départ passé',other:[]}}
    });};
    await assert.rejects(coursesApi.create({}),error=>{
      assert.ok(error instanceof CourseValidationError);
      assert.deepEqual(error.fields,{Idchauffeur:'Chauffeur indisponible',departureTime:'Départ passé'});
      return true;
    });
  } finally {apiClient.defaults.adapter=adapter;}
});
