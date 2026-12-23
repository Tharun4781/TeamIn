import React, { useState } from 'react';
import {
  BarChart3,
  AlertTriangle,
  Scale,
  History,
  FileDown,
  UserPlus,
  Search,
  CheckCircle2,
  UserX,
  RefreshCw,
} from 'lucide-react';
import type { AppState, AuditAction } from '../types';
import {
  computeAssignmentAnalytics,
  computeJuryAverageScores,
  computeStudentAssignmentEvaluation,
  round2,
} from '../../shared/grading.js';
import { exportTeamReportCardPdf } from '../utils/reportCardPdf';

interface AnalyticsAuditViewProps {
  appState: AppState;
  onReviewTeam: (teamId: string, assignmentId: string) => void;
  onApplyJuryAverage: (assignmentId: string, teamId?: string) => Promise<void>;
  onAddJuryAccount: () => void;
}

const ACTION_BADGE_MAP: Record<AuditAction, { label: string; cls: string }> = {
  score_updated: { label: 'Score Updated', cls: 'bg-blue-50 text-blue-800 border-blue-200' },
  split_applied: { label: 'Split Applied', cls: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  jury_score_saved: { label: 'Jury Saved', cls: 'bg-violet-50 text-violet-800 border-violet-200' },
  jury_averaged: { label: 'Jury Avg Applied', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  marked_absent: { label: 'Marked Absent', cls: 'bg-rose-50 text-rose-800 border-rose-200' },
  marked_present: { label: 'Marked Present', cls: 'bg-slate-100 text-slate-700 border-slate-300' },
  grades_returned: { label: 'Grades Returned', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
};

export const AnalyticsAuditView: React.FC<AnalyticsAuditViewProps> = ({
  appState,
  onReviewTeam,
  onApplyJuryAverage,
  onAddJuryAccount,
}) => {
  const [subTab, setSubTab] = useState<'analytics' | 'jury' | 'audit'>('analytics');
  const [selectedClassId, setSelectedClassId] = useState<string>(appState.classes[0]?.id || '');
  const classAssignments = appState.assignments.filter(
    (a) =>
      a.classId === (selectedClassId || appState.classes[0]?.id) &&
      a.itemType !== 'material' &&
      (a.instants?.length || 0) > 0
  );
  const [selectedAsgnId, setSelectedAsgnId] = useState<string>(classAssignments[0]?.id || '');
  const [auditSearch, setAuditSearch] = useState('');
  const [auditActionFilter, setAuditActionFilter] = useState<string>('ALL');
  const [applyingAvg, setApplyingAvg] = useState(false);

  const activeClassId = selectedClassId || appState.classes[0]?.id || '';
  const activeAssignment =
    classAssignments.find((a) => a.id === selectedAsgnId) || classAssignments[0] || null;
  const teachers = appState.users.filter((u) => u.role === 'teacher');

  const analytics = activeAssignment
    ? computeAssignmentAnalytics(
        activeAssignment,
        appState.teams,
        appState.users,
        appState.submissions,
        appState.evaluations
      )
    : null;

  const maxHistCount = analytics
    ? Math.max(1, ...analytics.histogram.map((b) => b.count))
    : 1;

  // Jury panel rows for selected assignment
  const juryRows = !activeAssignment
    ? []
    : appState.users
        .filter((u) => u.role === 'student' && u.classId === activeAssignment.classId)
        .map((student) => {
          const ev = appState.evaluations.find(
            (e) => e.assignmentId === activeAssignment.id && e.studentId === student.id
          );
          const juryMap = ev?.evaluatorScores || {};
          const judges = Object.values(juryMap).filter((j) => j && j.scores && !j.absent);
          if (judges.length === 0) return null;
          const scoresByJudge = judges.map((j) => ({
            id: j.evaluatorId,
            name: j.evaluatorName,
            total: computeStudentAssignmentEvaluation(activeAssignment, { scores: j.scores })
              .weightedTotal,
          }));
          const totals = scoresByJudge.map((s) => s.total);
          const spread =
            totals.length > 1 ? round2(Math.max(...totals) - Math.min(...totals)) : 0;
          const avgRes = computeJuryAverageScores(activeAssignment, juryMap);
          const avgTotal = avgRes.hasScores
            ? computeStudentAssignmentEvaluation(activeAssignment, { scores: avgRes.scores })
                .weightedTotal
            : 0;
          const currentFinal = computeStudentAssignmentEvaluation(activeAssignment, ev)
            .weightedTotal;
          const team = student.teamId
            ? appState.teams.find((t) => t.id === student.teamId) || null
            : null;
          return {
            student,
            team,
            scoresByJudge,
            spread,
            avgTotal,
            currentFinal,
            absent: Boolean(ev?.absent),
          };
        })
        .filter((r): r is NonNullable<typeof r> => r !== null);

  const qAudit = auditSearch.trim().toLowerCase();
  const filteredAudit = (appState.auditLog || []).filter((entry) => {
    if (auditActionFilter !== 'ALL' && entry.action !== auditActionFilter) return false;
    if (!qAudit) return true;
    return (
      entry.studentName.toLowerCase().includes(qAudit) ||
      entry.actorName.toLowerCase().includes(qAudit) ||
      (entry.assignmentTitle || '').toLowerCase().includes(qAudit) ||
      entry.details.toLowerCase().includes(qAudit)
    );
  });

  const handleApplyAllAvg = async () => {
    if (!activeAssignment || applyingAvg) return;
    setApplyingAvg(true);
    try {
      await onApplyJuryAverage(activeAssignment.id);
    } finally {
      setApplyingAvg(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-slate-700" />
            <span>Analytics, Jury Panel &amp; Audit Log</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Faculty-only performance bottlenecks, multi-evaluator consensus, and complete grading change history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeClassId}
            onChange={(e) => {
              setSelectedClassId(e.target.value);
              const first = appState.assignments.find(
                (a) => a.classId === e.target.value && a.itemType !== 'material' && a.instants?.length
              );
              setSelectedAsgnId(first?.id || '');
            }}
            className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-md bg-white text-slate-700"
          >
            {appState.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          {classAssignments.length > 0 && (
            <select
              value={activeAssignment?.id || ''}
              onChange={(e) => setSelectedAsgnId(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-md bg-white text-slate-700"
            >
              {classAssignments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 bg-white border border-slate-200 rounded-lg p-1.5 shadow-sm w-fit">
        {(
          [
            ['analytics', 'Analytics & Bottlenecks', BarChart3],
            ['jury', `Jury Consensus (${juryRows.length})`, Scale],
            ['audit', `Audit Log (${(appState.auditLog || []).length})`, History],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSubTab(key)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 transition-colors ${
              subTab === key
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: ANALYTICS & BOTTLENECKS */}
      {subTab === 'analytics' &&
        (!activeAssignment || !analytics ? (
          <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-xs text-slate-500">
            No graded rubric assignments exist in this class yet.
          </div>
        ) : (
          <div className="space-y-5">
            {/* KPI Summary Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Class Average (/100)
                </div>
                <div className="text-2xl font-mono font-bold text-slate-900 mt-1 tabular-nums">
                  {analytics.averageScore}
                  <span className="text-xs font-normal text-slate-400"> / 100</span>
                </div>
                <div className="text-[11px] text-slate-500 mt-1 font-mono">
                  Median: {analytics.medianScore} • Range: {analytics.lowestScore}–{analytics.highestScore}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Evaluation Coverage
                </div>
                <div className="text-2xl font-mono font-bold text-slate-900 mt-1 tabular-nums">
                  {analytics.gradedStudents}
                  <span className="text-xs font-normal text-slate-400"> / {analytics.totalStudents}</span>
                </div>
                <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-2">
                  <span>{analytics.returnedCount} Returned</span>
                  <span>•</span>
                  <span>{analytics.draftCount} Draft</span>
                  {analytics.absentCount > 0 && (
                    <span className="inline-flex items-center gap-0.5 text-rose-700 font-medium">
                      <UserX className="w-3 h-3" />
                      {analytics.absentCount} Absent
                    </span>
                  )}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Team Submission Status
                </div>
                <div className="text-2xl font-mono font-bold text-slate-900 mt-1 tabular-nums">
                  {analytics.onTimeTeams + analytics.lateTeams}
                  <span className="text-xs font-normal text-slate-400"> / {analytics.totalTeams}</span>
                </div>
                <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap items-center gap-2">
                  <span className="text-emerald-700">{analytics.onTimeTeams} On Time</span>
                  <span className="text-amber-700">{analytics.lateTeams} Late</span>
                  <span className="text-slate-600">{analytics.missingTeams} Missing</span>
                </div>
              </div>

              <div
                className={`border rounded-lg p-4 shadow-sm ${
                  analytics.bottleneck
                    ? 'bg-amber-50/60 border-amber-200'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  <span>Top Bottleneck Criterion</span>
                </div>
                {analytics.bottleneck ? (
                  <>
                    <div className="text-lg font-semibold text-slate-900 mt-1 truncate">
                      {analytics.bottleneck.name}
                    </div>
                    <div className="text-[11px] font-mono text-amber-900 mt-0.5">
                      Avg {analytics.bottleneck.avgMarks}/{analytics.bottleneck.maxMarks} ({analytics.bottleneck.avgPercent}%)
                    </div>
                  </>
                ) : (
                  <div className="text-xs text-slate-500 mt-2">
                    Grade at least one student to identify rubric bottlenecks.
                  </div>
                )}
              </div>
            </div>

            {/* Histogram + Rubric Criterion Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Score Distribution Histogram */}
              <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Score Distribution (/100)
                  </h2>
                  <span className="text-[11px] font-mono text-slate-400">
                    {analytics.gradedStudents} graded student(s)
                  </span>
                </div>

                <div className="h-48 flex items-end gap-3 pt-4 border-b border-slate-200 px-2">
                  {analytics.histogram.map((bucket) => {
                    const heightPct = Math.round((bucket.count / maxHistCount) * 100);
                    return (
                      <div key={bucket.label} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                        <span className="text-[11px] font-mono font-semibold text-slate-700 tabular-nums">
                          {bucket.count}
                        </span>
                        <div className="w-full max-w-[56px] bg-slate-100 rounded-t h-36 flex items-end overflow-hidden border border-slate-200/70">
                          <div
                            className={`w-full transition-all ${
                              bucket.min >= 80
                                ? 'bg-emerald-600'
                                : bucket.min >= 60
                                ? 'bg-blue-700'
                                : bucket.min >= 40
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                            }`}
                            style={{ height: `${bucket.count === 0 ? 0 : Math.max(6, heightPct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flex gap-3 px-2">
                  {analytics.histogram.map((bucket) => (
                    <div key={bucket.label} className="flex-1 text-center text-[11px] font-mono text-slate-500">
                      {bucket.label}
                    </div>
                  ))}
                </div>
              </div>

              {/* Rubric Criterion Averages & Bottlenecks */}
              <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  Rubric Criterion Performance
                </h2>
                <div className="space-y-3">
                  {analytics.criterionStats.map((crit) => {
                    const isLowest =
                      analytics.bottleneck && analytics.bottleneck.instantId === crit.instantId;
                    return (
                      <div key={crit.instantId} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-semibold text-slate-800 truncate">{crit.name}</span>
                            <span className="text-[10px] font-mono text-slate-400">
                              Wt {crit.weightage}%
                            </span>
                            {isLowest && (
                              <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-amber-100 text-amber-900 border border-amber-200">
                                Bottleneck
                              </span>
                            )}
                          </div>
                          <span className="font-mono text-slate-700 shrink-0 tabular-nums">
                            {crit.gradedCount > 0
                              ? `${crit.avgMarks}/${crit.maxMarks} (${crit.avgPercent}%)`
                              : '—'}
                          </span>
                        </div>
                        <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200/70">
                          <div
                            className={`h-full transition-all ${
                              isLowest
                                ? 'bg-amber-500'
                                : crit.avgPercent >= 75
                                ? 'bg-emerald-600'
                                : 'bg-blue-700'
                            }`}
                            style={{ width: `${crit.gradedCount > 0 ? crit.avgPercent : 0}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Team Ranking & Submission Breakdown Table */}
            <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
              <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Team Leaderboard &amp; Status ({analytics.teamRows.length})
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50/50 border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                      <th className="px-5 py-2.5">Rank</th>
                      <th className="px-4 py-2.5">Team</th>
                      <th className="px-4 py-2.5">Turn-In</th>
                      <th className="px-4 py-2.5 text-center">Progress</th>
                      <th className="px-4 py-2.5 text-center">Absent</th>
                      <th className="px-4 py-2.5 text-right">Team Total (Sum)</th>
                      <th className="px-5 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {analytics.teamRows.map((row, idx) => (
                      <tr key={row.team.id} className="hover:bg-slate-50">
                        <td className="px-5 py-2.5 font-mono text-slate-500">#{idx + 1}</td>
                        <td className="px-4 py-2.5 font-semibold text-slate-900">{row.team.name}</td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`px-2 py-0.5 text-[10px] font-medium rounded border ${
                              row.dueStatus === 'turned_in_on_time'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : row.dueStatus === 'turned_in_late'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}
                          >
                            {row.dueStatus === 'turned_in_on_time'
                              ? 'On Time'
                              : row.dueStatus === 'turned_in_late'
                              ? 'Late'
                              : 'Missing'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-center font-mono">
                          {row.completedMembersCount}/{row.memberCount}
                        </td>
                        <td className="px-4 py-2.5 text-center font-mono">
                          {row.absentMembersCount > 0 ? (
                            <span className="text-rose-700 font-semibold">{row.absentMembersCount}</span>
                          ) : (
                            <span className="text-slate-300">0</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900">
                          {row.teamTotal}
                          <span className="text-slate-400 font-normal"> / {row.maxPossibleTeamScore}</span>
                        </td>
                        <td className="px-5 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onReviewTeam(row.team.id, activeAssignment.id)}
                            className="px-2.5 py-1 text-[11px] font-medium bg-slate-900 text-white rounded hover:bg-slate-800"
                          >
                            Review
                          </button>
                          <button
                            type="button"
                            onClick={() => exportTeamReportCardPdf(appState, row.team.id, activeAssignment.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 rounded"
                            title="Download Team Report Card PDF"
                          >
                            <FileDown className="w-3 h-3" />
                            <span>PDF</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ))}

      {/* TAB 2: JURY PANEL CONSENSUS */}
      {subTab === 'jury' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Multi-Evaluator / Jury Panel ({teachers.length} Faculty Accounts)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Co-teachers &amp; external judges switch to &ldquo;My Jury Score&rdquo; inside the Review Drawer or Matrix to submit independent marks; TeamIn averages them automatically.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onAddJuryAccount}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 rounded-md"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add Faculty / Jury</span>
              </button>
              {activeAssignment && juryRows.length > 0 && (
                <button
                  type="button"
                  disabled={applyingAvg}
                  onClick={() => void handleApplyAllAvg()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded-md disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${applyingAvg ? 'animate-spin' : ''}`} />
                  <span>{applyingAvg ? 'Applying...' : 'Re-Apply Panel Average'}</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {teachers.map((judge) => {
              const scoredCount = activeAssignment
                ? appState.evaluations.filter(
                    (e) =>
                      e.assignmentId === activeAssignment.id &&
                      e.evaluatorScores?.[judge.id] &&
                      !e.evaluatorScores[judge.id].absent
                  ).length
                : 0;
              return (
                <div key={judge.id} className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-sm">
                  <div className="text-xs font-semibold text-slate-900 truncate">{judge.name}</div>
                  <div className="text-[11px] font-mono text-slate-500">@{judge.username}</div>
                  <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>{scoredCount} student(s) judged</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
            {juryRows.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No independent jury marks recorded for this assignment yet. Open any team&apos;s Review Drawer and switch to <strong>My Jury Score</strong>.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                      <th className="px-5 py-2.5">Student</th>
                      <th className="px-4 py-2.5">Team</th>
                      <th className="px-4 py-2.5">Judge Scores</th>
                      <th className="px-4 py-2.5 text-right">Spread</th>
                      <th className="px-4 py-2.5 text-right">Panel Avg</th>
                      <th className="px-4 py-2.5 text-right">Final</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {juryRows.map((row) => (
                      <tr key={row.student.id} className="hover:bg-slate-50">
                        <td className="px-5 py-2.5 font-medium text-slate-900">
                          {row.student.name}
                          <div className="font-mono text-[10px] text-slate-400">
                            {row.student.roll || row.student.username}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">{row.team?.name || '—'}</td>
                        <td className="px-4 py-2.5">
                          <div className="flex flex-wrap gap-1.5">
                            {row.scoresByJudge.map((j) => (
                              <span
                                key={j.id}
                                className="px-2 py-0.5 rounded bg-violet-50 border border-violet-200 text-violet-900 font-mono text-[11px]"
                              >
                                {j.name}: <strong>{j.total}</strong>
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono">
                          <span className={row.spread >= 20 ? 'text-rose-700 font-semibold' : 'text-slate-600'}>
                            Δ{row.spread}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold text-emerald-800">
                          {row.avgTotal}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold text-slate-900">
                          {row.absent ? 'ABS (0)' : row.currentFinal}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: EVALUATION AUDIT LOG */}
      {subTab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Chronological Evaluation Audit Log ({filteredAudit.length})
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Search student, evaluator, action..."
                  className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded bg-white w-56"
                />
              </div>
              <select
                value={auditActionFilter}
                onChange={(e) => setAuditActionFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
              >
                <option value="ALL">All Actions</option>
                <option value="score_updated">Score Updated</option>
                <option value="split_applied">Split Applied</option>
                <option value="jury_score_saved">Jury Saved</option>
                <option value="jury_averaged">Jury Avg Applied</option>
                <option value="marked_absent">Marked Absent</option>
                <option value="marked_present">Marked Present</option>
                <option value="grades_returned">Grades Returned</option>
              </select>
            </div>
          </div>

          {filteredAudit.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No evaluation audit entries match your filter yet. Every mark edit, split, absence toggle, jury save, and grade return is logged automatically.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/50 border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                    <th className="px-5 py-2.5 whitespace-nowrap">Timestamp</th>
                    <th className="px-4 py-2.5">Evaluator</th>
                    <th className="px-4 py-2.5">Action</th>
                    <th className="px-4 py-2.5">Student / Assignment</th>
                    <th className="px-4 py-2.5 text-right whitespace-nowrap">Change (/100)</th>
                    <th className="px-5 py-2.5">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAudit.map((entry) => {
                    const badge = ACTION_BADGE_MAP[entry.action] || {
                      label: entry.action,
                      cls: 'bg-slate-100 text-slate-700 border-slate-200',
                    };
                    return (
                      <tr key={entry.id} className="hover:bg-slate-50">
                        <td className="px-5 py-2.5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          {new Date(entry.createdAt).toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-900">{entry.actorName}</td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <span className={`px-2 py-0.5 text-[10px] font-semibold rounded border ${badge.cls}`}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-slate-900">{entry.studentName}</div>
                          <div className="text-[10px] text-slate-500">{entry.assignmentTitle || 'Assignment'}</div>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                          <span className="text-slate-400">
                            {entry.previousTotal !== null ? entry.previousTotal : '—'}
                          </span>
                          <span className="mx-1 text-slate-400">→</span>
                          <span className="font-semibold text-slate-900">
                            {entry.newTotal !== null ? entry.newTotal : '—'}
                          </span>
                        </td>
                        <td className="px-5 py-2.5 text-slate-600">{entry.details}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
