const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

// Bundle terminal.html as a static asset so WebView can require() it.
config.resolver.assetExts.push('html');

module.exports = withNativeWind(config, { input: './global.css' });
