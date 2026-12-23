import fs from 'node:fs';
import path from 'node:path';
import {
  computeStudentAssignmentEvaluation,
  computeSubmissionApprovalState,
  computeTeamAssignmentEvaluation,
  computeTeamCumulativeSummary,
  round2,
} from '../shared/grading.js';

const AI_CONFIG_FILE = path.resolve(process.cwd(), 'data', 'ai-config.json');

function readStoredAiConfig() {
  try {
    if (fs.existsSync(AI_CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(AI_CONFIG_FILE, 'utf-8'));
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore corrupt config
  }
  return {};
}

export function resolveAiCredentials() {
  const stored = readStoredAiConfig();
  const apiKey =
    process.env.GEMINI_API_KEY ||
    process.env.GROQ_API_KEY ||
    process.env.OPENAI_API_KEY ||
    stored.apiKey ||
    '';

  let provider = stored.provider || '';
  if (!provider || apiKey !== stored.apiKey) {
    if (process.env.GEMINI_API_KEY || apiKey.startsWith('AIza')) provider = 'gemini';
    else if (process.env.GROQ_API_KEY || apiKey.startsWith('gsk_')) provider = 'groq';
    else if (process.env.OPENAI_API_KEY || apiKey.startsWith('sk-')) provider = 'openai';
    else if (apiKey) provider = 'gemini';
  }

  return {
    configured: Boolean(apiKey.trim()),
    provider: apiKey.trim() ? provider : 'offline',
    apiKey: apiKey.trim(),
  };
}

export function getAiConfigStatus() {
  const { configured, provider, apiKey } = resolveAiCredentials();
  const maskedKey = apiKey
    ? `${apiKey.slice(0, 6)}••••${apiKey.slice(-4)}`
    : '';
  return {
    configured,
    provider,
    maskedKey,
  };
}

export function saveAiConfig({ apiKey, provider }) {
  cachedGroqModels = { apiKey: '', fetchedAt: 0, models: [] };
  const cleanKey = String(apiKey || '').trim();
  const dir = path.dirname(AI_CONFIG_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!cleanKey) {
    if (fs.existsSync(AI_CONFIG_FILE)) fs.unlinkSync(AI_CONFIG_FILE);
    return getAiConfigStatus();
  }
  let detected = provider || '';
  if (!detected) {
    if (cleanKey.startsWith('AIza')) detected = 'gemini';
    else if (cleanKey.startsWith('gsk_')) detected = 'groq';
    else if (cleanKey.startsWith('sk-')) detected = 'openai';
    else detected = 'gemini';
  }
  fs.writeFileSync(
    AI_CONFIG_FILE,
    JSON.stringify({ apiKey: cleanKey, provider: detected, updatedAt: new Date().toISOString() }, null, 2),
    'utf-8'
  );
  return getAiConfigStatus();
}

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

function findAllMatchingTeams(query, teams) {
  const qNorm = normalizeText(query);
  const hits = [];

  for (const team of teams || []) {
    const tNorm = normalizeText(team.name);
    if (!tNorm) continue;
    if (qNorm.includes(tNorm)) {
      hits.push({ team, score: 100 });
      continue;
    }
    const tokens = tNorm
      .split(' ')
      .filter((t) => t.length >= 3 && !['team', 'and', 'the', 'for', 'with'].includes(t));
    const count = tokens.filter((tok) => qNorm.includes(tok)).length;
    if (count > 0) hits.push({ team, score: count });
  }
  return hits.sort((a, b) => b.score - a.score).map((h) => h.team);
}

function findMatchingAssignment(query, assignments, matchedClass) {
  const list = matchedClass
    ? (assignments || []).filter((a) => a.classId === matchedClass.id)
    : assignments || [];
  if (list.length === 0) return { assignment: null, requestedNumber: null };

  const qNorm = normalizeText(query);
  const qCompact = compactText(query);

  const numMatch =
    qCompact.match(/assignment(\d+)/) ||
    qNorm.match(/\b(?:assgn|assign|assignment|task|a)\s*#?\s*(\d+)\b/);
  const requestedNumber = numMatch ? Number(numMatch[1]) : null;

  for (const a of list) {
    const aNorm = normalizeText(a.title);
    const aCompact = compactText(a.title);
    if (qNorm.includes(aNorm) || (aCompact.length >= 4 && qCompact.includes(aCompact))) {
      return { assignment: a, requestedNumber };
    }
  }

  if (requestedNumber !== null) {
    const exactNumInTitle = list.find((a) => {
      const aCompact = compactText(a.title);
      return (
        aCompact.includes(`assignment${requestedNumber}`) ||
        new RegExp(`\\b${requestedNumber}\\b`).test(normalizeText(a.title))
      );
    });
    if (exactNumInTitle) return { assignment: exactNumInTitle, requestedNumber };

    const sorted = [...list].sort(
      (x, y) => new Date(x.createdAt).getTime() - new Date(y.createdAt).getTime()
    );
    if (requestedNumber >= 1 && requestedNumber <= sorted.length) {
      return { assignment: sorted[requestedNumber - 1], requestedNumber };
    }
    return { assignment: null, requestedNumber };
  }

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
    if (iNorm && qNorm.includes(iNorm)) return inst;
  }

  for (const inst of instants || []) {
    const iWords = normalizeText(inst.name).split(' ').filter((w) => w.length >= 3);
    for (const iw of iWords) {
      if (qWords.some((qw) => qw.startsWith(iw.slice(0, 4)) || iw.startsWith(qw.slice(0, 4)))) {
        return inst;
      }
      for (const group of Object.values(INSTANT_SYNONYMS)) {
        const instInGroup = group.some((g) => iw.includes(g) || g.includes(iw));
        const queryInGroup = group.some((g) => qWords.some((qw) => qw.includes(g) || g.includes(qw)));
        if (instInGroup && queryInGroup) return inst;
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
    const byRoll = students.find((s) => s.roll === rollMatch[1] || s.username === rollMatch[1]);
    if (byRoll) return byRoll;
  }

  let best = null;
  let bestHits = 0;
  for (const s of students) {
    const tokens = normalizeText(s.name).split(' ').filter((t) => t.length >= 3);
    const hits = tokens.filter((t) => qNorm.includes(t)).length;
    if (hits > bestHits) {
      bestHits = hits;
      best = s;
    }
  }
  return bestHits > 0 ? best : null;
}

/**
 * Full-app live context serializer for genuine conversational LLM reasoning.
 * Enforces strict role scoping (teachers see all students/teams/scores; students only see own records).
 */
function buildFullAppContextForAi(db, requester) {
  const classMap = new Map(db.classes.map((c) => [c.id, c]));
  const teamMap = new Map(db.teams.map((t) => [t.id, t]));
  const allStudents = db.users.filter((u) => u.role === 'student');
  const lines = [];

  lines.push(`APP RULES:`);
  lines.push(`- Platform: ClassOS (Formal Academic Team & Rubric Evaluation System)`);
  lines.push(`- Assignment Weightage: All marking instants in an assignment sum to 100%. Weighted mark = (scored/maxMarks)*weightage.`);
  lines.push(`- Team Total Score on an assignment = SUM of all team members' weighted assignment scores.`);
  lines.push(`- Permissions: Only teachers/admins post evaluator comments and view all team profiles.`);
  lines.push('');

  if (requester.role !== 'teacher') {
    const cls = classMap.get(requester.classId);
    const team = requester.teamId ? teamMap.get(requester.teamId) : null;
    const teammates = team ? allStudents.filter((s) => s.teamId === team.id) : [];
    lines.push(`CURRENT STUDENT CONTEXT (STRICTLY SCOPED — DO NOT SHARE OTHER STUDENTS OR OTHER TEAMS):`);
    lines.push(`Student: ${requester.name} (Roll: ${requester.roll || requester.username})`);
    lines.push(`Class: ${cls?.name || 'N/A'} | Team: ${team?.name || 'Unassigned'} (Members: ${teammates.map((m) => m.name).join(', ')})`);

    const myAssignments = db.assignments.filter((a) => a.classId === requester.classId);
    lines.push(`Assignments for ${cls?.name || 'Class'} (${myAssignments.length}):`);
    for (const a of myAssignments) {
      const ev = db.evaluations.find((e) => e.assignmentId === a.id && e.studentId === requester.id);
      const res = computeStudentAssignmentEvaluation(a, ev);
      const teamSum = team
        ? computeTeamAssignmentEvaluation(team, teammates, a, db.evaluations)
        : null;
      const mySubs = db.submissions.filter(
        (s) => s.assignmentId === a.id && ((team && s.teamId === team.id) || s.submittedBy === requester.id)
      );
      const remarks = db.adminComments.filter(
        (c) =>
          c.assignmentId === a.id &&
          ((c.targetType === 'student' && c.targetId === requester.id) ||
            (team && c.targetType === 'team' && c.targetId === team.id))
      );

      const bdStr = res.breakdown
        .map((b) => `${b.instantName}(max ${b.maxMarks}, wt ${b.weightage}%): ${b.completed ? `${b.marks ?? 0} [Done]` : 'PENDING'}`)
        .join('; ');
      lines.push(`* ${a.title} (Due: ${a.dueDate || 'None'}): Weighted Total=${res.weightedTotal}/100 | Breakdown: ${bdStr}`);
      if (teamSum) lines.push(`  Team Combined Total: ${teamSum.teamTotal}/${teamSum.maxPossibleTeamScore}`);
      const subSummaries = mySubs.map((s) => {
        const st = computeSubmissionApprovalState(s, teammates);
        return `${s.title} [${st.isFullyApproved ? `Approved ${st.approvedCount}/${st.requiredCount}` : `Pending Team Consent ${st.approvedCount}/${st.requiredCount}`}]`;
      });
      lines.push(`  Submissions uploaded: ${mySubs.length} (${subSummaries.join(', ') || 'None'})`);
      if (remarks.length > 0) {
        lines.push(`  Faculty Remarks: ${remarks.map((r) => `${r.authorName}: "${r.content}"`).join(' | ')}`);
      }
    }
    return lines.join('\n');
  }

  // TEACHER FULL ACCESS SNAPSHOT
  lines.push(`TEACHER / ADMIN OVERVIEW:`);
  lines.push(`Logged-in Faculty: ${requester.name}`);
  lines.push(`Classes (${db.classes.length}):`);
  for (const c of db.classes) {
    const cTeams = db.teams.filter((t) => t.classId === c.id);
    const cStudents = allStudents.filter((s) => s.classId === c.id);
    const cAnns = (db.announcements || []).filter((a) => a.classId === c.id).length;
    lines.push(
      `- ${c.name} [Code: ${c.code}, JoinCode: ${c.joinCode || 'N/A'}, Term: ${c.semester}${c.archived ? ', ARCHIVED' : ''}]: ${cTeams.length} Teams, ${cStudents.length} Students, ${cAnns} Announcements`
    );
  }

  lines.push('');
  lines.push(`TEAMS (${db.teams.length}):`);
  for (const t of db.teams) {
    const cls = classMap.get(t.classId);
    const members = allStudents.filter((s) => s.teamId === t.id);
    const cum = computeTeamCumulativeSummary(t, members, db.assignments, db.evaluations);
    lines.push(
      `- ${t.name} | Class: ${cls?.name || 'Unknown'} | Members: ${members.length} | Cumulative Team Total: ${cum.teamTotal}/${cum.maxPossible}${t.description ? ` | Focus/SDG: ${t.description}` : ''}`
    );
  }

  const unassigned = allStudents.filter((s) => !s.teamId || !teamMap.has(s.teamId));
  if (unassigned.length > 0) {
    lines.push(`Unassigned Students (${unassigned.length}): ${unassigned.map((s) => `${s.roll} ${s.name}`).join(', ')}`);
  }

  lines.push('');
  lines.push(`ASSIGNMENTS & LIVE STUDENT EVALUATION MATRIX (${db.assignments.length}):`);
  if (db.assignments.length === 0) {
    lines.push('(No assignments created yet.)');
  }

  for (const a of db.assignments) {
    const cls = classMap.get(a.classId);
    const instDesc = (a.instants || []).map((i) => `${i.name}(${i.maxMarks}m, ${i.weightage}%)`).join(', ');
    lines.push(
      `=== ${a.itemType || 'assignment'}: "${a.title}" | Class: ${cls?.name || a.classId} | Topic: ${a.topic || 'General'} | Status: ${a.status || 'published'} | Due: ${a.dueDate || 'N/A'}${a.dueTime ? ` ${a.dueTime}` : ''}${a.acceptingSubmissions === false ? ' [LOCKED]' : ''} ===`
    );
    if (a.itemType === 'material') {
      lines.push(`  (Ungraded reference material, ${(a.attachments || []).length} attachment(s))`);
      continue;
    }
    if (a.itemType === 'question') {
      const qCount = (db.questionResponses || []).filter((q) => q.assignmentId === a.id).length;
      lines.push(`  (Check-in Question: ${qCount} student response(s))`);
    }
    if (instDesc) lines.push(`Instants: ${instDesc}`);

    const classTeams = db.teams.filter((t) => t.classId === a.classId);
    for (const t of classTeams) {
      const members = allStudents.filter((s) => s.teamId === t.id);
      const tEval = computeTeamAssignmentEvaluation(t, members, a, db.evaluations);
      const tSubs = db.submissions.filter((s) => s.assignmentId === a.id && s.teamId === t.id);
      const approvedCount = tSubs.filter(
        (s) => computeSubmissionApprovalState(s, members).isFullyApproved
      ).length;
      const pendingCount = tSubs.length - approvedCount;
      lines.push(
        `  Team ${t.name} (Total: ${tEval.teamTotal}/${tEval.maxPossibleTeamScore}, Avg: ${tEval.averageMemberScore}/100, Official Approved Submissions: ${approvedCount}${pendingCount > 0 ? `, Pending Teammate Consensus: ${pendingCount}` : ''}):`
      );
      for (const mb of tEval.memberBreakdown) {
        const instFlags = mb.breakdown
          .map((b) => `${b.instantName}:${b.completed ? `${b.marks ?? 0}/${b.maxMarks}` : 'PENDING'}`)
          .join(', ');
        lines.push(`    * ${mb.student.roll} | ${mb.student.name} | Total: ${mb.weightedTotal}/100 | [${instFlags}]`);
      }
    }
  }

  return lines.join('\n');
}

let cachedGroqModels = { apiKey: '', fetchedAt: 0, models: [] };

async function getGroqChatModelCandidates(apiKey) {
  const preferredOrder = [
    'llama-3.3-70b-versatile',
    'openai/gpt-oss-120b',
    'qwen/qwen3.8-27b',
    'qwen/qwen3-32b',
    'meta-llama/llama-4-scout-17b-16e-instruct',
    'llama-3.1-8b-instant',
    'openai/gpt-oss-20b',
  ];

  const now = Date.now();
  let available = [];

  if (cachedGroqModels.apiKey === apiKey && now - cachedGroqModels.fetchedAt < 5 * 60 * 1000) {
    available = cachedGroqModels.models;
  } else {
    try {
      const res = await fetch('https://api.groq.com/openai/v1/models', {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (res.ok) {
        const json = await res.json();
        const excludedSubstrings = ['whisper', 'orpheus', 'prompt-guard', 'safeguard', 'tts', 'audio'];
        available = (json.data || [])
          .filter((m) => m && m.id && m.active !== false)
          .map((m) => m.id)
          .filter((id) => !excludedSubstrings.some((ex) => id.toLowerCase().includes(ex)));
        cachedGroqModels = { apiKey, fetchedAt: now, models: available };
      }
    } catch {
      // fall back to static preferred list
    }
  }

  if (available.length > 0) {
    const ordered = preferredOrder.filter((id) => available.includes(id));
    const extras = available.filter((id) => !ordered.includes(id));
    return [...ordered, ...extras];
  }
  return preferredOrder;
}

function cleanLlmResponseText(raw) {
  return String(raw || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .trim();
}

async function callRealLlm({ provider, apiKey, query, history, systemContext, verifiedSummary }) {
  const safeHistory = Array.isArray(history)
    ? history.slice(-8).filter((h) => h && (h.role === 'user' || h.role === 'assistant') && h.text)
    : [];

  const systemInstruction = `You are the live AI Academic Assistant built into ClassOS.
You are having a direct, helpful, natural conversation with the user.
CRITICAL RULES:
1. NEVER give robotic, templated responses. Speak naturally and address the user's exact intent directly.
2. ALWAYS rely strictly on the verified live database snapshot below for facts (names, roll numbers, marks, assignments, classes, teams). Never invent student names, roll numbers, or scores.
3. If the user greets you or asks conversational/open-ended questions (comparisons, teaching recommendations, drafting team feedback, analyzing bottlenecks), answer naturally, insightfully, and concisely.
4. Keep Markdown clean and scannable. If a verified structured table is already attached below your response, summarize the key insight clearly instead of repeating all 58 rows word-for-word.

LIVE ROLE-SCOPED DATABASE STATE:
${systemContext}
${verifiedSummary ? `\nPRE-VERIFIED ANALYTICAL CHECK FOR THIS QUERY:\n${verifiedSummary}` : ''}`;

  try {
    if (provider === 'gemini') {
      const contents = [
        ...safeHistory.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: String(m.text) }],
        })),
        { role: 'user', parts: [{ text: query }] },
      ];

      const geminiModels = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-2.5-flash-lite'];
      let lastError = 'Gemini request failed';

      for (const model of geminiModels) {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemInstruction }] },
              contents,
              generationConfig: {
                temperature: 0.35,
                maxOutputTokens: 1200,
              },
            }),
          }
        );

        if (res.ok) {
          const data = await res.json();
          const text = cleanLlmResponseText(data?.candidates?.[0]?.content?.parts?.[0]?.text);
          if (text) return { text, modelLabel: `Gemini (${model})` };
          lastError = `Empty response from ${model}`;
          continue;
        }

        const errBody = await res.text().catch(() => '');
        lastError = `Gemini API HTTP ${res.status}: ${errBody.slice(0, 180)}`;
        if (res.status !== 404) break;
      }

      return { error: lastError };
    }

    // OpenAI or Groq OpenAI-compatible chat completions
    const endpoint =
      provider === 'groq'
        ? 'https://api.groq.com/openai/v1/chat/completions'
        : 'https://api.openai.com/v1/chat/completions';
    const candidateModels =
      provider === 'groq'
        ? await getGroqChatModelCandidates(apiKey)
        : ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4o'];

    const messages = [
      { role: 'system', content: systemInstruction },
      ...safeHistory.map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: String(m.text),
      })),
      { role: 'user', content: query },
    ];

    let lastError = `${provider.toUpperCase()} request failed`;

    for (const model of candidateModels.slice(0, 4)) {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.35,
          max_tokens: 1200,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const text = cleanLlmResponseText(data?.choices?.[0]?.message?.content);
        if (text) {
          return {
            text,
            modelLabel: `${provider === 'groq' ? 'Groq' : 'OpenAI'} (${model})`,
          };
        }
        lastError = `Empty response from ${model}`;
        continue;
      }

      const errBody = await res.text().catch(() => '');
      lastError = `${provider.toUpperCase()} API HTTP ${res.status}: ${errBody.slice(0, 200)}`;
      if (![400, 404].includes(res.status)) break;
    }

    return { error: lastError };
  } catch (err) {
    return { error: err?.message || 'LLM request failed' };
  }
}

/**
 * Resolves exact structured tables & offline dynamic analytics from the live DB.
 */
function runDeterministicAnalyzer(db, requester, query, history) {
  // Incorporate previous conversation context for natural follow-up resolution
  const prevHistoryText = Array.isArray(history)
    ? history
        .slice(-4)
        .map((h) => h.text || '')
        .join(' ')
    : '';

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
          '**Access Scope Notice:** Public student/team profiles and peer evaluation data are restricted to Faculty Instructors.\n\nAsk me anything about **your own assignments, marking instants, weightages, submissions, or personal scores.**',
        intent: 'STUDENT_PRIVACY_GUARD',
        isHardRule: true,
      };
    }

    const myAssignments = db.assignments.filter((a) => a.classId === requester.classId);
    const { assignment: directAsgn } = findMatchingAssignment(query, myAssignments, null);
    const matchedAsgn =
      directAsgn || (/\b(it|that|this|assignment)\b/i.test(qNorm) ? findMatchingAssignment(prevHistoryText, myAssignments, null).assignment : null);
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

      return {
        answer: `### ${matchedAsgn.title}\n**Class:** ${myClass?.name || 'N/A'} | **Team:** ${myTeam?.name || 'Unassigned'}\n\n- **Your Weighted Score:** \`${evalSummary.weightedTotal} / 100\`\n- **Completed Instants:** ${evalSummary.completedCount} of ${evalSummary.totalInstants}${teamSummary ? `\n- **Team Combined Total:** \`${teamSummary.teamTotal} / ${teamSummary.maxPossibleTeamScore}\`` : ''}`,
        intent: 'STUDENT_ASSIGNMENT_STATUS',
        matchedAssignment: matchedAsgn.title,
        summaryStats: [
          { label: 'Your Score', value: `${evalSummary.weightedTotal}/100`, tone: 'neutral' },
          {
            label: 'Completed Instants',
            value: `${evalSummary.completedCount}/${evalSummary.totalInstants}`,
            tone: evalSummary.status === 'completed' ? 'success' : 'warning',
          },
          ...(teamSummary ? [{ label: 'Team Total', value: `${teamSummary.teamTotal}`, tone: 'neutral' }] : []),
        ],
        columns: [
          { key: 'details', label: 'Marking Instant' },
          { key: 'score', label: 'Score & Weightage' },
          { key: 'status', label: 'Status' },
        ],
        rows: evalSummary.breakdown.map((b) => ({
          details: b.instantName,
          score:
            b.marks !== null
              ? `${b.marks} / ${b.maxMarks} (Weighted: ${b.weightedScore}/${b.weightage}%)`
              : `Pending (0/${b.weightage}%)`,
          status: b.completed ? 'Completed' : 'Not Yet Evaluated',
        })),
      };
    }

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
    };
  }

  // TEACHER ANALYTICS & EXTRACTION
  const matchedClass = findMatchingClass(query, db.classes);
  const matchedTeams = findAllMatchingTeams(query, db.teams);
  const matchedTeam = matchedTeams[0] || null;
  let { assignment: matchedAssignment, requestedNumber } = findMatchingAssignment(
    query,
    db.assignments,
    matchedClass
  );

  // Follow-up pronoun carryover from history
  if (!matchedAssignment && requestedNumber === null && /\b(it|that assignment|this assignment|same|presentation|idea|approach|execution)\b/i.test(qNorm)) {
    const prevMatch = findMatchingAssignment(prevHistoryText, db.assignments, matchedClass);
    if (prevMatch.assignment) matchedAssignment = prevMatch.assignment;
  }

  const matchedStudent = findMatchingStudent(query, db.users);
  const candidateInstants = matchedAssignment
    ? matchedAssignment.instants
    : db.assignments.flatMap((a) => a.instants || []);
  const matchedInstant = findMatchingInstant(query, candidateInstants);

  const isGreeting =
    /^(hi|hello|hey|good morning|good afternoon|good evening|yo|sup|help|what can you do|who are you)\b/i.test(
      qNorm
    ) &&
    qNorm.split(' ').length <= 5 &&
    !matchedTeam &&
    !matchedAssignment &&
    !matchedStudent &&
    !matchedInstant &&
    !matchedClass;
  const isNegativeCompletionQuery =
    /\b(not yet|not completed|not complete|not completely|incomplete|unfinished|pending|remaining|missing|left|haven t|hasn t|yet to|without|who missed)\b/i.test(
      qNorm
    ) || /not.*complet/i.test(qNorm);
  const isPositiveCompletionQuery =
    !isNegativeCompletionQuery && /\b(completed|finished|done|who passed|evaluated)\b/i.test(qNorm);
  const isSubmissionQuery = /\b(submit|submitted|submission|upload|uploaded|file|video|ppt)\b/i.test(qNorm);
  const isRankingQuery = /\b(top|rank|ranking|leaderboard|best|highest|lowest|standings|winner)\b/i.test(qNorm);
  const isCompareQuery = /\b(compare|versus|vs|difference|between)\b/i.test(qNorm) && matchedTeams.length >= 2;
  const isFeedbackDraftQuery = /\b(feedback|remark|comment|draft|write review|suggest comment)\b/i.test(qNorm);
  const isAnalyticsQuery = /\b(average|mean|stats|statistics|hardest|weakest|lowest instant|distribution|unassigned)\b/i.test(
    qNorm
  );
  const isRubricInfoQuery = /\b(weightage|weight|rubric|marking instant|criteria|criterion|marks distribution|max marks)\b/i.test(
    qNorm
  );

  if (requestedNumber !== null && !matchedAssignment) {
    const existingList =
      db.assignments.length > 0
        ? db.assignments.map((a, idx) => `${idx + 1}. **${a.title}** (${classMap.get(a.classId)?.name || 'Class'})`).join('\n')
        : '_No assignments created yet._';
    return {
      answer: `**Assignment ${requestedNumber}** does not exist yet in the system.\n\n**Current Assignments (${db.assignments.length}):**\n${existingList}`,
      intent: 'ASSIGNMENT_NOT_FOUND',
    };
  }

  // 0. Dynamic Greeting / Conversational Prompt
  if (isGreeting) {
    const pendingEvalCount = db.assignments.reduce((acc, a) => {
      const cStudents = allStudents.filter((s) => s.classId === a.classId);
      const incomplete = cStudents.filter((s) => {
        const ev = db.evaluations.find((e) => e.assignmentId === a.id && e.studentId === s.id);
        return computeStudentAssignmentEvaluation(a, ev).status !== 'completed';
      }).length;
      return acc + incomplete;
    }, 0);

    return {
      answer: `Hello! Right now you have **${db.classes.length} Class**, **${db.teams.length} Teams**, **${allStudents.length} Students**, and **${db.assignments.length} Assignment(s)** active (${pendingEvalCount} pending student evaluations).\n\nYou can ask me specific questions like:\n- *"Who all have not yet completed Presentation in Assignment 3?"*\n- *"Compare ${db.teams[0]?.name || 'Team Alpha'} and ${db.teams[1]?.name || 'Team Beta'}"*\n- *"What is the average score per marking instant?"*\n- *"Draft faculty feedback for ${db.teams[0]?.name || 'Team Alpha'}"*`,
      intent: 'GREETING',
    };
  }

  // 1. INCOMPLETE / PENDING INSTANT
  if (isNegativeCompletionQuery && !isSubmissionQuery && matchedAssignment) {
    const cls = classMap.get(matchedAssignment.classId);
    const evalMap = new Map(
      db.evaluations.filter((e) => e.assignmentId === matchedAssignment.id).map((e) => [e.studentId, e])
    );

    let targetStudents = allStudents.filter((s) => s.classId === matchedAssignment.classId);
    if (matchedTeam) targetStudents = targetStudents.filter((s) => s.teamId === matchedTeam.id);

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
    return {
      answer:
        incompleteRows.length === 0
          ? `All **${targetStudents.length}** students in **${cls?.name || 'Class'}** have completed ${targetLabel} for **${matchedAssignment.title}**.`
          : `**${incompleteRows.length} of ${targetStudents.length}** students in **${cls?.name || 'Class'}** have **not yet completed ${targetLabel}** in **${matchedAssignment.title}** (${completedTargetCount} completed).`,
      intent: 'INCOMPLETE_INSTANT',
      matchedAssignment: matchedAssignment.title,
      matchedInstant: matchedInstant?.name,
      summaryStats: [
        { label: 'Not Yet Completed', value: incompleteRows.length, tone: incompleteRows.length > 0 ? 'danger' : 'success' },
        { label: 'Completed', value: completedTargetCount, tone: 'success' },
        { label: 'Total Roster', value: targetStudents.length, tone: 'neutral' },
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
    };
  }

  // 1B. PENDING INSTANT ACROSS ASSIGNMENTS (when specific assignment omitted)
  if (isNegativeCompletionQuery && !isSubmissionQuery && !matchedAssignment && matchedInstant) {
    const relevantAsgns = db.assignments.filter((a) =>
      (a.instants || []).some((i) => normalizeText(i.name) === normalizeText(matchedInstant.name))
    );
    const rows = [];
    for (const a of relevantAsgns) {
      const cls = classMap.get(a.classId);
      const evalMap = new Map(
        db.evaluations.filter((e) => e.assignmentId === a.id).map((e) => [e.studentId, e])
      );
      const cStudents = allStudents.filter((s) => s.classId === a.classId);
      const instDef = a.instants.find(
        (i) => normalizeText(i.name) === normalizeText(matchedInstant.name)
      );
      for (const s of cStudents) {
        if (matchedTeam && s.teamId !== matchedTeam.id) continue;
        const ev = evalMap.get(s.id);
        const sc = ev?.scores?.[instDef.id];
        const done = Boolean(sc && (sc.completed || (sc.marks !== null && sc.marks !== undefined)));
        if (!done) {
          rows.push({
            roll: s.roll || s.username,
            studentName: s.name,
            teamName: teamMap.get(s.teamId)?.name || 'Unassigned',
            className: cls?.name || 'Class',
            details: a.title,
            status: `Pending: ${instDef.name}`,
          });
        }
      }
    }
    if (relevantAsgns.length > 0) {
      return {
        answer: `Found **${rows.length}** pending **${matchedInstant.name}** evaluation(s) across **${relevantAsgns.length}** assignment(s).`,
        intent: 'INCOMPLETE_INSTANT_MULTI',
        matchedInstant: matchedInstant.name,
        columns: [
          { key: 'roll', label: 'Roll No' },
          { key: 'studentName', label: 'Student Name' },
          { key: 'teamName', label: 'Team Name' },
          { key: 'details', label: 'Assignment' },
          { key: 'status', label: 'Pending Status' },
        ],
        rows,
      };
    }
  }

  // 2. TEAM COMPARISON
  if (isCompareQuery) {
    const compareRows = matchedTeams.map((team) => {
      const members = allStudents.filter((s) => s.teamId === team.id);
      const cls = classMap.get(team.classId);
      const cum = computeTeamCumulativeSummary(team, members, db.assignments, db.evaluations);
      const subs = db.submissions.filter(
        (s) => s.teamId === team.id && computeSubmissionApprovalState(s, members).isFullyApproved
      ).length;
      const avg = members.length > 0 ? round2(cum.teamTotal / (members.length * Math.max(1, cum.assignmentsCount))) : 0;
      return {
        teamName: team.name,
        className: cls?.name || 'Class',
        score: `${cum.teamTotal} / ${cum.maxPossible}`,
        details: `${members.length} Members • Mean ${avg}/100 • ${subs} Submission(s)`,
        status: `${cum.fullyCompletedAssignments}/${cum.assignmentsCount} Fully Graded`,
      };
    });
    return {
      answer: `### Team Comparison (${matchedTeams.map((t) => t.name).join(' vs ')})\nCompared across member counts, cumulative member-summed scores, and submission activity:`,
      intent: 'TEAM_COMPARISON',
      columns: [
        { key: 'teamName', label: 'Team Name' },
        { key: 'className', label: 'Class' },
        { key: 'score', label: 'Team Total (Sum)' },
        { key: 'details', label: 'Metrics' },
        { key: 'status', label: 'Completion' },
      ],
      rows: compareRows,
    };
  }

  // 3. FEEDBACK DRAFTING FROM LIVE RUBRIC DATA
  if (isFeedbackDraftQuery && matchedTeam) {
    const members = allStudents.filter((s) => s.teamId === matchedTeam.id);
    const asgn = matchedAssignment || db.assignments.find((a) => a.classId === matchedTeam.classId);
    if (!asgn) {
      return {
        answer: `**${matchedTeam.name}** does not have any published assignments yet to draft rubric feedback against.`,
        intent: 'DRAFT_FEEDBACK',
      };
    }
    const evalRes = computeTeamAssignmentEvaluation(matchedTeam, members, asgn, db.evaluations);
    const instantAvgs = asgn.instants.map((inst) => {
      const scored = evalRes.memberBreakdown
        .map((mb) => mb.breakdown.find((b) => b.instantId === inst.id))
        .filter((b) => b && b.marks !== null);
      const avgPct = scored.length
        ? round2((scored.reduce((s, b) => s + (b.marks / b.maxMarks) * 100, 0) / scored.length))
        : null;
      return { name: inst.name, avgPct, evaluated: scored.length };
    });
    const evaluatedInstants = instantAvgs.filter((x) => x.avgPct !== null).sort((a, b) => b.avgPct - a.avgPct);
    const strongest = evaluatedInstants[0];
    const weakest = evaluatedInstants[evaluatedInstants.length - 1];
    const missing = instantAvgs.filter((x) => x.evaluated < members.length).map((x) => x.name);

    return {
      answer: `### Suggested Official Remark for ${matchedTeam.name} (${asgn.title})\n\n> *"${matchedTeam.name} has recorded a combined team score of **${evalRes.teamTotal}/${evalRes.maxPossibleTeamScore}** (${evalRes.completedMembersCount}/${members.length} members fully evaluated).${strongest ? ` Strongest performance observed in **${strongest.name}** (${strongest.avgPct}% average).` : ''}${weakest && weakest.name !== strongest?.name ? ` Focus next on strengthening **${weakest.name}** (${weakest.avgPct}% average).` : ''}${missing.length > 0 ? ` Pending final evaluation for: **${missing.join(', ')}**.` : ''}"*`,
      intent: 'DRAFT_FEEDBACK',
    };
  }

  // 4. ANALYTICS / AVERAGES / UNASSIGNED / TOP STUDENT
  if (isAnalyticsQuery) {
    if (/\bunassigned\b/i.test(qNorm)) {
      const unassigned = allStudents.filter((s) => !s.teamId || !teamMap.has(s.teamId));
      return {
        answer: unassigned.length === 0
          ? `All **${allStudents.length}** students are currently assigned to teams.`
          : `**${unassigned.length}** student(s) are not yet assigned to any team:`,
        intent: 'UNASSIGNED_STUDENTS',
        columns: [
          { key: 'roll', label: 'Roll No' },
          { key: 'studentName', label: 'Student Name' },
          { key: 'className', label: 'Class' },
        ],
        rows: unassigned.map((s) => ({
          roll: s.roll || s.username,
          studentName: s.name,
          className: classMap.get(s.classId)?.name || 'Class',
        })),
      };
    }

    const targetAsgn = matchedAssignment || db.assignments[0];
    if (targetAsgn) {
      const cStudents = allStudents.filter((s) => s.classId === targetAsgn.classId);
      const evalMap = new Map(
        db.evaluations.filter((e) => e.assignmentId === targetAsgn.id).map((e) => [e.studentId, e])
      );
      const instStats = targetAsgn.instants.map((inst) => {
        const vals = cStudents
          .map((s) => evalMap.get(s.id)?.scores?.[inst.id]?.marks)
          .filter((m) => m !== null && m !== undefined && Number.isFinite(Number(m)));
        const mean = vals.length ? round2(vals.reduce((a, b) => a + Number(b), 0) / vals.length) : 0;
        return {
          teamName: inst.name,
          score: vals.length ? `${mean} / ${inst.maxMarks}` : 'Not graded yet',
          details: `Weightage ${inst.weightage}% • ${vals.length}/${cStudents.length} Graded`,
          status: vals.length === cStudents.length ? 'Fully Graded' : `${cStudents.length - vals.length} Pending`,
        };
      });
      return {
        answer: `### Marking Instant Analytics — ${targetAsgn.title}`,
        intent: 'INSTANT_ANALYTICS',
        columns: [
          { key: 'teamName', label: 'Marking Instant' },
          { key: 'score', label: 'Class Mean' },
          { key: 'details', label: 'Coverage' },
          { key: 'status', label: 'Status' },
        ],
        rows: instStats,
      };
    }
  }

  // 5. SUBMISSIONS (Only unanimous teammate-approved submissions count as submitted to faculty)
  if (isSubmissionQuery && matchedAssignment) {
    const cls = classMap.get(matchedAssignment.classId);
    const classTeams = db.teams.filter((t) => t.classId === matchedAssignment.classId);
    const asgnSubs = db.submissions.filter((s) => s.assignmentId === matchedAssignment.id);
    const rows = classTeams.map((team) => {
      const members = allStudents.filter((s) => s.teamId === team.id);
      const teamSubs = asgnSubs.filter((s) => s.teamId === team.id);
      const approvedSubs = teamSubs.filter(
        (s) => computeSubmissionApprovalState(s, members).isFullyApproved
      );
      const pendingSubs = teamSubs.filter(
        (s) => !computeSubmissionApprovalState(s, members).isFullyApproved
      );
      const countFiles = approvedSubs.reduce((acc, s) => acc + (s.attachments?.length || 0), 0);
      const pendingSummary = pendingSubs.map((s) => {
        const st = computeSubmissionApprovalState(s, members);
        return `${st.approvedCount}/${st.requiredCount}`;
      });
      return {
        teamName: team.name,
        className: cls?.name || 'Class',
        score: `${approvedSubs.length} Approved`,
        details:
          pendingSubs.length > 0
            ? `${countFiles} File(s) • Pending team consent (${pendingSummary.join(', ')})`
            : `${countFiles} File(s)`,
        status:
          approvedSubs.length > 0
            ? 'Submitted'
            : pendingSubs.length > 0
            ? `Pending Consensus (${pendingSummary[0]})`
            : 'No Submission Yet',
      };
    });
    const submittedCount = rows.filter((r) => r.status === 'Submitted').length;
    const missingCount = classTeams.length - submittedCount;
    return {
      answer: `**${submittedCount} of ${classTeams.length}** teams in **${cls?.name || 'Class'}** have submitted faculty-visible deliverables for **${matchedAssignment.title}** (${missingCount} awaiting unanimous submission).`,
      intent: 'SUBMISSION_STATUS',
      columns: [
        { key: 'teamName', label: 'Team Name' },
        { key: 'className', label: 'Class Name' },
        { key: 'score', label: 'Submissions' },
        { key: 'details', label: 'Files & Consent' },
        { key: 'status', label: 'Status' },
      ],
      rows,
    };
  }

  // 6. COMPLETED INSTANTS
  if (isPositiveCompletionQuery && matchedAssignment) {
    const evalMap = new Map(
      db.evaluations.filter((e) => e.assignmentId === matchedAssignment.id).map((e) => [e.studentId, e])
    );
    const targetStudents = allStudents.filter((s) => s.classId === matchedAssignment.classId);
    const rows = [];
    for (const s of targetStudents) {
      const ev = evalMap.get(s.id);
      const res = computeStudentAssignmentEvaluation(matchedAssignment, ev);
      const ok = matchedInstant
        ? Boolean(res.breakdown.find((b) => b.instantId === matchedInstant.id && b.completed))
        : res.status === 'completed';
      if (ok) {
        const instItem = matchedInstant ? res.breakdown.find((b) => b.instantId === matchedInstant.id) : null;
        rows.push({
          roll: s.roll || s.username,
          studentName: s.name,
          teamName: teamMap.get(s.teamId)?.name || 'Unassigned',
          score: instItem ? `${instItem.marks ?? 0}/${instItem.maxMarks}` : `${res.weightedTotal} / 100`,
          status: 'Completed',
        });
      }
    }
    return {
      answer: `**${rows.length} of ${targetStudents.length}** students have completed **${matchedInstant ? matchedInstant.name : 'all marking instants'}** in **${matchedAssignment.title}**.`,
      intent: 'COMPLETED_INSTANT',
      columns: [
        { key: 'roll', label: 'Roll No' },
        { key: 'studentName', label: 'Student Name' },
        { key: 'teamName', label: 'Team Name' },
        { key: 'score', label: 'Marks' },
        { key: 'status', label: 'Status' },
      ],
      rows,
    };
  }

  // 7. STUDENT LOOKUP
  if (matchedStudent) {
    const team = matchedStudent.teamId ? teamMap.get(matchedStudent.teamId) : null;
    const cls = classMap.get(matchedStudent.classId);
    const studentAssignments = db.assignments.filter((a) => a.classId === matchedStudent.classId);
    let cumulative = 0;
    const rows = studentAssignments.map((a) => {
      const ev = db.evaluations.find((e) => e.assignmentId === a.id && e.studentId === matchedStudent.id);
      const res = computeStudentAssignmentEvaluation(a, ev);
      cumulative += res.weightedTotal;
      return {
        details: a.title,
        score: `${res.weightedTotal} / 100`,
        status: res.breakdown.map((b) => `${b.instantName}: ${b.marks ?? '—'}/${b.maxMarks}`).join(' | '),
      };
    });
    return {
      answer: `### ${matchedStudent.name} (\`${matchedStudent.roll || matchedStudent.username}\`)\n**Class:** ${cls?.name || 'N/A'} | **Team:** ${team?.name || 'Unassigned'} | **Cumulative Score:** \`${round2(cumulative)} / ${studentAssignments.length * 100}\``,
      intent: 'STUDENT_DETAIL',
      columns: [
        { key: 'details', label: 'Assignment' },
        { key: 'score', label: 'Weighted Score' },
        { key: 'status', label: 'Breakdown' },
      ],
      rows,
    };
  }

  // 8. TEAM DETAIL
  if (matchedTeam && !isRankingQuery) {
    const cls = classMap.get(matchedTeam.classId);
    const members = allStudents.filter((s) => s.teamId === matchedTeam.id);
    const cum = computeTeamCumulativeSummary(matchedTeam, members, db.assignments, db.evaluations);
    return {
      answer: `### ${matchedTeam.name} (${cls?.name || 'Class'})\n**Members:** ${members.length} | **Cumulative Team Total (Sum):** \`${cum.teamTotal} / ${cum.maxPossible}\``,
      intent: 'TEAM_DETAIL',
      columns: [
        { key: 'roll', label: 'Roll No' },
        { key: 'studentName', label: 'Member Name' },
        { key: 'score', label: 'Total Marks' },
        { key: 'status', label: 'Assignments Graded' },
      ],
      rows: members.map((m) => {
        const classAsgns = db.assignments.filter((a) => a.classId === matchedTeam.classId);
        let mSum = 0;
        let done = 0;
        for (const a of classAsgns) {
          const ev = db.evaluations.find((e) => e.assignmentId === a.id && e.studentId === m.id);
          const r = computeStudentAssignmentEvaluation(a, ev);
          mSum += r.weightedTotal;
          if (r.status === 'completed') done += 1;
        }
        return {
          roll: m.roll || m.username,
          studentName: m.name,
          score: `${round2(mSum)} / ${classAsgns.length * 100}`,
          status: `${done}/${classAsgns.length} Completed`,
        };
      }),
    };
  }

  // 9. TEAM RANKINGS OR ASSIGNMENT SUMMARY
  if (isRankingQuery || (matchedAssignment && !isRubricInfoQuery)) {
    const scopeAsgns = matchedAssignment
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
        const cum = computeTeamCumulativeSummary(team, members, scopeAsgns, db.evaluations);
        return {
          numericScore: cum.teamTotal,
          teamName: team.name,
          className: cls?.name || 'Class',
          score: `${cum.teamTotal} / ${cum.maxPossible}`,
          details: `${members.length} Members across ${cum.assignmentsCount} Assignment(s)`,
          status: `${cum.fullyCompletedAssignments}/${cum.assignmentsCount} Completed`,
        };
      })
      .sort((a, b) => b.numericScore - a.numericScore);

    return {
      answer: matchedAssignment
        ? `### Team Totals for ${matchedAssignment.title} (Ranked by Sum of Member Marks)`
        : `### Team Standings (${targetTeams.length} Teams)`,
      intent: 'TEAM_RANKINGS',
      columns: [
        { key: 'teamName', label: 'Team Name' },
        { key: 'className', label: 'Class Name' },
        { key: 'details', label: 'Roster & Average' },
        { key: 'score', label: 'Team Total (Sum)' },
        { key: 'status', label: 'Completion' },
      ],
      rows,
    };
  }

  // 10. RUBRIC / WEIGHTAGES
  if (isRubricInfoQuery) {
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
      answer: `Found **${scopeAsgns.length}** assignment(s) across **${rows.length}** marking instants.`,
      intent: 'RUBRIC_INFO',
      columns: [
        { key: 'className', label: 'Class' },
        { key: 'details', label: 'Assignment' },
        { key: 'teamName', label: 'Marking Instant' },
        { key: 'score', label: 'Max Marks' },
        { key: 'status', label: 'Weightage' },
      ],
      rows,
    };
  }

  // Unmatched open-ended query in offline mode
  return {
    answer: `I'm currently running in **Offline Rule Engine** mode (no AI API key connected yet), so I couldn't fully interpret *"${query}"*.\n\n**Connect a free Gemini or Groq API key** using the **Settings (gear icon)** above to unlock full conversational AI over your entire TeamIn database — or try asking about a specific assignment, marking instant, team, or roll number.`,
    intent: 'UNMATCHED_OFFLINE',
  };
}

export async function queryAcademicAssistant(db, requester, rawQuery, history = []) {
  const query = String(rawQuery || '').trim();
  if (!query) {
    return {
      answer: 'Please enter a question about your classes, teams, assignments, marking instants, or scores.',
      intent: 'EMPTY',
      poweredBy: 'ClassOS Academic Engine',
    };
  }

  // 1. Always compute role guard & verified deterministic table if applicable
  const deterministic = runDeterministicAnalyzer(db, requester, query, history);

  // Enforce student privacy rule immediately even when LLM is active
  if (deterministic.isHardRule) {
    return {
      ...deterministic,
      poweredBy: 'ClassOS Privacy Guard',
    };
  }

  // 2. Check if real LLM credentials (Gemini / Groq / OpenAI) are active
  const creds = resolveAiCredentials();
  if (creds.configured && creds.apiKey) {
    const systemContext = buildFullAppContextForAi(db, requester);
    const verifiedSummary =
      deterministic.intent !== 'UNMATCHED_OFFLINE'
        ? `${deterministic.answer}${
            deterministic.rows?.length
              ? `\nVerified rows count: ${deterministic.rows.length} (${deterministic.rows
                  .slice(0, 8)
                  .map((r) => Object.values(r).join(' | '))
                  .join('; ')})`
              : ''
          }`
        : '';

    const llmRes = await callRealLlm({
      provider: creds.provider,
      apiKey: creds.apiKey,
      query,
      history,
      systemContext,
      verifiedSummary,
    });

    if (llmRes.text) {
      return {
        ...deterministic,
        answer: llmRes.text,
        intent: deterministic.intent === 'UNMATCHED_OFFLINE' ? 'AI_CONVERSATION' : deterministic.intent,
        poweredBy: llmRes.modelLabel,
      };
    }

    // If API call failed (e.g. invalid key or rate limit), return fallback + transparent notice
    const baseMsg =
      deterministic.intent === 'UNMATCHED_OFFLINE'
        ? `Could not obtain a response from your **${creds.provider.toUpperCase()}** API provider.`
        : deterministic.answer;
    return {
      ...deterministic,
      answer: `${baseMsg}\n\n> **AI Provider Error (${creds.provider.toUpperCase()}):** ${llmRes.error}`,
      poweredBy: 'ClassOS Academic Engine (LLM Error Fallback)',
    };
  }

  return {
    ...deterministic,
    poweredBy: 'ClassOS Offline Engine (No API Key)',
  };
}
