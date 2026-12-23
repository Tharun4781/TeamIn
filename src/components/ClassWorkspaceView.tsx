import React, { useState } from 'react';
import {
  ArrowLeft,
  Copy,
  Check,
  Edit3,
  Plus,
  Archive,
  ArchiveRestore,
  Trash2,
  ClipboardList,
  BookOpen,
  HelpCircle,
  Lock,
  Unlock,
  ChevronRight,
  Users,
  Inbox,
  CopyPlus,
} from 'lucide-react';
import type {
  Announcement,
  AppState,
  Assignment,
  Classroom,
  ClassworkItemType,
  SubmissionAttachment,
  Team,
} from '../types';
import { computeTeamCumulativeSummary } from '../../shared/grading.js';
import { ClassroomAnnouncementsPanel } from './ClassroomAnnouncementsPanel';
import { SubmissionPostCard } from './SubmissionPostCard';
import { GradebookGridView } from './GradebookGridView';
import { MediaPreview } from './MediaPreview';

interface ClassWorkspaceViewProps {
  classroom: Classroom;
  appState: AppState;
  onBack: () => void;
  onEditClass: (cls: Classroom) => void;
  onDuplicateClass: (cls: Classroom) => Promise<void>;
  onToggleArchiveClass: (cls: Classroom) => Promise<void>;
  onDeleteClass: (cls: Classroom) => Promise<void>;
  onCreateAnnouncement: (payload: {
    classId: string;
    title: string;
    content: string;
    pinned: boolean;
    attachments: SubmissionAttachment[];
  }) => Promise<void>;
  onTogglePinAnnouncement: (ann: Announcement) => Promise<void>;
  onDeleteAnnouncement: (annId: string) => Promise<void>;
  onCreateClasswork: (itemType: ClassworkItemType) => void;
  onEditAssignment: (asgn: Assignment) => void;
  onDeleteAssignment: (asgn: Assignment) => Promise<void>;
  onToggleAcceptingSubmissions: (asgn: Assignment) => Promise<void>;
  onReuseAssignment: (asgn: Assignment, targetClassId: string) => Promise<void>;
  onCreateTeam: () => void;
  onOpenTeamProfile: (teamId: string) => void;
  onReviewTeam: (teamId: string, assignmentId: string, submissionId?: string) => void;
  onOpenFullMatrix: (assignmentId: string) => void;
  onReturnGrades: (assignmentId: string, studentIds?: string[], teamId?: string) => Promise<void>;
  onPostAdminComment: (payload: {
    assignmentId: string;
    targetType: 'team' | 'student' | 'submission';
    targetId: string;
    content: string;
  }) => Promise<void>;
  onDeleteAdminComment: (commentId: string) => Promise<void>;
  isTeamAssignmentGraded: (teamId: string | null, assignmentId: string) => boolean;
}

/**
 * Dedicated Google Classroom-style workspace for a single class:
 * Stream (Announcements + Deliverable Posts), Classwork (Grouped by Topics),
 * Teams & People (Teams + Roster + Join Code), and Grades (Gradebook + CSV).
 */
export const ClassWorkspaceView: React.FC<ClassWorkspaceViewProps> = ({
  classroom,
  appState,
  onBack,
  onEditClass,
  onDuplicateClass,
  onToggleArchiveClass,
  onDeleteClass,
  onCreateAnnouncement,
  onTogglePinAnnouncement,
  onDeleteAnnouncement,
  onCreateClasswork,
  onEditAssignment,
  onDeleteAssignment,
  onToggleAcceptingSubmissions,
  onReuseAssignment,
  onCreateTeam,
  onOpenTeamProfile,
  onReviewTeam,
  onOpenFullMatrix,
  onReturnGrades,
  onPostAdminComment,
  onDeleteAdminComment,
  isTeamAssignmentGraded,
}) => {
  const [tab, setTab] = useState<'stream' | 'classwork' | 'people' | 'grades'>('stream');
  const [copiedCode, setCopiedCode] = useState(false);

  const classTeams: Team[] = appState.teams.filter((t) => t.classId === classroom.id);
  const classStudents = appState.users.filter(
    (u) => u.role === 'student' && u.classId === classroom.id
  );
  const classItems = appState.assignments.filter((a) => a.classId === classroom.id);
  const classSubs = appState.submissions.filter(
    (s) =>
      s.classId === classroom.id &&
      s.approvalStatus !== 'pending_approval' &&
      s.approvalStatus !== 'rejected'
  );
  const teamMap = new Map(appState.teams.map((t) => [t.id, t]));
  const userMap = new Map(appState.users.map((u) => [u.id, u]));
  const asgnMap = new Map(appState.assignments.map((a) => [a.id, a]));
  const otherClasses = appState.classes.filter((c) => c.id !== classroom.id && !c.archived);

  // Group classwork by topic
  const topicGroups = new Map<string, Assignment[]>();
  for (const item of classItems) {
    const key = item.topic?.trim() || 'General';
    const arr = topicGroups.get(key) || [];
    arr.push(item);
    topicGroups.set(key, arr);
  }

  const handleCopyCode = () => {
    if (!classroom.joinCode) return;
    navigator.clipboard?.writeText(classroom.joinCode).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  return (
    <div className="space-y-5">
      {/* Class Banner */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={onBack}
              className="p-2 border border-slate-200 rounded-md hover:bg-slate-50 text-slate-700"
              title="Back to Teams & Classes"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold text-slate-900">{classroom.name}</h1>
                <span className="px-2 py-0.5 text-xs font-mono bg-slate-100 border border-slate-200 rounded text-slate-700">
                  {classroom.code}
                </span>
                {classroom.archived && (
                  <span className="px-2 py-0.5 text-[11px] font-medium bg-amber-50 border border-amber-200 text-amber-800 rounded">
                    Archived
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {classroom.semester} • {classTeams.length} Team(s) • {classStudents.length} Student(s) • {classItems.length} Classwork Item(s)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {classroom.joinCode && (
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-semibold bg-blue-50 hover:bg-blue-100 text-blue-950 border border-blue-200 rounded-md"
                title="Copy Class Join Code for student self-enrollment"
              >
                <span>Code: {classroom.joinCode}</span>
                {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => onEditClass(classroom)}
              className="p-2 border border-slate-200 rounded-md hover:bg-slate-50 text-slate-600"
              title="Class Settings & Join Code"
            >
              <Edit3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => void onDuplicateClass(classroom)}
              className="p-2 border border-slate-200 rounded-md hover:bg-slate-50 text-slate-600"
              title="Duplicate Class"
            >
              <CopyPlus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => void onToggleArchiveClass(classroom)}
              className="p-2 border border-slate-200 rounded-md hover:bg-slate-50 text-slate-600"
              title={classroom.archived ? 'Restore Class' : 'Archive Class'}
            >
              {classroom.archived ? <ArchiveRestore className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
            </button>
            {classStudents.length === 0 && (
              <button
                type="button"
                onClick={() => void onDeleteClass(classroom)}
                className="p-2 border border-slate-200 rounded-md hover:bg-rose-50 text-slate-400 hover:text-rose-700"
                title="Delete Empty Class"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Classroom 4-Tab Bar */}
        <div className="flex flex-wrap items-center gap-1 border-t border-slate-100 pt-3">
          {(
            [
              ['stream', 'Stream'],
              ['classwork', `Classwork (${classItems.length})`],
              ['people', `Teams & People (${classTeams.length})`],
              ['grades', 'Grades'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                tab === key
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* STREAM TAB */}
      {tab === 'stream' && (
        <div className="space-y-6">
          <ClassroomAnnouncementsPanel
            classId={classroom.id}
            classNameLabel={classroom.name}
            announcements={appState.announcements || []}
            isTeacher
            onCreateAnnouncement={onCreateAnnouncement}
            onTogglePin={onTogglePinAnnouncement}
            onDeleteAnnouncement={onDeleteAnnouncement}
          />

          {classSubs.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <Inbox className="w-3.5 h-3.5" />
                <span>Approved Team Deliverable Posts ({classSubs.length})</span>
              </h3>
              {classSubs.map((sub) => {
                const tm = sub.teamId ? teamMap.get(sub.teamId) : undefined;
                const asgn = asgnMap.get(sub.assignmentId);
                const submitter = userMap.get(sub.submittedBy);
                const postComments = appState.adminComments.filter(
                  (c) =>
                    c.assignmentId === sub.assignmentId &&
                    c.targetType === 'team' &&
                    sub.teamId &&
                    c.targetId === sub.teamId
                );
                return (
                  <SubmissionPostCard
                    key={sub.id}
                    submission={sub}
                    team={tm}
                    classroom={classroom}
                    assignment={asgn}
                    submitter={submitter}
                    isGraded={isTeamAssignmentGraded(sub.teamId, sub.assignmentId)}
                    comments={postComments}
                    onOpenTeamProfile={onOpenTeamProfile}
                    onReviewTeam={onReviewTeam}
                    onPostAdminComment={onPostAdminComment}
                    onDeleteAdminComment={onDeleteAdminComment}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* CLASSWORK TAB (Grouped by Topics) */}
      {tab === 'classwork' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onCreateClasswork('assignment')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-md"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Assignment</span>
            </button>
            <button
              type="button"
              onClick={() => onCreateClasswork('material')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-md"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Study Material</span>
            </button>
            <button
              type="button"
              onClick={() => onCreateClasswork('question')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-md"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Check-In Question</span>
            </button>
          </div>

          {classItems.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-xs text-slate-500">
              No classwork created for {classroom.name} yet.
            </div>
          ) : (
            Array.from(topicGroups.entries()).map(([topicName, items]) => (
              <div key={topicName} className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600 border-b border-slate-200 pb-1.5">
                  {topicName} ({items.length})
                </h3>
                {items.map((item) => {
                  const qCount = (appState.questionResponses || []).filter(
                    (r) => r.assignmentId === item.id
                  ).length;
                  const subTeams = new Set(
                    classSubs.filter((s) => s.assignmentId === item.id && s.teamId).map((s) => s.teamId)
                  ).size;
                  return (
                    <div
                      key={item.id}
                      className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {item.itemType === 'material' ? (
                              <BookOpen className="w-4 h-4 text-blue-800" />
                            ) : item.itemType === 'question' ? (
                              <HelpCircle className="w-4 h-4 text-indigo-700" />
                            ) : (
                              <ClipboardList className="w-4 h-4 text-slate-700" />
                            )}
                            <span className="text-sm font-semibold text-slate-900">{item.title}</span>
                            <span className="px-2 py-0.5 text-[10px] uppercase font-medium bg-slate-100 text-slate-600 rounded">
                              {item.itemType || 'assignment'}
                            </span>
                            {item.status === 'draft' && (
                              <span className="px-2 py-0.5 text-[10px] font-medium bg-amber-50 border border-amber-200 text-amber-800 rounded">
                                Draft
                              </span>
                            )}
                            {item.status === 'scheduled' && (
                              <span className="px-2 py-0.5 text-[10px] font-medium bg-blue-50 border border-blue-200 text-blue-900 rounded">
                                Scheduled {item.scheduledFor ? `(${new Date(item.scheduledFor).toLocaleString()})` : ''}
                              </span>
                            )}
                            {item.acceptingSubmissions === false && (
                              <span className="px-2 py-0.5 text-[10px] font-medium bg-rose-50 border border-rose-200 text-rose-800 rounded">
                                Locked
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500">
                            {item.dueDate
                              ? `Due: ${item.dueDate}${item.dueTime ? ` at ${item.dueTime}` : ''}`
                              : item.itemType === 'material'
                              ? 'Reference material (ungraded)'
                              : 'No due date'}
                            {item.itemType === 'question' && (
                              <span className="ml-2 font-mono">• {qCount} Answer(s)</span>
                            )}
                            {(item.itemType === 'assignment' || !item.itemType) && (
                              <span className="ml-2 font-mono">
                                • {subTeams}/{classTeams.length} Team(s) Submitted
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {otherClasses.length > 0 && (
                            <select
                              defaultValue=""
                              onChange={(e) => {
                                if (e.target.value) void onReuseAssignment(item, e.target.value);
                                e.target.value = '';
                              }}
                              className="px-2 py-1.5 text-[11px] border border-slate-300 bg-white rounded text-slate-700"
                              title="Reuse / copy this item to another class"
                            >
                              <option value="">Copy to Class...</option>
                              {otherClasses.map((oc) => (
                                <option key={oc.id} value={oc.id}>
                                  {oc.name}
                                </option>
                              ))}
                            </select>
                          )}
                          {item.itemType !== 'material' && (
                            <button
                              type="button"
                              onClick={() => void onToggleAcceptingSubmissions(item)}
                              className="p-1.5 border border-slate-200 rounded hover:bg-slate-50 text-slate-600"
                              title={
                                item.acceptingSubmissions === false
                                  ? 'Re-open submissions'
                                  : 'Close / lock submissions'
                              }
                            >
                              {item.acceptingSubmissions === false ? (
                                <Lock className="w-3.5 h-3.5 text-rose-700" />
                              ) : (
                                <Unlock className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                          {(item.instants?.length || 0) > 0 && (
                            <button
                              type="button"
                              onClick={() => onOpenFullMatrix(item.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded"
                            >
                              <span>Grade</span>
                              <ChevronRight className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onEditAssignment(item)}
                            className="p-1.5 border border-slate-200 rounded hover:bg-slate-50 text-slate-600"
                            title="Edit"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteAssignment(item)}
                            className="p-1.5 border border-slate-200 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-700"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {item.description && (
                        <p className="text-xs text-slate-700 whitespace-pre-line">{item.description}</p>
                      )}

                      {item.attachments && item.attachments.length > 0 && (
                        <div
                          className={`grid gap-3 ${
                            item.attachments.length === 1 ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'
                          }`}
                        >
                          {item.attachments.map((att) => (
                            <MediaPreview key={att.id} attachment={att} compact />
                          ))}
                        </div>
                      )}

                      {item.itemType === 'question' && qCount > 0 && (
                        <div className="bg-slate-50 border border-slate-200 rounded-md p-3 space-y-1.5">
                          <div className="text-[11px] font-semibold uppercase text-slate-600">
                            Student Responses ({qCount})
                          </div>
                          {(appState.questionResponses || [])
                            .filter((r) => r.assignmentId === item.id)
                            .map((resp) => {
                              const st = userMap.get(resp.studentId);
                              return (
                                <div key={resp.id} className="text-xs bg-white border border-slate-200 rounded px-3 py-1.5">
                                  <span className="font-semibold text-slate-900">
                                    {st?.name || resp.studentId}:{' '}
                                  </span>
                                  <span className="text-slate-700">
                                    {resp.selectedOption ? `[${resp.selectedOption}] ` : ''}
                                    {resp.answerText}
                                  </span>
                                </div>
                              );
                            })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>
      )}

      {/* TEAMS & PEOPLE TAB */}
      {tab === 'people' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-slate-600" />
              <span>Teams in {classroom.name} ({classTeams.length})</span>
            </h3>
            <button
              type="button"
              onClick={onCreateTeam}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-md"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Team</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {classTeams.map((team) => {
              const members = classStudents.filter((s) => s.teamId === team.id);
              const cum = computeTeamCumulativeSummary(
                team,
                members,
                classItems.filter((a) => (a.instants?.length || 0) > 0),
                appState.evaluations
              );
              return (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => onOpenTeamProfile(team.id)}
                  className="text-left bg-white border border-slate-200 hover:border-slate-400 rounded-lg p-4 shadow-sm transition-colors space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">{team.name}</span>
                    <span className="font-mono text-xs font-semibold text-slate-800">
                      {cum.teamTotal}/{cum.maxPossible}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {members.length} Member(s): {members.map((m) => m.name).join(', ') || 'None'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* GRADES TAB */}
      {tab === 'grades' && (
        <GradebookGridView
          appState={appState}
          fixedClassId={classroom.id}
          onReviewTeam={onReviewTeam}
          onReturnGrades={onReturnGrades}
        />
      )}
    </div>
  );
};
