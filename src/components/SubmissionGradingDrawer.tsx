import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Save,
  CheckCircle2,
  Clock,
  Loader2,
  AlertCircle,
  ShieldCheck,
  Send,
  Trash2,
  FileText,
  ExternalLink,
  Calendar,
  Users,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type {
  AppState,
  Assignment,
  InstantScoreEntry,
  Team,
} from '../types';
import {
  computeStudentAssignmentEvaluation,
  getSubmissionDueStatus,
  round2,
} from '../../shared/grading.js';
import { useEvaluationAutoSave } from '../hooks/useEvaluationAutoSave';
import { MediaPreview } from './MediaPreview';
import { CommentBankPopover } from './CommentBankPopover';
import { TeamOverallScoreBar } from './TeamOverallScoreBar';

interface SubmissionGradingDrawerProps {
  team: Team;
  assignment: Assignment;
  teamQueue?: Team[];
  initialSubmissionId?: string;
  appState: AppState;
  onClose: () => void;
  onSwitchTeam?: (teamId: string) => void;
  onOpenFullMatrix: (assignmentId: string) => void;
  onReturnTeamGrades: (assignmentId: string, teamId: string) => Promise<void>;
  onSaveBulkEvaluations: (
    assignmentId: string,
    records: Array<{ studentId: string; scores: Record<string, InstantScoreEntry> }>,
    options?: { silent?: boolean }
  ) => Promise<void>;
  onPostAdminComment: (payload: {
    assignmentId: string;
    targetType: 'team' | 'student' | 'submission';
    targetId: string;
    content: string;
  }) => Promise<void>;
  onDeleteAdminComment: (commentId: string) => Promise<void>;
  onAddCommentBank: (payload: { label: string; text: string }) => Promise<void>;
  onDeleteCommentBank: (id: string) => Promise<void>;
}

/**
 * Google Classroom-style in-place review & grading overlay.
 * Keeps the teacher on the exact same tab with the team's submitted post/slides
 * pinned on the left and live auto-saving rubric grading on the right.
 */
export const SubmissionGradingDrawer: React.FC<SubmissionGradingDrawerProps> = ({
  team,
  assignment,
  teamQueue = [],
  initialSubmissionId,
  appState,
  onClose,
  onSwitchTeam,
  onOpenFullMatrix,
  onReturnTeamGrades,
  onSaveBulkEvaluations,
  onPostAdminComment,
  onDeleteAdminComment,
  onAddCommentBank,
  onDeleteCommentBank,
}) => {
  const cls = appState.classes.find((c) => c.id === team.classId);
  const members = appState.users.filter((u) => u.role === 'student' && u.teamId === team.id);
  const teamSubmissions = appState.submissions.filter(
    (s) => s.teamId === team.id && s.assignmentId === assignment.id
  );
  const approvedSubs = teamSubmissions.filter(
    (s) => s.approvalStatus !== 'pending_approval' && s.approvalStatus !== 'rejected'
  );
  const pendingSubs = teamSubmissions.filter(
    (s) => s.approvalStatus === 'pending_approval' || s.approvalStatus === 'rejected'
  );
  const teamComments = appState.adminComments.filter(
    (c) => c.assignmentId === assignment.id && c.targetType === 'team' && c.targetId === team.id
  );

  const [activeSubId, setActiveSubId] = useState<string>(
    initialSubmissionId && approvedSubs.some((s) => s.id === initialSubmissionId)
      ? initialSubmissionId
      : approvedSubs[0]?.id || ''
  );
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [returning, setReturning] = useState(false);

  const teamQueueIndex = teamQueue.findIndex((t) => t.id === team.id);
  const prevTeam = teamQueueIndex > 0 ? teamQueue[teamQueueIndex - 1] : null;
  const nextTeam =
    teamQueueIndex >= 0 && teamQueueIndex < teamQueue.length - 1
      ? teamQueue[teamQueueIndex + 1]
      : null;
  const hasScoredMarks = (scores?: Record<string, InstantScoreEntry>) =>
    Object.values(scores || {}).some(
      (s) => Boolean(s && (s.completed === true || (s.marks !== null && s.marks !== undefined)))
    );

  const teamDueStatus = getSubmissionDueStatus(assignment, approvedSubs);
  const gradedTeamEvals = appState.evaluations.filter(
    (e) => e.assignmentId === assignment.id && e.teamId === team.id && hasScoredMarks(e.scores)
  );
  const hasGradedTeamEvals = gradedTeamEvals.length > 0;
  const hasDraftEvals = gradedTeamEvals.some((e) => e.returned === false);

  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const {
    localEdits,
    rawDrafts,
    saving,
    autoSaveState,
    lastSavedAt,
    saveErrorMsg,
    dirtyStudentIds,
    getStudentEffectiveScores,
    handleMarkInputChange,
    handleMarkInputBlur,
    handleToggleCompleted,
    applyBatchScores,
    flushEvaluations,
    flushIfDirty,
  } = useEvaluationAutoSave({
    assignmentId: assignment.id,
    evaluations: appState.evaluations,
    fallbackStudentIds: members.map((m) => m.id),
    onSaveBulkEvaluations,
  });

  const handleSafeClose = async () => {
    await flushIfDirty();
    onClose();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        void (async () => {
          await flushIfDirty();
          onClose();
        })();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [flushIfDirty, onClose]);

  const activeSub = approvedSubs.find((s) => s.id === activeSubId) || approvedSubs[0] || null;
  const activeSubmitter = activeSub
    ? members.find((m) => m.id === activeSub.submittedBy)
    : undefined;

  const teamTotal = round2(
    members.reduce((sum, m) => {
      const ev = computeStudentAssignmentEvaluation(assignment, {
        scores: getStudentEffectiveScores(m.id),
      });
      return sum + ev.weightedTotal;
    }, 0)
  );
  const teamMax = members.length * 100;
  const hasAnyVisibleMarks =
    hasGradedTeamEvals || members.some((m) => hasScoredMarks(getStudentEffectiveScores(m.id)));
  const hasUnreturnedNewLocalMarks = members.some((m) => {
    const existing = appState.evaluations.find(
      (e) => e.assignmentId === assignment.id && e.studentId === m.id
    );
    const localHasMarks = hasScoredMarks(getStudentEffectiveScores(m.id));
    return localHasMarks && (!existing || !hasScoredMarks(existing.scores) || existing.returned === false);
  });
  const canReturnGrades = hasDraftEvals || hasUnreturnedNewLocalMarks;
  const showReturnedBadge = hasAnyVisibleMarks && !canReturnGrades;

  const rowIndexByStudentId = new Map<string, number>();
  members.forEach((m, idx) => rowIndexByStudentId.set(m.id, idx));

  const handleCellKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    studentId: string,
    colIdx: number
  ) => {
    const rowIdx = rowIndexByStudentId.get(studentId);
    if (rowIdx === undefined) return;

    let nextRow = rowIdx;
    let nextCol = colIdx;

    if (e.key === 'ArrowUp') {
      nextRow = Math.max(0, rowIdx - 1);
    } else if (e.key === 'ArrowDown' || e.key === 'Enter') {
      nextRow = Math.min(members.length - 1, rowIdx + 1);
    } else if (e.key === 'ArrowLeft') {
      nextCol = Math.max(0, colIdx - 1);
    } else if (e.key === 'ArrowRight') {
      nextCol = Math.min(assignment.instants.length - 1, colIdx + 1);
    } else {
      return;
    }

    e.preventDefault();
    const targetMemberId = members[nextRow]?.id;
    const targetInstantId = assignment.instants[nextCol]?.id;
    if (!targetMemberId || !targetInstantId) return;

    const targetEl = inputRefs.current[`${targetMemberId}::${targetInstantId}`];
    if (targetEl) {
      targetEl.focus();
      targetEl.select();
      targetEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  };

  const handlePostRemark = async () => {
    const clean = commentText.trim();
    if (!clean || postingComment) return;
    setPostingComment(true);
    try {
      await onPostAdminComment({
        assignmentId: assignment.id,
        targetType: 'team',
        targetId: team.id,
        content: clean,
      });
      setCommentText('');
    } finally {
      setPostingComment(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4"
      onClick={() => void handleSafeClose()}
    >
      <div
        className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-[1440px] h-[94vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Classroom Review Bar */}
        <div className="px-4 sm:px-5 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm sm:text-base font-semibold text-slate-900 truncate">
                <Users className="w-4 h-4 text-slate-500 shrink-0" />
                <span>{team.name}</span>
              </span>
              {cls && (
                <span className="px-2 py-0.5 text-[11px] font-medium bg-blue-50 text-blue-900 border border-blue-200 rounded">
                  {cls.name}
                </span>
              )}
              <span className="px-2 py-0.5 text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200 rounded">
                {assignment.title}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5 truncate">
              Classroom Review — View post without downloading and grade right here (no tab switch).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Next / Previous Team Pager */}
            {onSwitchTeam && teamQueue.length > 1 && (
              <div className="inline-flex items-center border border-slate-300 rounded-md overflow-hidden bg-white">
                <button
                  type="button"
                  disabled={!prevTeam}
                  onClick={() => {
                    if (!prevTeam) return;
                    void (async () => {
                      await flushIfDirty();
                      onSwitchTeam(prevTeam.id);
                    })();
                  }}
                  className="p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30 border-r border-slate-200"
                  title={prevTeam ? `Previous: ${prevTeam.name}` : 'First team'}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2 text-[11px] font-mono text-slate-600">
                  {teamQueueIndex + 1}/{teamQueue.length}
                </span>
                <button
                  type="button"
                  disabled={!nextTeam}
                  onClick={() => {
                    if (!nextTeam) return;
                    void (async () => {
                      await flushIfDirty();
                      onSwitchTeam(nextTeam.id);
                    })();
                  }}
                  className="p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30 border-l border-slate-200"
                  title={nextTeam ? `Next: ${nextTeam.name}` : 'Last team'}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Live Auto-Save Indicator */}
            <div
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border ${
                autoSaveState === 'saving'
                  ? 'bg-blue-50 text-blue-800 border-blue-200'
                  : autoSaveState === 'pending'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : autoSaveState === 'error'
                  ? 'bg-rose-50 text-rose-800 border-rose-200'
                  : autoSaveState === 'saved'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-slate-50 text-slate-600 border-slate-200'
              }`}
            >
              {autoSaveState === 'saving' ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Auto-saving...</span>
                </>
              ) : autoSaveState === 'pending' ? (
                <>
                  <Clock className="w-3.5 h-3.5" />
                  <span>Pending ({dirtyStudentIds.length})</span>
                </>
              ) : autoSaveState === 'error' ? (
                <>
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{saveErrorMsg || 'Save failed'}</span>
                </>
              ) : autoSaveState === 'saved' ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Auto-saved{lastSavedAt ? ` ${lastSavedAt}` : ''}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-slate-400" />
                  <span>Auto-save • Arrow keys</span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => void flushEvaluations({ silent: false, forceAll: true })}
              disabled={saving}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-md bg-slate-900 hover:bg-slate-800 text-white disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save'}</span>
            </button>

            <button
              type="button"
              disabled={returning || saving || members.length === 0 || !canReturnGrades}
              onClick={() => {
                void (async () => {
                  setReturning(true);
                  try {
                    await flushIfDirty();
                    await onReturnTeamGrades(assignment.id, team.id);
                  } finally {
                    setReturning(false);
                  }
                })();
              }}
              className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                canReturnGrades
                  ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                  : showReturnedBadge
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-slate-100 text-slate-500 border border-slate-200'
              }`}
              title={
                showReturnedBadge
                  ? 'All graded marks for this team have been returned'
                  : !hasAnyVisibleMarks
                  ? 'Enter at least one mark before returning grades'
                  : 'Release draft marks so graded students in this team can see their scores'
              }
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {returning
                  ? 'Returning...'
                  : showReturnedBadge
                  ? 'Returned ✓'
                  : 'Return Grades'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                void (async () => {
                  await flushIfDirty();
                  onClose();
                  onOpenFullMatrix(assignment.id);
                })();
              }}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-md"
              title="Open full-class evaluation matrix"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Full Class</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSafeClose()}
              className="p-1.5 border border-slate-300 rounded-md bg-white hover:bg-slate-100 text-slate-700"
              title="Close review drawer (Esc)"
              aria-label="Close review drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Classroom Split Body: Left = Deliverable Post, Right = Team Grading & Remarks */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* LEFT: Post Viewer */}
          <div className="flex-1 min-h-0 lg:w-[58%] overflow-y-auto p-4 sm:p-5 bg-[#F6F7F9] border-b lg:border-b-0 lg:border-r border-slate-200 space-y-4">
            {approvedSubs.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                {approvedSubs.map((sub, idx) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setActiveSubId(sub.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                      (activeSub?.id || '') === sub.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Post {idx + 1}: {sub.title}
                  </button>
                ))}
              </div>
            )}

            {pendingSubs.length > 0 && (
              <div className="border border-amber-200 bg-amber-50/70 rounded-lg px-4 py-2.5 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">
                  {pendingSubs.length} draft(s) still awaiting all teammates&apos; permission on Drive.
                </span>
                <span className="font-mono">
                  {pendingSubs
                    .map((s) =>
                      s.approvalSummary
                        ? `${s.approvalSummary.approvedCount}/${s.approvalSummary.requiredCount} Accepted`
                        : 'Pending'
                    )
                    .join(' • ')}
                </span>
              </div>
            )}

            {!activeSub ? (
              <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-2">
                <FileText className="w-8 h-8 text-slate-400 mx-auto" />
                <div className="text-sm font-semibold text-slate-800">
                  No approved deliverable post submitted yet
                </div>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Once all teammates accept an uploaded file, it will appear right here as an interactive post. You can still record rubric marks on the right.
                </p>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-lg p-4 sm:p-5 space-y-4 shadow-sm">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base sm:text-lg font-semibold text-slate-900">
                      {activeSub.title}
                    </h2>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                      <ShieldCheck className="w-3 h-3" />
                      Team Approved ({activeSub.approvalSummary?.approvedCount ?? 1}/
                      {activeSub.approvalSummary?.requiredCount ?? 1})
                    </span>
                    {teamDueStatus === 'turned_in_late' ? (
                      <span className="px-2 py-0.5 text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200 rounded">
                        Turned In Late
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200 rounded">
                        On Time
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2">
                    <span>Uploaded by {activeSubmitter?.name || 'Team Member'}</span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {new Date(activeSub.approvedAt || activeSub.submittedAt).toLocaleString()}
                    </span>
                  </div>
                  {activeSub.summary && (
                    <p className="text-sm text-slate-700 pt-1 whitespace-pre-line">
                      {activeSub.summary}
                    </p>
                  )}
                </div>

                {activeSub.attachments.length > 0 && (
                  <div className="space-y-3">
                    {activeSub.attachments.map((att) => (
                      <MediaPreview key={att.id} attachment={att} />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* RIGHT: Team Rubric Grading Sheet & Official Remarks */}
          <div className="lg:w-[42%] lg:max-w-[560px] min-h-0 overflow-y-auto p-4 sm:p-5 bg-white space-y-5">
            {/* Team Score Summary */}
            <div className="flex items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-lg px-4 py-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Team Assignment Total (Sum)
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Sum of all {members.length} team members&apos; weighted scores
                </div>
              </div>
              <div className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                {teamTotal} <span className="text-xs font-normal text-slate-500">/ {teamMax}</span>
              </div>
            </div>

            {members.length > 0 && assignment.instants.length > 0 && (
              <TeamOverallScoreBar
                assignment={assignment}
                memberIds={members.map((m) => m.id)}
                compact
                onApplyBatchScores={applyBatchScores}
              />
            )}

            {/* Compact Rubric Mark Sheet */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Member Rubric Marks ({members.length})
                </h3>
                <span className="text-[11px] text-slate-400">
                  Use Arrow Keys to jump cells
                </span>
              </div>

              {members.length === 0 ? (
                <div className="p-4 border border-slate-200 rounded-md text-xs text-slate-500 text-center">
                  No students assigned to this team yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {members.map((student) => {
                    const scores = getStudentEffectiveScores(student.id);
                    const evalSummary = computeStudentAssignmentEvaluation(assignment, { scores });
                    const isDirty = Boolean(localEdits[student.id]);

                    return (
                      <div
                        key={student.id}
                        className={`border rounded-lg p-3 space-y-2.5 ${
                          isDirty ? 'border-amber-300 bg-amber-50/30' : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 truncate">
                              {student.name}
                            </div>
                            <div className="font-mono text-[10px] text-slate-500">
                              {student.roll || student.username}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                              {evalSummary.weightedTotal}
                              <span className="text-slate-400 font-normal">/100</span>
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                                evalSummary.status === 'completed'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : evalSummary.status === 'in_progress'
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-slate-100 text-slate-600 border-slate-200'
                              }`}
                            >
                              {evalSummary.completedCount}/{evalSummary.totalInstants}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          {assignment.instants.map((inst, colIdx) => {
                            const entry = scores[inst.id];
                            const cellKey = `${student.id}::${inst.id}`;
                            const valStr =
                              cellKey in rawDrafts
                                ? rawDrafts[cellKey]
                                : entry && entry.marks !== null && entry.marks !== undefined
                                ? String(entry.marks)
                                : '';
                            const isDone = Boolean(entry && (entry.completed || valStr !== ''));

                            return (
                              <div
                                key={inst.id}
                                className="flex items-center justify-between gap-1.5 bg-slate-50 border border-slate-200 rounded px-2 py-1.5"
                              >
                                <div className="min-w-0">
                                  <div className="text-[11px] font-medium text-slate-800 truncate">
                                    {inst.name}
                                  </div>
                                  <div className="text-[10px] font-mono text-slate-400">
                                    /{inst.maxMarks} • {inst.weightage}%
                                  </div>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <input
                                    ref={(el) => {
                                      inputRefs.current[cellKey] = el;
                                    }}
                                    type="text"
                                    inputMode="decimal"
                                    aria-label={`Drawer ${student.name} - ${inst.name} mark`}
                                    value={valStr}
                                    placeholder="—"
                                    onFocus={(e) => e.currentTarget.select()}
                                    onBlur={() => handleMarkInputBlur(cellKey)}
                                    onChange={(e) =>
                                      handleMarkInputChange(
                                        student.id,
                                        inst.id,
                                        inst.maxMarks,
                                        e.target.value
                                      )
                                    }
                                    onKeyDown={(e) => handleCellKeyDown(e, student.id, colIdx)}
                                    className="w-12 px-1.5 py-1 text-center text-xs font-mono tabular-nums border border-slate-300 rounded bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
                                  />
                                  <button
                                    type="button"
                                    tabIndex={-1}
                                    onClick={() => handleToggleCompleted(student.id, inst.id)}
                                    title={isDone ? 'Completed' : 'Pending'}
                                    className={`p-1 rounded border ${
                                      isDone
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : 'bg-white text-slate-400 border-slate-200'
                                    }`}
                                  >
                                    {isDone ? (
                                      <CheckCircle2 className="w-3 h-3" />
                                    ) : (
                                      <Clock className="w-3 h-3" />
                                    )}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Official Faculty Remarks inside Drawer */}
            <div className="pt-4 border-t border-slate-200 space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Official Faculty Remarks (Read-Only for Team)
              </h3>

              {teamComments.length > 0 && (
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {teamComments.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-start justify-between gap-2 bg-slate-50 border border-slate-200 rounded px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">{c.authorName}: </span>
                        <span className="text-slate-700">{c.content}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteAdminComment(c.id)}
                        className="text-slate-400 hover:text-rose-600 p-0.5"
                        title="Delete remark"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handlePostRemark();
                  }}
                  placeholder="Write official evaluator feedback..."
                  className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                <CommentBankPopover
                  items={appState.commentBank || []}
                  onSelect={(txt) => setCommentText((cur) => (cur ? `${cur} ${txt}` : txt))}
                  onAdd={onAddCommentBank}
                  onDelete={onDeleteCommentBank}
                />
                <button
                  type="button"
                  disabled={postingComment || !commentText.trim()}
                  onClick={() => void handlePostRemark()}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Post</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
