import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  LayoutGrid,
  ClipboardList,
  Users,
  Sparkles,
  LogOut,
  Plus,
  FileDown,
  Edit3,
  Trash2,
  FolderPlus,
  UserPlus,
  ChevronRight,
  Lock,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  Inbox,
  FileCheck2,
  Clock,
  Calendar,
  FileSpreadsheet,
  CopyPlus,
  Archive,
  BarChart3,
} from 'lucide-react';
import type {
  Announcement,
  AppNotification,
  AppState,
  Assignment,
  Classroom,
  ClassworkItemType,
  InstantScoreEntry,
  SubmissionAttachment,
  Team,
  ToastMessage,
  User,
} from './types';
import {
  computeTeamAssignmentEvaluation,
  computeTeamCumulativeSummary,
} from '../shared/grading.js';
import { AssignmentModal } from './components/AssignmentModal';
import { MatrixEvaluationView } from './components/MatrixEvaluationView';
import { TeamProfileView } from './components/TeamProfileView';
import { StudentDashboardView } from './components/StudentDashboardView';
import { SubmissionPostCard } from './components/SubmissionPostCard';
import { SubmissionGradingDrawer } from './components/SubmissionGradingDrawer';
import { NotificationBell } from './components/NotificationBell';
import { GradebookGridView } from './components/GradebookGridView';
import { CalendarTodoView } from './components/CalendarTodoView';
import { ClassWorkspaceView } from './components/ClassWorkspaceView';
import { AnalyticsAuditView } from './components/AnalyticsAuditView';
import { AcademicAssistantPanel } from './components/AcademicAssistantPanel';
import { exportStudentReportCardPdf } from './utils/reportCardPdf';
import {
  ClassModal,
  PdfExportModal,
  TeamModal,
  UserModal,
} from './components/ManagementModals';

const SESSION_KEY = 'teamin_academic_session_v2';

const EMPTY_STATE: AppState = {
  classes: [],
  users: [],
  teams: [],
  assignments: [],
  announcements: [],
  questionResponses: [],
  commentBank: [],
  notifications: [],
  submissions: [],
  evaluations: [],
  adminComments: [],
};

export function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [appState, setAppState] = useState<AppState>(EMPTY_STATE);
  const [loadingState, setLoadingState] = useState(false);

  // Login Form
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Teacher Navigation & Filters (Zero Student Chat, Zero Public Profiles)
  const [teacherView, setTeacherView] = useState<
    | 'overview'
    | 'class-workspace'
    | 'submissions'
    | 'assignments'
    | 'calendar'
    | 'gradebook'
    | 'analytics'
    | 'roster'
    | 'team-profile'
    | 'evaluate'
  >('overview');
  const [activeWorkspaceClassId, setActiveWorkspaceClassId] = useState<string | null>(null);
  const [showArchivedClasses, setShowArchivedClasses] = useState(false);
  const [assignmentInitialType, setAssignmentInitialType] = useState<ClassworkItemType>('assignment');
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('ALL');
  const [teamSubmissionFilter, setTeamSubmissionFilter] = useState<'ALL' | 'NEEDS_REVIEW' | 'SUBMITTED'>('ALL');
  const [submissionsAsgnFilter, setSubmissionsAsgnFilter] = useState<string>('ALL');
  const [submissionsOnlyUngraded, setSubmissionsOnlyUngraded] = useState<boolean>(false);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(null);
  const [reviewTarget, setReviewTarget] = useState<{
    teamId: string;
    assignmentId: string;
    submissionId?: string;
  } | null>(null);

  const openReviewDrawer = (teamId: string, assignmentId: string, submissionId?: string) => {
    setReviewTarget({ teamId, assignmentId, submissionId });
  };

  const knownApprovedSubIdsRef = useRef<Set<string> | null>(null);

  // Modals & Drawers
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [isAssignmentModalOpen, setIsAssignmentModalOpen] = useState(false);
  const [assignmentToEdit, setAssignmentToEdit] = useState<Assignment | null>(null);
  const [isClassModalOpen, setIsClassModalOpen] = useState(false);
  const [classToEdit, setClassToEdit] = useState<Classroom | null>(null);
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [teamToEdit, setTeamToEdit] = useState<Team | null>(null);
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [userToEdit, setUserToEdit] = useState<User | null>(null);
  const [userModalInitialRole, setUserModalInitialRole] = useState<'student' | 'teacher'>('student');
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);

  // Roster Search
  const [rosterSearch, setRosterSearch] = useState('');

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback(
    (title: string, message: string, type: ToastMessage['type'] = 'success') => {
      const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4200);
    },
    []
  );

  const fetchScopedState = useCallback(async (userId: string) => {
    try {
      const res = await fetch(`/api/state?requesterId=${encodeURIComponent(userId)}`);
      if (!res.ok) {
        if (res.status === 401) {
          sessionStorage.removeItem(SESSION_KEY);
          setCurrentUser(null);
          setAppState(EMPTY_STATE);
          knownApprovedSubIdsRef.current = null;
        }
        return;
      }
      const data: AppState = await res.json();
      setAppState(data);
      const updatedSelf = data.users.find((u) => u.id === userId);
      if (updatedSelf) {
        setCurrentUser(updatedSelf);
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(updatedSelf));
      }

      // Notify signed-in faculty immediately when a team completes all teammates' approval
      if (updatedSelf?.role === 'teacher') {
        const approvedNow = data.submissions.filter(
          (s) => s.approvalStatus !== 'pending_approval' && s.approvalStatus !== 'rejected'
        );
        const approvedIdsNow = new Set(approvedNow.map((s) => s.id));
        if (knownApprovedSubIdsRef.current === null) {
          knownApprovedSubIdsRef.current = approvedIdsNow;
        } else {
          for (const sub of approvedNow) {
            if (!knownApprovedSubIdsRef.current.has(sub.id)) {
              const tm = data.teams.find((t) => t.id === sub.teamId);
              const asgn = data.assignments.find((a) => a.id === sub.assignmentId);
              showToast(
                'New Team Submission Ready',
                `${tm?.name || 'A team'} submitted "${sub.title}"${asgn ? ` (${asgn.title})` : ''} — all teammates approved.`,
                'info'
              );
            }
          }
          knownApprovedSubIdsRef.current = approvedIdsNow;
        }
      }
    } catch {
      // ignore transient network errors
    } finally {
      setLoadingState(false);
    }
  }, [showToast]);

  // Load state & subscribe to SSE when signed in
  useEffect(() => {
    const userId = currentUser?.id;
    if (!userId) return;

    let active = true;
    const loadInitial = async () => {
      if (active) await fetchScopedState(userId);
    };
    loadInitial();

    const es = new EventSource('/api/events');
    es.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data);
        if (parsed?.type === 'STATE_CHANGED' && active) {
          fetchScopedState(userId);
        }
      } catch {
        // ignore heartbeat parse
      }
    };
    return () => {
      active = false;
      es.close();
    };
  }, [currentUser?.id, fetchScopedState]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: loginUsername.trim(),
          password: loginPassword.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.user) {
        setLoginError(data.error || 'Authentication failed.');
        return;
      }
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(data.user));
      setCurrentUser(data.user);
      if (data.state) setAppState(data.state);
      setTeacherView('overview');
    } catch {
      setLoginError('Unable to reach TeamIn server.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem(SESSION_KEY);
    knownApprovedSubIdsRef.current = null;
    setCurrentUser(null);
    setAppState(EMPTY_STATE);
    setReviewTarget(null);
    setIsAssistantOpen(false);
    setTeacherView('overview');
  };

  // ============================================================================
  // API MUTATION HANDLERS
  // ============================================================================

  const apiPost = async (url: string, body: any) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, requesterId: currentUser?.id }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    if (currentUser?.id) await fetchScopedState(currentUser.id);
    return data;
  };

  const handleSaveClass = async (payload: {
    id?: string;
    name: string;
    code: string;
    semester: string;
    archived?: boolean;
    regenerateJoinCode?: boolean;
  }) => {
    await apiPost(payload.id ? '/api/classes/edit' : '/api/classes', payload);
    showToast('Class Saved', `${payload.name} updated.`);
  };

  const handleDuplicateClass = async (cls: Classroom) => {
    await apiPost('/api/classes/duplicate', { classId: cls.id, copyClasswork: true });
    showToast('Class Duplicated', `Copied ${cls.name} with classwork saved as drafts.`);
  };

  const handleToggleArchiveClass = async (cls: Classroom) => {
    await apiPost('/api/classes/edit', { id: cls.id, archived: !cls.archived });
    showToast(cls.archived ? 'Class Restored' : 'Class Archived', `${cls.name} updated.`);
  };

  const handleDeleteClass = async (cls: Classroom) => {
    if (!currentUser || !confirm(`Delete empty class "${cls.name}"?`)) return;
    try {
      const res = await fetch(
        `/api/classes/${encodeURIComponent(cls.id)}?requesterId=${encodeURIComponent(currentUser.id)}`,
        { method: 'DELETE' }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not delete class.');
      await fetchScopedState(currentUser.id);
      setActiveWorkspaceClassId(null);
      setTeacherView('overview');
      showToast('Class Deleted', `${cls.name} removed.`);
    } catch (err: any) {
      showToast('Error', err?.message || 'Could not delete class.', 'error');
    }
  };

  const handleJoinClassByCode = async (joinCode: string) => {
    const res = await apiPost('/api/classes/join', { joinCode });
    showToast(
      res?.alreadyEnrolled ? 'Already Enrolled' : 'Joined Class',
      `Enrolled in ${res?.classroom?.name || 'class'}.`
    );
  };

  const handleCreateAnnouncement = async (payload: {
    classId: string;
    title: string;
    content: string;
    pinned: boolean;
    attachments: SubmissionAttachment[];
  }) => {
    await apiPost('/api/announcements', payload);
    showToast('Announcement Posted', 'Visible read-only to all students in the class.');
  };

  const handleTogglePinAnnouncement = async (ann: Announcement) => {
    await apiPost('/api/announcements/edit', { id: ann.id, pinned: !ann.pinned });
  };

  const handleDeleteAnnouncement = async (annId: string) => {
    if (!currentUser) return;
    const res = await fetch(
      `/api/announcements/${encodeURIComponent(annId)}?requesterId=${encodeURIComponent(currentUser.id)}`,
      { method: 'DELETE' }
    );
    if (!res.ok) return;
    await fetchScopedState(currentUser.id);
    showToast('Announcement Deleted', 'Removed from class stream.');
  };

  const handleToggleAcceptingSubmissions = async (asgn: Assignment) => {
    const next = asgn.acceptingSubmissions === false;
    await apiPost('/api/assignments/edit', { id: asgn.id, acceptingSubmissions: next });
    showToast(
      next ? 'Submissions Reopened' : 'Submissions Locked',
      `${asgn.title} is now ${next ? 'accepting' : 'closed to'} student turn-ins.`
    );
  };

  const handleReuseAssignment = async (asgn: Assignment, targetClassId: string) => {
    await apiPost('/api/assignments/reuse', {
      assignmentId: asgn.id,
      targetClassId,
      status: 'draft',
    });
    const targetCls = appState.classes.find((c) => c.id === targetClassId);
    showToast('Classwork Reused', `Copied "${asgn.title}" to ${targetCls?.name || 'class'} as Draft.`);
  };

  const handleAnswerQuestion = async (payload: {
    assignmentId: string;
    answerText: string;
    selectedOption?: string;
  }) => {
    await apiPost('/api/questions/respond', payload);
    showToast('Response Submitted', 'Your private answer was sent to faculty.');
  };

  const handleReturnGrades = async (
    assignmentId: string,
    studentIds?: string[],
    teamId?: string
  ) => {
    const res = await apiPost('/api/evaluations/return', { assignmentId, studentIds, teamId });
    const count = Number(res?.returnedCount || 0);
    if (count === 0) {
      showToast('Nothing to Return', 'No unreturned graded marks found for this selection.', 'info');
      return;
    }
    showToast(
      'Grades Returned',
      `Released marks for ${count} student record(s) to students.`
    );
  };

  const handleAddCommentBank = async (payload: { label: string; text: string }) => {
    await apiPost('/api/comment-bank', payload);
    showToast('Saved to Bank', `"${payload.label}" added for reuse.`);
  };

  const handleDeleteCommentBank = async (id: string) => {
    if (!currentUser) return;
    const res = await fetch(
      `/api/comment-bank/${encodeURIComponent(id)}?requesterId=${encodeURIComponent(currentUser.id)}`,
      { method: 'DELETE' }
    );
    if (!res.ok) return;
    await fetchScopedState(currentUser.id);
  };

  const handleMarkNotificationRead = async (notificationId?: string) => {
    if (!currentUser) return;
    await apiPost('/api/notifications/read', { notificationId });
  };

  const handleSelectNotification = (notif: AppNotification) => {
    if (isTeacher) {
      if (notif.teamId && notif.assignmentId) {
        openReviewDrawer(notif.teamId, notif.assignmentId);
      } else if (notif.type === 'submission') {
        setTeacherView('submissions');
      } else if (notif.classId) {
        setActiveWorkspaceClassId(notif.classId);
        setTeacherView('class-workspace');
      }
    }
  };

  const handleSaveTeam = async (payload: {
    id?: string;
    name: string;
    classId: string;
    description: string;
    memberIds: string[];
  }) => {
    await apiPost(payload.id ? '/api/teams/edit' : '/api/teams', payload);
    showToast('Team Updated', `${payload.name} saved.`);
  };

  const handleSaveUser = async (payload: any) => {
    await apiPost(payload.id ? '/api/users/edit' : '/api/users', payload);
    showToast('Account Saved', `${payload.name} updated.`);
  };

  const handleSaveAssignment = async (payload: any) => {
    await apiPost(payload.id ? '/api/assignments/edit' : '/api/assignments', payload);
    const isEdit = Boolean(payload.id);
    const itemType = payload.itemType || 'assignment';
    const status = payload.status || 'published';
    const kindLabel =
      itemType === 'material' ? 'Material' : itemType === 'question' ? 'Question' : 'Assignment';

    if (status === 'draft') {
      showToast(
        `${kindLabel} Saved as Draft`,
        `${payload.title} is hidden from students until published.`
      );
    } else if (status === 'scheduled') {
      const when = payload.scheduledFor
        ? new Date(payload.scheduledFor).toLocaleString()
        : 'the scheduled time';
      showToast(
        `${kindLabel} Scheduled`,
        `${payload.title} will appear to students at ${when}.`
      );
    } else if (itemType === 'material') {
      showToast(
        isEdit ? 'Material Updated' : 'Material Posted',
        `${payload.title} is now available in Classwork.`
      );
    } else if (itemType === 'question') {
      showToast(
        isEdit ? 'Question Updated' : 'Question Posted',
        `${payload.title} is now open for student responses.`
      );
    } else {
      showToast(
        isEdit ? 'Assignment Updated' : 'Assignment Published',
        `${payload.title} saved with 100% weightage rubric.`
      );
    }
  };

  const handleDeleteAssignment = async (asgn: Assignment) => {
    if (!currentUser || !confirm(`Delete "${asgn.title}" and all its evaluation records?`)) return;
    try {
      const res = await fetch(
        `/api/assignments/${encodeURIComponent(asgn.id)}?requesterId=${encodeURIComponent(currentUser.id)}`,
        { method: 'DELETE' }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to delete assignment.');
      }
      await fetchScopedState(currentUser.id);
      showToast('Assignment Deleted', `${asgn.title} removed.`);
    } catch (err: any) {
      showToast('Error', err?.message || 'Could not delete assignment.', 'error');
    }
  };

  const handleCreateSubmission = async (payload: {
    assignmentId: string;
    title: string;
    summary: string;
    attachments: SubmissionAttachment[];
  }) => {
    const res = await apiPost('/api/submissions', {
      ...payload,
      submittedBy: currentUser?.id,
    });
    const isApproved = res?.submission?.approvalStatus === 'approved';
    showToast(
      isApproved ? 'Deliverable Submitted' : 'Draft Uploaded to Drive',
      isApproved
        ? `${payload.title} is approved and visible to faculty.`
        : `${payload.title} uploaded to Google Drive. Faculty will see it once all teammates accept.`
    );
  };

  const handleRespondSubmission = async (payload: {
    submissionId: string;
    decision: 'approve' | 'reject' | 'withdraw';
    note?: string;
  }) => {
    const res = await apiPost('/api/submissions/respond', payload);
    const status = res?.submission?.approvalStatus;
    if (payload.decision === 'approve') {
      showToast(
        status === 'approved' ? 'All Teammates Accepted!' : 'Permission Granted',
        status === 'approved'
          ? 'Unanimous team approval complete — assignment is now submitted to faculty.'
          : 'Your upload approval has been recorded. Waiting for remaining teammates.'
      );
    } else if (payload.decision === 'reject') {
      showToast('Revision Requested', 'Your decline feedback has been shared with your team.', 'warning');
    } else {
      showToast('Permission Withdrawn', 'Your approval was withdrawn from this draft.', 'info');
    }
  };

  const handleDeleteSubmission = async (subId: string) => {
    if (!currentUser) return;
    try {
      const res = await fetch(
        `/api/submissions/${encodeURIComponent(subId)}?requesterId=${encodeURIComponent(currentUser.id)}`,
        { method: 'DELETE' }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to delete submission.');
      }
      await fetchScopedState(currentUser.id);
      showToast('Submission Removed', 'Deliverable deleted.');
    } catch (err: any) {
      showToast('Error', err?.message || 'Could not remove submission.', 'error');
    }
  };

  const handleSaveBulkEvaluations = async (
    assignmentId: string,
    records: Array<{ studentId: string; scores: Record<string, InstantScoreEntry>; absent?: boolean }>,
    options?: { silent?: boolean; actionLabel?: string }
  ) => {
    await apiPost('/api/evaluations/bulk', {
      assignmentId,
      records,
      actionLabel: options?.actionLabel,
    });
    if (!options?.silent) {
      showToast('Marks Saved', `Recorded evaluation scores for ${records.length} student(s).`);
    }
  };

  const handleSaveJuryEvaluations = async (
    assignmentId: string,
    records: Array<{ studentId: string; scores: Record<string, InstantScoreEntry>; absent?: boolean }>,
    options?: { silent?: boolean }
  ) => {
    await apiPost('/api/evaluations/jury', {
      assignmentId,
      records,
      autoApplyAverage: true,
    });
    if (!options?.silent) {
      showToast('Jury Score Saved', `Saved your independent jury marks and updated panel average.`);
    }
  };

  const handleApplyJuryAverage = async (assignmentId: string, teamId?: string) => {
    const res = await apiPost('/api/evaluations/jury/apply-average', { assignmentId, teamId });
    showToast(
      'Panel Average Applied',
      `Applied jury average to ${Number(res?.appliedCount || 0)} student record(s).`
    );
  };

  const handlePostAdminComment = async (payload: {
    assignmentId: string;
    targetType: 'team' | 'student' | 'submission';
    targetId: string;
    content: string;
  }) => {
    try {
      await apiPost('/api/admin-comments', {
        ...payload,
        authorId: currentUser?.id,
      });
      showToast('Remark Posted', 'Official faculty comment added.');
    } catch (err: any) {
      showToast('Error', err?.message || 'Could not post comment.', 'error');
    }
  };

  const handleDeleteAdminComment = async (commentId: string) => {
    if (!currentUser) return;
    try {
      const res = await fetch(
        `/api/admin-comments/${encodeURIComponent(commentId)}?requesterId=${encodeURIComponent(currentUser.id)}`,
        { method: 'DELETE' }
      );
      if (!res.ok) throw new Error('Failed to delete comment.');
      await fetchScopedState(currentUser.id);
    } catch (err: any) {
      showToast('Error', err?.message || 'Could not delete comment.', 'error');
    }
  };

  // ============================================================================
  // UNAUTHENTICATED LOGIN GATE (Formal Institutional Screen)
  // ============================================================================
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] flex flex-col justify-center items-center p-4">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
          <div className="px-7 pt-7 pb-5 border-b border-slate-100 flex items-center gap-3.5">
            <img
              src="/teamin-logo-formal.svg"
              alt="TeamIn Seal"
              className="w-10 h-10 rounded-md shrink-0"
            />
            <div>
              <h1 className="text-lg font-semibold text-slate-900 tracking-tight">TeamIn</h1>
              <p className="text-xs text-slate-500">
                Academic Team & Rubric Evaluation System
              </p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="p-7 space-y-4">
            {loginError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-md flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Roll Number or Faculty Username
              </label>
              <input
                type="text"
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                placeholder="e.g., 715526106158 or admin"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <input
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter password (DOB ddmmyyyy for students)"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-md transition-colors disabled:opacity-50"
            >
              {loggingIn ? 'Authenticating...' : 'Sign In to Portal'}
            </button>
          </form>

          <div className="px-7 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Lock className="w-3 h-3" />
              Session-scoped authentication
            </span>
            <span>Private Classroom Access</span>
          </div>
        </div>
      </div>
    );
  }

  const isTeacher = currentUser.role === 'teacher';
  const students = appState.users.filter((u) => u.role === 'student');
  const facultyAdmins = appState.users.filter((u) => u.role === 'teacher');
  const classMap = new Map(appState.classes.map((c) => [c.id, c]));
  const teamMap = new Map(appState.teams.map((t) => [t.id, t]));
  const assignmentMap = new Map(appState.assignments.map((a) => [a.id, a]));
  const userMap = new Map(appState.users.map((u) => [u.id, u]));

  const isTeamAssignmentGraded = (teamId: string | null, assignmentId: string): boolean => {
    if (!teamId) return false;
    const teamObj = teamMap.get(teamId);
    const asgnObj = assignmentMap.get(assignmentId);
    if (!teamObj || !asgnObj || asgnObj.instants.length === 0) return false;
    const members = students.filter((s) => s.teamId === teamId);
    if (members.length === 0) return false;
    const res = computeTeamAssignmentEvaluation(teamObj, members, asgnObj, appState.evaluations);
    return res.completedMembersCount === res.memberCount;
  };

  const approvedSubmissions = [...appState.submissions]
    .filter((s) => s.approvalStatus !== 'pending_approval' && s.approvalStatus !== 'rejected')
    .sort(
      (a, b) =>
        new Date(b.approvedAt || b.submittedAt).getTime() -
        new Date(a.approvedAt || a.submittedAt).getTime()
    );
  const pendingConsensusSubmissions = appState.submissions.filter(
    (s) => s.approvalStatus === 'pending_approval' || s.approvalStatus === 'rejected'
  );
  const needsReviewSubmissions = approvedSubmissions.filter(
    (s) => !isTeamAssignmentGraded(s.teamId, s.assignmentId)
  );

  const classFilteredTeams =
    selectedClassFilter === 'ALL'
      ? appState.teams
      : appState.teams.filter((t) => t.classId === selectedClassFilter);

  const filteredTeams = classFilteredTeams.filter((team) => {
    if (teamSubmissionFilter === 'ALL') return true;
    const teamSubs = approvedSubmissions.filter((s) => s.teamId === team.id);
    if (teamSubmissionFilter === 'SUBMITTED') return teamSubs.length > 0;
    return teamSubs.some((s) => !isTeamAssignmentGraded(team.id, s.assignmentId));
  });

  const filteredSubmissionsFeed = approvedSubmissions.filter((sub) => {
    if (selectedClassFilter !== 'ALL' && sub.classId !== selectedClassFilter) return false;
    if (submissionsAsgnFilter !== 'ALL' && sub.assignmentId !== submissionsAsgnFilter) return false;
    if (submissionsOnlyUngraded && isTeamAssignmentGraded(sub.teamId, sub.assignmentId)) return false;
    return true;
  });

  const filteredAssignments =
    selectedClassFilter === 'ALL'
      ? appState.assignments
      : appState.assignments.filter((a) => a.classId === selectedClassFilter);

  const activeEvaluateAssignment = selectedAssignmentId
    ? appState.assignments.find((a) => a.id === selectedAssignmentId) || null
    : null;

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-slate-900 flex flex-col">
      {/* Formal Top Header (Two-row Google Classroom layout for Teachers — zero clipping at any width) */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Brand Seal */}
          <button
            type="button"
            onClick={() => isTeacher && setTeacherView('overview')}
            className="flex items-center gap-2 sm:gap-2.5 text-left min-w-0 shrink-0"
          >
            <img
              src="/teamin-logo-formal.svg"
              alt="TeamIn"
              className="w-8 h-8 rounded shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 leading-tight truncate">TeamIn</div>
              <div className="hidden sm:block text-[11px] text-slate-500 leading-tight truncate">
                {isTeacher ? 'Faculty Administration' : 'Student Portal'}
              </div>
            </div>
          </button>

          {/* Right Controls: Notification Bell, AI Assistant, PDF Export (Teacher), Session Logout */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <NotificationBell
              currentUserId={currentUser.id}
              notifications={appState.notifications || []}
              onMarkRead={handleMarkNotificationRead}
              onSelectNotification={handleSelectNotification}
            />

            <button
              type="button"
              onClick={() => setIsAssistantOpen(true)}
              aria-label="AI Assistant"
              title="AI Assistant"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium bg-blue-950 hover:bg-blue-900 text-white rounded-md transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">AI Assistant</span>
            </button>

            {isTeacher && (
              <button
                type="button"
                onClick={() => setIsPdfModalOpen(true)}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-md"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Export PDF</span>
              </button>
            )}

            <div className="h-5 w-px bg-slate-200 mx-1 hidden sm:block" />

            <div className="hidden sm:block text-right mr-1">
              <div className="text-xs font-medium text-slate-900 leading-tight">{currentUser.name}</div>
              <div className="text-[10px] font-mono text-slate-500 leading-tight">
                {isTeacher ? 'Administrator' : currentUser.roll}
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-700 rounded-md transition-colors"
              title="End Session"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>

        {/* Dedicated Teacher Navigation Bar (responsive scroll on mobile, full room on desktop; zero Feed, zero Chat) */}
        {isTeacher && (
          <nav
            aria-label="Primary navigation"
            className="border-t border-slate-100 bg-slate-50/70"
          >
            <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-11 flex items-center gap-1 sm:gap-1.5 overflow-x-auto">
              <button
                type="button"
                onClick={() => setTeacherView('overview')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                  teacherView === 'overview' ||
                  teacherView === 'team-profile' ||
                  teacherView === 'class-workspace'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Teams & Classes</span>
              </button>

              <button
                type="button"
                onClick={() => setTeacherView('submissions')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                  teacherView === 'submissions'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <Inbox className="w-3.5 h-3.5" />
                <span>Submissions</span>
                {needsReviewSubmissions.length > 0 ? (
                  <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold rounded-full bg-amber-500 text-white leading-none">
                    {needsReviewSubmissions.length}
                  </span>
                ) : approvedSubmissions.length > 0 ? (
                  <span
                    className={`px-1.5 py-0.5 text-[10px] font-mono rounded-full leading-none ${
                      teacherView === 'submissions'
                        ? 'bg-slate-700 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {approvedSubmissions.length}
                  </span>
                ) : null}
              </button>

              <button
                type="button"
                onClick={() => setTeacherView('assignments')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                  teacherView === 'assignments' || teacherView === 'evaluate'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5" />
                <span>Classwork ({appState.assignments.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setTeacherView('calendar')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                  teacherView === 'calendar'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Calendar</span>
              </button>

              <button
                type="button"
                onClick={() => setTeacherView('gradebook')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                  teacherView === 'gradebook'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Gradebook</span>
              </button>

              <button
                type="button"
                onClick={() => setTeacherView('analytics')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                  teacherView === 'analytics'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Analytics</span>
              </button>

              <button
                type="button"
                onClick={() => setTeacherView('roster')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                  teacherView === 'roster'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>People</span>
              </button>
            </div>
          </nav>
        )}
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {loadingState && appState.classes.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-12 text-center text-sm text-slate-500">
            Synchronizing academic records...
          </div>
        ) : !isTeacher ? (
          /* STUDENT PRIVATE PORTAL (No public profiles, no peer directory, no chat) */
          <StudentDashboardView
            currentUser={currentUser}
            appState={appState}
            onCreateSubmission={handleCreateSubmission}
            onRespondSubmission={handleRespondSubmission}
            onDeleteSubmission={handleDeleteSubmission}
            onJoinClassByCode={handleJoinClassByCode}
            onAnswerQuestion={handleAnswerQuestion}
          />
        ) : teacherView === 'class-workspace' && activeWorkspaceClassId && classMap.has(activeWorkspaceClassId) ? (
          /* TEACHER: DEDICATED CLASS WORKSPACE (Stream, Classwork, Teams & People, Grades) */
          <ClassWorkspaceView
            key={activeWorkspaceClassId}
            classroom={classMap.get(activeWorkspaceClassId)!}
            appState={appState}
            onBack={() => setTeacherView('overview')}
            onEditClass={(cls) => {
              setClassToEdit(cls);
              setIsClassModalOpen(true);
            }}
            onDuplicateClass={handleDuplicateClass}
            onToggleArchiveClass={handleToggleArchiveClass}
            onDeleteClass={handleDeleteClass}
            onCreateAnnouncement={handleCreateAnnouncement}
            onTogglePinAnnouncement={handleTogglePinAnnouncement}
            onDeleteAnnouncement={handleDeleteAnnouncement}
            onCreateClasswork={(itemType) => {
              setSelectedClassFilter(activeWorkspaceClassId);
              setAssignmentToEdit(null);
              setAssignmentInitialType(itemType);
              setIsAssignmentModalOpen(true);
            }}
            onEditAssignment={(asgn) => {
              setAssignmentToEdit(asgn);
              setIsAssignmentModalOpen(true);
            }}
            onDeleteAssignment={handleDeleteAssignment}
            onToggleAcceptingSubmissions={handleToggleAcceptingSubmissions}
            onReuseAssignment={handleReuseAssignment}
            onCreateTeam={() => {
              setSelectedClassFilter(activeWorkspaceClassId);
              setTeamToEdit(null);
              setIsTeamModalOpen(true);
            }}
            onOpenTeamProfile={(teamId) => {
              setSelectedTeamId(teamId);
              setTeacherView('team-profile');
            }}
            onReviewTeam={openReviewDrawer}
            onOpenFullMatrix={(asgnId) => {
              setSelectedAssignmentId(asgnId);
              setTeacherView('evaluate');
            }}
            onReturnGrades={handleReturnGrades}
            onPostAdminComment={handlePostAdminComment}
            onDeleteAdminComment={handleDeleteAdminComment}
            isTeamAssignmentGraded={isTeamAssignmentGraded}
          />
        ) : teacherView === 'calendar' ? (
          /* TEACHER: ACADEMIC CALENDAR & DEADLINES */
          <CalendarTodoView
            appState={appState}
            currentUser={currentUser}
            isTeacher
            onOpenItem={(asgn) => {
              setActiveWorkspaceClassId(asgn.classId);
              setTeacherView('class-workspace');
            }}
          />
        ) : teacherView === 'gradebook' ? (
          /* TEACHER: CROSS-ASSIGNMENT SPREADSHEET GRADEBOOK & CSV EXPORT */
          <GradebookGridView
            appState={appState}
            onReviewTeam={(teamId, asgnId) => openReviewDrawer(teamId, asgnId)}
            onReturnGrades={handleReturnGrades}
          />
        ) : teacherView === 'analytics' ? (
          /* TEACHER: ANALYTICS, BOTTLENECKS, JURY CONSENSUS & AUDIT LOG */
          <AnalyticsAuditView
            appState={appState}
            onReviewTeam={(teamId, asgnId) => openReviewDrawer(teamId, asgnId)}
            onApplyJuryAverage={handleApplyJuryAverage}
            onAddJuryAccount={() => {
              setUserToEdit(null);
              setUserModalInitialRole('teacher');
              setIsUserModalOpen(true);
            }}
          />
        ) : teacherView === 'evaluate' && activeEvaluateAssignment ? (
          /* TEACHER: MULTI-INSTANT ASSIGNMENT MATRIX GRADER */
          <MatrixEvaluationView
            key={activeEvaluateAssignment.id}
            assignment={activeEvaluateAssignment}
            appState={appState}
            currentUser={currentUser}
            onBack={() => setTeacherView('assignments')}
            onOpenTeamProfile={(teamId) => {
              setSelectedTeamId(teamId);
              setTeacherView('team-profile');
            }}
            onSaveBulkEvaluations={handleSaveBulkEvaluations}
            onPostAdminComment={handlePostAdminComment}
            onDeleteAdminComment={handleDeleteAdminComment}
          />
        ) : teacherView === 'team-profile' && selectedTeamId ? (
          /* TEACHER-ONLY TEAM PROFILE */
          <TeamProfileView
            key={selectedTeamId}
            teamId={selectedTeamId}
            appState={appState}
            onBack={() => setTeacherView('overview')}
            onEditTeam={(t) => {
              setTeamToEdit(t);
              setIsTeamModalOpen(true);
            }}
            onReviewTeam={openReviewDrawer}
            onPostAdminComment={handlePostAdminComment}
            onDeleteAdminComment={handleDeleteAdminComment}
          />
        ) : teacherView === 'submissions' ? (
          /* TEACHER: DELIVERABLE POSTS FEED (Approved Submissions Viewed Inline Like Posts) */
          <div className="space-y-5">
            <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-lg font-semibold text-slate-900">
                  Team Deliverable Posts ({approvedSubmissions.length})
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Unanimously accepted deliverables appear here inline like formal posts — slides, PDFs, images, and videos play directly without forcing downloads.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedClassFilter}
                  onChange={(e) => setSelectedClassFilter(e.target.value)}
                  className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-md bg-white text-slate-700"
                >
                  <option value="ALL">All Classes ({appState.classes.length})</option>
                  {appState.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <select
                  value={submissionsAsgnFilter}
                  onChange={(e) => setSubmissionsAsgnFilter(e.target.value)}
                  className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-md bg-white text-slate-700"
                >
                  <option value="ALL">All Assignments</option>
                  {appState.assignments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setSubmissionsOnlyUngraded((v) => !v)}
                  className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors ${
                    submissionsOnlyUngraded
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  Needs Grading ({needsReviewSubmissions.length})
                </button>
              </div>
            </div>

            {pendingConsensusSubmissions.length > 0 && (
              <div className="bg-amber-50/70 border border-amber-200 rounded-lg px-4 py-3 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">
                  {pendingConsensusSubmissions.length} team draft(s) currently awaiting all teammates&apos; acceptance on Google Drive before unlocking for faculty review.
                </span>
                <span className="font-mono">
                  {pendingConsensusSubmissions
                    .map((s) => {
                      const tm = s.teamId ? teamMap.get(s.teamId) : null;
                      const sum = s.approvalSummary;
                      return `${tm?.name || 'Team'} (${sum ? `${sum.approvedCount}/${sum.requiredCount}` : 'Pending'})`;
                    })
                    .join(' • ')}
                </span>
              </div>
            )}

            {filteredSubmissionsFeed.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-lg p-12 text-center space-y-2">
                <FileCheck2 className="w-8 h-8 text-slate-400 mx-auto" />
                <div className="text-sm font-medium text-slate-800">
                  No matching deliverable posts yet
                </div>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  When a team&apos;s members all accept an uploaded assignment, its deliverable automatically unlocks here as an interactive post.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {filteredSubmissionsFeed.map((sub) => {
                  const tm = sub.teamId ? teamMap.get(sub.teamId) : undefined;
                  const cls = classMap.get(sub.classId);
                  const asgn = assignmentMap.get(sub.assignmentId);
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
                      classroom={cls}
                      assignment={asgn}
                      submitter={submitter}
                      isGraded={isTeamAssignmentGraded(sub.teamId, sub.assignmentId)}
                      comments={postComments}
                      onOpenTeamProfile={(teamId) => {
                        setSelectedTeamId(teamId);
                        setTeacherView('team-profile');
                      }}
                      onReviewTeam={openReviewDrawer}
                      onPostAdminComment={handlePostAdminComment}
                      onDeleteAdminComment={handleDeleteAdminComment}
                    />
                  );
                })}
              </div>
            )}
          </div>
        ) : teacherView === 'assignments' ? (
          /* TEACHER: PER-CLASS ASSIGNMENTS & RUBRICS */
          <div className="space-y-5">
            <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-lg font-semibold text-slate-900">
                  Class Assignments & Marking Instants
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Create separate assignments per class with weighted milestones (Idea, Approach, Execution, Presentation).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedClassFilter}
                  onChange={(e) => setSelectedClassFilter(e.target.value)}
                  className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-md bg-white text-slate-700"
                >
                  <option value="ALL">All Classes ({appState.classes.length})</option>
                  {appState.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => {
                    setAssignmentToEdit(null);
                    setIsAssignmentModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-md"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Assignment</span>
                </button>
              </div>
            </div>

            {filteredAssignments.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-3">
                <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
                <div className="text-sm font-medium text-slate-800">
                  No assignments created for this class filter yet
                </div>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Publish an assignment with custom marking instants (e.g., Idea 10m 25%, Approach 10m 25%, Execution 10m 30%, Presentation 10m 20%).
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setAssignmentToEdit(null);
                    setIsAssignmentModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-md"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create First Assignment</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredAssignments.map((asgn) => {
                  const cls = classMap.get(asgn.classId);
                  const classTeams = appState.teams.filter((t) => t.classId === asgn.classId);
                  const classStudents = students.filter((s) => s.classId === asgn.classId);
                  const evalRecords = appState.evaluations.filter((e) => e.assignmentId === asgn.id);
                  const fullyDoneCount = classStudents.filter((s) => {
                    const ev = evalRecords.find((r) => r.studentId === s.id);
                    return (
                      asgn.instants.length > 0 &&
                      asgn.instants.every((inst) => {
                        const sc = ev?.scores?.[inst.id];
                        return sc && (sc.completed || (sc.marks !== null && sc.marks !== undefined));
                      })
                    );
                  }).length;

                  return (
                    <div
                      key={asgn.id}
                      className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-base font-semibold text-slate-900">{asgn.title}</h2>
                            <span className="px-2 py-0.5 text-[10px] font-medium uppercase bg-slate-100 text-slate-600 rounded">
                              {asgn.itemType || 'assignment'}
                            </span>
                            <span className="px-2 py-0.5 text-xs font-medium bg-blue-50 text-blue-900 border border-blue-200 rounded">
                              {cls?.name || 'Class'}
                            </span>
                            {asgn.topic && (
                              <span className="px-2 py-0.5 text-[11px] bg-slate-100 text-slate-700 rounded">
                                {asgn.topic}
                              </span>
                            )}
                            {asgn.status === 'draft' && (
                              <span className="px-2 py-0.5 text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200 rounded">
                                Draft
                              </span>
                            )}
                            {asgn.status === 'scheduled' && (
                              <span className="px-2 py-0.5 text-[11px] font-medium bg-blue-50 text-blue-900 border border-blue-200 rounded">
                                Scheduled
                              </span>
                            )}
                            {asgn.acceptingSubmissions === false && (
                              <span className="px-2 py-0.5 text-[11px] font-medium bg-rose-50 text-rose-800 border border-rose-200 rounded">
                                Locked
                              </span>
                            )}
                            {asgn.dueDate && (
                              <span className="px-2 py-0.5 text-[11px] font-mono bg-slate-100 text-slate-700 border border-slate-200 rounded">
                                Due: {asgn.dueDate}
                                {asgn.dueTime ? ` ${asgn.dueTime}` : ''}
                              </span>
                            )}
                          </div>
                          {asgn.description && (
                            <p className="text-xs text-slate-600 mt-1">{asgn.description}</p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {appState.classes.filter((c) => c.id !== asgn.classId && !c.archived).length > 0 && (
                            <select
                              defaultValue=""
                              onChange={(e) => {
                                if (e.target.value) void handleReuseAssignment(asgn, e.target.value);
                                e.target.value = '';
                              }}
                              className="px-2 py-1.5 text-[11px] border border-slate-300 bg-white rounded-md text-slate-700"
                              title="Reuse / copy this item to another class"
                            >
                              <option value="">Copy to Class...</option>
                              {appState.classes
                                .filter((c) => c.id !== asgn.classId && !c.archived)
                                .map((oc) => (
                                  <option key={oc.id} value={oc.id}>
                                    {oc.name}
                                  </option>
                                ))}
                            </select>
                          )}

                          {asgn.itemType !== 'material' && (
                            <button
                              type="button"
                              onClick={() => void handleToggleAcceptingSubmissions(asgn)}
                              className="px-2.5 py-2 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-md"
                              title="Toggle accepting student submissions"
                            >
                              {asgn.acceptingSubmissions === false ? 'Reopen' : 'Lock'}
                            </button>
                          )}

                          {(asgn.itemType === 'assignment' || !asgn.itemType) && (
                            <button
                              type="button"
                              onClick={() => {
                                setSubmissionsAsgnFilter(asgn.id);
                                setSelectedClassFilter(asgn.classId);
                                setTeacherView('submissions');
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-md"
                            >
                              <Inbox className="w-3.5 h-3.5" />
                              <span>View Posts</span>
                            </button>
                          )}

                          {asgn.instants.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedAssignmentId(asgn.id);
                                setTeacherView('evaluate');
                              }}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-md"
                            >
                              <span>Full Matrix</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setAssignmentToEdit(asgn);
                              setIsAssignmentModalOpen(true);
                            }}
                            className="p-2 border border-slate-200 rounded-md hover:bg-slate-50 text-slate-600"
                            title="Edit Assignment & Rubric"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteAssignment(asgn)}
                            className="p-2 border border-slate-200 rounded-md hover:bg-rose-50 text-slate-400 hover:text-rose-700"
                            title="Delete Assignment"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Marking Instants Pills */}
                      <div className="flex flex-wrap gap-2">
                        {asgn.instants.map((inst) => (
                          <div
                            key={inst.id}
                            className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded text-xs flex items-center gap-2"
                          >
                            <span className="font-medium text-slate-900">{inst.name}</span>
                            <span className="font-mono text-[11px] text-slate-500">
                              {inst.maxMarks} Marks • {inst.weightage}%
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <span>
                          {classTeams.length} Team(s) • {classStudents.length} Student(s) in {cls?.name}
                        </span>
                        <div className="flex flex-wrap items-center gap-3 font-mono">
                          <span className="text-slate-700">
                            Submitted:{' '}
                            {
                              new Set(
                                approvedSubmissions
                                  .filter((s) => s.assignmentId === asgn.id && s.teamId)
                                  .map((s) => s.teamId)
                              ).size
                            }
                            /{classTeams.length} Team(s)
                          </span>
                          <span>•</span>
                          <span>
                            Evaluation Progress: {fullyDoneCount}/{classStudents.length} Students Completed
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : teacherView === 'roster' ? (
          /* TEACHER-ONLY: STUDENT ROSTER & ADMIN ACCOUNTS */
          <div className="space-y-5">
            <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-lg font-semibold text-slate-900">
                  Student Roster & Faculty Administrators
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Visible exclusively to faculty admins. Manage student class/team assignments and co-admin credentials.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setUserToEdit(null);
                    setUserModalInitialRole('student');
                    setIsUserModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 rounded-md"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Add Student</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUserToEdit(null);
                    setUserModalInitialRole('teacher');
                    setIsUserModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-md"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Add Faculty / Jury</span>
                </button>
              </div>
            </div>

            {/* Faculty Admins Card */}
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
              <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-600">
                Faculty Administrators ({facultyAdmins.length})
              </div>
              <div className="divide-y divide-slate-100">
                {facultyAdmins.map((admin) => (
                  <div key={admin.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-slate-900">{admin.name}</div>
                      <div className="text-xs font-mono text-slate-500">Username: {admin.username}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setUserToEdit(admin);
                        setUserModalInitialRole('teacher');
                        setIsUserModalOpen(true);
                      }}
                      className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded hover:bg-slate-50 text-slate-700"
                    >
                      Edit
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Students Table */}
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
              <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Enrolled Students ({students.length})
                </span>
                <input
                  type="text"
                  value={rosterSearch}
                  onChange={(e) => setRosterSearch(e.target.value)}
                  placeholder="Search by roll no or student name..."
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded bg-white w-64 focus:outline-none focus:ring-1 focus:ring-slate-900"
                />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/50 border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                      <th className="px-5 py-2.5">Roll No</th>
                      <th className="px-5 py-2.5">Student Name</th>
                      <th className="px-5 py-2.5">Class Name</th>
                      <th className="px-5 py-2.5">Assigned Team</th>
                      <th className="px-5 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {students
                      .filter(
                        (s) =>
                          !rosterSearch ||
                          s.name.toLowerCase().includes(rosterSearch.toLowerCase()) ||
                          (s.roll || '').toLowerCase().includes(rosterSearch.toLowerCase())
                      )
                      .map((student) => {
                        const cls = student.classId ? classMap.get(student.classId) : null;
                        const tm = student.teamId ? teamMap.get(student.teamId) : null;
                        return (
                          <tr key={student.id} className="hover:bg-slate-50">
                            <td className="px-5 py-2.5 font-mono text-slate-600">
                              {student.roll || student.username}
                            </td>
                            <td className="px-5 py-2.5 font-medium text-slate-900 text-sm">
                              {student.name}
                            </td>
                            <td className="px-5 py-2.5 text-slate-700">{cls?.name || 'Unassigned'}</td>
                            <td className="px-5 py-2.5">
                              {tm ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedTeamId(tm.id);
                                    setTeacherView('team-profile');
                                  }}
                                  className="text-blue-900 hover:underline font-medium"
                                >
                                  {tm.name}
                                </button>
                              ) : (
                                <span className="text-slate-400 italic">Unassigned</span>
                              )}
                            </td>
                            <td className="px-5 py-2.5 text-right whitespace-nowrap space-x-1.5">
                              <button
                                type="button"
                                onClick={() => exportStudentReportCardPdf(appState, student.id)}
                                className="inline-flex items-center gap-1 px-2 py-1 border border-slate-200 rounded hover:bg-slate-100 text-slate-700"
                                title={`Download Student Report Card PDF for ${student.name}`}
                              >
                                <FileDown className="w-3 h-3" />
                                <span>PDF</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setUserToEdit(student);
                                  setUserModalInitialRole('student');
                                  setIsUserModalOpen(true);
                                }}
                                className="px-2.5 py-1 border border-slate-200 rounded hover:bg-slate-100 text-slate-700"
                              >
                                Edit
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          /* DEFAULT ADMIN LANDING VIEW: TEAM NAME + CLASS NAME PROMINENTLY ON OPENING THE APP */
          <div className="space-y-6">
            {/* Institutional Header + Quick Actions */}
            <div className="bg-white border border-slate-200 rounded-lg p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-lg font-semibold text-slate-900">
                  Institutional Overview — Teams & Classes
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select a team to inspect its faculty-only profile, roster, deliverables, and member-summed assignment totals.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setClassToEdit(null);
                    setIsClassModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-md"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  <span>New Class</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTeamToEdit(null);
                    setIsTeamModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 rounded-md"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Team</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAssignmentToEdit(null);
                    setIsAssignmentModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-md"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Assign to Class</span>
                </button>
              </div>
            </div>

            {/* Summary KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
                <div className="text-xs font-medium text-slate-500">Active Classes</div>
                <div className="text-2xl font-mono font-semibold text-slate-900 mt-1 tabular-nums">
                  {appState.classes.length}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
                <div className="text-xs font-medium text-slate-500">Registered Teams</div>
                <div className="text-2xl font-mono font-semibold text-slate-900 mt-1 tabular-nums">
                  {appState.teams.length}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
                <div className="text-xs font-medium text-slate-500">Enrolled Students</div>
                <div className="text-2xl font-mono font-semibold text-slate-900 mt-1 tabular-nums">
                  {students.length}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
                <div className="text-xs font-medium text-slate-500">Published Assignments</div>
                <div className="text-2xl font-mono font-semibold text-slate-900 mt-1 tabular-nums">
                  {appState.assignments.length}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTeacherView('submissions')}
                className="col-span-2 lg:col-span-1 text-left bg-white hover:bg-slate-50 border border-slate-200 rounded-lg p-4 shadow-sm transition-colors"
              >
                <div className="text-xs font-medium text-slate-500 flex items-center justify-between gap-1">
                  <span>Submissions Ready</span>
                  {needsReviewSubmissions.length > 0 && (
                    <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-amber-100 text-amber-800 rounded">
                      {needsReviewSubmissions.length} New
                    </span>
                  )}
                </div>
                <div className="text-2xl font-mono font-semibold text-slate-900 mt-1 tabular-nums">
                  {approvedSubmissions.length}
                </div>
              </button>
            </div>

            {/* Class Cards Grid (Google Classroom-Style Launch Cards with Join Code & Workspace Access) */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Classes ({appState.classes.filter((c) => showArchivedClasses || !c.archived).length})
                </h2>
                {appState.classes.some((c) => c.archived) && (
                  <button
                    type="button"
                    onClick={() => setShowArchivedClasses((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>{showArchivedClasses ? 'Hide Archived' : 'Show Archived Classes'}</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {appState.classes
                  .filter((c) => showArchivedClasses || !c.archived)
                  .map((cls) => {
                    const clsTeamCount = appState.teams.filter((t) => t.classId === cls.id).length;
                    const clsStudentCount = students.filter((s) => s.classId === cls.id).length;
                    const clsAsgnCount = appState.assignments.filter((a) => a.classId === cls.id).length;
                    return (
                      <div
                        key={cls.id}
                        className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm hover:border-slate-400 transition-colors flex flex-col justify-between gap-3"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActiveWorkspaceClassId(cls.id);
                            setTeacherView('class-workspace');
                          }}
                          className="text-left space-y-1.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-base font-semibold text-slate-900 leading-snug">
                              {cls.name}
                            </div>
                            <span className="px-2 py-0.5 text-[10px] font-mono bg-blue-50 text-blue-900 border border-blue-200 rounded shrink-0">
                              {cls.code}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500">
                            {cls.semester} {cls.archived ? '• Archived' : ''}
                          </div>
                          <div className="text-xs text-slate-600 font-mono">
                            {clsTeamCount} Teams • {clsStudentCount} Students • {clsAsgnCount} Items
                          </div>
                        </button>

                        <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono text-slate-500">
                            Join: <strong className="text-slate-900">{cls.joinCode || 'AUTO'}</strong>
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void handleDuplicateClass(cls)}
                              className="p-1.5 rounded border border-slate-200 hover:bg-slate-50 text-slate-500"
                              title="Duplicate Class"
                            >
                              <CopyPlus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setClassToEdit(cls);
                                setIsClassModalOpen(true);
                              }}
                              className="p-1.5 rounded border border-slate-200 hover:bg-slate-50 text-slate-500"
                              title="Class Settings & Archive"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveWorkspaceClassId(cls.id);
                                setTeacherView('class-workspace');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded"
                            >
                              <span>Open</span>
                              <ChevronRight className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

            {/* Class & Submission Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedClassFilter('ALL')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                    selectedClassFilter === 'ALL'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  All Classes ({appState.teams.length} Teams)
                </button>
                {appState.classes.map((cls) => {
                  const count = appState.teams.filter((t) => t.classId === cls.id).length;
                  return (
                    <div key={cls.id} className="inline-flex items-center">
                      <button
                        type="button"
                        onClick={() => setSelectedClassFilter(cls.id)}
                        className={`px-3 py-1.5 rounded-l-md text-xs font-medium border transition-colors ${
                          selectedClassFilter === cls.id
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {cls.name} ({count})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setClassToEdit(cls);
                          setIsClassModalOpen(true);
                        }}
                        className="px-2 py-1.5 rounded-r-md text-xs border border-l-0 border-slate-200 bg-white hover:bg-slate-50 text-slate-500"
                        title="Edit Class"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setTeamSubmissionFilter((cur) => (cur === 'NEEDS_REVIEW' ? 'ALL' : 'NEEDS_REVIEW'))
                  }
                  className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                    teamSubmissionFilter === 'NEEDS_REVIEW'
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  Needs Grading ({needsReviewSubmissions.length})
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setTeamSubmissionFilter((cur) => (cur === 'SUBMITTED' ? 'ALL' : 'SUBMITTED'))
                  }
                  className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                    teamSubmissionFilter === 'SUBMITTED'
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  Submitted Only
                </button>
              </div>
            </div>

            {/* Primary Table: Admin immediately sees Team Name, Class Name & Submission Status */}
            <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-5 py-3">Team Name</th>
                      <th className="px-5 py-3">Class Name</th>
                      <th className="px-5 py-3 text-center">Members</th>
                      <th className="px-5 py-3 text-center">Submissions</th>
                      <th className="px-5 py-3 text-center">Class Assignments</th>
                      <th className="px-5 py-3 text-right">Cumulative Team Score (Sum)</th>
                      <th className="px-5 py-3 text-right">Faculty Profile</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredTeams.map((team) => {
                      const cls = classMap.get(team.classId);
                      const members = students.filter((s) => s.teamId === team.id);
                      const cumulative = computeTeamCumulativeSummary(
                        team,
                        members,
                        appState.assignments,
                        appState.evaluations
                      );
                      const teamApprovedSubs = approvedSubmissions.filter((s) => s.teamId === team.id);
                      const teamPendingSubs = pendingConsensusSubmissions.filter(
                        (s) => s.teamId === team.id
                      );
                      const hasUngradedSub = teamApprovedSubs.some(
                        (s) => !isTeamAssignmentGraded(team.id, s.assignmentId)
                      );

                      return (
                        <tr
                          key={team.id}
                          onClick={() => {
                            setSelectedTeamId(team.id);
                            setTeacherView('team-profile');
                          }}
                          className="hover:bg-slate-50 cursor-pointer transition-colors"
                        >
                          <td className="px-5 py-3.5">
                            <div className="text-sm font-semibold text-slate-900">{team.name}</div>
                            {team.description && (
                              <div className="text-xs text-slate-500 max-w-xl leading-snug mt-0.5">
                                {team.description}
                              </div>
                            )}
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            <span className="inline-flex items-center px-2.5 py-1 rounded text-xs font-medium bg-blue-50 text-blue-900 border border-blue-200">
                              {cls?.name || 'Unassigned Class'}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-center font-mono text-xs text-slate-700 tabular-nums">
                            {members.length}
                          </td>
                          <td className="px-5 py-3.5 text-center whitespace-nowrap">
                            {teamApprovedSubs.length > 0 ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const firstSub = teamApprovedSubs[0];
                                  openReviewDrawer(team.id, firstSub.assignmentId, firstSub.id);
                                }}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium border transition-colors ${
                                  hasUngradedSub
                                    ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                                }`}
                                title="Open post & grade without leaving this tab"
                              >
                                <FileCheck2 className="w-3.5 h-3.5" />
                                <span>
                                  {teamApprovedSubs.length} Submitted
                                  {hasUngradedSub ? ' • New' : ''}
                                </span>
                              </button>
                            ) : teamPendingSubs.length > 0 ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200">
                                <Clock className="w-3.5 h-3.5" />
                                <span>
                                  Draft{' '}
                                  {teamPendingSubs[0].approvalSummary
                                    ? `${teamPendingSubs[0].approvalSummary.approvedCount}/${teamPendingSubs[0].approvalSummary.requiredCount}`
                                    : ''}
                                </span>
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400">Not submitted</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-center font-mono text-xs text-slate-700 tabular-nums">
                            {cumulative.fullyCompletedAssignments}/{cumulative.assignmentsCount} Graded
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono tabular-nums">
                            <span className="text-sm font-semibold text-slate-900">
                              {cumulative.teamTotal}
                            </span>
                            <span className="text-xs text-slate-400"> / {cumulative.maxPossible}</span>
                          </td>
                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            {teamApprovedSubs.length > 0 ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const firstSub = teamApprovedSubs[0];
                                  openReviewDrawer(team.id, firstSub.assignmentId, firstSub.id);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md"
                              >
                                <span>View &amp; Grade</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-950">
                                <span>Open Profile</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Classroom-Style In-Place Post Review & Grading Drawer (No Tab Switch) */}
      {isTeacher &&
        reviewTarget &&
        teamMap.has(reviewTarget.teamId) &&
        assignmentMap.has(reviewTarget.assignmentId) && (
          <SubmissionGradingDrawer
            key={`${reviewTarget.teamId}::${reviewTarget.assignmentId}`}
            team={teamMap.get(reviewTarget.teamId)!}
            assignment={assignmentMap.get(reviewTarget.assignmentId)!}
            currentUser={currentUser}
            teamQueue={appState.teams.filter(
              (t) => t.classId === assignmentMap.get(reviewTarget.assignmentId)!.classId
            )}
            initialSubmissionId={reviewTarget.submissionId}
            appState={appState}
            onClose={() => setReviewTarget(null)}
            onSwitchTeam={(nextTeamId) =>
              setReviewTarget((cur) => (cur ? { ...cur, teamId: nextTeamId, submissionId: undefined } : null))
            }
            onOpenFullMatrix={(asgnId) => {
              setSelectedAssignmentId(asgnId);
              setTeacherView('evaluate');
            }}
            onReturnTeamGrades={(asgnId, tmId) => handleReturnGrades(asgnId, undefined, tmId)}
            onSaveBulkEvaluations={handleSaveBulkEvaluations}
            onSaveJuryEvaluations={handleSaveJuryEvaluations}
            onApplyJuryAverage={handleApplyJuryAverage}
            onPostAdminComment={handlePostAdminComment}
            onDeleteAdminComment={handleDeleteAdminComment}
            onAddCommentBank={handleAddCommentBank}
            onDeleteCommentBank={handleDeleteCommentBank}
          />
        )}

      {/* AI Academic Assistant Slide-over Drawer */}
      <AcademicAssistantPanel
        currentUser={currentUser}
        isOpen={isAssistantOpen}
        onClose={() => setIsAssistantOpen(false)}
      />

      {/* Teacher Management Modals */}
      {isTeacher && isAssignmentModalOpen && (
        <AssignmentModal
          classes={appState.classes}
          existingAssignments={appState.assignments}
          assignmentToEdit={assignmentToEdit}
          defaultClassId={selectedClassFilter !== 'ALL' ? selectedClassFilter : undefined}
          initialItemType={assignmentInitialType}
          onSave={handleSaveAssignment}
          onClose={() => {
            setIsAssignmentModalOpen(false);
            setAssignmentInitialType('assignment');
          }}
        />
      )}

      {isTeacher && isClassModalOpen && (
        <ClassModal
          classToEdit={classToEdit}
          onSave={handleSaveClass}
          onClose={() => setIsClassModalOpen(false)}
        />
      )}

      {isTeacher && isTeamModalOpen && (
        <TeamModal
          classes={appState.classes}
          students={students}
          teamToEdit={teamToEdit}
          defaultClassId={selectedClassFilter !== 'ALL' ? selectedClassFilter : undefined}
          onSave={handleSaveTeam}
          onClose={() => setIsTeamModalOpen(false)}
        />
      )}

      {isTeacher && isUserModalOpen && (
        <UserModal
          classes={appState.classes}
          teams={appState.teams}
          userToEdit={userToEdit}
          initialRole={userModalInitialRole}
          onSave={handleSaveUser}
          onClose={() => setIsUserModalOpen(false)}
        />
      )}

      {isTeacher && isPdfModalOpen && (
        <PdfExportModal appState={appState} onClose={() => setIsPdfModalOpen(false)} />
      )}

      {/* Minimal Formal Toasts */}
      <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`bg-white border rounded-md shadow-lg px-4 py-3 flex items-start gap-2.5 text-xs ${
              t.type === 'error' ? 'border-rose-200' : 'border-slate-200'
            }`}
          >
            {t.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            )}
            <div>
              <div className="font-semibold text-slate-900">{t.title}</div>
              <div className="text-slate-600">{t.message}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
