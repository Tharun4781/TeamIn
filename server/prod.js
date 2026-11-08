import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { uploadMediaToGDrive, fetchGDriveMediaStream, isGDriveConfigured } from './gdrive.js';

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
  {"roll": "715526106123", "name": "SABITHA T", "dob": "29102008"},
  {"roll": "715526106124", "name": "SAKTHI B", "dob": "10092008"},
  {"roll": "715526106125", "name": "SAMPRADHAN K", "dob": "26092008"},
  {"roll": "715526106126", "name": "SANJAY P S", "dob": "14062008"},
  {"roll": "715526106127", "name": "SANJAY S (15/09/2008)", "dob": "15092008"},
  {"roll": "715526106128", "name": "SANJAY S (20/09/2008)", "dob": "20092008"},
  {"roll": "715526106129", "name": "SANJEEV S", "dob": "28112008"},
  {"roll": "715526106130", "name": "SARAN K", "dob": "23122008"},
  {"roll": "715526106131", "name": "SASIKUMAR S", "dob": "19052008"},
  {"roll": "715526106132", "name": "SEENIVASAN M", "dob": "04042008"},
  {"roll": "715526106133", "name": "SHARAN BALAJE S", "dob": "18022008"},
  {"roll": "715526106134", "name": "SHIYAM GANESH V", "dob": "28112008"},
  {"roll": "715526106135", "name": "SHRI VARSHINI T", "dob": "07062008"},
  {"roll": "715526106136", "name": "SHRUTHI K V", "dob": "09062008"},
  {"roll": "715526106137", "name": "SHYAM KESAV V", "dob": "08082008"},
  {"roll": "715526106138", "name": "SIVA SURYA S", "dob": "02122008"},
  {"roll": "715526106139", "name": "SNEHA K", "dob": "17062008"},
  {"roll": "715526106140", "name": "SRI HARI S", "dob": "09112008"},
  {"roll": "715526106141", "name": "SRI SHANMUGAM P", "dob": "28082008"},
  {"roll": "715526106142", "name": "SRILEKHA K", "dob": "05102008"},
  {"roll": "715526106143", "name": "SRIMATHI T", "dob": "08052008"},
  {"roll": "715526106144", "name": "SRIRAM S", "dob": "11062008"},
  {"roll": "715526106145", "name": "SUBASH M", "dob": "14062008"},
  {"roll": "715526106146", "name": "SUBASHCHANDAR P", "dob": "06082008"},
  {"roll": "715526106147", "name": "SUJITH S", "dob": "18022008"},
  {"roll": "715526106148", "name": "SUMAN B", "dob": "07082008"},
  {"roll": "715526106149", "name": "SURENDHAR S", "dob": "29102008"},
  {"roll": "715526106150", "name": "SURYA PRAKASH S", "dob": "21032008"},
  {"roll": "715526106151", "name": "SUTHEESH K S", "dob": "12082008"},
  {"roll": "715526106152", "name": "SWATHI B", "dob": "26082008"},
  {"roll": "715526106153", "name": "SWATHI R", "dob": "01032008"},
  {"roll": "715526106154", "name": "SWETHA S", "dob": "21042008"},
  {"roll": "715526106155", "name": "THANYASRI M", "dob": "14102008"},
  {"roll": "715526106156", "name": "THARANIDHARAN G S", "dob": "07072008"},
  {"roll": "715526106157", "name": "THARUNIKA A", "dob": "17062008"},
  {"roll": "715526106158", "name": "THASLEEMA S", "dob": "09122008"},
  {"roll": "715526106159", "name": "THEJASHWINI K G", "dob": "23072008"},
  {"roll": "715526106160", "name": "VAISHNAVI M S", "dob": "06032008"},
  {"roll": "715526106161", "name": "VARSHA V", "dob": "04012008"},
  {"roll": "715526106162", "name": "VARSHINI A", "dob": "11092008"},
  {"roll": "715526106163", "name": "VASANTHA KUMAR M", "dob": "25042008"},
  {"roll": "715526106164", "name": "VELMURUGAN S", "dob": "16112008"},
  {"roll": "715526106165", "name": "VENKATESH PRASAD M", "dob": "05112008"},
  {"roll": "715526106166", "name": "VIBIN PRANAV S", "dob": "29102008"},
  {"roll": "715526106167", "name": "VIGNESH A", "dob": "03052008"},
  {"roll": "715526106168", "name": "VIJAY S", "dob": "11082008"},
  {"roll": "715526106169", "name": "VIJAYALAKSHMI K", "dob": "25032008"},
  {"roll": "715526106170", "name": "VIJAYARAGHAVAN A R", "dob": "18092008"},
  {"roll": "715526106171", "name": "VIMAL S", "dob": "11102008"},
  {"roll": "715526106172", "name": "VINITHA M", "dob": "21042008"},
  {"roll": "715526106173", "name": "YASHWANTH S", "dob": "03052008"},
  {"roll": "715526106174", "name": "YOGARAJ K", "dob": "04022008"},
  {"roll": "715526106175", "name": "YUGANATHAN C", "dob": "24082008"},
  {"roll": "715526106176", "name": "YUKESH J", "dob": "13062008"}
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

  const students = ECE_STUDENTS.map((s, idx) => ({
    id: `student-${s.roll}`,
    username: s.roll,
    password: s.dob,
    name: s.name,
    role: 'student',
    roll: s.roll,
    dob: s.dob,
    section: 'Classroom',
    teamId: initialTeams[idx % initialTeams.length].id,
    avatar: `https://api.dicebear.com/7.x/bottts-neutral/svg?seed=${s.roll}`,
    bio: `TeamIn Member • Collaborative engineering & project development.`
  }));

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

function getDb() {
  if (inMemoryDb) return inMemoryDb;
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      const initial = createInitialDatabase();
      const userMap = new Map();
      initial.users.forEach((u) => userMap.set(String(u.id), u));
      if (Array.isArray(parsed.users)) {
        parsed.users.forEach((u) => {
          const ex = userMap.get(String(u.id));
          userMap.set(String(u.id), { ...ex, ...u });
        });
      }
      inMemoryDb = {
        users: Array.from(userMap.values()),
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

  inMemoryDb = createInitialDatabase();
  saveDb(inMemoryDb);
  return inMemoryDb;
}

function saveDb(db) {
  inMemoryDb = db;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error writing DB file:', err);
  }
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
      if (body.length > 10 * 1024 * 1024) {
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

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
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
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');

  if (method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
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
      id: body.id || `post_${Date.now()}_${Math.random().toString(36).substr(2, 7)}`,
      authorId: String(body.authorId),
      teamId: body.teamId ? String(body.teamId) : null,
      type: body.type === 'individual' ? 'individual' : 'team',
      visibility: body.visibility === 'private' ? 'private' : 'public',
      title: String(body.title).trim(),
      caption: String(body.caption).trim(),
      mediaType: body.mediaType || 'none',
      mediaUrl: body.mediaUrl || null,
      contributions: Array.isArray(body.contributions) ? body.contributions : [],
      createdAt: body.createdAt || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    db.posts = [newPost, ...db.posts];
    saveDb(db);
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
    db.messages = [...db.messages, newMsg];
    saveDb(db);
    broadcastEvent('NEW_MESSAGE', newMsg);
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

  // 15. POST /api/upload -> Direct automatic upload to 5TB Google Drive
  if (pathname === '/api/upload' && method === 'POST') {
    try {
      const body = await parseJsonBody(req);
      const { filename, mimeType, dataBase64 } = body;
      if (!dataBase64) {
        return sendJson(res, 400, { error: 'Missing dataBase64 payload' });
      }
      const cleanBase64 = String(dataBase64).replace(/^data:[^;]+;base64,/, '');
      const buffer = Buffer.from(cleanBase64, 'base64');

      if (isGDriveConfigured()) {
        const uploaded = await uploadMediaToGDrive({
          buffer,
          filename: filename || `teamin-media-${Date.now()}`,
          mimeType: mimeType || 'image/jpeg'
        });
        return sendJson(res, 200, { success: true, url: uploaded.directUrl, fileId: uploaded.fileId, name: uploaded.name });
      } else {
        return sendJson(res, 200, { success: true, url: dataBase64, warning: 'Google Drive not configured, kept as local payload' });
      }
    } catch (err) {
      console.error('[API] Upload error:', err);
      return sendJson(res, 500, { error: err.message || 'Upload failed' });
    }
  }

  // 16. GET /api/media/:fileId -> Stream Google Drive video/audio with range support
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
        'Cache-Control': 'public, max-age=86400',
      };
      if (contentLength) headers['Content-Length'] = contentLength;
      if (contentRange) headers['Content-Range'] = contentRange;
      if (status === 206) headers['Accept-Ranges'] = 'bytes';

      res.writeHead(status, headers);
      if (driveRes.body) {
        const reader = driveRes.body.getReader();
        const pump = async () => {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            res.write(value);
          }
          res.end();
        };
        pump().catch(() => res.end());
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
