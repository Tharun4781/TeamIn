import React, { useState, useRef, useEffect } from 'react';
import { X, Send, Sparkles, Copy, Check } from 'lucide-react';
import type { AssistantResponsePayload, User } from '../types';

interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  payload?: AssistantResponsePayload;
}

interface AcademicAssistantPanelProps {
  currentUser: User;
  isOpen: boolean;
  onClose: () => void;
}

export const AcademicAssistantPanel: React.FC<AcademicAssistantPanelProps> = ({
  currentUser,
  isOpen,
  onClose,
}) => {
  const isTeacher = currentUser.role === 'teacher';
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: isTeacher
        ? 'TeamIn Academic AI Assistant ready. I have live access to all Classes, Teams, Students, Assignments, Marking Instants, Weightages, and Submissions.'
        : 'TeamIn Academic Assistant ready. Ask about your assigned deadlines, marking instants, or your personal evaluation summary.',
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  if (!isOpen) return null;

  const quickPrompts = isTeacher
    ? [
        'Who all have not yet completed Presentation in Assignment 3?',
        'Show team totals and rankings',
        'Which teams have not submitted yet?',
        'List all classes, assignments and marking weightages',
      ]
    : [
        'What are my pending marking instants?',
        'Show my score summary across assignments',
      ];

  const handleSend = async (promptText?: string) => {
    const query = (promptText ?? input).trim();
    if (!query || loading) return;

    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: query,
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!promptText) setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/assistant/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requesterId: currentUser.id,
          query,
        }),
      });
      const data: AssistantResponsePayload = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.answer || 'No response received.',
          payload: data,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: 'Could not reach the TeamIn Academic Engine. Please verify the server connection.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCsv = (msgId: string, payload: AssistantResponsePayload) => {
    if (!payload.columns || !payload.rows) return;
    const header = payload.columns.map((c) => `"${c.label}"`).join(',');
    const body = payload.rows
      .map((r) =>
        payload.columns!.map((c) => `"${String(r[c.key] ?? '').replace(/"/g, '""')}"`).join(',')
      )
      .join('\n');
    navigator.clipboard.writeText(`${header}\n${body}`);
    setCopiedId(msgId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const formatMarkdownSimple = (text: string) => {
    return text.split('\n').map((line, i) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('### ')) {
        return (
          <h4 key={i} className="text-sm font-semibold text-slate-900 mt-1 mb-1">
            {trimmed.replace('### ', '')}
          </h4>
        );
      }
      // Render **bold** and `code` cleanly
      const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
      return (
        <p key={i} className="text-xs leading-relaxed text-slate-700">
          {parts.map((part, idx) => {
            if (part.startsWith('**') && part.endsWith('**')) {
              return (
                <strong key={idx} className="font-semibold text-slate-900">
                  {part.slice(2, -2)}
                </strong>
              );
            }
            if (part.startsWith('`') && part.endsWith('`')) {
              return (
                <code
                  key={idx}
                  className="font-mono text-[11px] bg-slate-100 border border-slate-200 px-1 py-0.5 rounded text-slate-900"
                >
                  {part.slice(1, -1)}
                </code>
              );
            }
            return part;
          })}
        </p>
      );
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex justify-end">
      <div className="w-full max-w-2xl bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-slate-900 text-white flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">TeamIn Academic AI Assistant</h2>
              <p className="text-[11px] text-slate-500">
                Live Rubric, Completion & Class Intelligence Engine
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md hover:bg-slate-200/60"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Suggested Queries */}
        <div className="px-5 py-2.5 border-b border-slate-200 bg-white flex flex-wrap gap-1.5">
          {quickPrompts.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => handleSend(q)}
              className="text-[11px] font-medium px-2.5 py-1 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded transition-colors"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Conversation Feed */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F8FAFC]">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[95%] rounded-lg p-3.5 ${
                  msg.role === 'user'
                    ? 'bg-slate-900 text-white text-xs'
                    : 'bg-white border border-slate-200 shadow-sm w-full space-y-3'
                }`}
              >
                {msg.role === 'user' ? (
                  <span>{msg.text}</span>
                ) : (
                  <>
                    <div className="space-y-1">{formatMarkdownSimple(msg.text)}</div>

                    {msg.payload?.summaryStats && msg.payload.summaryStats.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {msg.payload.summaryStats.map((st) => (
                          <div
                            key={st.label}
                            className={`px-2.5 py-1 rounded border text-[11px] font-mono ${
                              st.tone === 'danger'
                                ? 'bg-rose-50 text-rose-800 border-rose-200'
                                : st.tone === 'success'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : st.tone === 'warning'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-slate-50 text-slate-800 border-slate-200'
                            }`}
                          >
                            {st.label}: <strong>{st.value}</strong>
                          </div>
                        ))}
                      </div>
                    )}

                    {msg.payload?.rows && msg.payload.rows.length > 0 && msg.payload.columns && (
                      <div className="border border-slate-200 rounded-md overflow-hidden">
                        <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                          <span className="text-[11px] font-medium text-slate-600">
                            {msg.payload.rows.length} Record(s)
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyCsv(msg.id, msg.payload!)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-700 hover:text-slate-950"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span>Copied CSV</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copy CSV</span>
                              </>
                            )}
                          </button>
                        </div>
                        <div className="max-h-72 overflow-auto">
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr className="bg-slate-50/80 border-b border-slate-200 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                                {msg.payload.columns.map((col) => (
                                  <th key={String(col.key)} className="px-3 py-2 whitespace-nowrap">
                                    {col.label}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-[11px]">
                              {msg.payload.rows.map((row, rIdx) => (
                                <tr key={rIdx} className="hover:bg-slate-50">
                                  {msg.payload!.columns!.map((col) => (
                                    <td key={String(col.key)} className="px-3 py-2 text-slate-700">
                                      {row[col.key] || '—'}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {msg.payload?.poweredBy && (
                      <div className="text-[10px] font-mono text-slate-400 text-right">
                        {msg.payload.poweredBy}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="bg-white border border-slate-200 rounded-lg p-3.5 text-xs text-slate-500">
              Querying live academic records...
            </div>
          )}
          <div ref={scrollRef} />
        </div>

        {/* Query Box */}
        <div className="p-4 border-t border-slate-200 bg-white">
          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSend();
              }}
              placeholder={
                isTeacher
                  ? 'e.g., Who all are not yet completed Presentation in Assignment 3?'
                  : 'Ask about your assignments, rubric criteria, or scores...'
              }
              className="flex-1 px-3.5 py-2.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
            <button
              type="button"
              onClick={() => handleSend()}
              disabled={loading || !input.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Ask</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
