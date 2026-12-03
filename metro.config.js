const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// three's CommonJS entry (three.cjs) calls process.emitWarning, which does not exist in
// Hermes, and @react-three/fiber require()s it. Send every `three` import to the ES
// module build so the app also bundles exactly one copy of three.
const threeModule = path.join(__dirname, 'node_modules/three/build/three.module.js');
config.resolver.resolveRequest = (context, moduleName, platform) =>
  moduleName === 'three'
    ? { type: 'sourceFile', filePath: threeModule }
    : context.resolveRequest(context, moduleName, platform);

module.exports = config;
