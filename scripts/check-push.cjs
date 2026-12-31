const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

function inspectFirebase(file, packageName) {
  if (!file || !fs.existsSync(file)) return 'Fichier google-services.json absent. Téléchargez la configuration Android depuis Firebase.';
  let config;
  try {
    config = JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/, ''));
  } catch {
    return 'Fichier Firebase illisible. Téléchargez à nouveau le fichier Android.';
  }
  if (config?.private_key || config?.type === 'service_account')
    return 'Clé privée détectée. Retirez ce fichier du projet. La clé FCM v1 est réservée aux identifiants EAS.';
  if (!config?.project_info?.project_number || !config?.project_info?.project_id || !Array.isArray(config.client))
    return 'Configuration Firebase Android incomplète.';
  const match = config.client.find(row => row?.client_info?.android_client_info?.package_name === packageName);
  if (!match) return 'Aucun client Firebase ne correspond au package Android ' + packageName + '.';
  if (!match.client_info.mobilesdk_app_id || !Array.isArray(match.api_key) || !match.api_key.some(key => key?.current_key))
    return 'Identifiant ou configuration du client Android manquant dans Firebase.';
  return null;
}

function inspectPush(config, apiUrl) {
  const issues = [];
  const id = config.extra?.eas?.projectId;
  if (!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id ?? ''))
    issues.push('Identifiant EAS absent ou invalide. Liez le projet Expo.');
  if (!config.android?.package) issues.push('Package Android absent.');
  const file = config.android?.googleServicesFile;
  const problem = inspectFirebase(file && path.resolve(root,file), config.android?.package);
  if (problem) issues.push(problem);
  const plugin = config.plugins?.find(p => Array.isArray(p) && p[0]==='expo-notifications');
  if (plugin?.[1]?.defaultChannel !== 'motoka') issues.push('Canal Android motoka absent.');
  try {
    const url = new URL(apiUrl);
    if (!['http:','https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash ||
        !url.pathname.replace(/\/$/,'').endsWith('/api')) throw new Error();
  } catch {
    issues.push('Indiquez une URL EXPO_PUBLIC_API_URL se terminant par /api.');
  }
  return issues;
}

if (require.main === module) {
  process.env.NODE_ENV ||= 'development';
  require('@expo/env').load(root, {silent:true});
  const {exp} = require('expo/config').getConfig(root);
  const url = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:8000/api';
  const issues = inspectPush(exp,url);
  console.log('Package Android · ' + exp.android?.package);
  if (/^https?:\/\/(10\.0\.2\.2|127\.0\.0\.1|localhost)(:|\/)/.test(url))
    console.warn('API locale. Sur téléphone, configurez une adresse accessible depuis cet appareil.');
  if (issues.length) {
    for (const issue of issues) console.error('• ' + issue);
    process.exitCode = 1;
  } else {
    console.log('Configuration locale cohérente. Vérifiez aussi la clé FCM v1 dans EAS et la réception sur appareil.');
  }
}
module.exports = {inspectPush, inspectFirebase};
