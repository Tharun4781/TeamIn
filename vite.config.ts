import react from '@vitejs/plugin-react'
import { defineConfig, type PluginOption } from 'vite'

// https://vite.dev/config/
export default defineConfig(async ({ command }) => {
  const plugins: PluginOption[] = [react()]
  if (command === 'serve') {
    const { classLinkApiPlugin } = await import('./server/backend.ts')
    plugins.push(classLinkApiPlugin())
  }

  return {
    plugins,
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
  }
})
