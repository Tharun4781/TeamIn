import {
  DEFAULT_CLASS_ID,
  enrichSubmissionWithApproval,
  ensureDbReady,
  getDb,
  pushNotification,
  sanitizeDbForUser,
  saveDb,
} from './coreDb.js';
import {
  getAiConfigStatus,
  queryAcademicAssistant,
  saveAiConfig,
} from './aiAssistant.js';
import {
  computeAssignmentDueDateTime,
  computeJuryAverageScores,
  computeStudentAssignmentEvaluation,
  computeSubmissionApprovalState,
  generateJoinCode,
  getAssignmentTotalWeightage,
  isSubmissionLocked,
} from '../shared/grading.js';

function appendAuditLog(db, entry) {
  if (!Array.isArray(db.auditLog)) db.auditLog = [];
  db.auditLog.unshift({
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
    ...entry,
  });
  if (db.auditLog.length > 500) {
    db.auditLog = db.auditLog.slice(0, 500);
  }
}
import {
  fetchGDriveMediaStream,
  finalizeDirectUpload,
  initResumableUploadSession,
  isGDriveConfigured,
  uploadMediaToGDrive,
  uploadResumableChunk,
} from './gdrive.js';

function parseJsonBody(req) {
  return new Promise((resolve) => {
    let body = '';
    let settled = false;
    req.on('data', (chunk) => {
      if (settled) return;
      body += chunk;
      if (body.length > 50 * 1024 * 1024) {
        settled = true;
        req.destroy();
        resolve({});
      }
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      try {
        resolve(JSON.parse(body || '{}'));
      } catch {
        resolve({});
      }
    });
    req.on('error', () => {
      if (settled) return;
      settled = true;
      resolve({});
    });
  });
}

function parseBinaryBody(req, maxBytes = 10 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let aborted = false;
    req.on('data', (chunk) => {
      if (aborted) return;
      total += chunk.length;
      if (total > maxBytes) {
        aborted = true;
        req.destroy();
        reject(new Error(`Chunk exceeds maximum allowed size (${maxBytes} bytes)`));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!aborted) resolve(Buffer.concat(chunks));
    });
    req.on('error', (err) => {
      if (!aborted) reject(err);
    });
  });
}

export function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

function getRequester(db, requesterId) {
  if (!requesterId) return null;
  return db.users.find((u) => u.id === String(requesterId)) || null;
}

function normalizeInstants(rawInstants) {
  if (!Array.isArray(rawInstants) || rawInstants.length === 0) return [];
  return rawInstants.map((inst, idx) => ({
    id: String(inst.id || `inst-${Date.now()}-${idx + 1}`),
    name: String(inst.name || `Criterion ${idx + 1}`).trim(),
    maxMarks: Math.max(1, Number(inst.maxMarks) || 10),
    weightage: Math.max(0, Number(inst.weightage) || 0),
    order: idx + 1,
  }));
}

/**
 * Handles all /api/* routes cleanly and identically in Vite dev and Node prod.
 * Returns true if request was handled, false if caller should handle static files/SPA fallback.
 */
export async function handleApiRequest(req, res, parsedUrl, method, sseClients, broadcastEvent) {
  const pathname = parsedUrl.pathname;
  if (!pathname.startsWith('/api/')) {
    return false;
  }

  // Ensure Cloud DB restore finishes before reading/writing
  await ensureDbReady();

  // 1. POST /api/login -> Authenticate and return scoped state
  if (pathname === '/api/login' && method === 'POST') {
    const body = await parseJsonBody(req);
    const username = String(body.username || '').trim();
    const password = String(body.password || '').trim();
    if (!username || !password) {
      sendJson(res, 400, { error: 'Username and password are required.' });
      return true;
    }
    const db = getDb();
    const user = db.users.find(
      (u) => u.username.toLowerCase() === username.toLowerCase() && u.password === password
    );
    if (!user) {
      sendJson(res, 401, { error: 'Invalid credentials. Verify Roll No / Username and Password.' });
      return true;
    }
    const scopedState = sanitizeDbForUser(db, user.id);
    sendJson(res, 200, { success: true, user, state: scopedState });
    return true;
  }

  // 2. GET /api/state?requesterId=... -> Strictly role-scoped state
  if (pathname === '/api/state' && method === 'GET') {
    const requesterId = parsedUrl.searchParams.get('requesterId');
    const db = getDb();
    const scoped = sanitizeDbForUser(db, requesterId);
    if (!scoped) {
      sendJson(res, 401, { error: 'Authentication required to access academic workspace state.' });
      return true;
    }
    sendJson(res, 200, scoped);
    return true;
  }

  // 3. GET /api/events -> SSE real-time sync stream (signals clients to re-fetch scoped state)
  if (pathname === '/api/events' && method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    });
    res.write(`data: ${JSON.stringify({ type: 'CONNECTED', timestamp: Date.now() })}\n\n`);
    sseClients.add(res);
    req.on('close', () => sseClients.delete(res));
    return true;
  }

  // 4. CLASSES MANAGEMENT (Teacher/Admin Only)
  if (pathname === '/api/classes' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const requester = getRequester(db, body.requesterId);
    if (!requester || requester.role !== 'teacher') {
      sendJson(res, 403, { error: 'Only faculty administrators can create classes.' });
      return true;
    }
    if (!body.name) {
      sendJson(res, 400, { error: 'Class name is required.' });
      return true;
    }
    const usedCodes = new Set(db.classes.map((c) => (c.joinCode || '').toUpperCase()));
    let joinCode = String(body.joinCode || '').trim().toUpperCase();
    while (!joinCode || usedCodes.has(joinCode)) {
      joinCode = generateJoinCode();
    }
    const newClass = {
      id: body.id || `class-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: String(body.name).trim(),
      code: String(body.code || body.name).trim(),
      semester: String(body.semester || 'Academic Year 2026').trim(),
      joinCode,
      archived: false,
      createdAt: new Date().toISOString(),
    };
    db.classes = [...db.classes, newClass];
    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'classes' });
    sendJson(res, 201, { success: true, classroom: newClass });
    return true;
  }

  if (pathname === '/api/classes/edit' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const requester = getRequester(db, body.requesterId);
    if (!requester || requester.role !== 'teacher') {
      sendJson(res, 403, { error: 'Only faculty administrators can edit classes.' });
      return true;
    }
    const target = db.classes.find((c) => c.id === String(body.id));
    if (!target) {
      sendJson(res, 404, { error: 'Class not found.' });
      return true;
    }
    if (body.name) target.name = String(body.name).trim();
    if (body.code !== undefined) target.code = String(body.code).trim();
    if (body.semester !== undefined) target.semester = String(body.semester).trim();
    if (body.archived !== undefined) target.archived = Boolean(body.archived);
    if (body.regenerateJoinCode) {
      const usedCodes = new Set(
        db.classes.filter((c) => c.id !== target.id).map((c) => (c.joinCode || '').toUpperCase())
      );
      let nextCode = generateJoinCode();
      while (usedCodes.has(nextCode)) nextCode = generateJoinCode();
      target.joinCode = nextCode;
    }
    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'classes' });
    sendJson(res, 200, { success: true, classroom: target });
    return true;
  }

  if (pathname === '/api/classes/duplicate' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const requester = getRequester(db, body.requesterId);
    if (!requester || requester.role !== 'teacher') {
      sendJson(res, 403, { error: 'Only faculty administrators can duplicate classes.' });
      return true;
    }
    const source = db.classes.find((c) => c.id === String(body.classId));
    if (!source) {
      sendJson(res, 404, { error: 'Source class not found.' });
      return true;
    }
    const usedCodes = new Set(db.classes.map((c) => (c.joinCode || '').toUpperCase()));
    let nextCode = generateJoinCode();
    while (usedCodes.has(nextCode)) nextCode = generateJoinCode();
    const copyClass = {
      id: `class-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: String(body.name || `${source.name} (Copy)`).trim(),
      code: `${source.code}-COPY`,
      semester: source.semester,
      joinCode: nextCode,
      archived: false,
      createdAt: new Date().toISOString(),
    };
    db.classes = [...db.classes, copyClass];
    if (body.copyClasswork !== false) {
      const sourceItems = db.assignments.filter((a) => a.classId === source.id);
      const copied = sourceItems.map((a, idx) => ({
        ...a,
        id: `asgn-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        classId: copyClass.id,
        status: 'draft',
        scheduledFor: '',
        createdBy: requester.id,
        createdAt: new Date().toISOString(),
      }));
      db.assignments = [...copied, ...db.assignments];
    }
    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'classes' });
    sendJson(res, 201, { success: true, classroom: copyClass });
    return true;
  }

  if (pathname.startsWith('/api/classes/') && method === 'DELETE') {
    const classId = pathname.replace('/api/classes/', '').trim();
    const requesterId = parsedUrl.searchParams.get('requesterId');
    const db = getDb();
    const requester = getRequester(db, requesterId);
    if (!requester || requester.role !== 'teacher') {
      sendJson(res, 403, { error: 'Only faculty administrators can delete classes.' });
      return true;
    }
    if (db.classes.length <= 1) {
      sendJson(res, 400, { error: 'Cannot delete the only remaining class.' });
      return true;
    }
    const enrolledCount = db.users.filter((u) => u.role === 'student' && u.classId === classId).length;
    if (enrolledCount > 0) {
      sendJson(res, 400, {
        error: `Cannot delete a class with ${enrolledCount} enrolled student(s). Reassign them or archive the class instead.`,
      });
      return true;
    }
    db.classes = db.classes.filter((c) => c.id !== classId);
    db.teams = db.teams.filter((t) => t.classId !== classId);
    db.assignments = db.assignments.filter((a) => a.classId !== classId);
    db.announcements = (db.announcements || []).filter((a) => a.classId !== classId);
    db.submissions = db.submissions.filter((s) => s.classId !== classId);
    db.evaluations = db.evaluations.filter((e) => e.classId !== classId);
    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'classes' });
    sendJson(res, 200, { success: true, id: classId });
    return true;
  }

  if (pathname === '/api/classes/join' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const requester = getRequester(db, body.requesterId);
    if (!requester || requester.role !== 'student') {
      sendJson(res, 403, { error: 'Only student accounts can join a class using a join code.' });
      return true;
    }
    const code = String(body.joinCode || '').trim().toUpperCase();
    if (!code) {
      sendJson(res, 400, { error: 'Please enter a class join code.' });
      return true;
    }
    const targetClass = db.classes.find(
      (c) => !c.archived && String(c.joinCode || '').toUpperCase() === code
    );
    if (!targetClass) {
      sendJson(res, 404, { error: 'Invalid or archived class join code.' });
      return true;
    }
    if (requester.classId === targetClass.id) {
      sendJson(res, 200, { success: true, classroom: targetClass, alreadyEnrolled: true });
      return true;
    }
    requester.classId = targetClass.id;
    requester.section = targetClass.name;
    requester.teamId = null;
    pushNotification(db, {
      recipientRole: 'teacher',
      classId: targetClass.id,
      title: 'Student Joined Class',
      message: `${requester.name} (${requester.roll || requester.username}) joined ${targetClass.name} via join code.`,
      type: 'assignment',
    });
    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'users' });
    sendJson(res, 200, { success: true, classroom: targetClass });
    return true;
  }

  // 4b. ANNOUNCEMENTS (Admin-Only Stream Posts, Read-Only for Students)
  if (pathname === '/api/announcements' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const requester = getRequester(db, body.requesterId);
    if (!requester || requester.role !== 'teacher') {
      sendJson(res, 403, { error: 'Only faculty administrators can post class announcements.' });
      return true;
    }
    if (!body.classId || !db.classes.some((c) => c.id === body.classId)) {
      sendJson(res, 400, { error: 'Valid target class is required.' });
      return true;
    }
    const content = String(body.content || '').trim();
    if (!content) {
      sendJson(res, 400, { error: 'Announcement message cannot be empty.' });
      return true;
    }
    const cls = db.classes.find((c) => c.id === body.classId);
    const ann = {
      id: `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      classId: String(body.classId),
      title: String(body.title || '').trim(),
      content,
      pinned: Boolean(body.pinned),
      attachments: Array.isArray(body.attachments) ? body.attachments : [],
      authorId: requester.id,
      authorName: requester.name,
      createdAt: new Date().toISOString(),
    };
    db.announcements = [ann, ...(db.announcements || [])];
    pushNotification(db, {
      recipientRole: 'student',
      classId: ann.classId,
      title: `Announcement — ${cls?.name || 'Class'}`,
      message: ann.title || ann.content.slice(0, 120),
      type: 'announcement',
    });
    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'announcements' });
    sendJson(res, 201, { success: true, announcement: ann });
    return true;
  }

  if (pathname === '/api/announcements/edit' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const requester = getRequester(db, body.requesterId);
    if (!requester || requester.role !== 'teacher') {
      sendJson(res, 403, { error: 'Only faculty administrators can modify announcements.' });
      return true;
    }
    const target = (db.announcements || []).find((a) => a.id === String(body.id));
    if (!target) {
      sendJson(res, 404, { error: 'Announcement not found.' });
      return true;
    }
    if (body.title !== undefined) target.title = String(body.title).trim();
    if (body.content !== undefined) target.content = String(body.content).trim();
    if (body.pinned !== undefined) target.pinned = Boolean(body.pinned);
    if (Array.isArray(body.attachments)) target.attachments = body.attachments;
    target.updatedAt = new Date().toISOString();
    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'announcements' });
    sendJson(res, 200, { success: true, announcement: target });
    return true;
  }

  if (pathname.startsWith('/api/announcements/') && method === 'DELETE') {
    const annId = pathname.replace('/api/announcements/', '').trim();
    const requesterId = parsedUrl.searchParams.get('requesterId');
    const db = getDb();
    const requester = getRequester(db, requesterId);
    if (!requester || requester.role !== 'teacher') {
      sendJson(res, 403, { error: 'Only faculty administrators can delete announcements.' });
      return true;
    }
    db.announcements = (db.announcements || []).filter((a) => a.id !== annId);
    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'announcements' });
    sendJson(res, 200, { success: true, id: annId });
    return true;
  }

  // 5. TEAMS MANAGEMENT (Teacher/Admin Only)
  if (pathname === '/api/teams' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const requester = getRequester(db, body.requesterId);
    if (!requester || requester.role !== 'teacher') {
      sendJson(res, 403, { error: 'Only faculty administrators can create teams.' });
      return true;
    }
    if (!body.name) {
      sendJson(res, 400, { error: 'Team name is required.' });
      return true;
    }
    const classId =
      body.classId && db.classes.some((c) => c.id === body.classId)
        ? String(body.classId)
        : db.classes[0]?.id || DEFAULT_CLASS_ID;
    const clsName = db.classes.find((c) => c.id === classId)?.name || 'Classroom';

    const newTeam = {
      id: body.id || `team-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: String(body.name).trim(),
      classId,
      description: String(body.description || '').trim(),
      createdAt: new Date().toISOString(),
    };
    db.teams = [...db.teams, newTeam];

    if (Array.isArray(body.memberIds)) {
      const memberSet = new Set(body.memberIds.map(String));
      for (const user of db.users) {
        if (user.role === 'student' && memberSet.has(user.id)) {
          user.teamId = newTeam.id;
          user.classId = classId;
          user.section = clsName;
        }
      }
    }

    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'teams' });
    sendJson(res, 201, { success: true, team: newTeam });
    return true;
  }

  if ((pathname === '/api/teams/edit' || pathname.startsWith('/api/teams/')) && (method === 'POST' || method === 'PUT')) {
    const body = await parseJsonBody(req);
    const db = getDb();
    const requester = getRequester(db, body.requesterId);
    if (!requester || requester.role !== 'teacher') {
      sendJson(res, 403, { error: 'Only faculty administrators can modify team profiles.' });
      return true;
    }
    const teamId = body.id || pathname.replace('/api/teams/', '').replace('/edit', '').trim();
    const existing = db.teams.find((t) => t.id === teamId);
    if (!existing || !body.name) {
      sendJson(res, 404, { error: 'Team not found or missing team name.' });
      return true;
    }
    existing.name = String(body.name).trim();
    if (body.classId && db.classes.some((c) => c.id === body.classId)) {
      existing.classId = String(body.classId);
    }
    if (body.description !== undefined) {
      existing.description = String(body.description).trim();
    }
    const clsName = db.classes.find((c) => c.id === existing.classId)?.name || 'Classroom';

    if (Array.isArray(body.memberIds)) {
      const memberSet = new Set(body.memberIds.map(String));
      const changedStudentIds = new Set();
      for (const user of db.users) {
        if (user.role !== 'student') continue;
        if (memberSet.has(user.id)) {
          user.teamId = existing.id;
          user.classId = existing.classId;
          user.section = clsName;
          changedStudentIds.add(user.id);
        } else if (user.teamId === existing.id) {
          user.teamId = null;
          changedStudentIds.add(user.id);
        }
      }
      // Keep evaluation teamId synchronized when students change teams
      db.evaluations = db.evaluations.map((ev) => {
        if (!changedStudentIds.has(ev.studentId)) return ev;
        const owner = db.users.find((u) => u.id === ev.studentId);
        return owner ? { ...ev, teamId: owner.teamId || null } : ev;
      });
    }

    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'teams' });
    sendJson(res, 200, { success: true, team: existing });
    return true;
  }

  // 6. USERS PROVISIONING & EDIT (Teacher/Admin Only)
  if (pathname === '/api/users' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const requester = getRequester(db, body.requesterId);
    if (!requester || requester.role !== 'teacher') {
      sendJson(res, 403, { error: 'Only faculty administrators can add accounts.' });
      return true;
    }
    if (!body.name || !body.username || !body.password) {
      sendJson(res, 400, { error: 'Missing required fields (name, username, password).' });
      return true;
    }
    const username = String(body.username).trim();
    if (db.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
      sendJson(res, 400, { error: 'Username or Roll Number already exists.' });
      return true;
    }
    const role = body.role === 'teacher' ? 'teacher' : 'student';
    const classId =
      role === 'student'
        ? body.classId && db.classes.some((c) => c.id === body.classId)
          ? String(body.classId)
          : db.classes[0]?.id || DEFAULT_CLASS_ID
        : null;
    const clsName = classId ? db.classes.find((c) => c.id === classId)?.name || 'Classroom' : 'Faculty Instructor';

    const newUser = {
      id: body.id || (role === 'teacher' ? 'u-admin-' : 'u-') + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      username,
      password: String(body.password).trim(),
      name: String(body.name).trim(),
      role,
      roll: role === 'student' ? body.roll || username : undefined,
      dob: body.dob || undefined,
      section: clsName,
      classId,
      teamId: role === 'student' ? body.teamId || null : null,
      bio: body.bio ? String(body.bio).trim() : role === 'teacher' ? 'Faculty Instructor' : `Roll No: ${username}`,
    };

    db.users = [...db.users, newUser];
    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'users' });
    sendJson(res, 201, { success: true, user: newUser });
    return true;
  }

  if (pathname === '/api/users/edit' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const requester = getRequester(db, body.requesterId);
    if (!requester || requester.role !== 'teacher') {
      sendJson(res, 403, { error: 'Only faculty administrators can edit accounts.' });
      return true;
    }
    const target = db.users.find((u) => u.id === String(body.id));
    if (!target) {
      sendJson(res, 404, { error: 'User not found.' });
      return true;
    }
    if (body.name) target.name = String(body.name).trim();
    if (body.username) {
      const nextUsername = String(body.username).trim();
      const collision = db.users.some(
        (u) => u.id !== target.id && u.username.toLowerCase() === nextUsername.toLowerCase()
      );
      if (collision) {
        sendJson(res, 400, { error: 'Username or Roll Number already belongs to another account.' });
        return true;
      }
      target.username = nextUsername;
    }
    if (body.roll !== undefined && target.role === 'student') {
      target.roll = String(body.roll).trim() || target.roll;
    }
    if (body.classId !== undefined && target.role === 'student') {
      target.classId = body.classId || DEFAULT_CLASS_ID;
      target.section = db.classes.find((c) => c.id === target.classId)?.name || target.section;
    }
    if (body.teamId !== undefined && target.role === 'student') {
      target.teamId = body.teamId || null;
      if (target.teamId) {
        const team = db.teams.find((t) => t.id === target.teamId);
        if (team) {
          target.classId = team.classId;
          target.section = db.classes.find((c) => c.id === team.classId)?.name || target.section;
        }
      }
      db.evaluations = db.evaluations.map((ev) =>
        ev.studentId === target.id ? { ...ev, teamId: target.teamId } : ev
      );
    }
    if (body.bio !== undefined) target.bio = String(body.bio).trim();
    if (body.password && String(body.password).trim()) {
      target.password = String(body.password).trim();
    }

    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'users' });
    sendJson(res, 200, { success: true, user: target });
    return true;
  }

  // 7. ASSIGNMENTS MANAGEMENT (Per Class + Marking Instants + 100% Weightage Validation)
  if (pathname === '/api/assignments' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const requester = getRequester(db, body.requesterId);
    if (!requester || requester.role !== 'teacher') {
      sendJson(res, 403, { error: 'Only faculty administrators can create assignments.' });
      return true;
    }
    if (!body.title || !body.classId) {
      sendJson(res, 400, { error: 'Assignment title and target Class are required.' });
      return true;
    }
    if (!db.classes.some((c) => c.id === body.classId)) {
      sendJson(res, 400, { error: 'Selected Class does not exist.' });
      return true;
    }
    const itemType = ['assignment', 'material', 'question'].includes(body.itemType)
      ? body.itemType
      : 'assignment';
    const status = ['published', 'draft', 'scheduled'].includes(body.status)
      ? body.status
      : 'published';
    const rawInstants = normalizeInstants(body.instants);
    const requiresRubric = itemType === 'assignment' || (itemType === 'question' && rawInstants.length > 0);
    if (requiresRubric) {
      if (rawInstants.length === 0) {
        sendJson(res, 400, { error: 'At least one marking instant is required for an assignment.' });
        return true;
      }
      const totalWeight = getAssignmentTotalWeightage({ instants: rawInstants });
      if (Math.abs(totalWeight - 100) > 0.05) {
        sendJson(res, 400, {
          error: `Marking instant weightages must sum to 100% (currently ${totalWeight}%).`,
        });
        return true;
      }
    }

    const newAssignment = {
      id: body.id || `asgn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      classId: String(body.classId),
      title: String(body.title).trim(),
      description: String(body.description || '').trim(),
      topic: String(body.topic || '').trim(),
      itemType,
      status,
      scheduledFor: status === 'scheduled' ? String(body.scheduledFor || '') : '',
      dueDate: String(body.dueDate || ''),
      dueTime: String(body.dueTime || ''),
      allowMediaSubmission: itemType === 'material' ? false : body.allowMediaSubmission !== false,
      acceptingSubmissions: body.acceptingSubmissions !== false,
      lockAfterDue: Boolean(body.lockAfterDue),
      attachments: Array.isArray(body.attachments) ? body.attachments : [],
      questionPrompt: String(body.questionPrompt || '').trim(),
      questionType: body.questionType === 'mcq' ? 'mcq' : 'short_answer',
      questionOptions: Array.isArray(body.questionOptions)
        ? body.questionOptions.map((o) => String(o).trim()).filter(Boolean)
        : [],
      instants: itemType === 'material' ? [] : rawInstants,
      createdBy: requester.id,
      createdAt: new Date().toISOString(),
    };

    db.assignments = [newAssignment, ...db.assignments];
    if (status === 'published') {
      const typeLabel =
        itemType === 'material' ? 'New Material' : itemType === 'question' ? 'New Question' : 'New Assignment';
      pushNotification(db, {
        recipientRole: 'student',
        classId: newAssignment.classId,
        assignmentId: newAssignment.id,
        title: typeLabel,
        message: `${newAssignment.title}${newAssignment.dueDate ? ` (Due: ${newAssignment.dueDate})` : ''}`,
        type: 'assignment',
      });
    }
    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'assignments' });
    sendJson(res, 201, { success: true, assignment: newAssignment });
    return true;
  }

  if (pathname === '/api/assignments/edit' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const requester = getRequester(db, body.requesterId);
    if (!requester || requester.role !== 'teacher') {
      sendJson(res, 403, { error: 'Only faculty administrators can modify assignments.' });
      return true;
    }
    const existing = db.assignments.find((a) => a.id === String(body.id));
    if (!existing) {
      sendJson(res, 404, { error: 'Assignment not found.' });
      return true;
    }
    const prevStatus = existing.status || 'published';
    if (body.title) existing.title = String(body.title).trim();
    if (body.description !== undefined) existing.description = String(body.description).trim();
    if (body.topic !== undefined) existing.topic = String(body.topic).trim();
    if (['assignment', 'material', 'question'].includes(body.itemType)) {
      existing.itemType = body.itemType;
    }
    if (['published', 'draft', 'scheduled'].includes(body.status)) {
      existing.status = body.status;
    }
    if (body.scheduledFor !== undefined) existing.scheduledFor = String(body.scheduledFor || '');
    if (body.dueDate !== undefined) existing.dueDate = String(body.dueDate);
    if (body.dueTime !== undefined) existing.dueTime = String(body.dueTime);
    if (body.allowMediaSubmission !== undefined) {
      existing.allowMediaSubmission = Boolean(body.allowMediaSubmission);
    }
    if (body.acceptingSubmissions !== undefined) {
      existing.acceptingSubmissions = Boolean(body.acceptingSubmissions);
    }
    if (body.lockAfterDue !== undefined) {
      existing.lockAfterDue = Boolean(body.lockAfterDue);
    }
    if (Array.isArray(body.attachments)) existing.attachments = body.attachments;
    if (body.questionPrompt !== undefined) existing.questionPrompt = String(body.questionPrompt).trim();
    if (body.questionType === 'mcq' || body.questionType === 'short_answer') {
      existing.questionType = body.questionType;
    }
    if (Array.isArray(body.questionOptions)) {
      existing.questionOptions = body.questionOptions.map((o) => String(o).trim()).filter(Boolean);
    }
    if (body.classId && db.classes.some((c) => c.id === body.classId)) {
      existing.classId = String(body.classId);
    }
    if (Array.isArray(body.instants)) {
      const instants = normalizeInstants(body.instants);
      const effectiveType = existing.itemType || 'assignment';
      if (effectiveType === 'assignment' || (effectiveType === 'question' && instants.length > 0)) {
        if (instants.length === 0) {
          sendJson(res, 400, { error: 'At least one marking instant is required.' });
          return true;
        }
        const totalWeight = getAssignmentTotalWeightage({ instants });
        if (Math.abs(totalWeight - 100) > 0.05) {
          sendJson(res, 400, {
            error: `Marking instant weightages must sum to 100% (currently ${totalWeight}%).`,
          });
          return true;
        }
      }
      existing.instants = effectiveType === 'material' ? [] : instants;
      const validInstantIds = new Set(existing.instants.map((i) => i.id));
      db.evaluations = db.evaluations.map((ev) => {
        if (ev.assignmentId !== existing.id) return ev;
        const cleanedScores = {};
        for (const [k, v] of Object.entries(ev.scores || {})) {
          if (validInstantIds.has(k)) cleanedScores[k] = v;
        }
        return {
          ...ev,
          classId: existing.classId,
          scores: cleanedScores,
        };
      });
    }

    if (prevStatus !== 'published' && existing.status === 'published') {
      pushNotification(db, {
        recipientRole: 'student',
        classId: existing.classId,
        assignmentId: existing.id,
        title: 'Published to Classwork',
        message: `${existing.title}${existing.dueDate ? ` (Due: ${existing.dueDate})` : ''}`,
        type: 'assignment',
      });
    }

    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'assignments' });
    sendJson(res, 200, { success: true, assignment: existing });
    return true;
  }

  if (pathname === '/api/assignments/reuse' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const requester = getRequester(db, body.requesterId);
    if (!requester || requester.role !== 'teacher') {
      sendJson(res, 403, { error: 'Only faculty administrators can reuse assignments.' });
      return true;
    }
    const source = db.assignments.find((a) => a.id === String(body.assignmentId));
    const targetClassId = String(body.targetClassId || '');
    if (!source || !db.classes.some((c) => c.id === targetClassId)) {
      sendJson(res, 404, { error: 'Source assignment or target class not found.' });
      return true;
    }
    const ts = Date.now();
    const copied = {
      ...source,
      id: `asgn-${ts}-${Math.random().toString(36).slice(2, 6)}`,
      classId: targetClassId,
      title: String(body.title || source.title).trim(),
      status: body.status === 'published' ? 'published' : 'draft',
      scheduledFor: '',
      instants: (source.instants || []).map((inst, idx) => ({
        ...inst,
        id: `inst-${ts}-${idx + 1}`,
      })),
      createdBy: requester.id,
      createdAt: new Date().toISOString(),
    };
    db.assignments = [copied, ...db.assignments];
    if (copied.status === 'published') {
      pushNotification(db, {
        recipientRole: 'student',
        classId: copied.classId,
        assignmentId: copied.id,
        title: 'New Assignment',
        message: `${copied.title}${copied.dueDate ? ` (Due: ${copied.dueDate})` : ''}`,
        type: 'assignment',
      });
    }
    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'assignments' });
    sendJson(res, 201, { success: true, assignment: copied });
    return true;
  }

  // Student private response to Check-In Question
  if (pathname === '/api/questions/respond' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const requester = getRequester(db, body.requesterId);
    if (!requester || requester.role !== 'student') {
      sendJson(res, 403, { error: 'Only students can submit question responses.' });
      return true;
    }
    const asgn = db.assignments.find((a) => a.id === String(body.assignmentId));
    if (!asgn || asgn.itemType !== 'question' || requester.classId !== asgn.classId) {
      sendJson(res, 404, { error: 'Question not found for your class.' });
      return true;
    }
    if (isSubmissionLocked(asgn)) {
      sendJson(res, 403, { error: 'Responses are closed for this question.' });
      return true;
    }
    const answerText = String(body.answerText || '').trim();
    const selectedOption = body.selectedOption ? String(body.selectedOption).trim() : '';
    if (!answerText && !selectedOption) {
      sendJson(res, 400, { error: 'Please provide an answer or choose an option.' });
      return true;
    }
    const rec = {
      id: `qr-${asgn.id}::${requester.id}`,
      assignmentId: asgn.id,
      classId: asgn.classId,
      studentId: requester.id,
      answerText,
      selectedOption: selectedOption || undefined,
      submittedAt: new Date().toISOString(),
    };
    const list = Array.isArray(db.questionResponses) ? db.questionResponses : [];
    db.questionResponses = [rec, ...list.filter((r) => r.id !== rec.id)];
    pushNotification(db, {
      recipientRole: 'teacher',
      classId: asgn.classId,
      assignmentId: asgn.id,
      title: 'Question Response',
      message: `${requester.name} answered "${asgn.title}".`,
      type: 'question',
    });
    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'questionResponses' });
    sendJson(res, 200, { success: true, response: rec });
    return true;
  }

  if (pathname.startsWith('/api/assignments/') && method === 'DELETE') {
    const asgnId = pathname.replace('/api/assignments/', '').trim();
    const requesterId = parsedUrl.searchParams.get('requesterId');
    const db = getDb();
    const requester = getRequester(db, requesterId);
    if (!requester || requester.role !== 'teacher') {
      sendJson(res, 403, { error: 'Only faculty administrators can delete assignments.' });
      return true;
    }
    db.assignments = db.assignments.filter((a) => a.id !== asgnId);
    db.submissions = db.submissions.filter((s) => s.assignmentId !== asgnId);
    db.evaluations = db.evaluations.filter((e) => e.assignmentId !== asgnId);
    db.adminComments = db.adminComments.filter((c) => c.assignmentId !== asgnId);
    db.questionResponses = (db.questionResponses || []).filter((q) => q.assignmentId !== asgnId);
    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'assignments' });
    sendJson(res, 200, { success: true, id: asgnId });
    return true;
  }

  // 8. SUBMISSIONS (Students in matching Class OR Teacher)
  if (pathname === '/api/submissions' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const requester = getRequester(db, body.submittedBy || body.requesterId);
    if (!requester) {
      sendJson(res, 401, { error: 'Authentication required.' });
      return true;
    }
    const assignment = db.assignments.find((a) => a.id === String(body.assignmentId));
    if (!assignment) {
      sendJson(res, 404, { error: 'Assignment not found.' });
      return true;
    }
    if (requester.role === 'student' && requester.classId !== assignment.classId) {
      sendJson(res, 403, { error: 'You cannot submit to an assignment outside your enrolled class.' });
      return true;
    }
    if (requester.role === 'student' && isSubmissionLocked(assignment)) {
      sendJson(res, 403, { error: 'Submissions are closed or locked past the due deadline for this assignment.' });
      return true;
    }
    const rawAttachments = Array.isArray(body.attachments) ? body.attachments : [];
    const derivedTitle = String(body.title || '').trim() || rawAttachments[0]?.name || '';
    if (!derivedTitle) {
      sendJson(res, 400, { error: 'Submission title or at least one attached file is required.' });
      return true;
    }

    const teamId = requester.role === 'student' ? requester.teamId || body.teamId || null : body.teamId || null;
    const isTeamStudentSubmission = requester.role === 'student' && Boolean(teamId);
    const teamMembers = teamId
      ? db.users.filter((u) => u.role === 'student' && u.teamId === teamId)
      : [];
    const submittedAt = new Date().toISOString();
    const dueMs = computeAssignmentDueDateTime(assignment);
    const isLate = dueMs !== null && new Date(submittedAt).getTime() > dueMs;

    const submission = {
      id: body.id || `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      assignmentId: assignment.id,
      classId: assignment.classId,
      teamId,
      submittedBy: requester.id,
      title: derivedTitle,
      summary: String(body.summary || '').trim(),
      attachments: rawAttachments,
      contributorIds: Array.isArray(body.contributorIds) ? body.contributorIds.map(String) : [requester.id],
      submittedAt,
      isLate,
      approvalRequired: isTeamStudentSubmission,
      approvedBy: [requester.id],
      rejectedBy: [],
      rejectionNotes: {},
      approvedAt: null,
    };

    const approval = computeSubmissionApprovalState(submission, teamMembers);
    if (approval.isFullyApproved) {
      submission.approvedAt = submittedAt;
      const tm = teamId ? db.teams.find((t) => t.id === teamId) : null;
      pushNotification(db, {
        recipientRole: 'teacher',
        classId: assignment.classId,
        teamId: teamId || undefined,
        assignmentId: assignment.id,
        title: 'New Deliverable Submitted',
        message: `${tm?.name || requester.name} turned in "${submission.title}" for ${assignment.title}${isLate ? ' (Late)' : ''}.`,
        type: 'submission',
      });
    } else if (teamId) {
      pushNotification(db, {
        recipientRole: 'student',
        classId: assignment.classId,
        teamId,
        assignmentId: assignment.id,
        title: 'Teammate Approval Needed',
        message: `${requester.name} uploaded "${submission.title}" for ${assignment.title}. Accept so faculty can view it.`,
        type: 'team_consent',
      });
    }

    db.submissions = [submission, ...db.submissions.filter((s) => s.id !== submission.id)];
    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'submissions' });
    sendJson(res, 201, {
      success: true,
      submission: enrichSubmissionWithApproval(submission, db.users, false),
    });
    return true;
  }

  // Team member permission response (Approve / Decline / Withdraw consent for team submission)
  if (pathname === '/api/submissions/respond' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const requester = getRequester(db, body.requesterId);
    if (!requester) {
      sendJson(res, 401, { error: 'Authentication required.' });
      return true;
    }
    const sub = db.submissions.find((s) => s.id === String(body.submissionId));
    if (!sub) {
      sendJson(res, 404, { error: 'Submission draft not found.' });
      return true;
    }
    const isTeamMember =
      requester.role === 'student' &&
      ((sub.teamId && requester.teamId === sub.teamId) || (!sub.teamId && sub.submittedBy === requester.id));
    if (!isTeamMember) {
      sendJson(res, 403, { error: 'Only teammates in this assigned team can grant upload permission.' });
      return true;
    }

    const teamMembers = sub.teamId
      ? db.users.filter((u) => u.role === 'student' && u.teamId === sub.teamId)
      : [];
    const currentApproval = computeSubmissionApprovalState(sub, teamMembers);
    if (currentApproval.isFullyApproved) {
      sendJson(res, 400, { error: 'This submission has already been approved by all teammates and finalized.' });
      return true;
    }

    const decision = String(body.decision || '').toLowerCase();
    if (!['approve', 'reject', 'withdraw'].includes(decision)) {
      sendJson(res, 400, { error: 'Invalid permission decision.' });
      return true;
    }

    const approvedSet = new Set((sub.approvedBy || []).map(String));
    const rejectedSet = new Set((sub.rejectedBy || []).map(String));
    const rejectionNotes = { ...(sub.rejectionNotes || {}) };

    if (decision === 'approve') {
      approvedSet.add(requester.id);
      rejectedSet.delete(requester.id);
      delete rejectionNotes[requester.id];
    } else if (decision === 'reject') {
      approvedSet.delete(requester.id);
      rejectedSet.add(requester.id);
      const note = String(body.note || '').trim();
      if (note) rejectionNotes[requester.id] = note;
    } else {
      approvedSet.delete(requester.id);
      rejectedSet.delete(requester.id);
      delete rejectionNotes[requester.id];
    }

    sub.approvalRequired = true;
    sub.approvedBy = Array.from(approvedSet);
    sub.rejectedBy = Array.from(rejectedSet);
    sub.rejectionNotes = rejectionNotes;

    const nextApproval = computeSubmissionApprovalState(sub, teamMembers);
    sub.approvedAt = nextApproval.isFullyApproved ? new Date().toISOString() : null;
    if (nextApproval.isFullyApproved) {
      const tm = sub.teamId ? db.teams.find((t) => t.id === sub.teamId) : null;
      const asgn = db.assignments.find((a) => a.id === sub.assignmentId);
      pushNotification(db, {
        recipientRole: 'teacher',
        classId: sub.classId,
        teamId: sub.teamId || undefined,
        assignmentId: sub.assignmentId,
        title: 'Team Deliverable Approved (Ready to Grade)',
        message: `${tm?.name || 'Team'} reached ${nextApproval.approvedCount}/${nextApproval.requiredCount} approvals for "${sub.title}"${asgn ? ` (${asgn.title})` : ''}.`,
        type: 'submission',
      });
    }

    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'submissions' });
    sendJson(res, 200, {
      success: true,
      submission: enrichSubmissionWithApproval(sub, db.users, false),
    });
    return true;
  }

  if (pathname.startsWith('/api/submissions/') && method === 'DELETE') {
    const subId = pathname.replace('/api/submissions/', '').trim();
    const requesterId = parsedUrl.searchParams.get('requesterId');
    const db = getDb();
    const requester = getRequester(db, requesterId);
    const sub = db.submissions.find((s) => s.id === subId);
    if (!requester || !sub) {
      sendJson(res, 404, { error: 'Submission not found.' });
      return true;
    }
    const canDelete =
      requester.role === 'teacher' ||
      sub.submittedBy === requester.id ||
      (requester.teamId && sub.teamId === requester.teamId);
    if (!canDelete) {
      sendJson(res, 403, { error: 'Not authorized to remove this submission.' });
      return true;
    }
    db.submissions = db.submissions.filter((s) => s.id !== subId);
    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'submissions' });
    sendJson(res, 200, { success: true, id: subId });
    return true;
  }

  // 9. EVALUATIONS (Teacher/Admin ONLY)
  if (pathname === '/api/evaluations/bulk' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const requester = getRequester(db, body.requesterId);
    if (!requester || requester.role !== 'teacher') {
      sendJson(res, 403, { error: 'Only faculty administrators can record or modify marks.' });
      return true;
    }
    const assignment = db.assignments.find((a) => a.id === String(body.assignmentId));
    if (!assignment) {
      sendJson(res, 404, { error: 'Assignment not found.' });
      return true;
    }

    const records = Array.isArray(body.records) ? body.records : [];
    const instantMap = new Map(assignment.instants.map((i) => [i.id, i]));
    const evalMap = new Map(db.evaluations.map((e) => [e.id, e]));
    const nowIso = new Date().toISOString();

    for (const rec of records) {
      const student = db.users.find((u) => u.id === String(rec.studentId) && u.role === 'student');
      if (!student) continue;

      const evalId = `${assignment.id}::${student.id}`;
      const existing = evalMap.get(evalId) || {
        id: evalId,
        assignmentId: assignment.id,
        classId: assignment.classId,
        teamId: student.teamId || null,
        studentId: student.id,
        scores: {},
        absent: false,
        evaluatorScores: {},
        adminRemark: '',
        updatedAt: nowIso,
      };
      const prevEvalResult = computeStudentAssignmentEvaluation(assignment, existing);
      const prevAbsent = Boolean(existing.absent);
      const nextAbsent =
        rec.absent !== undefined ? Boolean(rec.absent) : prevAbsent;

      const sanitizedScores = { ...(existing.scores || {}) };
      let scoresChanged = false;
      if (nextAbsent) {
        for (const inst of assignment.instants) {
          const prevEntry = existing.scores?.[inst.id];
          if (prevEntry && (prevEntry.marks !== null || prevEntry.completed)) {
            scoresChanged = true;
          }
          sanitizedScores[inst.id] = { marks: null, completed: false };
        }
      } else if (rec.scores && typeof rec.scores === 'object') {
        for (const [instantId, scoreObj] of Object.entries(rec.scores)) {
          const instDef = instantMap.get(instantId);
          if (!instDef || !scoreObj || typeof scoreObj !== 'object') continue;
          const prevEntry = existing.scores?.[instantId];
          const prevMarks =
            prevEntry && prevEntry.marks !== undefined && prevEntry.marks !== null
              ? Number(prevEntry.marks)
              : null;
          const prevCompleted = Boolean(prevEntry?.completed);
          const rawVal = scoreObj.marks;
          const hasNum =
            rawVal !== null &&
            rawVal !== undefined &&
            rawVal !== '' &&
            Number.isFinite(Number(rawVal));
          const marks = hasNum
            ? Math.max(0, Math.min(instDef.maxMarks, Number(rawVal)))
            : null;
          const completed = Boolean(scoreObj.completed || marks !== null);
          if (marks !== prevMarks || completed !== prevCompleted) {
            scoresChanged = true;
          }
          sanitizedScores[instantId] = {
            marks,
            completed,
            evaluatedAt: completed ? scoreObj.evaluatedAt || nowIso : undefined,
            evaluatedBy: completed ? requester.id : undefined,
          };
        }
      }

      const absentChanged = nextAbsent !== prevAbsent;
      const hasScoredEntry =
        nextAbsent ||
        Object.values(sanitizedScores).some(
          (s) => Boolean(s && (s.completed === true || (s.marks !== null && s.marks !== undefined)))
        );
      const explicitReturned =
        rec.returned !== undefined
          ? Boolean(rec.returned)
          : body.returned !== undefined
          ? Boolean(body.returned)
          : undefined;
      const nextReturned =
        explicitReturned !== undefined
          ? explicitReturned
          : !hasScoredEntry || scoresChanged || absentChanged
          ? false
          : existing.returned !== undefined
          ? existing.returned
          : false;

      const updatedRecord = {
        ...existing,
        teamId: student.teamId || existing.teamId || null,
        scores: sanitizedScores,
        absent: nextAbsent,
        adminRemark: rec.adminRemark !== undefined ? String(rec.adminRemark).trim() : existing.adminRemark,
        returned: nextReturned,
        returnedAt:
          explicitReturned === true
            ? nowIso
            : nextReturned
            ? existing.returnedAt || null
            : null,
        updatedAt: nowIso,
      };
      evalMap.set(evalId, updatedRecord);

      if (absentChanged || scoresChanged) {
        const nextEvalResult = computeStudentAssignmentEvaluation(assignment, updatedRecord);
        const action = absentChanged
          ? nextAbsent
            ? 'marked_absent'
            : 'marked_present'
          : body.actionLabel === 'split_applied'
          ? 'split_applied'
          : 'score_updated';
        appendAuditLog(db, {
          assignmentId: assignment.id,
          assignmentTitle: assignment.title,
          classId: assignment.classId,
          teamId: student.teamId || null,
          studentId: student.id,
          studentName: student.name,
          actorId: requester.id,
          actorName: requester.name,
          action,
          previousTotal: prevEvalResult.completedCount > 0 || prevAbsent ? prevEvalResult.weightedTotal : null,
          newTotal: nextEvalResult.completedCount > 0 || nextAbsent ? nextEvalResult.weightedTotal : null,
          details: absentChanged
            ? nextAbsent
              ? 'Marked Absent (excluded from Split ÷N)'
              : 'Restored as Present'
            : body.actionLabel === 'split_applied'
            ? `Team score split applied (${nextEvalResult.weightedTotal}/100)`
            : `Updated rubric mark (${nextEvalResult.weightedTotal}/100)`,
        });
      }
    }

    db.evaluations = Array.from(evalMap.values());
    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'evaluations' });
    sendJson(res, 200, { success: true, count: records.length });
    return true;
  }

  // 9b. MULTI-EVALUATOR / JURY PANEL SCORING (Teacher/Jury ONLY)
  if (pathname === '/api/evaluations/jury' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const requester = getRequester(db, body.requesterId);
    if (!requester || requester.role !== 'teacher') {
      sendJson(res, 403, { error: 'Only faculty / jury evaluators can record panel marks.' });
      return true;
    }
    const assignment = db.assignments.find((a) => a.id === String(body.assignmentId));
    if (!assignment) {
      sendJson(res, 404, { error: 'Assignment not found.' });
      return true;
    }

    const records = Array.isArray(body.records) ? body.records : [];
    const autoApplyAverage = body.autoApplyAverage !== false;
    const instantMap = new Map(assignment.instants.map((i) => [i.id, i]));
    const evalMap = new Map(db.evaluations.map((e) => [e.id, e]));
    const nowIso = new Date().toISOString();

    for (const rec of records) {
      const student = db.users.find((u) => u.id === String(rec.studentId) && u.role === 'student');
      if (!student) continue;

      const evalId = `${assignment.id}::${student.id}`;
      const existing = evalMap.get(evalId) || {
        id: evalId,
        assignmentId: assignment.id,
        classId: assignment.classId,
        teamId: student.teamId || null,
        studentId: student.id,
        scores: {},
        absent: false,
        evaluatorScores: {},
        adminRemark: '',
        returned: false,
        returnedAt: null,
        updatedAt: nowIso,
      };

      const nextEvaluatorScores = { ...(existing.evaluatorScores || {}) };
      const sanitizedJuryScores = {};
      if (rec.scores && typeof rec.scores === 'object') {
        for (const [instantId, scoreObj] of Object.entries(rec.scores)) {
          const instDef = instantMap.get(instantId);
          if (!instDef || !scoreObj || typeof scoreObj !== 'object') continue;
          const rawVal = scoreObj.marks;
          const hasNum =
            rawVal !== null &&
            rawVal !== undefined &&
            rawVal !== '' &&
            Number.isFinite(Number(rawVal));
          const marks = hasNum
            ? Math.max(0, Math.min(instDef.maxMarks, Number(rawVal)))
            : null;
          sanitizedJuryScores[instantId] = {
            marks,
            completed: Boolean(scoreObj.completed || marks !== null),
            evaluatedAt: marks !== null ? nowIso : undefined,
            evaluatedBy: marks !== null ? requester.id : undefined,
          };
        }
      }

      const hasAnyJuryMark = Object.values(sanitizedJuryScores).some((s) => s.marks !== null);
      if (hasAnyJuryMark) {
        nextEvaluatorScores[requester.id] = {
          evaluatorId: requester.id,
          evaluatorName: requester.name,
          scores: sanitizedJuryScores,
          absent: Boolean(rec.absent),
          updatedAt: nowIso,
        };
      } else {
        delete nextEvaluatorScores[requester.id];
      }

      const juryEvalSummary = computeStudentAssignmentEvaluation(assignment, {
        scores: sanitizedJuryScores,
      });
      appendAuditLog(db, {
        assignmentId: assignment.id,
        assignmentTitle: assignment.title,
        classId: assignment.classId,
        teamId: student.teamId || null,
        studentId: student.id,
        studentName: student.name,
        actorId: requester.id,
        actorName: requester.name,
        action: 'jury_score_saved',
        previousTotal: null,
        newTotal: hasAnyJuryMark ? juryEvalSummary.weightedTotal : null,
        details: hasAnyJuryMark
          ? `Jury mark saved by ${requester.name} (${juryEvalSummary.weightedTotal}/100)`
          : `Cleared jury mark by ${requester.name}`,
      });

      let updatedScores = existing.scores || {};
      let updatedReturned = existing.returned !== undefined ? existing.returned : false;
      let updatedReturnedAt = existing.returnedAt || null;

      if (autoApplyAverage && !existing.absent) {
        const avgRes = computeJuryAverageScores(assignment, nextEvaluatorScores);
        if (avgRes.hasScores) {
          const prevRes = computeStudentAssignmentEvaluation(assignment, existing);
          updatedScores = avgRes.scores;
          const nextRes = computeStudentAssignmentEvaluation(assignment, { scores: updatedScores });
          if (nextRes.weightedTotal !== prevRes.weightedTotal) {
            updatedReturned = false;
            updatedReturnedAt = null;
          }
          appendAuditLog(db, {
            assignmentId: assignment.id,
            assignmentTitle: assignment.title,
            classId: assignment.classId,
            teamId: student.teamId || null,
            studentId: student.id,
            studentName: student.name,
            actorId: requester.id,
            actorName: requester.name,
            action: 'jury_averaged',
            previousTotal: prevRes.completedCount > 0 ? prevRes.weightedTotal : null,
            newTotal: nextRes.weightedTotal,
            details: `Auto-averaged ${avgRes.evaluatorCount} judge(s) → ${nextRes.weightedTotal}/100`,
          });
        }
      }

      evalMap.set(evalId, {
        ...existing,
        teamId: student.teamId || existing.teamId || null,
        evaluatorScores: nextEvaluatorScores,
        scores: updatedScores,
        returned: updatedReturned,
        returnedAt: updatedReturnedAt,
        updatedAt: nowIso,
      });
    }

    db.evaluations = Array.from(evalMap.values());
    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'evaluations' });
    sendJson(res, 200, { success: true, count: records.length });
    return true;
  }

  // Apply Jury Panel Average across an assignment or specific team
  if (pathname === '/api/evaluations/jury/apply-average' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const requester = getRequester(db, body.requesterId);
    if (!requester || requester.role !== 'teacher') {
      sendJson(res, 403, { error: 'Only faculty administrators can apply jury averages.' });
      return true;
    }
    const assignment = db.assignments.find((a) => a.id === String(body.assignmentId));
    if (!assignment) {
      sendJson(res, 404, { error: 'Assignment not found.' });
      return true;
    }
    const teamIdFilter = body.teamId ? String(body.teamId) : null;
    const nowIso = new Date().toISOString();
    let appliedCount = 0;

    db.evaluations = db.evaluations.map((ev) => {
      if (ev.assignmentId !== assignment.id) return ev;
      if (teamIdFilter && ev.teamId !== teamIdFilter) return ev;
      if (ev.absent) return ev;
      const avgRes = computeJuryAverageScores(assignment, ev.evaluatorScores);
      if (!avgRes.hasScores) return ev;
      const prevRes = computeStudentAssignmentEvaluation(assignment, ev);
      const nextRes = computeStudentAssignmentEvaluation(assignment, { scores: avgRes.scores });
      const student = db.users.find((u) => u.id === ev.studentId);
      appliedCount += 1;
      appendAuditLog(db, {
        assignmentId: assignment.id,
        assignmentTitle: assignment.title,
        classId: assignment.classId,
        teamId: ev.teamId || null,
        studentId: ev.studentId,
        studentName: student?.name || ev.studentId,
        actorId: requester.id,
        actorName: requester.name,
        action: 'jury_averaged',
        previousTotal: prevRes.completedCount > 0 ? prevRes.weightedTotal : null,
        newTotal: nextRes.weightedTotal,
        details: `Applied average of ${avgRes.evaluatorCount} judge(s) → ${nextRes.weightedTotal}/100`,
      });
      return {
        ...ev,
        scores: avgRes.scores,
        returned: nextRes.weightedTotal !== prevRes.weightedTotal ? false : ev.returned,
        returnedAt: nextRes.weightedTotal !== prevRes.weightedTotal ? null : ev.returnedAt,
        updatedAt: nowIso,
      };
    });

    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'evaluations' });
    sendJson(res, 200, { success: true, appliedCount });
    return true;
  }

  // Release / Return Draft Grades to Students (Classroom Return Flow)
  if (pathname === '/api/evaluations/return' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const requester = getRequester(db, body.requesterId);
    if (!requester || requester.role !== 'teacher') {
      sendJson(res, 403, { error: 'Only faculty administrators can return grades.' });
      return true;
    }
    const assignment = db.assignments.find((a) => a.id === String(body.assignmentId));
    if (!assignment) {
      sendJson(res, 404, { error: 'Assignment not found.' });
      return true;
    }
    const studentIdFilter = Array.isArray(body.studentIds)
      ? new Set(body.studentIds.map(String))
      : null;
    const teamIdFilter = body.teamId ? String(body.teamId) : null;
    const nowIso = new Date().toISOString();
    const returnedStudents = [];

    db.evaluations = db.evaluations.map((ev) => {
      if (ev.assignmentId !== assignment.id) return ev;
      if (studentIdFilter && !studentIdFilter.has(ev.studentId)) return ev;
      if (teamIdFilter && ev.teamId !== teamIdFilter) return ev;
      const hasScoredEntry =
        Boolean(ev.absent) ||
        Object.values(ev.scores || {}).some(
          (s) => Boolean(s && (s.completed === true || (s.marks !== null && s.marks !== undefined)))
        );
      if (!hasScoredEntry || ev.returned !== false) return ev;
      const student = db.users.find((u) => u.id === ev.studentId);
      const evalRes = computeStudentAssignmentEvaluation(assignment, ev);
      returnedStudents.push({ studentId: ev.studentId, teamId: ev.teamId || undefined });
      appendAuditLog(db, {
        assignmentId: assignment.id,
        assignmentTitle: assignment.title,
        classId: assignment.classId,
        teamId: ev.teamId || null,
        studentId: ev.studentId,
        studentName: student?.name || ev.studentId,
        actorId: requester.id,
        actorName: requester.name,
        action: 'grades_returned',
        previousTotal: evalRes.weightedTotal,
        newTotal: evalRes.weightedTotal,
        details: ev.absent
          ? 'Returned Absent record (0/100)'
          : `Returned final grade (${evalRes.weightedTotal}/100)`,
      });
      return { ...ev, returned: true, returnedAt: nowIso, updatedAt: nowIso };
    });

    for (const target of returnedStudents) {
      pushNotification(db, {
        recipientRole: 'student',
        recipientId: target.studentId,
        classId: assignment.classId,
        teamId: target.teamId,
        assignmentId: assignment.id,
        title: 'Grades Returned',
        message: `Your evaluation marks for "${assignment.title}" have been released by faculty.`,
        type: 'grade_returned',
      });
    }

    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'evaluations' });
    sendJson(res, 200, { success: true, returnedCount: returnedStudents.length });
    return true;
  }

  // 9b. COMMENT BANK (Reusable Feedback Templates — Teacher Only)
  if (pathname === '/api/comment-bank' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const requester = getRequester(db, body.requesterId);
    if (!requester || requester.role !== 'teacher') {
      sendJson(res, 403, { error: 'Only faculty administrators can manage the comment bank.' });
      return true;
    }
    const label = String(body.label || '').trim();
    const text = String(body.text || '').trim();
    if (!label || !text) {
      sendJson(res, 400, { error: 'Label and remark text are required.' });
      return true;
    }
    const item = {
      id: `cb-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      label,
      text,
      createdAt: new Date().toISOString(),
    };
    db.commentBank = [item, ...(db.commentBank || [])];
    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'commentBank' });
    sendJson(res, 201, { success: true, item });
    return true;
  }

  if (pathname.startsWith('/api/comment-bank/') && method === 'DELETE') {
    const itemId = pathname.replace('/api/comment-bank/', '').trim();
    const requesterId = parsedUrl.searchParams.get('requesterId');
    const db = getDb();
    const requester = getRequester(db, requesterId);
    if (!requester || requester.role !== 'teacher') {
      sendJson(res, 403, { error: 'Only faculty administrators can manage the comment bank.' });
      return true;
    }
    db.commentBank = (db.commentBank || []).filter((i) => i.id !== itemId);
    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'commentBank' });
    sendJson(res, 200, { success: true, id: itemId });
    return true;
  }

  // 9c. NOTIFICATIONS (Mark Read)
  if (pathname === '/api/notifications/read' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const requester = getRequester(db, body.requesterId);
    if (!requester) {
      sendJson(res, 401, { error: 'Authentication required.' });
      return true;
    }
    const targetId = body.notificationId ? String(body.notificationId) : null;
    db.notifications = (db.notifications || []).map((n) => {
      if (targetId && n.id !== targetId) return n;
      const readSet = new Set(Array.isArray(n.readBy) ? n.readBy : []);
      readSet.add(requester.id);
      return { ...n, readBy: Array.from(readSet) };
    });
    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'notifications' });
    sendJson(res, 200, { success: true });
    return true;
  }

  // 10. ADMIN COMMENTS (Strictly Admin/Teacher ONLY — Students cannot post comments!)
  if (pathname === '/api/admin-comments' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const requester = getRequester(db, body.authorId || body.requesterId);
    if (!requester || requester.role !== 'teacher') {
      sendJson(res, 403, { error: 'Only faculty administrators can post official evaluator comments.' });
      return true;
    }
    if (!body.assignmentId || !body.targetId || !body.content) {
      sendJson(res, 400, { error: 'Assignment, target, and comment text are required.' });
      return true;
    }

    const comment = {
      id: body.id || `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      assignmentId: String(body.assignmentId),
      targetType: ['team', 'student', 'submission'].includes(body.targetType) ? body.targetType : 'team',
      targetId: String(body.targetId),
      authorId: requester.id,
      authorName: requester.name,
      content: String(body.content).trim(),
      createdAt: new Date().toISOString(),
    };

    db.adminComments = [comment, ...db.adminComments];
    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'adminComments' });
    sendJson(res, 201, { success: true, comment });
    return true;
  }

  if (pathname.startsWith('/api/admin-comments/') && method === 'DELETE') {
    const cmtId = pathname.replace('/api/admin-comments/', '').trim();
    const requesterId = parsedUrl.searchParams.get('requesterId');
    const db = getDb();
    const requester = getRequester(db, requesterId);
    if (!requester || requester.role !== 'teacher') {
      sendJson(res, 403, { error: 'Only faculty administrators can delete evaluator comments.' });
      return true;
    }
    db.adminComments = db.adminComments.filter((c) => c.id !== cmtId);
    await saveDb(db);
    broadcastEvent('STATE_CHANGED', { entity: 'adminComments' });
    sendJson(res, 200, { success: true, id: cmtId });
    return true;
  }

  // 11. AI ACADEMIC ASSISTANT ENDPOINTS
  if (pathname === '/api/assistant/config' && method === 'GET') {
    sendJson(res, 200, getAiConfigStatus());
    return true;
  }

  if (pathname === '/api/assistant/config' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const requester = getRequester(db, body.requesterId);
    if (!requester || requester.role !== 'teacher') {
      sendJson(res, 403, { error: 'Only faculty administrators can configure AI API keys.' });
      return true;
    }
    const status = saveAiConfig({ apiKey: body.apiKey, provider: body.provider });
    sendJson(res, 200, { success: true, ...status });
    return true;
  }

  if (pathname === '/api/assistant/query' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const requester = getRequester(db, body.requesterId);
    if (!requester) {
      sendJson(res, 401, { error: 'Authentication required to query the ClassOS AI Assistant.' });
      return true;
    }
    const result = await queryAcademicAssistant(db, requester, body.query, body.history);
    sendJson(res, 200, result);
    return true;
  }

  // 12. GOOGLE DRIVE DIRECT / CHUNKED UPLOAD & MEDIA STREAMING
  if (pathname === '/api/upload/init' && method === 'POST') {
    try {
      if (!isGDriveConfigured()) {
        sendJson(res, 503, { error: '5TB Google Drive storage is not configured on the server.' });
        return true;
      }
      const body = await parseJsonBody(req);
      const { filename, mimeType, fileSize } = body;
      const proto = req.headers['x-forwarded-proto'] || 'http';
      const clientOrigin =
        req.headers.origin || (req.headers.host ? `${proto}://${req.headers.host}` : undefined);
      const session = await initResumableUploadSession({
        filename: filename || `classos-media-${Date.now()}`,
        mimeType: mimeType || 'application/octet-stream',
        fileSize: Number(fileSize) || 0,
        clientOrigin,
      });
      sendJson(res, 200, {
        success: true,
        uploadId: session.uploadId,
        uploadUri: session.uploadUri,
      });
      return true;
    } catch (err) {
      console.error('[API] Upload init error:', err);
      sendJson(res, 500, { error: err.message || 'Upload initialization failed' });
      return true;
    }
  }

  if (pathname === '/api/upload/complete' && method === 'POST') {
    try {
      if (!isGDriveConfigured()) {
        sendJson(res, 503, { error: '5TB Google Drive storage is not configured on the server.' });
        return true;
      }
      const body = await parseJsonBody(req);
      const { fileId, filename, mimeType, uploadId } = body;
      const result = await finalizeDirectUpload({ fileId, filename, mimeType, uploadId });
      sendJson(res, 200, {
        success: true,
        url: result.directUrl,
        fileId: result.fileId,
        name: result.name,
      });
      return true;
    } catch (err) {
      console.error('[API] Upload finalize error:', err);
      sendJson(res, 500, { error: err.message || 'Upload finalization failed' });
      return true;
    }
  }

  if (pathname === '/api/upload/chunk' && (method === 'PUT' || method === 'POST')) {
    try {
      if (!isGDriveConfigured()) {
        sendJson(res, 503, { error: '5TB Google Drive storage is not configured on the server.' });
        return true;
      }
      const uploadId = parsedUrl.searchParams.get('uploadId') || '';
      const start = Number(parsedUrl.searchParams.get('start'));
      const end = Number(parsedUrl.searchParams.get('end'));
      const total = Number(parsedUrl.searchParams.get('total'));

      if (!uploadId || Number.isNaN(start) || Number.isNaN(end) || !total || end <= start) {
        sendJson(res, 400, { error: 'Invalid chunk range parameters' });
        return true;
      }

      const chunkBuffer = await parseBinaryBody(req, 10 * 1024 * 1024);
      const result = await uploadResumableChunk({
        uploadId,
        chunkBuffer,
        start,
        end,
        total,
      });

      if (result.complete) {
        sendJson(res, 200, {
          success: true,
          complete: true,
          url: result.directUrl,
          fileId: result.fileId,
          name: result.name,
        });
        return true;
      }
      sendJson(res, 200, {
        success: true,
        complete: false,
        uploadedBytes: result.uploadedBytes,
        totalBytes: result.totalBytes,
      });
      return true;
    } catch (err) {
      console.error('[API] Chunk upload error:', err);
      sendJson(res, 500, { error: err.message || 'Chunk upload failed' });
      return true;
    }
  }

  if (pathname === '/api/upload' && method === 'POST') {
    try {
      if (!isGDriveConfigured()) {
        sendJson(res, 503, { error: '5TB Google Drive storage is not configured on the server.' });
        return true;
      }
      const body = await parseJsonBody(req);
      const { filename, mimeType, dataBase64 } = body;
      if (!dataBase64) {
        sendJson(res, 400, { error: 'Missing dataBase64 payload' });
        return true;
      }
      const cleanBase64 = String(dataBase64).replace(/^data:[^;]+;base64,/, '');
      const buffer = Buffer.from(cleanBase64, 'base64');
      const uploaded = await uploadMediaToGDrive({
        buffer,
        filename: filename || `classos-media-${Date.now()}`,
        mimeType: mimeType || 'image/jpeg',
      });
      sendJson(res, 200, {
        success: true,
        url: uploaded.directUrl,
        fileId: uploaded.fileId,
        name: uploaded.name,
      });
      return true;
    } catch (err) {
      console.error('[API] Upload error:', err);
      sendJson(res, 500, { error: err.message || 'Upload failed' });
      return true;
    }
  }

  if (pathname.startsWith('/api/media/') && method === 'GET') {
    const fileId = pathname.replace('/api/media/', '').split('?')[0].trim();
    if (!fileId) {
      sendJson(res, 400, { error: 'Missing file ID' });
      return true;
    }
    try {
      const rangeHeader = req.headers.range;
      const driveRes = await fetchGDriveMediaStream(fileId, rangeHeader);
      if (!driveRes || !driveRes.ok) {
        sendJson(res, driveRes ? driveRes.status : 404, { error: 'Media not found on Google Drive' });
        return true;
      }

      const status = driveRes.status;
      const contentType = driveRes.headers.get('content-type') || 'application/octet-stream';
      const contentLength = driveRes.headers.get('content-length');
      const contentRange = driveRes.headers.get('content-range');

      const headers = {
        'Content-Type': contentType,
        'Content-Disposition': 'inline',
        'Access-Control-Allow-Origin': '*',
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=86400',
      };
      if (contentLength) headers['Content-Length'] = contentLength;
      if (contentRange) headers['Content-Range'] = contentRange;

      res.writeHead(status, headers);
      if (driveRes.body) {
        const reader = driveRes.body.getReader();
        let closed = false;
        req.on('close', () => {
          closed = true;
          reader.cancel().catch(() => {});
        });

        const pump = async () => {
          while (!closed) {
            const { done, value } = await reader.read();
            if (done || closed) break;
            const ok = res.write(value);
            if (!ok) {
              await new Promise((resolve) => res.once('drain', resolve));
            }
          }
          if (!res.writableEnded) res.end();
        };
        pump().catch(() => {
          if (!res.writableEnded) res.end();
        });
      } else {
        res.end();
      }
      return true;
    } catch (err) {
      console.error('[API] Media streaming error:', err);
      sendJson(res, 500, { error: 'Error streaming media' });
      return true;
    }
  }

  sendJson(res, 404, { error: `Unknown API route: ${method} ${pathname}` });
  return true;
}
