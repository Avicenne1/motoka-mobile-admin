// Compatibility checks for Expo 56 and the npm overrides in package.json.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const root = path.resolve(__dirname, '..');

test('Expo finds screen files and applies ignore patterns', () => {
  const glob = createRequire(require.resolve('@expo/config-plugins'))('glob');
  const { minimatch } = createRequire(require.resolve('@expo/fingerprint'))('minimatch');
  const files = glob.globSync('src/screens/**/*.tsx', { cwd: root, ignore: ['**/dashboard/**'], posix: true });
  assert.ok(files.some(file => minimatch(file, '**/courses/CourseListScreen.tsx')));
  assert.ok(!files.some(file => file.includes('dashboard')));
});

test('SVG CSS selectors compile with the installed parser', () => {
  const css = createRequire(require.resolve('react-native-svg'))('css-select');
  assert.equal(typeof css.compile('svg > path.route[fill]:not(.hidden)'), 'function');
});

test('Xcode property lists preserve data through simple-plist', () => {
  const plist = createRequire(require.resolve('xcode'))('simple-plist');
  const data = { CFBundleDisplayName: 'Motoka & Cie', enabled: true, modes: ['location'] };
  assert.deepEqual(plist.parse(plist.stringify(data)), data);
});

test('Expo DevTools validates plugin output with Zod', () => {
  const expo = createRequire(require.resolve('expo/package.json'));
  const cli = path.dirname(expo.resolve('@expo/cli/package.json'));
  const { DevToolsPluginOutputSchema: schema } = require(path.join(cli, 'build/src/start/server/DevToolsPlugin.schema.js'));
  const line = {type: 'text', level: 'info', text: 'Motoka'};
  assert.equal(schema.safeParse([line]).success, true);
  assert.equal(schema.safeParse([{...line, text: false}]).success, false);
});

test('Metro reads the app icon dimensions', () => {
  const file = path.join(root, 'assets/icon.png');
  const data = fs.readFileSync(file);
  const size = require('metro/private/Assets').getAssetSize('png', data, file);
  assert.equal(size.width, data.readUInt32BE(16));
  assert.equal(size.height, data.readUInt32BE(20));
});

test('React Navigation round-trips accented route parameters', async () => {
  const { pathToFileURL } = require('node:url');
  const modulePath = path.join(path.dirname(require.resolve('@react-navigation/core')), 'queryString.js');
  const query = await import(pathToFileURL(modulePath).href);
  const params = { ville: 'Likasi & Lubumbashi', filtre: 'Terminées' };
  assert.deepEqual({...query.parse(query.stringify(params))}, params);
});
