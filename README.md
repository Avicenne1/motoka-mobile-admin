# Motoka · Administration mobile

Application Expo pour les responsables de la plateforme, les agences, les succursales, les dispatchers et les chauffeurs. État du 18 décembre 2026 sur `adminAgence`, avec le backend [backend-motoka sur backEvoluer](https://github.com/aristarque26/backend-motoka/tree/backEvoluer).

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

## Conseils pour le web

- Reprendre le comportement de [client.ts](src/api/client.ts), [response.ts](src/api/response.ts) et [apiError.ts](src/utils/apiError.ts). Le stockage natif du jeton est spécifique au mobile. Vider les données mises en cache lors d’un changement de compte.
- Vérifier les permissions au niveau de l’action. Un administrateur peut voir une course à destination sans pouvoir l’éditer au départ. Le niveau du ticket et `peut_gerer` déterminent les actions de support.
- Réutiliser les règles des formulaires, dont [les sélecteurs de périmètre](src/screens/users/shared.tsx) et [les dates](src/components/forms/DateField.tsx). Prendre les couleurs dans [le thème](src/stores/themeStore.ts).
- Actualiser après mutation. Les écrans de suivi utilisent aussi des requêtes périodiques. L’étape 18 de notifications reste à réaliser.

## Vérification

```powershell
npx tsc --noEmit
node --test tests/mobile.test.cjs
node --test tests/course.integration.cjs
```

Les tests mobiles simulent les dépendances natives et les réponses HTTP. La recette d’intégration utilise les modules API du mobile et un vrai serveur Laravel. Elle attend `../motoka-backend/backend-motoka` depuis cette racine, PHP avec SQLite et les dépendances Composer de développement. Elle crée ses propres comptes et une base temporaire, puis vérifie le transport, le retrait, la caisse et les deux niveaux de support. Elle ne pilote pas l’émulateur.

Pour une vérification manuelle, suivre [la recette](src/documentation.md#recette) sur une base de développement. Les changements non publiés peuvent différer de `main`.
