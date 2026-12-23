import React, { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ClipboardList,
  HelpCircle,
} from 'lucide-react';
import type { AppState, Assignment, User } from '../types';
import {
  computeAssignmentDueDateTime,
  getSubmissionDueStatus,
} from '../../shared/grading.js';

interface CalendarTodoViewProps {
  appState: AppState;
  currentUser: User;
  isTeacher: boolean;
  onOpenItem?: (assignment: Assignment) => void;
}

/**
 * Serves as the Calendar / Upcoming Deadlines view for teachers and the
 * Assigned / Missing / Done To-Do workspace for students.
 */
export const CalendarTodoView: React.FC<CalendarTodoViewProps> = ({
  appState,
  currentUser,
  isTeacher,
  onOpenItem,
}) => {
  const [studentTab, setStudentTab] = useState<'assigned' | 'missing' | 'done'>('assigned');
  const [nowMs] = useState(() => Date.now());
  const classMap = new Map(appState.classes.map((c) => [c.id, c]));

  const relevantItems = appState.assignments.filter((a) => {
    if (a.itemType === 'material') return false;
    if (!isTeacher && a.classId !== currentUser.classId) return false;
    return true;
  });

  const getStudentItemState = (asgn: Assignment): 'assigned' | 'missing' | 'done' => {
    if (asgn.itemType === 'question') {
      const answered = (appState.questionResponses || []).some(
        (q) => q.assignmentId === asgn.id && q.studentId === currentUser.id
      );
      if (answered) return 'done';
      const dueMs = computeAssignmentDueDateTime(asgn);
      return dueMs !== null && nowMs > dueMs ? 'missing' : 'assigned';
    }
    const mySubs = appState.submissions.filter((s) => s.assignmentId === asgn.id);
    const dueStatus = getSubmissionDueStatus(asgn, mySubs, nowMs);
    if (dueStatus === 'turned_in_on_time' || dueStatus === 'turned_in_late') return 'done';
    if (dueStatus === 'missing') return 'missing';
    return 'assigned';
  };

  const filteredItems = isTeacher
    ? relevantItems
    : relevantItems.filter((a) => getStudentItemState(a) === studentTab);

  // Bucket into Calendar / Deadline timeline sections
  const dayMs = 24 * 60 * 60 * 1000;
  const startOfToday = new Date(nowMs);
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = startOfToday.getTime() + dayMs;
  const endOfWeek = startOfToday.getTime() + 7 * dayMs;

  const buckets: Array<{ label: string; tone: string; items: Assignment[] }> = [
    { label: 'Overdue / Past Deadline', tone: 'text-rose-800 bg-rose-50 border-rose-200', items: [] },
    { label: 'Due Today', tone: 'text-amber-800 bg-amber-50 border-amber-200', items: [] },
    { label: 'Due This Week', tone: 'text-blue-900 bg-blue-50 border-blue-200', items: [] },
    { label: 'Upcoming Later', tone: 'text-slate-800 bg-slate-50 border-slate-200', items: [] },
    { label: 'No Due Date', tone: 'text-slate-600 bg-slate-50 border-slate-200', items: [] },
  ];

  for (const asgn of filteredItems) {
    const dueMs = computeAssignmentDueDateTime(asgn);
    if (dueMs === null) {
      buckets[4].items.push(asgn);
    } else if (dueMs < nowMs) {
      buckets[0].items.push(asgn);
    } else if (dueMs <= endOfToday) {
      buckets[1].items.push(asgn);
    } else if (dueMs <= endOfWeek) {
      buckets[2].items.push(asgn);
    } else {
      buckets[3].items.push(asgn);
    }
  }

  const assignedCount = !isTeacher
    ? relevantItems.filter((a) => getStudentItemState(a) === 'assigned').length
    : 0;
  const missingCount = !isTeacher
    ? relevantItems.filter((a) => getStudentItemState(a) === 'missing').length
    : 0;
  const doneCount = !isTeacher
    ? relevantItems.filter((a) => getStudentItemState(a) === 'done').length
    : 0;

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-slate-700" />
            <span>{isTeacher ? 'Academic Calendar & Deadlines' : 'My To-Do & Upcoming Due Dates'}</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {isTeacher
              ? 'All assignment and question deadlines across active classes.'
              : 'Track assigned, missing, and completed classwork in one place.'}
          </p>
        </div>

        {!isTeacher && (
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-md">
            {(
              [
                ['assigned', `Assigned (${assignedCount})`],
                ['missing', `Missing (${missingCount})`],
                ['done', `Done (${doneCount})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStudentTab(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                  studentTab === key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {filteredItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-xs text-slate-500">
          {isTeacher
            ? 'No deadlines scheduled yet.'
            : studentTab === 'missing'
            ? 'Nothing missing — you are completely caught up.'
            : `No items under "${studentTab}" right now.`}
        </div>
      ) : (
        <div className="space-y-4">
          {buckets
            .filter((b) => b.items.length > 0)
            .map((bucket) => (
              <div
                key={bucket.label}
                className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm"
              >
                <div className={`px-4 py-2.5 border-b text-xs font-semibold uppercase tracking-wider ${bucket.tone}`}>
                  {bucket.label} ({bucket.items.length})
                </div>
                <div className="divide-y divide-slate-100">
                  {bucket.items
                    .sort(
                      (a, b) =>
                        (computeAssignmentDueDateTime(a) ?? Number.MAX_SAFE_INTEGER) -
                        (computeAssignmentDueDateTime(b) ?? Number.MAX_SAFE_INTEGER)
                    )
                    .map((asgn) => {
                      const cls = classMap.get(asgn.classId);
                      const teacherSubs = isTeacher
                        ? appState.submissions.filter(
                            (s) =>
                              s.assignmentId === asgn.id &&
                              s.approvalStatus !== 'pending_approval' &&
                              s.approvalStatus !== 'rejected'
                          )
                        : [];
                      const stState = !isTeacher ? getStudentItemState(asgn) : null;
                      return (
                        <div
                          key={asgn.id}
                          className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50"
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            {asgn.itemType === 'question' ? (
                              <HelpCircle className="w-4 h-4 text-slate-600 mt-0.5 shrink-0" />
                            ) : (
                              <ClipboardList className="w-4 h-4 text-slate-600 mt-0.5 shrink-0" />
                            )}
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-slate-900">
                                  {asgn.title}
                                </span>
                                {cls && (
                                  <span className="px-2 py-0.5 text-[10px] font-medium bg-blue-50 text-blue-900 border border-blue-200 rounded">
                                    {cls.name}
                                  </span>
                                )}
                                {asgn.topic && (
                                  <span className="px-2 py-0.5 text-[10px] bg-slate-100 text-slate-600 rounded">
                                    {asgn.topic}
                                  </span>
                                )}
                                {asgn.status === 'draft' && (
                                  <span className="px-2 py-0.5 text-[10px] bg-amber-50 text-amber-800 border border-amber-200 rounded">
                                    Draft
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5">
                                {asgn.dueDate
                                  ? `Due: ${asgn.dueDate}${asgn.dueTime ? ` at ${asgn.dueTime}` : ''}`
                                  : 'No due date'}
                                {isTeacher && asgn.itemType !== 'question' && (
                                  <span className="ml-2 font-mono">
                                    • {new Set(teacherSubs.map((s) => s.teamId)).size} Team(s) Submitted
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {stState === 'done' && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                                <CheckCircle2 className="w-3 h-3" />
                                Done
                              </span>
                            )}
                            {stState === 'missing' && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded">
                                <AlertTriangle className="w-3 h-3" />
                                Missing
                              </span>
                            )}
                            {stState === 'assigned' && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                                <Clock className="w-3 h-3" />
                                Assigned
                              </span>
                            )}
                            {onOpenItem && (
                              <button
                                type="button"
                                onClick={() => onOpenItem(asgn)}
                                className="px-3 py-1.5 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-100 rounded-md text-slate-700"
                              >
                                Open
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            ))}
        </div>
      )}
    </div>
  );
};
