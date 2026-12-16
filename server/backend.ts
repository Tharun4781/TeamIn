import type { ServerResponse } from 'node:http';
import type { Plugin, ViteDevServer } from 'vite';
import { handleApiRequest } from './apiHandler.js';

const sseClients = new Set<ServerResponse>();

const heartbeatInterval = setInterval(() => {
  for (const client of sseClients) {
    try {
      client.write(': heartbeat\n\n');
    } catch {
      sseClients.delete(client);
    }
  }
}, 20000);
if (heartbeatInterval.unref) {
  heartbeatInterval.unref();
}

function broadcastEvent(type: string, payload: unknown) {
  const data = JSON.stringify({ type, payload, timestamp: Date.now() });
  const msg = `data: ${data}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(msg);
    } catch {
      sseClients.delete(client);
    }
  }
}

export function classLinkApiPlugin(): Plugin {
  return {
    name: 'teamin-api-middleware',
    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url || '/';
        const parsedUrl = new URL(url, `http://${req.headers.host || 'localhost'}`);
        const method = (req.method || 'GET').toUpperCase();

        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');

        if (method === 'OPTIONS') {
          res.statusCode = 204;
          res.end();
          return;
        }

        const handled = await handleApiRequest(req, res, parsedUrl, method, sseClients, broadcastEvent);
        if (!handled) {
          next();
        }
      });
    },
  };
}
