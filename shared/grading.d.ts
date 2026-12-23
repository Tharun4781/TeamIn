export interface InstantBreakdownItem {
  instantId: string;
  instantName: string;
  maxMarks: number;
  weightage: number;
  marks: number | null;
  completed: boolean;
  weightedScore: number;
}

export interface StudentAssignmentEvalResult {
  weightedTotal: number;
  rawTotal: number;
  completedCount: number;
  totalInstants: number;
  status: 'pending' | 'in_progress' | 'completed';
  absent?: boolean;
  breakdown: InstantBreakdownItem[];
}

export interface TeamMemberAssignmentBreakdown<U = any, E = any> extends StudentAssignmentEvalResult {
  student: U;
  evaluation: E | null;
}

export interface TeamAssignmentEvalResult<U = any, E = any> {
  teamId: string;
  assignmentId: string;
  teamTotal: number;
  maxPossibleTeamScore: number;
  averageMemberScore: number;
  memberCount: number;
  completedMembersCount: number;
  memberBreakdown: TeamMemberAssignmentBreakdown<U, E>[];
}

export interface TeamCumulativeSummary<A = any, U = any, E = any> {
  teamTotal: number;
  maxPossible: number;
  assignmentsCount: number;
  fullyCompletedAssignments: number;
  perAssignment: Array<TeamAssignmentEvalResult<U, E> & { assignment: A }>;
}

export interface SubmissionApprovalState {
  requiredCount: number;
  approvedCount: number;
  rejectedCount: number;
  approvedIds: string[];
  rejectedIds: string[];
  pendingMemberIds: string[];
  status: 'approved' | 'pending_approval' | 'rejected';
  isFullyApproved: boolean;
}

export function round2(val: number): number;
export function getAssignmentTotalWeightage(assignment: { instants?: Array<{ weightage: number }> }): number;
export function getAssignmentTotalRawMax(assignment: { instants?: Array<{ maxMarks: number }> }): number;
export function computeStudentAssignmentEvaluation(assignment: any, evaluationRecord: any): StudentAssignmentEvalResult;
export function computeTeamAssignmentEvaluation<U = any, E = any>(
  team: { id: string },
  members: U[],
  assignment: { id: string; instants: any[] },
  evaluations: E[]
): TeamAssignmentEvalResult<U, E>;
export function computeTeamCumulativeSummary<U = any, E = any, A = any>(
  team: { id: string; classId: string },
  members: U[],
  assignments: A[],
  evaluations: E[]
): TeamCumulativeSummary<A, U, E>;
export function computeSubmissionApprovalState(
  submission: any,
  teamMembers: Array<{ id: string }>
): SubmissionApprovalState;
export function generateJoinCode(): string;
export function isAssignmentVisibleToStudent(assignment: any, nowMs?: number): boolean;
export function computeAssignmentDueDateTime(assignment: any): number | null;
export function isSubmissionLocked(assignment: any, nowMs?: number): boolean;
export function getSubmissionDueStatus(
  assignment: any,
  submissions: any[],
  nowMs?: number
): 'turned_in_on_time' | 'turned_in_late' | 'missing' | 'assigned' | 'closed';
export function buildTeamOverallScoreDistribution(
  assignment: any,
  memberIds: string[],
  overallScore: number,
  mode?: 'split' | 'same',
  absentMemberIds?: string[]
): {
  perStudentScore: number;
  presentCount: number;
  absentCount: number;
  expectedTeamTotal: number;
  memberScoresById: Record<string, Record<string, { marks: number; completed: boolean }>>;
  absentMemberIds: string[];
};
export function computeJuryAverageScores(
  assignment: any,
  evaluatorScoresMap: any
): {
  scores: Record<string, { marks: number | null; completed: boolean }>;
  evaluatorCount: number;
  hasScores: boolean;
};
export function computeAssignmentAnalytics(
  assignment: any,
  teams: any[],
  students: any[],
  submissions: any[],
  evaluations: any[]
): {
  totalStudents: number;
  gradedStudents: number;
  absentCount: number;
  returnedCount: number;
  draftCount: number;
  averageScore: number;
  medianScore: number;
  highestScore: number;
  lowestScore: number;
  histogram: Array<{ label: string; min: number; max: number; count: number }>;
  criterionStats: Array<{
    instantId: string;
    name: string;
    maxMarks: number;
    weightage: number;
    sumMarks: number;
    gradedCount: number;
    avgMarks: number;
    avgPercent: number;
  }>;
  bottleneck: {
    instantId: string;
    name: string;
    maxMarks: number;
    weightage: number;
    avgMarks: number;
    avgPercent: number;
  } | null;
  onTimeTeams: number;
  lateTeams: number;
  missingTeams: number;
  gradedTeams: number;
  totalTeams: number;
  teamRows: Array<{
    team: any;
    dueStatus: string;
    approvedCount: number;
    teamTotal: number;
    maxPossibleTeamScore: number;
    averageMemberScore: number;
    memberCount: number;
    completedMembersCount: number;
    absentMembersCount: number;
  }>;
};
