import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({plugins:[react()], define:{__COMMITMENT_PREVIEW_BUILD__:JSON.stringify(process.env.VERCEL_ENV==='preview'&&process.env.VERCEL_GIT_COMMIT_REF==='feat/buyer-commitment-preview')}, server:{port:5173,strictPort:true}});
