import React, { useState } from 'react';
import {
  FileText,
  ExternalLink,
  Film,
  Volume2,
  Image as ImageIcon,
  Maximize2,
  X,
} from 'lucide-react';
import type { SubmissionAttachment } from '../types';
import { formatBytes } from '../utils/mediaUpload';

interface MediaPreviewProps {
  attachment: SubmissionAttachment;
  compact?: boolean;
}

function extractDriveFileId(url: string): string | null {
  if (!url) return null;
  const mediaMatch = url.match(/\/api\/media\/([^/?#]+)/);
  if (mediaMatch) return mediaMatch[1];
  const driveMatch = url.match(/drive\.google\.com\/file\/d\/([^/?#]+)/);
  if (driveMatch) return driveMatch[1];
  const lh3Match = url.match(/lh3\.googleusercontent\.com\/d\/([^/?#=]+)/);
  if (lh3Match) return lh3Match[1];
  return null;
}

export const MediaPreview: React.FC<MediaPreviewProps> = ({ attachment, compact = false }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  if (!attachment || !attachment.url) return null;

  const driveFileId = extractDriveFileId(attachment.url);
  const drivePreviewUrl = driveFileId
    ? `https://drive.google.com/file/d/${driveFileId}/preview`
    : null;
  const externalViewUrl =
    attachment.mediaType === 'document' && drivePreviewUrl ? drivePreviewUrl : attachment.url;

  const canRenderInlineDoc =
    attachment.mediaType === 'document' &&
    Boolean(drivePreviewUrl || attachment.mimeType === 'application/pdf');

  const docHeightClass = compact ? 'h-[360px]' : 'h-[460px]';

  const renderMediaCanvas = (fullScreen: boolean) => {
    if (attachment.mediaType === 'image') {
      return (
        <div
          className={`bg-slate-950/5 flex justify-center p-2 ${
            fullScreen ? 'h-full items-center bg-slate-950' : 'cursor-zoom-in'
          }`}
          onClick={!fullScreen ? () => setIsExpanded(true) : undefined}
        >
          <img
            src={attachment.url}
            alt={attachment.name}
            className={`${
              fullScreen ? 'max-h-[82vh] max-w-full' : 'max-h-[460px]'
            } w-auto h-auto object-contain rounded`}
          />
        </div>
      );
    }

    if (attachment.mediaType === 'video') {
      return (
        <div className={`bg-slate-950 flex justify-center ${fullScreen ? 'h-full items-center' : ''}`}>
          <video
            src={attachment.url}
            controls
            preload="metadata"
            className={`${fullScreen ? 'max-h-[82vh]' : 'max-h-[460px]'} w-full object-contain`}
          />
        </div>
      );
    }

    if (attachment.mediaType === 'audio') {
      return (
        <div className="p-4 bg-slate-50 flex items-center justify-center">
          <audio src={attachment.url} controls className="w-full" />
        </div>
      );
    }

    if (canRenderInlineDoc) {
      return (
        <div className={`bg-slate-100 ${fullScreen ? 'h-[82vh]' : ''}`}>
          <iframe
            src={drivePreviewUrl || attachment.url}
            title={attachment.name}
            allow="autoplay; fullscreen"
            className={`w-full border-0 ${fullScreen ? 'h-full' : docHeightClass}`}
          />
        </div>
      );
    }

    return (
      <div className="p-6 bg-slate-50 text-center space-y-2">
        <FileText className="w-7 h-7 text-slate-400 mx-auto" />
        <div className="text-xs font-medium text-slate-700">{attachment.name}</div>
        <a
          href={externalViewUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded hover:bg-slate-800"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Open Post Attachment</span>
        </a>
      </div>
    );
  };

  return (
    <>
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

          <div className="flex items-center gap-1.5 shrink-0">
            {attachment.mediaType !== 'audio' && (
              <button
                type="button"
                onClick={() => setIsExpanded(true)}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-950 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 transition-colors"
                title="Expand inline post view"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Full View</span>
              </button>
            )}
            <a
              href={externalViewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-950 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 transition-colors"
              title="View in new tab without downloading"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open</span>
            </a>
          </div>
        </div>

        {/* Inline Post Preview (Original Aspect Ratio + Drive Interactive Slide/Doc Viewer) */}
        {renderMediaCanvas(false)}
      </div>

      {/* Full-Screen Inline Theater Lightbox (Keeps Faculty Inside Portal, Zero Download) */}
      {isExpanded && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setIsExpanded(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded-lg shadow-2xl w-full max-w-5xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm font-semibold text-slate-900 truncate">
                  {attachment.name}
                </span>
                {attachment.size ? (
                  <span className="text-xs font-mono text-slate-500">
                    ({formatBytes(attachment.size)})
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={externalViewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-100 rounded text-slate-700"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Tab</span>
                </a>
                <button
                  type="button"
                  onClick={() => setIsExpanded(false)}
                  className="p-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700"
                  title="Close full view"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="bg-slate-950/5">{renderMediaCanvas(true)}</div>
          </div>
        </div>
      )}
    </>
  );
};
