const ts = require('typescript');
const { readFileSync } = require('node:fs');
require.extensions['.ts'] = (mod, file) => {
  const result = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  });
  mod._compile(result.outputText, file);
};

const legacy = new Map();
const secure = new Map();
require.cache[require.resolve('expo-secure-store')] = { loaded: true, exports: {
  getItemAsync: async key => secure.get(key),
  setItemAsync: async (key, value) => secure.set(key, value),
  deleteItemAsync: async key => secure.delete(key),
}};
require.cache[require.resolve('@react-native-async-storage/async-storage')] = { loaded: true, exports: {
  getItem: async key => legacy.get(key),
  setItem: async (key, value) => { legacy.set(key, value); },
  multiRemove: async keys => keys.forEach(key => legacy.delete(key)),
}};

module.exports = { legacy, secure };
