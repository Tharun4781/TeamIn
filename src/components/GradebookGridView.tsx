import React, { useState } from 'react';
import { Download, FileSpreadsheet, Send, CheckCircle2, Clock, FileDown } from 'lucide-react';
import type { AppState } from '../types';
import { computeStudentAssignmentEvaluation, round2 } from '../../shared/grading.js';
import { exportStudentReportCardPdf } from '../utils/reportCardPdf';

interface GradebookGridViewProps {
  appState: AppState;
  fixedClassId?: string;
  onReviewTeam: (teamId: string, assignmentId: string) => void;
  onReturnGrades: (assignmentId: string, studentIds?: string[], teamId?: string) => Promise<void>;
}

function escapeCsvCell(val: string | number): string {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Google Classroom-style cross-assignment spreadsheet gradebook for teachers.
 * Displays Students × All Graded Assignments, class averages, Draft vs Returned badges,
 * and one-click CSV / Excel export.
 */
export const GradebookGridView: React.FC<GradebookGridViewProps> = ({
  appState,
  fixedClassId,
  onReviewTeam,
  onReturnGrades,
}) => {
  const [selectedClassId, setSelectedClassId] = useState<string>(
    fixedClassId || appState.classes[0]?.id || ''
  );
  const [returningId, setReturningId] = useState<string | null>(null);

  const activeClassId = fixedClassId || selectedClassId || appState.classes[0]?.id || '';
  const activeClass = appState.classes.find((c) => c.id === activeClassId);
  const classStudents = appState.users
    .filter((u) => u.role === 'student' && u.classId === activeClassId)
    .sort((a, b) => (a.roll || a.username).localeCompare(b.roll || b.username));
  const teamMap = new Map(appState.teams.map((t) => [t.id, t]));
  const gradedAssignments = appState.assignments.filter(
    (a) =>
      a.classId === activeClassId &&
      a.itemType !== 'material' &&
      (a.instants?.length || 0) > 0
  );

  const evalLookup = new Map(appState.evaluations.map((e) => [`${e.assignmentId}::${e.studentId}`, e]));

  const handleExportCsv = () => {
    const headers = [
      'Roll No',
      'Student Name',
      'Team',
      ...gradedAssignments.map((a) => `${a.title} (/100)`),
      'Average (/100)',
      'Cumulative Total',
    ];
    const rows = classStudents.map((student) => {
      const teamName = student.teamId ? teamMap.get(student.teamId)?.name || 'Unassigned' : 'Unassigned';
      let sum = 0;
      const scores = gradedAssignments.map((asgn) => {
        const ev = evalLookup.get(`${asgn.id}::${student.id}`);
        const res = computeStudentAssignmentEvaluation(asgn, ev);
        sum += res.weightedTotal;
        return res.weightedTotal;
      });
      const avg = gradedAssignments.length > 0 ? round2(sum / gradedAssignments.length) : 0;
      return [student.roll || student.username, student.name, teamName, ...scores, avg, round2(sum)];
    });

    const csvLines = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
    const blob = new Blob(['\uFEFF' + csvLines], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TeamIn-Gradebook-${(activeClass?.code || 'class').replace(/[^a-zA-Z0-9_-]/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleReturnAllForAssignment = async (asgnId: string) => {
    setReturningId(asgnId);
    try {
      await onReturnGrades(asgnId);
    } finally {
      setReturningId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-slate-700" />
            <span>Class Gradebook{activeClass ? ` — ${activeClass.name}` : ''}</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Cross-assignment spreadsheet across {classStudents.length} student(s). Click any score to open the team review drawer without switching tabs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!fixedClassId && (
            <select
              value={activeClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-md bg-white text-slate-700"
            >
              {appState.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={classStudents.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-md disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV / Excel</span>
          </button>
        </div>
      </div>

      {gradedAssignments.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-xs text-slate-500">
          No graded assignments published for {activeClass?.name || 'this class'} yet.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-600">
                  <th className="px-4 py-3 sticky left-0 bg-slate-50 z-10 min-w-[200px]">Student / Roll No</th>
                  <th className="px-3 py-3 min-w-[140px]">Team</th>
                  {gradedAssignments.map((asgn) => {
                    const draftCount = classStudents.filter((s) => {
                      const ev = evalLookup.get(`${asgn.id}::${s.id}`);
                      if (!ev || ev.returned !== false) return false;
                      return computeStudentAssignmentEvaluation(asgn, ev).completedCount > 0;
                    }).length;
                    return (
                      <th key={asgn.id} className="px-3 py-3 text-center min-w-[140px]">
                        <div className="truncate font-semibold text-slate-900">{asgn.title}</div>
                        <div className="text-[10px] font-mono font-normal text-slate-400">
                          Out of 100{asgn.status === 'draft' ? ' • Draft' : ''}
                        </div>
                        {draftCount > 0 && (
                          <button
                            type="button"
                            disabled={returningId === asgn.id}
                            onClick={() => void handleReturnAllForAssignment(asgn.id)}
                            className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium bg-emerald-700 hover:bg-emerald-800 text-white rounded"
                          >
                            <Send className="w-2.5 h-2.5" />
                            <span>
                              {returningId === asgn.id ? 'Returning...' : `Return (${draftCount})`}
                            </span>
                          </button>
                        )}
                      </th>
                    );
                  })}
                  <th className="px-4 py-3 text-right min-w-[100px]">Average</th>
                  <th className="px-4 py-3 text-right min-w-[110px]">Total</th>
                  <th className="px-3 py-3 text-right min-w-[70px]">Report</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {/* Class Average Summary Row */}
                <tr className="bg-blue-50/40 border-b border-blue-100 font-medium text-blue-950">
                  <td className="px-4 py-2.5 sticky left-0 bg-blue-50/60 z-10">Class Average</td>
                  <td className="px-3 py-2.5 text-slate-500">—</td>
                  {gradedAssignments.map((asgn) => {
                    const scores = classStudents.map((s) =>
                      computeStudentAssignmentEvaluation(asgn, evalLookup.get(`${asgn.id}::${s.id}`)).weightedTotal
                    );
                    const avg = scores.length
                      ? round2(scores.reduce((a, b) => a + b, 0) / scores.length)
                      : 0;
                    return (
                      <td key={asgn.id} className="px-3 py-2.5 text-center font-mono tabular-nums">
                        {avg}
                      </td>
                    );
                  })}
                  <td className="px-4 py-2.5 text-right font-mono">—</td>
                  <td className="px-4 py-2.5 text-right font-mono">—</td>
                  <td className="px-3 py-2.5 text-right font-mono">—</td>
                </tr>

                {classStudents.map((student) => {
                  const tm = student.teamId ? teamMap.get(student.teamId) : null;
                  let rowSum = 0;
                  return (
                    <tr key={student.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 sticky left-0 bg-white z-10">
                        <div className="font-medium text-slate-900">{student.name}</div>
                        <div className="font-mono text-[10px] text-slate-400">
                          {student.roll || student.username}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 truncate max-w-[160px]">
                        {tm?.name || 'Unassigned'}
                      </td>
                      {gradedAssignments.map((asgn) => {
                        const ev = evalLookup.get(`${asgn.id}::${student.id}`);
                        const res = computeStudentAssignmentEvaluation(asgn, ev);
                        rowSum += res.weightedTotal;
                        const isAbsent = Boolean(ev?.absent);
                        const hasScores = isAbsent || res.completedCount > 0;
                        const isDraft = Boolean(hasScores && ev && ev.returned === false);
                        return (
                          <td key={asgn.id} className="px-3 py-2.5 text-center">
                            <button
                              type="button"
                              onClick={() => tm && onReviewTeam(tm.id, asgn.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded font-mono tabular-nums hover:bg-slate-100 transition-colors"
                              title={
                                isAbsent
                                  ? 'Absent (excluded from split)'
                                  : isDraft
                                  ? 'Draft marks (click Return to release to student)'
                                  : hasScores
                                  ? 'Returned marks'
                                  : 'Not graded yet'
                              }
                            >
                              {isAbsent ? (
                                <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 rounded">
                                  ABS
                                </span>
                              ) : (
                                <span
                                  className={
                                    hasScores ? 'font-semibold text-slate-900' : 'text-slate-400'
                                  }
                                >
                                  {hasScores ? res.weightedTotal : '—'}
                                </span>
                              )}
                              {ev &&
                                hasScores &&
                                (isDraft ? (
                                  <Clock className="w-3 h-3 text-amber-600" />
                                ) : (
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                ))}
                            </button>
                          </td>
                        );
                      })}
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-medium text-slate-800">
                        {gradedAssignments.length > 0 ? round2(rowSum / gradedAssignments.length) : 0}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {round2(rowSum)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => exportStudentReportCardPdf(appState, student.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium border border-slate-200 rounded bg-white hover:bg-slate-100 text-slate-700"
                          title={`Download report card PDF for ${student.name}`}
                        >
                          <FileDown className="w-3 h-3" />
                          <span>PDF</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
