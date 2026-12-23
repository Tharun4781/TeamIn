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
  const isAbsent = Boolean(evaluationRecord?.absent);

  if (isAbsent) {
    const breakdown = instants.map((inst) => ({
      instantId: inst.id,
      instantName: inst.name,
      maxMarks: Math.max(0.01, Number(inst.maxMarks) || 10),
      weightage: Math.max(0, Number(inst.weightage) || 0),
      marks: 0,
      completed: true,
      weightedScore: 0,
    }));
    return {
      weightedTotal: 0,
      rawTotal: 0,
      completedCount: instants.length,
      totalInstants: instants.length,
      status: 'completed',
      absent: true,
      breakdown,
    };
  }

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
    absent: false,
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
  const classAssignments = (assignments || []).filter(
    (a) =>
      a.classId === team.classId &&
      a.itemType !== 'material' &&
      Array.isArray(a.instants) &&
      a.instants.length > 0
  );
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

/**
 * Generates a readable 6-character uppercase alphanumeric class join code.
 */
export function generateJoinCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

/**
 * Determines whether a classwork item is currently visible to students.
 */
export function isAssignmentVisibleToStudent(assignment, nowMs = Date.now()) {
  if (!assignment) return false;
  const status = assignment.status || 'published';
  if (status === 'published') return true;
  if (status === 'draft') return false;
  if (status === 'scheduled') {
    if (!assignment.scheduledFor) return false;
    const target = new Date(assignment.scheduledFor).getTime();
    return Number.isFinite(target) && nowMs >= target;
  }
  return true;
}

/**
 * Computes the due date/time epoch timestamp (ms) for an assignment, defaulting dueTime to 23:59.
 */
export function computeAssignmentDueDateTime(assignment) {
  if (!assignment?.dueDate) return null;
  const timePart = assignment.dueTime && /^\d{2}:\d{2}$/.test(assignment.dueTime)
    ? assignment.dueTime
    : '23:59';
  const parsed = new Date(`${assignment.dueDate}T${timePart}:00`);
  return Number.isFinite(parsed.getTime()) ? parsed.getTime() : null;
}

/**
 * Returns true if student submissions are currently blocked for this assignment.
 */
export function isSubmissionLocked(assignment, nowMs = Date.now()) {
  if (!assignment) return true;
  if (assignment.acceptingSubmissions === false) return true;
  if (assignment.lockAfterDue) {
    const dueMs = computeAssignmentDueDateTime(assignment);
    if (dueMs !== null && nowMs > dueMs) return true;
  }
  return false;
}

/**
 * Computes Classroom-style submission status for a team/student against the assignment due time.
 */
export function getSubmissionDueStatus(assignment, submissions, nowMs = Date.now()) {
  const safeSubs = Array.isArray(submissions) ? submissions : [];
  const dueMs = computeAssignmentDueDateTime(assignment);

  if (safeSubs.length > 0) {
    const earliest = [...safeSubs].sort(
      (a, b) => new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime()
    )[0];
    const subMs = new Date(earliest.submittedAt).getTime();
    const isLate = Boolean(earliest.isLate || (dueMs !== null && Number.isFinite(subMs) && subMs > dueMs));
    return isLate ? 'turned_in_late' : 'turned_in_on_time';
  }

  if (assignment?.acceptingSubmissions === false) return 'closed';
  if (dueMs !== null && nowMs > dueMs) return 'missing';
  return 'assigned';
}

/**
 * Distributes an overall team score out of 100 across team members and rubric instants.
 * - mode 'split': divides the overall score equally among members (e.g. 90 across 6 = 15/100 each, sum ~90).
 * - mode 'same': applies the overall score directly to every member (e.g. 90 across 6 = 90/100 each, sum 540).
 * Rubric instants are filled proportionally to each instant's maxMarks so weighted totals match accurately.
 */
export function buildTeamOverallScoreDistribution(
  assignment,
  memberIds,
  overallScore,
  mode = 'split',
  absentMemberIds = []
) {
  const safeIds = Array.isArray(memberIds) ? memberIds.map(String) : [];
  const absentSet = new Set((absentMemberIds || []).map(String));
  const presentIds = safeIds.filter((id) => !absentSet.has(id));
  const instants = Array.isArray(assignment?.instants) ? assignment.instants : [];
  const num = Number(overallScore);

  if (safeIds.length === 0 || presentIds.length === 0 || instants.length === 0 || !Number.isFinite(num)) {
    return {
      perStudentScore: 0,
      presentCount: presentIds.length,
      absentCount: safeIds.length - presentIds.length,
      expectedTeamTotal: 0,
      memberScoresById: {},
      absentMemberIds: Array.from(absentSet),
    };
  }

  const clamped = round2(Math.max(0, Math.min(100, num)));
  const perStudentScore = mode === 'same' ? clamped : round2(clamped / presentIds.length);
  const totalWeightage = getAssignmentTotalWeightage(assignment) || 100;
  const ratio = Math.max(0, Math.min(1, perStudentScore / totalWeightage));

  const templateScores = {};
  for (const inst of instants) {
    const maxMarks = Math.max(0.01, Number(inst.maxMarks) || 10);
    templateScores[inst.id] = {
      marks: round2(Math.max(0, Math.min(maxMarks, ratio * maxMarks))),
      completed: true,
    };
  }

  const memberScoresById = {};
  for (const studentId of presentIds) {
    const copy = {};
    for (const [instId, entry] of Object.entries(templateScores)) {
      copy[instId] = { ...entry };
    }
    memberScoresById[studentId] = copy;
  }

  return {
    perStudentScore,
    presentCount: presentIds.length,
    absentCount: safeIds.length - presentIds.length,
    expectedTeamTotal: round2(perStudentScore * presentIds.length),
    memberScoresById,
    absentMemberIds: safeIds.filter((id) => absentSet.has(id)),
  };
}

/**
 * Averages marks across multiple independent jury / co-evaluator score maps.
 * Returns { scores, evaluatorCount, hasScores }.
 */
export function computeJuryAverageScores(assignment, evaluatorScoresMap) {
  const instants = Array.isArray(assignment?.instants) ? assignment.instants : [];
  const entries = Object.values(evaluatorScoresMap || {}).filter(
    (e) => e && typeof e === 'object' && e.scores && !e.absent
  );
  const result = {};
  let hasScores = false;

  for (const inst of instants) {
    const maxMarks = Math.max(0.01, Number(inst.maxMarks) || 10);
    const nums = [];
    for (const entry of entries) {
      const cell = entry.scores[inst.id];
      if (
        cell &&
        cell.marks !== null &&
        cell.marks !== undefined &&
        cell.marks !== '' &&
        Number.isFinite(Number(cell.marks))
      ) {
        nums.push(Math.max(0, Math.min(maxMarks, Number(cell.marks))));
      }
    }
    if (nums.length > 0) {
      hasScores = true;
      result[inst.id] = {
        marks: round2(nums.reduce((a, b) => a + b, 0) / nums.length),
        completed: true,
      };
    } else {
      result[inst.id] = { marks: null, completed: false };
    }
  }

  return {
    scores: result,
    evaluatorCount: entries.length,
    hasScores,
  };
}

/**
 * Computes rich teacher-only analytics & rubric bottlenecks for one assignment.
 */
export function computeAssignmentAnalytics(assignment, teams, students, submissions, evaluations) {
  const safeTeams = Array.isArray(teams)
    ? teams.filter((t) => t.classId === assignment.classId)
    : [];
  const safeStudents = Array.isArray(students)
    ? students.filter((u) => u.role === 'student' && u.classId === assignment.classId)
    : [];
  const evalByStudent = new Map();
  (evaluations || []).forEach((ev) => {
    if (ev.assignmentId === assignment.id) evalByStudent.set(ev.studentId, ev);
  });

  const buckets = [
    { label: '0–19', min: 0, max: 19.99, count: 0 },
    { label: '20–39', min: 20, max: 39.99, count: 0 },
    { label: '40–59', min: 40, max: 59.99, count: 0 },
    { label: '60–79', min: 60, max: 79.99, count: 0 },
    { label: '80–100', min: 80, max: 100.01, count: 0 },
  ];

  const gradedTotals = [];
  let absentCount = 0;
  let returnedCount = 0;
  let draftCount = 0;

  const criterionStats = (assignment.instants || []).map((inst) => ({
    instantId: inst.id,
    name: inst.name,
    maxMarks: Math.max(0.01, Number(inst.maxMarks) || 10),
    weightage: Number(inst.weightage) || 0,
    sumMarks: 0,
    gradedCount: 0,
    avgMarks: 0,
    avgPercent: 0,
  }));
  const critMap = new Map(criterionStats.map((c) => [c.instantId, c]));

  for (const s of safeStudents) {
    const ev = evalByStudent.get(s.id);
    if (ev?.absent) {
      absentCount += 1;
      continue;
    }
    const res = computeStudentAssignmentEvaluation(assignment, ev);
    if (res.completedCount === 0) continue;

    gradedTotals.push(res.weightedTotal);
    if (ev?.returned === false) draftCount += 1;
    else if (ev) returnedCount += 1;

    for (const b of buckets) {
      if (res.weightedTotal >= b.min && res.weightedTotal <= b.max) {
        b.count += 1;
        break;
      }
    }

    for (const br of res.breakdown) {
      if (br.marks !== null) {
        const cs = critMap.get(br.instantId);
        if (cs) {
          cs.sumMarks += br.marks;
          cs.gradedCount += 1;
        }
      }
    }
  }

  for (const cs of criterionStats) {
    if (cs.gradedCount > 0) {
      cs.avgMarks = round2(cs.sumMarks / cs.gradedCount);
      cs.avgPercent = round2((cs.avgMarks / cs.maxMarks) * 100);
    }
  }

  const scoredCriteria = criterionStats.filter((c) => c.gradedCount > 0);
  const bottleneck =
    scoredCriteria.length > 0
      ? [...scoredCriteria].sort((a, b) => a.avgPercent - b.avgPercent)[0]
      : null;

  const sortedTotals = [...gradedTotals].sort((a, b) => a - b);
  const averageScore =
    sortedTotals.length > 0
      ? round2(sortedTotals.reduce((a, b) => a + b, 0) / sortedTotals.length)
      : 0;
  const medianScore =
    sortedTotals.length === 0
      ? 0
      : sortedTotals.length % 2 === 1
      ? sortedTotals[Math.floor(sortedTotals.length / 2)]
      : round2(
          (sortedTotals[sortedTotals.length / 2 - 1] + sortedTotals[sortedTotals.length / 2]) / 2
        );
  const highestScore = sortedTotals.length > 0 ? sortedTotals[sortedTotals.length - 1] : 0;
  const lowestScore = sortedTotals.length > 0 ? sortedTotals[0] : 0;

  let onTimeTeams = 0;
  let lateTeams = 0;
  let missingTeams = 0;
  let gradedTeams = 0;

  const teamRows = safeTeams.map((team) => {
    const members = safeStudents.filter((u) => u.teamId === team.id);
    const evalRes = computeTeamAssignmentEvaluation(team, members, assignment, evaluations);
    const approvedSubs = (submissions || []).filter(
      (sub) =>
        sub.assignmentId === assignment.id &&
        sub.teamId === team.id &&
        sub.approvalStatus !== 'pending_approval' &&
        sub.approvalStatus !== 'rejected'
    );
    const dueStatus = getSubmissionDueStatus(assignment, approvedSubs);
    if (dueStatus === 'turned_in_on_time') onTimeTeams += 1;
    else if (dueStatus === 'turned_in_late') lateTeams += 1;
    else missingTeams += 1;
    if (members.length > 0 && evalRes.completedMembersCount === members.length) gradedTeams += 1;

    return {
      team,
      dueStatus,
      approvedCount: approvedSubs.length,
      teamTotal: evalRes.teamTotal,
      maxPossibleTeamScore: evalRes.maxPossibleTeamScore,
      averageMemberScore: evalRes.averageMemberScore,
      memberCount: members.length,
      completedMembersCount: evalRes.completedMembersCount,
      absentMembersCount: members.filter((m) => evalByStudent.get(m.id)?.absent).length,
    };
  });

  teamRows.sort((a, b) => b.teamTotal - a.teamTotal);

  return {
    totalStudents: safeStudents.length,
    gradedStudents: gradedTotals.length,
    absentCount,
    returnedCount,
    draftCount,
    averageScore,
    medianScore,
    highestScore,
    lowestScore,
    histogram: buckets,
    criterionStats,
    bottleneck,
    onTimeTeams,
    lateTeams,
    missingTeams,
    gradedTeams,
    totalTeams: safeTeams.length,
    teamRows,
  };
}
