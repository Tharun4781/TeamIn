import React from 'react';
import { FileText, Download, Film, Volume2, Image as ImageIcon } from 'lucide-react';
import type { SubmissionAttachment } from '../types';
import { formatBytes } from '../utils/mediaUpload';

interface MediaPreviewProps {
  attachment: SubmissionAttachment;
}

export const MediaPreview: React.FC<MediaPreviewProps> = ({ attachment }) => {
  if (!attachment || !attachment.url) return null;

  return (
    <div className="border border-slate-200 rounded-md bg-white overflow-hidden">
      <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {attachment.mediaType === 'video' && <Film className="w-4 h-4 text-slate-600 shrink-0" />}
          {attachment.mediaType === 'image' && <ImageIcon className="w-4 h-4 text-slate-600 shrink-0" />}
          {attachment.mediaType === 'audio' && <Volume2 className="w-4 h-4 text-slate-600 shrink-0" />}
          {attachment.mediaType === 'document' && <FileText className="w-4 h-4 text-slate-600 shrink-0" />}
          <span className="text-xs font-medium text-slate-800 truncate">{attachment.name}</span>
          {attachment.size ? (
            <span className="text-[11px] font-mono text-slate-500 shrink-0">
              ({formatBytes(attachment.size)})
            </span>
          ) : null}
        </div>
        <a
          href={attachment.url}
          target="_blank"
          rel="noopener noreferrer"
          download={attachment.name}
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-950 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 transition-colors shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Open</span>
        </a>
      </div>

      {/* Original Aspect Ratio Preserved (No Cropping / No Artificial Compression) */}
      {attachment.mediaType === 'image' && (
        <div className="bg-slate-950/5 flex justify-center p-2">
          <img
            src={attachment.url}
            alt={attachment.name}
            className="max-h-[420px] w-auto h-auto object-contain rounded"
          />
        </div>
      )}

      {attachment.mediaType === 'video' && (
        <div className="bg-slate-950 flex justify-center">
          <video
            src={attachment.url}
            controls
            preload="metadata"
            className="max-h-[440px] w-full object-contain"
          />
        </div>
      )}

      {attachment.mediaType === 'audio' && (
        <div className="p-3 bg-slate-50">
          <audio src={attachment.url} controls className="w-full" />
        </div>
      )}

      {attachment.mediaType === 'document' && attachment.mimeType === 'application/pdf' && (
        <div className="bg-slate-100">
          <iframe
            src={attachment.url}
            title={attachment.name}
            className="w-full h-[360px] border-0"
          />
        </div>
      )}
    </div>
  );
};
