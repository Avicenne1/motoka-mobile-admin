# Motoka · Administration mobile

Application Expo pour les responsables de la plateforme, les agences, les succursales, les dispatchers et les chauffeurs. État du 19 décembre 2026 sur `adminAgence`, avec le backend [backend-motoka sur backEvoluer](https://github.com/aristarque26/backend-motoka/tree/backEvoluer).

**Équipe web** — Le [contrat API complet](src/documentation.md) est consultable dans ce dépôt. Il contient les droits, les corps JSON, la pagination, les transitions, les erreurs et l’inventaire des routes. Les exemples d’appels réels se trouvent dans [la recette HTTP](tests/course.integration.cjs).

## Installation

Utiliser un environnement Node.js avec npm compatible avec Expo SDK 56. Le projet déclare React Native 0.85.3, React 19.2.3, TypeScript, React Navigation, Zustand, Axios et TanStack Query. Voir [package.json](package.json) et `package-lock.json`.

1. Démarrer Laravel et appliquer ses migrations. Vérifier `GET /api/test` sur le serveur.
2. Ouvrir la racine qui contient `App.tsx`, `index.ts` et `package.json`. Installer les modules dans ce dossier avec `npm ci`.
3. Configurer `EXPO_PUBLIC_API_URL` dans `.env.local` si nécessaire, puis démarrer Expo.

| Cible | URL de base |
|---|---|
| Émulateur Android Studio | `http://10.0.2.2:8000/api`, valeur par défaut |
| Téléphone sur le même réseau | `http://IP_DU_PC:8000/api` avec Laravel accessible sur le réseau local |
| Navigateur sur le poste Laravel | `http://127.0.0.1:8000/api` pour le client web |

```powershell
npx expo start -c
```

Ouvrir Expo Go ou utiliser la touche `a` pour Android. Le QR code Metro concerne le JavaScript de l’application. Les appels de données utilisent le port du serveur Laravel. Redémarrer Expo après une modification de l’URL. Les variables `EXPO_PUBLIC_*` sont visibles dans le client.

## Parcours et fichiers de référence

Les lignes suivent l’évolution fonctionnelle depuis les premières corrections d’Expo. Elles servent aussi d’ordre de réalisation pour l’interface web.

| Domaine | Fonctionnement acquis | Référence mobile |
|---|---|---|
| Démarrage et session | Dépendances Expo, rupture du cycle d’imports, navigation par rôle, restauration et fin de session | [App](App.tsx), [session](src/stores/authStore.ts), [droits](src/navigation/access.ts) |
| Administration | Agences, formules, quotas, renouvellement, succursales, responsables et personnel | [Agences](src/api/agences.ts), [abonnements](src/api/abonnements.ts), [succursales](src/api/succursales.ts), [utilisateurs](src/api/users.ts) |
| Chauffeurs | Compte, dossier, permis, disponibilités, historique et gains | [Chauffeurs](src/api/chauffeurs.ts) |
| Parc | Propriétaire, capacités, documents, maintenance, alertes et kilométrage | [Véhicules](src/api/vehicules.ts) |
| Exploitation | Itinéraires, clients, courses, affectation, places et billets | [Lignes](src/api/itineraries.ts), [courses](src/api/courses.ts), [passagers](src/api/passagers.ts) |
| Colis | Création, tarification, chargement, réception automatique et retrait à destination | [Écrans colis](src/screens/courses/Parcels.tsx) |
| Finances et étape 16 | Bilan par devise, saisie, annulation, paie mensuelle et historique personnel | [Caisse](src/screens/dashboard/FinanceScreen.tsx), [paie](src/screens/chauffeurs/Payroll.tsx) |
| Consolidation | Gestion locale, départ automatique selon la succursale, signalements chauffeur, confirmations aux deux extrémités, dépenses chauffeur | [Formulaire](src/screens/courses/CourseFormScreen.tsx), [suivi](src/screens/courses/CourseDetailScreen.tsx) |
| Étape 17 | Support interne, assistance Motoka, transmission résumée, attribution, conversation et clôture | [Support](src/screens/support/Support.tsx) |

Les notifications de l’étape 18 sont accessibles via **Plus → Notifications**. Le [client API](src/api/notifications.ts) et [l’écran](src/screens/notifications/NotificationScreen.tsx) permettent de consulter les alertes, d’ouvrir les dossiers et de marquer les messages comme lus. La réception se fait dans l’application, sans envoi système lorsque celle-ci est fermée.

## Conseils pour le web

- Reprendre le comportement de [client.ts](src/api/client.ts), [response.ts](src/api/response.ts) et [apiError.ts](src/utils/apiError.ts). Le stockage natif du jeton est spécifique au mobile. Vider les données mises en cache lors d’un changement de compte.
- Vérifier les permissions au niveau de l’action. Un administrateur peut voir une course à destination sans pouvoir l’éditer au départ. Le niveau du ticket et `peut_gerer` déterminent les actions de support.
- Réutiliser les règles des formulaires, dont [les sélecteurs de périmètre](src/screens/users/shared.tsx) et [les dates](src/components/forms/DateField.tsx). Prendre les couleurs dans [le thème](src/stores/themeStore.ts).
- Actualiser après mutation. Les écrans de suivi utilisent aussi des requêtes périodiques. Le compteur des notifications est actualisé toutes les 20 secondes lorsque l’application est active.

## Vérification

Utiliser `npm ci` avec le fichier de verrouillage du dépôt. La configuration a été vérifiée avec Node 24.16 et npm 11.13. Les cinq règles `overrides` de `package.json` imposent des versions de `glob`, `minimatch`, `zod`, `css-what` et `plist` au-delà des plages déclarées par certains outils. Lors d’une évolution du SDK Expo, réévaluer chaque règle et la retirer dès que la dépendance parente accepte une version corrigée.

```powershell
npm audit
npx tsc --noEmit
node --test tests/dependencies.test.cjs
node --test tests/mobile.test.cjs
node --test tests/course.integration.cjs
```

Les tests de compatibilité vérifient les filtres de fichiers, les sélecteurs CSS des SVG, les fichiers plist, les schémas Expo DevTools, la lecture des images par Metro et les paramètres de navigation. Après une mise à jour, vérifier aussi l’export Android et tester les parcours de navigation sur appareil.

Les tests mobiles simulent les dépendances natives et les réponses HTTP. La recette d’intégration utilise les modules API du mobile et un vrai serveur Laravel. Elle attend `../motoka-backend/backend-motoka` depuis cette racine, PHP avec SQLite et les dépendances Composer de développement. Elle crée ses propres comptes et une base temporaire, puis vérifie le transport, le retrait, la caisse et les deux niveaux de support. Elle ne pilote pas l’émulateur.

Pour une vérification manuelle, suivre [la recette](src/documentation.md#recette) sur une base de développement. Les changements non publiés peuvent différer de `main`.

## Étape 19 · Statistiques du tableau de bord

Les administrateurs peuvent comparer les recettes, les dépenses et le solde sur 7, 30 ou 90 jours en CDF ou en USD. Le solde est comparé à la période précédente de même durée. Les courses terminées sont attribuées à la succursale de départ. Pour chaque véhicule, le calcul déduit des recettes de course les frais d’entretien et les dépenses directement rattachées. Les coûts sans lien avec le véhicule restent hors de cette estimation.

Dans le [panneau de statistiques](src/screens/dashboard/StatisticsPanel.tsx), toucher une barre pour consulter les montants du groupe de 1, 3 ou 10 jours. Les onglets comparent les succursales, les véhicules et les chauffeurs.

## Étape 20 · Itinéraires et passages

Une ligne peut comporter jusqu’à trois succursales intermédiaires ordonnées. Le départ, les étapes et l’arrivée doivent alors être distincts et appartenir à la même agence. Les étapes et la suppression sont verrouillées dès qu’une course utilise la ligne.

Le chauffeur signale son passage à la prochaine étape après confirmation du départ. La fiche de course affiche les heures enregistrées par le serveur et se rafraîchit toutes les 20 secondes. Un oubli de passage ne bloque pas l’arrivée. Le suivi repose sur les déclarations du chauffeur, sans collecte GPS continue. Google Maps reçoit les points du trajet à l’ouverture de la carte et utilise les adresses des arrêts intermédiaires. Vérifier les adresses avant le départ.

Dans Plus → Itinéraires, choisir Modifier pour ajouter, déplacer ou retirer les étapes. Dans la fiche de course, le guidage part de la position actuelle et ignore les étapes déjà signalées.

## Étape 21 · Suivi GPS

Dans la fiche d’une course en cours, le chauffeur affecté peut activer ou arrêter le partage. Les administrateurs autorisés voient la dernière position, la trace et les relevés des dernières 24 h. Le mobile actualise la fiche GPS toutes les 15 secondes. Le partage cesse lorsque la fiche perd le focus, quand l’application passe en arrière-plan (y compris pour le guidage externe) ou à l’arrivée. Il faut le réactiver au retour.


Installer les dépendances avec `npm ci`. La carte native utilise `react-native-maps`. Pour un build Android autonome, configurer la clé Google Maps du projet avant compilation. Aucune permission de localisation en arrière-plan n’est demandée.

## Étape 22 · Flotte en circulation

Les administrateurs accèdent à **Plus → Flotte en circulation**. Les alertes sur cet écran distinguent un départ confirmé plus de 15 minutes après l’heure prévue, un signal interrompu depuis plus de 2 minutes et un arrêt d’au moins 10 minutes dans un rayon de 100 m. Le dernier point connu peut être ancien. Une interruption peut correspondre à un arrêt volontaire du partage.

Le suivi en arrière-plan nécessite une compilation native avec les permissions Expo Location et une activation explicite par le chauffeur. Expo Go conserve le partage au premier plan. La localisation peut être suspendue par le système. Seul le suivi au premier plan s’arrête à la sortie de la fiche.


### Connexion de l’émulateur Android

Depuis le dossier mobile, après `npm ci`, lancer `npm run android:local` avec l’émulateur démarré et le port 8081 libre. Si Metro tourne déjà, utiliser `adb reverse tcp:8081 tcp:8081` puis ouvrir `exp://127.0.0.1:8081` dans Expo Go. Vérifier `http://127.0.0.1:8081/status`. Le backend reste indépendant de ce port.

## Étape 23 · Horaires et réservations

Dans le formulaire de course, saisir le départ et, si connue, l’arrivée prévue en heure locale, date comprise. Les horaires peuvent traverser minuit. L’arrivée réelle reste signalée et confirmée séparément. Le GPS sert au suivi de la flotte sans calculer l’heure d’arrivée.

Dans **Courses → Détail → Passagers et billets**, réserver avant le départ, sélectionner les places ou conserver l’attribution automatique. Confirmer la réservation en émettant le billet. Le QR contient uniquement son numéro. Le contrôle en ligne par scan ou saisie manuelle valide un voyageur. L’annulation libère les sièges avant embarquement. Le contrôle ne déclenche aucun paiement.

## Étape 24A · Manifeste et billets individuels

Dans **Courses → Détail → Passagers et billets**, saisir le premier voyageur puis un nom par place supplémentaire. Les noms suivent l’ordre des sièges choisis. L’émission produit un QR par personne. Vérifier le nom et le siège avant de valider le scan ou le code saisi. Le manifeste indique les présences et les voyageurs sans contrôle. Un départ avec des absents demande confirmation dans la fiche mobile.

Pour un ancien groupe, le QR d’origine correspond désormais au premier siège. Utiliser **Compléter les noms** puis distribuer les QR individuels. Les anciens contrôles collectifs restent enregistrés pour toutes les places concernées. La réservation reste unique pour le calcul du tarif. Toute annulation du groupe est bloquée dès le premier embarquement.

## Étape 24B · Règlements des billets

Dans **Courses → Passagers et billets → Règlements et reçus**, choisir la réservation ou un siège. Après émission, saisir un paiement intégral ou une avance en CDF. Les paiements collectifs sont affectés dans l’ordre du manifeste. Un administrateur peut enregistrer un remboursement motivé, dans l’ordre inverse pour un groupe. Les reçus restent consultables et partageables après remboursement. Rembourser les montants encaissés avant d’annuler.

Le mobile demande confirmation au contrôle d’un billet avec solde dû. Au départ, choisir **En cours** dans la fiche de la course. Un second avertissement indépendant apparaît s’il manque des contrôles, même pour les places payées. Il reste possible de confirmer le départ.

Les règlements sont déclaratifs. Ils ne déclenchent aucun transfert bancaire ou Mobile Money. La part agence continue d’être enregistrée à la clôture selon les règles existantes. Elle peut différer des règlements nets et ne doit pas être additionnée à ces derniers. Les anciens billets sans règlement individuel apparaissent avec leur tarif à recevoir. Vérifier les paiements historiques avant toute saisie.

## Étape 24C · Caisse journalière

Dans **Plus → Finances → Caisse journalière**, choisir une agence, une date de Lubumbashi et une devise. La vue agence regroupe les succursales et les écritures sans succursale. Ouvrir le détail d’une succursale pour voir les mouvements par agent et par mode, les créances par siège et les parts des courses terminées.

1. Ouvrir la caisse du jour avec le fond initial, y compris zéro. L’ouverture prend en compte les mouvements déjà saisis depuis minuit. Une journée sans ouverture reste consultable.
2. Vérifier les règlements, remboursements, dépenses et autres recettes. Les espèces attendues sont le fond initial plus les entrées en espèces moins les sorties en espèces. Carte et Mobile Money sont suivis séparément. Les opérations sans mode renseigné restent hors du comptage physique.
3. Terminer les opérations de la journée avant de clôturer, y compris les courses générant une écriture. Saisir les espèces comptées et expliquer tout écart. Le bilan figé conserve les créances connues à la clôture. Les règlements ultérieurs figurent au jour de leur saisie.
4. La clôture est définitive pour la succursale, la devise et le jour. Elle bloque les écritures financières datées de cette journée. Aucun report automatique du fond au lendemain.

La caisse suit les encaissements. Le rapport financier existant suit notamment les parts agence à la clôture des courses. Pour les courses à billets, la caisse exclut cette écriture automatique de ses entrées afin de compter uniquement les règlements réels. Les parts chauffeur et agence sont affichées séparément, sans transfert automatique.

## Étape 25 · Documents et rapports

- **Courses → Passagers et billets** donne accès au manifeste PDF ou Excel, et au billet PDF individuel avec QR. Un billet annulé ou dépourvu de nom ne peut pas être exporté.
- **Règlements et reçus** propose un PDF par opération, y compris les remboursements.
- **Colis** propose le bordereau PDF avec l’expéditeur, le destinataire et le trajet. Le code de retrait reste confidentiel.
- **Finances → Bilan** propose le rapport PDF ou Excel. Ouvrir les filtres, choisir le jour, le mois ou l’année en cours, puis appliquer. Pour une période passée, renseigner les deux dates. Les devises restent séparées.
- **Finances → Caisse journalière** propose la clôture d’une succursale en PDF ou Excel une fois la caisse fermée.

L’administrateur d’agence peut personnaliser le logo depuis le bilan. Le superAdmin doit sélectionner une agence et appliquer son filtre. Le nom, la couleur et les coordonnées proviennent du profil de l’agence. Les documents consolidés toutes agences utilisent Motoka. Limiter le partage des billets, manifestes et rapports aux personnes autorisées.

Installer les dépendances avec `npm ci`. Pour une compilation native existante, reconstruire l’application après ajout d’Expo Print et Expo Image Picker. Utiliser **Imprimer** pour choisir une imprimante ou enregistrer le PDF via le système.

## Étape 26 · Dépenses et rentabilité

Dans **Finances → Dépense**, sélectionner une course pour reprendre sa succursale de départ et son véhicule. Un administrateur peut aussi choisir un véhicule seul. Un chauffeur ne peut sélectionner que ses propres courses. Les catégories incluent péage, stationnement, mission et réparation. Pour le carburant, le volume acheté en litres est facultatif.

Dans **Finances → Bilan → Analyser la rentabilité**, appliquer les filtres du bilan et sélectionner la devise et le regroupement. Le résultat correspond aux recettes du journal moins les dépenses enregistrées, hors annulations. Les montants liés aux courses reposent sur la part de l’agence. Les dépenses de paie et d’entretien déjà enregistrées ne doivent pas être saisies de nouveau.

Les charges communes ne sont pas ventilées arbitrairement. Elles figurent dans « Non affecté » et dans le résultat global. Les litres renseignés indiquent les achats documentés. Le module ne mesure pas la consommation réelle du moteur. Les dates sont celles des écritures. Retirer le filtre de dates pour suivre un trajet dont les frais et les recettes couvrent plusieurs jours.

## Inscription autonome

Depuis la connexion, choisir **Créer mon agence**, renseigner l’agence et son premier administrateur, puis confirmer le code reçu par e-mail. Le récapitulatif utilise les tarifs et quotas Starter de l’API. Après création, le tableau de bord propose les premières démarches jusqu’à la première course. La planification nécessite deux succursales distinctes.

En développement avec `MAIL_MAILER=log`, le code est écrit dans le journal Laravel. La livraison réelle exige un transport de messagerie configuré sur le serveur. Voir la [documentation API](src/documentation.md).
