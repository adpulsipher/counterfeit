import { defineConfig, type Plugin } from 'vite';
import { community } from './lan/factory.mjs';
const factory = {name:'community', configureServer(server){server.middlewares.use(community())}, configurePreviewServer(server){server.middlewares.use(community())}};
/** Phones from before 2022 do not know dvh, the height of the screen without the address bar. Give them the plain height first; newer ones use the line after it. */
const heights: Plugin = { name: 'heights', enforce: 'pre', transform(code, id) { if (/\.css($|\?)/.test(id) && code.includes('dvh')) return { code: code.replace(/([;{])(\s*[\w-]+\s*:[^;{}]*?\d)dvh([^;{}]*)/g, (all, a, b, c) => `${a}${(b + 'vh' + c).replaceAll('dvh', 'vh')};${all.slice(1)}`), map: null }; } };
// Every browser with WebGL 2 from the last five years. src/client/compat.ts fills in the functions they lack.
const old = ['chrome88', 'edge88', 'firefox90', 'safari15', 'ios15'];
export default defineConfig({ plugins:[factory, heights], base: './', build: { target: old, cssTarget: old, chunkSizeWarningLimit: 1100 }, server: { port: 5173 } });
