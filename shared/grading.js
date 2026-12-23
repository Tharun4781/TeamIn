/**
 * Shared academic grading & rollup computation module.
 * Used identically by both React frontend and Node backend.
 */

export function round2(val) {
  return Math.round((Number(val) + Number.EPSILON) * 100) / 100;
}

/**
 * Computes total weightage configured across an assignment's marking instants.
 */
export function getAssignmentTotalWeightage(assignment) {
  if (!assignment || !Array.isArray(assignment.instants)) return 0;
  return round2(
    assignment.instants.reduce((sum, inst) => sum + (Number(inst.weightage) || 0), 0)
  );
}

/**
 * Computes raw max marks sum across all marking instants.
 */
export function getAssignmentTotalRawMax(assignment) {
  if (!assignment || !Array.isArray(assignment.instants)) return 0;
  return round2(
    assignment.instants.reduce((sum, inst) => sum + (Number(inst.maxMarks) || 0), 0)
  );
}

/**
 * Evaluates a single student's breakdown on one assignment.
 * Each instant contributes: (scoredMarks / instant.maxMarks) * instant.weightage.
 * Because assignment weightages sum to 100, weightedTotal is out of 100.
 */
export function computeStudentAssignmentEvaluation(assignment, evaluationRecord) {
  const instants = Array.isArray(assignment?.instants) ? assignment.instants : [];
  const scoresMap = evaluationRecord?.scores || {};

  let weightedTotal = 0;
  let rawTotal = 0;
  let completedCount = 0;

  const breakdown = instants.map((inst) => {
    const entry = scoresMap[inst.id];
    const maxMarks = Math.max(0.01, Number(inst.maxMarks) || 10);
    const weightage = Math.max(0, Number(inst.weightage) || 0);

    const hasNumericMark =
      entry &&
      entry.marks !== null &&
      entry.marks !== undefined &&
      entry.marks !== '' &&
      Number.isFinite(Number(entry.marks));

    const completed = Boolean(entry && (entry.completed || hasNumericMark));
    const marks = hasNumericMark
      ? round2(Math.max(0, Math.min(maxMarks, Number(entry.marks))))
      : null;

    const weightedScore =
      marks !== null ? round2((marks / maxMarks) * weightage) : 0;

    if (completed) completedCount += 1;
    if (marks !== null) rawTotal += marks;
    weightedTotal += weightedScore;

    return {
      instantId: inst.id,
      instantName: inst.name,
      maxMarks,
      weightage,
      marks,
      completed,
      weightedScore,
    };
  });

  const totalInstants = instants.length;
  let status = 'pending';
  if (totalInstants > 0 && completedCount === totalInstants) {
    status = 'completed';
  } else if (completedCount > 0) {
    status = 'in_progress';
  }

  return {
    weightedTotal: round2(weightedTotal), // out of 100
    rawTotal: round2(rawTotal),
    completedCount,
    totalInstants,
    status,
    breakdown,
  };
}

/**
 * Computes a Team's total score on a specific assignment.
 * By rule: Team Total = Sum of each team member's weighted marks on that assignment.
 */
export function computeTeamAssignmentEvaluation(team, members, assignment, evaluations) {
  const safeMembers = Array.isArray(members) ? members : [];
  const evalByStudent = new Map();
  (evaluations || []).forEach((ev) => {
    if (ev.assignmentId === assignment.id) {
      evalByStudent.set(ev.studentId, ev);
    }
  });

  let teamWeightedSum = 0;
  let completedMembersCount = 0;
  const memberBreakdown = safeMembers.map((member) => {
    const ev = evalByStudent.get(member.id);
    const result = computeStudentAssignmentEvaluation(assignment, ev);
    teamWeightedSum += result.weightedTotal;
    if (result.status === 'completed') completedMembersCount += 1;
    return {
      student: member,
      evaluation: ev || null,
      ...result,
    };
  });

  const maxPossibleTeamScore = safeMembers.length * 100;
  const averageMemberScore =
    safeMembers.length > 0 ? round2(teamWeightedSum / safeMembers.length) : 0;

  return {
    teamId: team.id,
    assignmentId: assignment.id,
    teamTotal: round2(teamWeightedSum),
    maxPossibleTeamScore,
    averageMemberScore,
    memberCount: safeMembers.length,
    completedMembersCount,
    memberBreakdown,
  };
}

/**
 * Computes cumulative team totals across all assignments belonging to its class.
 */
export function computeTeamCumulativeSummary(team, members, assignments, evaluations) {
  const classAssignments = (assignments || []).filter((a) => a.classId === team.classId);
  let cumulativeTotal = 0;
  let cumulativeMax = 0;
  let fullyCompletedAssignments = 0;

  const perAssignment = classAssignments.map((assignment) => {
    const res = computeTeamAssignmentEvaluation(team, members, assignment, evaluations);
    cumulativeTotal += res.teamTotal;
    cumulativeMax += res.maxPossibleTeamScore;
    if (res.memberCount > 0 && res.completedMembersCount === res.memberCount) {
      fullyCompletedAssignments += 1;
    }
    return {
      assignment,
      ...res,
    };
  });

  return {
    teamTotal: round2(cumulativeTotal),
    maxPossible: round2(cumulativeMax),
    assignmentsCount: classAssignments.length,
    fullyCompletedAssignments,
    perAssignment,
  };
}

/**
 * Computes unanimous teammate permission consensus for a team submission.
 * Returns whether all current active team members have accepted the upload,
 * plus exact counts for pending/accepted/declined members.
 */
export function computeSubmissionApprovalState(submission, teamMembers) {
  const safeMembers = Array.isArray(teamMembers) ? teamMembers : [];
  const memberIds = safeMembers.map((m) => String(m.id));
  const requiresConsensus = Boolean(
    submission && (submission.approvalRequired === true || Array.isArray(submission.approvedBy))
  );

  // Legacy submissions created prior to teammate consensus remain visible/approved.
  if (!requiresConsensus || !submission?.teamId || memberIds.length === 0) {
    const approvedIds =
      Array.isArray(submission?.approvedBy) && submission.approvedBy.length > 0
        ? Array.from(new Set(submission.approvedBy.map(String)))
        : submission?.submittedBy
        ? [String(submission.submittedBy)]
        : [];
    const rejectedIds = Array.isArray(submission?.rejectedBy)
      ? Array.from(new Set(submission.rejectedBy.map(String)))
      : [];
    const requiredCount = memberIds.length > 0 ? memberIds.length : approvedIds.length;
    const isFullyApproved = !requiresConsensus || rejectedIds.length === 0;
    return {
      requiredCount,
      approvedCount: approvedIds.length,
      rejectedCount: rejectedIds.length,
      approvedIds,
      rejectedIds,
      pendingMemberIds: [],
      status: rejectedIds.length > 0 ? 'rejected' : isFullyApproved ? 'approved' : 'pending_approval',
      isFullyApproved,
    };
  }

  const memberSet = new Set(memberIds);
  const approvedIds = Array.from(
    new Set((submission.approvedBy || []).map(String).filter((id) => memberSet.has(id)))
  );
  const approvedSet = new Set(approvedIds);
  const rejectedIds = Array.from(
    new Set(
      (submission.rejectedBy || [])
        .map(String)
        .filter((id) => memberSet.has(id) && !approvedSet.has(id))
    )
  );
  const rejectedSet = new Set(rejectedIds);
  const pendingMemberIds = memberIds.filter((id) => !approvedSet.has(id) && !rejectedSet.has(id));
  const isFullyApproved =
    rejectedIds.length === 0 && memberIds.every((id) => approvedSet.has(id));

  return {
    requiredCount: memberIds.length,
    approvedCount: approvedIds.length,
    rejectedCount: rejectedIds.length,
    approvedIds,
    rejectedIds,
    pendingMemberIds,
    status: rejectedIds.length > 0 ? 'rejected' : isFullyApproved ? 'approved' : 'pending_approval',
    isFullyApproved,
  };
}
