export interface UploadProgressCallback {
  (percent: number, uploadedBytes: number, totalBytes: number): void;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function detectMediaCategory(mimeType: string, filename = ''): 'image' | 'video' | 'audio' | 'document' {
  const mime = (mimeType || '').toLowerCase();
  const ext = filename.toLowerCase().split('.').pop() || '';
  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'].includes(ext)) return 'image';
  if (mime.startsWith('video/') || ['mp4', 'webm', 'mov', 'mkv', 'avi'].includes(ext)) return 'video';
  if (mime.startsWith('audio/') || ['mp3', 'wav', 'ogg', 'm4a', 'aac'].includes(ext)) return 'audio';
  return 'document';
}

function xhrPut(
  url: string,
  body: Blob,
  contentType: string,
  onProgress?: (loaded: number) => void,
  signal?: AbortSignal
): Promise<any> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url, true);
    if (contentType) {
      xhr.setRequestHeader('Content-Type', contentType);
    }

    const onAbort = () => xhr.abort();
    if (signal) {
      if (signal.aborted) {
        reject(new DOMException('Upload cancelled by user.', 'AbortError'));
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(e.loaded);
      }
    };

    xhr.onload = () => {
      signal?.removeEventListener('abort', onAbort);
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText || '{}'));
        } catch {
          resolve({});
        }
      } else {
        let msg = `Upload failed (HTTP ${xhr.status})`;
        try {
          const parsed = JSON.parse(xhr.responseText);
          if (parsed?.error) msg = typeof parsed.error === 'string' ? parsed.error : parsed.error.message || msg;
        } catch {
          // ignore
        }
        reject(new Error(msg));
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener('abort', onAbort);
      reject(new Error('Network error occurred during cloud transfer.'));
    };

    xhr.onabort = () => {
      signal?.removeEventListener('abort', onAbort);
      reject(new DOMException('Upload cancelled by user.', 'AbortError'));
    };

    xhr.send(body);
  });
}

export async function uploadFileToDrive(
  file: File | Blob,
  filename: string,
  mimeType: string,
  onProgress?: UploadProgressCallback,
  signal?: AbortSignal
): Promise<string> {
  if (!file || file.size === 0) {
    throw new Error('Cannot upload an empty file.');
  }

  const safeFilename = filename || `classos-submission-${Date.now()}`;
  const safeMime = mimeType || file.type || 'application/octet-stream';
  const total = file.size;

  const initRes = await fetch('/api/upload/init', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      filename: safeFilename,
      mimeType: safeMime,
      fileSize: total,
    }),
  });

  if (!initRes.ok) {
    const errData = await initRes.json().catch(() => ({}));
    throw new Error(errData.error || `Failed to start cloud upload (HTTP ${initRes.status})`);
  }

  const { uploadId, uploadUri } = await initRes.json();
  if (!uploadId) {
    throw new Error('Server did not return an upload session ID.');
  }

  // Primary 1-hop direct browser -> Google Drive Edge CDN
  if (uploadUri) {
    try {
      const driveData = await xhrPut(
        uploadUri,
        file,
        safeMime,
        (loaded) => {
          if (onProgress) {
            const clamped = Math.min(loaded, total);
            onProgress(Math.min(99, Math.round((clamped / total) * 100)), clamped, total);
          }
        },
        signal
      );

      if (driveData?.id) {
        const completeRes = await fetch('/api/upload/complete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            fileId: driveData.id,
            filename: safeFilename,
            mimeType: safeMime,
            uploadId,
          }),
        });
        if (!completeRes.ok) {
          const errJson = await completeRes.json().catch(() => ({}));
          throw new Error(errJson.error || `Failed to finalize Drive permissions (HTTP ${completeRes.status})`);
        }
        const finalData = await completeRes.json();
        if (finalData?.url) {
          if (onProgress) onProgress(100, total, total);
          return finalData.url;
        }
      }
    } catch (directErr: any) {
      if (directErr?.name === 'AbortError' || signal?.aborted) throw directErr;
      console.warn('[Direct Upload] Falling back to server chunk relay:', directErr?.message || directErr);
    }
  }

  // Resilient chunked server relay fallback
  const fallbackInitRes = await fetch('/api/upload/init', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      filename: safeFilename,
      mimeType: safeMime,
      fileSize: total,
    }),
  });
  if (!fallbackInitRes.ok) {
    const errData = await fallbackInitRes.json().catch(() => ({}));
    throw new Error(errData.error || `Fallback upload init failed (HTTP ${fallbackInitRes.status})`);
  }
  const { uploadId: fallbackUploadId } = await fallbackInitRes.json();

  const chunkSize = total >= 50 * 1024 * 1024 ? 4 * 1024 * 1024 : 2 * 1024 * 1024;
  for (let start = 0; start < total; start += chunkSize) {
    if (signal?.aborted) {
      throw new DOMException('Upload cancelled by user.', 'AbortError');
    }
    const end = Math.min(start + chunkSize, total);
    const chunkBlob = file.slice(start, end);

    let lastErr: any = null;
    let chunkData: any = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      if (signal?.aborted) throw new DOMException('Upload cancelled by user.', 'AbortError');
      try {
        chunkData = await xhrPut(
          `/api/upload/chunk?uploadId=${encodeURIComponent(fallbackUploadId)}&start=${start}&end=${end}&total=${total}`,
          chunkBlob,
          'application/octet-stream',
          (loaded) => {
            if (onProgress) {
              const overall = Math.min(start + loaded, total);
              onProgress(Math.min(99, Math.round((overall / total) * 100)), overall, total);
            }
          },
          signal
        );
        lastErr = null;
        break;
      } catch (err: any) {
        if (err?.name === 'AbortError' || signal?.aborted) throw err;
        lastErr = err;
        await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
      }
    }

    if (lastErr) throw lastErr;
    if (chunkData?.complete && chunkData?.url) {
      if (onProgress) onProgress(100, total, total);
      return chunkData.url;
    }
  }

  throw new Error('Upload completed all chunks without receiving a cloud URL.');
}
