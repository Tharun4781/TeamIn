import React, { useState, useRef } from 'react';
import {
  Upload,
  CheckCircle2,
  Clock,
  FileText,
  XCircle,
  Lock,
  Trash2,
} from 'lucide-react';
import type { AppState, Assignment, SubmissionAttachment, User } from '../types';
import { computeStudentAssignmentEvaluation } from '../../shared/grading.js';
import { detectMediaCategory, formatBytes, uploadFileToDrive } from '../utils/mediaUpload';
import { MediaPreview } from './MediaPreview';

interface StudentDashboardViewProps {
  currentUser: User;
  appState: AppState;
  onCreateSubmission: (payload: {
    assignmentId: string;
    title: string;
    summary: string;
    attachments: SubmissionAttachment[];
  }) => Promise<void>;
  onDeleteSubmission: (submissionId: string) => Promise<void>;
}

export const StudentDashboardView: React.FC<StudentDashboardViewProps> = ({
  currentUser,
  appState,
  onCreateSubmission,
  onDeleteSubmission,
}) => {
  const myClass = appState.classes.find((c) => c.id === currentUser.classId);
  const myTeam = appState.teams.find((t) => t.id === currentUser.teamId);
  const myTeammates = myTeam
    ? appState.users.filter((u) => u.role === 'student' && u.teamId === myTeam.id)
    : [];

  const myAssignments = appState.assignments.filter((a) => a.classId === currentUser.classId);

  // Per-assignment submission draft states
  const [activeUploadAsgnId, setActiveUploadAsgnId] = useState<string | null>(null);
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

  const handleSubmitWork = async (asgn: Assignment) => {
    if (!subTitle.trim()) return;
    setSubmitting(true);
    try {
      await onCreateSubmission({
        assignmentId: asgn.id,
        title: subTitle.trim(),
        summary: subSummary.trim(),
        attachments: stagedAttachments,
      });
      setSubTitle('');
      setSubSummary('');
      setStagedAttachments([]);
      setActiveUploadAsgnId(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Private Student Academic Header (No Public Directory Links) */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono uppercase tracking-wider text-slate-500">
                {currentUser.roll || currentUser.username}
              </span>
              <span className="text-slate-300">•</span>
              <span className="text-xs font-medium text-blue-900 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                {myClass?.name || 'Enrolled Class'}
              </span>
            </div>
            <h1 className="text-xl font-semibold text-slate-900 mt-1">{currentUser.name}</h1>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              <span>Private Academic Workspace — Only your assignments, team status, and faculty evaluations are shown.</span>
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
      </div>

      {/* Assignments Assigned Specifically to Student's Class */}
      <div className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700">
          Assignments for {myClass?.name || 'Your Class'} ({myAssignments.length})
        </h2>

        {myAssignments.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-500">
            No assignments have been published for your class yet.
          </div>
        ) : (
          myAssignments.map((asgn) => {
            const myEval = appState.evaluations.find(
              (e) => e.assignmentId === asgn.id && e.studentId === currentUser.id
            );
            const evalRes = computeStudentAssignmentEvaluation(asgn, myEval);
            const teamTotalInfo = appState.teamTotals?.[asgn.id];
            const mySubs = appState.submissions.filter((s) => s.assignmentId === asgn.id);
            const officialRemarks = appState.adminComments.filter(
              (c) => c.assignmentId === asgn.id
            );
            const isDrawerOpen = activeUploadAsgnId === asgn.id;

            return (
              <div key={asgn.id} className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
                <div className="p-5 border-b border-slate-200 flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h3 className="text-base font-semibold text-slate-900">{asgn.title}</h3>
                      {asgn.dueDate && (
                        <span className="text-xs font-mono px-2 py-0.5 bg-slate-100 border border-slate-200 rounded text-slate-700">
                          Due: {asgn.dueDate}
                        </span>
                      )}
                    </div>
                    {asgn.description && (
                      <p className="text-xs text-slate-600 mt-1.5 max-w-2xl">{asgn.description}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right px-3 py-1.5 bg-slate-50 border border-slate-200 rounded">
                      <div className="text-[10px] uppercase tracking-wider text-slate-500">
                        Your Weighted Score
                      </div>
                      <div className="text-base font-mono font-bold text-slate-900 tabular-nums">
                        {evalRes.weightedTotal} <span className="text-xs font-normal text-slate-500">/ 100</span>
                      </div>
                    </div>

                    {teamTotalInfo && (
                      <div className="text-right px-3 py-1.5 bg-blue-50/60 border border-blue-200 rounded">
                        <div className="text-[10px] uppercase tracking-wider text-blue-800">
                          Team Combined Total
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
                </div>

                {/* Marking Instants & Personal Status Table */}
                <div className="p-5 space-y-4">
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                      Marking Instants & Evaluation Status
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
                                    Completed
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

                  {/* Team Deliverables & Upload Section */}
                  <div className="border-t border-slate-200 pt-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5" />
                        <span>Submissions ({mySubs.length})</span>
                      </h4>
                      {asgn.allowMediaSubmission && (
                        <button
                          type="button"
                          onClick={() => {
                            if (uploadProgress) {
                              abortControllerRef.current?.abort();
                              setUploadProgress(null);
                            }
                            setActiveUploadAsgnId(isDrawerOpen ? null : asgn.id);
                            setStagedAttachments([]);
                            setSubTitle('');
                            setSubSummary('');
                            setUploadError('');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{isDrawerOpen ? 'Cancel Upload' : 'Submit Deliverable'}</span>
                        </button>
                      )}
                    </div>

                    {isDrawerOpen && (
                      <div className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-3">
                        <input
                          type="text"
                          value={subTitle}
                          onChange={(e) => setSubTitle(e.target.value)}
                          placeholder="Submission Title (e.g., Team Presentation Video & Final Report)"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                        />
                        <textarea
                          rows={2}
                          value={subSummary}
                          onChange={(e) => setSubSummary(e.target.value)}
                          placeholder="Brief technical summary of your work..."
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                        />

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
                          <label className="flex items-center justify-center gap-2 border border-dashed border-slate-300 bg-white hover:bg-slate-50 rounded-md py-4 px-4 cursor-pointer text-xs text-slate-700">
                            <Upload className="w-4 h-4 text-slate-500" />
                            <span>Select Video, PDF, Presentation, Image, or Audio (Up to 5TB Cloud Storage)</span>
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
                                className="flex items-center justify-between text-xs bg-white border border-slate-200 px-3 py-2 rounded"
                              >
                                <span className="truncate font-medium text-slate-800">{att.name}</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setStagedAttachments((p) => p.filter((x) => x.id !== att.id))
                                  }
                                  className="text-slate-400 hover:text-rose-600"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={submitting || !subTitle.trim() || Boolean(uploadProgress)}
                            onClick={() => handleSubmitWork(asgn)}
                            className="px-4 py-2 text-xs font-medium text-white bg-blue-900 hover:bg-blue-800 rounded-md disabled:opacity-50"
                          >
                            {submitting ? 'Submitting...' : 'Confirm & Submit'}
                          </button>
                        </div>
                      </div>
                    )}

                    {mySubs.map((sub) => (
                      <div key={sub.id} className="border border-slate-200 rounded-md p-3.5 space-y-2.5 bg-slate-50/40">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-medium text-slate-900">{sub.title}</div>
                            <div className="text-[11px] text-slate-500">
                              Uploaded {new Date(sub.submittedAt).toLocaleString()}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onDeleteSubmission(sub.id)}
                            className="text-slate-400 hover:text-rose-600 p-1"
                            title="Delete submission"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {sub.summary && <p className="text-xs text-slate-600">{sub.summary}</p>}
                        {sub.attachments.length > 0 && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {sub.attachments.map((att) => (
                              <MediaPreview key={att.id} attachment={att} />
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
