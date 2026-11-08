import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { classLinkApiPlugin } from './server/backend.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), classLinkApiPlugin()],
  server: {
    host: true,
    allowedHosts: [
      'varnish-pediatric-engraver.ngrok-free.dev',
      '.ngrok-free.dev',
      '.ngrok-free.app',
      '.ngrok.app',
      '.ngrok.io',
    ],
    watch: {
      ignored: ['**/ngrok.exe', '**/*.exe', '**/data/**', '**/classlink_db.json'],
    },
  },
})
