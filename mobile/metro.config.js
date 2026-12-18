const path = require('path');
const {getDefaultConfig} = require('expo/metro-config');
const config = getDefaultConfig(__dirname);
// Expo SDK 51's hoisted serializer resolves the Hermes compiler from its own module path.
process.env.NODE_PATH = [path.join(__dirname,'node_modules'),process.env.NODE_PATH].filter(Boolean).join(path.delimiter);
require('module').Module._initPaths();
const root = path.resolve(__dirname, '..');
config.watchFolders = [root];
config.resolver.nodeModulesPaths = [path.join(__dirname,'node_modules'),path.join(root,'node_modules')];
// Resolve shared Expo packages against this app's React and React Native.
config.resolver.resolveRequest = (context, name, platform) => {
  const appModule = /^(react|react-native)(\/|$)/.test(name);
  return context.resolveRequest(appModule ? {...context, originModulePath:path.join(__dirname,'index.js')} : context, name, platform);
};
module.exports = config;
