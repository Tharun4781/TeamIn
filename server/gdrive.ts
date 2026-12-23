import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OAUTH_FILE = path.join(__dirname, 'gdrive-oauth.json');

const SYSTEM_DB_FOLDER_NAME = 'TeamIn-System-DB';
const SYSTEM_DB_FILE_NAME = 'teamin_database.json';

export interface GDriveConfig {
  client_id: string;
  client_secret: string;
  folder_id: string;
  refresh_token: string;
  access_token?: string;
  token_expiry?: number;
}

interface ResumableSession {
  uploadUri: string;
  filename: string;
  mimeType: string;
  fileSize: number;
  createdAt: number;
  lastActivityAt: number;
}

const moduleStartTime = Date.now();
let cachedConfig: GDriveConfig | null = null;
let cachedConfigMtime = 0;
let cachedRefreshToken: string | null = null;
let cachedAccessToken: string | null = null;
let tokenExpiresAt = 0;

let cachedSystemFolderId: string | null = null;
let cachedSystemDbFileId: string | null = null;

const resumableSessions = new Map<string, ResumableSession>();

const sessionCleanupInterval = setInterval(() => {
  const cutoff = Date.now() - 2 * 60 * 60 * 1000;
  for (const [id, session] of resumableSessions.entries()) {
    if ((session.lastActivityAt || session.createdAt) < cutoff) {
      resumableSessions.delete(id);
    }
  }
}, 15 * 60 * 1000);
if (sessionCleanupInterval.unref) {
  sessionCleanupInterval.unref();
}

function readLocalOAuthConfig(): GDriveConfig | null {
  if (!fs.existsSync(OAUTH_FILE)) {
    cachedConfig = null;
    cachedConfigMtime = 0;
    return null;
  }
  try {
    const stat = fs.statSync(OAUTH_FILE);
    if (!cachedConfig || stat.mtimeMs !== cachedConfigMtime) {
      cachedConfig = JSON.parse(fs.readFileSync(OAUTH_FILE, 'utf-8'));
      cachedConfigMtime = stat.mtimeMs;
    }
    return cachedConfig;
  } catch (e) {
    console.error('[GDrive] Error reading oauth config:', e);
    return null;
  }
}

export function getGDriveConfig(): GDriveConfig | null {
  const fileConfig = readLocalOAuthConfig();

  // Hot-reload local OAuth tokens updated by auth-gdrive.js after server startup
  if (fileConfig && fileConfig.refresh_token && fileConfig.client_id && cachedConfigMtime > moduleStartTime) {
    return fileConfig;
  }

  // 1. Support Cloud Hosting Environment Variables (Render, Vercel, Railway)
  if (process.env.GDRIVE_REFRESH_TOKEN && process.env.GDRIVE_CLIENT_ID) {
    return {
      client_id: process.env.GDRIVE_CLIENT_ID,
      client_secret: process.env.GDRIVE_CLIENT_SECRET || '',
      refresh_token: process.env.GDRIVE_REFRESH_TOKEN,
      folder_id: process.env.GDRIVE_FOLDER_ID || '1TTyiz2iG6Y8U6-JTzfep7-hYVuKKA7YN',
    };
  }

  // 2. Support local JSON credentials file
  return fileConfig;
}

export function isGDriveConfigured(): boolean {
  const config = getGDriveConfig();
  return Boolean(config && config.refresh_token && config.client_id && config.client_secret);
}

export async function getValidAccessToken(): Promise<string | null> {
  const config = getGDriveConfig();
  if (!config || !config.refresh_token) return null;

  if (cachedRefreshToken !== config.refresh_token) {
    cachedRefreshToken = config.refresh_token;
    cachedAccessToken = null;
    tokenExpiresAt = 0;
  }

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
        grant_type: 'refresh_token',
      }),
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

async function setPublicReadPermission(fileId: string, token: string): Promise<void> {
  try {
    await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}/permissions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ role: 'reader', type: 'anyone' }),
    });
  } catch (e) {
    console.warn('[GDrive] Could not set public permission:', e);
  }
}

function buildDirectUrl(fileId: string, mimeType: string): string {
  return String(mimeType || '').startsWith('image/')
    ? `https://lh3.googleusercontent.com/d/${fileId}`
    : `/api/media/${fileId}`;
}

export async function initResumableUploadSession(options: {
  filename: string;
  mimeType: string;
  fileSize?: number;
  clientOrigin?: string;
}): Promise<{ uploadId: string; uploadUri: string }> {
  const config = getGDriveConfig();
  if (!config) {
    throw new Error('Google Drive not configured');
  }

  const token = await getValidAccessToken();
  if (!token) {
    throw new Error('Could not obtain Google Drive access token');
  }

  const safeFilename = options.filename || `upload-${Date.now()}`;
  const safeMime = options.mimeType || 'application/octet-stream';

  const initHeaders: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json; charset=UTF-8',
    'X-Upload-Content-Type': safeMime,
  };
  if (options.clientOrigin) {
    initHeaders['Origin'] = options.clientOrigin;
  }
  if (typeof options.fileSize === 'number' && options.fileSize > 0) {
    initHeaders['X-Upload-Content-Length'] = String(options.fileSize);
  }

  const initRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,webViewLink,webContentLink,size',
    {
      method: 'POST',
      headers: initHeaders,
      body: JSON.stringify({
        name: safeFilename,
        parents: [config.folder_id],
        mimeType: safeMime,
      }),
    }
  );

  if (!initRes.ok) {
    const errText = await initRes.text();
    throw new Error(`Drive Resumable Init failed (${initRes.status}): ${errText}`);
  }

  const uploadUri = initRes.headers.get('location');
  if (!uploadUri) {
    throw new Error('Drive API did not return a resumable upload Location header');
  }

  const uploadId = crypto.randomUUID();
  const now = Date.now();
  resumableSessions.set(uploadId, {
    uploadUri,
    filename: safeFilename,
    mimeType: safeMime,
    fileSize: Number(options.fileSize) || 0,
    createdAt: now,
    lastActivityAt: now,
  });

  return { uploadId, uploadUri };
}

export async function finalizeDirectUpload(options: {
  fileId: string;
  filename?: string;
  mimeType?: string;
  uploadId?: string;
}): Promise<{ fileId: string; name: string; directUrl: string }> {
  if (!options.fileId) {
    throw new Error('Missing fileId to finalize upload');
  }
  if (options.uploadId) {
    resumableSessions.delete(options.uploadId);
  }
  const token = await getValidAccessToken();
  if (token) {
    await setPublicReadPermission(options.fileId, token);
  }
  return {
    fileId: options.fileId,
    name: options.filename || options.fileId,
    directUrl: buildDirectUrl(options.fileId, options.mimeType || ''),
  };
}

export async function uploadResumableChunk(options: {
  uploadId: string;
  chunkBuffer: Buffer;
  start: number;
  end: number;
  total: number;
}): Promise<
  | { complete: false; uploadedBytes: number; totalBytes: number }
  | { complete: true; fileId: string; name: string; webViewLink: string; directUrl: string }
> {
  const session = resumableSessions.get(options.uploadId);
  if (!session) {
    throw new Error('Upload session expired or not found');
  }
  session.lastActivityAt = Date.now();

  const headers: Record<string, string> = {
    'Content-Length': String(options.chunkBuffer.length),
    'Content-Range': `bytes ${options.start}-${options.end - 1}/${options.total}`,
    'Content-Type': session.mimeType,
  };

  let putRes = await fetch(session.uploadUri, {
    method: 'PUT',
    headers,
    body: new Uint8Array(options.chunkBuffer),
  });

  if (putRes.status === 400 || putRes.status === 416) {
    const statusRes = await fetch(session.uploadUri, {
      method: 'PUT',
      headers: {
        'Content-Length': '0',
        'Content-Range': `bytes */${options.total}`,
      },
    });
    if (statusRes.status === 308) {
      const committedRange = statusRes.headers.get('range') || '';
      const match = committedRange.match(/bytes=0-(\d+)/);
      const committedEnd = match ? Number(match[1]) + 1 : 0;
      if (committedEnd >= options.end) {
        return {
          complete: false,
          uploadedBytes: committedEnd,
          totalBytes: options.total,
        };
      }
    } else if (statusRes.ok) {
      putRes = statusRes;
    }
  }

  if (putRes.status === 308) {
    return {
      complete: false,
      uploadedBytes: options.end,
      totalBytes: options.total,
    };
  }

  if (!putRes.ok) {
    const errText = await putRes.text();
    throw new Error(`Drive chunk upload failed (${putRes.status}): ${errText}`);
  }

  const uploadData = (await putRes.json()) as any;
  resumableSessions.delete(options.uploadId);

  if (!uploadData || !uploadData.id) {
    throw new Error('Drive chunk upload finished without file ID: ' + JSON.stringify(uploadData));
  }

  const token = await getValidAccessToken();
  if (token) {
    await setPublicReadPermission(uploadData.id, token);
  }

  return {
    complete: true,
    fileId: uploadData.id,
    name: uploadData.name,
    webViewLink: uploadData.webViewLink || '',
    directUrl: buildDirectUrl(uploadData.id, session.mimeType),
  };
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

  const safeFilename = options.filename || `upload-${Date.now()}`;
  const safeMime = options.mimeType || 'application/octet-stream';

  if (options.buffer.length > 2 * 1024 * 1024) {
    const { uploadId } = await initResumableUploadSession({
      filename: safeFilename,
      mimeType: safeMime,
      fileSize: options.buffer.length,
    });
    const CHUNK_SIZE = 2 * 1024 * 1024;
    for (let start = 0; start < options.buffer.length; start += CHUNK_SIZE) {
      const end = Math.min(start + CHUNK_SIZE, options.buffer.length);
      const chunk = options.buffer.subarray(start, end);
      const result = await uploadResumableChunk({
        uploadId,
        chunkBuffer: chunk,
        start,
        end,
        total: options.buffer.length,
      });
      if (result.complete) {
        return {
          fileId: result.fileId,
          name: result.name,
          webViewLink: result.webViewLink,
          directUrl: result.directUrl,
        };
      }
    }
    throw new Error('Resumable upload ended without completion confirmation');
  }

  const boundary = '-------' + Math.random().toString(36).substring(2) + Date.now();
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;

  const metadata = {
    name: safeFilename,
    parents: [config.folder_id],
    mimeType: safeMime,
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
        'Content-Length': String(multipartBody.length),
      },
      body: new Uint8Array(multipartBody),
    }
  );

  const uploadData = (await uploadRes.json()) as any;
  if (!uploadData.id) {
    throw new Error('Drive API upload failed: ' + JSON.stringify(uploadData));
  }

  await setPublicReadPermission(uploadData.id, token);

  return {
    fileId: uploadData.id,
    name: uploadData.name,
    webViewLink: uploadData.webViewLink || '',
    directUrl: buildDirectUrl(uploadData.id, safeMime),
  };
}

export async function fetchGDriveMediaStream(fileId: string, rangeHeader?: string) {
  const token = await getValidAccessToken();
  if (!token) return null;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };
  if (rangeHeader) {
    headers['Range'] = rangeHeader;
  }

  return fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers,
  });
}

async function getOrCreateSystemFolderId(token: string): Promise<string | null> {
  if (cachedSystemFolderId) return cachedSystemFolderId;

  const q = encodeURIComponent(
    `name = '${SYSTEM_DB_FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  const searchRes = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (searchRes.ok) {
    const searchData = (await searchRes.json()) as any;
    if (Array.isArray(searchData.files) && searchData.files.length > 0) {
      cachedSystemFolderId = searchData.files[0].id;
      return cachedSystemFolderId;
    }
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: SYSTEM_DB_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  if (createRes.ok) {
    const created = (await createRes.json()) as any;
    cachedSystemFolderId = created.id;
    return cachedSystemFolderId;
  }
  return null;
}

async function getSystemDbFileId(token: string, folderId: string): Promise<string | null> {
  if (cachedSystemDbFileId) return cachedSystemDbFileId;

  const q = encodeURIComponent(
    `name = '${SYSTEM_DB_FILE_NAME}' and '${folderId}' in parents and trashed = false`
  );
  const searchRes = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (searchRes.ok) {
    const searchData = (await searchRes.json()) as any;
    if (Array.isArray(searchData.files) && searchData.files.length > 0) {
      cachedSystemDbFileId = searchData.files[0].id;
      return cachedSystemDbFileId;
    }
  }
  return null;
}

export async function loadDbFromGDrive(): Promise<any | null> {
  if (!isGDriveConfigured()) return null;
  try {
    const token = await getValidAccessToken();
    if (!token) return null;

    const folderId = await getOrCreateSystemFolderId(token);
    if (!folderId) return null;

    const fileId = await getSystemDbFileId(token, folderId);
    if (!fileId) return null;

    const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;

    const data = await res.json();
    return data && typeof data === 'object' ? data : null;
  } catch (err: any) {
    console.warn('[GDrive DB] Could not load backup DB from Drive:', err?.message || err);
    return null;
  }
}

export async function saveDbToGDrive(dbState: unknown): Promise<boolean> {
  if (!isGDriveConfigured()) return false;
  try {
    const token = await getValidAccessToken();
    if (!token) return false;

    const folderId = await getOrCreateSystemFolderId(token);
    if (!folderId) return false;

    const existingFileId = await getSystemDbFileId(token, folderId);
    const jsonString = JSON.stringify(dbState);

    if (existingFileId) {
      const patchRes = await fetch(
        `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=media`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json; charset=UTF-8',
          },
          body: jsonString,
        }
      );
      if (patchRes.ok) return true;
      if (patchRes.status === 404) {
        cachedSystemDbFileId = null;
      } else {
        return false;
      }
    }

    const boundary = '-------' + Math.random().toString(36).substring(2) + Date.now();
    const delimiter = `\r\n--${boundary}\r\n`;
    const closeDelimiter = `\r\n--${boundary}--`;
    const multipartBody =
      delimiter +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify({
        name: SYSTEM_DB_FILE_NAME,
        parents: [folderId],
        mimeType: 'application/json',
      }) +
      delimiter +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      jsonString +
      closeDelimiter;

    const createRes = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body: multipartBody,
      }
    );
    if (createRes.ok) {
      const created = (await createRes.json()) as any;
      cachedSystemDbFileId = created.id;
      return true;
    }
    return false;
  } catch (err: any) {
    console.warn('[GDrive DB] Could not sync DB to Drive:', err?.message || err);
    return false;
  }
}
