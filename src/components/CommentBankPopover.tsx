import React, { useState, useRef, useEffect } from 'react';
import { BookMarked, Plus, Trash2, X } from 'lucide-react';
import type { CommentBankItem } from '../types';

interface CommentBankPopoverProps {
  items: CommentBankItem[];
  onSelect: (text: string) => void;
  onAdd: (payload: { label: string; text: string }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export const CommentBankPopover: React.FC<CommentBankPopoverProps> = ({
  items,
  onSelect,
  onAdd,
  onDelete,
}) => {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const handleSave = async () => {
    if (!label.trim() || !text.trim() || saving) return;
    setSaving(true);
    try {
      await onAdd({ label: label.trim(), text: text.trim() });
      setLabel('');
      setText('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-md"
        title="Insert reusable remark from Comment Bank"
      >
        <BookMarked className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Bank</span>
      </button>

      {open && (
        <div className="absolute right-0 bottom-full mb-2 w-80 bg-white border border-slate-200 rounded-lg shadow-xl z-50 overflow-hidden">
          <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-700">
              Comment Bank ({items.length})
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="max-h-52 overflow-y-auto divide-y divide-slate-100">
            {items.length === 0 ? (
              <div className="px-3.5 py-4 text-xs text-slate-500 text-center">
                No saved templates yet.
              </div>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  className="px-3.5 py-2.5 hover:bg-slate-50 flex items-start justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(item.text);
                      setOpen(false);
                    }}
                    className="text-left min-w-0 flex-1"
                  >
                    <div className="text-xs font-semibold text-slate-900">{item.label}</div>
                    <div className="text-[11px] text-slate-600 line-clamp-2">{item.text}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDelete(item.id)}
                    className="text-slate-400 hover:text-rose-600 p-0.5 shrink-0"
                    title="Delete template"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="p-3 bg-slate-50 border-t border-slate-200 space-y-1.5">
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Short label (e.g., Missing Diagram)"
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
            />
            <textarea
              rows={2}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Reusable feedback remark..."
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
            />
            <button
              type="button"
              disabled={saving || !label.trim() || !text.trim()}
              onClick={() => void handleSave()}
              className="w-full inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Save to Bank</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
