import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';
export default defineConfig({plugins:[react()],build:{outDir:'dist-local',emptyOutDir:true,rollupOptions:{input:fileURLToPath(new URL('./local.html',import.meta.url))}}});
