import React, { useState } from 'react';
import {
  ArrowLeft,
  Edit3,
  Award,
  FileText,
  Send,
  Trash2,
  ClipboardList,
  FileDown,
} from 'lucide-react';
import type { AppState, Team } from '../types';
import { computeTeamCumulativeSummary } from '../../shared/grading.js';
import { exportTeamReportCardPdf } from '../utils/reportCardPdf';
import { SubmissionPostCard } from './SubmissionPostCard';

interface TeamProfileViewProps {
  teamId: string;
  appState: AppState;
  onBack: () => void;
  onEditTeam: (team: Team) => void;
  onReviewTeam: (teamId: string, assignmentId: string, submissionId?: string) => void;
  onPostAdminComment: (payload: {
    assignmentId: string;
    targetType: 'team' | 'student' | 'submission';
    targetId: string;
    content: string;
  }) => Promise<void>;
  onDeleteAdminComment: (commentId: string) => Promise<void>;
}

export const TeamProfileView: React.FC<TeamProfileViewProps> = ({
  teamId,
  appState,
  onBack,
  onEditTeam,
  onReviewTeam,
  onPostAdminComment,
  onDeleteAdminComment,
}) => {
  const team = appState.teams.find((t) => t.id === teamId);
  const classAssignments = team
    ? appState.assignments.filter((a) => a.classId === team.classId)
    : [];
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [selectedCommentAsgnId, setSelectedCommentAsgnId] = useState(
    classAssignments[0]?.id || ''
  );

  if (!team) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 text-center">
        <p className="text-sm text-slate-600">Team profile not found.</p>
        <button
          type="button"
          onClick={onBack}
          className="mt-3 px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-md"
        >
          Return to Overview
        </button>
      </div>
    );
  }

  const cls = appState.classes.find((c) => c.id === team.classId);
  const members = appState.users.filter((u) => u.role === 'student' && u.teamId === team.id);
  const cumulative = computeTeamCumulativeSummary(team, members, classAssignments, appState.evaluations);
  const teamSubmissions = appState.submissions.filter((s) => s.teamId === team.id);
  const approvedSubmissions = teamSubmissions.filter(
    (s) => s.approvalStatus !== 'pending_approval' && s.approvalStatus !== 'rejected'
  );
  const pendingSubmissions = teamSubmissions.filter(
    (s) => s.approvalStatus === 'pending_approval' || s.approvalStatus === 'rejected'
  );
  const teamComments = appState.adminComments.filter(
    (c) => c.targetType === 'team' && c.targetId === team.id
  );

  const handleAddComment = async () => {
    const text = commentText.trim();
    const asgnId =
      classAssignments.some((a) => a.id === selectedCommentAsgnId)
        ? selectedCommentAsgnId
        : classAssignments[0]?.id || 'general';
    if (!text || postingComment) return;
    setPostingComment(true);
    try {
      await onPostAdminComment({
        assignmentId: asgnId,
        targetType: 'team',
        targetId: team.id,
        content: text,
      });
      setCommentText('');
    } finally {
      setPostingComment(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={onBack}
              className="p-2 border border-slate-200 rounded-md hover:bg-slate-50 text-slate-700 mt-0.5"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl font-semibold text-slate-900">{team.name}</h1>
                <span className="px-2.5 py-0.5 text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200 rounded">
                  Class: {cls?.name || 'Unassigned'}
                </span>
                <span className="px-2 py-0.5 text-[11px] font-mono bg-blue-50 text-blue-800 border border-blue-200 rounded">
                  Faculty Only View
                </span>
              </div>
              {team.description && (
                <p className="text-sm text-slate-600 mt-1">{team.description}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-4 py-2 bg-slate-50 border border-slate-200 rounded-md text-right">
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Cumulative Team Total
              </div>
              <div className="text-xl font-mono font-bold text-slate-900 tabular-nums">
                {cumulative.teamTotal}
                <span className="text-xs font-normal text-slate-500"> / {cumulative.maxPossible}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => exportTeamReportCardPdf(appState, team.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 rounded-md text-slate-800"
              title="Download official signature-ready Team Report Card PDF"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Team PDF</span>
            </button>
            <button
              type="button"
              onClick={() => onEditTeam(team)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 rounded-md text-slate-800"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit Roster</span>
            </button>
          </div>
        </div>
      </div>

      {/* Team Members Directory (Faculty Only) */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Team Members & Individual Marks Breakdown ({members.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/60 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-2.5">Roll No</th>
                <th className="px-5 py-2.5">Student Name</th>
                {classAssignments.map((a) => (
                  <th key={a.id} className="px-4 py-2.5 text-right whitespace-nowrap">
                    {a.title}
                  </th>
                ))}
                <th className="px-5 py-2.5 text-right">Member Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {members.map((member) => {
                let mSum = 0;
                return (
                  <tr key={member.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-2.5 font-mono text-xs text-slate-600">
                      {member.roll || member.username}
                    </td>
                    <td className="px-5 py-2.5 text-sm font-medium text-slate-900">{member.name}</td>
                    {cumulative.perAssignment.map((pa) => {
                      const mb = pa.memberBreakdown.find((x) => x.student.id === member.id);
                      const score = mb ? mb.weightedTotal : 0;
                      mSum += score;
                      return (
                        <td key={pa.assignment.id} className="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-slate-700">
                          {score} <span className="text-slate-400">/100</span>
                        </td>
                      );
                    })}
                    <td className="px-5 py-2.5 text-right font-mono text-sm font-semibold tabular-nums text-slate-900">
                      {Math.round(mSum * 100) / 100}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Assignment Breakdown Cards */}
      <div className="space-y-4">
        <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
          <Award className="w-4 h-4 text-slate-700" />
          <span>Per-Assignment Rubric Evaluations</span>
        </h2>

        {cumulative.perAssignment.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-6 text-center text-xs text-slate-500">
            No assignments assigned to {cls?.name || 'this class'} yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {cumulative.perAssignment.map((pa) => (
              <div key={pa.assignment.id} className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">{pa.assignment.title}</h3>
                    <p className="text-xs text-slate-500">
                      {pa.completedMembersCount}/{pa.memberCount} Members Fully Evaluated
                    </p>
                  </div>
                  <div className="text-right font-mono">
                    <div className="text-base font-bold text-slate-900 tabular-nums">
                      {pa.teamTotal} / {pa.maxPossibleTeamScore}
                    </div>
                    <div className="text-[11px] text-slate-500">Team Sum</div>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-2.5 flex justify-end">
                  <button
                    type="button"
                    onClick={() => onReviewTeam(team.id, pa.assignment.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded"
                  >
                    <ClipboardList className="w-3.5 h-3.5" />
                    <span>Review &amp; Grade</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Deliverable Posts (Full-Width Post View, Zero Forced Download) */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <FileText className="w-4 h-4 text-slate-700" />
            <span>Submitted Deliverable Posts ({approvedSubmissions.length})</span>
          </h2>
          {pendingSubmissions.length > 0 && (
            <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800">
              {pendingSubmissions.length} Pending Teammate Permission
            </span>
          )}
        </div>

        {pendingSubmissions.map((sub) => {
          const asgn = appState.assignments.find((a) => a.id === sub.assignmentId);
          const sum = sub.approvalSummary;
          return (
            <div
              key={sub.id}
              className="border border-amber-200 bg-amber-50/60 rounded-lg px-4 py-3 text-xs text-amber-900"
            >
              <div className="flex items-center justify-between gap-2 font-medium">
                <span>{asgn?.title || 'Assignment'} — Teammate Consensus in Progress</span>
                <span className="font-mono">
                  {sum ? `${sum.approvedCount}/${sum.requiredCount} Accepted` : 'Pending'}
                </span>
              </div>
              <p className="text-[11px] text-amber-800 mt-0.5">
                Deliverable is uploaded to Google Drive and remains hidden from faculty until all teammates accept it.
              </p>
            </div>
          );
        })}

        {approvedSubmissions.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-6 text-center text-xs text-slate-500">
            No unanimously approved deliverables submitted by this team yet.
          </div>
        ) : (
          <div className="space-y-4">
            {approvedSubmissions.map((sub) => {
              const asgn = appState.assignments.find((a) => a.id === sub.assignmentId);
              const submitter = members.find((m) => m.id === sub.submittedBy);
              const pa = cumulative.perAssignment.find((x) => x.assignment.id === sub.assignmentId);
              const isGraded = Boolean(pa && pa.memberCount > 0 && pa.completedMembersCount === pa.memberCount);
              return (
                <SubmissionPostCard
                  key={sub.id}
                  submission={sub}
                  team={team}
                  classroom={cls}
                  assignment={asgn}
                  submitter={submitter}
                  isGraded={isGraded}
                  onReviewTeam={onReviewTeam}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Official Faculty Evaluator Remarks (Admin-Only) */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-3 flex flex-col">
        <h2 className="text-sm font-semibold text-slate-900">
          Official Faculty Remarks (Admin-Only)
        </h2>
        <p className="text-xs text-slate-500">
          Comments posted here are visible to team members as read-only evaluator remarks. Students cannot reply or chat.
        </p>

        <div className="flex-1 space-y-2 max-h-72 overflow-y-auto">
          {teamComments.length === 0 ? (
            <p className="text-xs text-slate-400 italic py-4">No evaluator comments recorded yet.</p>
          ) : (
            teamComments.map((c) => {
              const asgn = appState.assignments.find((a) => a.id === c.assignmentId);
              return (
                <div key={c.id} className="border border-slate-200 rounded p-3 text-xs bg-slate-50 flex justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold text-slate-900">{c.authorName}</span>
                      {asgn && (
                        <span className="text-[10px] px-1.5 py-0.5 bg-white border border-slate-200 rounded text-slate-600">
                          {asgn.title}
                        </span>
                      )}
                    </div>
                    <p className="text-slate-700">{c.content}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteAdminComment(c.id)}
                    className="text-slate-400 hover:text-rose-600 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="pt-2 border-t border-slate-200 space-y-2">
          {classAssignments.length > 0 && (
            <select
              value={selectedCommentAsgnId}
              onChange={(e) => setSelectedCommentAsgnId(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
            >
              {classAssignments.map((a) => (
                <option key={a.id} value={a.id}>
                  Regarding: {a.title}
                </option>
              ))}
            </select>
          )}
          <div className="flex gap-2">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddComment();
              }}
              placeholder="Enter official faculty feedback..."
              className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
            <button
              type="button"
              onClick={handleAddComment}
              className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Post</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
