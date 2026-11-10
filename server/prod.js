import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  uploadMediaToGDrive,
  fetchGDriveMediaStream,
  isGDriveConfigured,
  initResumableUploadSession,
  finalizeDirectUpload,
  uploadResumableChunk,
  loadDbFromGDrive,
  saveDbToGDrive,
} from './gdrive.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const DB_FILE = path.join(DATA_DIR, 'classlink_db.json');
const PORT = process.env.PORT || 5173;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webm': 'audio/webm',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.woff2': 'font/woff2',
};

// 58 Verified ECE Section C Student roster
const ECE_STUDENTS = [
  {"roll": "715526106119", "name": "RITIKA S", "dob": "07082008"},
  {"roll": "715526106120", "name": "ROHAN KUMAR K V", "dob": "04092008"},
  {"roll": "715526106121", "name": "ROHITH KUMAR KANNAN", "dob": "02102008"},
  {"roll": "715526106122", "name": "RUBASRI R", "dob": "04092008"},
  {"roll": "715526106123", "name": "RUMAANA M", "dob": "08102008"},
  {"roll": "715526106124", "name": "SAM DHINAKARAN K", "dob": "04032008"},
  {"roll": "715526106125", "name": "SAMRITHA B", "dob": "28022009"},
  {"roll": "715526106126", "name": "SANJAY J", "dob": "01112008"},
  {"roll": "715526106127", "name": "N R SANJAY PRANAV", "dob": "20102008"},
  {"roll": "715526106128", "name": "S SANJAYKARTHIKEYA", "dob": "21072008"},
  {"roll": "715526106129", "name": "SANJAYSRINIVAS K", "dob": "23072008"},
  {"roll": "715526106130", "name": "SANJIT KARTHIKEYA C", "dob": "23112008"},
  {"roll": "715526106131", "name": "V S SANTHOSH", "dob": "25062008"},
  {"roll": "715526106132", "name": "SARATHI V", "dob": "28022008"},
  {"roll": "715526106133", "name": "SARVESH R N", "dob": "18052009"},
  {"roll": "715526106134", "name": "SASHVANTH R L", "dob": "14072009"},
  {"roll": "715526106135", "name": "SASMITHA V", "dob": "21082008"},
  {"roll": "715526106136", "name": "SELVARAGAVAN S", "dob": "22082009"},
  {"roll": "715526106137", "name": "SHAASHINEE S", "dob": "21052009"},
  {"roll": "715526106138", "name": "SHARUJAN V", "dob": "21052009"},
  {"roll": "715526106139", "name": "SHASHANK P", "dob": "02032009"},
  {"roll": "715526106140", "name": "SHREYA VIJAI", "dob": "24022008"},
  {"roll": "715526106141", "name": "SIDDHARTH S", "dob": "03042008"},
  {"roll": "715526106142", "name": "SIVARANJANI U", "dob": "04112008"},
  {"roll": "715526106143", "name": "SOMESWAR R", "dob": "11032009"},
  {"roll": "715526106144", "name": "SREEMITHA V U", "dob": "10112008"},
  {"roll": "715526106145", "name": "SRI HARI D", "dob": "11102008"},
  {"roll": "715526106146", "name": "SRI NITHISH D", "dob": "31012009"},
  {"roll": "715526106147", "name": "SRIDANYA P", "dob": "27022009"},
  {"roll": "715526106148", "name": "SRISTHIKA L", "dob": "22022009"},
  {"roll": "715526106149", "name": "SUJAN P", "dob": "02032009"},
  {"roll": "715526106150", "name": "SUKHESH M", "dob": "29122008"},
  {"roll": "715526106151", "name": "SURIYA V S", "dob": "23012008"},
  {"roll": "715526106152", "name": "SURUTHIKA R", "dob": "17062009"},
  {"roll": "715526106153", "name": "SUSINILAVAN R", "dob": "05012009"},
  {"roll": "715526106154", "name": "SWETHA K", "dob": "23112008"},
  {"roll": "715526106155", "name": "SWETHA T G R", "dob": "11102008"},
  {"roll": "715526106156", "name": "TARUN S S", "dob": "25112008"},
  {"roll": "715526106157", "name": "THAMARAI SELVAN I", "dob": "25022009"},
  {"roll": "715526106158", "name": "THARUN KUMAR P", "dob": "10092008"},
  {"roll": "715526106159", "name": "THARUN SIVAKUMAR M", "dob": "12072008"},
  {"roll": "715526106160", "name": "THARUNADHITHYA V", "dob": "25092008"},
  {"roll": "715526106161", "name": "THIVYAVARSHINI C", "dob": "15032009"},
  {"roll": "715526106163", "name": "VARSHANA SREE G", "dob": "01042009"},
  {"roll": "715526106164", "name": "VEDHA VIKASHINI D", "dob": "05032009"},
  {"roll": "715526106165", "name": "VETRIVEL T", "dob": "08042009"},
  {"roll": "715526106166", "name": "VIGNESH ATHITHYAN M", "dob": "21092008"},
  {"roll": "715526106167", "name": "VIGNESH SARAVANAN K", "dob": "05062008"},
  {"roll": "715526106168", "name": "VIJAYANISHANTH D", "dob": "07112006"},
  {"roll": "715526106169", "name": "VIKAS KARTHIK S", "dob": "24022008"},
  {"roll": "715526106170", "name": "VIKASH P P", "dob": "11122008"},
  {"roll": "715526106171", "name": "VINOTH BALAJI S", "dob": "19072009"},
  {"roll": "715526106172", "name": "VISHNUCHARAN P", "dob": "20122009"},
  {"roll": "715526106173", "name": "VIVIN M (Edappadi)", "dob": "31122008"},
  {"roll": "715526106174", "name": "VIVIN M (Vadavalli)", "dob": "21012008"},
  {"roll": "715526106175", "name": "YADHUNANDHAN C A M", "dob": "17062008"},
  {"roll": "715526106176", "name": "YASHWANTH K", "dob": "17112008"},
  {"roll": "715526106177", "name": "YOGAMALENI R", "dob": "18022009"}
];

function createInitialDatabase() {
  const superAdmin = {
    id: 'u-admin',
    username: 'admin',
    password: 'admin',
    name: 'Prof. SuperAdmin',
    role: 'teacher',
    section: 'Faculty Instructor',
    teamId: null,
    avatar: 'https://api.dicebear.com/7.x/bottts-neutral/svg?seed=admin',
    bio: 'Faculty Instructor & SuperAdmin for TeamIn.'
  };

  const initialTeams = [
    { id: 'team-iot', name: 'Team Alpha (IoT & Robotics)', description: 'Real-time telemetry, ESP32 microcontrollers & autonomous sensor hubs.', createdAt: '2026-11-01' },
    { id: 'team-vlsi', name: 'Team Beta (Hardware & Architecture)', description: 'Digital logic simulation, FPGA pipelining & system design.', createdAt: '2026-11-01' },
    { id: 'team-dsp', name: 'Team Gamma (Signal & Communications)', description: 'Signal processing, network architecture & communication links.', createdAt: '2026-11-01' },
  ];

  const students = ECE_STUDENTS.map((s, idx) => {
    let teamId = 'team-iot';
    if (idx >= 20 && idx < 40) teamId = 'team-vlsi';
    else if (idx >= 40) teamId = 'team-dsp';

    return {
      id: `u-${s.roll}`,
      username: s.roll,
      password: s.dob,
      name: s.name,
      role: 'student',
      roll: s.roll,
      dob: s.dob,
      section: 'Classroom',
      teamId,
      avatar: `https://api.dicebear.com/7.x/bottts-neutral/svg?seed=${s.roll}`,
      bio: `Roll No: ${s.roll} | TeamIn Member.`
    };
  });

  return {
    users: [superAdmin, ...students],
    teams: initialTeams,
    posts: [],
    ratings: [],
    comments: [],
    messages: [],
    pointsLedger: []
  };
}

let inMemoryDb = null;
let cloudSyncChain = Promise.resolve();
let cloudInitDone = false;

function normalizeUsersWithBaseline(parsedUsers) {
  const initial = createInitialDatabase();
  const userMap = new Map();
  // Seed baseline accounts (Superadmin + 58 students) keyed by lowercase username
  initial.users.forEach((u) => userMap.set(u.username.toLowerCase(), u));
  if (Array.isArray(parsedUsers)) {
    parsedUsers.forEach((u) => {
      if (u && u.username) {
        const key = u.username.toLowerCase();
        const existing = userMap.get(key);
        const canonicalId = (u.role === 'student' && u.roll) ? `u-${u.roll}` : (existing ? existing.id : u.id);
        userMap.set(key, { ...existing, ...u, id: canonicalId });
      }
    });
  }
  return Array.from(userMap.values());
}

function writeDbFileLocally(db) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error writing DB file:', err);
  }
}

function getDb() {
  if (inMemoryDb) return inMemoryDb;
  const initial = createInitialDatabase();
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      inMemoryDb = {
        users: normalizeUsersWithBaseline(parsed.users),
        teams: Array.isArray(parsed.teams) && parsed.teams.length > 0 ? parsed.teams : initial.teams,
        posts: Array.isArray(parsed.posts) ? parsed.posts : [],
        ratings: Array.isArray(parsed.ratings) ? parsed.ratings : [],
        comments: Array.isArray(parsed.comments) ? parsed.comments : [],
        messages: Array.isArray(parsed.messages) ? parsed.messages : [],
        pointsLedger: Array.isArray(parsed.pointsLedger) ? parsed.pointsLedger : [],
      };
      return inMemoryDb;
    }
  } catch (err) {
    console.error('Error loading DB file:', err);
  }

  inMemoryDb = initial;
  writeDbFileLocally(inMemoryDb);
  return inMemoryDb;
}

const cloudInitPromise = (async () => {
  try {
    const localDb = getDb();
    const remoteDb = await loadDbFromGDrive();
    if (remoteDb) {
      inMemoryDb = {
        users: normalizeUsersWithBaseline(remoteDb.users || localDb.users),
        teams: Array.isArray(remoteDb.teams) && remoteDb.teams.length > 0 ? remoteDb.teams : localDb.teams,
        posts: Array.isArray(remoteDb.posts) ? remoteDb.posts : localDb.posts,
        ratings: Array.isArray(remoteDb.ratings) ? remoteDb.ratings : localDb.ratings,
        comments: Array.isArray(remoteDb.comments) ? remoteDb.comments : localDb.comments,
        messages: Array.isArray(remoteDb.messages) ? remoteDb.messages : localDb.messages,
        pointsLedger: Array.isArray(remoteDb.pointsLedger) ? remoteDb.pointsLedger : localDb.pointsLedger,
      };
      writeDbFileLocally(inMemoryDb);
      console.log('[ClassLink DB] Restored live database snapshot from Google Drive.');
    }
  } catch (err) {
    console.warn('[ClassLink DB] Cloud restore skipped:', err?.message || err);
  } finally {
    cloudInitDone = true;
  }
})();

async function ensureDbReady() {
  if (cloudInitDone) return getDb();
  await Promise.race([
    cloudInitPromise,
    new Promise((resolve) => setTimeout(resolve, 4000)),
  ]);
  return getDb();
}

function saveDb(db) {
  inMemoryDb = db;
  writeDbFileLocally(db);
  // Queue serialized async sync to Google Drive so Render free-tier restarts never lose data
  const snapshot = JSON.parse(JSON.stringify(db));
  cloudSyncChain = cloudSyncChain
    .then(() => saveDbToGDrive(snapshot))
    .catch((err) => console.warn('[ClassLink DB] Cloud sync error:', err?.message || err));
  return cloudSyncChain;
}

// SSE Connection Pool
const sseClients = new Set();
setInterval(() => {
  for (const client of sseClients) {
    try {
      client.write(': heartbeat\n\n');
    } catch {
      sseClients.delete(client);
    }
  }
}, 20000);

function broadcastEvent(type, payload) {
  const data = JSON.stringify({ type, payload, timestamp: Date.now() });
  const msg = `data: ${data}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(msg);
    } catch {
      sseClients.delete(client);
    }
  }
}

function parseJsonBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 50 * 1024 * 1024) {
        req.destroy();
        resolve({});
      }
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}'));
      } catch {
        resolve({});
      }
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

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

// Ensure DB is initialized
getDb();

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;
  const method = req.method.toUpperCase();

  // CORS Headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');

  if (method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // Ensure initial cloud DB restore completes before handling API routes
  if (pathname.startsWith('/api/')) {
    await ensureDbReady();
  }

  // API ROUTES
  if (pathname === '/api/state' && method === 'GET') {
    return sendJson(res, 200, getDb());
  }

  if (pathname === '/api/events' && method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    });
    res.write(`data: ${JSON.stringify({ type: 'CONNECTED', timestamp: Date.now() })}\n\n`);
    sseClients.add(res);
    req.on('close', () => sseClients.delete(res));
    return;
  }

  if (pathname === '/api/posts' && method === 'POST') {
    const body = await parseJsonBody(req);
    if (!body.title || !body.caption) {
      return sendJson(res, 400, { error: 'Missing title or caption' });
    }
    const db = getDb();
    const newPost = {
      id: body.id || `p-${Date.now()}-${Math.random().toString(36).substr(2, 7)}`,
      authorId: String(body.authorId),
      teamId: body.teamId ? String(body.teamId) : null,
      type: body.type === 'individual' ? 'individual' : 'team',
      visibility: body.visibility === 'private' ? 'private' : 'public',
      title: String(body.title).trim(),
      caption: String(body.caption).trim(),
      mediaType: body.mediaType || 'none',
      mediaUrl: body.mediaUrl || null,
      contributions: Array.isArray(body.contributions) ? body.contributions : [],
      createdAt: body.createdAt || new Date().toISOString(),
    };
    db.posts = [newPost, ...db.posts.filter((p) => p.id !== newPost.id)];
    await saveDb(db);
    broadcastEvent('NEW_POST', newPost);
    return sendJson(res, 201, { success: true, post: newPost });
  }

  if (pathname.startsWith('/api/posts/') && method === 'DELETE') {
    const postId = pathname.replace('/api/posts/', '');
    const db = getDb();
    db.posts = db.posts.filter((p) => p.id !== postId);
    db.ratings = db.ratings.filter((r) => r.postId !== postId);
    db.comments = db.comments.filter((c) => c.postId !== postId);
    saveDb(db);
    broadcastEvent('DELETE_POST', { postId });
    return sendJson(res, 200, { success: true, postId });
  }

  if (pathname === '/api/messages' && method === 'POST') {
    const body = await parseJsonBody(req);
    if (!body.senderId || !body.receiverId || !body.content) {
      return sendJson(res, 400, { error: 'Missing message fields' });
    }
    const db = getDb();
    const newMsg = {
      id: body.id || `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      senderId: String(body.senderId),
      receiverId: String(body.receiverId),
      content: String(body.content).trim(),
      timestamp: body.timestamp || new Date().toISOString(),
      read: false,
    };
    const isDup = db.messages.some(
      (m) =>
        m.id === newMsg.id ||
        (String(m.senderId) === newMsg.senderId &&
          String(m.receiverId) === newMsg.receiverId &&
          m.content === newMsg.content &&
          Math.abs(new Date(m.timestamp).getTime() - new Date(newMsg.timestamp).getTime()) < 5000)
    );
    if (!isDup) {
      db.messages = [...db.messages, newMsg];
      saveDb(db);
      broadcastEvent('NEW_MESSAGE', newMsg);
    }
    return sendJson(res, 201, { success: true, message: newMsg });
  }

  if (pathname === '/api/messages/read' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    db.messages = db.messages.map((m) =>
      String(m.senderId) === String(body.senderId) && String(m.receiverId) === String(body.receiverId)
        ? { ...m, read: true }
        : m
    );
    saveDb(db);
    broadcastEvent('MESSAGES_READ', { senderId: body.senderId, receiverId: body.receiverId });
    return sendJson(res, 200, { success: true });
  }

  if (pathname === '/api/ratings' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const filtered = db.ratings.filter((r) => !(r.postId === body.postId && r.userId === body.userId));
    const newRating = {
      postId: String(body.postId),
      userId: String(body.userId),
      score: Number(body.score),
      isTeacher: Boolean(body.isTeacher),
      feedbackNote: body.feedbackNote ? String(body.feedbackNote) : undefined,
    };
    db.ratings = [...filtered, newRating];
    saveDb(db);
    broadcastEvent('NEW_RATING', newRating);
    return sendJson(res, 201, { success: true, rating: newRating });
  }

  if (pathname === '/api/comments' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const newComment = {
      id: body.id || `c-${Date.now()}`,
      postId: String(body.postId),
      authorId: String(body.authorId),
      isTeacher: Boolean(body.isTeacher),
      mediaType: body.mediaType || 'text',
      mediaUrl: body.mediaUrl || undefined,
      content: String(body.content),
      createdAt: body.createdAt || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    db.comments = [...db.comments, newComment];
    saveDb(db);
    broadcastEvent('NEW_COMMENT', newComment);
    return sendJson(res, 201, { success: true, comment: newComment });
  }

  if (pathname === '/api/points' && method === 'POST') {
    const body = await parseJsonBody(req);
    const db = getDb();
    const entry = {
      id: body.id || `pts-${Date.now()}`,
      targetType: body.targetType,
      targetId: String(body.targetId),
      amount: Number(body.amount),
      category: String(body.category),
      note: String(body.note),
      awardedBy: String(body.awardedBy || 'admin'),
      createdAt: body.createdAt || new Date().toLocaleDateString(),
    };
    db.pointsLedger = [entry, ...db.pointsLedger];
    saveDb(db);
    broadcastEvent('NEW_POINTS', entry);
    return sendJson(res, 201, { success: true, entry });
  }

  // 10. POST /api/points/bulk -> Bulk Award Points (Class Mode)
  if (pathname === '/api/points/bulk' && method === 'POST') {
    const body = await parseJsonBody(req);
    const entries = Array.isArray(body.entries) ? body.entries : [];
    if (entries.length > 0) {
      const db = getDb();
      const formatted = entries.map((e) => ({
        id: e.id || `pnt-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        targetType: e.targetType,
        targetId: String(e.targetId),
        amount: Number(e.amount),
        category: e.category || 'Class Evaluation',
        note: e.note || '',
        awardedBy: e.awardedBy || 'Prof. SuperAdmin',
        createdAt: e.createdAt || new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      }));
      db.pointsLedger = [...formatted, ...db.pointsLedger];
      saveDb(db);
      broadcastEvent('BULK_POINTS', formatted);
      return sendJson(res, 201, { success: true, count: formatted.length, entries: formatted });
    }
    return sendJson(res, 400, { error: 'No entries provided' });
  }

  // 11. POST /api/teams -> Create new team
  if (pathname === '/api/teams' && method === 'POST') {
    const body = await parseJsonBody(req);
    if (!body.name) {
      return sendJson(res, 400, { error: 'Missing team name' });
    }
    const db = getDb();
    const newTeam = {
      id: body.id || `team-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      name: String(body.name).trim(),
      description: String(body.description || '').trim(),
      createdAt: body.createdAt || new Date().toLocaleDateString(),
    };
    db.teams = [...db.teams, newTeam];

    // Teacher team member assignment
    if (Array.isArray(body.memberIds)) {
      const memberSet = new Set(body.memberIds.map(String));
      for (const user of db.users) {
        if (memberSet.has(user.id)) {
          user.teamId = newTeam.id;
          broadcastEvent('UPDATE_USER', user);
        }
      }
    }

    saveDb(db);
    broadcastEvent('NEW_TEAM', newTeam);
    return sendJson(res, 201, { success: true, team: newTeam });
  }

  // 12. POST /api/teams/edit -> Edit existing team & student assignments
  if ((pathname === '/api/teams/edit' || pathname.startsWith('/api/teams/')) && (method === 'POST' || method === 'PUT')) {
    const body = await parseJsonBody(req);
    const teamId = body.id || pathname.replace('/api/teams/', '').replace('/edit', '').trim();
    if (!teamId || !body.name) {
      return sendJson(res, 400, { error: 'Missing team ID or name' });
    }
    const db = getDb();
    const existing = db.teams.find((t) => t.id === teamId);
    if (!existing) {
      return sendJson(res, 404, { error: 'Team not found' });
    }
    existing.name = String(body.name).trim();
    if (body.description !== undefined) {
      existing.description = String(body.description).trim();
    }

    // Full editing access for team members
    if (Array.isArray(body.memberIds)) {
      const memberSet = new Set(body.memberIds.map(String));
      for (const user of db.users) {
        if (memberSet.has(user.id)) {
          if (user.teamId !== teamId) {
            user.teamId = teamId;
            broadcastEvent('UPDATE_USER', user);
          }
        } else if (user.teamId === teamId) {
          user.teamId = null;
          broadcastEvent('UPDATE_USER', user);
        }
      }
    }

    saveDb(db);
    broadcastEvent('UPDATE_TEAM', existing);
    return sendJson(res, 200, { success: true, team: existing });
  }

  // 13. POST /api/users -> Create new student or admin profile
  if (pathname === '/api/users' && method === 'POST') {
    const body = await parseJsonBody(req);
    if (!body.name || !body.username || !body.password) {
      return sendJson(res, 400, { error: 'Missing required user fields (name, username, password)' });
    }
    const db = getDb();
    const role = body.role === 'teacher' ? 'teacher' : 'student';
    const username = String(body.username).trim();
    const exists = db.users.some((u) => u.username.toLowerCase() === username.toLowerCase());
    if (exists) {
      return sendJson(res, 400, { error: 'Username/Roll number already exists' });
    }
    const newUser = {
      id: body.id || (role === 'teacher' ? 'u-admin-' : 'u-') + Date.now() + '-' + Math.random().toString(36).substr(2, 5),
      username,
      password: String(body.password).trim(),
      name: String(body.name).trim(),
      role,
      roll: role === 'student' ? (body.roll || username) : undefined,
      dob: body.dob || undefined,
      section: body.section || (role === 'teacher' ? 'Faculty Instructor' : 'Classroom'),
      teamId: body.teamId || null,
      avatar: body.avatar || `https://api.dicebear.com/7.x/bottts-neutral/svg?seed=${encodeURIComponent(username)}`,
      bio: body.bio ? String(body.bio).trim() : (role === 'teacher' ? 'Course Instructor & SuperAdmin' : 'TeamIn Member'),
    };
    db.users = [...db.users, newUser];
    saveDb(db);
    broadcastEvent('NEW_USER', newUser);
    return sendJson(res, 201, { success: true, user: newUser });
  }

  // 14. POST /api/users/edit -> Edit user profile
  if (pathname === '/api/users/edit' && method === 'POST') {
    const body = await parseJsonBody(req);
    const userId = String(body.id);
    if (!userId) {
      return sendJson(res, 400, { error: 'Missing user ID' });
    }
    const db = getDb();
    const target = db.users.find((u) => u.id === userId);
    if (!target) {
      return sendJson(res, 404, { error: 'User not found' });
    }
    if (body.name) target.name = String(body.name).trim();
    if (body.username) target.username = String(body.username).trim();
    if (body.roll !== undefined) target.roll = String(body.roll).trim() || target.roll;
    if (body.section !== undefined) target.section = String(body.section).trim();
    if (body.teamId !== undefined) target.teamId = body.teamId || null;
    if (body.bio !== undefined) target.bio = String(body.bio).trim();
    if (body.password) target.password = String(body.password).trim();
    if (body.role) target.role = body.role === 'teacher' ? 'teacher' : 'student';
    saveDb(db);
    broadcastEvent('UPDATE_USER', target);
    return sendJson(res, 200, { success: true, user: target });
  }

  // 15A. POST /api/upload/init -> Initialize CORS-bound Direct Resumable Upload (+ chunk fallback session)
  if (pathname === '/api/upload/init' && method === 'POST') {
    try {
      if (!isGDriveConfigured()) {
        return sendJson(res, 503, { error: '5TB Google Drive storage is not configured on the server.' });
      }
      const body = await parseJsonBody(req);
      const { filename, mimeType, fileSize } = body;
      const proto = req.headers['x-forwarded-proto'] || 'http';
      const clientOrigin = req.headers.origin || (req.headers.host ? `${proto}://${req.headers.host}` : undefined);
      const session = await initResumableUploadSession({
        filename: filename || `teamin-media-${Date.now()}`,
        mimeType: mimeType || 'application/octet-stream',
        fileSize: Number(fileSize) || 0,
        clientOrigin,
      });
      return sendJson(res, 200, {
        success: true,
        uploadId: session.uploadId,
        uploadUri: session.uploadUri,
      });
    } catch (err) {
      console.error('[API] Upload init error:', err);
      return sendJson(res, 500, { error: err.message || 'Upload initialization failed' });
    }
  }

  // 15C. POST /api/upload/complete -> Finalize direct browser-to-Drive upload permissions & return playback URL
  if (pathname === '/api/upload/complete' && method === 'POST') {
    try {
      if (!isGDriveConfigured()) {
        return sendJson(res, 503, { error: '5TB Google Drive storage is not configured on the server.' });
      }
      const body = await parseJsonBody(req);
      const { fileId, filename, mimeType, uploadId } = body;
      const result = await finalizeDirectUpload({ fileId, filename, mimeType, uploadId });
      return sendJson(res, 200, {
        success: true,
        url: result.directUrl,
        fileId: result.fileId,
        name: result.name,
      });
    } catch (err) {
      console.error('[API] Upload finalize error:', err);
      return sendJson(res, 500, { error: err.message || 'Upload finalization failed' });
    }
  }

  // 15B. PUT / POST /api/upload/chunk -> Stream raw binary chunk into Google Drive Resumable Session
  if (pathname === '/api/upload/chunk' && (method === 'PUT' || method === 'POST')) {
    try {
      if (!isGDriveConfigured()) {
        return sendJson(res, 503, { error: '5TB Google Drive storage is not configured on the server.' });
      }
      const uploadId = parsedUrl.searchParams.get('uploadId') || '';
      const start = Number(parsedUrl.searchParams.get('start'));
      const end = Number(parsedUrl.searchParams.get('end'));
      const total = Number(parsedUrl.searchParams.get('total'));

      if (!uploadId || Number.isNaN(start) || Number.isNaN(end) || !total || end <= start) {
        return sendJson(res, 400, { error: 'Invalid chunk range parameters' });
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
        return sendJson(res, 200, {
          success: true,
          complete: true,
          url: result.directUrl,
          fileId: result.fileId,
          name: result.name,
        });
      }
      return sendJson(res, 200, {
        success: true,
        complete: false,
        uploadedBytes: result.uploadedBytes,
        totalBytes: result.totalBytes,
      });
    } catch (err) {
      console.error('[API] Chunk upload error:', err);
      return sendJson(res, 500, { error: err.message || 'Chunk upload failed' });
    }
  }

  // 15. POST /api/upload -> Single-request upload (supports images/audio/smaller files via base64 JSON)
  if (pathname === '/api/upload' && method === 'POST') {
    try {
      if (!isGDriveConfigured()) {
        return sendJson(res, 503, { error: '5TB Google Drive storage is not configured on the server.' });
      }
      const body = await parseJsonBody(req);
      const { filename, mimeType, dataBase64 } = body;
      if (!dataBase64) {
        return sendJson(res, 400, { error: 'Missing dataBase64 payload' });
      }
      const cleanBase64 = String(dataBase64).replace(/^data:[^;]+;base64,/, '');
      const buffer = Buffer.from(cleanBase64, 'base64');

      const uploaded = await uploadMediaToGDrive({
        buffer,
        filename: filename || `teamin-media-${Date.now()}`,
        mimeType: mimeType || 'image/jpeg',
      });
      return sendJson(res, 200, { success: true, url: uploaded.directUrl, fileId: uploaded.fileId, name: uploaded.name });
    } catch (err) {
      console.error('[API] Upload error:', err);
      return sendJson(res, 500, { error: err.message || 'Upload failed' });
    }
  }

  // 16. GET /api/media/:fileId -> Stream Google Drive video/audio with range & backpressure support
  if (pathname.startsWith('/api/media/') && method === 'GET') {
    const fileId = pathname.replace('/api/media/', '').split('?')[0].trim();
    if (!fileId) {
      return sendJson(res, 400, { error: 'Missing file ID' });
    }
    try {
      const rangeHeader = req.headers.range;
      const driveRes = await fetchGDriveMediaStream(fileId, rangeHeader);
      if (!driveRes || !driveRes.ok) {
        return sendJson(res, driveRes ? driveRes.status : 404, { error: 'Media not found on Google Drive' });
      }

      const status = driveRes.status;
      const contentType = driveRes.headers.get('content-type') || 'application/octet-stream';
      const contentLength = driveRes.headers.get('content-length');
      const contentRange = driveRes.headers.get('content-range');

      const headers = {
        'Content-Type': contentType,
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
      return;
    } catch (err) {
      console.error('[API] Media streaming error:', err);
      return sendJson(res, 500, { error: 'Error streaming media' });
    }
  }

  // STATIC FILE SERVING FOR PRODUCTION
  let filePath = path.join(DIST_DIR, pathname === '/' ? 'index.html' : pathname);

  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  // Standalone classlink.html support
  if (pathname === '/classlink.html') {
    const htmlPath = path.join(ROOT_DIR, 'classlink.html');
    if (fs.existsSync(htmlPath)) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      fs.createReadStream(htmlPath).pipe(res);
      return;
    }
  }

  // SPA Fallback: serve dist/index.html
  const indexPath = path.join(DIST_DIR, 'index.html');
  if (fs.existsSync(indexPath)) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(indexPath).pipe(res);
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not Found');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[ClassLink Production Server] Running on http://0.0.0.0:${PORT}`);
});
