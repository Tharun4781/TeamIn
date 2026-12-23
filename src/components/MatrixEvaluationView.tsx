import React, { useState, useRef, useMemo } from 'react';
import {
  ArrowLeft,
  Save,
  CheckCircle2,
  Clock,
  FileText,
  MessageSquarePlus,
  Send,
  ChevronDown,
  ChevronRight,
  Trash2,
  Loader2,
  AlertCircle,
  UserX,
  UserCheck,
  FileDown,
} from 'lucide-react';
import type {
  AdminComment,
  AppState,
  Assignment,
  InstantScoreEntry,
  Submission,
  Team,
  User,
} from '../types';
import { computeStudentAssignmentEvaluation, round2 } from '../../shared/grading.js';
import { useEvaluationAutoSave } from '../hooks/useEvaluationAutoSave';
import { exportTeamReportCardPdf } from '../utils/reportCardPdf';
import { MediaPreview } from './MediaPreview';
import { TeamOverallScoreBar } from './TeamOverallScoreBar';

interface MatrixEvaluationViewProps {
  assignment: Assignment;
  appState: AppState;
  currentUser: User;
  onBack: () => void;
  onOpenTeamProfile: (teamId: string) => void;
  onSaveBulkEvaluations: (
    assignmentId: string,
    records: Array<{ studentId: string; scores: Record<string, InstantScoreEntry>; absent?: boolean }>,
    options?: { silent?: boolean; actionLabel?: string }
  ) => Promise<void>;
  onPostAdminComment: (payload: {
    assignmentId: string;
    targetType: 'team' | 'student' | 'submission';
    targetId: string;
    content: string;
  }) => Promise<void>;
  onDeleteAdminComment: (commentId: string) => Promise<void>;
}

export const MatrixEvaluationView: React.FC<MatrixEvaluationViewProps> = ({
  assignment,
  appState,
  onBack,
  onOpenTeamProfile,
  onSaveBulkEvaluations,
  onPostAdminComment,
  onDeleteAdminComment,
}) => {
  const cls = appState.classes.find((c) => c.id === assignment.classId);
  const classTeams = appState.teams.filter((t) => t.classId === assignment.classId);
  const classStudents = useMemo(
    () => appState.users.filter((u) => u.role === 'student' && u.classId === assignment.classId),
    [appState.users, assignment.classId]
  );
  const unassignedStudents = classStudents.filter(
    (s) => !s.teamId || !classTeams.some((t) => t.id === s.teamId)
  );

  const [expandedSubs, setExpandedSubs] = useState<Record<string, boolean>>({});
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [filterTeamId, setFilterTeamId] = useState<string>('ALL');
  const [togglingAbsentId, setTogglingAbsentId] = useState<string | null>(null);

  const evalByStudentId = useMemo(
    () =>
      new Map(
        appState.evaluations
          .filter((e) => e.assignmentId === assignment.id)
          .map((e) => [e.studentId, e])
      ),
    [appState.evaluations, assignment.id]
  );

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
    fallbackStudentIds: classStudents.map((s) => s.id),
    onSaveBulkEvaluations,
  });

  const handleBackWithFlush = async () => {
    await flushIfDirty();
    onBack();
  };

  const handleSaveAll = async () => {
    await flushEvaluations({ silent: false, forceAll: true });
  };

  const handleSubmitComment = async (teamId: string) => {
    const content = (commentInputs[teamId] || '').trim();
    if (!content) return;
    await onPostAdminComment({
      assignmentId: assignment.id,
      targetType: 'team',
      targetId: teamId,
      content,
    });
    setCommentInputs((prev) => ({ ...prev, [teamId]: '' }));
  };

  const visibleTeams =
    filterTeamId === 'ALL' ? classTeams : classTeams.filter((t) => t.id === filterTeamId);

  // Ordered visible student rows for seamless 2D arrow-key cursor movement across teams
  const visibleRowStudentIds: string[] = [];
  for (const team of visibleTeams) {
    for (const s of classStudents) {
      if (s.teamId === team.id) visibleRowStudentIds.push(s.id);
    }
  }
  if (filterTeamId === 'ALL') {
    for (const s of unassignedStudents) {
      visibleRowStudentIds.push(s.id);
    }
  }
  const rowIndexByStudentId = new Map<string, number>();
  visibleRowStudentIds.forEach((id, idx) => rowIndexByStudentId.set(id, idx));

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
      nextRow = Math.min(visibleRowStudentIds.length - 1, rowIdx + 1);
    } else if (e.key === 'ArrowLeft') {
      nextCol = Math.max(0, colIdx - 1);
    } else if (e.key === 'ArrowRight') {
      nextCol = Math.min(assignment.instants.length - 1, colIdx + 1);
    } else {
      return;
    }

    e.preventDefault();
    const targetStudentId = visibleRowStudentIds[nextRow];
    const targetInstantId = assignment.instants[nextCol]?.id;
    if (!targetStudentId || !targetInstantId) return;

    const targetInput = inputRefs.current[`${targetStudentId}::${targetInstantId}`];
    if (targetInput) {
      targetInput.focus();
      targetInput.select();
      targetInput.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  };

  const handleToggleAbsent = async (studentId: string) => {
    const currentlyAbsent = Boolean(evalByStudentId.get(studentId)?.absent);
    setTogglingAbsentId(studentId);
    try {
      await flushIfDirty();
      await onSaveBulkEvaluations(
        assignment.id,
        [{ studentId, scores: {}, absent: !currentlyAbsent }],
        { silent: true }
      );
    } finally {
      setTogglingAbsentId(null);
    }
  };

  const renderMemberRow = (student: User) => {
    const evRecord = evalByStudentId.get(student.id);
    const isAbsent = Boolean(evRecord?.absent);
    const scores = getStudentEffectiveScores(student.id);
    const evalSummary = computeStudentAssignmentEvaluation(assignment, { scores, absent: isAbsent });
    const isDirty = Boolean(localEdits[student.id]);

    return (
      <tr
        key={student.id}
        className={`border-b border-slate-100 hover:bg-slate-50/70 ${
          isAbsent ? 'bg-rose-50/30' : isDirty ? 'bg-amber-50/40' : ''
        }`}
      >
        <td className="px-4 py-2.5 whitespace-nowrap">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="font-mono text-xs text-slate-500">{student.roll || student.username}</div>
              <div className="text-sm font-medium text-slate-900 flex items-center gap-1.5">
                <span>{student.name}</span>
                {isAbsent && (
                  <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase rounded bg-rose-100 text-rose-800 border border-rose-200">
                    Absent
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              disabled={togglingAbsentId === student.id}
              onClick={() => void handleToggleAbsent(student.id)}
              title={
                isAbsent
                  ? 'Mark Present (include in Split ÷N)'
                  : 'Mark Absent (exclude from Split ÷N, score 0)'
              }
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium border transition-colors ${
                isAbsent
                  ? 'bg-rose-600 text-white border-rose-600 hover:bg-rose-700'
                  : 'bg-white text-slate-500 border-slate-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200'
              }`}
            >
              {isAbsent ? <UserCheck className="w-2.5 h-2.5" /> : <UserX className="w-2.5 h-2.5" />}
              <span>{isAbsent ? 'Present' : 'Absent'}</span>
            </button>
          </div>
        </td>
        {assignment.instants.map((inst, colIdx) => {
          const entry = scores[inst.id];
          const cellKey = `${student.id}::${inst.id}`;
          const valStr = isAbsent
            ? ''
            : cellKey in rawDrafts
            ? rawDrafts[cellKey]
            : entry && entry.marks !== null && entry.marks !== undefined
            ? String(entry.marks)
            : '';
          const isDone = Boolean(entry && (entry.completed || valStr !== ''));
          return (
            <td key={inst.id} className="px-3 py-2.5 text-center">
              <div className={`inline-flex items-center gap-1.5 ${isAbsent ? 'opacity-50' : ''}`}>
                <input
                  ref={(el) => {
                    inputRefs.current[cellKey] = el;
                  }}
                  type="text"
                  inputMode="decimal"
                  disabled={isAbsent}
                  aria-label={`${student.name} - ${inst.name} mark`}
                  value={valStr}
                  placeholder={isAbsent ? 'ABS' : '—'}
                  onFocus={(e) => e.currentTarget.select()}
                  onBlur={() => handleMarkInputBlur(cellKey)}
                  onChange={(e) => handleMarkInputChange(student.id, inst.id, inst.maxMarks, e.target.value)}
                  onKeyDown={(e) => handleCellKeyDown(e, student.id, colIdx)}
                  className="scroll-mt-40 w-16 px-2 py-1 text-center text-sm font-mono tabular-nums border border-slate-300 rounded bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:bg-slate-100 disabled:text-rose-700"
                />
                <button
                  type="button"
                  tabIndex={-1}
                  disabled={isAbsent}
                  onClick={() => handleToggleCompleted(student.id, inst.id)}
                  title={isDone ? 'Completed (Click to mark pending)' : 'Pending (Click to mark complete)'}
                  className={`p-1 rounded border transition-colors disabled:opacity-40 ${
                    isDone
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                      : 'bg-slate-50 text-slate-400 border-slate-200 hover:text-slate-600'
                  }`}
                >
                  {isDone ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                </button>
              </div>
            </td>
          );
        })}
        <td className="px-4 py-2.5 text-right font-mono tabular-nums">
          <span className="text-sm font-semibold text-slate-900">{evalSummary.weightedTotal}</span>
          <span className="text-xs text-slate-400"> / 100</span>
        </td>
        <td className="px-4 py-2.5 text-right whitespace-nowrap">
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${
              evalSummary.status === 'completed'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : evalSummary.status === 'in_progress'
                ? 'bg-amber-50 text-amber-800 border-amber-200'
                : 'bg-slate-100 text-slate-600 border-slate-200'
            }`}
          >
            {evalSummary.completedCount}/{evalSummary.totalInstants} Done
          </span>
        </td>
      </tr>
    );
  };

  const renderTeamBlock = (team: Team) => {
    const members = classStudents.filter((s) => s.teamId === team.id);
    const absentMemberIds = members
      .filter((m) => Boolean(evalByStudentId.get(m.id)?.absent))
      .map((m) => m.id);
    const teamTotal = round2(
      members.reduce((sum, m) => {
        if (evalByStudentId.get(m.id)?.absent) return sum;
        const ev = computeStudentAssignmentEvaluation(assignment, {
          scores: getStudentEffectiveScores(m.id),
        });
        return sum + ev.weightedTotal;
      }, 0)
    );
    const teamMax = members.length * 100;
    const teamSubs: Submission[] = appState.submissions.filter(
      (s) => s.assignmentId === assignment.id && s.teamId === team.id
    );
    const approvedSubs = teamSubs.filter(
      (s) => s.approvalStatus !== 'pending_approval' && s.approvalStatus !== 'rejected'
    );
    const pendingSubs = teamSubs.filter(
      (s) => s.approvalStatus === 'pending_approval' || s.approvalStatus === 'rejected'
    );
    const teamComments: AdminComment[] = appState.adminComments.filter(
      (c) => c.assignmentId === assignment.id && c.targetType === 'team' && c.targetId === team.id
    );
    const isSubOpen = expandedSubs[team.id] ?? (approvedSubs.length > 0 || pendingSubs.length > 0);

    return (
      <div key={team.id} className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
        {/* Team Header */}
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onOpenTeamProfile(team.id)}
                className="text-base font-semibold text-slate-900 hover:text-blue-800 hover:underline text-left"
              >
                {team.name}
              </button>
              <span className="px-2 py-0.5 text-[11px] font-medium bg-white border border-slate-300 text-slate-700 rounded">
                {cls?.name || 'Class'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {members.length} Member(s) • {approvedSubs.length} Approved Deliverable(s)
              {pendingSubs.length > 0 ? ` • ${pendingSubs.length} Pending Teammate Consent` : ''}
            </p>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => exportTeamReportCardPdf(appState, team.id, assignment.id)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 rounded-md"
              title="Download Team Report Card PDF"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Team PDF</span>
            </button>
            <div className="text-right">
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Team Assignment Total (Sum)
              </div>
              <div className="text-lg font-mono font-bold text-slate-900 tabular-nums">
                {teamTotal} <span className="text-xs font-normal text-slate-500">/ {teamMax}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Overall Team Score (/100) Quick Split / Broadcast Bar */}
        {members.length > 0 && assignment.instants.length > 0 && (
          <div className="px-5 py-2.5 bg-white border-b border-slate-200">
            <TeamOverallScoreBar
              assignment={assignment}
              memberIds={members.map((m) => m.id)}
              absentMemberIds={absentMemberIds}
              onApplyBatchScores={applyBatchScores}
            />
          </div>
        )}

        {/* Member Matrix Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-2.5">Student / Roll No</th>
                {assignment.instants.map((inst) => (
                  <th key={inst.id} className="px-3 py-2.5 text-center whitespace-nowrap">
                    <div>{inst.name}</div>
                    <div className="font-mono text-[10px] font-normal text-slate-400">
                      Max {inst.maxMarks} • Wt {inst.weightage}%
                    </div>
                  </th>
                ))}
                <th className="px-4 py-2.5 text-right whitespace-nowrap">Member Total</th>
                <th className="px-4 py-2.5 text-right whitespace-nowrap">Progress</th>
              </tr>
            </thead>
            <tbody>
              {members.length === 0 ? (
                <tr>
                  <td colSpan={assignment.instants.length + 3} className="px-4 py-6 text-center text-xs text-slate-500">
                    No students assigned to this team yet.
                  </td>
                </tr>
              ) : (
                members.map(renderMemberRow)
              )}
            </tbody>
          </table>
        </div>

        {/* Submissions Accordion + Admin-Only Evaluator Comments */}
        <div className="border-t border-slate-200 bg-slate-50/40 px-5 py-3 space-y-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setExpandedSubs((p) => ({ ...p, [team.id]: !isSubOpen }))}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-950"
            >
              {isSubOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              <FileText className="w-3.5 h-3.5" />
              <span>Submitted Deliverables ({approvedSubs.length})</span>
              {pendingSubs.length > 0 && (
                <span className="ml-1.5 px-2 py-0.5 text-[10px] font-medium bg-amber-50 border border-amber-200 text-amber-800 rounded">
                  {pendingSubs.length} Draft Pending Teammate Approval
                </span>
              )}
            </button>
          </div>

          {isSubOpen && (
            <div className="space-y-3">
              {pendingSubs.map((sub) => {
                const sum = sub.approvalSummary;
                return (
                  <div
                    key={sub.id}
                    className="bg-amber-50/70 border border-amber-200 rounded-md px-3.5 py-2.5 text-xs text-amber-900"
                  >
                    <div className="flex items-center justify-between gap-2 font-medium">
                      <span>Pending All Teammates&apos; Acceptance</span>
                      <span className="font-mono">
                        {sum ? `${sum.approvedCount}/${sum.requiredCount} Approved` : 'Pending'}
                      </span>
                    </div>
                    <p className="text-[11px] text-amber-800 mt-0.5">
                      Uploaded to Google Drive; files unlock for faculty view automatically once every teammate accepts.
                    </p>
                  </div>
                );
              })}

              {approvedSubs.length === 0 ? (
                <div className="text-xs text-slate-500 italic py-2">
                  No unanimously approved deliverables submitted by this team yet.
                </div>
              ) : (
                approvedSubs.map((sub) => {
                  const submitter = appState.users.find((u) => u.id === sub.submittedBy);
                  return (
                    <div key={sub.id} className="bg-white border border-slate-200 rounded-md p-3.5 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-slate-900">{sub.title}</div>
                          <div className="text-[11px] text-slate-500">
                            Submitted by {submitter?.name || 'Member'} on{' '}
                            {new Date(sub.submittedAt).toLocaleString()}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 text-[10px] font-medium bg-emerald-50 border border-emerald-200 text-emerald-800 rounded">
                          All Teammates Approved ({sub.approvalSummary?.approvedCount ?? 1}/
                          {sub.approvalSummary?.requiredCount ?? 1})
                        </span>
                      </div>
                      {sub.summary && <p className="text-xs text-slate-700">{sub.summary}</p>}
                      {sub.attachments.length > 0 && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                          {sub.attachments.map((att) => (
                            <MediaPreview key={att.id} attachment={att} />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Admin-Only Official Evaluator Comment Bar */}
          <div className="pt-2 border-t border-slate-200/80 space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>Official Faculty Evaluation Comments (Visible to Team Read-Only)</span>
            </div>

            {teamComments.length > 0 && (
              <div className="space-y-1.5">
                {teamComments.map((cmt) => (
                  <div
                    key={cmt.id}
                    className="flex items-start justify-between gap-2 bg-white border border-slate-200 rounded px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-slate-900">{cmt.authorName}: </span>
                      <span className="text-slate-700">{cmt.content}</span>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {new Date(cmt.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteAdminComment(cmt.id)}
                      className="text-slate-400 hover:text-rose-600 p-1"
                      title="Delete official remark"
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
                value={commentInputs[team.id] || ''}
                onChange={(e) => setCommentInputs((p) => ({ ...p, [team.id]: e.target.value }))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSubmitComment(team.id);
                }}
                placeholder="Write official faculty remark for this team (only admin can comment)..."
                className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              <button
                type="button"
                onClick={() => handleSubmitComment(team.id)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Post Remark</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Evaluation Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm flex flex-wrap items-center justify-between gap-4 sticky top-16 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={handleBackWithFlush}
            className="p-2 border border-slate-200 rounded-md hover:bg-slate-50 text-slate-700"
            title="Save pending marks & go back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-semibold text-slate-900 truncate">{assignment.title}</h1>
              <span className="px-2 py-0.5 text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200 rounded">
                {cls?.name || 'Class'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Rubric Weightages (100%):{' '}
              {assignment.instants.map((i) => `${i.name} ${i.maxMarks}m (${i.weightage}%)`).join(' • ')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Live Auto-Save Status Pill */}
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border ${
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
                <span>Pending auto-save ({dirtyStudentIds.length})</span>
              </>
            ) : autoSaveState === 'error' ? (
              <>
                <AlertCircle className="w-3.5 h-3.5" />
                <span>{saveErrorMsg || 'Auto-save failed'}</span>
              </>
            ) : autoSaveState === 'saved' ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Auto-saved{lastSavedAt ? ` at ${lastSavedAt}` : ''}</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-slate-400" />
                <span>Auto-save active • Arrow keys navigate cells</span>
              </>
            )}
          </div>

          <select
            value={filterTeamId}
            onChange={(e) => setFilterTeamId(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-md bg-white text-slate-700"
          >
            <option value="ALL">All Teams ({classTeams.length})</option>
            {classTeams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleSaveAll}
            disabled={saving}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
              dirtyStudentIds.length > 0
                ? 'bg-blue-900 hover:bg-blue-800 text-white'
                : 'bg-slate-900 hover:bg-slate-800 text-white'
            }`}
          >
            <Save className="w-3.5 h-3.5" />
            <span>
              {saving
                ? 'Saving...'
                : dirtyStudentIds.length > 0
                ? `Save ${dirtyStudentIds.length} Now`
                : 'Save All'}
            </span>
          </button>
        </div>
      </div>

      {/* Team Matrices */}
      <div className="space-y-5">
        {visibleTeams.map(renderTeamBlock)}

        {filterTeamId === 'ALL' && unassignedStudents.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
            <div className="px-5 py-3 bg-amber-50/70 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">
                Unassigned Students in {cls?.name} ({unassignedStudents.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/50 border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                    <th className="px-4 py-2">Student / Roll No</th>
                    {assignment.instants.map((inst) => (
                      <th key={inst.id} className="px-3 py-2 text-center">
                        {inst.name} (/{inst.maxMarks})
                      </th>
                    ))}
                    <th className="px-4 py-2 text-right">Total</th>
                    <th className="px-4 py-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody>{unassignedStudents.map(renderMemberRow)}</tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
