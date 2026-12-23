import React, { useState } from 'react';
import {
  X,
  Plus,
  Trash2,
  Scale,
  AlertCircle,
  CheckCircle2,
  Upload,
  Link2,
} from 'lucide-react';
import type {
  Assignment,
  AssignmentPublishStatus,
  Classroom,
  ClassworkItemType,
  MarkingInstant,
  SubmissionAttachment,
} from '../types';
import { getAssignmentTotalWeightage } from '../../shared/grading.js';
import { detectMediaCategory, uploadFileToDrive } from '../utils/mediaUpload';

interface AssignmentModalProps {
  classes: Classroom[];
  existingAssignments?: Assignment[];
  assignmentToEdit: Assignment | null;
  defaultClassId?: string;
  initialItemType?: ClassworkItemType;
  onSave: (payload: {
    id?: string;
    classId: string;
    title: string;
    description: string;
    topic: string;
    itemType: ClassworkItemType;
    status: AssignmentPublishStatus;
    scheduledFor: string;
    dueDate: string;
    dueTime: string;
    allowMediaSubmission: boolean;
    acceptingSubmissions: boolean;
    lockAfterDue: boolean;
    attachments: SubmissionAttachment[];
    questionPrompt: string;
    questionType: 'short_answer' | 'mcq';
    questionOptions: string[];
    instants: MarkingInstant[];
  }) => Promise<void>;
  onClose: () => void;
}

const DEFAULT_INSTANTS: MarkingInstant[] = [
  { id: 'inst-idea', name: 'Idea', maxMarks: 10, weightage: 25, order: 1 },
  { id: 'inst-approach', name: 'Approach', maxMarks: 10, weightage: 25, order: 2 },
  { id: 'inst-execution', name: 'Execution', maxMarks: 10, weightage: 30, order: 3 },
  { id: 'inst-presentation', name: 'Presentation', maxMarks: 10, weightage: 20, order: 4 },
];

export const AssignmentModal: React.FC<AssignmentModalProps> = ({
  classes,
  existingAssignments = [],
  assignmentToEdit,
  defaultClassId,
  initialItemType = 'assignment',
  onSave,
  onClose,
}) => {
  const [classId, setClassId] = useState(
    assignmentToEdit?.classId || defaultClassId || classes[0]?.id || ''
  );
  const [itemType, setItemType] = useState<ClassworkItemType>(
    assignmentToEdit?.itemType || initialItemType
  );
  const [topic, setTopic] = useState(assignmentToEdit?.topic || '');
  const [status, setStatus] = useState<AssignmentPublishStatus>(
    assignmentToEdit?.status || 'published'
  );
  const [scheduledFor, setScheduledFor] = useState(assignmentToEdit?.scheduledFor || '');
  const [title, setTitle] = useState(assignmentToEdit?.title || '');
  const [description, setDescription] = useState(assignmentToEdit?.description || '');
  const [dueDate, setDueDate] = useState(assignmentToEdit?.dueDate || '');
  const [dueTime, setDueTime] = useState(assignmentToEdit?.dueTime || '');
  const [allowMediaSubmission, setAllowMediaSubmission] = useState(
    assignmentToEdit?.allowMediaSubmission ?? true
  );
  const [acceptingSubmissions, setAcceptingSubmissions] = useState(
    assignmentToEdit?.acceptingSubmissions ?? true
  );
  const [lockAfterDue, setLockAfterDue] = useState(Boolean(assignmentToEdit?.lockAfterDue));
  const [attachments, setAttachments] = useState<SubmissionAttachment[]>(
    assignmentToEdit?.attachments || []
  );
  const [linkUrl, setLinkUrl] = useState('');
  const [linkLabel, setLinkLabel] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);

  const [questionPrompt, setQuestionPrompt] = useState(assignmentToEdit?.questionPrompt || '');
  const [questionType, setQuestionType] = useState<'short_answer' | 'mcq'>(
    assignmentToEdit?.questionType || 'short_answer'
  );
  const [questionOptionsText, setQuestionOptionsText] = useState(
    (assignmentToEdit?.questionOptions || []).join('\n')
  );

  const [instants, setInstants] = useState<MarkingInstant[]>(() =>
    assignmentToEdit?.instants?.length
      ? assignmentToEdit.instants
      : DEFAULT_INSTANTS.map((d) => ({ ...d, id: `inst-${Date.now()}-${d.order}` }))
  );
  const [questionGraded, setQuestionGraded] = useState(
    assignmentToEdit?.itemType === 'question' ? (assignmentToEdit.instants?.length || 0) > 0 : false
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const availableTopics = Array.from(
    new Set(
      existingAssignments
        .filter((a) => a.classId === classId && a.topic)
        .map((a) => a.topic as string)
    )
  );
  const rubricTemplates = existingAssignments.filter(
    (a) => a.id !== assignmentToEdit?.id && (a.instants?.length || 0) > 0
  );

  const showRubric = itemType === 'assignment' || (itemType === 'question' && questionGraded);
  const totalWeightage = getAssignmentTotalWeightage({ instants });
  const isWeightValid = !showRubric || (Math.abs(totalWeightage - 100) <= 0.05 && instants.length > 0);

  const handleAddInstant = () => {
    setInstants((prev) => [
      ...prev,
      {
        id: `inst-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: '',
        maxMarks: 10,
        weightage: 0,
        order: prev.length + 1,
      },
    ]);
  };

  const handleUpdateInstant = (idx: number, field: keyof MarkingInstant, value: string | number) => {
    setInstants((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  };

  const handleRemoveInstant = (idx: number) => {
    if (instants.length <= 1) return;
    setInstants((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleAutoBalance = () => {
    if (instants.length === 0) return;
    const base = Math.floor((100 / instants.length) * 100) / 100;
    const remainder = Math.round((100 - base * instants.length) * 100) / 100;
    setInstants((prev) =>
      prev.map((inst, i) => ({
        ...inst,
        weightage: i === 0 ? Math.round((base + remainder) * 100) / 100 : base,
      }))
    );
  };

  const applyPreset = (preset: '4-stage' | '3-stage') => {
    const ts = Date.now();
    if (preset === '4-stage') {
      setInstants([
        { id: `inst-${ts}-1`, name: 'Idea', maxMarks: 10, weightage: 25, order: 1 },
        { id: `inst-${ts}-2`, name: 'Approach', maxMarks: 10, weightage: 25, order: 2 },
        { id: `inst-${ts}-3`, name: 'Execution', maxMarks: 10, weightage: 30, order: 3 },
        { id: `inst-${ts}-4`, name: 'Presentation', maxMarks: 10, weightage: 20, order: 4 },
      ]);
    } else {
      setInstants([
        { id: `inst-${ts}-1`, name: 'Idea', maxMarks: 10, weightage: 30, order: 1 },
        { id: `inst-${ts}-2`, name: 'Approach', maxMarks: 10, weightage: 30, order: 2 },
        { id: `inst-${ts}-3`, name: 'Execution', maxMarks: 10, weightage: 40, order: 3 },
      ]);
    }
  };

  const handleImportRubric = (sourceId: string) => {
    const src = rubricTemplates.find((a) => a.id === sourceId);
    if (!src) return;
    const tag = src.id.replace(/[^a-zA-Z0-9]/g, '').slice(-6) || 'tpl';
    setInstants(src.instants.map((inst, i) => ({ ...inst, id: `inst-imp-${tag}-${i + 1}` })));
  };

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!classId) {
      setError('Please select a target class.');
      return;
    }
    if (!title.trim()) {
      setError('Title is required.');
      return;
    }
    if (status === 'scheduled' && !scheduledFor) {
      setError('Choose a publish date & time for scheduled classwork.');
      return;
    }
    if (showRubric) {
      if (instants.some((i) => !i.name.trim() || Number(i.maxMarks) <= 0)) {
        setError('Every marking instant must have a name and max marks greater than 0.');
        return;
      }
      if (!isWeightValid) {
        setError(`Total weightage across marking instants must equal 100% (currently ${totalWeightage}%).`);
        return;
      }
    }

    const questionOptions = questionOptionsText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (itemType === 'question' && questionType === 'mcq' && questionOptions.length < 2) {
      setError('Provide at least 2 options (one per line) for a multiple-choice question.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        id: assignmentToEdit?.id,
        classId,
        title: title.trim(),
        description: description.trim(),
        topic: topic.trim(),
        itemType,
        status,
        scheduledFor: status === 'scheduled' ? scheduledFor : '',
        dueDate: itemType === 'material' ? '' : dueDate,
        dueTime: itemType === 'material' ? '' : dueTime,
        allowMediaSubmission: itemType === 'assignment' ? allowMediaSubmission : false,
        acceptingSubmissions,
        lockAfterDue,
        attachments,
        questionPrompt: questionPrompt.trim(),
        questionType,
        questionOptions,
        instants: showRubric
          ? instants.map((inst, idx) => ({
              id: inst.id,
              name: inst.name.trim(),
              maxMarks: Number(inst.maxMarks),
              weightage: Number(inst.weightage),
              order: idx + 1,
            }))
          : [],
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save classwork item.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-2xl max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {assignmentToEdit ? 'Edit Classwork Item' : 'Create Classwork'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Publish assignments, ungraded study materials, or check-in questions with topics and scheduling.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-4 flex-1">
          {error && (
            <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Classwork Type Switcher */}
          <div className="grid grid-cols-3 gap-2 bg-slate-100 p-1 rounded-md">
            {(
              [
                ['assignment', 'Assignment'],
                ['material', 'Study Material'],
                ['question', 'Question'],
              ] as const
            ).map(([t, label]) => (
              <button
                key={t}
                type="button"
                onClick={() => setItemType(t)}
                className={`py-1.5 text-xs font-medium rounded transition-colors ${
                  itemType === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Target Class *</label>
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Topic / Module (optional)
              </label>
              <input
                type="text"
                list="classos-topic-suggestions"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., Phase 1 — Empathize, Unit 2"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              <datalist id="classos-topic-suggestions">
                {availableTopics.map((tp) => (
                  <option key={tp} value={tp} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                itemType === 'material'
                  ? 'e.g., Week 3 Reference Slides & Circuit Guide'
                  : itemType === 'question'
                  ? 'e.g., Quick Check-In: Primary Problem Statement'
                  : 'e.g., Assignment 3 — System Prototype & Final Presentation'
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Instructions / Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Guidelines, deliverable notes, or overview..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          {/* Publish Status, Schedule & Deadlines */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-md p-3.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Publish Mode
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as AssignmentPublishStatus)}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
              >
                <option value="published">Publish Now</option>
                <option value="draft">Save as Draft (Hidden)</option>
                <option value="scheduled">Schedule Release</option>
              </select>
            </div>

            {status === 'scheduled' && (
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Release Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  value={scheduledFor}
                  onChange={(e) => setScheduledFor(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                />
              </div>
            )}

            {itemType !== 'material' && (
              <>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Due Time
                  </label>
                  <input
                    type="time"
                    value={dueTime}
                    onChange={(e) => setDueTime(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                  />
                </div>
              </>
            )}
          </div>

          {/* Submission & Lock Toggles */}
          {itemType !== 'material' && (
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-700">
              {itemType === 'assignment' && (
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={allowMediaSubmission}
                    onChange={(e) => setAllowMediaSubmission(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Allow student Drive file uploads</span>
                </label>
              )}
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={acceptingSubmissions}
                  onChange={(e) => setAcceptingSubmissions(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Accepting submissions</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={lockAfterDue}
                  onChange={(e) => setLockAfterDue(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Lock submissions after due date</span>
              </label>
            </div>
          )}

          {/* Question Configuration */}
          {itemType === 'question' && (
            <div className="border border-slate-200 rounded-md bg-slate-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  Check-In Question Settings
                </h3>
                <select
                  value={questionType}
                  onChange={(e) => setQuestionType(e.target.value as 'short_answer' | 'mcq')}
                  className="px-2.5 py-1 text-xs border border-slate-300 rounded bg-white"
                >
                  <option value="short_answer">Short Answer (Private)</option>
                  <option value="mcq">Multiple Choice (MCQ)</option>
                </select>
              </div>
              <input
                type="text"
                value={questionPrompt}
                onChange={(e) => setQuestionPrompt(e.target.value)}
                placeholder="Question prompt shown to students..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
              />
              {questionType === 'mcq' && (
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">
                    Options (one per line)
                  </label>
                  <textarea
                    rows={3}
                    value={questionOptionsText}
                    onChange={(e) => setQuestionOptionsText(e.target.value)}
                    placeholder={'Option A\nOption B\nOption C'}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
                  />
                </div>
              )}
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={questionGraded}
                  onChange={(e) => setQuestionGraded(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Grade this question with rubric criteria</span>
              </label>
            </div>
          )}

          {/* Teacher Reference Attachments (Inline Viewer, Zero Download) */}
          <div className="border border-slate-200 rounded-md p-3.5 space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-700">
              Reference Files &amp; Links ({attachments.length})
            </div>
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
              <input
                type="text"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="Paste URL (https://...)"
                className="flex-1 min-w-[160px] px-2.5 py-1.5 text-xs border border-slate-300 rounded"
              />
              <input
                type="text"
                value={linkLabel}
                onChange={(e) => setLinkLabel(e.target.value)}
                placeholder="Label"
                className="w-24 px-2.5 py-1.5 text-xs border border-slate-300 rounded"
              />
              <button
                type="button"
                disabled={!linkUrl.trim()}
                onClick={handleAddLink}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 rounded disabled:opacity-40"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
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
          </div>

          {/* Marking Instants & Weightages Section */}
          {showRubric && (
            <div className="border border-slate-200 rounded-md bg-slate-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-800">
                    Marking Instants &amp; Weightages
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Team total = sum of each member&apos;s weighted marks (100% total).
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {rubricTemplates.length > 0 && (
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) handleImportRubric(e.target.value);
                        e.target.value = '';
                      }}
                      className="px-2 py-1 text-[11px] border border-slate-300 bg-white rounded text-slate-700"
                    >
                      <option value="">Import Rubric...</option>
                      {rubricTemplates.map((rt) => (
                        <option key={rt.id} value={rt.id}>
                          From: {rt.title}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() => applyPreset('3-stage')}
                    className="px-2 py-1 text-[11px] font-medium border border-slate-300 bg-white hover:bg-slate-100 rounded text-slate-700"
                  >
                    3-Stage
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('4-stage')}
                    className="px-2 py-1 text-[11px] font-medium border border-slate-300 bg-white hover:bg-slate-100 rounded text-slate-700"
                  >
                    4-Stage
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="grid grid-cols-12 gap-2 px-1 text-[11px] font-medium text-slate-500">
                  <div className="col-span-5">Marking Instant Name</div>
                  <div className="col-span-3">Max Marks</div>
                  <div className="col-span-3">Weightage (%)</div>
                  <div className="col-span-1 text-right"></div>
                </div>

                {instants.map((inst, idx) => (
                  <div key={inst.id} className="grid grid-cols-12 gap-2 items-center">
                    <div className="col-span-5">
                      <input
                        type="text"
                        value={inst.name}
                        onChange={(e) => handleUpdateInstant(idx, 'name', e.target.value)}
                        placeholder="e.g., Idea, Presentation"
                        className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
                      />
                    </div>
                    <div className="col-span-3">
                      <input
                        type="number"
                        min={1}
                        max={1000}
                        step="1"
                        value={inst.maxMarks}
                        onChange={(e) => handleUpdateInstant(idx, 'maxMarks', Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
                      />
                    </div>
                    <div className="col-span-3">
                      <div className="relative">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="0.5"
                          value={inst.weightage}
                          onChange={(e) => handleUpdateInstant(idx, 'weightage', Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 pr-6 text-sm font-mono tabular-nums border border-slate-300 rounded bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-400">
                          %
                        </span>
                      </div>
                    </div>
                    <div className="col-span-1 flex justify-end">
                      <button
                        type="button"
                        disabled={instants.length <= 1}
                        onClick={() => handleRemoveInstant(idx)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 disabled:opacity-30"
                        title="Remove instant"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAddInstant}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-100 rounded text-slate-800"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Instant</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAutoBalance}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-100 rounded text-slate-700"
                  >
                    <Scale className="w-3.5 h-3.5" />
                    <span>Auto-Balance</span>
                  </button>
                </div>

                <div
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-mono font-medium border ${
                    isWeightValid
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-rose-50 text-rose-800 border-rose-200'
                  }`}
                >
                  {isWeightValid ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5" />
                  )}
                  <span>Total: {totalWeightage}% / 100%</span>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading || !isWeightValid}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-50"
            >
              {saving
                ? 'Saving...'
                : assignmentToEdit
                ? 'Save Changes'
                : status === 'draft'
                ? 'Save Draft'
                : status === 'scheduled'
                ? 'Schedule Release'
                : `Publish ${itemType === 'material' ? 'Material' : itemType === 'question' ? 'Question' : 'Assignment'}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
