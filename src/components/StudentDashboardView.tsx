import React, { useState, useRef } from 'react';
import {
  Upload,
  CheckCircle2,
  Clock,
  FileText,
  XCircle,
  Lock,
  Trash2,
  ShieldCheck,
  AlertTriangle,
  ThumbsUp,
  ThumbsDown,
  BookOpen,
  HelpCircle,
  LogIn,
  Send,
} from 'lucide-react';
import type { AppState, Assignment, Submission, SubmissionAttachment, User } from '../types';
import {
  computeStudentAssignmentEvaluation,
  computeSubmissionApprovalState,
  getSubmissionDueStatus,
  isSubmissionLocked,
} from '../../shared/grading.js';
import { detectMediaCategory, formatBytes, uploadFileToDrive } from '../utils/mediaUpload';
import { MediaPreview } from './MediaPreview';
import { ClassroomAnnouncementsPanel } from './ClassroomAnnouncementsPanel';
import { CalendarTodoView } from './CalendarTodoView';

interface StudentDashboardViewProps {
  currentUser: User;
  appState: AppState;
  onCreateSubmission: (payload: {
    assignmentId: string;
    title: string;
    summary: string;
    attachments: SubmissionAttachment[];
  }) => Promise<void>;
  onRespondSubmission: (payload: {
    submissionId: string;
    decision: 'approve' | 'reject' | 'withdraw';
    note?: string;
  }) => Promise<void>;
  onDeleteSubmission: (submissionId: string) => Promise<void>;
  onJoinClassByCode: (joinCode: string) => Promise<void>;
  onAnswerQuestion: (payload: {
    assignmentId: string;
    answerText: string;
    selectedOption?: string;
  }) => Promise<void>;
}

interface SubmissionConsensusCardProps {
  sub: Submission;
  currentUser: User;
  teammates: User[];
  onRespondSubmission: StudentDashboardViewProps['onRespondSubmission'];
  onDeleteSubmission: StudentDashboardViewProps['onDeleteSubmission'];
}

const SubmissionConsensusCard: React.FC<SubmissionConsensusCardProps> = ({
  sub,
  currentUser,
  teammates,
  onRespondSubmission,
  onDeleteSubmission,
}) => {
  const [responding, setResponding] = useState(false);
  const [showRejectNote, setShowRejectNote] = useState(false);
  const [rejectNote, setRejectNote] = useState('');
  const [actionError, setActionError] = useState('');

  const approval = computeSubmissionApprovalState(sub, teammates);
  const uploader = teammates.find((m) => m.id === sub.submittedBy);
  const hasAccepted = approval.approvedIds.includes(currentUser.id);
  const hasDeclined = approval.rejectedIds.includes(currentUser.id);
  const isParticipant =
    currentUser.role === 'student' &&
    (teammates.some((m) => m.id === currentUser.id) || sub.submittedBy === currentUser.id);

  const handleDecision = async (decision: 'approve' | 'reject' | 'withdraw') => {
    setActionError('');
    setResponding(true);
    try {
      await onRespondSubmission({
        submissionId: sub.id,
        decision,
        note: decision === 'reject' ? rejectNote.trim() : undefined,
      });
      setShowRejectNote(false);
      setRejectNote('');
    } catch (err: any) {
      setActionError(err?.message || 'Failed to update permission.');
    } finally {
      setResponding(false);
    }
  };

  return (
    <div
      className={`border rounded-md p-4 space-y-3 ${
        approval.isFullyApproved
          ? 'border-emerald-200 bg-emerald-50/20'
          : approval.rejectedCount > 0
          ? 'border-rose-200 bg-rose-50/30'
          : 'border-amber-200 bg-amber-50/30'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-slate-900">{sub.title}</span>
            {approval.isFullyApproved ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                <ShieldCheck className="w-3 h-3" />
                Approved &amp; Visible to Faculty ({approval.approvedCount}/{Math.max(1, approval.requiredCount)})
              </span>
            ) : approval.rejectedCount > 0 ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded bg-rose-50 text-rose-800 border border-rose-200">
                <AlertTriangle className="w-3 h-3" />
                Revision Requested ({approval.approvedCount}/{approval.requiredCount} Accepted)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded bg-amber-50 text-amber-800 border border-amber-200">
                <Clock className="w-3 h-3" />
                Pending All Teammates&apos; Permission ({approval.approvedCount}/{approval.requiredCount})
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Uploaded to Drive by {uploader?.name || (sub.submittedBy === currentUser.id ? currentUser.name : 'Teammate')} on{' '}
            {new Date(sub.submittedAt).toLocaleString()}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onDeleteSubmission(sub.id)}
          className="text-slate-400 hover:text-rose-600 p-1"
          title="Remove submission"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {sub.summary && <p className="text-xs text-slate-700">{sub.summary}</p>}

      {sub.attachments.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {sub.attachments.map((att) => (
            <MediaPreview key={att.id} attachment={att} />
          ))}
        </div>
      )}

      {/* Teammate Permission Consensus Status */}
      {teammates.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-md p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              Teammate Upload Permission ({approval.approvedCount}/{approval.requiredCount} Accepted)
            </span>
            {!approval.isFullyApproved && (
              <span className="text-[11px] text-slate-500">
                Held on Drive — Faculty can see deliverable only after all {approval.requiredCount} teammates accept.
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {teammates.map((member) => {
              const accepted = approval.approvedIds.includes(member.id);
              const declined = approval.rejectedIds.includes(member.id);
              const note = sub.rejectionNotes?.[member.id];
              return (
                <div
                  key={member.id}
                  className={`px-2.5 py-2 rounded border text-xs flex flex-col gap-0.5 ${
                    accepted
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                      : declined
                      ? 'bg-rose-50/70 border-rose-200 text-rose-900'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-medium truncate">
                      {member.name}
                      {member.id === currentUser.id ? ' (You)' : ''}
                    </span>
                    <span className="text-[10px] font-semibold uppercase shrink-0">
                      {accepted ? 'Accepted' : declined ? 'Declined' : 'Pending'}
                    </span>
                  </div>
                  {note && (
                    <div className="text-[11px] text-rose-700 italic truncate" title={note}>
                      Note: {note}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {actionError && (
            <div className="p-2 text-xs bg-rose-50 border border-rose-200 text-rose-800 rounded">
              {actionError}
            </div>
          )}

          {!approval.isFullyApproved && isParticipant && (
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {!hasAccepted && (
                  <button
                    type="button"
                    disabled={responding}
                    onClick={() => handleDecision('approve')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md disabled:opacity-50"
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    <span>{responding ? 'Updating...' : 'Accept & Grant Permission'}</span>
                  </button>
                )}

                {!hasDeclined && (
                  <button
                    type="button"
                    disabled={responding}
                    onClick={() => setShowRejectNote((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 bg-white border border-rose-300 hover:bg-rose-50 rounded-md disabled:opacity-50"
                  >
                    <ThumbsDown className="w-3.5 h-3.5" />
                    <span>Decline / Request Changes</span>
                  </button>
                )}

                {hasAccepted && (
                  <button
                    type="button"
                    disabled={responding}
                    onClick={() => handleDecision('withdraw')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-300 hover:bg-slate-50 rounded-md disabled:opacity-50"
                  >
                    <span>Withdraw My Permission</span>
                  </button>
                )}
              </div>

              {showRejectNote && (
                <div className="flex flex-wrap gap-2 items-center">
                  <input
                    type="text"
                    value={rejectNote}
                    onChange={(e) => setRejectNote(e.target.value)}
                    placeholder="Optional reason for requesting changes..."
                    className="flex-1 min-w-[200px] px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                  />
                  <button
                    type="button"
                    disabled={responding}
                    onClick={() => handleDecision('reject')}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-rose-700 hover:bg-rose-800 rounded"
                  >
                    Confirm Decline
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

interface AssignmentDeliverableSectionProps {
  assignment: Assignment;
  currentUser: User;
  teammates: User[];
  submissions: Submission[];
  onCreateSubmission: StudentDashboardViewProps['onCreateSubmission'];
  onRespondSubmission: StudentDashboardViewProps['onRespondSubmission'];
  onDeleteSubmission: StudentDashboardViewProps['onDeleteSubmission'];
}

const AssignmentDeliverableSection: React.FC<AssignmentDeliverableSectionProps> = ({
  assignment,
  currentUser,
  teammates,
  submissions,
  onCreateSubmission,
  onRespondSubmission,
  onDeleteSubmission,
}) => {
  const [manualDrawerOpen, setManualDrawerOpen] = useState<boolean | null>(null);
  const [subTitle, setSubTitle] = useState('');
  const [subSummary, setSubSummary] = useState('');
  const [stagedAttachments, setStagedAttachments] = useState<SubmissionAttachment[]>([]);
  const [uploadProgress, setUploadProgress] = useState<{
    percent: number;
    loaded: number;
    total: number;
    filename: string;
  } | null>(null);
  const [uploadError, setUploadError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const locked = isSubmissionLocked(assignment);
  const allowUpload = assignment.allowMediaSubmission !== false && !locked;
  // Auto-open the upload dropzone when no submission draft exists yet so upload options are immediately visible
  const isDrawerOpen = allowUpload && (manualDrawerOpen ?? submissions.length === 0);

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      setUploadProgress({
        percent: 1,
        loaded: 0,
        total: file.size,
        filename: file.name,
      });

      const url = await uploadFileToDrive(
        file,
        file.name,
        file.type || 'application/octet-stream',
        (percent, loaded, total) => {
          setUploadProgress({ percent, loaded, total, filename: file.name });
        },
        controller.signal
      );

      setStagedAttachments((prev) => [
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
      if (!subTitle.trim()) {
        const cleanTitle = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
        setSubTitle(cleanTitle || file.name);
      }
      setUploadProgress(null);
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        setUploadError(err?.message || 'File upload failed.');
      }
      setUploadProgress(null);
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmitWork = async () => {
    const resolvedTitle = subTitle.trim() || stagedAttachments[0]?.name || '';
    if (!resolvedTitle) return;
    setUploadError('');
    setSubmitting(true);
    try {
      await onCreateSubmission({
        assignmentId: assignment.id,
        title: resolvedTitle,
        summary: subSummary.trim(),
        attachments: stagedAttachments,
      });
      setSubTitle('');
      setSubSummary('');
      setStagedAttachments([]);
      setManualDrawerOpen(false);
    } catch (err: any) {
      setUploadError(err?.message || 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="border-t border-slate-200 pt-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5" />
          <span>Team Deliverable Uploads ({submissions.length})</span>
        </h4>

        {allowUpload ? (
          <button
            type="button"
            onClick={() => {
              if (uploadProgress) {
                abortControllerRef.current?.abort();
                setUploadProgress(null);
              }
              setManualDrawerOpen(!isDrawerOpen);
              setUploadError('');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>
              {isDrawerOpen
                ? 'Hide Upload Box'
                : submissions.length > 0
                ? 'Upload Another File'
                : 'Upload Assignment File'}
            </span>
          </button>
        ) : locked ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-800 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded">
            <Lock className="w-3 h-3" />
            <span>Submissions closed for this assignment</span>
          </span>
        ) : (
          <span className="text-[11px] font-medium text-slate-500 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded">
            File uploads disabled by faculty for this assignment
          </span>
        )}
      </div>

      {isDrawerOpen && (
        <div className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800">
              Upload Assignment File to Google Drive
            </span>
            {teammates.length > 1 && (
              <span className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                Requires permission from all {teammates.length} teammates before faculty can view
              </span>
            )}
          </div>

          {uploadError && (
            <div className="p-2.5 text-xs bg-rose-50 border border-rose-200 text-rose-800 rounded">
              {uploadError}
            </div>
          )}

          {uploadProgress ? (
            <div className="bg-white border border-slate-200 rounded-md p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-800 truncate">
                  Uploading to Google Drive: {uploadProgress.filename}
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-slate-600 tabular-nums">
                    {uploadProgress.percent}% ({formatBytes(uploadProgress.loaded)} /{' '}
                    {formatBytes(uploadProgress.total)})
                  </span>
                  <button
                    type="button"
                    onClick={() => abortControllerRef.current?.abort()}
                    className="text-rose-600 hover:text-rose-800"
                  >
                    <XCircle className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-900 transition-all duration-150"
                  style={{ width: `${uploadProgress.percent}%` }}
                />
              </div>
            </div>
          ) : (
            <label className="flex flex-col sm:flex-row items-center justify-center gap-2 border-2 border-dashed border-slate-300 bg-white hover:bg-slate-50 rounded-md py-4 px-4 cursor-pointer text-xs text-slate-700 text-center">
              <Upload className="w-4 h-4 text-slate-600 shrink-0" />
              <span className="font-medium">
                Choose File to Upload (Video, PDF, PPT, Document, Image, Audio, ZIP)
              </span>
              <input
                type="file"
                onChange={handleFilePick}
                className="hidden"
                accept="video/*,image/*,audio/*,.pdf,.ppt,.pptx,.doc,.docx,.zip"
              />
            </label>
          )}

          {stagedAttachments.length > 0 && (
            <div className="space-y-1.5">
              {stagedAttachments.map((att) => (
                <div
                  key={att.id}
                  className="flex items-center justify-between text-xs bg-white border border-emerald-200 px-3 py-2 rounded"
                >
                  <span className="truncate font-medium text-emerald-900">
                    Uploaded to Drive: {att.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setStagedAttachments((p) => p.filter((x) => x.id !== att.id))}
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <input
            type="text"
            value={subTitle}
            onChange={(e) => setSubTitle(e.target.value)}
            placeholder="Submission Title (auto-filled when you pick a file, or enter manually)"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
          />
          <textarea
            rows={2}
            value={subSummary}
            onChange={(e) => setSubSummary(e.target.value)}
            placeholder="Brief notes for teammates & faculty (optional)..."
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
          />

          <div className="flex justify-end">
            <button
              type="button"
              disabled={
                submitting ||
                Boolean(uploadProgress) ||
                (!subTitle.trim() && stagedAttachments.length === 0)
              }
              onClick={handleSubmitWork}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-900 hover:bg-blue-800 rounded-md disabled:opacity-50"
            >
              {submitting
                ? 'Saving Draft...'
                : teammates.length > 1
                ? 'Save Draft & Request Teammates\' Permission'
                : 'Confirm & Submit Deliverable'}
            </button>
          </div>
        </div>
      )}

      {submissions.map((sub) => (
        <SubmissionConsensusCard
          key={sub.id}
          sub={sub}
          currentUser={currentUser}
          teammates={teammates}
          onRespondSubmission={onRespondSubmission}
          onDeleteSubmission={onDeleteSubmission}
        />
      ))}
    </div>
  );
};

const StudentQuestionCard: React.FC<{
  assignment: Assignment;
  existingAnswer?: { answerText: string; selectedOption?: string; submittedAt: string };
  onAnswerQuestion: StudentDashboardViewProps['onAnswerQuestion'];
}> = ({ assignment, existingAnswer, onAnswerQuestion }) => {
  const [answerText, setAnswerText] = useState(existingAnswer?.answerText || '');
  const [selectedOption, setSelectedOption] = useState(existingAnswer?.selectedOption || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const locked = isSubmissionLocked(assignment);

  const handleSend = async () => {
    setError('');
    setSaving(true);
    try {
      await onAnswerQuestion({
        assignmentId: assignment.id,
        answerText: answerText.trim(),
        selectedOption: selectedOption || undefined,
      });
    } catch (err: any) {
      setError(err?.message || 'Could not submit answer.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-3">
      <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
        <HelpCircle className="w-4 h-4 text-indigo-700" />
        <span>{assignment.questionPrompt || assignment.title}</span>
      </div>
      {error && (
        <div className="p-2 text-xs bg-rose-50 border border-rose-200 text-rose-800 rounded">
          {error}
        </div>
      )}
      {assignment.questionType === 'mcq' && (assignment.questionOptions?.length || 0) > 0 && (
        <div className="space-y-1.5">
          {assignment.questionOptions!.map((opt) => (
            <label
              key={opt}
              className="flex items-center gap-2 text-xs bg-white border border-slate-200 rounded px-3 py-2 cursor-pointer"
            >
              <input
                type="radio"
                name={`q-${assignment.id}`}
                value={opt}
                disabled={locked}
                checked={selectedOption === opt}
                onChange={() => setSelectedOption(opt)}
              />
              <span className="text-slate-800">{opt}</span>
            </label>
          ))}
        </div>
      )}
      {assignment.questionType !== 'mcq' && (
        <textarea
          rows={2}
          disabled={locked}
          value={answerText}
          onChange={(e) => setAnswerText(e.target.value)}
          placeholder="Type your private response (visible only to faculty)..."
          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md disabled:bg-slate-100"
        />
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-slate-500">
          {existingAnswer
            ? `Answered on ${new Date(existingAnswer.submittedAt).toLocaleString()}`
            : locked
            ? 'Responses are closed.'
            : 'Private answer — classmates cannot see your response.'}
        </span>
        {!locked && (
          <button
            type="button"
            disabled={saving || (!answerText.trim() && !selectedOption)}
            onClick={() => void handleSend()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-md disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : existingAnswer ? 'Update Answer' : 'Submit Answer'}</span>
          </button>
        )}
      </div>
    </div>
  );
};

export const StudentDashboardView: React.FC<StudentDashboardViewProps> = ({
  currentUser,
  appState,
  onCreateSubmission,
  onRespondSubmission,
  onDeleteSubmission,
  onJoinClassByCode,
  onAnswerQuestion,
}) => {
  const [studentTab, setStudentTab] = useState<'classwork' | 'stream' | 'todo'>('classwork');
  const [joinCodeOpen, setJoinCodeOpen] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [joinError, setJoinError] = useState('');
  const [joining, setJoining] = useState(false);
  const [nowMs] = useState(() => Date.now());

  const myClass = appState.classes.find((c) => c.id === currentUser.classId);
  const myTeam = appState.teams.find((t) => t.id === currentUser.teamId);
  const myTeammates = myTeam
    ? appState.users.filter((u) => u.role === 'student' && u.teamId === myTeam.id)
    : [];

  const myAssignments = appState.assignments.filter((a) => a.classId === currentUser.classId);
  const myAnnouncements = (appState.announcements || []).filter(
    (ann) => ann.classId === currentUser.classId
  );

  // Group classwork by topic
  const topicGroups = new Map<string, Assignment[]>();
  for (const item of myAssignments) {
    const key = item.topic?.trim() || 'General';
    const list = topicGroups.get(key) || [];
    list.push(item);
    topicGroups.set(key, list);
  }

  const handleJoinClass = async () => {
    const clean = joinCodeInput.trim().toUpperCase();
    if (!clean) return;
    setJoinError('');
    setJoining(true);
    try {
      await onJoinClassByCode(clean);
      setJoinCodeInput('');
      setJoinCodeOpen(false);
    } catch (err: any) {
      setJoinError(err?.message || 'Could not join class.');
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Private Student Academic Header (No Public Directory Links) */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono uppercase tracking-wider text-slate-500">
                {currentUser.roll || currentUser.username}
              </span>
              <span className="text-slate-300">•</span>
              <span className="text-xs font-medium text-blue-900 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                {myClass?.name || 'Enrolled Class'}
              </span>
              <button
                type="button"
                onClick={() => setJoinCodeOpen((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded"
              >
                <LogIn className="w-3 h-3" />
                <span>Join Class</span>
              </button>
            </div>
            <h1 className="text-xl font-semibold text-slate-900 mt-1">{currentUser.name}</h1>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              <span>Private Academic Workspace — Only your classwork, team consensus, and returned grades are shown.</span>
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-md px-4 py-3 min-w-[240px]">
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Your Assigned Team
            </div>
            <div className="text-sm font-semibold text-slate-900 mt-0.5">
              {myTeam ? myTeam.name : 'Unassigned'}
            </div>
            {myTeammates.length > 0 && (
              <div className="text-[11px] text-slate-600 mt-1.5 space-y-0.5">
                {myTeammates.map((tm) => (
                  <div key={tm.id} className="flex items-center justify-between gap-3">
                    <span className={tm.id === currentUser.id ? 'font-semibold text-slate-900' : ''}>
                      {tm.name}
                    </span>
                    <span className="font-mono text-slate-400">{tm.roll}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {joinCodeOpen && (
          <div className="bg-slate-50 border border-slate-200 rounded-md p-3.5 flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
              placeholder="Enter 6-character Class Join Code (e.g., ECEC26)"
              className="flex-1 min-w-[220px] px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded uppercase"
            />
            <button
              type="button"
              disabled={joining || !joinCodeInput.trim()}
              onClick={() => void handleJoinClass()}
              className="px-3.5 py-1.5 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded disabled:opacity-50"
            >
              {joining ? 'Joining...' : 'Join Class'}
            </button>
            {joinError && <span className="w-full text-xs text-rose-700">{joinError}</span>}
          </div>
        )}

        {/* Google Classroom Student Tabs */}
        <div className="flex flex-wrap items-center gap-1 border-t border-slate-100 pt-3">
          {(
            [
              ['classwork', `Classwork (${myAssignments.length})`],
              ['stream', `Stream (${myAnnouncements.length})`],
              ['todo', 'To-Do & Deadlines'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStudentTab(key)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                studentTab === key
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* STREAM TAB (Read-Only Announcements) */}
      {studentTab === 'stream' && (
        <ClassroomAnnouncementsPanel
          classId={currentUser.classId || ''}
          classNameLabel={myClass?.name || 'Your Class'}
          announcements={myAnnouncements}
          isTeacher={false}
        />
      )}

      {/* TO-DO & DEADLINES TAB */}
      {studentTab === 'todo' && (
        <CalendarTodoView
          appState={appState}
          currentUser={currentUser}
          isTeacher={false}
          onOpenItem={() => setStudentTab('classwork')}
        />
      )}

      {/* CLASSWORK TAB (Topics + Materials + Questions + Assignments with Inline Upload) */}
      {studentTab === 'classwork' && (
        <div className="space-y-6">
          {myAssignments.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-500">
              No classwork has been published for your class yet.
            </div>
          ) : (
            Array.from(topicGroups.entries()).map(([topicName, items]) => (
              <div key={topicName} className="space-y-4">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-600 border-b border-slate-200 pb-1.5">
                  {topicName} ({items.length})
                </h2>

                {items.map((asgn) => {
                  const isMaterial = asgn.itemType === 'material';
                  const isQuestion = asgn.itemType === 'question';
                  const hasRubric = !isMaterial && (asgn.instants?.length || 0) > 0;
                  const myEval = appState.evaluations.find(
                    (e) => e.assignmentId === asgn.id && e.studentId === currentUser.id
                  );
                  const evalRes = computeStudentAssignmentEvaluation(asgn, myEval);
                  const teamTotalInfo = appState.teamTotals?.[asgn.id];
                  const mySubs = appState.submissions.filter((s) => s.assignmentId === asgn.id);
                  const dueStatus = !isMaterial ? getSubmissionDueStatus(asgn, mySubs, nowMs) : null;
                  const officialRemarks = appState.adminComments.filter(
                    (c) => c.assignmentId === asgn.id
                  );
                  const existingAnswer = (appState.questionResponses || []).find(
                    (q) => q.assignmentId === asgn.id && q.studentId === currentUser.id
                  );

                  return (
                    <div key={asgn.id} className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
                      <div className="p-5 border-b border-slate-200 flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            {isMaterial && <BookOpen className="w-4 h-4 text-blue-800" />}
                            {isQuestion && <HelpCircle className="w-4 h-4 text-indigo-700" />}
                            <h3 className="text-base font-semibold text-slate-900">{asgn.title}</h3>
                            <span className="text-[10px] uppercase font-medium px-2 py-0.5 bg-slate-100 text-slate-600 rounded">
                              {asgn.itemType || 'assignment'}
                            </span>
                            {asgn.dueDate && (
                              <span className="text-xs font-mono px-2 py-0.5 bg-slate-100 border border-slate-200 rounded text-slate-700">
                                Due: {asgn.dueDate}
                                {asgn.dueTime ? ` ${asgn.dueTime}` : ''}
                              </span>
                            )}
                            {dueStatus === 'turned_in_on_time' && (
                              <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800">
                                Turned In
                              </span>
                            )}
                            {dueStatus === 'turned_in_late' && (
                              <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800">
                                Turned In Late
                              </span>
                            )}
                            {dueStatus === 'missing' && (
                              <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-800">
                                Missing
                              </span>
                            )}
                            {dueStatus === 'closed' && (
                              <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                                Closed
                              </span>
                            )}
                          </div>
                          {asgn.description && (
                            <p className="text-xs text-slate-600 mt-1.5 max-w-2xl whitespace-pre-line">
                              {asgn.description}
                            </p>
                          )}
                        </div>

                        {hasRubric && (
                          <div className="flex items-center gap-3">
                            <div className="text-right px-3 py-1.5 bg-slate-50 border border-slate-200 rounded">
                              <div className="text-[10px] uppercase tracking-wider text-slate-500">
                                Your Returned Score
                              </div>
                              <div className="text-base font-mono font-bold text-slate-900 tabular-nums">
                                {myEval?.absent ? (
                                  <span className="text-xs font-sans font-semibold text-rose-700">
                                    Absent (0 / 100)
                                  </span>
                                ) : myEval ? (
                                  <>
                                    {evalRes.weightedTotal}{' '}
                                    <span className="text-xs font-normal text-slate-500">/ 100</span>
                                  </>
                                ) : (
                                  <span className="text-xs font-sans font-medium text-slate-500">
                                    Not returned
                                  </span>
                                )}
                              </div>
                            </div>

                            {teamTotalInfo && myEval && (
                              <div className="text-right px-3 py-1.5 bg-blue-50/60 border border-blue-200 rounded">
                                <div className="text-[10px] uppercase tracking-wider text-blue-800">
                                  Team Total (Returned)
                                </div>
                                <div className="text-base font-mono font-bold text-blue-950 tabular-nums">
                                  {teamTotalInfo.teamTotal}{' '}
                                  <span className="text-xs font-normal text-blue-700">
                                    / {teamTotalInfo.maxPossibleTeamScore}
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="p-5 space-y-4">
                        {/* Teacher Reference Attachments (Inline Viewer, Zero Download) */}
                        {asgn.attachments && asgn.attachments.length > 0 && (
                          <div className="space-y-2">
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                              Reference Materials &amp; Attachments
                            </h4>
                            <div
                              className={`grid gap-3 ${
                                asgn.attachments.length === 1 ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'
                              }`}
                            >
                              {asgn.attachments.map((att) => (
                                <MediaPreview key={att.id} attachment={att} compact />
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Marking Instants & Personal Status Table */}
                        {hasRubric && (
                          <div>
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                              Marking Instants &amp; Evaluation Status
                            </h4>
                            <div className="border border-slate-200 rounded-md overflow-hidden">
                              <table className="w-full text-left border-collapse">
                                <thead>
                                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                                    <th className="px-4 py-2">Criterion / Instant</th>
                                    <th className="px-4 py-2 text-right">Max Marks</th>
                                    <th className="px-4 py-2 text-right">Weightage</th>
                                    <th className="px-4 py-2 text-right">Your Marks</th>
                                    <th className="px-4 py-2 text-right">Weighted Points</th>
                                    <th className="px-4 py-2 text-right">Status</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-xs">
                                  {evalRes.breakdown.map((b) => (
                                    <tr key={b.instantId}>
                                      <td className="px-4 py-2 font-medium text-slate-900">{b.instantName}</td>
                                      <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-600">
                                        {b.maxMarks}
                                      </td>
                                      <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-600">
                                        {b.weightage}%
                                      </td>
                                      <td className="px-4 py-2 text-right font-mono tabular-nums font-medium text-slate-900">
                                        {b.marks !== null ? `${b.marks} / ${b.maxMarks}` : '—'}
                                      </td>
                                      <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-800">
                                        {b.weightedScore} / {b.weightage}
                                      </td>
                                      <td className="px-4 py-2 text-right">
                                        {b.completed ? (
                                          <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded text-[11px] font-medium">
                                            <CheckCircle2 className="w-3 h-3" />
                                            Returned
                                          </span>
                                        ) : (
                                          <span className="inline-flex items-center gap-1 text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded text-[11px] font-medium">
                                            <Clock className="w-3 h-3" />
                                            Pending
                                          </span>
                                        )}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}

                        {/* Read-only Official Faculty Comments */}
                        {officialRemarks.length > 0 && (
                          <div className="bg-slate-50 border border-slate-200 rounded-md p-3.5 space-y-2">
                            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                              Official Faculty Evaluator Remarks (Read-Only)
                            </div>
                            {officialRemarks.map((c) => (
                              <div key={c.id} className="text-xs text-slate-700 bg-white border border-slate-200 rounded p-2.5">
                                <span className="font-semibold text-slate-900">{c.authorName}: </span>
                                <span>{c.content}</span>
                                <span className="block text-[10px] text-slate-400 mt-0.5">
                                  {new Date(c.createdAt).toLocaleString()}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Question Check-In Response */}
                        {isQuestion && (
                          <StudentQuestionCard
                            assignment={asgn}
                            existingAnswer={existingAnswer}
                            onAnswerQuestion={onAnswerQuestion}
                          />
                        )}

                        {/* Team Deliverables, Upload Dropzone & Teammate Permission Consensus */}
                        {!isMaterial && !isQuestion && (
                          <AssignmentDeliverableSection
                            assignment={asgn}
                            currentUser={currentUser}
                            teammates={myTeammates}
                            submissions={mySubs}
                            onCreateSubmission={onCreateSubmission}
                            onRespondSubmission={onRespondSubmission}
                            onDeleteSubmission={onDeleteSubmission}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
