// node --test tests/course.integration.cjs (requires Laravel with Composer dev dependencies)
require('./native-runtime.cjs');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn, execFileSync } = require('node:child_process');
const { once } = require('node:events');
const { createServer } = require('node:net');
const { mkdtempSync, writeFileSync, unlinkSync, rmdirSync, existsSync } = require('node:fs');
const { resolve, join } = require('node:path');
const { tmpdir } = require('node:os');
const { apiClient } = require('../src/api/client');
const { useAuthStore } = require('../src/stores/authStore');
const { usersApi } = require('../src/api/users');
const { succursalesApi } = require('../src/api/succursales');
const { chauffeursApi } = require('../src/api/chauffeurs');
const { notificationsApi } = require('../src/api/notifications');
const { supportApi } = require('../src/api/support');
const { colisApi } = require('../src/api/colis');
const { coursesApi } = require('../src/api/courses');
const { transactionsApi } = require('../src/api/transactions');
const { depensesApi } = require('../src/api/depenses');

async function startApi(t) {
  const cwd = resolve(__dirname, '../../motoka-backend/backend-motoka');
  const dir = mkdtempSync(join(tmpdir(), 'motoka-course-'));
  const db = join(dir, 'test.sqlite');
  writeFileSync(db, '');
  let server;
  t.after(async () => {
    if (server?.pid && server.exitCode == null && !server.signalCode) {
      const ended = once(server, 'exit');
      server.kill();
      await ended;
    }
    for (const path of [db, db + '-wal', db + '-shm', db + '-journal']) {
      if (existsSync(path)) unlinkSync(path);
    }
    rmdirSync(dir);
  });
  const env = { ...process.env, APP_ENV: 'testing', APP_DEBUG: 'false', DB_CONNECTION: 'sqlite',
    DB_DATABASE: db, DB_URL: '', APP_CONFIG_CACHE: join(dir, 'config.php'), CACHE_STORE: 'array',
    QUEUE_CONNECTION: 'sync', SESSION_DRIVER: 'array', MAIL_MAILER: 'array', BCRYPT_ROUNDS: '4' };
  execFileSync('php', ['-r', String.raw`
    require 'vendor/autoload.php';
    $app = require 'bootstrap/app.php';
    $kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
    $kernel->bootstrap();
    if (!$app->environment('testing') || DB::connection()->getDriverName() !== 'sqlite'
        || realpath(DB::connection()->getDatabaseName()) !== realpath(getenv('DB_DATABASE'))) exit(1);
    if ($kernel->call('migrate') !== 0) exit(2);
    $agency = App\Models\Agence::create(['nom'=>'Test', 'slug'=>'test', 'email'=>'test@example.org',
        'telephone'=>'123456789', 'plan_enum'=>'business']);
    App\Models\User::factory()->create(['email'=>'agency@example.org', 'role_enum'=>'adminAgence',
        'est_actif'=>true, 'Idagence'=>$agency->getKey()]);
  `], { cwd, env });
  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const address = '127.0.0.1:' + socket.address().port;
  await new Promise(done => socket.close(done));
  server = spawn('php', ['-S', address, 'public/index.php'], { cwd, env, stdio: 'ignore' });
  apiClient.defaults.baseURL = 'http://' + address + '/api';
  apiClient.defaults.proxy = false;
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw new Error('Serveur de test interrompu');
    try {
      const result = await apiClient.get('/me', { validateStatus: () => true, timeout: 10000 });
      assert.equal(result.status, 401);
      return;
    } catch (err) {
      if (err.code !== 'ECONNREFUSED') throw err;
      await new Promise(done => setTimeout(done, 100));
    }
  }
  throw new Error('Serveur de test indisponible');
}

test('four authenticated mobile accounts share one trip and settle it once', async t => {
  await startApi(t);
  const state = useAuthStore.getState;
  async function login(name, role) {
    if (state().token) await state().logout();
    await state().login(name + '@example.org', 'password');
    assert.equal(state().role, role);
    return state().user;
  }
  const agency = await login('agency', 'adminAgence');
  const staff = (name, phone, branch) => ({
    name, email: name + '@example.org', telephone: phone, Idagence: agency.Idagence, Idsuccursale: branch,
    password: 'password', password_confirmation: 'password',
  });
  async function branch(name, phone) {
    const row = await succursalesApi.create({ nom: name, ville: name, adresse: 'Centre', telephone: phone, Idagence: agency.Idagence });
    await usersApi.save(undefined, 'adminSuccursale', { ...staff(name, phone, row.Idsuccursale), responsable: true });
    return row.Idsuccursale;
  }
  const from = await branch('depart', '0991234567');
  const to = await branch('arrivee', '0991234568');
  const { user } = await chauffeursApi.create(staff('driver', '0991234569', from));
  const { chauffeur } = await chauffeursApi.update(user.id, { numeroPermis: 'ABC123', DateValidite: '2099-12-31', commission: 10 });
  assert.equal((await login('depart', 'adminSuccursale')).Idsuccursale, from);
  assert.equal((await coursesApi.branches(agency.Idagence)).length, 2);
  const client = await coursesApi.createClient(agency.Idagence, 'Marie', '0991234570');
  const trip = await coursesApi.create({
    nomCourse: 'Trajet', type_course: 'passager', passengers: 4, AdresseDepart: 'A', AdresseArrive: 'B',
    Idclient: client.Idclient, Idchauffeur: chauffeur.Idchauffeur, Idsuccursale_arrivee: to,
    LatitudeDepart: 1, LongitudeDepart: 2, LatitudeArrivee: 3, LongitudeArrive: 4, Distance_Km: 25, PrixEstime: 2000,
  });
  const id = trip.Idcource;
  assert.equal(trip.Idsuccursale, from);
  const { searchTrips } = require('../src/api/publicTrips');
  const filter = {depart:'depart',arrivee:'arrivee',date:'',tri:'heure'};
  assert.equal((await searchTrips(filter,1)).total,0);
  await coursesApi.update(id,{publiee:true,departureTime:new Date(Date.now()+86400000).toISOString()});
  const published = (await searchTrips(filter,1)).data[0];
  assert.equal(published.id,id);
  assert.equal(published.places_libres,4);
  assert.equal(published.tarif_cdf,null);
  const { travellerApi } = require('../src/api/traveller');
  const { itinerariesApi } = require('../src/api/itineraries');
  const line = await itinerariesApi.create({nom:'Express',adresse_depart:'A',adresse_arrivee:'B',
    prix_base_passager:1000,Idsuccursale_depart:from,Idsuccursale_arrivee:to,Idagence:agency.Idagence});
  await coursesApi.update(id,{Iditinerary:line.Iditinerary});
  const guest = await travellerApi.connect('guest@example.org','pass-12345',{
    nom:'Client',telephone:'0991234571',password_confirmation:'pass-12345'});
  let map;
  {
    const {directory,agencyProfile,favoriteIds,updateFavorite}=require('../src/api/directory');
    const agencyId=agency.Idagence;
    const found=await directory('depart',1);
    assert.equal(found.data[0].id,agencyId);
    const profile=await agencyProfile(agencyId);
    assert.equal(profile.trajets.length,1);
    assert.equal(profile.logo,null);
    assert.equal(profile.conditions.acompte,100);
    await updateFavorite(guest.token,agencyId,true);
    assert.deepEqual(await favoriteIds(guest.token),[agencyId]);
    assert.equal((await directory('',1,guest.token)).data[0].id,agencyId);
    const selected=(await searchTrips({...filter,agence:agencyId},1)).data[0];
    assert.equal(selected.id,id);
    await updateFavorite(guest.token,agencyId,false);
    assert.deepEqual(await favoriteIds(guest.token),[]);
    map = await travellerApi.seats(guest.token,selected.id);
  }
  assert.equal(Number(map.tarif_cdf),1000);
  assert.equal(map.capacite,4);
  const held = await travellerApi.reserve(guest.token,{voyage:id,tarif_cdf:map.tarif_cdf,
    noms:['Client','Invité'],sieges:[1,4],reference:'client-test-1'});
  assert.equal((await searchTrips(filter,1)).data[0].places_libres,2);
  await travellerApi.cancel(guest.token,held.id);
  assert.equal((await travellerApi.history(guest.token)).data[0].etat,'annulee');
  await travellerApi.logout(guest.token);
  await coursesApi.update(id,{publiee:false,departureTime:null,Iditinerary:null});
  assert.equal((await searchTrips(filter,1)).total,0);
  const { passagersApi } = require('../src/api/passagers');
  const departureOptions = await coursesApi.getAll(1,undefined,true,'#'+id,true);
  assert.equal(departureOptions.total,1);
  const temporary = await passagersApi.create({Idcource:id,nomPassager:'Marie',telephone:'0991234570',
    nombre_sieges:1,sieges:[2],tarif_unitaire:2000,devise:'CDF',duree_minutes:30,reference:'hold-1'});
  assert.ok(Date.parse(temporary.echeance_le)>Date.now());
  assert.deepEqual(temporary.sieges,[2]);
  await passagersApi.delete(temporary.Idpassager);
  const { download } = require('../src/api/documents');
  const pdf = await download('manifeste',id,{},'pdf');
  assert.equal(Buffer.from(pdf).subarray(0,5).toString(), '%PDF-');
  assert.equal(Buffer.from(await download('manifeste',id,{},'xlsx')).subarray(0,2).toString(), 'PK');
  const compact = (await coursesApi.getAll(1,undefined,true)).data[0];
  assert.equal(compact.Idcource,id);
  assert.ok(!('passagers' in compact));
  assert.equal((await coursesApi.getAll(1,undefined,true,'#'+id)).total,1);
  assert.equal((await coursesApi.getAll(1,undefined,true,'introuvable')).total,0);
  const parcel = await colisApi.create({ reference: 'box1', payeur:'partage',encaissement:{centimes:4000,mode:'especes'}, Idsuccursale_destination:to, nomExpediteur: 'Marie', TelephoneExpedit: '123456',
    nomDestinateur: 'Paul', Poids: 2, prix: 100, devise: 'CDF', methode_calcul_prix: 'manuel', Idagence: agency.Idagence });
  const parcelId = parcel.data.Idcolis;
  const count = async status => (await colisApi.getAll(1, undefined, undefined, status)).total;
  assert.equal(await count('enregistre'), 1);
  assert.equal(parcel.data.Idsuccursale_destination,to);
  assert.ok((await colisApi.trips(parcelId)).data.some(r=>r.Idcource===id));
  await coursesApi.attachColis(id, [parcelId]);
  await login('driver', 'chauffeur');
  assert.deepEqual((await coursesApi.getAll()).data.map(row => row.Idcource), [id]);
  assert.equal((await coursesApi.getAll(1,'en_attente',true)).data[0].Idcource,id);
  const assigned = (await notificationsApi.getAll()).data[0];
  assert.equal(assigned.resource_id, id);
  assert.equal(assigned.type, 'course');
  await notificationsApi.markAsRead(assigned.IdNotification);
  assert.equal(await notificationsApi.count(), 0);
  const book = require('../src/offline/journal');
  await book.saveTrip(await coursesApi.getById(id));
  assert.equal(book.useJournal.getState().copies[0].passengers, undefined);
  book.useJournal.setState({ offline: true });
  assert.equal(await book.signal(id, 'depart'), 'queued');
  assert.equal(book.useJournal.getState().operations.length, 1);
  await book.synchronize();
  assert.deepEqual(book.useJournal.getState().operations, []);
  assert.ok((await coursesApi.getById(id)).depart_signale_le);
  await login('depart', 'adminSuccursale');
  assert.ok((await coursesApi.getById(id)).depart_signale_le);
  assert.equal((await notificationsApi.getAll(1, true)).data[0].titre, 'Départ signalé');
  await coursesApi.update(id, { statut_enum: 'en_cours' });
  await login('driver', 'chauffeur');
  assert.equal((await coursesApi.getAll(1,'en_cours',true)).data[0].Idcource,id);
  const ticket = await supportApi.create({ sujet: 'Péage', categorie: 'Finances', priorite_ENUM: 'haute',
    message: 'Je souhaite vérifier la prise en compte de ma dépense de péage.' });
  const ticketId = ticket.IdTicketSupp;
  await assert.rejects(supportApi.update(ticketId, { statut_ENUM: 'en_cours' }), e => e.response?.status === 403);
  const links = await depensesApi.links(agency.Idagence,from);
  assert.ok(links.courses.some(course=>course.Idcource===id));
  const expense = { Idcource: id, poste: 'peage', reference_saisie: 'peage', Libelle: 'Péage', typeDepense_ENUM: 'autre',
    Montant: '500', devise: 'CDF', mode_paiement_Enum: 'especes', Date_Depense: '2026-01-01' };
  book.useJournal.setState({ offline: true });
  assert.equal(await book.expense(expense), 'queued');
  assert.equal(await book.signal(id, 'arrivee'), 'queued');
  await book.restoreBook(state().token);
  assert.equal(book.useJournal.getState().operations.length, 2);
  await book.synchronize();
  assert.deepEqual(book.useJournal.getState().operations, []);
  await depensesApi.create(expense);
  assert.ok((await coursesApi.getById(id)).arrivee_signale_le);
  assert.equal((await login('arrivee', 'adminSuccursale')).Idsuccursale, to);
  await assert.rejects(supportApi.detail(ticketId), e => e.response?.status === 404);
  const arrived = await coursesApi.getById(id);
  assert.ok(arrived.arrivee_signale_le);
  assert.equal(arrived.statut_enum, 'en_cours');
  assert.equal(await count('recu'), 0);
  assert.equal(arrived.bilan_actuel.devises.CDF.du_colis,6000);
  const payment = { statut_enum:'termine',part_confirmee:2000, version_bilan:arrived.bilan_actuel.version,
    ...(arrived.bilan_actuel.justifier?{motif_ecart:'Tarif convenu avec le client'}:{}) };
  await assert.rejects(coursesApi.update(id,{...payment,version_bilan:'0'.repeat(64)}),e=>/bilan/.test(e.message));
  await coursesApi.update(id, payment);
  await assert.rejects(coursesApi.update(id, payment), /clôturée/);
  assert.equal(await count('recu'), 1);
  assert.equal(await count('enregistre'), 0);
  const delivery = { statut_enum: 'livre', otp_saisi: parcel.otp };
  await login('depart', 'adminSuccursale');
  assert.equal(await count('recu'), 0);
  assert.equal((await supportApi.list(1, 'Péage', 'ouvert')).total, 1);
  const technical = await supportApi.create({ niveau: 'motoka', source_id: ticketId, sujet: 'Synchronisation',
    categorie: 'Application', priorite_ENUM: 'haute', message: 'Vérifier la synchronisation.' });
  assert.equal((await supportApi.list(1, '', '', 'motoka')).total, 1);
  assert.equal((await supportApi.detail(technical.IdTicketSupp)).peut_gerer, false);
  await supportApi.update(ticketId, { responsable_id: state().user.id });
  await supportApi.update(ticketId, { statut_ENUM: 'en_cours' });
  await supportApi.reply(ticketId, 'Dépense enregistrée.');
  await assert.rejects(colisApi.pay(parcelId,{reference:'wrong-desk',nature:'paiement',centimes:6000,
    paye_avant:4000,devise:'CDF',mode:'especes'}),e=>e.response?.status===403);
  await assert.rejects(colisApi.update(parcelId, delivery), e => e.response?.status === 403);
  await login('arrivee', 'adminSuccursale');
  const inbox = await notificationsApi.getAll();
  assert.equal(inbox.data.filter(n => n.type === 'colis').length, 1);
  await notificationsApi.markAll(inbox.data[0].IdNotification);
  assert.equal(await notificationsApi.count(), 0);
  await assert.rejects(colisApi.update(parcelId,delivery),e=>e.response?.status===409);
  assert.equal((await colisApi.payments(parcelId)).paye_centimes,4000);
  const settlement={reference:'solde-colis',nature:'paiement',centimes:6000,paye_avant:4000,devise:'CDF',mode:'especes'};
  const receipt=await colisApi.pay(parcelId,settlement);
  assert.equal(receipt.solde_centimes,0);
  assert.equal((await colisApi.pay(parcelId,settlement)).id,receipt.id);
  assert.equal((await colisApi.payments(parcelId)).data.length,2);
  const settledTrip=await coursesApi.getById(id);
  assert.equal(settledTrip.bilan_cloture.devises.CDF.du_colis,6000);
  assert.equal(settledTrip.bilan_actuel.devises.CDF.du_colis,0);
  await colisApi.update(parcelId, delivery);
  await colisApi.update(parcelId, { statut_enum: 'recupere' });
  assert.equal(await count('recu'), 0);
  assert.equal(await count('recupere'), 1);
  await login('agency', 'adminAgence');
  await supportApi.update(ticketId, { statut_ENUM: 'resolu', resolution: 'Péage comptabilisé.' });
  await supportApi.update(ticketId, { statut_ENUM: 'ferme' });
  assert.ok((await notificationsApi.getAll()).data.some(n => n.type === 'retrait' && n.resource_id === parcelId));
  const closed = await coursesApi.getById(id);
  assert.ok(closed.depart_confirme_le && closed.arrivee_confirme_le);
  assert.equal((await chauffeursApi.performance(user.id, 'attente')).historique.total, 1);
  await chauffeursApi.evaluate(user.id, id, 4, '  Bon trajet  ');
  const rated = await chauffeursApi.performance(user.id, 'notees');
  assert.equal(rated.historique.data[0].commentaire, 'Bon trajet');
  assert.equal(rated.classement[0].id, user.id);
  assert.equal(Number(rated.stats.moyenne), 4);
  assert.equal((await chauffeursApi.performance(user.id, 'attente')).historique.total, 0);
  const profile = (await chauffeursApi.getById(user.id)).chauffeur;
  assert.equal(profile.NbreCourse, 1);
  assert.equal(Number(profile.revenu), 200);
  assert.equal((await transactionsApi.report()).CDF.solde, 1500);
  assert.equal((await depensesApi.getAll()).total, 1);
  const profit = (await apiClient.get('/finances/rentabilite?devise=CDF')).data.data;
  assert.equal(profit.courses.find(c => c.id === id).postes.peage, 50000);
  assert.equal((await transactionsApi.getAll()).total, 1);
  assert.equal((await transactionsApi.getAll(1,{q:'#'+id})).total,1);
  assert.equal((await depensesApi.getAll(1,{q:'Péage'})).total,1);
  assert.equal((await depensesApi.getAll(1,{q:'#'+id,devise:'USD'})).total,0);
  await login('driver', 'chauffeur');
  const detail = await supportApi.detail(ticketId);
  assert.equal(detail.statut_ENUM, 'ferme');
  assert.equal(detail.messages.length, 6);
  assert.equal(detail.messages[3].contenu, 'Dépense enregistrée.');
  await assert.rejects(supportApi.reply(ticketId, 'Suite'), e => e.response?.status === 409);
  await state().logout();
});
