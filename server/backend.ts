import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin, ViteDevServer } from 'vite';
import {
  uploadMediaToGDrive,
  fetchGDriveMediaStream,
  isGDriveConfigured,
  initResumableUploadSession,
  finalizeDirectUpload,
  uploadResumableChunk,
} from './gdrive.js';

export interface User {
  id: string;
  username: string;
  password: string;
  name: string;
  role: 'teacher' | 'student';
  roll?: string;
  dob?: string;
  section?: string;
  teamId: string | null;
  avatar: string;
  bio: string;
}

export interface Team {
  id: string;
  name: string;
  description: string;
  createdAt: string;
}

export interface Contribution {
  studentId: string;
  roleDescription: string;
}

export interface Post {
  id: string;
  authorId: string;
  teamId: string | null;
  type: 'team' | 'individual';
  visibility: 'public' | 'private';
  title: string;
  caption: string;
  mediaType: 'image' | 'video' | 'audio' | 'none';
  mediaUrl: string | null;
  contributions: Contribution[];
  createdAt: string;
}

export interface Rating {
  postId: string;
  userId: string;
  score: number;
  isTeacher: boolean;
  feedbackNote?: string;
}

export interface Comment {
  id: string;
  postId: string;
  authorId: string;
  isTeacher: boolean;
  mediaType: 'text' | 'image' | 'audio' | 'video';
  mediaUrl?: string;
  content: string;
  createdAt: string;
}

export interface DirectMessage {
  id: string;
  senderId: string;
  receiverId: string;
  content: string;
  timestamp: string;
  read: boolean;
}

export interface PointsLedgerEntry {
  id: string;
  targetType: 'team' | 'student';
  targetId: string;
  amount: number;
  category: string;
  note: string;
  awardedBy: string;
  createdAt: string;
}

export interface DatabaseSchema {
  users: User[];
  teams: Team[];
  posts: Post[];
  ratings: Rating[];
  comments: Comment[];
  messages: DirectMessage[];
  pointsLedger: PointsLedgerEntry[];
}

// 58 Verified Students from ECE Section C
export const ECE_SECTION_C_RAW = [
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

const INITIAL_TEAMS: Team[] = [
  { id: 'team-iot', name: 'IoT & Embedded Robotics', description: 'Real-time telemetry, ESP32 microcontrollers & autonomous sensor hubs.', createdAt: '01/03/2026' },
  { id: 'team-vlsi', name: 'VLSI & Silicon Architecture', description: 'Verilog HDL simulation, FPGA pipelining & RISC-V softcore units.', createdAt: '01/03/2026' },
  { id: 'team-dsp', name: 'Digital Signal & RF Wireless', description: 'Filter synthesis, Fourier spectrograms & SDR 5G links.', createdAt: '01/03/2026' },
];

const SUPERADMIN_USER: User = {
  id: 'u-admin',
  username: 'admin',
  password: 'admin',
  name: 'Prof. SuperAdmin',
  role: 'teacher',
  section: 'Faculty Instructor',
  teamId: null,
  avatar: 'https://api.dicebear.com/7.x/bottts-neutral/svg?seed=admin',
  bio: 'Faculty Instructor & SuperAdmin for TeamIn.',
};

function createInitialDatabase(): DatabaseSchema {
  const seededStudents: User[] = ECE_SECTION_C_RAW.map((s, idx) => {
    let teamId: string | null = null;
    if (idx < 20) teamId = 'team-iot';
    else if (idx < 40) teamId = 'team-vlsi';
    else teamId = 'team-dsp';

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
      bio: `TeamIn Member • Collaborative engineering & project development.`,
    };
  });

  return {
    users: [SUPERADMIN_USER, ...seededStudents],
    teams: INITIAL_TEAMS,
    posts: [],
    ratings: [],
    comments: [],
    messages: [],
    pointsLedger: [],
  };
}

const DB_FILE = path.resolve(process.cwd(), 'data', 'classlink_db.json');

let inMemoryDb: DatabaseSchema | null = null;

function getDb(): DatabaseSchema {
  if (inMemoryDb) return inMemoryDb;
  try {
    if (fs.existsSync(DB_FILE)) {
      const content = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(content);
      // Guarantee initial accounts always exist
      const initial = createInitialDatabase();
      const userMap = new Map<string, User>();
      initial.users.forEach(u => userMap.set(u.username.toLowerCase(), u));
      if (Array.isArray(parsed.users)) {
        parsed.users.forEach((u: User) => {
          userMap.set(u.username.toLowerCase(), { ...userMap.get(u.username.toLowerCase()), ...u });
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
    console.error('[ClassLink DB] Error reading database from file:', err);
  }

  inMemoryDb = createInitialDatabase();
  saveDb(inMemoryDb);
  return inMemoryDb;
}

function saveDb(db: DatabaseSchema) {
  inMemoryDb = db;
  try {
    const dir = path.dirname(DB_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
  } catch (err) {
    console.error('[ClassLink DB] Error persisting database to file:', err);
  }
}

// Active Server-Sent Events (SSE) connections for zero-latency real-time sync
const sseClients = new Set<ServerResponse>();

// Ping all SSE clients every 20s to keep connection open across ngrok & proxies
const heartbeatInterval = setInterval(() => {
  for (const client of sseClients) {
    try {
      client.write(': heartbeat\n\n');
    } catch {
      sseClients.delete(client);
    }
  }
}, 20000);
if (heartbeatInterval.unref) {
  heartbeatInterval.unref();
}

export function broadcastEvent(type: string, payload: any) {
  const data = JSON.stringify({ type, payload, timestamp: Date.now() });
  const message = `data: ${data}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(message);
    } catch {
      sseClients.delete(client);
    }
  }
}

function parseJsonBody(req: IncomingMessage): Promise<any> {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      // Safety limit: 50MB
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

function parseBinaryBody(req: IncomingMessage, maxBytes = 10 * 1024 * 1024): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let aborted = false;
    req.on('data', (chunk: Buffer) => {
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

function sendJson(res: ServerResponse, statusCode: number, data: any) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

export function classLinkApiPlugin(): Plugin {
  return {
    name: 'classlink-backend-api',
    configureServer(server: ViteDevServer) {
      // Ensure DB is initialized immediately
      getDb();

      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
        const rawUrl = req.url || '';
        const parsedUrl = new URL(rawUrl, 'http://localhost');
        const url = parsedUrl.pathname;
        const method = req.method?.toUpperCase() || 'GET';

        // Handle CORS preflight
        if (method === 'OPTIONS' && url.startsWith('/api/')) {
          res.writeHead(204, {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
          });
          res.end();
          return;
        }

        // 1. GET /api/state -> Full persistent state
        if (url === '/api/state' && method === 'GET') {
          const db = getDb();
          sendJson(res, 200, db);
          return;
        }

        // 2. GET /api/events -> Ultra-fast Real-time Server-Sent Events (SSE)
        if (url === '/api/events' && method === 'GET') {
          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
            'Access-Control-Allow-Origin': '*',
          });
          res.write(`data: ${JSON.stringify({ type: 'CONNECTED', timestamp: Date.now() })}\n\n`);
          sseClients.add(res);

          req.on('close', () => {
            sseClients.delete(res);
          });
          return;
        }

        // 3. POST /api/posts -> Create new post
        if (url === '/api/posts' && method === 'POST') {
          const body = await parseJsonBody(req);
          if (!body.title || !body.caption) {
            sendJson(res, 400, { error: 'Missing title or caption' });
            return;
          }
          const db = getDb();
          const newPost: Post = {
            id: body.id || 'p-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
            authorId: String(body.authorId),
            teamId: body.teamId || null,
            type: body.type || 'team',
            visibility: body.visibility || 'public',
            title: String(body.title).trim(),
            caption: String(body.caption).trim(),
            mediaType: body.mediaType || 'none',
            mediaUrl: body.mediaUrl || null,
            contributions: Array.isArray(body.contributions) ? body.contributions : [],
            createdAt: body.createdAt || new Date().toISOString(),
          };

          db.posts = [newPost, ...db.posts.filter((p) => p.id !== newPost.id)];
          saveDb(db);
          broadcastEvent('NEW_POST', newPost);
          sendJson(res, 201, { ok: true, post: newPost });
          return;
        }

        // 4. DELETE /api/posts/:id -> Delete a post (remains until deleted)
        if (url.startsWith('/api/posts/') && method === 'DELETE') {
          const postId = url.replace('/api/posts/', '').trim();
          const db = getDb();
          const initialLength = db.posts.length;
          db.posts = db.posts.filter((p) => p.id !== postId);
          db.comments = db.comments.filter((c) => c.postId !== postId);
          db.ratings = db.ratings.filter((r) => r.postId !== postId);

          if (db.posts.length !== initialLength) {
            saveDb(db);
            broadcastEvent('DELETE_POST', { postId });
          }
          sendJson(res, 200, { ok: true, postId });
          return;
        }

        // 5. POST /api/messages -> Instant 1-on-1 Direct Message
        if (url === '/api/messages' && method === 'POST') {
          const body = await parseJsonBody(req);
          if (!body.content || !body.senderId || !body.receiverId) {
            sendJson(res, 400, { error: 'Missing message fields' });
            return;
          }
          const db = getDb();
          const newMsg: DirectMessage = {
            id: body.id || 'msg_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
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
            // Broadcast instantly to all clients
            broadcastEvent('NEW_MESSAGE', newMsg);
          }
          sendJson(res, 201, { ok: true, message: newMsg });
          return;
        }

        // 6. POST /api/messages/read -> Mark messages read
        if (url === '/api/messages/read' && method === 'POST') {
          const body = await parseJsonBody(req);
          const { senderId, receiverId } = body;
          if (senderId && receiverId) {
            const db = getDb();
            db.messages = db.messages.map((m) =>
              String(m.senderId) === String(senderId) && String(m.receiverId) === String(receiverId)
                ? { ...m, read: true }
                : m
            );
            saveDb(db);
            broadcastEvent('MESSAGES_READ', { senderId, receiverId });
          }
          sendJson(res, 200, { ok: true });
          return;
        }

        // 7. POST /api/ratings -> Score post 1-10
        if (url === '/api/ratings' && method === 'POST') {
          const body = await parseJsonBody(req);
          const { postId, userId, score, isTeacher, feedbackNote } = body;
          if (!postId || !userId || score === undefined) {
            sendJson(res, 400, { error: 'Invalid rating payload' });
            return;
          }
          const db = getDb();
          const filtered = db.ratings.filter((r) => !(r.postId === postId && r.userId === userId));
          const newRating: Rating = {
            postId,
            userId,
            score: Number(score),
            isTeacher: Boolean(isTeacher),
            feedbackNote: feedbackNote || undefined,
          };
          db.ratings = [...filtered, newRating];
          saveDb(db);
          broadcastEvent('NEW_RATING', newRating);
          sendJson(res, 200, { ok: true, rating: newRating });
          return;
        }

        // 8. POST /api/comments -> Add comment / audio note
        if (url === '/api/comments' && method === 'POST') {
          const body = await parseJsonBody(req);
          const { postId, authorId, content, mediaType, mediaUrl, isTeacher } = body;
          if (!postId || !authorId || (!content && !mediaUrl)) {
            sendJson(res, 400, { error: 'Invalid comment payload' });
            return;
          }
          const db = getDb();
          const newComment: Comment = {
            id: body.id || 'c-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5),
            postId,
            authorId: String(authorId),
            isTeacher: Boolean(isTeacher),
            mediaType: mediaType || 'text',
            mediaUrl: mediaUrl || undefined,
            content: content || '',
            createdAt: body.createdAt || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          };
          db.comments = [...db.comments, newComment];
          saveDb(db);
          broadcastEvent('NEW_COMMENT', newComment);
          sendJson(res, 201, { ok: true, comment: newComment });
          return;
        }

        // 9. POST /api/points -> Award teacher points
        if (url === '/api/points' && method === 'POST') {
          const body = await parseJsonBody(req);
          const { targetType, targetId, amount, category, note, awardedBy } = body;
          if (!targetType || !targetId || !amount) {
            sendJson(res, 400, { error: 'Invalid points payload' });
            return;
          }
          const db = getDb();
          const newEntry: PointsLedgerEntry = {
            id: body.id || 'pnt-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5),
            targetType,
            targetId,
            amount: Number(amount),
            category: category || 'Evaluation',
            note: note || '',
            awardedBy: awardedBy || 'Prof. SuperAdmin',
            createdAt: body.createdAt || new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          };
          db.pointsLedger = [newEntry, ...db.pointsLedger];
          saveDb(db);
          broadcastEvent('NEW_POINTS', newEntry);
          sendJson(res, 201, { ok: true, entry: newEntry });
          return;
        }

        // 10. POST /api/points/bulk -> Bulk Award Points (Class Mode)
        if (url === '/api/points/bulk' && method === 'POST') {
          const body = await parseJsonBody(req);
          const entries: PointsLedgerEntry[] = Array.isArray(body.entries) ? body.entries : [];
          if (entries.length > 0) {
            const db = getDb();
            const formatted: PointsLedgerEntry[] = entries.map((e) => ({
              id: e.id || 'pnt-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5),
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
            sendJson(res, 201, { ok: true, count: formatted.length, entries: formatted });
            return;
          }
          sendJson(res, 400, { error: 'No entries provided' });
          return;
        }

        // 11. POST /api/teams -> Create new team
        if (url === '/api/teams' && method === 'POST') {
          const body = await parseJsonBody(req);
          if (!body.name) {
            sendJson(res, 400, { error: 'Missing team name' });
            return;
          }
          const db = getDb();
          const newTeam: Team = {
            id: body.id || 'team-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5),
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
          sendJson(res, 201, { ok: true, team: newTeam });
          return;
        }

        // 12. POST /api/teams/edit -> Edit existing team & student assignments
        if ((url === '/api/teams/edit' || url.startsWith('/api/teams/')) && (method === 'POST' || method === 'PUT')) {
          const body = await parseJsonBody(req);
          const teamId = body.id || url.replace('/api/teams/', '').replace('/edit', '').trim();
          if (!teamId || !body.name) {
            sendJson(res, 400, { error: 'Missing team ID or name' });
            return;
          }
          const db = getDb();
          const existing = db.teams.find((t) => t.id === teamId);
          if (!existing) {
            sendJson(res, 404, { error: 'Team not found' });
            return;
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
          sendJson(res, 200, { ok: true, team: existing });
          return;
        }

        // 13. POST /api/users -> Create new student or admin profile
        if (url === '/api/users' && method === 'POST') {
          const body = await parseJsonBody(req);
          if (!body.name || !body.username || !body.password) {
            sendJson(res, 400, { error: 'Missing required user fields (name, username, password)' });
            return;
          }
          const db = getDb();
          const role: 'teacher' | 'student' = body.role === 'teacher' ? 'teacher' : 'student';
          const username = String(body.username).trim();
          const exists = db.users.some((u) => u.username.toLowerCase() === username.toLowerCase());
          if (exists) {
            sendJson(res, 400, { error: 'Username/Roll number already exists' });
            return;
          }
          const newUser: User = {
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
          sendJson(res, 201, { ok: true, user: newUser });
          return;
        }

        // 14. POST /api/users/edit -> Edit user profile
        if (url === '/api/users/edit' && method === 'POST') {
          const body = await parseJsonBody(req);
          const userId = String(body.id);
          if (!userId) {
            sendJson(res, 400, { error: 'Missing user ID' });
            return;
          }
          const db = getDb();
          const target = db.users.find((u) => u.id === userId);
          if (!target) {
            sendJson(res, 404, { error: 'User not found' });
            return;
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
          sendJson(res, 200, { ok: true, user: target });
          return;
        }

        // 15A. POST /api/upload/init -> Initialize CORS-bound Direct Resumable Upload (+ chunk fallback session)
        if (url === '/api/upload/init' && method === 'POST') {
          try {
            if (!isGDriveConfigured()) {
              sendJson(res, 503, { error: '5TB Google Drive storage is not configured on the server.' });
              return;
            }
            const body = await parseJsonBody(req);
            const { filename, mimeType, fileSize } = body;
            const proto = (req.headers['x-forwarded-proto'] as string) || 'http';
            const clientOrigin =
              (req.headers.origin as string | undefined) ||
              (req.headers.host ? `${proto}://${req.headers.host}` : undefined);
            const session = await initResumableUploadSession({
              filename: filename || `teamin-media-${Date.now()}`,
              mimeType: mimeType || 'application/octet-stream',
              fileSize: Number(fileSize) || 0,
              clientOrigin,
            });
            sendJson(res, 200, {
              success: true,
              uploadId: session.uploadId,
              uploadUri: session.uploadUri,
            });
            return;
          } catch (err: any) {
            console.error('[API] Upload init error:', err);
            sendJson(res, 500, { error: err.message || 'Upload initialization failed' });
            return;
          }
        }

        // 15C. POST /api/upload/complete -> Finalize direct browser-to-Drive upload permissions & return URL
        if (url === '/api/upload/complete' && method === 'POST') {
          try {
            if (!isGDriveConfigured()) {
              sendJson(res, 503, { error: '5TB Google Drive storage is not configured on the server.' });
              return;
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
            return;
          } catch (err: any) {
            console.error('[API] Upload finalize error:', err);
            sendJson(res, 500, { error: err.message || 'Upload finalization failed' });
            return;
          }
        }

        // 15B. PUT / POST /api/upload/chunk -> Stream raw binary chunk into Google Drive Resumable Session
        if (url === '/api/upload/chunk' && (method === 'PUT' || method === 'POST')) {
          try {
            if (!isGDriveConfigured()) {
              sendJson(res, 503, { error: '5TB Google Drive storage is not configured on the server.' });
              return;
            }
            const uploadId = parsedUrl.searchParams.get('uploadId') || '';
            const start = Number(parsedUrl.searchParams.get('start'));
            const end = Number(parsedUrl.searchParams.get('end'));
            const total = Number(parsedUrl.searchParams.get('total'));

            if (!uploadId || Number.isNaN(start) || Number.isNaN(end) || !total || end <= start) {
              sendJson(res, 400, { error: 'Invalid chunk range parameters' });
              return;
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
              return;
            }
            sendJson(res, 200, {
              success: true,
              complete: false,
              uploadedBytes: result.uploadedBytes,
              totalBytes: result.totalBytes,
            });
            return;
          } catch (err: any) {
            console.error('[API] Chunk upload error:', err);
            sendJson(res, 500, { error: err.message || 'Chunk upload failed' });
            return;
          }
        }

        // 15. POST /api/upload -> Single-request upload to 5TB Google Drive
        if (url === '/api/upload' && method === 'POST') {
          try {
            if (!isGDriveConfigured()) {
              sendJson(res, 503, { error: '5TB Google Drive storage is not configured on the server.' });
              return;
            }
            const body = await parseJsonBody(req);
            const { filename, mimeType, dataBase64 } = body;
            if (!dataBase64) {
              sendJson(res, 400, { error: 'Missing dataBase64 payload' });
              return;
            }
            const cleanBase64 = String(dataBase64).replace(/^data:[^;]+;base64,/, '');
            const buffer = Buffer.from(cleanBase64, 'base64');

            const uploaded = await uploadMediaToGDrive({
              buffer,
              filename: filename || `teamin-media-${Date.now()}`,
              mimeType: mimeType || 'image/jpeg'
            });
            sendJson(res, 200, { success: true, url: uploaded.directUrl, fileId: uploaded.fileId, name: uploaded.name });
            return;
          } catch (err: any) {
            console.error('[API] Upload error:', err);
            sendJson(res, 500, { error: err.message || 'Upload failed' });
            return;
          }
        }

        // 16. GET /api/media/:fileId -> Stream Google Drive video/audio with range & backpressure support
        if (url.startsWith('/api/media/') && method === 'GET') {
          const fileId = url.replace('/api/media/', '').split('?')[0].trim();
          if (!fileId) {
            sendJson(res, 400, { error: 'Missing file ID' });
            return;
          }
          try {
            const rangeHeader = req.headers.range as string | undefined;
            const driveRes = await fetchGDriveMediaStream(fileId, rangeHeader);
            if (!driveRes || !driveRes.ok) {
              sendJson(res, driveRes?.status || 404, { error: 'Media not found on Google Drive' });
              return;
            }

            const status = driveRes.status;
            const contentType = driveRes.headers.get('content-type') || 'application/octet-stream';
            const contentLength = driveRes.headers.get('content-length');
            const contentRange = driveRes.headers.get('content-range');

            const headers: Record<string, string> = {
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
                    await new Promise<void>((resolve) => res.once('drain', resolve));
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
          } catch (err: any) {
            console.error('[API] Media streaming error:', err);
            sendJson(res, 500, { error: 'Error streaming media' });
            return;
          }
        }

        // Pass to next middleware (Vite static / index.html / HMR)
        next();
      });
    },
  };
}
