import { defineConfig } from '@rsbuild/core';
import { pluginReactLynx } from '@lynx-js/react-rsbuild-plugin';
export default defineConfig({
  server: { publicDir: false },
  plugins: [pluginReactLynx({ enableCSSInheritance: true })],
  environments: { web: { source: { entry: { main: './src/App.jsx' } }, output: { distPath: { root: './public/lynx' }, assetPrefix: '/lynx/' } } },
});

