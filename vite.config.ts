import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
const commitmentPreview = process.env.VERCEL_ENV === 'preview' &&
  process.env.VERCEL_GIT_COMMIT_REF === 'feat/buyer-commitment-preview';
const previewUrl = process.env.SALESOS_COMMITMENT_PREVIEW_URL;
const previewKey = process.env.SALESOS_COMMITMENT_PREVIEW_PUBLISHABLE_KEY;

export default defineConfig({
  plugins: [react()],
  define: {
    __COMMITMENT_PREVIEW_BUILD__: JSON.stringify(commitmentPreview),
    ...(commitmentPreview && previewUrl && previewKey ? {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(previewUrl),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(previewKey),
    } : {}),
  },
  server: {port: 5173, strictPort: true},
});
