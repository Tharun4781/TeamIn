import React, { useState } from 'react';
import {
  Megaphone,
  Pin,
  PinOff,
  Trash2,
  Upload,
  Link2,
  Send,
  Calendar,
} from 'lucide-react';
import type { Announcement, SubmissionAttachment } from '../types';
import { detectMediaCategory, uploadFileToDrive } from '../utils/mediaUpload';
import { MediaPreview } from './MediaPreview';

interface ClassroomAnnouncementsPanelProps {
  classId: string;
  classNameLabel: string;
  announcements: Announcement[];
  isTeacher: boolean;
  onCreateAnnouncement?: (payload: {
    classId: string;
    title: string;
    content: string;
    pinned: boolean;
    attachments: SubmissionAttachment[];
  }) => Promise<void>;
  onTogglePin?: (ann: Announcement) => Promise<void>;
  onDeleteAnnouncement?: (annId: string) => Promise<void>;
}

export const ClassroomAnnouncementsPanel: React.FC<ClassroomAnnouncementsPanelProps> = ({
  classId,
  classNameLabel,
  announcements,
  isTeacher,
  onCreateAnnouncement,
  onTogglePin,
  onDeleteAnnouncement,
}) => {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [pinned, setPinned] = useState(false);
  const [attachments, setAttachments] = useState<SubmissionAttachment[]>([]);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkLabel, setLinkLabel] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [error, setError] = useState('');
  const [posting, setPosting] = useState(false);

  const sorted = [...announcements]
    .filter((a) => a.classId === classId)
    .sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    setUploadPct(1);
    try {
      const url = await uploadFileToDrive(file, file.name, file.type || 'application/octet-stream', (p) =>
        setUploadPct(p)
      );
      setAttachments((prev) => [
        ...prev,
        {
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          mediaType: detectMediaCategory(file.type, file.name),
          url,
          size: file.size,
        },
      ]);
    } catch (err: any) {
      setError(err?.message || 'File upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAddLink = () => {
    const clean = linkUrl.trim();
    if (!clean) return;
    setAttachments((prev) => [
      ...prev,
      {
        id: `lnk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: linkLabel.trim() || clean,
        mimeType: 'text/html',
        mediaType: 'document',
        url: clean.startsWith('http') ? clean : `https://${clean}`,
      },
    ]);
    setLinkUrl('');
    setLinkLabel('');
  };

  const handlePost = async () => {
    if (!content.trim() || !onCreateAnnouncement) return;
    setError('');
    setPosting(true);
    try {
      await onCreateAnnouncement({
        classId,
        title: title.trim(),
        content: content.trim(),
        pinned,
        attachments,
      });
      setTitle('');
      setContent('');
      setPinned(false);
      setAttachments([]);
    } catch (err: any) {
      setError(err?.message || 'Failed to post announcement.');
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="space-y-4">
      {isTeacher && onCreateAnnouncement && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Megaphone className="w-3.5 h-3.5" />
              <span>Post Announcement to {classNameLabel}</span>
            </h3>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={pinned}
                onChange={(e) => setPinned(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Pin to top</span>
            </label>
          </div>

          {error && (
            <div className="p-2.5 text-xs bg-rose-50 border border-rose-200 text-rose-800 rounded">
              {error}
            </div>
          )}

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Announcement Headline (optional)"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          <textarea
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Share class updates, presentation schedules, guidelines, or references (read-only for students)..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
          />

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 rounded-md cursor-pointer text-slate-700">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploading ? `Uploading ${uploadPct}%...` : 'Attach Drive File'}</span>
              <input
                type="file"
                className="hidden"
                disabled={uploading}
                onChange={handleFilePick}
                accept="video/*,image/*,audio/*,.pdf,.ppt,.pptx,.doc,.docx,.xlsx,.zip"
              />
            </label>

            <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-[240px]">
              <input
                type="text"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="Paste reference link (https://...)"
                className="flex-1 min-w-[160px] px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
              />
              <input
                type="text"
                value={linkLabel}
                onChange={(e) => setLinkLabel(e.target.value)}
                placeholder="Label"
                className="w-28 px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
              />
              <button
                type="button"
                onClick={handleAddLink}
                disabled={!linkUrl.trim()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 rounded-md disabled:opacity-40"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>Add Link</span>
              </button>
            </div>
          </div>

          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="inline-flex items-center gap-2 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded text-xs"
                >
                  <span className="truncate max-w-[200px] font-medium text-slate-800">{att.name}</span>
                  <button
                    type="button"
                    onClick={() => setAttachments((p) => p.filter((x) => x.id !== att.id))}
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={posting || uploading || !content.trim()}
              onClick={() => void handlePost()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{posting ? 'Posting...' : 'Post Announcement'}</span>
            </button>
          </div>
        </div>
      )}

      {sorted.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-xs text-slate-500">
          No class announcements posted for {classNameLabel} yet.
        </div>
      ) : (
        <div className="space-y-4">
          {sorted.map((ann) => (
            <article
              key={ann.id}
              className={`bg-white border rounded-lg p-5 shadow-sm space-y-3 ${
                ann.pinned ? 'border-blue-300 ring-1 ring-blue-100' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    {ann.pinned && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold uppercase bg-blue-50 text-blue-900 border border-blue-200 rounded">
                        <Pin className="w-3 h-3" />
                        Pinned
                      </span>
                    )}
                    <span className="text-xs font-semibold text-slate-900">{ann.authorName}</span>
                    <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {new Date(ann.createdAt).toLocaleString()}
                    </span>
                  </div>
                  {ann.title && (
                    <h4 className="text-base font-semibold text-slate-900 mt-1">{ann.title}</h4>
                  )}
                </div>

                {isTeacher && (
                  <div className="flex items-center gap-1">
                    {onTogglePin && (
                      <button
                        type="button"
                        onClick={() => void onTogglePin(ann)}
                        className="p-1.5 rounded border border-slate-200 hover:bg-slate-50 text-slate-600"
                        title={ann.pinned ? 'Unpin announcement' : 'Pin announcement'}
                      >
                        {ann.pinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                      </button>
                    )}
                    {onDeleteAnnouncement && (
                      <button
                        type="button"
                        onClick={() => void onDeleteAnnouncement(ann.id)}
                        className="p-1.5 rounded border border-slate-200 hover:bg-rose-50 text-slate-400 hover:text-rose-700"
                        title="Delete announcement"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              <p className="text-sm text-slate-700 whitespace-pre-line">{ann.content}</p>

              {ann.attachments?.length > 0 && (
                <div
                  className={`grid gap-3 pt-1 ${
                    ann.attachments.length === 1 ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'
                  }`}
                >
                  {ann.attachments.map((att) => (
                    <MediaPreview key={att.id} attachment={att} compact />
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
