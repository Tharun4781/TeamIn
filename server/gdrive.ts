import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OAUTH_FILE = path.join(__dirname, 'gdrive-oauth.json');

export interface GDriveConfig {
  client_id: string;
  client_secret: string;
  folder_id: string;
  refresh_token: string;
  access_token?: string;
  token_expiry?: number;
}

let cachedConfig: GDriveConfig | null = null;
let cachedAccessToken: string | null = null;
let tokenExpiresAt = 0;

export function getGDriveConfig(): GDriveConfig | null {
  // 1. Support Cloud Hosting Environment Variables (Render, Vercel, Railway)
  if (process.env.GDRIVE_REFRESH_TOKEN && process.env.GDRIVE_CLIENT_ID) {
    return {
      client_id: process.env.GDRIVE_CLIENT_ID,
      client_secret: process.env.GDRIVE_CLIENT_SECRET || '',
      refresh_token: process.env.GDRIVE_REFRESH_TOKEN,
      folder_id: process.env.GDRIVE_FOLDER_ID || '1TTyiz2iG6Y8U6-JTzfep7-hYVuKKA7YN'
    };
  }

  // 2. Support local JSON credentials file
  if (cachedConfig) return cachedConfig;
  if (!fs.existsSync(OAUTH_FILE)) return null;
  try {
    cachedConfig = JSON.parse(fs.readFileSync(OAUTH_FILE, 'utf-8'));
    return cachedConfig;
  } catch (e) {
    console.error('[GDrive] Error reading oauth config:', e);
    return null;
  }
}

export function isGDriveConfigured(): boolean {
  const config = getGDriveConfig();
  return Boolean(config && config.refresh_token && config.client_id && config.client_secret);
}

export async function getValidAccessToken(): Promise<string | null> {
  const config = getGDriveConfig();
  if (!config || !config.refresh_token) return null;

  const now = Date.now();
  if (cachedAccessToken && now < tokenExpiresAt - 60000) {
    return cachedAccessToken;
  }

  try {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: config.client_id,
        client_secret: config.client_secret,
        refresh_token: config.refresh_token,
        grant_type: 'refresh_token'
      })
    });
    const data = (await res.json()) as any;
    if (data.access_token) {
      cachedAccessToken = data.access_token;
      tokenExpiresAt = now + (data.expires_in || 3600) * 1000;
      return cachedAccessToken;
    }
    console.error('[GDrive] Failed to refresh token, response:', data);
    return null;
  } catch (err) {
    console.error('[GDrive] Network error refreshing token:', err);
    return null;
  }
}

export async function uploadMediaToGDrive(options: {
  buffer: Buffer;
  filename: string;
  mimeType: string;
}): Promise<{ fileId: string; name: string; webViewLink: string; directUrl: string }> {
  const config = getGDriveConfig();
  if (!config) {
    throw new Error('Google Drive not configured');
  }

  const token = await getValidAccessToken();
  if (!token) {
    throw new Error('Could not obtain Google Drive access token');
  }

  const boundary = '-------' + Math.random().toString(36).substring(2) + Date.now();
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;

  const safeFilename = options.filename || `upload-${Date.now()}`;
  const safeMime = options.mimeType || 'application/octet-stream';

  const metadata = {
    name: safeFilename,
    parents: [config.folder_id],
    mimeType: safeMime
  };

  const metadataPart = Buffer.from(
    delimiter +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(metadata) +
    delimiter +
    `Content-Type: ${safeMime}\r\n` +
    'Content-Transfer-Encoding: binary\r\n\r\n'
  );

  const closePart = Buffer.from(closeDelimiter);
  const multipartBody = Buffer.concat([metadataPart, options.buffer, closePart]);

  const uploadRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,webContentLink,size',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
        'Content-Length': String(multipartBody.length)
      },
      body: multipartBody
    }
  );

  const uploadData = (await uploadRes.json()) as any;
  if (!uploadData.id) {
    throw new Error('Drive API upload failed: ' + JSON.stringify(uploadData));
  }

  // Set file permission to public read
  try {
    await fetch(`https://www.googleapis.com/drive/v3/files/${uploadData.id}/permissions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ role: 'reader', type: 'anyone' })
    });
  } catch (e) {
    console.warn('[GDrive] Could not set public permission:', e);
  }

  const directUrl = safeMime.startsWith('image/')
    ? `https://lh3.googleusercontent.com/d/${uploadData.id}`
    : `/api/media/${uploadData.id}`;

  return {
    fileId: uploadData.id,
    name: uploadData.name,
    webViewLink: uploadData.webViewLink || '',
    directUrl
  };
}

export async function fetchGDriveMediaStream(fileId: string, rangeHeader?: string) {
  const token = await getValidAccessToken();
  if (!token) return null;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`
  };
  if (rangeHeader) {
    headers['Range'] = rangeHeader;
  }

  return fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers
  });
}
