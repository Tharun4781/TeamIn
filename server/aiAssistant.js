import {
  computeStudentAssignmentEvaluation,
  computeTeamAssignmentEvaluation,
  computeTeamCumulativeSummary,
  round2,
} from '../shared/grading.js';

function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function compactText(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

const INSTANT_SYNONYMS = {
  presentation: ['present', 'presenting', 'presentation', 'ppt', 'slides', 'demo', 'pitch'],
  idea: ['idea', 'ideation', 'concept', 'proposal', 'innovation'],
  approach: ['approach', 'method', 'methodology', 'design', 'architecture', 'plan', 'planning'],
  execution: ['execution', 'excution', 'implement', 'implementation', 'build', 'coding', 'working', 'prototype'],
  viva: ['viva', 'oral', 'qa', 'defense', 'interview'],
  report: ['report', 'documentation', 'doc', 'paper', 'writeup'],
};

function findMatchingClass(query, classes) {
  const qNorm = normalizeText(query);
  const qCompact = compactText(query);
  for (const cls of classes || []) {
    const cName = normalizeText(cls.name);
    const cCode = normalizeText(cls.code);
    if (
      (cName && qNorm.includes(cName)) ||
      (cCode && qNorm.includes(cCode)) ||
      (cName && qCompact.includes(compactText(cName))) ||
      (cCode && qCompact.includes(compactText(cCode)))
    ) {
      return cls;
    }
  }
  return null;
}

function findMatchingTeam(query, teams) {
  const qNorm = normalizeText(query);
  let best = null;
  let bestScore = 0;

  for (const team of teams || []) {
    const tNorm = normalizeText(team.name);
    if (!tNorm) continue;
    if (qNorm.includes(tNorm)) return team;

    const tokens = tNorm
      .split(' ')
      .filter((t) => t.length >= 3 && !['team', 'and', 'the', 'for', 'with'].includes(t));
    let hits = 0;
    for (const tok of tokens) {
      if (qNorm.includes(tok)) hits += 1;
    }
    if (hits > bestScore) {
      bestScore = hits;
      best = team;
    }
  }
  return bestScore > 0 ? best : null;
}

function findMatchingAssignment(query, assignments, matchedClass) {
  const list = matchedClass
    ? (assignments || []).filter((a) => a.classId === matchedClass.id)
    : assignments || [];
  if (list.length === 0) return { assignment: null, requestedNumber: null };

  const qNorm = normalizeText(query);
  const qCompact = compactText(query);

  // 1. Direct compact/normalized match on title or explicit "assignment N"
  const numMatch = qCompact.match(/assignment(\d+)/) || qNorm.match(/\b(?:assgn|assign|assignment|task|a)\s*#?\s*(\d+)\b/);
  const requestedNumber = numMatch ? Number(numMatch[1]) : null;

  for (const a of list) {
    const aNorm = normalizeText(a.title);
    const aCompact = compactText(a.title);
    if (qNorm.includes(aNorm) || (aCompact.length >= 4 && qCompact.includes(aCompact))) {
      return { assignment: a, requestedNumber };
    }
  }

  if (requestedNumber !== null) {
    // Prefer an assignment whose title explicitly contains "assignment <N>" or "<N>"
    const exactNumInTitle = list.find((a) => {
      const aCompact = compactText(a.title);
      return (
        aCompact.includes(`assignment${requestedNumber}`) ||
        new RegExp(`\\b${requestedNumber}\\b`).test(normalizeText(a.title))
      );
    });
    if (exactNumInTitle) {
      return { assignment: exactNumInTitle, requestedNumber };
    }
    // Fall back to N-th assignment chronologically only if we didn't specifically search an unmatched class
    const sorted = [...list].sort(
      (x, y) => new Date(x.createdAt).getTime() - new Date(y.createdAt).getTime()
    );
    if (requestedNumber >= 1 && requestedNumber <= sorted.length) {
      return { assignment: sorted[requestedNumber - 1], requestedNumber };
    }
    return { assignment: null, requestedNumber };
  }

  // 2. Keyword overlap score
  let best = null;
  let bestScore = 0;
  for (const a of list) {
    const words = normalizeText(a.title)
      .split(' ')
      .filter((w) => w.length >= 3 && !['assignment', 'project', 'task', 'the', 'and'].includes(w));
    const hits = words.filter((w) => qNorm.includes(w)).length;
    if (hits > bestScore) {
      bestScore = hits;
      best = a;
    }
  }

  return { assignment: bestScore > 0 ? best : null, requestedNumber };
}

function findMatchingInstant(query, instants) {
  const qNorm = normalizeText(query);
  const qWords = qNorm.split(' ').filter(Boolean);

  for (const inst of instants || []) {
    const iNorm = normalizeText(inst.name);
    if (!iNorm) continue;
    if (qNorm.includes(iNorm)) return inst;
  }

  for (const inst of instants || []) {
    const iWords = normalizeText(inst.name).split(' ').filter((w) => w.length >= 3);
    for (const iw of iWords) {
      if (qWords.some((qw) => qw.startsWith(iw.slice(0, 4)) || iw.startsWith(qw.slice(0, 4)))) {
        return inst;
      }
      // Check synonym groups
      for (const group of Object.values(INSTANT_SYNONYMS)) {
        const instInGroup = group.some((g) => iw.includes(g) || g.includes(iw));
        const queryInGroup = group.some((g) => qWords.some((qw) => qw.includes(g) || g.includes(qw)));
        if (instInGroup && queryInGroup) {
          return inst;
        }
      }
    }
  }

  return null;
}

function findMatchingStudent(query, users) {
  const students = (users || []).filter((u) => u.role === 'student');
  const qNorm = normalizeText(query);
  const rollMatch = query.match(/\b(\d{6,14})\b/);
  if (rollMatch) {
    const byRoll = students.find(
      (s) => s.roll === rollMatch[1] || s.username === rollMatch[1]
    );
    if (byRoll) return byRoll;
  }

  let best = null;
  let bestHits = 0;
  for (const s of students) {
    const tokens = normalizeText(s.name)
      .split(' ')
      .filter((t) => t.length >= 3);
    const hits = tokens.filter((t) => qNorm.includes(t)).length;
    if (hits > bestHits) {
      bestHits = hits;
      best = s;
    }
  }
  return bestHits > 0 ? best : null;
}

async function tryGeminiSynthesis({ query, scopedSummaryText, deterministicAnswer }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `You are TeamIn Academic AI Assistant, an authoritative, formal faculty evaluation analyst.
Answer the user's question concisely using ONLY the verified database facts provided below. Never invent student names, roll numbers, or scores.

VERIFIED DATABASE SNAPSHOT:
${scopedSummaryText}

DETERMINISTIC ENGINE PRELIMINARY FINDING:
${deterministicAnswer}

USER QUESTION:
${query}

Provide a clear, formal, accurate academic response formatted in concise Markdown.`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.15,
            maxOutputTokens: 700,
          },
        }),
      }
    );

    if (!res.ok) return null;
    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    return text ? String(text).trim() : null;
  } catch {
    return null;
  }
}

function buildCompactContextForLlm(db, requester) {
  const classMap = new Map(db.classes.map((c) => [c.id, c]));
  const teamMap = new Map(db.teams.map((t) => [t.id, t]));
  const lines = [];

  if (requester.role === 'teacher') {
    lines.push(`Classes (${db.classes.length}): ${db.classes.map((c) => `${c.name} [${c.code}]`).join('; ')}`);
    lines.push(`Teams (${db.teams.length}): ${db.teams.map((t) => `${t.name} (Class: ${classMap.get(t.classId)?.name || 'Unknown'})`).join('; ')}`);
    lines.push(`Total Students: ${db.users.filter((u) => u.role === 'student').length}`);
    for (const a of db.assignments) {
      const cls = classMap.get(a.classId);
      const instantsStr = (a.instants || []).map((i) => `${i.name}(${i.maxMarks}m, ${i.weightage}%)`).join(', ');
      lines.push(`Assignment "${a.title}" [Class: ${cls?.name || a.classId}, Due: ${a.dueDate || 'N/A'}]: Instants = ${instantsStr}`);
      for (const team of db.teams.filter((t) => t.classId === a.classId)) {
        const members = db.users.filter((u) => u.role === 'student' && u.teamId === team.id);
        const evalRes = computeTeamAssignmentEvaluation(team, members, a, db.evaluations);
        lines.push(`  - Team ${team.name}: Total=${evalRes.teamTotal}/${evalRes.maxPossibleTeamScore}, CompletedMembers=${evalRes.completedMembersCount}/${evalRes.memberCount}`);
      }
    }
  } else {
    const cls = classMap.get(requester.classId);
    const team = requester.teamId ? teamMap.get(requester.teamId) : null;
    lines.push(`Student: ${requester.name} (${requester.roll}), Class: ${cls?.name || 'N/A'}, Team: ${team?.name || 'Unassigned'}`);
    for (const a of db.assignments.filter((asgn) => asgn.classId === requester.classId)) {
      const ev = db.evaluations.find((e) => e.assignmentId === a.id && e.studentId === requester.id);
      const res = computeStudentAssignmentEvaluation(a, ev);
      const pending = res.breakdown.filter((b) => !b.completed).map((b) => b.instantName);
      lines.push(`Assignment "${a.title}": Score=${res.weightedTotal}/100, Status=${res.status}, PendingInstants=[${pending.join(', ')}]`);
    }
  }
  return lines.join('\n');
}

export async function queryAcademicAssistant(db, requester, rawQuery) {
  const query = String(rawQuery || '').trim();
  if (!query) {
    return {
      answer: 'Please enter a question about classes, teams, assignments, marking instants, or completion statuses.',
      intent: 'EMPTY',
      poweredBy: 'TeamIn Academic Engine',
    };
  }

  const qNorm = normalizeText(query);
  const classMap = new Map(db.classes.map((c) => [c.id, c]));
  const teamMap = new Map(db.teams.map((t) => [t.id, t]));
  const allStudents = db.users.filter((u) => u.role === 'student');

  // STUDENT ROLE SCOPE GUARD
  if (requester.role !== 'teacher') {
    const asksAboutPeers =
      /\b(who all|other team|other student|classmates|all students|all teams|leaderboard|rank|everyone|incomplete student)\b/i.test(
        query
      );
    if (asksAboutPeers) {
      return {
        answer:
          '**Access Scope Notice:** Public student/team profiles and peer evaluation data are restricted to Faculty Instructors.\n\nYou can ask me about **your own assignment deadlines, marking instants & weightages, your submission status, or your personal rubric scores.**',
        intent: 'STUDENT_PRIVACY_GUARD',
        poweredBy: 'TeamIn Academic Engine',
      };
    }

    const myAssignments = db.assignments.filter((a) => a.classId === requester.classId);
    const { assignment: matchedAsgn } = findMatchingAssignment(query, myAssignments, null);
    const myTeam = requester.teamId ? teamMap.get(requester.teamId) : null;
    const myClass = classMap.get(requester.classId);

    if (matchedAsgn) {
      const ev = db.evaluations.find(
        (e) => e.assignmentId === matchedAsgn.id && e.studentId === requester.id
      );
      const evalSummary = computeStudentAssignmentEvaluation(matchedAsgn, ev);
      const teamMembers = myTeam ? allStudents.filter((s) => s.teamId === myTeam.id) : [];
      const teamSummary = myTeam
        ? computeTeamAssignmentEvaluation(myTeam, teamMembers, matchedAsgn, db.evaluations)
        : null;

      const rows = evalSummary.breakdown.map((b) => ({
        details: b.instantName,
        score: b.marks !== null ? `${b.marks} / ${b.maxMarks} (Weighted: ${b.weightedScore}/${b.weightage}%)` : `Pending (0/${b.weightage}%)`,
        status: b.completed ? 'Completed' : 'Not Yet Evaluated',
      }));

      return {
        answer: `### ${matchedAsgn.title}\n**Class:** ${myClass?.name || 'N/A'} | **Team:** ${myTeam?.name || 'Unassigned'}\n\n- **Your Weighted Score:** \`${evalSummary.weightedTotal} / 100\`\n- **Your Status:** ${evalSummary.completedCount} of ${evalSummary.totalInstants} marking instants completed${teamSummary ? `\n- **Team Combined Total:** \`${teamSummary.teamTotal} / ${teamSummary.maxPossibleTeamScore}\`` : ''}`,
        intent: 'STUDENT_ASSIGNMENT_STATUS',
        matchedAssignment: matchedAsgn.title,
        summaryStats: [
          { label: 'Your Score', value: `${evalSummary.weightedTotal}/100`, tone: 'neutral' },
          { label: 'Completed Instants', value: `${evalSummary.completedCount}/${evalSummary.totalInstants}`, tone: evalSummary.status === 'completed' ? 'success' : 'warning' },
          ...(teamSummary ? [{ label: 'Team Total', value: `${teamSummary.teamTotal}`, tone: 'neutral' }] : []),
        ],
        columns: [
          { key: 'details', label: 'Marking Instant' },
          { key: 'score', label: 'Score & Weightage' },
          { key: 'status', label: 'Status' },
        ],
        rows,
        poweredBy: 'TeamIn Academic Engine',
      };
    }

    // Default student summary
    const rows = myAssignments.map((a) => {
      const ev = db.evaluations.find((e) => e.assignmentId === a.id && e.studentId === requester.id);
      const res = computeStudentAssignmentEvaluation(a, ev);
      const pendingNames = res.breakdown.filter((b) => !b.completed).map((b) => b.instantName);
      return {
        details: a.title,
        score: `${res.weightedTotal} / 100`,
        status: pendingNames.length === 0 ? 'All Instants Completed' : `Pending: ${pendingNames.join(', ')}`,
      };
    });

    return {
      answer: `You are enrolled in **${myClass?.name || 'your class'}**${myTeam ? ` under **${myTeam.name}**` : ''}. There are **${myAssignments.length}** assignment(s) assigned to your class.`,
      intent: 'STUDENT_OVERVIEW',
      columns: [
        { key: 'details', label: 'Assignment' },
        { key: 'score', label: 'Your Score' },
        { key: 'status', label: 'Evaluation Status' },
      ],
      rows,
      poweredBy: 'TeamIn Academic Engine',
    };
  }

  // ============================================================================
  // TEACHER / ADMIN FULL-APP ACADEMIC QUERY ENGINE
  // ============================================================================

  const matchedClass = findMatchingClass(query, db.classes);
  const matchedTeam = findMatchingTeam(query, db.teams);
  const { assignment: matchedAssignment, requestedNumber } = findMatchingAssignment(
    query,
    db.assignments,
    matchedClass
  );
  const matchedStudent = findMatchingStudent(query, db.users);

  const isNegativeCompletionQuery =
    /\b(not yet|not completed|not complete|not completely|incomplete|unfinished|pending|remaining|missing|left|haven t|hasn t|yet to|without|who missed)\b/i.test(
      qNorm
    ) || /not.*complet/i.test(qNorm);

  const isPositiveCompletionQuery =
    !isNegativeCompletionQuery &&
    /\b(completed|finished|done|who passed|submitted|evaluated)\b/i.test(qNorm);

  const isSubmissionQuery = /\b(submit|submitted|submission|upload|uploaded|file|video|ppt)\b/i.test(qNorm);
  const isRankingOrTeamScoreQuery = /\b(top|rank|ranking|leaderboard|best|highest|lowest|team score|team total|compare|standings)\b/i.test(qNorm);
  const isRubricInfoQuery = /\b(weightage|weight|rubric|marking instant|criteria|criterion|marks distribution|max marks)\b/i.test(qNorm);

  // Guard: Teacher asked specifically for "assignment3" or similar that does NOT exist yet
  if (requestedNumber !== null && !matchedAssignment) {
    const existingList =
      db.assignments.length > 0
        ? db.assignments.map((a, idx) => `${idx + 1}. **${a.title}** (${classMap.get(a.classId)?.name || 'Class'})`).join('\n')
        : '_No assignments have been created yet._';
    return {
      answer: `I could not find **Assignment ${requestedNumber}** in the current database.\n\n**Existing Assignments (${db.assignments.length}):**\n${existingList}\n\nCreate **Assignment ${requestedNumber}** in the **Assignments** tab with your desired marking instants (e.g., Idea, Approach, Execution, Presentation) and I will track every student's completion live.`,
      intent: 'ASSIGNMENT_NOT_FOUND',
      poweredBy: 'TeamIn Academic Engine',
    };
  }

  // Detect matching instant against matched assignment OR all assignments' instants
  const candidateInstants = matchedAssignment
    ? matchedAssignment.instants
    : db.assignments.flatMap((a) => a.instants || []);
  const matchedInstant = findMatchingInstant(query, candidateInstants);

  // 1. INTENT: INCOMPLETE / NOT YET COMPLETED INSTANT (e.g. "who all are not yet completely presentation in assignment3")
  if (isNegativeCompletionQuery && !isSubmissionQuery) {
    // Case A: Matched Assignment + Optional Matched Instant
    if (matchedAssignment) {
      const cls = classMap.get(matchedAssignment.classId);
      const evalMap = new Map(
        db.evaluations
          .filter((e) => e.assignmentId === matchedAssignment.id)
          .map((e) => [e.studentId, e])
      );

      let targetStudents = allStudents.filter((s) => s.classId === matchedAssignment.classId);
      if (matchedTeam) {
        targetStudents = targetStudents.filter((s) => s.teamId === matchedTeam.id);
      }

      // Check if query mentions an instant name that doesn't exist on this assignment
      const mentionsPresentationWord = /\b(presentation|idea|approach|execution|excution|viva|report|demo)\b/i.test(qNorm);
      if (!matchedInstant && mentionsPresentationWord) {
        const availableNames = matchedAssignment.instants.map((i) => `\`${i.name}\``).join(', ');
        return {
          answer: `**${matchedAssignment.title}** (${cls?.name || 'Class'}) does not have a marking instant matching your keyword.\n\nAvailable marking instants in **${matchedAssignment.title}**: ${availableNames || 'None configured'}.`,
          intent: 'INSTANT_NOT_IN_ASSIGNMENT',
          matchedAssignment: matchedAssignment.title,
          poweredBy: 'TeamIn Academic Engine',
        };
      }

      const incompleteRows = [];
      let completedTargetCount = 0;

      for (const student of targetStudents) {
        const ev = evalMap.get(student.id);
        const evalRes = computeStudentAssignmentEvaluation(matchedAssignment, ev);
        const team = student.teamId ? teamMap.get(student.teamId) : null;

        if (matchedInstant) {
          const item = evalRes.breakdown.find((b) => b.instantId === matchedInstant.id);
          const isDone = Boolean(item && item.completed);
          if (!isDone) {
            const doneList = evalRes.breakdown.filter((b) => b.completed).map((b) => b.instantName);
            incompleteRows.push({
              roll: student.roll || student.username,
              studentName: student.name,
              teamName: team?.name || 'Unassigned',
              className: cls?.name || 'Unknown Class',
              score: `${evalRes.weightedTotal} / 100`,
              status: `Pending: ${matchedInstant.name}`,
              details: doneList.length > 0 ? `Completed: ${doneList.join(', ')}` : 'None completed yet',
            });
          } else {
            completedTargetCount += 1;
          }
        } else {
          // No specific instant named -> show anyone missing ANY instant
          const missingInstants = evalRes.breakdown.filter((b) => !b.completed).map((b) => b.instantName);
          if (missingInstants.length > 0) {
            incompleteRows.push({
              roll: student.roll || student.username,
              studentName: student.name,
              teamName: team?.name || 'Unassigned',
              className: cls?.name || 'Unknown Class',
              score: `${evalRes.weightedTotal} / 100`,
              status: `${missingInstants.length} Instant(s) Pending`,
              details: `Pending: ${missingInstants.join(', ')}`,
            });
          } else {
            completedTargetCount += 1;
          }
        }
      }

      const targetLabel = matchedInstant ? `**${matchedInstant.name}**` : 'all marking instants';
      const byTeamCounts = new Map();
      incompleteRows.forEach((r) => {
        byTeamCounts.set(r.teamName, (byTeamCounts.get(r.teamName) || 0) + 1);
      });
      const teamSummaryStr = Array.from(byTeamCounts.entries())
        .map(([tName, cnt]) => `- **${tName}**: ${cnt} student(s) remaining`)
        .join('\n');

      const headline =
        incompleteRows.length === 0
          ? `All **${targetStudents.length}** students in **${cls?.name || 'the class'}** have already completed ${targetLabel} for **${matchedAssignment.title}**.`
          : `**${incompleteRows.length} of ${targetStudents.length}** students in **${cls?.name || 'the class'}** have **not yet completed ${targetLabel}** in **${matchedAssignment.title}** (${completedTargetCount} completed).\n\n**Pending Breakdown by Team:**\n${teamSummaryStr}`;

      return {
        answer: headline,
        intent: 'INCOMPLETE_INSTANT',
        matchedAssignment: matchedAssignment.title,
        matchedInstant: matchedInstant?.name,
        summaryStats: [
          { label: 'Not Yet Completed', value: incompleteRows.length, tone: incompleteRows.length > 0 ? 'danger' : 'success' },
          { label: 'Completed', value: completedTargetCount, tone: 'success' },
          { label: 'Total Class Roster', value: targetStudents.length, tone: 'neutral' },
        ],
        columns: [
          { key: 'roll', label: 'Roll No' },
          { key: 'studentName', label: 'Student Name' },
          { key: 'teamName', label: 'Team Name' },
          { key: 'className', label: 'Class Name' },
          { key: 'details', label: 'Other Progress' },
          { key: 'status', label: 'Pending Status' },
        ],
        rows: incompleteRows,
        poweredBy: 'TeamIn Academic Engine',
      };
    }

    // Case B: Matched an Instant across assignments (no specific assignment specified)
    if (matchedInstant && db.assignments.length > 0) {
      const relevantAssignments = db.assignments.filter((a) =>
        a.instants.some((i) => normalizeText(i.name) === normalizeText(matchedInstant.name))
      );
      const rows = [];
      for (const a of relevantAssignments) {
        const cls = classMap.get(a.classId);
        const evalMap = new Map(
          db.evaluations.filter((e) => e.assignmentId === a.id).map((e) => [e.studentId, e])
        );
        const studentsInClass = allStudents.filter((s) => s.classId === a.classId);
        for (const s of studentsInClass) {
          const ev = evalMap.get(s.id);
          const inst = a.instants.find((i) => normalizeText(i.name) === normalizeText(matchedInstant.name));
          const entry = ev?.scores?.[inst.id];
          const done = Boolean(entry && (entry.completed || (entry.marks !== null && entry.marks !== undefined)));
          if (!done) {
            rows.push({
              roll: s.roll || s.username,
              studentName: s.name,
              teamName: teamMap.get(s.teamId)?.name || 'Unassigned',
              className: cls?.name || 'Class',
              details: a.title,
              status: `Pending: ${inst.name}`,
            });
          }
        }
      }

      return {
        answer: `Found **${rows.length}** pending **${matchedInstant.name}** evaluations across **${relevantAssignments.length}** assignment(s). Tip: Specify an assignment name (e.g., *"${db.assignments[0]?.title}"*) to focus on a single assignment.`,
        intent: 'INCOMPLETE_INSTANT_MULTI',
        matchedInstant: matchedInstant.name,
        columns: [
          { key: 'roll', label: 'Roll No' },
          { key: 'studentName', label: 'Student Name' },
          { key: 'teamName', label: 'Team Name' },
          { key: 'details', label: 'Assignment' },
          { key: 'status', label: 'Status' },
        ],
        rows,
        poweredBy: 'TeamIn Academic Engine',
      };
    }
  }

  // 2. INTENT: MISSING OR COMPLETED SUBMISSIONS
  if (isSubmissionQuery && matchedAssignment) {
    const cls = classMap.get(matchedAssignment.classId);
    const classTeams = db.teams.filter((t) => t.classId === matchedAssignment.classId);
    const asgnSubs = db.submissions.filter((s) => s.assignmentId === matchedAssignment.id);

    const rows = classTeams.map((team) => {
      const teamSubs = asgnSubs.filter((s) => s.teamId === team.id);
      const countFiles = teamSubs.reduce((acc, s) => acc + (s.attachments?.length || 0), 0);
      return {
        teamName: team.name,
        className: cls?.name || 'Class',
        score: `${teamSubs.length} Submission(s)`,
        details: `${countFiles} File(s) in Cloud Vault`,
        status: teamSubs.length > 0 ? 'Submitted' : 'No Submission Yet',
      };
    });

    const missingCount = rows.filter((r) => r.status === 'No Submission Yet').length;
    return {
      answer: `**Submission Status for ${matchedAssignment.title} (${cls?.name || 'Class'}):**\n\n- **${classTeams.length - missingCount} of ${classTeams.length}** teams have submitted deliverables.\n- **${missingCount}** team(s) have not submitted yet.`,
      intent: 'SUBMISSION_STATUS',
      matchedAssignment: matchedAssignment.title,
      summaryStats: [
        { label: 'Teams Submitted', value: classTeams.length - missingCount, tone: 'success' },
        { label: 'Missing Submissions', value: missingCount, tone: missingCount > 0 ? 'danger' : 'success' },
      ],
      columns: [
        { key: 'teamName', label: 'Team Name' },
        { key: 'className', label: 'Class Name' },
        { key: 'score', label: 'Submissions' },
        { key: 'details', label: 'Attachments' },
        { key: 'status', label: 'Status' },
      ],
      rows,
      poweredBy: 'TeamIn Academic Engine',
    };
  }

  // 3. INTENT: COMPLETED INSTANT LIST
  if (isPositiveCompletionQuery && matchedAssignment) {
    const cls = classMap.get(matchedAssignment.classId);
    const evalMap = new Map(
      db.evaluations.filter((e) => e.assignmentId === matchedAssignment.id).map((e) => [e.studentId, e])
    );
    const targetStudents = allStudents.filter((s) => s.classId === matchedAssignment.classId);
    const completedRows = [];

    for (const s of targetStudents) {
      const ev = evalMap.get(s.id);
      const res = computeStudentAssignmentEvaluation(matchedAssignment, ev);
      const ok = matchedInstant
        ? Boolean(res.breakdown.find((b) => b.instantId === matchedInstant.id && b.completed))
        : res.status === 'completed';

      if (ok) {
        const instItem = matchedInstant
          ? res.breakdown.find((b) => b.instantId === matchedInstant.id)
          : null;
        completedRows.push({
          roll: s.roll || s.username,
          studentName: s.name,
          teamName: teamMap.get(s.teamId)?.name || 'Unassigned',
          className: cls?.name || 'Class',
          score: instItem
            ? `${instItem.marks ?? 0}/${instItem.maxMarks} (${instItem.weightedScore}/${instItem.weightage}%)`
            : `${res.weightedTotal} / 100`,
          status: 'Completed',
        });
      }
    }

    return {
      answer: `**${completedRows.length} of ${targetStudents.length}** students have completed **${matchedInstant ? matchedInstant.name : 'all marking instants'}** in **${matchedAssignment.title}**.`,
      intent: 'COMPLETED_INSTANT',
      matchedAssignment: matchedAssignment.title,
      matchedInstant: matchedInstant?.name,
      columns: [
        { key: 'roll', label: 'Roll No' },
        { key: 'studentName', label: 'Student Name' },
        { key: 'teamName', label: 'Team Name' },
        { key: 'score', label: 'Marks' },
        { key: 'status', label: 'Status' },
      ],
      rows: completedRows,
      poweredBy: 'TeamIn Academic Engine',
    };
  }

  // 4. INTENT: SPECIFIC STUDENT MARKS LOOKUP
  if (matchedStudent) {
    const team = matchedStudent.teamId ? teamMap.get(matchedStudent.teamId) : null;
    const cls = classMap.get(matchedStudent.classId);
    const studentAssignments = db.assignments.filter((a) => a.classId === matchedStudent.classId);
    let cumulative = 0;

    const rows = studentAssignments.map((a) => {
      const ev = db.evaluations.find((e) => e.assignmentId === a.id && e.studentId === matchedStudent.id);
      const res = computeStudentAssignmentEvaluation(a, ev);
      cumulative += res.weightedTotal;
      const details = res.breakdown
        .map((b) => `${b.instantName}: ${b.marks !== null ? `${b.marks}/${b.maxMarks}` : 'Pending'}`)
        .join(' | ');
      return {
        details: a.title,
        score: `${res.weightedTotal} / 100`,
        status: `${res.completedCount}/${res.totalInstants} Instants (${details})`,
      };
    });

    return {
      answer: `### Student Academic Record: ${matchedStudent.name}\n- **Roll No:** \`${matchedStudent.roll || matchedStudent.username}\`\n- **Class:** ${cls?.name || 'N/A'}\n- **Team:** ${team?.name || 'Unassigned'}\n- **Cumulative Score:** \`${round2(cumulative)} / ${studentAssignments.length * 100}\``,
      intent: 'STUDENT_DETAIL',
      columns: [
        { key: 'details', label: 'Assignment' },
        { key: 'score', label: 'Weighted Score' },
        { key: 'status', label: 'Marking Instant Breakdown' },
      ],
      rows,
      poweredBy: 'TeamIn Academic Engine',
    };
  }

  // 5. INTENT: SPECIFIC TEAM DETAILS
  if (matchedTeam && !isRankingOrTeamScoreQuery) {
    const cls = classMap.get(matchedTeam.classId);
    const members = allStudents.filter((s) => s.teamId === matchedTeam.id);
    const summary = computeTeamCumulativeSummary(matchedTeam, members, db.assignments, db.evaluations);

    let rows;
    let columns;
    if (matchedAssignment) {
      const evalRes = computeTeamAssignmentEvaluation(matchedTeam, members, matchedAssignment, db.evaluations);
      columns = [
        { key: 'roll', label: 'Roll No' },
        { key: 'studentName', label: 'Member Name' },
        { key: 'details', label: 'Instant Breakdown' },
        { key: 'score', label: 'Member Total' },
        { key: 'status', label: 'Status' },
      ];
      rows = evalRes.memberBreakdown.map((mb) => ({
        roll: mb.student.roll || mb.student.username,
        studentName: mb.student.name,
        details: mb.breakdown.map((b) => `${b.instantName}: ${b.marks ?? '-'}/${b.maxMarks}`).join(' | '),
        score: `${mb.weightedTotal} / 100`,
        status: `${mb.completedCount}/${mb.totalInstants} Done`,
      }));
      return {
        answer: `### ${matchedTeam.name} — ${matchedAssignment.title}\n**Class:** ${cls?.name || 'N/A'} | **Members:** ${members.length}\n\n- **Team Assignment Total (Sum of Members):** \`${evalRes.teamTotal} / ${evalRes.maxPossibleTeamScore}\`\n- **Mean Member Score:** \`${evalRes.averageMemberScore} / 100\``,
        intent: 'TEAM_ASSIGNMENT_DETAIL',
        columns,
        rows,
        poweredBy: 'TeamIn Academic Engine',
      };
    }

    columns = [
      { key: 'roll', label: 'Roll No' },
      { key: 'studentName', label: 'Member Name' },
      { key: 'score', label: 'Cumulative Score' },
      { key: 'status', label: 'Assignments Completed' },
    ];
    rows = members.map((m) => {
      const classAssignments = db.assignments.filter((a) => a.classId === matchedTeam.classId);
      let mTotal = 0;
      let doneAsgn = 0;
      for (const a of classAssignments) {
        const ev = db.evaluations.find((e) => e.assignmentId === a.id && e.studentId === m.id);
        const res = computeStudentAssignmentEvaluation(a, ev);
        mTotal += res.weightedTotal;
        if (res.status === 'completed') doneAsgn += 1;
      }
      return {
        roll: m.roll || m.username,
        studentName: m.name,
        score: `${round2(mTotal)} / ${classAssignments.length * 100}`,
        status: `${doneAsgn}/${classAssignments.length} Assignments`,
      };
    });

    return {
      answer: `### ${matchedTeam.name}\n**Class:** ${cls?.name || 'N/A'} | **Members:** ${members.length}\n\n- **Cumulative Team Score (Sum across all class assignments):** \`${summary.teamTotal} / ${summary.maxPossible}\``,
      intent: 'TEAM_DETAIL',
      columns,
      rows,
      poweredBy: 'TeamIn Academic Engine',
    };
  }

  // 6. INTENT: TEAM RANKINGS / SCORES (PER ASSIGNMENT OR CUMULATIVE)
  if (isRankingOrTeamScoreQuery || (matchedAssignment && !isRubricInfoQuery)) {
    const scopeAssignments = matchedAssignment
      ? [matchedAssignment]
      : matchedClass
      ? db.assignments.filter((a) => a.classId === matchedClass.id)
      : db.assignments;

    const targetTeams = matchedAssignment
      ? db.teams.filter((t) => t.classId === matchedAssignment.classId)
      : matchedClass
      ? db.teams.filter((t) => t.classId === matchedClass.id)
      : db.teams;

    const rows = targetTeams
      .map((team) => {
        const members = allStudents.filter((s) => s.teamId === team.id);
        const cls = classMap.get(team.classId);
        if (matchedAssignment) {
          const evRes = computeTeamAssignmentEvaluation(team, members, matchedAssignment, db.evaluations);
          return {
            numericScore: evRes.teamTotal,
            teamName: team.name,
            className: cls?.name || 'Class',
            score: `${evRes.teamTotal} / ${evRes.maxPossibleTeamScore}`,
            details: `${members.length} Members (Avg ${evRes.averageMemberScore}/100)`,
            status: `${evRes.completedMembersCount}/${evRes.memberCount} Fully Graded`,
          };
        }
        const cum = computeTeamCumulativeSummary(team, members, scopeAssignments, db.evaluations);
        return {
          numericScore: cum.teamTotal,
          teamName: team.name,
          className: cls?.name || 'Class',
          score: `${cum.teamTotal} / ${cum.maxPossible}`,
          details: `${members.length} Members across ${cum.assignmentsCount} Assignment(s)`,
          status: `${cum.fullyCompletedAssignments}/${cum.assignmentsCount} Assignments Completed`,
        };
      })
      .sort((a, b) => b.numericScore - a.numericScore);

    return {
      answer: matchedAssignment
        ? `### Team Totals for ${matchedAssignment.title}\nRanked by **Sum of Member Marks** (total weightage = 100% per member):`
        : `### Cumulative Team Standings${matchedClass ? ` — ${matchedClass.name}` : ''}\nEach Team Total equals the sum of all team members' weighted assignment scores:`,
      intent: 'TEAM_RANKINGS',
      matchedAssignment: matchedAssignment?.title,
      columns: [
        { key: 'teamName', label: 'Team Name' },
        { key: 'className', label: 'Class Name' },
        { key: 'details', label: 'Roster & Average' },
        { key: 'score', label: 'Team Total (Sum)' },
        { key: 'status', label: 'Completion' },
      ],
      rows,
      poweredBy: 'TeamIn Academic Engine',
    };
  }

  // 7. INTENT: ASSIGNMENT RUBRICS / MARKING INSTANTS / WEIGHTAGES
  if (isRubricInfoQuery || (matchedClass && db.assignments.some((a) => a.classId === matchedClass.id))) {
    const scopeAsgns = matchedAssignment
      ? [matchedAssignment]
      : matchedClass
      ? db.assignments.filter((a) => a.classId === matchedClass.id)
      : db.assignments;

    const rows = [];
    for (const a of scopeAsgns) {
      const cls = classMap.get(a.classId);
      for (const inst of a.instants || []) {
        rows.push({
          className: cls?.name || 'Class',
          details: a.title,
          teamName: inst.name,
          score: `${inst.maxMarks} Marks`,
          status: `${inst.weightage}% Weightage`,
        });
      }
    }

    return {
      answer: `Found **${scopeAsgns.length}** assignment(s) with **${rows.length}** total marking instants configured.`,
      intent: 'RUBRIC_INFO',
      columns: [
        { key: 'className', label: 'Class' },
        { key: 'details', label: 'Assignment' },
        { key: 'teamName', label: 'Marking Instant' },
        { key: 'score', label: 'Max Marks' },
        { key: 'status', label: 'Weightage' },
      ],
      rows,
      poweredBy: 'TeamIn Academic Engine',
    };
  }

  // 8. FALLBACK / OVERALL SUMMARY (+ Optional Gemini Synthesis if GEMINI_API_KEY configured)
  const deterministicLines = db.teams.map((t) => {
    const members = allStudents.filter((s) => s.teamId === t.id);
    const cls = classMap.get(t.classId);
    const cum = computeTeamCumulativeSummary(t, members, db.assignments, db.evaluations);
    return `- **${t.name}** (*${cls?.name || 'Class'}*): ${members.length} members | Team Score: \`${cum.teamTotal}/${cum.maxPossible}\``;
  });

  const baseAnswer = `### TeamIn Institutional Summary\n- **Classes:** ${db.classes.length} | **Teams:** ${db.teams.length} | **Students:** ${allStudents.length} | **Assignments:** ${db.assignments.length}\n\n${deterministicLines.join('\n')}\n\n**Ask specific questions such as:**\n- *"Who all have not yet completed Presentation in Assignment 3?"*\n- *"Which teams have not submitted Assignment 1?"*\n- *"Show team totals for Assignment 2"*`;

  const llmReply = await tryGeminiSynthesis({
    query,
    scopedSummaryText: buildCompactContextForLlm(db, requester),
    deterministicAnswer: baseAnswer,
  });

  if (llmReply) {
    return {
      answer: llmReply,
      intent: 'AI_SYNTHESIS',
      poweredBy: 'TeamIn AI (Gemini + Live DB)',
    };
  }

  return {
    answer: baseAnswer,
    intent: 'SYSTEM_OVERVIEW',
    columns: [
      { key: 'teamName', label: 'Team Name' },
      { key: 'className', label: 'Class Name' },
      { key: 'details', label: 'Members' },
      { key: 'score', label: 'Cumulative Team Total' },
    ],
    rows: db.teams.map((t) => {
      const members = allStudents.filter((s) => s.teamId === t.id);
      const cls = classMap.get(t.classId);
      const cum = computeTeamCumulativeSummary(t, members, db.assignments, db.evaluations);
      return {
        teamName: t.name,
        className: cls?.name || 'Class',
        details: `${members.length} Student(s)`,
        score: `${cum.teamTotal} / ${cum.maxPossible}`,
      };
    }),
    poweredBy: 'TeamIn Academic Engine',
  };
}
