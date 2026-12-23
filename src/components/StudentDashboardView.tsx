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
  ClipboardList,
  LogIn,
  Send,
  ChevronDown,
  ChevronRight,
  Users,
  Calendar,
} from 'lucide-react';
import type { AppState, Assignment, Submission, SubmissionAttachment, User } from '../types';
import {
  computeAssignmentDueDateTime,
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
      setActionError(err?.message || 'Failed to update approval.');
    } finally {
      setResponding(false);
    }
  };

  return (
    <div
      className={`border rounded-lg p-4 space-y-3 ${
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
                Submitted ({approval.approvedCount}/{Math.max(1, approval.requiredCount)})
              </span>
            ) : approval.rejectedCount > 0 ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded bg-rose-50 text-rose-800 border border-rose-200">
                <AlertTriangle className="w-3 h-3" />
                Changes Requested ({approval.approvedCount}/{approval.requiredCount})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded bg-amber-50 text-amber-800 border border-amber-200">
                <Clock className="w-3 h-3" />
                Awaiting Teammates ({approval.approvedCount}/{approval.requiredCount})
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {uploader?.name || (sub.submittedBy === currentUser.id ? currentUser.name : 'Teammate')} •{' '}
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

      {teammates.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-md p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              Team Approvals ({approval.approvedCount}/{approval.requiredCount})
            </span>
            {!approval.isFullyApproved && (
              <span className="text-[11px] text-slate-500">
                Sent to faculty once all teammates accept.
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
                      {note}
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
                    <span>{responding ? 'Updating...' : 'Approve Submission'}</span>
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
                    <span>Request Changes</span>
                  </button>
                )}

                {hasAccepted && (
                  <button
                    type="button"
                    disabled={responding}
                    onClick={() => handleDecision('withdraw')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-300 hover:bg-slate-50 rounded-md disabled:opacity-50"
                  >
                    <span>Withdraw Approval</span>
                  </button>
                )}
              </div>

              {showRejectNote && (
                <div className="flex flex-wrap gap-2 items-center">
                  <input
                    type="text"
                    value={rejectNote}
                    onChange={(e) => setRejectNote(e.target.value)}
                    placeholder="Reason for requesting changes (optional)..."
                    className="flex-1 min-w-[200px] px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                  />
                  <button
                    type="button"
                    disabled={responding}
                    onClick={() => handleDecision('reject')}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-rose-700 hover:bg-rose-800 rounded"
                  >
                    Confirm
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
          <span>Your Work ({submissions.length})</span>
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
              {isDrawerOpen ? 'Close Upload' : submissions.length > 0 ? 'Add Work' : 'Turn In Work'}
            </span>
          </button>
        ) : locked ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-800 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded">
            <Lock className="w-3 h-3" />
            <span>Submissions closed</span>
          </span>
        ) : (
          <span className="text-[11px] font-medium text-slate-500 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded">
            No file upload required
          </span>
        )}
      </div>

      {isDrawerOpen && (
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800">Upload Deliverable</span>
            {teammates.length > 1 && (
              <span className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                Requires all {teammates.length} teammates&apos; approval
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
                  Uploading: {uploadProgress.filename}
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
              <span className="font-medium">Choose File (Video, PDF, PPT, Doc, Image, ZIP)</span>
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
                  <span className="truncate font-medium text-emerald-900">{att.name}</span>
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
            placeholder="Title"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
          />
          <textarea
            rows={2}
            value={subSummary}
            onChange={(e) => setSubSummary(e.target.value)}
            placeholder="Notes (optional)"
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
                ? 'Saving...'
                : teammates.length > 1
                ? 'Save & Request Approval'
                : 'Turn In'}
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
    <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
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
          placeholder="Type your answer..."
          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md disabled:bg-slate-100"
        />
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-slate-500">
          {existingAnswer
            ? `Submitted ${new Date(existingAnswer.submittedAt).toLocaleString()}`
            : locked
            ? 'Closed'
            : 'Visible to faculty only'}
        </span>
        {!locked && (
          <button
            type="button"
            disabled={saving || (!answerText.trim() && !selectedOption)}
            onClick={() => void handleSend()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-md disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : existingAnswer ? 'Update' : 'Turn In'}</span>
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
  const [studentTab, setStudentTab] = useState<'stream' | 'classwork' | 'todo' | 'team'>('stream');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [topicFilter, setTopicFilter] = useState<string>('ALL');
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

  const myAssignments = [...appState.assignments]
    .filter((a) => a.classId === currentUser.classId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const myAnnouncements = (appState.announcements || []).filter(
    (ann) => ann.classId === currentUser.classId
  );

  // Upcoming assignments for the Classroom left sidebar card
  const upcomingItems = myAssignments
    .filter((a) => a.itemType !== 'material')
    .filter((a) => {
      if (a.itemType === 'question') {
        return !(appState.questionResponses || []).some(
          (q) => q.assignmentId === a.id && q.studentId === currentUser.id
        );
      }
      const subs = appState.submissions.filter((s) => s.assignmentId === a.id);
      const st = getSubmissionDueStatus(a, subs, nowMs);
      return st === 'assigned' || st === 'missing';
    })
    .sort(
      (a, b) =>
        (computeAssignmentDueDateTime(a) ?? Number.MAX_SAFE_INTEGER) -
        (computeAssignmentDueDateTime(b) ?? Number.MAX_SAFE_INTEGER)
    )
    .slice(0, 3);

  // Group classwork by topic
  const topicGroups = new Map<string, Assignment[]>();
  for (const item of myAssignments) {
    const key = item.topic?.trim() || 'General';
    const list = topicGroups.get(key) || [];
    list.push(item);
    topicGroups.set(key, list);
  }
  const topicNames = Array.from(topicGroups.keys());
  const activeExpandedId = expandedId ?? (myAssignments.length === 1 ? myAssignments[0].id : null);

  const openClassworkItem = (assignmentId: string) => {
    setTopicFilter('ALL');
    setExpandedId(assignmentId);
    setStudentTab('classwork');
  };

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

  const renderItemBadgeIcon = (itemType?: string) => {
    if (itemType === 'material') {
      return (
        <span className="w-9 h-9 rounded-full bg-teal-700 text-white flex items-center justify-center shrink-0">
          <BookOpen className="w-4 h-4" />
        </span>
      );
    }
    if (itemType === 'question') {
      return (
        <span className="w-9 h-9 rounded-full bg-indigo-700 text-white flex items-center justify-center shrink-0">
          <HelpCircle className="w-4 h-4" />
        </span>
      );
    }
    return (
      <span className="w-9 h-9 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0">
        <ClipboardList className="w-4 h-4" />
      </span>
    );
  };

  return (
    <div className="space-y-5">
      {/* Classroom Class Banner */}
      <div className="rounded-xl bg-gradient-to-r from-slate-900 via-blue-950 to-slate-800 text-white p-6 sm:p-7 shadow-sm flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 font-mono">
            <span>{myClass?.code || 'CLASS'}</span>
            {myClass?.semester && (
              <>
                <span>•</span>
                <span>{myClass.semester}</span>
              </>
            )}
            {myTeam && (
              <>
                <span>•</span>
                <span className="text-white font-sans font-medium">{myTeam.name}</span>
              </>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight truncate">
            {myClass?.name || 'My Class'}
          </h1>
          <div className="text-xs text-slate-300">
            {currentUser.name}
            {currentUser.roll ? ` • ${currentUser.roll}` : ''}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setJoinCodeOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-md transition-colors"
        >
          <LogIn className="w-3.5 h-3.5" />
          <span>Join Class</span>
        </button>
      </div>

      {joinCodeOpen && (
        <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-sm flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={joinCodeInput}
            onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
            placeholder="Class code"
            className="flex-1 min-w-[200px] px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded uppercase"
          />
          <button
            type="button"
            disabled={joining || !joinCodeInput.trim()}
            onClick={() => void handleJoinClass()}
            className="px-3.5 py-1.5 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded disabled:opacity-50"
          >
            {joining ? 'Joining...' : 'Join'}
          </button>
          {joinError && <span className="w-full text-xs text-rose-700">{joinError}</span>}
        </div>
      )}

      {/* Classroom Underline Tab Bar */}
      <div className="border-b border-slate-200 flex items-center gap-1 overflow-x-auto bg-white rounded-t-lg px-2 shadow-sm">
        {(
          [
            ['stream', 'Stream'],
            ['classwork', `Classwork (${myAssignments.length})`],
            ['todo', 'To-Do'],
            ['team', 'My Team'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setStudentTab(key)}
            className={`px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
              studentTab === key
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* STREAM TAB (Two-Column Classroom Feed) */}
      {studentTab === 'stream' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Sidebar: Upcoming + Team Quick Card */}
          <div className="lg:col-span-3 space-y-4">
            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Upcoming
                </h2>
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
              </div>

              {upcomingItems.length === 0 ? (
                <p className="text-xs text-slate-500">No work due soon.</p>
              ) : (
                <div className="space-y-2.5">
                  {upcomingItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openClassworkItem(item.id)}
                      className="w-full text-left p-2 -mx-2 rounded hover:bg-slate-50 transition-colors"
                    >
                      <div className="text-[11px] font-mono text-slate-500">
                        {item.dueDate ? `Due ${item.dueDate}` : 'No due date'}
                      </div>
                      <div className="text-xs font-semibold text-slate-900 truncate mt-0.5">
                        {item.title}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setStudentTab('todo')}
                className="text-xs font-medium text-blue-900 hover:underline"
              >
                View all
              </button>
            </div>

            {myTeam && (
              <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                    My Team
                  </h2>
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                </div>
                <div className="text-sm font-semibold text-slate-900">{myTeam.name}</div>
                <div className="text-[11px] text-slate-500">{myTeammates.length} member(s)</div>
                <button
                  type="button"
                  onClick={() => setStudentTab('team')}
                  className="text-xs font-medium text-blue-900 hover:underline"
                >
                  View team
                </button>
              </div>
            )}
          </div>

          {/* Main Column: Announcements + Classwork Stream Posts */}
          <div className="lg:col-span-9 space-y-4">
            {myAnnouncements.length > 0 && (
              <ClassroomAnnouncementsPanel
                classId={currentUser.classId || ''}
                classNameLabel={myClass?.name || 'Your Class'}
                announcements={myAnnouncements}
                isTeacher={false}
              />
            )}

            {myAssignments.length === 0 && myAnnouncements.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-500 shadow-sm">
                Nothing posted yet.
              </div>
            ) : (
              <div className="space-y-3">
                {myAssignments.map((asgn) => {
                  const isMaterial = asgn.itemType === 'material';
                  const mySubs = appState.submissions.filter((s) => s.assignmentId === asgn.id);
                  const dueStatus = !isMaterial ? getSubmissionDueStatus(asgn, mySubs, nowMs) : null;
                  const myEval = appState.evaluations.find(
                    (e) => e.assignmentId === asgn.id && e.studentId === currentUser.id
                  );
                  const evalRes = computeStudentAssignmentEvaluation(asgn, myEval);
                  const verb =
                    asgn.itemType === 'material'
                      ? 'posted new material'
                      : asgn.itemType === 'question'
                      ? 'posted a new question'
                      : 'posted a new assignment';

                  return (
                    <button
                      key={asgn.id}
                      type="button"
                      onClick={() => openClassworkItem(asgn.id)}
                      className="w-full text-left bg-white border border-slate-200 hover:border-slate-300 hover:shadow rounded-lg px-5 py-4 shadow-sm flex items-center justify-between gap-4 transition-all"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        {renderItemBadgeIcon(asgn.itemType)}
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 truncate">
                            Faculty {verb}: <span className="font-semibold">{asgn.title}</span>
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                            <span>{new Date(asgn.createdAt).toLocaleDateString()}</span>
                            {asgn.dueDate && <span>• Due {asgn.dueDate}</span>}
                            {asgn.topic && <span>• {asgn.topic}</span>}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-2">
                        {myEval?.absent ? (
                          <span className="px-2 py-0.5 text-[11px] font-semibold rounded bg-rose-50 text-rose-700 border border-rose-200">
                            Absent
                          </span>
                        ) : myEval && !isMaterial ? (
                          <span className="px-2 py-0.5 text-[11px] font-mono font-semibold rounded bg-blue-50 text-blue-900 border border-blue-200">
                            {evalRes.weightedTotal}/100
                          </span>
                        ) : dueStatus === 'turned_in_on_time' ? (
                          <span className="px-2 py-0.5 text-[11px] font-medium rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                            Turned In
                          </span>
                        ) : dueStatus === 'turned_in_late' ? (
                          <span className="px-2 py-0.5 text-[11px] font-medium rounded bg-amber-50 text-amber-800 border border-amber-200">
                            Late
                          </span>
                        ) : dueStatus === 'missing' ? (
                          <span className="px-2 py-0.5 text-[11px] font-medium rounded bg-rose-50 text-rose-800 border border-rose-200">
                            Missing
                          </span>
                        ) : null}
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TO-DO TAB */}
      {studentTab === 'todo' && (
        <CalendarTodoView
          appState={appState}
          currentUser={currentUser}
          isTeacher={false}
          onOpenItem={(asgn) => openClassworkItem(asgn.id)}
        />
      )}

      {/* MY TEAM TAB */}
      {studentTab === 'team' && (
        <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200">
            <h2 className="text-lg font-semibold text-slate-900">
              {myTeam ? myTeam.name : 'No Team Assigned'}
            </h2>
            {myTeam?.description && (
              <p className="text-xs text-slate-600 mt-1">{myTeam.description}</p>
            )}
          </div>
          {myTeammates.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              You have not been assigned to a team yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {myTeammates.map((member) => (
                <div key={member.id} className="px-6 py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold flex items-center justify-center shrink-0">
                      {member.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="text-sm font-medium text-slate-900 truncate">
                      {member.name}
                      {member.id === currentUser.id ? ' (You)' : ''}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-slate-500 shrink-0">
                    {member.roll || member.username}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CLASSWORK TAB (Topic Filter + Collapsible Classroom Items) */}
      {studentTab === 'classwork' && (
        <div className="space-y-5">
          {topicNames.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTopicFilter('ALL')}
                className={`px-3 py-1.5 text-xs font-medium rounded-full border transition-colors ${
                  topicFilter === 'ALL'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                All topics
              </button>
              {topicNames.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTopicFilter(t)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-full border transition-colors ${
                    topicFilter === t
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          )}

          {myAssignments.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-500 shadow-sm">
              No classwork posted yet.
            </div>
          ) : (
            Array.from(topicGroups.entries())
              .filter(([topicName]) => topicFilter === 'ALL' || topicFilter === topicName)
              .map(([topicName, items]) => (
                <div key={topicName} className="space-y-2.5">
                  <h2 className="text-lg font-medium text-slate-900 border-b-2 border-slate-900 pb-1.5 px-1">
                    {topicName}
                  </h2>

                  <div className="space-y-2.5">
                    {items.map((asgn) => {
                      const isExpanded = activeExpandedId === asgn.id;
                      const isMaterial = asgn.itemType === 'material';
                      const isQuestion = asgn.itemType === 'question';
                      const hasRubric = !isMaterial && (asgn.instants?.length || 0) > 0;
                      const myEval = appState.evaluations.find(
                        (e) => e.assignmentId === asgn.id && e.studentId === currentUser.id
                      );
                      const evalRes = computeStudentAssignmentEvaluation(asgn, myEval);
                      const teamTotalInfo = appState.teamTotals?.[asgn.id];
                      const mySubs = appState.submissions.filter((s) => s.assignmentId === asgn.id);
                      const dueStatus = !isMaterial
                        ? getSubmissionDueStatus(asgn, mySubs, nowMs)
                        : null;
                      const officialRemarks = appState.adminComments.filter(
                        (c) => c.assignmentId === asgn.id
                      );
                      const existingAnswer = (appState.questionResponses || []).find(
                        (q) => q.assignmentId === asgn.id && q.studentId === currentUser.id
                      );

                      return (
                        <div
                          key={asgn.id}
                          className={`bg-white border rounded-lg overflow-hidden transition-shadow ${
                            isExpanded
                              ? 'border-slate-300 shadow-md'
                              : 'border-slate-200 shadow-sm hover:shadow'
                          }`}
                        >
                          {/* Collapsible Classroom Item Header */}
                          <button
                            type="button"
                            onClick={() => setExpandedId(isExpanded ? null : asgn.id)}
                            className="w-full text-left px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                          >
                            <div className="flex items-center gap-3.5 min-w-0">
                              {renderItemBadgeIcon(asgn.itemType)}
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-slate-900 truncate">
                                  {asgn.title}
                                </div>
                                <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                                  <span className="capitalize">{asgn.itemType || 'assignment'}</span>
                                  {asgn.dueDate && (
                                    <span>
                                      • Due {asgn.dueDate}
                                      {asgn.dueTime ? ` ${asgn.dueTime}` : ''}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {myEval?.absent ? (
                                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-700">
                                  Absent (0/100)
                                </span>
                              ) : myEval && hasRubric ? (
                                <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-900">
                                  {evalRes.weightedTotal}/100
                                </span>
                              ) : dueStatus === 'turned_in_on_time' ? (
                                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800">
                                  Turned In
                                </span>
                              ) : dueStatus === 'turned_in_late' ? (
                                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800">
                                  Late
                                </span>
                              ) : dueStatus === 'missing' ? (
                                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-800">
                                  Missing
                                </span>
                              ) : dueStatus === 'closed' ? (
                                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                                  Closed
                                </span>
                              ) : null}
                              {isExpanded ? (
                                <ChevronDown className="w-4 h-4 text-slate-500" />
                              ) : (
                                <ChevronRight className="w-4 h-4 text-slate-400" />
                              )}
                            </div>
                          </button>

                          {/* Expanded Classroom Detail Body */}
                          {isExpanded && (
                            <div className="border-t border-slate-200 p-5 space-y-4">
                              <div className="flex flex-wrap items-start justify-between gap-4">
                                <div className="max-w-2xl">
                                  {asgn.description ? (
                                    <p className="text-sm text-slate-700 whitespace-pre-line">
                                      {asgn.description}
                                    </p>
                                  ) : (
                                    <p className="text-xs text-slate-400">No additional instructions.</p>
                                  )}
                                </div>

                                {hasRubric && (
                                  <div className="flex items-center gap-3 shrink-0">
                                    <div className="text-right px-3 py-1.5 bg-slate-50 border border-slate-200 rounded">
                                      <div className="text-[10px] uppercase tracking-wider text-slate-500">
                                        Your Score
                                      </div>
                                      <div className="text-base font-mono font-bold text-slate-900 tabular-nums">
                                        {myEval?.absent ? (
                                          <span className="text-xs font-sans font-semibold text-rose-700">
                                            Absent (0/100)
                                          </span>
                                        ) : myEval ? (
                                          <>
                                            {evalRes.weightedTotal}{' '}
                                            <span className="text-xs font-normal text-slate-500">/100</span>
                                          </>
                                        ) : (
                                          <span className="text-xs font-sans font-medium text-slate-500">
                                            Pending
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    {teamTotalInfo && myEval && (
                                      <div className="text-right px-3 py-1.5 bg-blue-50/60 border border-blue-200 rounded">
                                        <div className="text-[10px] uppercase tracking-wider text-blue-800">
                                          Team Total
                                        </div>
                                        <div className="text-base font-mono font-bold text-blue-950 tabular-nums">
                                          {teamTotalInfo.teamTotal}{' '}
                                          <span className="text-xs font-normal text-blue-700">
                                            /{teamTotalInfo.maxPossibleTeamScore}
                                          </span>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>

                              {asgn.attachments && asgn.attachments.length > 0 && (
                                <div className="space-y-2">
                                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                    Attachments
                                  </h4>
                                  <div
                                    className={`grid gap-3 ${
                                      asgn.attachments.length === 1
                                        ? 'grid-cols-1'
                                        : 'grid-cols-1 lg:grid-cols-2'
                                    }`}
                                  >
                                    {asgn.attachments.map((att) => (
                                      <MediaPreview key={att.id} attachment={att} compact />
                                    ))}
                                  </div>
                                </div>
                              )}

                              {hasRubric && (
                                <div>
                                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                                    Rubric Breakdown
                                  </h4>
                                  <div className="border border-slate-200 rounded-md overflow-x-auto">
                                    <table className="w-full text-left border-collapse">
                                      <thead>
                                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                                          <th className="px-4 py-2">Criterion</th>
                                          <th className="px-4 py-2 text-right">Max</th>
                                          <th className="px-4 py-2 text-right">Weight</th>
                                          <th className="px-4 py-2 text-right">Marks</th>
                                          <th className="px-4 py-2 text-right">Points</th>
                                          <th className="px-4 py-2 text-right">Status</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100 text-xs">
                                        {evalRes.breakdown.map((b) => (
                                          <tr key={b.instantId}>
                                            <td className="px-4 py-2 font-medium text-slate-900">
                                              {b.instantName}
                                            </td>
                                            <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-600">
                                              {b.maxMarks}
                                            </td>
                                            <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-600">
                                              {b.weightage}%
                                            </td>
                                            <td className="px-4 py-2 text-right font-mono tabular-nums font-medium text-slate-900">
                                              {myEval?.absent
                                                ? 'ABS'
                                                : b.marks !== null
                                                ? `${b.marks}/${b.maxMarks}`
                                                : '—'}
                                            </td>
                                            <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-800">
                                              {myEval?.absent ? `0/${b.weightage}` : `${b.weightedScore}/${b.weightage}`}
                                            </td>
                                            <td className="px-4 py-2 text-right">
                                              {b.completed ? (
                                                <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded text-[11px] font-medium">
                                                  <CheckCircle2 className="w-3 h-3" />
                                                  {myEval?.absent ? 'Absent' : 'Graded'}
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

                              {officialRemarks.length > 0 && (
                                <div className="bg-slate-50 border border-slate-200 rounded-md p-3.5 space-y-2">
                                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                                    Faculty Remarks
                                  </div>
                                  {officialRemarks.map((c) => (
                                    <div
                                      key={c.id}
                                      className="text-xs text-slate-700 bg-white border border-slate-200 rounded p-2.5"
                                    >
                                      <span className="font-semibold text-slate-900">
                                        {c.authorName}:{' '}
                                      </span>
                                      <span>{c.content}</span>
                                      <span className="block text-[10px] text-slate-400 mt-0.5">
                                        {new Date(c.createdAt).toLocaleString()}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {isQuestion && (
                                <StudentQuestionCard
                                  assignment={asgn}
                                  existingAnswer={existingAnswer}
                                  onAnswerQuestion={onAnswerQuestion}
                                />
                              )}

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
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
          )}
        </div>
      )}
    </div>
  );
};
