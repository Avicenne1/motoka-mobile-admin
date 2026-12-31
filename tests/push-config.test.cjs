const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {inspectPush,inspectFirebase} = require('../scripts/check-push.cjs');

test('P3 · le profil Android de développement utilise le canal motoka', () => {
  const root = path.resolve(__dirname,'..');
  const {exp} = require('expo/config').getConfig(root);
  const plugin = exp.plugins.find(p=>Array.isArray(p) && p[0]==='expo-notifications');
  assert.equal(plugin[1].defaultChannel,'motoka');
  assert.ok(exp.plugins.includes('expo-dev-client'));
  assert.equal(require('../eas.json').build.development.developmentClient,true);
  assert.equal(require('../eas.json').build.development.android.buildType,'apk');
  assert.ok(exp.extra.eas.projectId);
});

test('P3 · refuse les clés privées, les fichiers illisibles et les erreurs de package', t => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(),'motoka-fcm-'));
  const file = path.join(folder,'google-services.json');
  t.after(()=>{ if(fs.existsSync(file)) fs.unlinkSync(file); fs.rmdirSync(folder); });
  const name = 'com.motoka.admin';
  const config = {android:{package:name,googleServicesFile:file},plugins:[['expo-notifications',{defaultChannel:'motoka'}]],
    extra:{eas:{projectId:'00000000-0000-4000-a000-000000000001'}}};
  assert.match(inspectFirebase(file,name),/absent/);
  fs.writeFileSync(file,'{');
  assert.match(inspectFirebase(file,name),/illisible/);
  fs.writeFileSync(file,JSON.stringify({type:'service_account',private_key:'dummy'}));
  assert.match(inspectFirebase(file,name),/privée/);
  fs.writeFileSync(file,JSON.stringify({project_info:{project_number:'123',project_id:'test'},
    client:[{client_info:{android_client_info:{package_name:name},mobilesdk_app_id:'test'},api_key:[{current_key:'dummy'}]}]}));
  assert.match(inspectFirebase(file,'com.other'),/package/);
  assert.deepEqual(inspectPush(config,'https://example.org/api'),[]);
  assert.equal(inspectPush({...config,extra:{}},'https://example.org/api').length,1);
  assert.equal(inspectPush(config,'https://example.org').length,1);
});
