import React, { useState } from 'react';
import {
  ShieldCheck,
  Clock,
  ClipboardList,
  Send,
  Trash2,
  Users,
  Calendar,
} from 'lucide-react';
import type {
  AdminComment,
  Assignment,
  Classroom,
  Submission,
  Team,
  User,
} from '../types';
import { MediaPreview } from './MediaPreview';

interface SubmissionPostCardProps {
  submission: Submission;
  team?: Team;
  classroom?: Classroom;
  assignment?: Assignment;
  submitter?: User;
  isGraded?: boolean;
  comments?: AdminComment[];
  onReviewTeam?: (teamId: string, assignmentId: string, submissionId: string) => void;
  onOpenTeamProfile?: (teamId: string) => void;
  onPostAdminComment?: (payload: {
    assignmentId: string;
    targetType: 'team' | 'student' | 'submission';
    targetId: string;
    content: string;
  }) => Promise<void>;
  onDeleteAdminComment?: (commentId: string) => Promise<void>;
}

/**
 * Renders a unanimously approved team deliverable styled like a formal academic post,
 * embedding presentation slides, documents, videos, and images inline without downloads.
 */
export const SubmissionPostCard: React.FC<SubmissionPostCardProps> = ({
  submission,
  team,
  classroom,
  assignment,
  submitter,
  isGraded = false,
  comments = [],
  onReviewTeam,
  onOpenTeamProfile,
  onPostAdminComment,
  onDeleteAdminComment,
}) => {
  const [commentText, setCommentText] = useState('');
  const [posting, setPosting] = useState(false);

  const approvedCount = submission.approvalSummary?.approvedCount ?? 1;
  const requiredCount = submission.approvalSummary?.requiredCount ?? 1;
  const publishedDate = submission.approvedAt || submission.submittedAt;

  const handlePostRemark = async () => {
    const clean = commentText.trim();
    if (!clean || posting || !onPostAdminComment || !team) return;
    setPosting(true);
    try {
      await onPostAdminComment({
        assignmentId: submission.assignmentId,
        targetType: 'team',
        targetId: team.id,
        content: clean,
      });
      setCommentText('');
    } finally {
      setPosting(false);
    }
  };

  return (
    <article className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
      {/* Formal Post Header */}
      <div className="px-5 py-4 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {team &&
              (onOpenTeamProfile ? (
                <button
                  type="button"
                  onClick={() => onOpenTeamProfile(team.id)}
                  className="text-sm font-semibold text-slate-900 hover:text-blue-900 hover:underline inline-flex items-center gap-1.5"
                >
                  <Users className="w-3.5 h-3.5 text-slate-500" />
                  <span>{team.name}</span>
                </button>
              ) : (
                <span className="text-sm font-semibold text-slate-900 inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-slate-500" />
                  <span>{team.name}</span>
                </span>
              ))}

            {classroom && (
              <span className="px-2 py-0.5 text-[11px] font-medium bg-blue-50 text-blue-900 border border-blue-200 rounded">
                {classroom.name}
              </span>
            )}

            {assignment && (
              <span className="px-2 py-0.5 text-[11px] font-medium bg-white text-slate-700 border border-slate-300 rounded">
                {assignment.title}
              </span>
            )}

            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
              <ShieldCheck className="w-3 h-3" />
              <span>Team Approved ({approvedCount}/{requiredCount})</span>
            </span>

            {isGraded ? (
              <span className="px-2 py-0.5 text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200 rounded">
                Evaluated
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200 rounded">
                <Clock className="w-3 h-3" />
                <span>Needs Grading</span>
              </span>
            )}
          </div>

          <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2">
            <span>Uploaded by {submitter?.name || 'Team Member'}</span>
            <span>•</span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              {new Date(publishedDate).toLocaleString()}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onReviewTeam && team && assignment && (
            <button
              type="button"
              onClick={() => onReviewTeam(team.id, assignment.id, submission.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md"
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>{isGraded ? 'Review & Edit Marks' : 'View & Grade'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Post Title, Summary & Embedded Media/Slides */}
      <div className="p-5 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">{submission.title}</h3>
          {submission.summary && (
            <p className="text-sm text-slate-700 mt-1 whitespace-pre-line">{submission.summary}</p>
          )}
        </div>

        {submission.attachments.length > 0 && (
          <div
            className={`grid gap-3 ${
              submission.attachments.length === 1 ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'
            }`}
          >
            {submission.attachments.map((att) => (
              <MediaPreview key={att.id} attachment={att} />
            ))}
          </div>
        )}

        {/* Inline Faculty Remarks Section */}
        {onPostAdminComment && team && (
          <div className="pt-3 border-t border-slate-100 space-y-2">
            {comments.length > 0 && (
              <div className="space-y-1.5">
                {comments.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-start justify-between gap-2 bg-slate-50 border border-slate-200 rounded px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-slate-900">{c.authorName}: </span>
                      <span className="text-slate-700">{c.content}</span>
                    </div>
                    {onDeleteAdminComment && (
                      <button
                        type="button"
                        onClick={() => onDeleteAdminComment(c.id)}
                        className="text-slate-400 hover:text-rose-600 p-0.5"
                        title="Delete remark"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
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
                placeholder="Add official faculty remark on this deliverable post..."
                className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              <button
                type="button"
                disabled={posting || !commentText.trim()}
                onClick={() => void handlePostRemark()}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Post Remark</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </article>
  );
};
