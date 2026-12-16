import type { IncomingMessage, ServerResponse } from 'node:http';

export function sendJson(res: ServerResponse, statusCode: number, data: unknown): void;

export function handleApiRequest(
  req: IncomingMessage,
  res: ServerResponse,
  parsedUrl: URL,
  method: string,
  sseClients: Set<ServerResponse>,
  broadcastEvent: (type: string, payload: unknown) => void
): Promise<boolean>;
