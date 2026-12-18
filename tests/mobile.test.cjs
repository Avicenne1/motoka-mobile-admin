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
    await passagersApi.delete(6);
    assert.deepEqual(calls, [['post', '/passagers'], ['put', '/passagers/6'], ['post', '/passagers/6/billet'], ['delete', '/passagers/6']]);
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
