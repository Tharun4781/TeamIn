export type Role = 'teacher' | 'student';

export interface Classroom {
  id: string;
  name: string;
  code: string;
  semester: string;
  joinCode?: string;
  archived?: boolean;
  createdAt: string;
}

export interface User {
  id: string;
  username: string;
  password: string;
  name: string;
  role: Role;
  roll?: string;
  dob?: string;
  section?: string;
  classId: string | null;
  teamId: string | null;
  bio?: string;
}

export interface Team {
  id: string;
  name: string;
  classId: string;
  description: string;
  createdAt: string;
}

export interface MarkingInstant {
  id: string;
  name: string;
  maxMarks: number;
  weightage: number;
  order: number;
}

export type ClassworkItemType = 'assignment' | 'material' | 'question';
export type AssignmentPublishStatus = 'published' | 'draft' | 'scheduled';

export interface Assignment {
  id: string;
  classId: string;
  title: string;
  description: string;
  topic?: string;
  itemType?: ClassworkItemType;
  status?: AssignmentPublishStatus;
  scheduledFor?: string;
  dueDate: string;
  dueTime?: string;
  allowMediaSubmission: boolean;
  acceptingSubmissions?: boolean;
  lockAfterDue?: boolean;
  attachments?: SubmissionAttachment[];
  questionPrompt?: string;
  questionType?: 'short_answer' | 'mcq';
  questionOptions?: string[];
  instants: MarkingInstant[];
  createdBy: string;
  createdAt: string;
}

export interface Announcement {
  id: string;
  classId: string;
  title?: string;
  content: string;
  pinned?: boolean;
  attachments: SubmissionAttachment[];
  authorId: string;
  authorName: string;
  createdAt: string;
  updatedAt?: string;
}

export interface QuestionResponse {
  id: string;
  assignmentId: string;
  classId: string;
  studentId: string;
  answerText: string;
  selectedOption?: string;
  submittedAt: string;
}

export interface CommentBankItem {
  id: string;
  label: string;
  text: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  recipientRole: 'teacher' | 'student';
  recipientId?: string;
  classId?: string;
  teamId?: string;
  assignmentId?: string;
  title: string;
  message: string;
  type: 'submission' | 'announcement' | 'assignment' | 'grade_returned' | 'team_consent' | 'question';
  readBy: string[];
  createdAt: string;
}

export interface SubmissionAttachment {
  id: string;
  name: string;
  mimeType: string;
  mediaType: 'image' | 'video' | 'audio' | 'document';
  url: string;
  size?: number;
}

export interface SubmissionApprovalSummary {
  requiredCount: number;
  approvedCount: number;
  rejectedCount: number;
  pendingMemberIds: string[];
  isFullyApproved: boolean;
}

export interface Submission {
  id: string;
  assignmentId: string;
  classId: string;
  teamId: string | null;
  submittedBy: string;
  title: string;
  summary: string;
  attachments: SubmissionAttachment[];
  contributorIds: string[];
  submittedAt: string;
  isLate?: boolean;
  approvalRequired?: boolean;
  approvedBy?: string[];
  rejectedBy?: string[];
  rejectionNotes?: Record<string, string>;
  approvedAt?: string | null;
  approvalStatus?: 'approved' | 'pending_approval' | 'rejected';
  approvalSummary?: SubmissionApprovalSummary;
}

export interface InstantScoreEntry {
  marks: number | null;
  completed: boolean;
  evaluatedAt?: string;
  evaluatedBy?: string;
}

export interface EvaluatorScoreEntry {
  evaluatorId: string;
  evaluatorName: string;
  scores: Record<string, InstantScoreEntry>;
  absent?: boolean;
  updatedAt: string;
}

export interface EvaluationRecord {
  id: string; // `${assignmentId}::${studentId}`
  assignmentId: string;
  classId: string;
  teamId: string | null;
  studentId: string;
  scores: Record<string, InstantScoreEntry>;
  absent?: boolean;
  evaluatorScores?: Record<string, EvaluatorScoreEntry>;
  adminRemark?: string;
  returned?: boolean;
  returnedAt?: string | null;
  updatedAt: string;
}

export type AuditAction =
  | 'score_updated'
  | 'jury_score_saved'
  | 'jury_averaged'
  | 'marked_absent'
  | 'marked_present'
  | 'grades_returned'
  | 'split_applied';

export interface AuditLogEntry {
  id: string;
  assignmentId: string;
  assignmentTitle?: string;
  classId?: string;
  teamId?: string | null;
  studentId: string;
  studentName: string;
  actorId: string;
  actorName: string;
  action: AuditAction;
  previousTotal: number | null;
  newTotal: number | null;
  details: string;
  createdAt: string;
}

export interface AdminComment {
  id: string;
  assignmentId: string;
  targetType: 'team' | 'student' | 'submission';
  targetId: string;
  authorId: string;
  authorName: string;
  content: string;
  createdAt: string;
}

export interface AppState {
  classes: Classroom[];
  users: User[];
  teams: Team[];
  assignments: Assignment[];
  announcements: Announcement[];
  questionResponses: QuestionResponse[];
  commentBank: CommentBankItem[];
  notifications: AppNotification[];
  submissions: Submission[];
  evaluations: EvaluationRecord[];
  auditLog?: AuditLogEntry[];
  adminComments: AdminComment[];
  teamTotals?: Record<string, { teamTotal: number; maxPossibleTeamScore: number; memberCount: number }>;
}

export interface AssistantTableRow {
  roll?: string;
  studentName?: string;
  teamName?: string;
  className?: string;
  score?: string;
  status?: string;
  details?: string;
}

export interface AssistantResponsePayload {
  answer: string;
  intent: string;
  matchedAssignment?: string;
  matchedInstant?: string;
  summaryStats?: Array<{ label: string; value: string | number; tone?: 'neutral' | 'success' | 'warning' | 'danger' }>;
  rows?: AssistantTableRow[];
  columns?: Array<{ key: keyof AssistantTableRow; label: string }>;
  poweredBy: string;
}

export interface ToastMessage {
  id: string;
  title: string;
  message: string;
  type: 'success' | 'info' | 'warning' | 'error';
}
