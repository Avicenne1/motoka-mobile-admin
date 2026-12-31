# P3 — Notifications Android de Motoka

Le projet [Expo Motoka](https://expo.dev/accounts/avinovic/projects/motoka-admin-mobile) est lié dans app.json. Le package Android est `com.motoka.admin`. Depuis PowerShell, se placer dans le dossier `motoka-mobile-admin`. Les vérifications locales ne déclenchent aucun envoi.

## État vérifié le 29 décembre 2026

Le fichier client Firebase du projet `motoka-e6d11` correspond à `com.motoka.admin`. La variable fichier `GOOGLE_SERVICES_JSON` a été créée et vérifiée dans l’environnement EAS **development**. Les étapes 1 et 2 servent à reproduire la configuration sur un autre poste ou lors d’un changement de projet. Le fichier n’est pas versionné.

Le contrôle natif Expo retrouve la configuration Android et le canal de notification. Les tests locaux couvrent les erreurs de configuration et les réponses simulées du service Expo. La livraison effective exige un essai sur appareil.

## 1. Enregistrer l’application Android

Dans la [console Firebase](https://console.firebase.google.com/), choisir le projet Motoka ou le créer. Dans les paramètres du projet, ajouter une application Android avec le package exact `com.motoka.admin`. Si elle existe déjà, utiliser cette entrée. Télécharger **google-services.json** et le placer à côté de app.json. Le projet Expo gère l’intégration native lors de la compilation.

```powershell
eas.cmd project:info
npm.cmd run push:check
```

Le contrôle compare le package et le client Firebase, puis vérifie la présence de l’identifiant Expo et du canal motoka. Il ne valide pas les droits dans les consoles distantes. L’URL par défaut `http://10.0.2.2:8000/api` cible l’émulateur Android. Sur téléphone, renseigner `EXPO_PUBLIC_API_URL` dans .env.local avec une adresse accessible, de préférence HTTPS, terminée par /api. Redémarrer Metro après modification.

## 2. Fournir la configuration client au build EAS

Le fichier Android est ignoré par Git. Après validation locale, le définir comme variable **de type fichier** du projet EAS dans l’environnement development. Utiliser le tableau de bord ou la commande suivante depuis le dossier du mobile.

```powershell
eas.cmd env:create --environment development --name GOOGLE_SERVICES_JSON --type file --visibility secret --value ./google-services.json
```

Si la variable existe déjà, vérifier sa provenance avant de la modifier. Pour la production, répéter la vérification dans l’environnement production. La configuration dynamique utilise le chemin injecté par EAS et le fichier local en développement.

## 3. Autoriser les notifications FCM v1

La clé du compte de service Google est distincte de google-services.json. Depuis les paramètres du même projet Firebase, ouvrir **Comptes de service**. Utiliser un compte autorisé à envoyer les notifications FCM v1. Conserver toute clé privée hors du dépôt et ne jamais la copier dans le chat, dans Expo Public ou dans les fichiers du mobile.

Dans [Expo Credentials](https://expo.dev/accounts/avinovic/projects/motoka-admin-mobile/credentials), ouvrir les identifiants Android du projet et associer cette clé sous **FCM V1 service account key**. La commande `eas.cmd credentials -p android` permet aussi de gérer ces identifiants. Si EAS demande une clé de signature Android, vérifier si une clé existe pour les versions déjà distribuées avant d’en créer une.

## 4. Compiler et tester

Utiliser un appareil Android ou un émulateur disposant de Google Play Services. Expo Go permet de consulter les alertes internes. Pour les notifications distantes, compiler un client de développement après la configuration Firebase.

```powershell
eas.cmd build --platform android --profile development
```

Installer l’APK obtenu, puis lancer `npm.cmd run start:dev`. Cette compilation utilise le service EAS et nécessite la connexion au projet. Elle est distincte de l’export JavaScript local.

1. Dans **Plus → Notifications → Réglages des notifications push**, sélectionner **Activer sur cet appareil** et accepter la permission Android.
2. Sur la base de recette, utiliser un deuxième compte pour affecter une course à un chauffeur de test. Mettre le mobile destinataire en arrière-plan.
3. Vérifier que Laravel exécute `motoka:push` chaque minute via le planificateur. Une exécution manuelle traite toute la file de l’environnement ciblé. Si la sécurité renforcée Expo est activée, définir EXPO_ACCESS_TOKEN côté Laravel uniquement.
4. Vérifier la réception, ouvrir l’alerte et contrôler le compte et la course affichés. Vérifier le reçu Expo après le délai de traitement. L’acceptation du message par le service ne garantit pas son affichage sur le téléphone.
5. Désactiver une catégorie, répéter le scénario et vérifier que l’alerte reste disponible uniquement dans la boîte interne. Tester aussi la déconnexion et le changement de compte.

## Références officielles

[Configuration des notifications Expo](https://docs.expo.dev/push-notifications/push-notifications-setup/) · [Clé FCM v1](https://docs.expo.dev/push-notifications/fcm-credentials/) · [Variables de fichier EAS](https://docs.expo.dev/eas/environment-variables/manage/)
