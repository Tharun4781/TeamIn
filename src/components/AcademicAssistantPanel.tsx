import React, { useState, useRef, useEffect } from 'react';
import { X, Send, Sparkles, Copy, Check, Settings, KeyRound, CheckCircle2 } from 'lucide-react';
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
  const [aiStatus, setAiStatus] = useState<{
    configured: boolean;
    provider: string;
    maskedKey: string;
  }>({ configured: false, provider: 'offline', maskedKey: '' });
  const [showSettings, setShowSettings] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [savingKey, setSavingKey] = useState(false);
  const [keyMessage, setKeyMessage] = useState('');

  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: isTeacher
        ? 'ClassOS Academic AI Assistant ready. Ask any open-ended question about your classes, teams, assignments, marking instants, student completion statuses, or rubric feedback.'
        : 'ClassOS Academic Assistant ready. Ask about your assigned deadlines, marking instants, or your personal evaluation summary.',
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/assistant/config')
      .then((r) => r.json())
      .then((data) => {
        if (data && typeof data.configured === 'boolean') {
          setAiStatus(data);
        }
      })
      .catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  if (!isOpen) return null;

  const quickPrompts = isTeacher
    ? [
        'Who all have not yet completed Presentation in Assignment 3?',
        'Compare all teams and highlight strengths or pending work',
        'Which teams have not submitted deliverables yet?',
        'What are the marking instant averages right now?',
      ]
    : [
        'What are my pending marking instants?',
        'Show my score summary across assignments',
      ];

  const handleSaveApiKey = async (clearKey = false) => {
    setSavingKey(true);
    setKeyMessage('');
    try {
      const res = await fetch('/api/assistant/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requesterId: currentUser.id,
          apiKey: clearKey ? '' : apiKeyInput.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setKeyMessage(data.error || 'Could not save key.');
      } else {
        setAiStatus({
          configured: Boolean(data.configured),
          provider: data.provider || 'offline',
          maskedKey: data.maskedKey || '',
        });
        setApiKeyInput('');
        setKeyMessage(
          data.configured
            ? `Connected live AI model (${data.provider.toUpperCase()}). Full conversational mode is active!`
            : 'Disconnected API key. Switched to Offline Engine.'
        );
      }
    } catch {
      setKeyMessage('Server connection error while saving API key.');
    } finally {
      setSavingKey(false);
    }
  };

  const handleSend = async (promptText?: string) => {
    const query = (promptText ?? input).trim();
    if (!query || loading) return;

    const historyToSend = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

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
          history: historyToSend,
        }),
      });
      const data: any = await res.json().catch(() => ({}));
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.answer || data.error || 'No response received.',
          payload: data.answer ? (data as AssistantResponsePayload) : undefined,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: 'Could not reach the ClassOS Academic Engine. Please verify the server connection.',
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
          <h4 key={i} className="text-sm font-semibold text-slate-900 mt-1.5 mb-1">
            {trimmed.replace('### ', '')}
          </h4>
        );
      }
      if (trimmed.startsWith('> ')) {
        return (
          <blockquote
            key={i}
            className="border-l-2 border-slate-400 pl-3 py-0.5 text-xs italic text-slate-700 my-1"
          >
            {trimmed.replace(/^>\s*/, '')}
          </blockquote>
        );
      }
      const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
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
            if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
              return (
                <em key={idx} className="italic text-slate-600">
                  {part.slice(1, -1)}
                </em>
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
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900">ClassOS Academic AI Assistant</h2>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                    aiStatus.configured
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  {aiStatus.configured ? `${aiStatus.provider.toUpperCase()} Live` : 'Offline Rules'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Live Rubric, Completion & Conversational Intelligence Engine
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {isTeacher && (
              <button
                type="button"
                onClick={() => setShowSettings((p) => !p)}
                className={`p-1.5 rounded-md transition-colors ${
                  showSettings
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
                title="Configure Live AI API Key (Gemini / Groq / OpenAI)"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md hover:bg-slate-200/60"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Admin API Key Configuration Drawer */}
        {isTeacher && showSettings && (
          <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <KeyRound className="w-3.5 h-3.5" />
                <span>Connect Real Conversational LLM (Gemini / Groq / OpenAI)</span>
              </div>
              {aiStatus.configured && (
                <span className="text-[11px] font-mono text-emerald-700 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  Active ({aiStatus.maskedKey})
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-600">
              Paste a free <strong>Google Gemini API Key</strong> (<code>AIza...</code> from aistudio.google.com) or{' '}
              <strong>Groq API Key</strong> (<code>gsk_...</code>) for unconstrained natural conversation over all ClassOS data.
            </p>
            <div className="flex gap-2">
              <input
                type="password"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder="Paste AIza... (Gemini), gsk_... (Groq), or sk-... (OpenAI)"
                className="flex-1 px-3 py-1.5 text-xs font-mono border border-slate-300 rounded bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              <button
                type="button"
                disabled={savingKey || !apiKeyInput.trim()}
                onClick={() => handleSaveApiKey(false)}
                className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded disabled:opacity-50"
              >
                {savingKey ? 'Saving...' : 'Connect'}
              </button>
              {aiStatus.configured && (
                <button
                  type="button"
                  disabled={savingKey}
                  onClick={() => handleSaveApiKey(true)}
                  className="px-2.5 py-1.5 text-xs font-medium text-rose-700 border border-rose-200 bg-rose-50 hover:bg-rose-100 rounded"
                >
                  Clear
                </button>
              )}
            </div>
            {keyMessage && <p className="text-[11px] text-slate-700">{keyMessage}</p>}
          </div>
        )}

        {/* Quick Prompts */}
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
          {!aiStatus.configured && isTeacher && (
            <div className="bg-amber-50/80 border border-amber-200 rounded-md p-3 flex items-center justify-between gap-3 text-xs text-amber-900">
              <span>
                Currently using the <strong>Offline Rule Engine</strong>. Connect a free Gemini or Groq API key for open-ended AI conversation.
              </span>
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                className="px-2.5 py-1 bg-white border border-amber-300 rounded font-medium text-amber-950 hover:bg-amber-100 shrink-0"
              >
                Connect Key
              </button>
            </div>
          )}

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
              Analyzing live academic data...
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
                  ? 'Ask any natural question about assignments, marks, teams, or completion...'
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
