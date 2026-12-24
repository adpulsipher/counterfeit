import { defineConfig } from 'vite';
import { community } from './lan/factory.mjs';
const factory = {name:'community', configureServer(server){server.middlewares.use(community())}, configurePreviewServer(server){server.middlewares.use(community())}};
export default defineConfig({ plugins:[factory], base: './', build: { target: 'es2022', chunkSizeWarningLimit: 1100 }, server: { port: 5173 } });
