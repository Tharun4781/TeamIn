import React, { useState, useEffect, useMemo, useRef } from 'react';
import confetti from 'canvas-confetti';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import {
  GraduationCap,
  Search,
  Award,
  Trophy,
  LogOut,
  Compass,
  FileText,
  Users,
  UserCheck,
  Plus,
  Star,
  MessageSquare,
  Share2,
  ThumbsUp,
  FileDown,
  X,
  Mic,
  Send,
  AlertCircle,
  MessageCircle,
  Upload,
  Radio,
  Clock,
  Trash2,
  Edit3,
  UserPlus,
  FolderPlus,
  Sliders
} from 'lucide-react';

// ============================================================================
// 1. DATA SCHEMA & VERIFIED INITIAL ROSTER OF 58 STUDENTS
// ============================================================================

export type Role = 'teacher' | 'student';

export interface User {
  id: string;
  username: string; // Roll number for students or 'admin'
  password: string; // DOB (ddmmyyyy) for students or 'admin'
  name: string;
  role: Role;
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
  timestamp: string; // ISO 8601 string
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

export interface AppState {
  users: User[];
  teams: Team[];
  posts: Post[];
  ratings: Rating[];
  comments: Comment[];
  messages: DirectMessage[];
  pointsLedger: PointsLedgerEntry[];
}

export interface ToastMessage {
  id: string;
  title: string;
  message: string;
  type: 'success' | 'info' | 'purple' | 'coral' | 'cyan';
}

// 58 Verified Classroom Students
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
  { id: 'team-iot', name: 'IoT & Embedded Robotics', description: 'Real-time telemetry, microcontrollers & autonomous sensor hubs.', createdAt: '01/03/2026' },
  { id: 'team-vlsi', name: 'VLSI & Silicon Architecture', description: 'Verilog HDL simulation, FPGA pipelining & processor units.', createdAt: '01/03/2026' },
  { id: 'team-dsp', name: 'Digital Signal & RF Wireless', description: 'Filter synthesis, Fourier spectrograms & SDR communications.', createdAt: '01/03/2026' },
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
  bio: 'Faculty Incharge & SuperAdmin.',
};

// Seed all 58 students into initial state
function createInitialState(): AppState {
  const seededStudents: User[] = ECE_SECTION_C_RAW.map((s, idx) => {
    // Distribute among teams for rich collaboration or let unassigned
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
      bio: `Roll No: ${s.roll} | TeamIn Member.`,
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

const STORAGE_KEY = 'teamin_state';
const BACKUP_STORAGE_KEY = 'teamin_backup';
const SESSION_KEY = 'teamin_session';
const MESSAGES_KEY = 'teamin_messages';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

// High-speed cross-tab BroadcastChannel for real-time memory synchronization
let syncChannel: BroadcastChannel | null = null;
try {
  if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
    syncChannel = new BroadcastChannel('teamin_sync_channel');
  }
} catch (e) {}

// Format file size neatly for progress indicator
function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

// Precise Date & Time formatter for Posts
function formatPostDateTime(rawDate: string | undefined): { dateTimeFull: string; dateStr: string; timeStr: string; relative: string } {
  if (!rawDate) return { dateTimeFull: 'Recently', dateStr: 'Recently', timeStr: '', relative: 'Just now' };

  const parsed = new Date(rawDate);
  if (isNaN(parsed.getTime())) {
    return { dateTimeFull: rawDate, dateStr: rawDate, timeStr: '', relative: rawDate };
  }

  const now = new Date();
  const diffSec = Math.floor((now.getTime() - parsed.getTime()) / 1000);
  let relative = 'Just now';
  if (diffSec >= 60 && diffSec < 3600) {
    relative = `${Math.floor(diffSec / 60)}m ago`;
  } else if (diffSec >= 3600 && diffSec < 86400) {
    relative = `${Math.floor(diffSec / 3600)}h ago`;
  } else if (diffSec >= 86400) {
    relative = `${Math.floor(diffSec / 86400)}d ago`;
  }

  const dateStr = parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const timeStr = parsed.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  return { dateTimeFull: `${dateStr} • ${timeStr}`, dateStr, timeStr, relative };
}

// Resilient Post Merger: Ensures newly uploaded or local posts never disappear when server syncs
function mergePosts(serverPosts: Post[], localPosts: Post[]): Post[] {
  const map = new Map<string, Post>();
  (serverPosts || []).forEach((p) => {
    if (p && p.id) map.set(p.id, p);
  });
  (localPosts || []).forEach((p) => {
    if (p && p.id && !map.has(p.id)) {
      map.set(p.id, p);
    }
  });
  return Array.from(map.values()).sort((a, b) => {
    const timeA = new Date(a.createdAt).getTime() || 0;
    const timeB = new Date(b.createdAt).getTime() || 0;
    return timeB - timeA;
  });
}

// Resilient Direct Message Merger: Eliminates duplicate message glitches
function mergeMessages(serverMsgs: DirectMessage[], localMsgs: DirectMessage[]): DirectMessage[] {
  const map = new Map<string, DirectMessage>();
  (serverMsgs || []).forEach((m) => {
    if (m && m.id) map.set(m.id, m);
  });
  (localMsgs || []).forEach((m) => {
    if (!m || !m.id) return;
    const isDup = Array.from(map.values()).some(
      (em) =>
        em.id === m.id ||
        (String(em.senderId) === String(m.senderId) &&
          String(em.receiverId) === String(m.receiverId) &&
          em.content === m.content &&
          Math.abs(new Date(em.timestamp).getTime() - new Date(m.timestamp).getTime()) < 5000)
    );
    if (!isDup) {
      map.set(m.id, m);
    }
  });
  return purgeExpiredMessages(
    Array.from(map.values()).sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    )
  );
}

// Resilient User Merger: Strict 58 verified students roster + faculty admins
function mergeUsers(serverUsers: User[], localUsers: User[]): User[] {
  const map = new Map<string, User>();
  (localUsers || []).forEach((u) => {
    if (u && u.username) map.set(u.username.toLowerCase(), u);
  });
  (serverUsers || []).forEach((u) => {
    if (u && u.username) {
      const key = u.username.toLowerCase();
      const existing = map.get(key);
      const canonicalId = (u.role === 'student' && u.roll) ? `u-${u.roll}` : (existing ? existing.id : u.id);
      map.set(key, { ...existing, ...u, id: canonicalId });
    }
  });
  return Array.from(map.values());
}

// 30-day automated purge routine
function purgeExpiredMessages(messages: DirectMessage[]): DirectMessage[] {
  const now = Date.now();
  return (messages || []).filter(
    (m) => (now - new Date(m.timestamp).getTime()) <= THIRTY_DAYS_MS
  );
}

// Safely load state from localStorage without ever wiping existing posts or missing accounts
function loadSavedAppState(): AppState {
  const initial = createInitialState();
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem(BACKUP_STORAGE_KEY) ||
      localStorage.getItem('classlink_state') ||
      localStorage.getItem('classlink_ece_section_c');
    const rawMessages =
      localStorage.getItem(MESSAGES_KEY) ||
      localStorage.getItem('classlink_messages');
    let parsed: any = null;
    if (raw) {
      try {
        parsed = JSON.parse(raw);
      } catch (e) {
        parsed = null;
      }
    }

    // Always merge baseline verified users (admin + 58 students) keyed by lowercase username
    const userMap = new Map<string, User>();
    initial.users.forEach((u) => userMap.set(u.username.toLowerCase(), u));
    if (parsed && Array.isArray(parsed.users)) {
      parsed.users.forEach((u: User) => {
        if (u && u.username) {
          const key = u.username.toLowerCase();
          const existing = userMap.get(key);
          const canonicalId = (u.role === 'student' && u.roll) ? `u-${u.roll}` : (existing ? existing.id : u.id);
          userMap.set(key, { ...existing, ...u, id: canonicalId });
        }
      });
    }
    const finalUsers = Array.from(userMap.values());

    let finalMessages: DirectMessage[] = [];
    if (rawMessages) {
      try {
        const parsedMsgs = JSON.parse(rawMessages);
        if (Array.isArray(parsedMsgs)) finalMessages = parsedMsgs;
      } catch (e) {}
    } else if (parsed && Array.isArray(parsed.messages)) {
      finalMessages = parsed.messages;
    }

    return {
      users: finalUsers,
      teams: parsed && Array.isArray(parsed.teams) && parsed.teams.length > 0 ? parsed.teams : initial.teams,
      // Fall back to empty array ONLY if key/array does not exist. Never wipe posts on page reload or logout.
      posts: parsed && Array.isArray(parsed.posts) ? parsed.posts : [],
      ratings: parsed && Array.isArray(parsed.ratings) ? parsed.ratings : [],
      comments: parsed && Array.isArray(parsed.comments) ? parsed.comments : [],
      messages: purgeExpiredMessages(finalMessages),
      pointsLedger: parsed && Array.isArray(parsed.pointsLedger) ? parsed.pointsLedger : [],
    };
  } catch (e) {
    console.error('Error reading state from localStorage:', e);
  }
  return initial;
}

// Safe state writer that protects messages and prevents quota crashes
function saveAppStateToStorage(state: AppState) {
  try {
    try {
      localStorage.setItem(MESSAGES_KEY, JSON.stringify(state.messages));
    } catch (e) {
      console.warn('Could not save messages to MESSAGES_KEY:', e);
    }
    const stateStr = JSON.stringify(state);
    localStorage.setItem(STORAGE_KEY, stateStr);
    localStorage.setItem(BACKUP_STORAGE_KEY, stateStr);
  } catch (e) {
    console.warn('Full state save exceeded quota; saving lightweight state without heavy media:', e);
    try {
      const lightweightState = {
        ...state,
        posts: state.posts.map((p) => ({
          ...p,
          mediaUrl: p.mediaUrl && p.mediaUrl.length > 500000 ? null : p.mediaUrl,
        })),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lightweightState));
    } catch (err) {
      console.error('Failed to save lightweight state:', err);
    }
  }

  // Cross-tab broadcast
  if (syncChannel) {
    try {
      syncChannel.postMessage({ type: 'SYNC_STATE', payload: state });
    } catch (e) {}
  }
}

// ============================================================================
// CLIENT-SERVER REAL-TIME API CLIENT (FOR NGROK & CROSS-DEVICE PERSISTENCE)
// ============================================================================

async function apiFetchState(): Promise<AppState | null> {
  try {
    const res = await fetch('/api/state');
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function apiCreatePost(post: Post): Promise<boolean> {
  try {
    const res = await fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(post),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function apiDeletePost(postId: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/posts/${postId}`, {
      method: 'DELETE',
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function apiSendMessage(message: DirectMessage): Promise<DirectMessage | null> {
  try {
    const res = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(message),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.message || message;
  } catch {
    return null;
  }
}

async function apiMarkMessagesRead(senderId: string, receiverId: string): Promise<void> {
  try {
    await fetch('/api/messages/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senderId, receiverId }),
    });
  } catch {}
}

async function apiSubmitRating(rating: Rating): Promise<boolean> {
  try {
    const res = await fetch('/api/ratings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(rating),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function apiAddComment(comment: Comment): Promise<boolean> {
  try {
    const res = await fetch('/api/comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(comment),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function apiAwardPoints(entry: PointsLedgerEntry): Promise<boolean> {
  try {
    const res = await fetch('/api/points', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function apiAwardBulkPoints(entries: PointsLedgerEntry[]): Promise<boolean> {
  try {
    const res = await fetch('/api/points/bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entries }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function apiCreateTeam(team: { id?: string; name: string; description: string; memberIds?: string[] }): Promise<Team | null> {
  try {
    const res = await fetch('/api/teams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(team),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.team || null;
  } catch {
    return null;
  }
}

async function apiUpdateTeam(team: { id: string; name: string; description?: string; memberIds?: string[] }): Promise<Team | null> {
  try {
    const res = await fetch('/api/teams/edit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(team),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.team || null;
  } catch {
    return null;
  }
}

function xhrPut(
  url: string,
  body: Blob,
  contentType: string,
  onBytes?: (loaded: number, total: number) => void,
  signal?: AbortSignal
): Promise<any> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Upload cancelled by user.', 'AbortError'));
      return;
    }

    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url, true);
    xhr.setRequestHeader('Content-Type', contentType || 'application/octet-stream');

    const onAbort = () => {
      try {
        xhr.abort();
      } catch {}
      reject(new DOMException('Upload cancelled by user.', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });

    xhr.upload.onprogress = (e) => {
      if (onBytes) {
        onBytes(e.loaded, e.lengthComputable && e.total > 0 ? e.total : body.size);
      }
    };

    xhr.onload = () => {
      signal?.removeEventListener('abort', onAbort);
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(xhr.responseText ? JSON.parse(xhr.responseText) : {});
        } catch {
          resolve({});
        }
      } else {
        let msg = `Upload failed (HTTP ${xhr.status})`;
        try {
          const parsed = JSON.parse(xhr.responseText);
          if (parsed?.error?.message) msg = parsed.error.message;
          else if (parsed?.error) msg = String(parsed.error);
        } catch {}
        const err: any = new Error(msg);
        err.status = xhr.status;
        reject(err);
      }
    };

    xhr.onerror = () => {
      signal?.removeEventListener('abort', onAbort);
      const err: any = new Error('Network or CORS connection interrupted during upload');
      err.status = 0;
      reject(err);
    };

    xhr.onabort = () => {
      signal?.removeEventListener('abort', onAbort);
      reject(new DOMException('Upload cancelled by user.', 'AbortError'));
    };

    xhr.send(body);
  });
}

async function apiUploadFile(
  file: Blob,
  filename: string,
  mimeType: string,
  onProgress?: (percent: number, uploadedBytes: number, totalBytes: number) => void,
  signal?: AbortSignal
): Promise<string> {
  if (!file || file.size === 0) {
    throw new Error('Cannot upload an empty file.');
  }

  const safeFilename = filename || `teamin-${Date.now()}`;
  const safeMime = mimeType || file.type || 'application/octet-stream';
  const total = file.size;

  // 1. Get CORS-authorized direct Google Drive Resumable Upload URI from backend
  const initRes = await fetch('/api/upload/init', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      filename: safeFilename,
      mimeType: safeMime,
      fileSize: total,
    }),
  });

  if (!initRes.ok) {
    const errData = await initRes.json().catch(() => ({}));
    throw new Error(errData.error || `Failed to start cloud upload (HTTP ${initRes.status})`);
  }

  const { uploadId, uploadUri } = await initRes.json();
  if (!uploadId) {
    throw new Error('Server did not return an upload session ID.');
  }

  // 2. PRIMARY FAST PATH: 1-Hop Direct Browser -> Google Drive Edge CDN (full ISP speed + smooth KB progress)
  if (uploadUri) {
    try {
      const driveData = await xhrPut(
        uploadUri,
        file,
        safeMime,
        (loaded) => {
          if (onProgress) {
            const clamped = Math.min(loaded, total);
            onProgress(Math.min(99, Math.round((clamped / total) * 100)), clamped, total);
          }
        },
        signal
      );

      if (driveData?.id) {
        const completeRes = await fetch('/api/upload/complete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            fileId: driveData.id,
            filename: safeFilename,
            mimeType: safeMime,
            uploadId,
          }),
        });
        if (!completeRes.ok) {
          const errJson = await completeRes.json().catch(() => ({}));
          throw new Error(errJson.error || `Failed to finalize Drive permissions (HTTP ${completeRes.status})`);
        }
        const finalData = await completeRes.json();
        if (finalData?.url) {
          if (onProgress) onProgress(100, total, total);
          return finalData.url;
        }
      }
    } catch (directErr: any) {
      if (directErr?.name === 'AbortError' || signal?.aborted) {
        throw directErr;
      }
      console.warn('[Direct GDrive Upload] Falling back to chunked server relay:', directErr?.message || directErr);
    }
  }

  // 3. RESILIENT FALLBACK: Server-relayed 4 MiB / 2 MiB XHR chunk streaming (also smooth byte progress)
  const fallbackInitRes = await fetch('/api/upload/init', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      filename: safeFilename,
      mimeType: safeMime,
      fileSize: total,
    }),
  });
  if (!fallbackInitRes.ok) {
    const errData = await fallbackInitRes.json().catch(() => ({}));
    throw new Error(errData.error || `Fallback upload init failed (HTTP ${fallbackInitRes.status})`);
  }
  const { uploadId: fallbackUploadId } = await fallbackInitRes.json();

  const chunkSize = total >= 50 * 1024 * 1024 ? 4 * 1024 * 1024 : 2 * 1024 * 1024;
  for (let start = 0; start < total; start += chunkSize) {
    if (signal?.aborted) {
      throw new DOMException('Upload cancelled by user.', 'AbortError');
    }
    const end = Math.min(start + chunkSize, total);
    const chunkBlob = file.slice(start, end);

    let lastErr: any = null;
    let chunkData: any = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      if (signal?.aborted) {
        throw new DOMException('Upload cancelled by user.', 'AbortError');
      }
      try {
        chunkData = await xhrPut(
          `/api/upload/chunk?uploadId=${encodeURIComponent(fallbackUploadId)}&start=${start}&end=${end}&total=${total}`,
          chunkBlob,
          'application/octet-stream',
          (loaded) => {
            if (onProgress) {
              const overall = Math.min(start + loaded, total);
              onProgress(Math.min(99, Math.round((overall / total) * 100)), overall, total);
            }
          },
          signal
        );
        lastErr = null;
        break;
      } catch (err: any) {
        if (err?.name === 'AbortError' || signal?.aborted) {
          throw err;
        }
        lastErr = err;
        await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
      }
    }

    if (lastErr) {
      throw lastErr;
    }

    if (chunkData?.complete && chunkData?.url) {
      if (onProgress) onProgress(100, total, total);
      return chunkData.url;
    }
  }

  throw new Error('Upload completed all chunks without receiving a Google Drive URL.');
}

async function apiCreateUser(user: Partial<User>): Promise<User | null> {
  try {
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(user),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.user || null;
  } catch {
    return null;
  }
}

async function apiUpdateUser(user: Partial<User> & { id: string }): Promise<User | null> {
  try {
    const res = await fetch('/api/users/edit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(user),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.user || null;
  } catch {
    return null;
  }
}

// ============================================================================
// 2. MAIN APPLICATION COMPONENT
// ============================================================================

export function App() {
  const [appState, setAppState] = useState<AppState>(() => loadSavedAppState());

  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    try {
      // Session-based authentication: strictly sessionStorage
      return sessionStorage.getItem(SESSION_KEY) || null;
    } catch {
      return null;
    }
  });

  // Routing Views
  const [currentView, setCurrentView] = useState<'feed' | 'teams' | 'students' | 'student-profile' | 'team-profile'>('feed');
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [feedFilter, setFeedFilter] = useState<'all' | 'teams' | 'solo'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // Modals state
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [postModalType, setPostModalType] = useState<'team' | 'individual'>('team');
  const [isAwardModalOpen, setIsAwardModalOpen] = useState(false);
  const [awardTarget, setAwardTarget] = useState<{ type: 'student' | 'team'; id: string } | null>(null);
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);

  // Teacher Team & User Management State
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [teamToEdit, setTeamToEdit] = useState<Team | null>(null);
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [userToEdit, setUserToEdit] = useState<User | null>(null);
  const [userModalInitialRole, setUserModalInitialRole] = useState<'student' | 'teacher'>('student');

  // Direct Messaging Drawer State
  const [isDmOpen, setIsDmOpen] = useState(false);
  const [activeChatUserId, setActiveChatUserId] = useState<string | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Mobile Search Modal state
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);

  // Sync to LocalStorage (Persist safely)
  useEffect(() => {
    saveAppStateToStorage(appState);
  }, [appState]);

  // Strictly session-based persistence (closes on tab/browser close)
  useEffect(() => {
    try {
      if (currentUserId) {
        sessionStorage.setItem(SESSION_KEY, currentUserId);
        localStorage.removeItem(SESSION_KEY);
      } else {
        sessionStorage.removeItem(SESSION_KEY);
        localStorage.removeItem(SESSION_KEY);
      }
    } catch (e) {
      console.error('Failed to sync session:', e);
    }
  }, [currentUserId]);

  // 1. Initial State Fetch from Backend Server (ngrok & multi-device sync)
  useEffect(() => {
    apiFetchState().then((serverState) => {
      if (serverState) {
        setAppState((prev) => ({
          ...prev,
          users: mergeUsers(serverState.users || [], prev.users),
          teams: serverState.teams && serverState.teams.length > 0 ? serverState.teams : prev.teams,
          posts: mergePosts(serverState.posts || [], prev.posts),
          ratings: Array.isArray(serverState.ratings) ? serverState.ratings : prev.ratings,
          comments: Array.isArray(serverState.comments) ? serverState.comments : prev.comments,
          messages: mergeMessages(serverState.messages || [], prev.messages),
          pointsLedger: Array.isArray(serverState.pointsLedger) ? serverState.pointsLedger : prev.pointsLedger,
        }));
      }
    });
  }, []);

  // 2. High-speed Real-Time Server-Sent Events (SSE) Stream across ngrok & local devices
  useEffect(() => {
    let eventSource: EventSource | null = null;
    let reconnectTimer: any = null;

    const setupSse = () => {
      try {
        eventSource = new EventSource('/api/events');

        eventSource.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (!data || !data.type) return;

            if (data.type === 'NEW_POST' && data.payload) {
              setAppState((prev) => ({
                ...prev,
                posts: mergePosts([data.payload], prev.posts),
              }));
            } else if (data.type === 'DELETE_POST' && data.payload?.postId) {
              setAppState((prev) => ({
                ...prev,
                posts: prev.posts.filter((p) => p.id !== data.payload.postId),
                comments: prev.comments.filter((c) => c.postId !== data.payload.postId),
                ratings: prev.ratings.filter((r) => r.postId !== data.payload.postId),
              }));
            } else if (data.type === 'NEW_MESSAGE' && data.payload) {
              setAppState((prev) => ({
                ...prev,
                messages: mergeMessages([data.payload], prev.messages),
              }));
            } else if (data.type === 'MESSAGES_READ' && data.payload) {
              const { senderId, receiverId } = data.payload;
              setAppState((prev) => ({
                ...prev,
                messages: prev.messages.map((m) =>
                  String(m.senderId) === String(senderId) && String(m.receiverId) === String(receiverId)
                    ? { ...m, read: true }
                    : m
                ),
              }));
            } else if (data.type === 'NEW_RATING' && data.payload) {
              setAppState((prev) => {
                const filtered = prev.ratings.filter(
                  (r) => !(r.postId === data.payload.postId && r.userId === data.payload.userId)
                );
                return { ...prev, ratings: [...filtered, data.payload] };
              });
            } else if (data.type === 'NEW_COMMENT' && data.payload) {
              setAppState((prev) => {
                const exists = prev.comments.some((c) => c.id === data.payload.id);
                if (exists) return prev;
                return { ...prev, comments: [...prev.comments, data.payload] };
              });
            } else if (data.type === 'NEW_POINTS' && data.payload) {
              setAppState((prev) => {
                const exists = prev.pointsLedger.some((e) => e.id === data.payload.id);
                if (exists) return prev;
                return { ...prev, pointsLedger: [data.payload, ...prev.pointsLedger] };
              });
            } else if (data.type === 'BULK_POINTS' && Array.isArray(data.payload)) {
              setAppState((prev) => {
                const newIds = new Set(data.payload.map((e: any) => e.id));
                const filtered = prev.pointsLedger.filter((e) => !newIds.has(e.id));
                return { ...prev, pointsLedger: [...data.payload, ...filtered] };
              });
            } else if (data.type === 'NEW_TEAM' && data.payload) {
              setAppState((prev) => {
                const exists = prev.teams.some((t) => t.id === data.payload.id);
                if (exists) return prev;
                return { ...prev, teams: [...prev.teams, data.payload] };
              });
            } else if (data.type === 'UPDATE_TEAM' && data.payload) {
              setAppState((prev) => ({
                ...prev,
                teams: prev.teams.map((t) => (t.id === data.payload.id ? { ...t, ...data.payload } : t)),
              }));
            } else if (data.type === 'NEW_USER' && data.payload) {
              setAppState((prev) => ({
                ...prev,
                users: mergeUsers([data.payload], prev.users),
              }));
            } else if (data.type === 'UPDATE_USER' && data.payload) {
              setAppState((prev) => ({
                ...prev,
                users: prev.users.map((u) => (u.id === data.payload.id ? { ...u, ...data.payload } : u)),
              }));
            }
          } catch (e) {
            console.error('SSE JSON parsing error:', e);
          }
        };

        eventSource.onerror = () => {
          if (eventSource) eventSource.close();
          reconnectTimer = setTimeout(setupSse, 3000);
        };
      } catch (e) {
        console.error('SSE setup error:', e);
      }
    };

    setupSse();

    // Background sync fallback every 6 seconds
    const interval = setInterval(() => {
      apiFetchState().then((serverState) => {
        if (serverState) {
          setAppState((prev) => ({
            ...prev,
            users: mergeUsers(serverState.users || [], prev.users),
            teams: serverState.teams && serverState.teams.length > 0 ? serverState.teams : prev.teams,
            posts: mergePosts(serverState.posts || [], prev.posts),
            ratings: Array.isArray(serverState.ratings) ? serverState.ratings : prev.ratings,
            comments: Array.isArray(serverState.comments) ? serverState.comments : prev.comments,
            messages: mergeMessages(serverState.messages || [], prev.messages),
            pointsLedger: Array.isArray(serverState.pointsLedger) ? serverState.pointsLedger : prev.pointsLedger,
          }));
        }
      });
    }, 6000);

    return () => {
      if (eventSource) eventSource.close();
      if (reconnectTimer) clearTimeout(reconnectTimer);
      clearInterval(interval);
    };
  }, []);

  // High-speed cross-tab BroadcastChannel listener
  useEffect(() => {
    if (!syncChannel) return;
    const handleChannelMessage = (ev: MessageEvent) => {
      if (ev.data && ev.data.type === 'SYNC_STATE' && ev.data.payload) {
        const incoming = ev.data.payload;
        setAppState((prev) => ({
          ...prev,
          posts: mergePosts(incoming.posts || [], prev.posts),
          messages: mergeMessages(incoming.messages || [], prev.messages),
          ratings: Array.isArray(incoming.ratings) ? incoming.ratings : prev.ratings,
          comments: Array.isArray(incoming.comments) ? incoming.comments : prev.comments,
          pointsLedger: Array.isArray(incoming.pointsLedger) ? incoming.pointsLedger : prev.pointsLedger,
        }));
      }
    };
    syncChannel.addEventListener('message', handleChannelMessage);
    return () => syncChannel?.removeEventListener('message', handleChannelMessage);
  }, []);

  // Window Focus listener: Re-sync state when user returns or clicks into tab
  useEffect(() => {
    const handleWindowFocus = () => {
      apiFetchState().then((serverState) => {
        if (serverState) {
          setAppState((prev) => ({
            ...prev,
            users: mergeUsers(serverState.users || [], prev.users),
            posts: mergePosts(serverState.posts || [], prev.posts),
            ratings: Array.isArray(serverState.ratings) ? serverState.ratings : prev.ratings,
            comments: Array.isArray(serverState.comments) ? serverState.comments : prev.comments,
            messages: mergeMessages(serverState.messages || [], prev.messages),
            pointsLedger: Array.isArray(serverState.pointsLedger) ? serverState.pointsLedger : prev.pointsLedger,
          }));
        }
      });
    };
    window.addEventListener('focus', handleWindowFocus);
    return () => window.removeEventListener('focus', handleWindowFocus);
  }, []);

  const currentUser = useMemo(() => {
    return appState.users.find((u) => u.id === currentUserId) || null;
  }, [appState.users, currentUserId]);

  // Calculate unread direct messages
  const unreadDmCount = useMemo(() => {
    if (!currentUser) return 0;
    return appState.messages.filter(
      (m) => String(m.receiverId) === String(currentUser.id) && !m.read
    ).length;
  }, [appState.messages, currentUser]);

  const showToast = (title: string, message: string, type: ToastMessage['type'] = 'success') => {
    const id = 'toast-' + Date.now() + Math.random().toString(36).substring(2, 5);
    setToasts((prev) => [...prev, { id, title, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  // Points calculation helpers
  const getUserPoints = (userId: string): number => {
    return appState.pointsLedger
      .filter((entry) => entry.targetType === 'student' && entry.targetId === userId)
      .reduce((acc, entry) => acc + entry.amount, 0);
  };

  const getTeamPoints = (teamId: string): number => {
    return appState.pointsLedger
      .filter((entry) => entry.targetType === 'team' && entry.targetId === teamId)
      .reduce((acc, entry) => acc + entry.amount, 0);
  };

  const handleLogin = (user: User) => {
    // Re-sync latest posts, messages, ledger upon login so new user immediately sees everything
    const latest = loadSavedAppState();
    setAppState(latest);
    setCurrentUserId(user.id);
    showToast(`Welcome, ${user.name}!`, `Authenticated as ${user.role === 'teacher' ? 'Superadmin' : user.roll || 'Student'}.`, 'purple');
  };

  const handleLogout = () => {
    try {
      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.clear();
      localStorage.removeItem(SESSION_KEY);
    } catch (e) {}
    setCurrentUserId(null);
    setCurrentView('feed');
    setIsDmOpen(false);
    showToast('Session Ended', 'Logged out successfully. Safe to close browser tab.', 'info');
  };

  const navigateTo = (view: 'feed' | 'teams' | 'students' | 'student-profile' | 'team-profile', id?: string) => {
    setCurrentView(view);
    if (id) setSelectedProfileId(id);
    setIsSearchOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openDmWithUser = (targetUserId: string) => {
    setActiveChatUserId(targetUserId);
    setIsDmOpen(true);
  };

  const handleRatePost = async (postId: string, score: number, note?: string) => {
    if (!currentUser) return;
    const newRating: Rating = {
      postId,
      userId: currentUser.id,
      score,
      isTeacher: currentUser.role === 'teacher',
      feedbackNote: note,
    };
    setAppState((prev) => {
      const filtered = prev.ratings.filter((r) => !(r.postId === postId && r.userId === currentUser.id));
      const updated = {
        ...prev,
        ratings: [...filtered, newRating],
      };
      saveAppStateToStorage(updated);
      return updated;
    });
    await apiSubmitRating(newRating);
    showToast('Score Submitted', `Rated ${score}/10!`, 'success');
  };

  const handleAddComment = async (postId: string, content: string, mediaType: any, mediaUrl?: string) => {
    if (!currentUser) return;
    const newC: Comment = {
      id: 'c-' + Date.now(),
      postId,
      authorId: currentUser.id,
      isTeacher: currentUser.role === 'teacher',
      mediaType,
      mediaUrl,
      content,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setAppState((prev) => {
      const updated = { ...prev, comments: [...prev.comments, newC] };
      saveAppStateToStorage(updated);
      return updated;
    });
    await apiAddComment(newC);
    showToast(currentUser.role === 'teacher' ? 'Instructor Feedback Pinned' : 'Comment Posted', 'Comment saved.', currentUser.role === 'teacher' ? 'purple' : 'success');
  };

  const handleDeletePost = async (postId: string) => {
    setAppState((prev) => {
      const updated = {
        ...prev,
        posts: prev.posts.filter((p) => p.id !== postId),
        ratings: prev.ratings.filter((r) => r.postId !== postId),
        comments: prev.comments.filter((c) => c.postId !== postId),
      };
      saveAppStateToStorage(updated);
      return updated;
    });
    await apiDeletePost(postId);
    showToast('Post Deleted', 'Post permanently removed from classroom.', 'coral');
  };

  // Teacher Team Management Handler (Full Editing Access: Name, Description & Member Roster)
  const handleSaveTeam = async (teamData: { id?: string; name: string; description: string; memberIds?: string[] }) => {
    if (teamData.id) {
      // Edit existing team
      const teamId = teamData.id;
      setAppState((prev) => {
        const updatedTeams = prev.teams.map((t) =>
          t.id === teamId ? { ...t, name: teamData.name, description: teamData.description } : t
        );
        let updatedUsers = prev.users;
        if (teamData.memberIds) {
          const memberSet = new Set(teamData.memberIds);
          updatedUsers = prev.users.map((u) => {
            if (u.role !== 'student') return u;
            if (memberSet.has(u.id)) {
              return { ...u, teamId };
            } else if (u.teamId === teamId) {
              return { ...u, teamId: null };
            }
            return u;
          });
        }
        const updated = { ...prev, teams: updatedTeams, users: updatedUsers };
        saveAppStateToStorage(updated);
        return updated;
      });
      await apiUpdateTeam({
        id: teamId,
        name: teamData.name,
        description: teamData.description,
        memberIds: teamData.memberIds,
      });
      showToast('Team Updated', `"${teamData.name}" details and team members updated.`, 'success');
    } else {
      // Create new team
      const newTeamId = 'team-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4);
      const newTeam: Team = {
        id: newTeamId,
        name: teamData.name,
        description: teamData.description,
        createdAt: new Date().toLocaleDateString(),
      };
      setAppState((prev) => {
        let updatedUsers = prev.users;
        if (teamData.memberIds && teamData.memberIds.length > 0) {
          const memberSet = new Set(teamData.memberIds);
          updatedUsers = prev.users.map((u) => {
            if (u.role === 'student' && memberSet.has(u.id)) {
              return { ...u, teamId: newTeamId };
            }
            return u;
          });
        }
        const updated = { ...prev, teams: [...prev.teams, newTeam], users: updatedUsers };
        saveAppStateToStorage(updated);
        return updated;
      });
      await apiCreateTeam({ ...newTeam, memberIds: teamData.memberIds });
      showToast('Team Created', `"${newTeam.name}" has been created with assigned students.`, 'success');
    }
    setIsTeamModalOpen(false);
    setTeamToEdit(null);
  };

  // Quick Member Add / Remove handlers for Teachers inside TeamProfileView
  const handleRemoveMemberFromTeam = async (studentId: string, _teamId?: string) => {
    const student = appState.users.find((u) => u.id === studentId);
    setAppState((prev) => {
      const updatedUsers = prev.users.map((u) => (u.id === studentId ? { ...u, teamId: null } : u));
      const updated = { ...prev, users: updatedUsers };
      saveAppStateToStorage(updated);
      return updated;
    });
    await apiUpdateUser({ id: studentId, teamId: null });
    showToast('Member Removed', `${student?.name || 'Student'} removed from team.`, 'coral');
  };

  const handleAddMemberToTeam = async (studentId: string, teamId: string) => {
    const student = appState.users.find((u) => u.id === studentId);
    setAppState((prev) => {
      const updatedUsers = prev.users.map((u) => (u.id === studentId ? { ...u, teamId } : u));
      const updated = { ...prev, users: updatedUsers };
      saveAppStateToStorage(updated);
      return updated;
    });
    await apiUpdateUser({ id: studentId, teamId });
    showToast('Member Added', `${student?.name || 'Student'} added to team.`, 'success');
  };

  // User Provisioning & Edit Handler (Student / Faculty)
  const handleSaveUser = async (userData: {
    id?: string;
    name: string;
    username: string;
    password?: string;
    role: 'student' | 'teacher';
    roll?: string;
    section?: string;
    teamId?: string | null;
    bio?: string;
  }) => {
    if (userData.id) {
      // Editing existing student/faculty profile
      setAppState((prev) => {
        const updatedUsers = prev.users.map((u) => {
          if (u.id === userData.id) {
            return {
              ...u,
              name: userData.name.trim(),
              username: userData.username.trim(),
              password: userData.password ? userData.password.trim() : u.password,
              role: userData.role,
              roll: userData.role === 'student' ? (userData.roll || userData.username).trim() : u.roll,
              section: userData.section ? userData.section.trim() : u.section,
              teamId: userData.teamId !== undefined ? userData.teamId : u.teamId,
              bio: userData.bio !== undefined ? userData.bio.trim() : u.bio,
            };
          }
          return u;
        });
        const updated = { ...prev, users: updatedUsers };
        saveAppStateToStorage(updated);
        return updated;
      });
      await apiUpdateUser({
        id: userData.id,
        name: userData.name.trim(),
        username: userData.username.trim(),
        password: userData.password ? userData.password.trim() : undefined,
        role: userData.role,
        roll: userData.role === 'student' ? (userData.roll || userData.username).trim() : undefined,
        section: userData.section ? userData.section.trim() : undefined,
        teamId: userData.teamId !== undefined ? userData.teamId : null,
        bio: userData.bio !== undefined ? userData.bio.trim() : undefined,
      });
      showToast('Profile Updated', `Profile details for ${userData.name} updated successfully!`, 'success');
    } else {
      // Creating brand new profile (Student or Faculty / Admin)
      const newUser: User = {
        id: userData.role === 'student' && (userData.roll || userData.username)
          ? `u-${(userData.roll || userData.username).trim()}`
          : (userData.role === 'teacher' ? 'u-admin-' : 'u-') + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
        username: userData.username.trim(),
        password: (userData.password || '123456').trim(),
        name: userData.name.trim(),
        role: userData.role,
        roll: userData.role === 'student' ? (userData.roll || userData.username).trim() : undefined,
        section: userData.section || (userData.role === 'teacher' ? 'Faculty Instructor' : 'Classroom'),
        teamId: userData.teamId || null,
        avatar: `https://api.dicebear.com/7.x/bottts-neutral/svg?seed=${encodeURIComponent(userData.username)}`,
        bio: userData.bio || (userData.role === 'teacher' ? 'Faculty Instructor & Course Administrator' : 'TeamIn Member'),
      };
      setAppState((prev) => {
        const updated = { ...prev, users: mergeUsers([newUser], prev.users) };
        saveAppStateToStorage(updated);
        return updated;
      });
      await apiCreateUser(newUser);
      showToast(
        userData.role === 'teacher' ? 'Faculty Admin Created!' : 'Student Profile Created',
        `Account created for ${newUser.name}. Username: ${newUser.username}`,
        'purple'
      );
    }
    setIsUserModalOpen(false);
    setUserToEdit(null);
  };

  // Bulk Points Award Handler for Class Mode
  const handleBulkAwardPoints = async (entries: PointsLedgerEntry[]) => {
    if (!entries || entries.length === 0) return;
    setAppState((prev) => {
      const updated = { ...prev, pointsLedger: [...entries, ...prev.pointsLedger] };
      saveAppStateToStorage(updated);
      return updated;
    });
    try {
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
    } catch (e) {}
    await apiAwardBulkPoints(entries);
    showToast('Class Evaluation Complete', `Awarded points to ${entries.length} targets!`, 'purple');
    setIsAwardModalOpen(false);
    setAwardTarget(null);
  };

  // ============================================================================
  // VIEW A: LOGIN SCREEN (Rendered ONLY if no active session)
  // ============================================================================
  if (!currentUser) {
    return <LoginScreen users={appState.users} onLogin={handleLogin} />;
  }

  // ============================================================================
  // LOGGED IN SHELL
  // ============================================================================
  const isTeacher = currentUser.role === 'teacher';
  const userTeam = appState.teams.find((t) => t.id === currentUser.teamId);

  return (
    <div className="min-h-screen bg-[#FAF7EE] text-black font-sans flex flex-col selection:bg-[#FFE600] selection:text-black">
      
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-[#FAF7EE] border-b-3 border-black shadow-[4px_4px_0px_0px_#000000]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-2 sm:gap-3">
          
          {/* Logo & Section Pill */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button onClick={() => navigateTo('feed')} className="flex items-center gap-2 sm:gap-2.5 text-left focus:outline-none group">
              <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl overflow-hidden border-2 border-black shadow-[2px_2px_0px_0px_#000000] sm:shadow-[3px_3px_0px_0px_#000000] flex items-center justify-center group-hover:translate-x-[1px] group-hover:translate-y-[1px] transition-all shrink-0 bg-[#FFE600] p-0.5">
                <img src="/teamin-logo-neobrutalism.svg" alt="TeamIn Logo" className="w-full h-full object-contain" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap">
                  <span className="font-extrabold text-base sm:text-xl tracking-tight text-black">TeamIn</span>
                  {isTeacher ? (
                    <span className="hidden sm:inline-block font-mono text-[10px] font-black bg-[#C084FC] text-black px-1.5 py-0.2 border border-black shadow-[1.5px_1.5px_0px_0px_#000]">
                      Faculty Instructor
                    </span>
                  ) : (
                    <span className="hidden sm:inline-block font-mono text-[10px] font-black bg-[#A3E635] text-black px-1.5 py-0.2 border border-black shadow-[1.5px_1.5px_0px_0px_#000] truncate max-w-[180px]">
                      {currentUser.roll || currentUser.username} • {userTeam?.name || 'Unassigned'}
                    </span>
                  )}
                </div>
                <p className="hidden sm:block text-[10px] font-mono font-bold tracking-wider text-neutral-600 uppercase">
                  Unified Team & Classroom Network
                </p>
              </div>
            </button>
          </div>

          {/* Universal Search Bar */}
          <div className="flex-1 max-w-sm relative hidden md:block">
            <div className="relative">
              <input
                type="text"
                placeholder="Search students, roll no, teams, posts..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setIsSearchOpen(true);
                }}
                onFocus={() => setIsSearchOpen(true)}
                className="w-full bg-white text-black placeholder-neutral-500 text-xs font-mono font-bold pl-9 pr-8 py-2 border-2 border-black shadow-[3px_3px_0px_0px_#000000] focus:outline-none focus:bg-[#FFFDEB]"
              />
              <Search className="w-4 h-4 text-black absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              {searchQuery && (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setIsSearchOpen(false);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-black"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Dropdown Results */}
            {isSearchOpen && searchQuery && (
              <SearchDropdown
                appState={appState}
                query={searchQuery}
                onNavigate={navigateTo}
              />
            )}
          </div>

          {/* Navigation Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            
            <div className="hidden lg:flex items-center gap-1 font-mono text-xs font-bold">
              <button
                onClick={() => navigateTo('feed')}
                className={`px-3 py-1.5 border-2 transition-all flex items-center gap-1 ${
                  currentView === 'feed'
                    ? 'bg-black text-white border-black shadow-[2px_2px_0px_0px_#000000]'
                    : 'bg-white text-black border-black hover:bg-neutral-100'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Feed</span>
              </button>

              <button
                onClick={() => navigateTo('teams')}
                className={`px-3 py-1.5 border-2 transition-all flex items-center gap-1 ${
                  currentView === 'teams'
                    ? 'bg-black text-white border-black shadow-[2px_2px_0px_0px_#000000]'
                    : 'bg-white text-black border-black hover:bg-neutral-100'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Teams</span>
              </button>

              <button
                onClick={() => navigateTo('students')}
                className={`px-3 py-1.5 border-2 transition-all flex items-center gap-1 ${
                  currentView === 'students'
                    ? 'bg-black text-white border-black shadow-[2px_2px_0px_0px_#000000]'
                    : 'bg-white text-black border-black hover:bg-neutral-100'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Students ({appState.users.filter((u) => u.role === 'student').length})</span>
              </button>

              {!isTeacher && (
                <button
                  onClick={() => navigateTo('student-profile', currentUser.id)}
                  className={`px-3 py-1.5 border-2 transition-all flex items-center gap-1 ${
                    currentView === 'student-profile' && selectedProfileId === currentUser.id
                      ? 'bg-black text-white border-black shadow-[2px_2px_0px_0px_#000000]'
                      : 'bg-white text-black border-black hover:bg-neutral-100'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>My Profile</span>
                </button>
              )}
            </div>

            {/* Mobile Search Button */}
            <button
              onClick={() => setIsMobileSearchOpen(true)}
              className="md:hidden p-1.5 sm:p-2 bg-white border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:bg-neutral-100 flex items-center justify-center"
              title="Search TeamIn"
            >
              <Search className="w-4 h-4 stroke-[2.5]" />
            </button>

            {/* Direct Messages Button with Unread Badge */}
            <button
              onClick={() => setIsDmOpen(true)}
              className="bg-[#38BDF8] text-black text-xs font-bold font-mono px-2 sm:px-3 py-1.5 border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] active:translate-x-[2px] active:translate-y-[2px] transition-all flex items-center gap-1.5 relative"
              title="Open Direct Messages"
            >
              <MessageCircle className="w-4 h-4 stroke-[2.5]" />
              <span className="hidden sm:inline">Messages</span>
              {unreadDmCount > 0 && (
                <span className="bg-[#FB7185] text-white text-[10px] font-black px-1.5 py-0.2 border border-black shadow-[1px_1px_0px_0px_#000]">
                  {unreadDmCount}
                </span>
              )}
            </button>

            {/* Teacher Actions */}
            {isTeacher && (
              <div className="flex items-center gap-1 sm:gap-1.5">
                <button
                  onClick={() => {
                    setAwardTarget(null);
                    setIsAwardModalOpen(true);
                  }}
                  className="bg-[#C084FC] text-black text-xs font-bold font-mono px-2 sm:px-2.5 py-1.5 border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center gap-1"
                  title="Award Points & Evaluation"
                >
                  <Award className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span className="hidden sm:inline">Award Points</span>
                </button>

                <button
                  onClick={() => setIsPdfModalOpen(true)}
                  className="bg-[#FFE600] text-black text-xs font-bold font-mono px-2 sm:px-2.5 py-1.5 border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center gap-1"
                  title="Export PDF Suite"
                >
                  <FileDown className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span className="hidden sm:inline">Export PDF</span>
                </button>
              </div>
            )}

            {/* Session Indicator & Logout */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="hidden md:inline-flex items-center gap-1 font-mono text-[10px] font-bold bg-[#A3E635]/20 text-emerald-900 px-2 py-1 border border-emerald-600 rounded-none shadow-[1px_1px_0px_#000]">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse inline-block"></span>
                <span>Session Active</span>
              </span>
              <button
                onClick={handleLogout}
                className="p-1.5 sm:px-2.5 sm:py-1.5 bg-[#FB7185] hover:bg-rose-500 text-black text-xs font-mono font-bold border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] active:translate-x-[2px] active:translate-y-[2px] transition-all flex items-center gap-1 cursor-pointer"
                title="End Session & Log Out"
              >
                <LogOut className="w-3.5 h-3.5 stroke-[2.5]" />
                <span className="hidden sm:inline">Session Logout</span>
              </button>
            </div>

          </div>

        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 lg:pb-8">
        
        {currentView === 'student-profile' && selectedProfileId ? (
          <StudentProfileView
            studentId={selectedProfileId}
            appState={appState}
            currentUser={currentUser}
            getUserPoints={getUserPoints}
            onNavigate={navigateTo}
            onOpenAward={(id) => {
              setAwardTarget({ type: 'student', id });
              setIsAwardModalOpen(true);
            }}
            onOpenSolo={() => {
              setPostModalType('individual');
              setIsPostModalOpen(true);
            }}
            onEditProfile={(user) => {
              setUserToEdit(user);
              setIsUserModalOpen(true);
            }}
            onOpenDm={openDmWithUser}
            onRatePost={handleRatePost}
            onAddComment={handleAddComment}
            onDeletePost={handleDeletePost}
          />
        ) : currentView === 'team-profile' && selectedProfileId ? (
          <TeamProfileView
            teamId={selectedProfileId}
            appState={appState}
            currentUser={currentUser}
            getTeamPoints={getTeamPoints}
            getUserPoints={getUserPoints}
            onNavigate={navigateTo}
            onOpenAward={(id) => {
              setAwardTarget({ type: 'team', id });
              setIsAwardModalOpen(true);
            }}
            onOpenTeamPost={() => {
              setPostModalType('team');
              setIsPostModalOpen(true);
            }}
            onEditTeam={(team) => {
              setTeamToEdit(team);
              setIsTeamModalOpen(true);
            }}
            onRemoveMember={handleRemoveMemberFromTeam}
            onAddMember={handleAddMemberToTeam}
            onOpenDm={openDmWithUser}
            onRatePost={handleRatePost}
            onAddComment={handleAddComment}
            onDeletePost={handleDeletePost}
          />
        ) : currentView === 'teams' ? (
          <TeamsDirectoryView
            appState={appState}
            getTeamPoints={getTeamPoints}
            onNavigate={navigateTo}
            isTeacher={isTeacher}
            onCreateTeam={() => {
              setTeamToEdit(null);
              setIsTeamModalOpen(true);
            }}
            onEditTeam={(team: Team) => {
              setTeamToEdit(team);
              setIsTeamModalOpen(true);
            }}
          />
        ) : currentView === 'students' ? (
          <StudentsDirectoryView
            appState={appState}
            getUserPoints={getUserPoints}
            onNavigate={navigateTo}
            onOpenDm={openDmWithUser}
            isTeacher={isTeacher}
            onCreateUser={(role?: 'teacher' | 'student') => {
              setUserToEdit(null);
              setUserModalInitialRole(role || 'student');
              setIsUserModalOpen(true);
            }}
            onEditUser={(user: User) => {
              setUserToEdit(user);
              setIsUserModalOpen(true);
            }}
          />
        ) : (
          /* Default: Classroom Feed */
          <FeedView
            appState={appState}
            currentUser={currentUser}
            feedFilter={feedFilter}
            setFeedFilter={setFeedFilter}
            getUserPoints={getUserPoints}
            getTeamPoints={getTeamPoints}
            onOpenPostModal={(type) => {
              setPostModalType(type);
              setIsPostModalOpen(true);
            }}
            onRatePost={handleRatePost}
            onAddComment={handleAddComment}
            onDeletePost={handleDeletePost}
            onNavigate={navigateTo}
            onOpenAward={(type, id) => {
              setAwardTarget({ type, id });
              setIsAwardModalOpen(true);
            }}
            onOpenDm={openDmWithUser}
          />
        )}

      </main>

      {/* MODALS */}
      {isPostModalOpen && (
        <PostCreationModal
          currentUser={currentUser}
          appState={appState}
          initialType={postModalType}
          onClose={() => setIsPostModalOpen(false)}
          onSubmit={async (newPost) => {
            const ok = await apiCreatePost(newPost);
            setAppState((prev) => {
              const updated = {
                ...prev,
                posts: mergePosts([newPost], prev.posts),
              };
              saveAppStateToStorage(updated);
              return updated;
            });
            window.dispatchEvent(new Event('storage'));
            setIsPostModalOpen(false);
            if (ok) {
              showToast('Sprint Post Published!', 'Saved permanently to cloud & visible across all accounts.', 'success');
            } else {
              showToast('Cloud Sync Error', 'Server did not confirm post save. Please re-check connection.', 'coral');
            }
          }}
        />
      )}

      {isAwardModalOpen && isTeacher && (
        <PointsAwardModal
          appState={appState}
          initialTarget={awardTarget}
          onClose={() => {
            setIsAwardModalOpen(false);
            setAwardTarget(null);
          }}
          onSubmit={async (entry: PointsLedgerEntry) => {
            setAppState((prev) => {
              const updated = {
                ...prev,
                pointsLedger: [entry, ...prev.pointsLedger],
              };
              saveAppStateToStorage(updated);
              return updated;
            });
            try {
              confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
            } catch (e) {}
            showToast(`+${entry.amount} Points Awarded!`, `Granted for ${entry.category}.`, 'purple');
            setIsAwardModalOpen(false);
            setAwardTarget(null);
            await apiAwardPoints(entry);
          }}
          onBulkSubmit={handleBulkAwardPoints}
        />
      )}

      {isTeamModalOpen && isTeacher && (
        <TeamManagementModal
          initialTeam={teamToEdit}
          allUsers={appState.users}
          allTeams={appState.teams}
          onClose={() => {
            setIsTeamModalOpen(false);
            setTeamToEdit(null);
          }}
          onSave={handleSaveTeam}
        />
      )}

      {isUserModalOpen && (isTeacher || userToEdit?.id === currentUser.id) && (
        <UserProvisioningModal
          initialUser={userToEdit}
          initialRole={userModalInitialRole}
          teams={appState.teams}
          onClose={() => {
            setIsUserModalOpen(false);
            setUserToEdit(null);
          }}
          onSaveUser={handleSaveUser}
          currentIsTeacher={isTeacher}
        />
      )}

      {isPdfModalOpen && isTeacher && (
        <PdfExportSuiteModal
          appState={appState}
          getUserPoints={getUserPoints}
          getTeamPoints={getTeamPoints}
          onClose={() => setIsPdfModalOpen(false)}
          showToast={showToast}
        />
      )}

      {/* 1-ON-1 DIRECT MESSAGING DRAWER (30-DAY RETENTION) */}
      {isDmOpen && (
        <DirectMessagingDrawer
          currentUser={currentUser}
          appState={appState}
          activeChatUserId={activeChatUserId}
          setActiveChatUserId={setActiveChatUserId}
          onClose={() => setIsDmOpen(false)}
          onSendMessage={async (receiverId, content) => {
            const trimmed = content.trim();
            if (!trimmed) return;
            const newMsg: DirectMessage = {
              id: 'msg_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
              senderId: String(currentUser.id),
              receiverId: String(receiverId),
              content: trimmed,
              timestamp: new Date().toISOString(),
              read: false,
            };
            setAppState((prev) => {
              const updatedMessages = mergeMessages(prev.messages, [newMsg]);
              const updated = {
                ...prev,
                messages: updatedMessages,
              };
              saveAppStateToStorage(updated);
              return updated;
            });
            // Trigger storage event & custom event for real-time cross-tab updates
            window.dispatchEvent(new Event('storage'));
            window.dispatchEvent(new CustomEvent('teamin_dm_update', { detail: newMsg }));
            await apiSendMessage(newMsg);
          }}
          onMarkAsRead={async (senderId) => {
            setAppState((prev) => {
              const updatedMessages = prev.messages.map((m) =>
                String(m.senderId) === String(senderId) && String(m.receiverId) === String(currentUser.id) ? { ...m, read: true } : m
              );
              const updated = { ...prev, messages: updatedMessages };
              saveAppStateToStorage(updated);
              return updated;
            });
            await apiMarkMessagesRead(senderId, currentUser.id);
          }}
        />
      )}

      {/* MOBILE SEARCH MODAL */}
      {isMobileSearchOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex flex-col p-4 justify-start pt-16">
          <div className="bg-white border-3 border-black shadow-[6px_6px_0px_0px_#000] p-4 max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between pb-2 border-b-2 border-black mb-3">
              <div className="flex items-center gap-2">
                <Search className="w-5 h-5 stroke-[2.5]" />
                <h3 className="font-black text-sm uppercase">Search TeamIn</h3>
              </div>
              <button
                onClick={() => {
                  setIsMobileSearchOpen(false);
                  setSearchQuery('');
                }}
                className="p-1 bg-white border-2 border-black hover:bg-neutral-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative mb-3">
              <input
                type="text"
                autoFocus
                placeholder="Search students, roll no, teams, posts..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[#FAF7EE] text-black placeholder-neutral-500 text-xs font-mono font-bold pl-8 pr-3 py-2 border-2 border-black focus:outline-none"
              />
              <Search className="w-4 h-4 text-neutral-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <div className="flex-1 overflow-y-auto">
              {searchQuery ? (
                <SearchDropdown
                  appState={appState}
                  query={searchQuery}
                  onNavigate={(view: any, id?: string) => {
                    navigateTo(view, id);
                    setIsMobileSearchOpen(false);
                    setSearchQuery('');
                  }}
                  isMobile
                />
              ) : (
                <div className="text-center py-6 font-mono text-xs text-neutral-500">
                  Search students, project teams, or sprint posts...
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MOBILE BOTTOM NAVIGATION BAR (FIXED FOR < LG SCREENS) */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t-3 border-black lg:hidden flex items-center justify-around h-16 px-1 shadow-[0px_-4px_0px_0px_#000]">
        <button
          onClick={() => navigateTo('feed')}
          className={`flex flex-col items-center justify-center flex-1 h-full py-1 ${
            currentView === 'feed' ? 'bg-[#FFE600] font-black' : 'text-neutral-700 hover:bg-neutral-50'
          }`}
        >
          <Compass className="w-5 h-5 stroke-[2.5]" />
          <span className="font-mono text-[9px] uppercase font-bold mt-0.5">Feed</span>
        </button>

        <button
          onClick={() => navigateTo('teams')}
          className={`flex flex-col items-center justify-center flex-1 h-full py-1 ${
            currentView === 'teams' ? 'bg-[#FFE600] font-black' : 'text-neutral-700 hover:bg-neutral-50'
          }`}
        >
          <Users className="w-5 h-5 stroke-[2.5]" />
          <span className="font-mono text-[9px] uppercase font-bold mt-0.5">Teams</span>
        </button>

        {/* Center Primary Action Button: + Sprint Post / Announcement */}
        <button
          onClick={() => {
            setPostModalType(isTeacher ? 'individual' : 'team');
            setIsPostModalOpen(true);
          }}
          className="flex flex-col items-center justify-center w-12 h-12 -mt-5 bg-[#FFE600] border-2 border-black shadow-[2px_2px_0px_0px_#000] active:translate-x-[1px] active:translate-y-[1px] rounded-full mx-1 shrink-0"
          title="Create New Sprint Post"
        >
          <Plus className="w-6 h-6 stroke-[3] text-black" />
        </button>

        <button
          onClick={() => navigateTo('students')}
          className={`flex flex-col items-center justify-center flex-1 h-full py-1 ${
            currentView === 'students' ? 'bg-[#FFE600] font-black' : 'text-neutral-700 hover:bg-neutral-50'
          }`}
        >
          <UserCheck className="w-5 h-5 stroke-[2.5]" />
          <span className="font-mono text-[9px] uppercase font-bold mt-0.5">Roster</span>
        </button>

        <button
          onClick={() => setIsDmOpen(true)}
          className="flex flex-col items-center justify-center flex-1 h-full py-1 text-neutral-700 hover:bg-neutral-50 relative"
          title="Direct Messages"
        >
          <div className="relative">
            <MessageCircle className="w-5 h-5 stroke-[2.5]" />
            {unreadDmCount > 0 && (
              <span className="absolute -top-1.5 -right-2 bg-[#FB7185] text-white text-[9px] font-black px-1 border border-black rounded-full">
                {unreadDmCount}
              </span>
            )}
          </div>
          <span className="font-mono text-[9px] uppercase font-bold mt-0.5">Chat</span>
        </button>

        {!isTeacher ? (
          <button
            onClick={() => navigateTo('student-profile', currentUser.id)}
            className={`flex flex-col items-center justify-center flex-1 h-full py-1 ${
              currentView === 'student-profile' && selectedProfileId === currentUser.id
                ? 'bg-[#FFE600] font-black'
                : 'text-neutral-700 hover:bg-neutral-50'
            }`}
          >
            <FileText className="w-5 h-5 stroke-[2.5]" />
            <span className="font-mono text-[9px] uppercase font-bold mt-0.5">Profile</span>
          </button>
        ) : (
          <button
            onClick={() => {
              setAwardTarget(null);
              setIsAwardModalOpen(true);
            }}
            className="flex flex-col items-center justify-center flex-1 h-full py-1 text-purple-900 hover:bg-purple-50"
            title="Award Points"
          >
            <Award className="w-5 h-5 stroke-[2.5]" />
            <span className="font-mono text-[9px] uppercase font-bold mt-0.5">Award</span>
          </button>
        )}
      </nav>

      {/* FLOATING TOASTS */}
      <div className="fixed bottom-5 right-5 z-50 space-y-2.5 max-w-sm w-full pointer-events-none">
        {toasts.map((toast) => {
          let bg = 'bg-[#FFE600]';
          if (toast.type === 'success') bg = 'bg-[#A3E635]';
          if (toast.type === 'purple') bg = 'bg-[#C084FC]';
          if (toast.type === 'coral') bg = 'bg-[#FB7185]';
          if (toast.type === 'cyan') bg = 'bg-[#38BDF8]';

          return (
            <div
              key={toast.id}
              className={`${bg} border-3 border-black shadow-[4px_4px_0px_0px_#000000] p-3 pointer-events-auto flex items-start gap-2.5 transition-all`}
            >
              <div className="flex-1 min-w-0">
                <h4 className="font-black text-xs text-black leading-tight uppercase">
                  {toast.title}
                </h4>
                <p className="text-[11px] font-mono text-neutral-900 mt-0.5 font-medium leading-normal">
                  {toast.message}
                </p>
              </div>
              <button
                onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                className="p-0.5 hover:bg-black/10 border border-transparent hover:border-black transition-all"
              >
                <X className="w-3.5 h-3.5 text-black" />
              </button>
            </div>
          );
        })}
      </div>

    </div>
  );
}

// ============================================================================
// VIEW A: LOGIN SCREEN (CLEAN, MINIMAL & SECURE)
// ============================================================================

interface LoginScreenProps {
  users: User[];
  onLogin: (user: User) => void;
}

function LoginScreen({ users, onLogin }: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleAuth = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const u = username.trim().toLowerCase();
    const p = password.trim();

    const matched = users.find((user) => {
      const userMatches =
        user.username.toLowerCase() === u ||
        (user.roll && user.roll.toLowerCase() === u) ||
        (user.name && user.name.toLowerCase() === u) ||
        user.id.toLowerCase() === u;

      if (!userMatches) return false;

      // Check password: exact match or case-insensitive for admin
      return (
        user.password === p ||
        (user.dob && user.dob === p) ||
        (user.username.toLowerCase() === 'admin' && user.password.toLowerCase() === p.toLowerCase())
      );
    });

    if (matched) {
      onLogin(matched);
    } else {
      setError('Invalid username or password. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7EE] neo-pattern-dots flex flex-col justify-center items-center p-4 selection:bg-[#FFE600]">
      
      {/* Brand Header */}
      <div className="text-center mb-6">
        <div className="inline-flex items-center gap-3 bg-[#FFE600] px-5 py-2.5 border-3 border-black shadow-[4px_4px_0px_0px_#000000] mb-2 font-black text-2xl tracking-tight">
          <img src="/teamin-logo-neobrutalism.svg" alt="TeamIn Logo" className="w-8 h-8 object-contain" />
          <span>TeamIn</span>
        </div>
        <p className="font-mono text-xs uppercase tracking-wider font-bold text-neutral-700">
          Unified Team & Classroom Network
        </p>
      </div>

      {/* Main Login Card */}
      <div className="w-full max-w-md bg-white border-3 border-black shadow-[8px_8px_0px_0px_#000000] p-6 sm:p-8">
        
        <div className="border-b-3 border-black pb-3 mb-5 flex items-center justify-between">
          <h2 className="font-black text-xl text-black uppercase tracking-tight">
            Sign In
          </h2>
          <span className="font-mono text-xs font-black bg-[#A3E635] px-2 py-0.5 border border-black shadow-[1.5px_1.5px_0px_0px_#000]">
            PORTAL
          </span>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-[#FB7185] border-2 border-black font-mono text-xs font-bold text-black flex items-center gap-2 shadow-[2px_2px_0px_0px_#000]">
            <AlertCircle className="w-4 h-4 shrink-0 stroke-[2.5]" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleAuth} className="space-y-4">
          <div>
            <label className="block font-mono text-xs font-black uppercase mb-1.5 text-black">
              Username / Roll Number
            </label>
            <input
              type="text"
              required
              placeholder="Enter Username or Roll No."
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full p-2.5 bg-[#FAF7EE] border-2 border-black text-sm font-bold shadow-[2px_2px_0px_0px_#000] focus:outline-none focus:bg-white"
            />
          </div>

          <div>
            <label className="block font-mono text-xs font-black uppercase mb-1.5 text-black">
              Password
            </label>
            <input
              type="password"
              required
              placeholder="Enter Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full p-2.5 bg-[#FAF7EE] border-2 border-black text-sm font-bold shadow-[2px_2px_0px_0px_#000] focus:outline-none focus:bg-white"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3 bg-[#FFE600] text-black font-black text-xs uppercase tracking-wider border-2 border-black shadow-[3px_3px_0px_0px_#000] hover:translate-x-[1px] hover:translate-y-[1px] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all flex items-center justify-center gap-2 mt-2"
          >
            <span>Sign In</span>
            <span className="font-mono text-xs">→</span>
          </button>
        </form>

      </div>

    </div>
  );
}

// ============================================================================
// VIEW E: CLASSROOM FEED VIEW
// ============================================================================

interface FeedViewProps {
  appState: AppState;
  currentUser: User;
  feedFilter: 'all' | 'teams' | 'solo';
  setFeedFilter: (f: 'all' | 'teams' | 'solo') => void;
  getUserPoints: (id: string) => number;
  getTeamPoints: (id: string) => number;
  onOpenPostModal: (type: 'team' | 'individual') => void;
  onRatePost: (postId: string, score: number, note?: string) => void;
  onAddComment: (postId: string, content: string, mediaType: any, mediaUrl?: string) => void;
  onDeletePost?: (postId: string) => void;
  onNavigate: (view: 'feed' | 'teams' | 'students' | 'student-profile' | 'team-profile', id?: string) => void;
  onOpenAward: (type: 'student' | 'team', id: string) => void;
  onOpenDm: (userId: string) => void;
}

function FeedView({
  appState,
  currentUser,
  feedFilter,
  setFeedFilter,
  getUserPoints,
  getTeamPoints,
  onOpenPostModal,
  onRatePost,
  onAddComment,
  onDeletePost,
  onNavigate,
  onOpenAward,
  onOpenDm,
}: FeedViewProps) {
  const isTeacher = currentUser.role === 'teacher';

  const filteredPosts = appState.posts.filter((post) => {
    // Only private posts ('private') are restricted to author, teammates, and teacher
    if (post.visibility === 'private') {
      const isAuthor = String(post.authorId) === String(currentUser.id);
      const isTeammate = Boolean(currentUser.teamId) && Boolean(post.teamId) && String(currentUser.teamId) === String(post.teamId);
      const canAccess = isTeacher || isAuthor || isTeammate;
      if (!canAccess) return false;
    }
    // Tab filter: 'all', 'teams', 'solo'
    if (feedFilter === 'teams') return post.type === 'team';
    if (feedFilter === 'solo') return post.type === 'individual';
    return true;
  });

  const userTeam = currentUser.teamId
    ? appState.teams.find((t) => t.id === currentUser.teamId)
    : null;

  const topTeams = [...appState.teams]
    .map((t) => ({ ...t, points: getTeamPoints(t.id) }))
    .sort((a, b) => b.points - a.points);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      
      {/* Left Sidebar (Desktop Only) */}
      <div className="hidden lg:block lg:col-span-3 space-y-4">
        
        {/* User Mini Card */}
        <div className="bg-white border-3 border-black shadow-[4px_4px_0px_0px_#000000] overflow-hidden">
          {/* Header Banner with Role Pill */}
          <div className={`px-3.5 py-2 border-b-2 border-black flex items-center justify-between ${isTeacher ? 'bg-[#C084FC]' : 'bg-[#FFE600]'}`}>
            <span className="font-mono text-[10px] font-black uppercase tracking-wider text-black flex items-center gap-1">
              {isTeacher ? <GraduationCap className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
              <span>{isTeacher ? 'Faculty / Instructor' : 'Student Member'}</span>
            </span>
            <span className="font-mono text-[10px] font-bold bg-white px-1.5 py-0.2 border border-black shadow-[1px_1px_0px_#000]">
              Active
            </span>
          </div>

          <div className="p-3.5 space-y-3">
            {/* User Info Header */}
            <div
              onClick={() => onNavigate(isTeacher ? 'feed' : 'student-profile', currentUser.id)}
              className="flex items-center gap-2.5 cursor-pointer group"
            >
              <img
                src={currentUser.avatar}
                alt={currentUser.name}
                className="w-12 h-12 border-2 border-black bg-[#FAF7EE] object-cover shadow-[2px_2px_0px_0px_#000] group-hover:scale-105 transition-transform shrink-0"
              />
              <div className="min-w-0 flex-1">
                <h3 className="font-black text-sm text-black truncate leading-tight group-hover:underline">
                  {currentUser.name}
                </h3>
                <p className="font-mono text-[11px] text-neutral-600 truncate mt-0.5">
                  Roll: <strong className="text-black">{currentUser.roll || currentUser.username}</strong>
                </p>
                {userTeam && (
                  <p className="font-mono text-[10px] text-neutral-700 truncate mt-0.5 flex items-center gap-1 font-bold">
                    <span>Team:</span>
                    <span className="bg-[#FAF7EE] px-1 border border-black/40 truncate">{userTeam.name}</span>
                  </p>
                )}
              </div>
            </div>

            {/* Bio Note */}
            {currentUser.bio && (
              <p className="text-[11px] text-neutral-700 line-clamp-2 bg-[#FAF7EE] p-2 border border-black font-mono leading-relaxed">
                "{currentUser.bio}"
              </p>
            )}

            {/* Stats / Points Grid */}
            <div className="pt-2 border-t-2 border-black space-y-1.5 font-mono text-xs">
              {!isTeacher ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-neutral-600 text-[11px]">Individual Points:</span>
                    <span className="font-black bg-[#A3E635] px-2 py-0.5 border border-black shadow-[1.5px_1.5px_0px_0px_#000]">
                      {getUserPoints(currentUser.id)} pts
                    </span>
                  </div>
                  {userTeam && (
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-neutral-600 text-[11px]">Team Points:</span>
                      <span className="font-black bg-[#FFE600] px-2 py-0.5 border border-black shadow-[1.5px_1.5px_0px_0px_#000]">
                        {getTeamPoints(userTeam.id)} pts
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-neutral-600">Assigned Team:</span>
                    <span
                      onClick={() => userTeam && onNavigate('team-profile', userTeam.id)}
                      className={`font-black px-1.5 py-0.5 border border-black truncate max-w-[140px] ${
                        userTeam ? 'bg-[#38BDF8] cursor-pointer hover:underline' : 'bg-neutral-200'
                      }`}
                    >
                      {userTeam ? userTeam.name : 'Unassigned'}
                    </span>
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-between">
                  <span className="font-bold text-neutral-600 text-[11px]">Role / Section:</span>
                  <span className="font-black bg-[#C084FC] px-2 py-0.5 border border-black shadow-[1.5px_1.5px_0px_0px_#000]">
                    {currentUser.section || 'Faculty Instructor'}
                  </span>
                </div>
              )}
            </div>

            {/* View Profile Button */}
            {!isTeacher && (
              <button
                onClick={() => onNavigate('student-profile', currentUser.id)}
                className="w-full mt-2 py-1.5 bg-[#FAF7EE] hover:bg-[#FFE600] border-2 border-black font-mono font-bold text-xs shadow-[2px_2px_0px_0px_#000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center justify-center gap-1.5"
              >
                <span>View Full Profile</span>
                <span>→</span>
              </button>
            )}
          </div>
        </div>

        {/* Quick Post Action */}
        <button
          onClick={() => onOpenPostModal(isTeacher ? 'individual' : 'team')}
          className="w-full bg-[#FFE600] text-black font-extrabold text-xs uppercase py-3 border-3 border-black shadow-[4px_4px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center justify-center gap-2"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          <span>{isTeacher ? '+ Faculty Announcement' : '+ New Sprint Post'}</span>
        </button>

        {/* Filter Pills */}
        <div className="bg-[#FAF7EE] border-2 border-black p-3 shadow-[3px_3px_0px_0px_#000000]">
          <div className="font-mono text-[10px] font-black uppercase text-neutral-600 mb-2">
            Feed Filter Scope
          </div>
          <div className="space-y-1 font-mono text-xs">
            {[
              { id: 'all', label: 'All Projects' },
              { id: 'teams', label: 'Team Showcases' },
              { id: 'solo', label: 'Solo Spotlights' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setFeedFilter(f.id as any)}
                className={`w-full text-left px-2 py-1.5 border font-bold transition-all ${
                  feedFilter === f.id
                    ? 'bg-[#FFE600] border-black shadow-[1.5px_1.5px_0px_0px_#000]'
                    : 'bg-white border-black/30 hover:border-black text-neutral-800'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

      </div>

      {/* Center Feed Column */}
      <div className="lg:col-span-6 space-y-4">
        
        {/* Mobile User Profile Bar (< lg) */}
        <div className="lg:hidden p-3 bg-white border-2 border-black shadow-[3px_3px_0px_0px_#000] flex items-center justify-between">
          <div
            onClick={() => onNavigate(isTeacher ? 'feed' : 'student-profile', currentUser.id)}
            className="flex items-center gap-2.5 truncate cursor-pointer mr-2"
          >
            <img
              src={currentUser.avatar}
              alt={currentUser.name}
              className="w-10 h-10 border-2 border-black bg-[#FAF7EE] object-cover shrink-0 shadow-[1px_1px_0px_#000]"
            />
            <div className="truncate">
              <div className="font-black text-xs text-black truncate">{currentUser.name}</div>
              <div className="font-mono text-[10px] text-neutral-600 truncate mt-0.5">
                Roll: {currentUser.roll || currentUser.username} • {userTeam ? userTeam.name : (isTeacher ? 'Faculty' : 'Unassigned')}
              </div>
            </div>
          </div>
          <div className="shrink-0 flex items-center gap-1.5 font-mono text-xs">
            {!isTeacher ? (
              <span className="font-black bg-[#A3E635] px-2 py-1 border border-black shadow-[1.5px_1.5px_0px_#000]">
                {getUserPoints(currentUser.id)} pts
              </span>
            ) : (
              <span className="font-black bg-[#C084FC] px-2 py-1 border border-black shadow-[1.5px_1.5px_0px_#000] text-[10px]">
                Faculty
              </span>
            )}
          </div>
        </div>

        {/* Mobile Horizontal Filter Tabs (< lg) */}
        <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto pb-1 font-mono text-xs">
          {[
            { id: 'all', label: 'All Projects' },
            { id: 'teams', label: 'Team Showcases' },
            { id: 'solo', label: 'Solo Spotlights' },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setFeedFilter(f.id as any)}
              className={`px-3 py-1.5 border-2 border-black font-bold whitespace-nowrap transition-all ${
                feedFilter === f.id
                  ? 'bg-[#FFE600] shadow-[2px_2px_0px_0px_#000]'
                  : 'bg-white hover:bg-neutral-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        
        {/* Post creation quick launcher */}
        <div className="bg-white border-3 border-black shadow-[4px_4px_0px_0px_#000000] p-4">
          <div className="flex items-center gap-3">
            <img
              src={currentUser.avatar}
              alt={currentUser.name}
              className="w-9 h-9 border border-black object-cover"
            />
            <button
              onClick={() => onOpenPostModal(isTeacher ? 'individual' : 'team')}
              className="flex-1 text-left px-3.5 py-2 bg-[#FAF7EE] border-2 border-black text-xs font-mono font-bold text-neutral-600 hover:bg-[#FFFDEB] hover:text-black transition-all shadow-[2px_2px_0px_0px_#000]"
            >
              {isTeacher
                ? "Post faculty announcement or project sprint deliverable..."
                : "Share circuit simulation, project design, or code deliverable..."}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t-2 border-black font-mono text-xs">
            <div className="flex items-center gap-2">
              <button
                onClick={() => onOpenPostModal('team')}
                className="px-2 py-1 bg-[#FFE600] border border-black font-bold shadow-[1px_1px_0px_0px_#000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all"
              >
                + Team Sprint
              </button>
              <button
                onClick={() => onOpenPostModal('individual')}
                className="px-2 py-1 bg-[#A3E635] border border-black font-bold shadow-[1px_1px_0px_0px_#000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all"
              >
                + Solo Post
              </button>
            </div>
            <span className="text-[10px] text-neutral-600 font-bold">
              Photo • Video • Live Mic
            </span>
          </div>
        </div>

        {/* Stream */}
        {filteredPosts.length === 0 ? (
          <div className="bg-white border-3 border-black p-8 text-center shadow-[4px_4px_0px_0px_#000000]">
            <div className="w-12 h-12 bg-[#FFE600] border-2 border-black flex items-center justify-center mx-auto mb-2 text-xl font-black">
              ⚡
            </div>
            <h3 className="font-black text-base uppercase mb-1">
              No Projects Published Yet
            </h3>
            <p className="text-xs font-mono text-neutral-600 max-w-sm mx-auto mb-4">
              Be the first in the classroom to publish a demo, voice note, or solo update!
            </p>
            <button
              onClick={() => onOpenPostModal(isTeacher ? 'individual' : 'team')}
              className="px-4 py-2 font-mono text-xs font-bold bg-[#A3E635] text-black border-2 border-black shadow-[2px_2px_0px_0px_#000]"
            >
              + Create Post
            </button>
          </div>
        ) : (
          filteredPosts.map((post) => (
            <PostCardItem
              key={post.id}
              post={post}
              appState={appState}
              currentUser={currentUser}
              onRatePost={onRatePost}
              onAddComment={onAddComment}
              onDeletePost={onDeletePost}
              onNavigate={onNavigate}
              onOpenAward={onOpenAward}
              onOpenDm={onOpenDm}
            />
          ))
        )}

      </div>

      {/* Right Sidebar: Teams Standings */}
      <div className="lg:col-span-3 space-y-4">
        
        {/* Teams Leaderboard */}
        <div className="bg-white border-3 border-black shadow-[4px_4px_0px_0px_#000000] p-4">
          <div className="flex items-center justify-between pb-2 border-b-2 border-black mb-3">
            <h4 className="font-black text-xs uppercase tracking-tight flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-black" />
              <span>Teams Ranking</span>
            </h4>
            <button
              onClick={() => onNavigate('teams')}
              className="font-mono text-[10px] text-neutral-600 hover:underline"
            >
              All →
            </button>
          </div>

          <div className="space-y-1.5 font-mono text-xs">
            {topTeams.map((team, idx) => (
              <div
                key={team.id}
                onClick={() => onNavigate('team-profile', team.id)}
                className="p-2 bg-[#FAF7EE] border border-black flex items-center justify-between cursor-pointer hover:bg-[#FFE600]/30 transition-all"
              >
                <div className="truncate">
                  <span className="font-black mr-1">#{idx + 1}</span>
                  <span className="font-bold">{team.name}</span>
                </div>
                <span className="font-black bg-white px-1.5 py-0.2 border border-black">
                  {team.points} pts
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Classroom Directory Card */}
        <div className="bg-white border-3 border-black shadow-[4px_4px_0px_0px_#000000] p-4">
          <div className="flex items-center justify-between pb-2 border-b-2 border-black mb-3">
            <h4 className="font-black text-xs uppercase tracking-tight flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-black" />
              <span>Classroom Hub</span>
            </h4>
          </div>
          <div className="space-y-2 font-mono text-xs">
            <button
              onClick={() => onNavigate('students')}
              className="w-full text-left p-2 bg-[#FAF7EE] border border-black hover:bg-[#FFE600] font-bold transition-colors flex items-center justify-between"
            >
              <span>58 Students Roster</span>
              <span>→</span>
            </button>
            <button
              onClick={() => onNavigate('teams')}
              className="w-full text-left p-2 bg-[#FAF7EE] border border-black hover:bg-[#A3E635] font-bold transition-colors flex items-center justify-between"
            >
              <span>Project Teams Directory</span>
              <span>→</span>
            </button>
          </div>
        </div>

      </div>

    </div>
  );
}

// ============================================================================
// POST CARD ITEM COMPONENT WITH MEDIA & LIVE AUDIO RECORDER COMMENTS
// ============================================================================

interface PostCardItemProps {
  post: Post;
  appState: AppState;
  currentUser: User;
  onRatePost: (postId: string, score: number, note?: string) => void;
  onAddComment: (postId: string, content: string, mediaType: any, mediaUrl?: string) => void;
  onDeletePost?: (postId: string) => void;
  onNavigate: (view: 'feed' | 'teams' | 'students' | 'student-profile' | 'team-profile', id?: string) => void;
  onOpenAward: (type: 'student' | 'team', id: string) => void;
  onOpenDm: (userId: string) => void;
}

function PostCardItem({
  post,
  appState,
  currentUser,
  onRatePost,
  onAddComment,
  onDeletePost,
  onNavigate,
  onOpenAward,
  onOpenDm,
}: PostCardItemProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'contributions'>('overview');
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [commentMediaType, setCommentMediaType] = useState<'text' | 'image' | 'audio' | 'video'>('text');
  const [commentMediaUrl, setCommentMediaUrl] = useState<string | null>(null);
  const [isUploadingComment, setIsUploadingComment] = useState(false);

  // Live recording in comments
  const [isRecordingComment, setIsRecordingComment] = useState(false);
  const [commentRecordSeconds, setCommentRecordSeconds] = useState(0);
  const commentMediaRecorderRef = useRef<MediaRecorder | null>(null);
  const commentChunksRef = useRef<Blob[]>([]);
  const commentTimerRef = useRef<any>(null);

  // 1-10 Rating state
  const [ratingOpen, setRatingOpen] = useState(false);
  const [selectedScore, setSelectedScore] = useState(9);
  const [teacherEvalFeedback, setTeacherEvalFeedback] = useState('');

  const author = appState.users.find((u) => u.id === post.authorId);
  const team = post.teamId ? appState.teams.find((t) => t.id === post.teamId) : null;
  const isTeacher = currentUser.role === 'teacher';

  const ratings = appState.ratings.filter((r) => r.postId === post.id);
  const avg = ratings.length > 0 ? (ratings.reduce((s, r) => s + r.score, 0) / ratings.length).toFixed(1) : '0.0';
  const userVoted = ratings.find((r) => r.userId === currentUser.id);
  const teacherRated = ratings.find((r) => r.isTeacher);

  const comments = useMemo(() => {
    const raw = appState.comments.filter((c) => c.postId === post.id);
    return [...raw.filter((c) => c.isTeacher), ...raw.filter((c) => !c.isTeacher)];
  }, [appState.comments, post.id]);

  // Handle comment file upload directly to 5TB Google Drive via raw chunked upload
  const handleCommentFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsUploadingComment(true);
    try {
      const gdriveUrl = await apiUploadFile(file, file.name, file.type);
      setCommentMediaUrl(gdriveUrl);
      if (file.type.startsWith('image/')) setCommentMediaType('image');
      else if (file.type.startsWith('video/')) setCommentMediaType('video');
      else if (file.type.startsWith('audio/')) setCommentMediaType('audio');
    } catch (err: any) {
      console.error('[Comment] Upload error:', err);
      alert(`Cloud upload failed: ${err?.message || 'Please try again.'}`);
    } finally {
      setIsUploadingComment(false);
    }
  };

  // Handle live microphone voice note for comment with automatic GDrive upload
  const startCommentAudioRecord = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      commentMediaRecorderRef.current = new MediaRecorder(stream);
      commentChunksRef.current = [];

      commentMediaRecorderRef.current.ondataavailable = (e) => {
        if (e.data.size > 0) commentChunksRef.current.push(e.data);
      };

      commentMediaRecorderRef.current.onstop = async () => {
        const blob = new Blob(commentChunksRef.current, { type: 'audio/webm' });
        stream.getTracks().forEach((track) => track.stop());
        setIsUploadingComment(true);
        try {
          const gdriveUrl = await apiUploadFile(blob, `voice-comment-${Date.now()}.webm`, 'audio/webm');
          setCommentMediaUrl(gdriveUrl);
          setCommentMediaType('audio');
        } catch (err: any) {
          console.error('[Comment Voice] Upload error:', err);
          alert(`Voice upload failed: ${err?.message || 'Please try again.'}`);
        } finally {
          setIsUploadingComment(false);
        }
      };

      commentMediaRecorderRef.current.start();
      setIsRecordingComment(true);
      setCommentRecordSeconds(0);
      commentTimerRef.current = setInterval(() => {
        setCommentRecordSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      alert('Microphone access denied or unsupported.');
    }
  };

  const stopCommentAudioRecord = () => {
    if (commentMediaRecorderRef.current && isRecordingComment) {
      commentMediaRecorderRef.current.stop();
      setIsRecordingComment(false);
      clearInterval(commentTimerRef.current);
    }
  };

  const handlePostComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() && !commentMediaUrl) return;
    onAddComment(post.id, commentText.trim(), commentMediaType, commentMediaUrl || undefined);
    setCommentText('');
    setCommentMediaType('text');
    setCommentMediaUrl(null);
  };

  return (
    <article className="bg-white border-3 border-black shadow-[4px_4px_0px_0px_#000000] overflow-hidden">
      
      {/* Header */}
      <div className="p-4 bg-[#FFFDEB] border-b-2 border-black flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2.5">
          <img
            src={author?.avatar || 'https://api.dicebear.com/7.x/bottts-neutral/svg?seed=user'}
            alt={author?.name}
            className="w-10 h-10 border border-black object-cover"
          />
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                onClick={() => author && onNavigate('student-profile', author.id)}
                className="font-black text-sm hover:underline cursor-pointer"
              >
                {author?.name || 'Classmate'}
              </span>
              {author?.roll && (
                <span className="font-mono text-[10px] bg-neutral-100 px-1 border border-black">
                  {author.roll}
                </span>
              )}
              {team && (
                <span
                  onClick={() => onNavigate('team-profile', team.id)}
                  className="font-mono text-[10px] bg-[#A3E635] px-1 border border-black cursor-pointer font-bold"
                >
                  {team.name}
                </span>
              )}
            </div>
            <div className="font-mono text-[10.5px] text-neutral-600 flex items-center gap-1.5 flex-wrap mt-0.5">
              <span className="font-bold text-black flex items-center gap-1">
                <Clock className="w-3 h-3 text-neutral-500" />
                <span>{formatPostDateTime(post.createdAt).dateTimeFull}</span>
              </span>
              <span className="text-neutral-400">•</span>
              <span className="bg-neutral-100 px-1 border border-neutral-300 font-semibold text-neutral-700">
                {formatPostDateTime(post.createdAt).relative}
              </span>
              <span className="text-neutral-400">•</span>
              <span>{author?.section || 'Classroom'}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold">
          <span className={`px-2 py-0.5 border border-black ${post.type === 'team' ? 'bg-[#FFE600]' : 'bg-[#38BDF8]'}`}>
            {post.type === 'team' ? 'Team Project' : 'Solo Spotlight'}
          </span>
          <span className={`px-2 py-0.5 border border-black ${post.visibility === 'private' ? 'bg-black text-[#FFE600]' : 'bg-white'}`}>
            {post.visibility === 'private' ? '🔒 Team & Teacher' : '🌐 Public'}
          </span>
          {(currentUser.role === 'teacher' || String(post.authorId) === String(currentUser.id)) && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (window.confirm('Delete this post permanently? It will be removed for everyone in the classroom.')) {
                  onDeletePost?.(post.id);
                }
              }}
              className="px-2 py-0.5 bg-[#FB7185] hover:bg-rose-500 text-black border border-black font-mono text-[10px] font-bold flex items-center gap-1 cursor-pointer active:translate-x-[1px] active:translate-y-[1px] transition-all shadow-[1.5px_1.5px_0px_#000]"
              title="Delete Post permanently"
            >
              <Trash2 className="w-3 h-3 stroke-[2.5]" />
              <span>Delete</span>
            </button>
          )}
        </div>

        {/* Dual Tab on Team Posts */}
        {post.type === 'team' && post.contributions && post.contributions.length > 0 && (
          <div className="w-full flex items-center gap-2 mt-2 pt-2 border-t border-black font-mono text-xs">
            <button
              onClick={() => setActiveTab('overview')}
              className={`px-2.5 py-0.5 border-2 border-black transition-all ${
                activeTab === 'overview' ? 'bg-black text-white' : 'bg-white'
              }`}
            >
              Overview
            </button>
            <button
              onClick={() => setActiveTab('contributions')}
              className={`px-2.5 py-0.5 border-2 border-black transition-all flex items-center gap-1 ${
                activeTab === 'contributions' ? 'bg-[#FFE600]' : 'bg-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Member Contributions ({post.contributions.length})</span>
            </button>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-4 sm:p-5">
        
        {activeTab === 'overview' ? (
          <div>
            <h3 className="font-black text-lg mb-1">{post.title}</h3>
            <p className="text-xs sm:text-sm text-neutral-800 leading-relaxed font-normal whitespace-pre-line mb-3">
              {post.caption}
            </p>

            {/* Media Rendering - Zero cropping, natural aspect ratio preserved */}
            {post.mediaUrl && (
              <div className="my-3 border-2 border-black overflow-hidden bg-[#0a0a0a]/5 flex items-center justify-center p-1 sm:p-2">
                {post.mediaType === 'image' && (
                  <img
                    src={post.mediaUrl}
                    alt={post.title}
                    className="max-h-[580px] w-auto max-w-full object-contain mx-auto shadow-xs"
                    loading="lazy"
                  />
                )}
                {post.mediaType === 'video' && (
                  <div className="w-full bg-black flex items-center justify-center">
                    <video
                      controls
                      src={post.mediaUrl}
                      className="max-h-[580px] w-auto max-w-full object-contain mx-auto"
                    />
                  </div>
                )}
                {post.mediaType === 'audio' && (
                  <div className="p-3 bg-[#FAF7EE] w-full flex flex-col gap-1.5 border border-black">
                    <span className="font-mono text-xs font-bold flex items-center gap-1 text-purple-900">
                      <Mic className="w-4 h-4" /> Live Voice Note / Audio memo:
                    </span>
                    <audio controls src={post.mediaUrl} className="w-full border border-black" />
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          /* Member Contributions Tab */
          <div className="space-y-2">
            <div className="font-mono text-xs font-bold uppercase mb-1">
              Tagged Team Member Deliverables:
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {post.contributions.map((c) => {
                const member = appState.users.find((u) => u.id === c.studentId);
                return (
                  <div key={c.studentId} className="p-2.5 bg-[#FAF7EE] border border-black shadow-[1.5px_1.5px_0px_0px_#000]">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="font-bold text-xs">{member?.name || 'Teammate'}</span>
                      {member?.roll && (
                        <span className="font-mono text-[9px] bg-yellow-100 px-1 border border-black">
                          {member.roll}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-neutral-700 italic">"{c.roleDescription}"</p>
                    <div className="mt-2 flex items-center gap-2">
                      {isTeacher && member && (
                        <button
                          onClick={() => onOpenAward('student', member.id)}
                          className="text-[10px] font-mono font-bold bg-[#C084FC] px-1.5 py-0.2 border border-black"
                        >
                          + Award Points
                        </button>
                      )}
                      {member && member.id !== currentUser.id && (
                        <button
                          onClick={() => onOpenDm(member.id)}
                          className="text-[10px] font-mono font-bold bg-[#38BDF8] px-1.5 py-0.2 border border-black"
                        >
                          💬 Send DM
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Highlighted Teacher Evaluation Badge */}
        {teacherRated && (
          <div className="mt-3 bg-[#F5EEFB] border-2 border-[#9333EA] p-3 shadow-[2px_2px_0px_0px_#9333EA]">
            <div className="font-mono text-xs font-black text-purple-950 uppercase flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4 text-purple-900 stroke-[2.5]" />
              <span>INSTRUCTOR EVALUATION: {teacherRated.score} / 10</span>
            </div>
            {teacherRated.feedbackNote && (
              <p className="text-xs font-medium text-purple-900 mt-1 italic">
                "{teacherRated.feedbackNote}"
              </p>
            )}
          </div>
        )}

        {/* 1-10 Rating Strip */}
        <div className="mt-3 p-2.5 bg-[#FAF7EE] border-2 border-black flex items-center justify-between flex-wrap gap-2 font-mono text-xs">
          <div className="flex items-center gap-2">
            <span className="font-black bg-[#FFE600] px-2 py-0.5 border border-black flex items-center gap-1">
              <Star className="w-3.5 h-3.5 fill-black" />
              <span>★ {avg} / 10</span>
            </span>
            <span className="text-neutral-600">({ratings.length} peer votes)</span>
          </div>

          <div className="flex items-center gap-2">
            {userVoted && (
              <span className="bg-[#A3E635] px-1.5 py-0.5 border border-black font-bold">
                Voted: {userVoted.score}/10
              </span>
            )}
            <button
              onClick={() => setRatingOpen(!ratingOpen)}
              className="px-2.5 py-0.5 bg-white border border-black shadow-[1.5px_1.5px_0px_0px_#000] font-bold"
            >
              {userVoted ? 'Update Vote' : 'Rate (1-10)'}
            </button>
          </div>
        </div>

        {/* Rating Slider / Button Strip */}
        {ratingOpen && (
          <div className="mt-2 p-2.5 bg-white border-2 border-black space-y-2">
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 font-mono text-xs">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setSelectedScore(n)}
                  className={`py-2 sm:py-1 border border-black font-bold active:translate-x-[1px] active:translate-y-[1px] transition-all ${
                    selectedScore === n ? 'bg-black text-[#FFE600]' : 'bg-[#FAF7EE] hover:bg-neutral-100'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>

            {isTeacher && (
              <input
                type="text"
                placeholder="Official faculty evaluation note..."
                value={teacherEvalFeedback}
                onChange={(e) => setTeacherEvalFeedback(e.target.value)}
                className="w-full text-xs p-1.5 bg-[#FAF7EE] border border-black focus:outline-none"
              />
            )}

            <div className="text-right">
              <button
                onClick={() => {
                  onRatePost(post.id, selectedScore, isTeacher ? teacherEvalFeedback : undefined);
                  setRatingOpen(false);
                }}
                className="px-3 py-1 font-mono text-xs font-bold bg-[#A3E635] border border-black shadow-[1.5px_1.5px_0px_0px_#000]"
              >
                Confirm Score
              </button>
            </div>
          </div>
        )}

      </div>

      {/* Engagement Actions */}
      <div className="px-4 py-2 border-t-2 border-black bg-white flex items-center justify-between font-mono text-xs font-bold">
        <div className="flex items-center gap-2">
          <button
            onClick={() => onRatePost(post.id, 10)}
            className="px-2.5 py-1 bg-white hover:bg-[#FFE600] border border-black flex items-center gap-1"
          >
            <ThumbsUp className="w-3.5 h-3.5" />
            <span>Support</span>
          </button>

          <button
            onClick={() => setShowComments(!showComments)}
            className="px-2.5 py-1 bg-white hover:bg-[#A3E635] border border-black flex items-center gap-1"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Comment ({comments.length})</span>
          </button>

          <button
            onClick={() => {
              navigator.clipboard.writeText(window.location.href);
              alert('Post link copied to clipboard!');
            }}
            className="px-2.5 py-1 bg-white hover:bg-[#FB7185] border border-black flex items-center gap-1"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share</span>
          </button>
        </div>

        {author && author.id !== currentUser.id && (
          <button
            onClick={() => onOpenDm(author.id)}
            className="px-2.5 py-1 bg-[#38BDF8] border border-black flex items-center gap-1"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>DM Author</span>
          </button>
        )}
      </div>

      {/* Multi-Modal Comments with Pinned Teacher Comments */}
      {showComments && (
        <div className="border-t-2 border-black bg-[#FAF7EE] p-4 space-y-3">
          <div className="font-mono text-[10px] font-bold uppercase flex justify-between">
            <span>Comments & Critique ({comments.length})</span>
            <span className="text-purple-900 font-bold">Teacher Feedback Automatically Pinned</span>
          </div>

          <div className="space-y-2">
            {comments.length === 0 ? (
              <p className="text-xs font-mono text-neutral-500 py-1">
                No comments yet. Leave constructive peer review!
              </p>
            ) : (
              comments.map((comment) => {
                const cAuthor = appState.users.find((u) => u.id === comment.authorId);
                return (
                  <div
                    key={comment.id}
                    className={`p-2.5 border border-black text-xs ${
                      comment.isTeacher
                        ? 'bg-[#F5EEFB] border-[#9333EA] shadow-[2px_2px_0px_0px_#9333EA]'
                        : 'bg-white'
                    }`}
                  >
                    <div className="font-bold flex items-center justify-between mb-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span>{cAuthor?.name || 'Classmate'}</span>
                        {comment.isTeacher && (
                          <span className="text-purple-700 font-mono text-[9px] bg-purple-100 px-1 border border-purple-700">
                            PINNED INSTRUCTOR FEEDBACK
                          </span>
                        )}
                        <span className="font-mono text-[10px] text-neutral-500">
                          {cAuthor?.roll || `@${cAuthor?.username}`}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-neutral-400">
                        {comment.createdAt}
                      </span>
                    </div>

                    <p className="leading-normal">{comment.content}</p>

                    {comment.mediaUrl && (
                      <div className="mt-2">
                        {comment.mediaType === 'image' && (
                          <img src={comment.mediaUrl} className="max-h-48 border border-black" />
                        )}
                        {comment.mediaType === 'video' && (
                          <video controls src={comment.mediaUrl} className="max-h-48 border border-black" />
                        )}
                        {comment.mediaType === 'audio' && (
                          <audio controls src={comment.mediaUrl} className="w-full mt-1 border border-black" />
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Comment Composer */}
          <form onSubmit={handlePostComment} className="p-2.5 bg-white border-2 border-black space-y-2">
            <input
              type="text"
              placeholder={isTeacher ? "Post instructor critique (pinned to top)..." : "Write peer review..."}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              className="w-full text-xs p-2 border border-black bg-[#FAF7EE] focus:outline-none"
            />

            {/* Media Attachment & Live Audio Recorder Controls */}
            <div className="flex items-center justify-between flex-wrap gap-2 text-xs font-mono">
              <div className="flex items-center gap-2 flex-wrap">
                
                {/* Device Media File Upload */}
                <label className="cursor-pointer px-2 py-0.5 bg-neutral-100 hover:bg-neutral-200 border border-black font-bold flex items-center gap-1">
                  <Upload className="w-3 h-3" />
                  <span>Attach Media</span>
                  <input
                    type="file"
                    accept="image/*,video/*,audio/*"
                    onChange={handleCommentFileUpload}
                    className="hidden"
                  />
                </label>

                {/* Live Mic Recorder for Comments */}
                {!isRecordingComment ? (
                  <button
                    type="button"
                    onClick={startCommentAudioRecord}
                    className="px-2 py-0.5 bg-neutral-100 hover:bg-neutral-200 border border-black font-bold flex items-center gap-1 text-red-600"
                  >
                    <Mic className="w-3 h-3" />
                    <span>Record Mic</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopCommentAudioRecord}
                    className="px-2 py-0.5 bg-red-600 text-white border border-black font-bold flex items-center gap-1 animate-pulse"
                  >
                    <Radio className="w-3 h-3" />
                    <span>Stop ({commentRecordSeconds}s)</span>
                  </button>
                )}

                {isUploadingComment && (
                  <span className="text-[10px] bg-[#FFE600] px-1 border border-black font-bold animate-pulse">
                    ☁️ Uploading to Drive...
                  </span>
                )}
                {commentMediaUrl && !isUploadingComment && (
                  <span className="text-[10px] bg-[#A3E635] px-1 border border-black font-bold">
                    ✓ Attachment Ready ({commentMediaType})
                  </span>
                )}
              </div>

              <button
                type="submit"
                disabled={isUploadingComment}
                className={`px-3 py-1 font-bold border border-black shadow-[1.5px_1.5px_0px_0px_#000] ${
                  isUploadingComment ? 'bg-neutral-300 cursor-not-allowed' : 'bg-[#FFE600]'
                }`}
              >
                {isUploadingComment ? 'Uploading...' : 'Send Comment'}
              </button>
            </div>
          </form>

        </div>
      )}

    </article>
  );
}

// ============================================================================
// POST CREATION MODAL WITH DEVICE MEDIA UPLOAD & LIVE MIC RECORDER
// ============================================================================

interface PostCreationModalProps {
  currentUser: User;
  appState: AppState;
  initialType: 'team' | 'individual';
  onClose: () => void;
  onSubmit: (post: Post) => void;
}

function PostCreationModal({
  currentUser,
  appState,
  initialType,
  onClose,
  onSubmit,
}: PostCreationModalProps) {
  const isTeacher = currentUser.role === 'teacher';

  const [postType, setPostType] = useState<'team' | 'individual'>(
    isTeacher ? 'individual' : initialType
  );
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [mediaType, setMediaType] = useState<'image' | 'video' | 'audio' | 'none'>('none');
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ percent: number; uploaded: number; total: number } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      uploadAbortRef.current?.abort();
    };
  }, []);

  // Live Microphone Audio Recording State
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<any>(null);

  // Deliverables contributions
  const teamMembers = useMemo(() => {
    if (!currentUser.teamId) return [];
    return appState.users.filter((u) => u.teamId === currentUser.teamId);
  }, [appState.users, currentUser.teamId]);

  const [contributions, setContributions] = useState<Contribution[]>([
    {
      studentId: currentUser.id,
      roleDescription: 'Circuit simulation and system integration.',
    },
  ]);

  const handleAddContributionRow = () => {
    const candidate = teamMembers.find(
      (tm) => !contributions.some((c) => c.studentId === tm.id)
    ) || appState.users.find((u) => u.role === 'student');

    if (candidate) {
      setContributions([
        ...contributions,
        { studentId: candidate.id, roleDescription: 'Module deliverable.' },
      ]);
    }
  };

  // Device file upload (image / video / audio) streamed in raw binary chunks directly to 5TB Google Drive
  const handleDeviceFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    uploadAbortRef.current?.abort();
    const controller = new AbortController();
    uploadAbortRef.current = controller;

    setUploadError(null);
    setMediaUrl(null);
    setMediaType('none');
    setIsUploading(true);
    setUploadProgress({ percent: 0, uploaded: 0, total: file.size });

    try {
      const gdriveUrl = await apiUploadFile(
        file,
        file.name,
        file.type,
        (percent, uploaded, total) => setUploadProgress({ percent, uploaded, total }),
        controller.signal
      );
      setMediaUrl(gdriveUrl);
      if (file.type.startsWith('image/')) setMediaType('image');
      else if (file.type.startsWith('video/')) setMediaType('video');
      else if (file.type.startsWith('audio/')) setMediaType('audio');
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        setUploadError('Upload cancelled.');
      } else {
        console.error('[Post] File upload error:', err);
        setUploadError(err?.message || 'Could not upload file to 5TB Google Drive. Please try again.');
      }
      setMediaUrl(null);
      setMediaType('none');
    } finally {
      uploadAbortRef.current = null;
      setIsUploading(false);
      setUploadProgress(null);
    }
  };

  // Live Mic Voice Note Recording with automatic 5TB GDrive upload
  const startAudioRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      audioChunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      mediaRecorderRef.current.onstop = async () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        stream.getTracks().forEach((track) => track.stop());
        setUploadError(null);
        setIsUploading(true);
        setUploadProgress({ percent: 0, uploaded: 0, total: blob.size });
        try {
          const gdriveUrl = await apiUploadFile(
            blob,
            `voice-note-${Date.now()}.webm`,
            'audio/webm',
            (percent, uploaded, total) => setUploadProgress({ percent, uploaded, total })
          );
          setMediaUrl(gdriveUrl);
          setMediaType('audio');
        } catch (err: any) {
          console.error('[Post Voice] Upload error:', err);
          setUploadError(err?.message || 'Voice note upload failed. Please try again.');
        } finally {
          setIsUploading(false);
          setUploadProgress(null);
        }
      };

      mediaRecorderRef.current.start();
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      alert('Could not access microphone. Please allow microphone permissions or upload an audio file.');
    }
  };

  const stopAudioRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      clearInterval(timerRef.current);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploading) return;
    if (!title.trim() || !caption.trim()) return;

    const newPost: Post = {
      id: 'p-' + Date.now(),
      authorId: currentUser.id,
      teamId: postType === 'team' ? currentUser.teamId : null,
      type: postType,
      visibility,
      title: title.trim(),
      caption: caption.trim(),
      mediaType,
      mediaUrl,
      contributions: postType === 'team' ? contributions : [],
      createdAt: new Date().toISOString(),
    };

    onSubmit(newPost);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white border-3 border-black shadow-[8px_8px_0px_0px_#000] w-full max-w-xl max-h-[90vh] flex flex-col my-8">
        
        <div className="bg-[#FFE600] p-3 border-b-2 border-black flex items-center justify-between font-black text-sm uppercase">
          <span>{isTeacher ? 'Publish Faculty Announcement' : 'Create Project Post'}</span>
          <button onClick={onClose} className="p-1 bg-white border border-black">✕</button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 overflow-y-auto space-y-3 flex-1 text-xs">
          
          {!isTeacher && (
            <div className="grid grid-cols-2 gap-2 font-mono font-bold">
              <button
                type="button"
                onClick={() => setPostType('team')}
                className={`py-1.5 border border-black ${postType === 'team' ? 'bg-[#FFE600]' : 'bg-white'}`}
              >
                Team Project
              </button>
              <button
                type="button"
                onClick={() => setPostType('individual')}
                className={`py-1.5 border border-black ${postType === 'individual' ? 'bg-[#38BDF8]' : 'bg-white'}`}
              >
                Solo Spotlight
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 font-mono font-bold">
            <button
              type="button"
              onClick={() => setVisibility('public')}
              className={`py-1.5 border border-black ${visibility === 'public' ? 'bg-[#A3E635]' : 'bg-white'}`}
            >
              Public to Classroom
            </button>
            <button
              type="button"
              onClick={() => setVisibility('private')}
              className={`py-1.5 border border-black ${visibility === 'private' ? 'bg-black text-[#FFE600]' : 'bg-white'}`}
            >
              Private (Team Only)
            </button>
          </div>

          <div>
            <label className="block font-mono font-bold mb-1">Post Title *</label>
            <input
              type="text"
              required
              placeholder="e.g. Sprint Deliverable: Prototype Architecture & Simulation"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full p-2 border border-black bg-[#FAF7EE] font-bold"
            />
          </div>

          <div>
            <label className="block font-mono font-bold mb-1">Mandatory Deliverable Caption *</label>
            <textarea
              required
              rows={3}
              placeholder="Detail your circuit schematics, Verilog code or results..."
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="w-full p-2 border border-black bg-[#FAF7EE]"
            />
          </div>

          {/* Device Media Upload & Live Mic Recorder */}
          <div className="p-3 border-2 border-black bg-[#FAF7EE] space-y-2">
            <div className="font-mono font-bold uppercase text-[11px] flex justify-between items-center">
              <span>Device Media & Live Microphone</span>
              {mediaUrl && (
                <span className="bg-[#A3E635] text-black px-1.5 py-0.2 border border-black text-[10px]">
                  Loaded: {mediaType.toUpperCase()}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              
              {/* Device Photo / Video / Audio File Upload */}
              <label className="p-2.5 bg-white border border-black shadow-[2px_2px_0px_0px_#000] cursor-pointer hover:bg-neutral-50 flex items-center justify-center gap-1.5 font-mono font-bold text-center">
                <Upload className="w-4 h-4" />
                <span>Upload From Device</span>
                <input
                  type="file"
                  accept="image/*,video/*,audio/*"
                  onChange={handleDeviceFileUpload}
                  className="hidden"
                />
              </label>

              {/* Live Mic Recorder */}
              {!isRecording ? (
                <button
                  type="button"
                  onClick={startAudioRecording}
                  className="p-2.5 bg-white border border-black shadow-[2px_2px_0px_0px_#000] hover:bg-neutral-50 font-mono font-bold flex items-center justify-center gap-1.5 text-red-600"
                >
                  <Mic className="w-4 h-4" />
                  <span>Record Voice Note</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopAudioRecording}
                  className="p-2.5 bg-red-600 text-white border border-black shadow-[2px_2px_0px_0px_#000] font-mono font-bold flex items-center justify-center gap-1.5 animate-pulse"
                >
                  <Radio className="w-4 h-4" />
                  <span>Stop Recording ({recordSeconds}s)</span>
                </button>
              )}

            </div>

            {/* Uploading progress indicator */}
            {isUploading && (
              <div className="mt-2 p-2.5 bg-[#FFE600] border-2 border-black font-mono text-xs font-black space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span>☁️ Uploading to 5TB Google Drive...</span>
                  <div className="flex items-center gap-2">
                    {uploadProgress && (
                      <span>
                        {uploadProgress.percent}% ({formatBytes(uploadProgress.uploaded)} / {formatBytes(uploadProgress.total)})
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => uploadAbortRef.current?.abort()}
                      className="px-2 py-0.5 bg-[#FB7185] border border-black text-[10px] font-black uppercase cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
                {uploadProgress && (
                  <div className="w-full h-2.5 bg-white border border-black overflow-hidden">
                    <div
                      className="h-full bg-[#A3E635] transition-all duration-200"
                      style={{ width: `${uploadProgress.percent}%` }}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Explicit Upload Error Banner */}
            {uploadError && !isUploading && (
              <div className="mt-2 p-2.5 bg-[#FB7185] border-2 border-black font-mono text-xs font-bold text-black flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Upload Failed: {uploadError}</span>
              </div>
            )}

            {/* Media Preview */}
            {mediaUrl && !isUploading && (
              <div className="mt-2 p-2 bg-white border border-black">
                {mediaType === 'image' && <img src={mediaUrl} className="max-h-48 w-auto max-w-full object-contain mx-auto" />}
                {mediaType === 'video' && <video controls src={mediaUrl} className="max-h-48 w-auto max-w-full object-contain mx-auto bg-black" />}
                {mediaType === 'audio' && <audio controls src={mediaUrl} className="w-full" />}
                <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono">
                  {mediaUrl.startsWith('/api/media/') || mediaUrl.includes('googleusercontent.com') ? (
                    <span className="text-[#16A34A] font-bold">✓ Verified in 5TB Drive (Teamin-Media)</span>
                  ) : (
                    <span className="text-amber-700 font-bold">⚠ Local preview only (not in cloud)</span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMediaUrl(null);
                      setMediaType('none');
                      setUploadError(null);
                    }}
                    className="text-red-600 underline cursor-pointer"
                  >
                    Remove Media
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Member Deliverables Breakdown */}
          {postType === 'team' && (
            <div className="p-2.5 border border-black bg-[#FFFDEB] space-y-2">
              <div className="flex justify-between items-center font-mono font-bold">
                <span>Member Contributions:</span>
                <button
                  type="button"
                  onClick={handleAddContributionRow}
                  className="px-1.5 py-0.5 bg-[#A3E635] border border-black"
                >
                  + Add Member
                </button>
              </div>

              {contributions.map((c, i) => (
                <div key={i} className="flex gap-1.5">
                  <select
                    value={c.studentId}
                    onChange={(e) =>
                      setContributions(
                        contributions.map((x, idx) => (idx === i ? { ...x, studentId: e.target.value } : x))
                      )
                    }
                    className="p-1 border border-black bg-white font-mono max-w-[140px]"
                  >
                    {appState.users
                      .filter((u) => u.role === 'student')
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.roll})
                        </option>
                      ))}
                  </select>
                  <input
                    type="text"
                    placeholder="Deliverable (e.g. Circuit Schematics & Simulation)"
                    value={c.roleDescription}
                    onChange={(e) =>
                      setContributions(
                        contributions.map((x, idx) => (idx === i ? { ...x, roleDescription: e.target.value } : x))
                      )
                    }
                    className="flex-1 p-1 border border-black bg-white"
                  />
                </div>
              ))}
            </div>
          )}

          <div className="text-right pt-2 border-t border-black">
            <button
              type="submit"
              disabled={isUploading}
              className={`px-4 py-2 font-mono text-xs font-bold border-2 border-black shadow-[2px_2px_0px_0px_#000] ${
                isUploading ? 'bg-neutral-300 cursor-not-allowed' : 'bg-[#FFE600] hover:translate-x-[1px] hover:translate-y-[1px]'
              }`}
            >
              {isUploading ? 'Uploading Media...' : 'Publish Post'}
            </button>
          </div>

        </form>

      </div>
    </div>
  );
}

// ============================================================================
// 1-ON-1 DIRECT MESSAGING (DM) DRAWER WITH 30-DAY AUTO-PURGE
// ============================================================================

interface DirectMessagingDrawerProps {
  currentUser: User;
  appState: AppState;
  activeChatUserId: string | null;
  setActiveChatUserId: (id: string | null) => void;
  onClose: () => void;
  onSendMessage: (receiverId: string, content: string) => void;
  onMarkAsRead: (senderId: string) => void;
}

function DirectMessagingDrawer({
  currentUser,
  appState,
  activeChatUserId,
  setActiveChatUserId,
  onClose,
  onSendMessage,
  onMarkAsRead,
}: DirectMessagingDrawerProps) {
  const [chatSearch, setChatSearch] = useState('');
  const [messageText, setMessageText] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const currentUserId = String(currentUser.id);
  const activeChatId = activeChatUserId ? String(activeChatUserId) : null;

  // Mark active chat as read
  useEffect(() => {
    if (activeChatId) {
      onMarkAsRead(activeChatId);
    }
  }, [activeChatId, appState.messages.length]);

  // Scroll to bottom of chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [appState.messages, activeChatId]);

  const activeContact = activeChatId
    ? appState.users.find((u) => String(u.id) === activeChatId)
    : null;

  // Filter and sort messages between current user and active contact chronologically ascending
  const conversationMessages = useMemo(() => {
    if (!activeChatId) return [];
    return appState.messages
      .filter(
        (m) =>
          (String(m.senderId) === currentUserId && String(m.receiverId) === activeChatId) ||
          (String(m.senderId) === activeChatId && String(m.receiverId) === currentUserId)
      )
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  }, [appState.messages, activeChatId, currentUserId]);

  // Instagram-style contacts computation:
  // For every eligible contact, get thread, latest message, and last timestamp.
  // Sort by latest message timestamp descending so that any sent/received message immediately jumps to index 0!
  const sortedContacts = useMemo(() => {
    const eligible = appState.users.filter((u) => String(u.id) !== currentUserId);

    const withMeta = eligible.map((contact) => {
      const thread = appState.messages.filter(
        (m) =>
          (String(m.senderId) === currentUserId && String(m.receiverId) === String(contact.id)) ||
          (String(m.senderId) === String(contact.id) && String(m.receiverId) === currentUserId)
      );

      thread.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
      const lastMsg = thread.length > 0 ? thread[thread.length - 1] : null;
      const lastTime = lastMsg ? new Date(lastMsg.timestamp).getTime() : 0;
      const unreadCount = thread.filter(
        (m) => String(m.senderId) === String(contact.id) && !m.read
      ).length;

      return {
        contact,
        lastMsg,
        lastTime,
        unreadCount,
      };
    });

    // Instagram DMs sorting: newest message timestamp first
    withMeta.sort((a, b) => {
      if (b.lastTime !== a.lastTime) {
        return b.lastTime - a.lastTime;
      }
      return a.contact.name.localeCompare(b.contact.name);
    });

    return withMeta;
  }, [appState.users, appState.messages, currentUserId]);

  const filteredContacts = chatSearch
    ? sortedContacts.filter(
        (item) =>
          item.contact.name.toLowerCase().includes(chatSearch.toLowerCase()) ||
          (item.contact.roll && item.contact.roll.toLowerCase().includes(chatSearch.toLowerCase()))
      )
    : sortedContacts;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim() || !activeChatId) return;
    onSendMessage(activeChatId, messageText.trim());
    setMessageText('');
  };

  const formatMsgTime = (timestamp: string) => {
    try {
      const d = new Date(timestamp);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
      <div className="bg-white border-l-3 border-black w-full max-w-2xl h-full flex flex-col shadow-[-6px_0px_0px_0px_#000]">
        
        {/* Top Drawer Header */}
        <div className="bg-[#38BDF8] p-4 border-b-3 border-black flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <MessageCircle className="w-5 h-5 stroke-[2.5]" />
              <h2 className="font-black text-lg uppercase tracking-tight">
                TeamIn Direct Messages
              </h2>
            </div>
            <p className="font-mono text-[10px] text-neutral-800 font-bold mt-0.5">
              1-on-1 End-to-End Chat • 30-Day Auto-Purged Retention
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 bg-white border-2 border-black hover:bg-neutral-100 shadow-[2px_2px_0px_0px_#000]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 30-Day Retention Notice Banner */}
        <div className="bg-[#FFFDEB] p-2.5 border-b-2 border-black text-xs font-mono font-bold flex items-center gap-2 shrink-0">
          <Clock className="w-4 h-4 text-purple-700 shrink-0" />
          <span>
            Notice: Messages are stored securely for 30 days and automatically purged thereafter.
          </span>
        </div>

        {/* Two-Column Chat Workspace - Responsive for Mobile & Desktop */}
        <div className="flex-1 flex overflow-hidden relative">
          
          {/* Left Contacts Panel (full width on mobile when no contact selected; hidden on mobile when chat open) */}
          <div className={`${activeContact ? 'hidden md:flex' : 'flex'} w-full md:w-72 border-r-0 md:border-r-2 border-black flex-col bg-[#FAF7EE]`}>
            <div className="p-2.5 border-b border-black">
              <input
                type="text"
                placeholder="Search classmates / faculty..."
                value={chatSearch}
                onChange={(e) => setChatSearch(e.target.value)}
                className="w-full text-xs font-mono p-1.5 border border-black bg-white focus:outline-none"
              />
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-black/20">
              {filteredContacts.map(({ contact, lastMsg, unreadCount }) => {
                const isSelected = activeChatUserId === contact.id;

                return (
                  <div
                    key={contact.id}
                    onClick={() => setActiveChatUserId(contact.id)}
                    className={`p-2.5 cursor-pointer transition-all flex items-center justify-between ${
                      isSelected ? 'bg-[#FFE600] font-bold' : 'hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate min-w-0 flex-1 mr-1">
                      <img src={contact.avatar} className="w-8 h-8 border border-black object-cover shrink-0" />
                      <div className="truncate min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs truncate font-bold">{contact.name}</span>
                          {lastMsg && (
                            <span className="text-[9px] font-mono text-neutral-500 shrink-0">
                              {formatMsgTime(lastMsg.timestamp)}
                            </span>
                          )}
                        </div>
                        {lastMsg ? (
                          <p className={`text-[11px] truncate font-mono ${unreadCount > 0 ? 'font-black text-black' : 'text-neutral-600'}`}>
                            {String(lastMsg.senderId) === currentUserId ? 'You: ' : ''}
                            {lastMsg.content}
                          </p>
                        ) : (
                          <p className="text-[10px] font-mono text-neutral-400 truncate">
                            {contact.roll || (contact.role === 'teacher' ? 'Faculty Instructor' : 'Member')}
                          </p>
                        )}
                      </div>
                    </div>

                    {unreadCount > 0 && (
                      <span className="font-mono text-[9px] font-black bg-[#FB7185] text-white px-1.5 py-0.5 border border-black shrink-0">
                        {unreadCount}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Active Chat Panel (full width on mobile when contact selected; hidden on mobile when browsing contacts) */}
          <div className={`${activeContact ? 'flex' : 'hidden md:flex'} flex-1 flex-col bg-white`}>
            {activeContact ? (
              <>
                {/* Active Chat Header */}
                <div className="p-3 bg-[#FAF7EE] border-b-2 border-black flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-2">
                    {/* Mobile Back Button to return to contacts list */}
                    <button
                      type="button"
                      onClick={() => setActiveChatUserId(null)}
                      className="md:hidden px-2 py-1 bg-white border border-black font-mono font-bold text-xs shadow-[1px_1px_0px_0px_#000] flex items-center gap-1 hover:bg-neutral-100"
                    >
                      ← Back
                    </button>
                    <img src={activeContact.avatar} className="w-8 h-8 border border-black object-cover" />
                    <div>
                      <div className="font-bold text-xs">{activeContact.name}</div>
                      <div className="font-mono text-[10px] text-neutral-600">
                        {activeContact.roll || 'Teacher'} • {activeContact.section || 'Classroom'}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-[10px] bg-[#A3E635] px-1.5 py-0.2 border border-black font-bold">
                    Active
                  </span>
                </div>

                {/* Message Log */}
                <div className="flex-1 p-4 overflow-y-auto space-y-2.5">
                  {conversationMessages.length === 0 ? (
                    <div className="p-6 text-center font-mono text-xs text-neutral-500">
                      No message history with {activeContact.name}. Say hello!
                    </div>
                  ) : (
                    conversationMessages.map((msg) => {
                      const isMe = String(msg.senderId) === currentUserId;
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`p-2.5 max-w-[78%] border-2 border-black text-xs font-mono shadow-[2px_2px_0px_0px_#000] ${
                              isMe ? 'bg-[#FFE600] text-black' : 'bg-[#FAF7EE] text-black'
                            }`}
                          >
                            <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                          </div>
                          <span className="text-[9px] font-mono text-neutral-400 mt-1 px-1">
                            {formatMsgTime(msg.timestamp)}
                          </span>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Message Input */}
                <form onSubmit={handleSend} className="p-3 border-t-2 border-black bg-[#FAF7EE] flex gap-2 shrink-0">
                  <input
                    type="text"
                    placeholder={`Message ${activeContact.name}...`}
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    className="flex-1 text-xs font-mono p-2 border-2 border-black bg-white focus:outline-none focus:bg-[#FFFDEB]"
                  />
                  <button
                    type="submit"
                    disabled={!messageText.trim()}
                    className={`px-3 py-2 border-2 border-black font-black text-xs font-mono uppercase flex items-center gap-1 shadow-[2px_2px_0px_0px_#000] transition-all ${
                      messageText.trim()
                        ? 'bg-[#38BDF8] text-black hover:translate-x-[1px] hover:translate-y-[1px] active:translate-x-[2px] active:translate-y-[2px]'
                        : 'bg-neutral-200 text-neutral-400 cursor-not-allowed shadow-none'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send</span>
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-[#FAF7EE]">
                <div className="w-16 h-16 bg-[#38BDF8] border-2 border-black shadow-[4px_4px_0px_0px_#000] flex items-center justify-center mb-4">
                  <MessageCircle className="w-8 h-8 text-black" />
                </div>
                <h4 className="font-black text-sm uppercase">Direct Messages</h4>
                <p className="text-xs font-mono text-neutral-600 mt-1 max-w-xs">
                  Choose from any of the classroom members or faculty to start a 1-on-1 direct conversation.
                </p>
              </div>
            )}
          </div>

        </div>

      </div>
    </div>
  );
}

// ============================================================================
// PROFILE VIEWS (STUDENT & TEAM)
// ============================================================================

interface StudentProfileViewProps {
  studentId: string;
  appState: AppState;
  currentUser: User;
  getUserPoints: (id: string) => number;
  onNavigate: (view: 'feed' | 'teams' | 'students' | 'student-profile' | 'team-profile', id?: string) => void;
  onOpenAward: (studentId: string) => void;
  onOpenSolo: () => void;
  onEditProfile?: (user: User) => void;
  onOpenDm: (userId: string) => void;
  onRatePost: (postId: string, score: number, note?: string) => void;
  onAddComment: (postId: string, content: string, mediaType: any, mediaUrl?: string) => void;
  onDeletePost?: (postId: string) => void;
}

function StudentProfileView({
  studentId,
  appState,
  currentUser,
  getUserPoints,
  onNavigate,
  onOpenAward,
  onOpenSolo,
  onEditProfile,
  onOpenDm,
  onRatePost,
  onAddComment,
  onDeletePost,
}: StudentProfileViewProps) {
  const student = appState.users.find((u) => u.id === studentId);
  const team = student?.teamId ? appState.teams.find((t) => t.id === student.teamId) : null;
  const isTeacher = currentUser.role === 'teacher';
  const isSelf = currentUser.id === studentId;

  if (!student) return <div className="p-6 bg-white border-2 border-black">Student not found.</div>;

  const ledger = appState.pointsLedger.filter(
    (e) => e.targetType === 'student' && e.targetId === student.id
  );
  const soloPosts = appState.posts.filter((p) => p.authorId === student.id && p.type === 'individual');

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <button
        onClick={() => onNavigate('feed')}
        className="px-3 py-1 font-mono text-xs font-bold bg-white border-2 border-black shadow-[2px_2px_0px_0px_#000]"
      >
        ← Back to Feed
      </button>

      <div className="bg-white border-3 border-black shadow-[4px_4px_0px_0px_#000] p-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <img src={student.avatar} className="w-16 h-16 border-2 border-black object-cover" />
            <div>
              <h1 className="font-black text-2xl">{student.name}</h1>
              <p className="font-mono text-xs text-neutral-600">
                Roll No: {student.roll || student.username} • {student.section || 'Classroom'} • {team?.name || 'Unassigned'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isSelf && (
              <button
                onClick={() => onOpenDm(student.id)}
                className="px-3 py-1.5 font-mono text-xs font-bold bg-[#38BDF8] border border-black shadow-[2px_2px_0px_0px_#000]"
              >
                💬 Send DM
              </button>
            )}
            {isTeacher && (
              <button
                onClick={() => onOpenAward(student.id)}
                className="px-3 py-1.5 font-mono text-xs font-bold bg-[#C084FC] border border-black shadow-[2px_2px_0px_0px_#000]"
              >
                + Award Points
              </button>
            )}
            {(isTeacher || isSelf) && (
              <button
                onClick={() => onEditProfile && onEditProfile(student)}
                className="px-3 py-1.5 font-mono text-xs font-bold bg-[#FFE600] border border-black shadow-[2px_2px_0px_0px_#000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center gap-1"
                title="Edit Student Profile"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </button>
            )}
            {(isSelf || isTeacher) && (
              <button
                onClick={onOpenSolo}
                className="px-3 py-1.5 font-mono text-xs font-bold bg-[#A3E635] border border-black shadow-[2px_2px_0px_0px_#000]"
              >
                Upload Solo Post
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 p-3 bg-[#FAF7EE] border-2 border-black flex items-center justify-between font-mono text-xs">
          <span className="font-bold uppercase">Individual Points Earned:</span>
          <span className="font-black text-lg bg-[#A3E635] px-2 py-0.5 border border-black">
            {getUserPoints(student.id)} pts
          </span>
        </div>
      </div>

      {/* Points Ledger Timeline */}
      <div className="bg-white border-3 border-black shadow-[4px_4px_0px_0px_#000] p-4">
        <h3 className="font-black text-sm uppercase mb-3">Points Ledger Timeline</h3>
        {ledger.length === 0 ? (
          <p className="text-xs font-mono text-neutral-500">No teacher awards logged yet.</p>
        ) : (
          <div className="space-y-2">
            {ledger.map((e) => (
              <div key={e.id} className="p-2.5 bg-[#FAF7EE] border border-black flex items-center justify-between text-xs font-mono">
                <div>
                  <span className="font-black bg-[#C084FC] px-1.5 border border-black mr-2">
                    +{e.amount} pts
                  </span>
                  <strong className="mr-2">[{e.category}]</strong>
                  <span className="italic">"{e.note}"</span>
                </div>
                <span className="text-[10px] text-neutral-500">{e.createdAt}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Solo Posts */}
      <div className="space-y-3">
        <h3 className="font-black text-sm uppercase">Solo Lab Spotlights</h3>
        {soloPosts.length === 0 ? (
          <div className="p-4 bg-white border-2 border-black font-mono text-xs text-neutral-500">
            No solo posts published yet.
          </div>
        ) : (
          soloPosts.map((p) => (
            <PostCardItem
              key={p.id}
              post={p}
              appState={appState}
              currentUser={currentUser}
              onRatePost={onRatePost}
              onAddComment={onAddComment}
              onDeletePost={onDeletePost}
              onNavigate={onNavigate}
              onOpenAward={onOpenAward}
              onOpenDm={onOpenDm}
            />
          ))
        )}
      </div>

    </div>
  );
}

interface TeamProfileViewProps {
  teamId: string;
  appState: AppState;
  currentUser: User;
  getTeamPoints: (id: string) => number;
  getUserPoints: (id: string) => number;
  onNavigate: (view: 'feed' | 'teams' | 'students' | 'student-profile' | 'team-profile', id?: string) => void;
  onOpenAward: (teamId: string) => void;
  onOpenTeamPost: () => void;
  onEditTeam?: (team: Team) => void;
  onRemoveMember?: (studentId: string, teamId: string) => void;
  onAddMember?: (studentId: string, teamId: string) => void;
  onOpenDm: (userId: string) => void;
  onRatePost: (postId: string, score: number, note?: string) => void;
  onAddComment: (postId: string, content: string, mediaType: any, mediaUrl?: string) => void;
  onDeletePost?: (postId: string) => void;
}

function TeamProfileView({
  teamId,
  appState,
  currentUser,
  getTeamPoints,
  getUserPoints,
  onNavigate,
  onOpenAward,
  onOpenTeamPost,
  onEditTeam,
  onRemoveMember,
  onAddMember,
  onOpenDm,
  onRatePost,
  onAddComment,
  onDeletePost,
}: TeamProfileViewProps) {
  const team = appState.teams.find((t) => t.id === teamId);
  const isTeacher = currentUser.role === 'teacher';

  if (!team) return <div className="p-6 bg-white border-2 border-black">Team not found.</div>;

  const members = appState.users.filter((u) => u.teamId === team.id);
  const posts = appState.posts.filter((p) => p.teamId === team.id);
  const ledger = appState.pointsLedger.filter((e) => e.targetType === 'team' && e.targetId === team.id);

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <button
        onClick={() => onNavigate('feed')}
        className="px-3 py-1 font-mono text-xs font-bold bg-white border-2 border-black shadow-[2px_2px_0px_0px_#000]"
      >
        ← Back to Feed
      </button>

      <div className="bg-white border-3 border-black shadow-[4px_4px_0px_0px_#000] p-5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h1 className="font-black text-2xl">{team.name}</h1>
            <p className="text-xs text-neutral-600 mt-0.5">{team.description}</p>
          </div>
          <div className="flex items-center gap-2">
            {isTeacher && (
              <>
                <button
                  onClick={() => onEditTeam && onEditTeam(team)}
                  className="px-3 py-1 font-mono text-xs font-bold bg-[#A3E635] border border-black shadow-[2px_2px_0px_0px_#000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center gap-1"
                  title="Full Editing Access: Edit Team & Manage Members"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Team & Members</span>
                </button>
                <button
                  onClick={() => onOpenAward(team.id)}
                  className="px-3 py-1 font-mono text-xs font-bold bg-[#C084FC] border border-black shadow-[2px_2px_0px_0px_#000]"
                >
                  + Award Team Points
                </button>
              </>
            )}
            <button
              onClick={onOpenTeamPost}
              className="px-3 py-1 font-mono text-xs font-bold bg-[#FFE600] border border-black shadow-[2px_2px_0px_0px_#000]"
            >
              + Post Sprint Deliverable
            </button>
          </div>
        </div>

        <div className="mt-4 p-3 bg-[#FAF7EE] border-2 border-black flex items-center justify-between font-mono text-xs">
          <span className="font-bold uppercase">Team Points:</span>
          <span className="font-black text-lg bg-[#FFE600] px-2 py-0.5 border border-black">
            {getTeamPoints(team.id)} pts
          </span>
        </div>
      </div>

      {/* Member Roster */}
      <div className="bg-white border-3 border-black shadow-[4px_4px_0px_0px_#000] p-4">
        <h3 className="font-black text-sm uppercase mb-2">Team Member Roster ({members.length})</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {members.map((m) => (
            <div
              key={m.id}
              className="p-2 border border-black flex items-center justify-between text-xs"
            >
              <div
                onClick={() => onNavigate('student-profile', m.id)}
                className="cursor-pointer hover:underline truncate mr-2"
              >
                <strong>{m.name}</strong> <span className="font-mono text-neutral-500">({m.roll || m.username})</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono font-bold bg-[#A3E635] px-1 border border-black">
                  {getUserPoints(m.id)} pts
                </span>
                {m.id !== currentUser.id && (
                  <button
                    onClick={() => onOpenDm(m.id)}
                    className="text-[10px] font-mono bg-[#38BDF8] px-1.5 py-0.5 border border-black font-bold"
                  >
                    DM
                  </button>
                )}
                {isTeacher && onRemoveMember && (
                  <button
                    onClick={() => onRemoveMember(m.id, team.id)}
                    className="text-[10px] font-mono bg-[#FB7185] hover:bg-[#f43f5e] px-1.5 py-0.5 border border-black font-bold text-black"
                    title="Remove from team"
                  >
                    ✕ Remove
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {isTeacher && onAddMember && (
          <div className="mt-3 pt-3 border-t border-black flex items-center gap-2 flex-wrap">
            <span className="font-mono text-xs font-bold uppercase">Quick Add Student:</span>
            <select
              className="p-1.5 border-2 border-black bg-[#FAF7EE] text-xs font-mono font-bold flex-1 max-w-xs focus:outline-none focus:bg-white"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) {
                  onAddMember(e.target.value, team.id);
                  e.target.value = '';
                }
              }}
            >
              <option value="" disabled>-- Select Any Student to Add --</option>
              {appState.users
                .filter((u) => u.role === 'student' && u.teamId !== team.id)
                .map((u) => {
                  const currentTeam = u.teamId ? appState.teams.find((t) => t.id === u.teamId) : null;
                  return (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.roll || u.username}) {currentTeam ? `[Transfer from ${currentTeam.name}]` : '[Unassigned]'}
                    </option>
                  );
                })}
            </select>
          </div>
        )}
      </div>

      {/* Points Ledger Timeline */}
      <div className="bg-white border-3 border-black shadow-[4px_4px_0px_0px_#000] p-4">
        <h3 className="font-black text-sm uppercase mb-3">Team Points Ledger Timeline</h3>
        {ledger.length === 0 ? (
          <p className="text-xs font-mono text-neutral-500">No teacher awards logged for this team yet.</p>
        ) : (
          <div className="space-y-2">
            {ledger.map((e) => (
              <div key={e.id} className="p-2.5 bg-[#FAF7EE] border border-black flex items-center justify-between text-xs font-mono">
                <div>
                  <span className="font-black bg-[#C084FC] px-1.5 border border-black mr-2">
                    +{e.amount} pts
                  </span>
                  <strong className="mr-2">[{e.category}]</strong>
                  <span className="italic">"{e.note}"</span>
                </div>
                <span className="text-[10px] text-neutral-500">{e.createdAt}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Team Posts */}
      <div className="space-y-3">
        <h3 className="font-black text-sm uppercase">Team Sprint Project Archive</h3>
        {posts.length === 0 ? (
          <div className="p-4 bg-white border-2 border-black font-mono text-xs text-neutral-500">
            No sprint posts published yet.
          </div>
        ) : (
          posts.map((p) => (
            <PostCardItem
              key={p.id}
              post={p}
              appState={appState}
              currentUser={currentUser}
              onRatePost={onRatePost}
              onAddComment={onAddComment}
              onDeletePost={onDeletePost}
              onNavigate={onNavigate}
              onOpenAward={onOpenAward}
              onOpenDm={onOpenDm}
            />
          ))
        )}
      </div>

    </div>
  );
}

// ============================================================================
// DIRECTORIES (TEAMS & STUDENTS)
// ============================================================================

function TeamsDirectoryView({
  appState,
  getTeamPoints,
  onNavigate,
  isTeacher,
  onCreateTeam,
  onEditTeam,
}: any) {
  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div className="flex justify-between items-center pb-2 border-b-2 border-black flex-wrap gap-2">
        <h1 className="font-black text-xl uppercase">
          TeamIn Project Teams ({appState.teams.length})
        </h1>
        {isTeacher && (
          <button
            onClick={onCreateTeam}
            className="px-3 py-1.5 font-mono text-xs font-bold bg-[#FFE600] border-2 border-black shadow-[2px_2px_0px_0px_#000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center gap-1.5"
          >
            <FolderPlus className="w-4 h-4 stroke-[2.5]" />
            <span>+ Create Team</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {appState.teams.map((t: Team) => {
          const memberCount = appState.users.filter((u: User) => u.teamId === t.id).length;
          return (
            <div
              key={t.id}
              className="p-3 bg-white border-2 border-black shadow-[3px_3px_0px_0px_#000] flex flex-col justify-between hover:translate-x-[1px] hover:translate-y-[1px] transition-all"
            >
              <div>
                <div className="flex items-center justify-between mb-1 gap-1">
                  <span
                    onClick={() => onNavigate('team-profile', t.id)}
                    className="font-bold text-sm cursor-pointer hover:underline truncate"
                  >
                    {t.name}
                  </span>
                  <span className="font-mono text-xs font-bold bg-[#FFE600] px-1 border border-black shrink-0">
                    {getTeamPoints(t.id)} pts
                  </span>
                </div>
                <p
                  onClick={() => onNavigate('team-profile', t.id)}
                  className="text-xs text-neutral-600 line-clamp-2 cursor-pointer mb-2"
                >
                  {t.description}
                </p>
              </div>

              <div className="pt-2 border-t border-black/15 flex items-center justify-between text-[11px] font-mono">
                <span className="text-neutral-500 font-bold">{memberCount} Members</span>
                <div className="flex items-center gap-1.5">
                  {isTeacher && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditTeam(t);
                      }}
                      className="px-2 py-0.5 bg-[#A3E635] border border-black font-bold hover:bg-[#86efac] flex items-center gap-1"
                      title="Edit Team Details"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                  )}
                  <button
                    onClick={() => onNavigate('team-profile', t.id)}
                    className="px-2 py-0.5 bg-black text-white border border-black font-bold"
                  >
                    View →
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function StudentsDirectoryView({
  appState,
  getUserPoints,
  onNavigate,
  onOpenDm,
  isTeacher,
  onEditUser,
  onCreateUser,
}: any) {
  const students = appState.users.filter((u: User) => u.role === 'student');
  const teachers = appState.users.filter((u: User) => u.role === 'teacher');
  const [filterRole, setFilterRole] = useState<'all' | 'students' | 'faculty'>('students');

  const displayedUsers =
    filterRole === 'students'
      ? students
      : filterRole === 'faculty'
      ? teachers
      : appState.users;

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div className="flex justify-between items-center pb-2 border-b-2 border-black flex-wrap gap-2">
        <div>
          <h1 className="font-black text-xl uppercase">
            TeamIn Members Roster ({students.length} Students)
          </h1>
          <div className="flex gap-1.5 mt-1 font-mono text-[11px]">
            <button
              onClick={() => setFilterRole('students')}
              className={`px-2 py-0.5 border border-black ${filterRole === 'students' ? 'bg-[#A3E635] font-bold' : 'bg-white'}`}
            >
              Students ({students.length})
            </button>
            <button
              onClick={() => setFilterRole('faculty')}
              className={`px-2 py-0.5 border border-black ${filterRole === 'faculty' ? 'bg-[#C084FC] font-bold' : 'bg-white'}`}
            >
              Faculty / Admin ({teachers.length})
            </button>
            <button
              onClick={() => setFilterRole('all')}
              className={`px-2 py-0.5 border border-black ${filterRole === 'all' ? 'bg-neutral-200 font-bold' : 'bg-white'}`}
            >
              All ({appState.users.length})
            </button>
          </div>
        </div>

        {isTeacher && (
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => onCreateUser && onCreateUser('teacher')}
              className="px-3 py-1.5 bg-[#C084FC] hover:bg-[#a855f7] border-2 border-black font-mono text-xs font-black uppercase flex items-center gap-1.5 shadow-[2px_2px_0px_#000] cursor-pointer active:translate-x-[1px] active:translate-y-[1px] transition-all"
              title="Superadmin: Provision an additional Faculty / Admin account"
            >
              <GraduationCap className="w-4 h-4 stroke-[2.5]" />
              <span>+ Create Admin / Faculty</span>
            </button>
            <button
              type="button"
              onClick={() => onCreateUser && onCreateUser('student')}
              className="px-3 py-1.5 bg-[#A3E635] hover:bg-[#86efac] border-2 border-black font-mono text-xs font-black uppercase flex items-center gap-1.5 shadow-[2px_2px_0px_#000] cursor-pointer active:translate-x-[1px] active:translate-y-[1px] transition-all"
              title="Add a new student to the classroom"
            >
              <UserPlus className="w-4 h-4 stroke-[2.5]" />
              <span>+ Add Student</span>
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {displayedUsers.map((user: User) => {
          const team = appState.teams.find((t: Team) => t.id === user.teamId);
          const isUserStudent = user.role === 'student';
          return (
            <div
              key={user.id}
              className="p-3 bg-white border-2 border-black shadow-[3px_3px_0px_0px_#000] flex items-center justify-between"
            >
              <div
                onClick={() => onNavigate('student-profile', user.id)}
                className="cursor-pointer truncate flex-1 mr-2"
              >
                <div className="flex items-center gap-1.5 truncate">
                  <span className="font-bold text-sm truncate">{user.name}</span>
                  {user.role === 'teacher' && (
                    <span className="font-mono text-[9px] font-black bg-[#C084FC] px-1 border border-black">
                      Admin
                    </span>
                  )}
                </div>
                <div className="font-mono text-[10px] text-neutral-500 truncate">
                  {user.roll || user.username} • {team?.name || (user.role === 'teacher' ? 'Faculty Instructor' : 'Unassigned')}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {isUserStudent && (
                  <span className="font-mono text-xs font-bold bg-[#A3E635] px-1 border border-black">
                    {getUserPoints(user.id)} pts
                  </span>
                )}
                {isTeacher && (
                  <button
                    onClick={() => onEditUser && onEditUser(user)}
                    className="p-1 bg-[#FFE600] border border-black font-mono text-[10px] flex items-center justify-center hover:bg-[#fde047]"
                    title="Edit Member Profile"
                  >
                    <Edit3 className="w-3 h-3" />
                  </button>
                )}
                <button
                  onClick={() => onOpenDm(user.id)}
                  className="p-1 bg-[#38BDF8] border border-black font-mono text-[10px]"
                  title="Direct Message"
                >
                  💬
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// TEACHER MODALS (POINTS AWARD & 4-TIER PDF EXPORT SUITE)
// ============================================================================

// ============================================================================
// TEACHER MODAL: CREATE / EDIT TEAM
// ============================================================================

function TeamManagementModal({
  initialTeam,
  allUsers,
  allTeams,
  onClose,
  onSave,
}: {
  initialTeam?: Team | null;
  allUsers: User[];
  allTeams: Team[];
  onClose: () => void;
  onSave: (teamData: { id?: string; name: string; description: string; memberIds?: string[] }) => void;
}) {
  const isEditing = Boolean(initialTeam?.id);
  const [name, setName] = useState(initialTeam?.name || '');
  const [description, setDescription] = useState(initialTeam?.description || '');

  // Pre-fill selected members
  const initialMemberIds = useMemo(() => {
    if (!initialTeam?.id) return [];
    return allUsers.filter((u) => u.role === 'student' && u.teamId === initialTeam.id).map((u) => u.id);
  }, [initialTeam, allUsers]);

  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>(initialMemberIds);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'unassigned' | 'selected'>('all');
  const [error, setError] = useState('');

  const allStudents = useMemo(() => {
    return allUsers.filter((u) => u.role === 'student');
  }, [allUsers]);

  const filteredStudents = useMemo(() => {
    return allStudents.filter((student) => {
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesName = student.name.toLowerCase().includes(query);
        const matchesRoll = (student.roll || student.username).toLowerCase().includes(query);
        if (!matchesName && !matchesRoll) return false;
      }
      if (filterMode === 'unassigned') {
        return !student.teamId || student.teamId === initialTeam?.id;
      }
      if (filterMode === 'selected') {
        return selectedStudentIds.includes(student.id);
      }
      return true;
    });
  }, [allStudents, searchQuery, filterMode, selectedStudentIds, initialTeam]);

  const toggleStudent = (studentId: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  };

  const handleSelectAllUnassigned = () => {
    const unassignedIds = allStudents
      .filter((s) => !s.teamId || s.teamId === initialTeam?.id)
      .map((s) => s.id);
    setSelectedStudentIds(Array.from(new Set([...selectedStudentIds, ...unassignedIds])));
  };

  const handleClearAll = () => {
    setSelectedStudentIds([]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Team name is required.');
      return;
    }
    onSave({
      id: initialTeam?.id,
      name: name.trim(),
      description: description.trim(),
      memberIds: selectedStudentIds,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white border-3 border-black shadow-[8px_8px_0px_0px_#000] w-full max-w-xl p-5 text-xs font-mono max-h-[92vh] overflow-y-auto">
        <div className="flex justify-between items-center border-b-2 border-black pb-2 mb-3 font-black text-sm uppercase">
          <div className="flex items-center gap-2">
            {isEditing ? <Edit3 className="w-4 h-4 stroke-[2.5]" /> : <FolderPlus className="w-4 h-4 stroke-[2.5]" />}
            <span>{isEditing ? `Edit Team & Members: ${initialTeam?.name}` : 'Create Team & Assign Students'}</span>
          </div>
          <button onClick={onClose} className="p-1 border border-black hover:bg-neutral-100 font-bold">✕</button>
        </div>

        {error && (
          <div className="mb-3 p-2 bg-[#FB7185] border-2 border-black font-bold text-black flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block font-black uppercase mb-1">Team Name *</label>
            <input
              type="text"
              required
              placeholder="e.g. Autonomous Robotics & Drone Lab"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              className="w-full p-2 border-2 border-black bg-[#FAF7EE] font-bold text-xs focus:outline-none focus:bg-white"
            />
          </div>

          <div>
            <label className="block font-black uppercase mb-1">Description / Project Scope</label>
            <textarea
              rows={2}
              placeholder="Describe the research goals, sprint focus, or project deliverable..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-2 border-2 border-black bg-[#FAF7EE] text-xs focus:outline-none focus:bg-white"
            />
          </div>

          {/* Teacher Full Editing Access: Member Selection */}
          <div className="border-2 border-black p-3 bg-neutral-50 space-y-2">
            <div className="flex justify-between items-center flex-wrap gap-1 font-bold">
              <span className="uppercase font-black text-xs flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                Team Members ({selectedStudentIds.length} Selected)
              </span>
              <div className="flex items-center gap-1.5 text-[10px]">
                <button
                  type="button"
                  onClick={handleSelectAllUnassigned}
                  className="px-1.5 py-0.5 bg-[#A3E635] border border-black hover:bg-[#86efac]"
                  title="Add all unassigned students to this team"
                >
                  + Add Unassigned
                </button>
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="px-1.5 py-0.5 bg-neutral-200 border border-black hover:bg-neutral-300"
                >
                  Clear Selection
                </button>
              </div>
            </div>

            {/* Search & Filter pills */}
            <div className="flex gap-2 flex-wrap">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 absolute left-2 top-2 text-neutral-500" />
                <input
                  type="text"
                  placeholder="Search student name or roll..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-7 pr-2 py-1 bg-white border border-black text-xs font-mono focus:outline-none"
                />
              </div>
              <div className="flex gap-1 text-[10px]">
                <button
                  type="button"
                  onClick={() => setFilterMode('all')}
                  className={`px-2 py-1 border border-black font-bold ${
                    filterMode === 'all' ? 'bg-[#FFE600]' : 'bg-white hover:bg-neutral-100'
                  }`}
                >
                  All ({allStudents.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMode('unassigned')}
                  className={`px-2 py-1 border border-black font-bold ${
                    filterMode === 'unassigned' ? 'bg-[#38BDF8]' : 'bg-white hover:bg-neutral-100'
                  }`}
                >
                  Unassigned
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMode('selected')}
                  className={`px-2 py-1 border border-black font-bold ${
                    filterMode === 'selected' ? 'bg-[#A3E635]' : 'bg-white hover:bg-neutral-100'
                  }`}
                >
                  Selected ({selectedStudentIds.length})
                </button>
              </div>
            </div>

            {/* Scrollable Student Selection Grid */}
            <div className="max-h-52 overflow-y-auto space-y-1.5 p-1.5 bg-[#FAF7EE] border border-black">
              {filteredStudents.length === 0 ? (
                <div className="p-3 text-center text-neutral-500 text-xs italic">
                  No students found matching current filter.
                </div>
              ) : (
                filteredStudents.map((student) => {
                  const isSelected = selectedStudentIds.includes(student.id);
                  const currentTeam = student.teamId ? allTeams.find((t) => t.id === student.teamId) : null;
                  const isAlreadyInThisTeam = student.teamId === initialTeam?.id;
                  const isInAnotherTeam = student.teamId && student.teamId !== initialTeam?.id;

                  return (
                    <div
                      key={student.id}
                      onClick={() => toggleStudent(student.id)}
                      className={`p-1.5 border border-black flex items-center justify-between cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-[#A3E635] font-bold shadow-[1px_1px_0px_#000]'
                          : 'bg-white hover:bg-neutral-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate mr-2">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {}} // handled by parent div onClick
                          className="w-3.5 h-3.5 accent-black cursor-pointer"
                        />
                        <img
                          src={student.avatar}
                          alt=""
                          className="w-5 h-5 border border-black shrink-0 object-cover"
                        />
                        <div className="truncate">
                          <span className="text-xs">{student.name}</span>
                          <span className="text-[10px] text-neutral-600 ml-1.5">
                            ({student.roll || student.username})
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0 text-[9px] font-mono font-bold">
                        {isAlreadyInThisTeam ? (
                          <span className="px-1.5 py-0.5 bg-neutral-200 border border-black">
                            Current Member
                          </span>
                        ) : isInAnotherTeam ? (
                          <span className="px-1.5 py-0.5 bg-[#FDE047] border border-black" title={`Will be transferred from ${currentTeam?.name}`}>
                            In: {currentTeam?.name || 'Other Team'}
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 bg-[#E0E7FF] border border-black text-neutral-700">
                            Unassigned
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <div className="text-[10px] text-neutral-500 italic">
              💡 Tip: Click any student to toggle them into this team. Students currently in other teams will automatically be transferred upon saving.
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-black">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 bg-neutral-200 border-2 border-black font-bold hover:bg-neutral-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 bg-[#FFE600] border-2 border-black font-black uppercase shadow-[2px_2px_0px_0px_#000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all"
            >
              {isEditing ? 'Save Team & Members' : 'Create Team'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============================================================================
// TEACHER MODAL: USER PROVISIONING & EDIT (STUDENT OR ADMIN)
// ============================================================================

function UserProvisioningModal({
  initialUser,
  initialRole,
  teams,
  onClose,
  onSaveUser,
  currentIsTeacher,
}: {
  initialUser?: User | null;
  initialRole?: 'student' | 'teacher';
  teams: Team[];
  onClose: () => void;
  onSaveUser: (userData: {
    id?: string;
    name: string;
    username: string;
    password?: string;
    role: 'student' | 'teacher';
    roll?: string;
    section?: string;
    teamId?: string | null;
    bio?: string;
  }) => void;
  currentIsTeacher?: boolean;
}) {
  const isEditing = Boolean(initialUser?.id);
  const effectiveRole = initialUser?.role || initialRole || 'student';
  const [role, setRole] = useState<'student' | 'teacher'>(effectiveRole);
  const [name, setName] = useState(initialUser?.name || '');
  const [username, setUsername] = useState(initialUser?.username || '');
  const [password, setPassword] = useState('');
  const [roll, setRoll] = useState(initialUser?.roll || '');
  const [teamId, setTeamId] = useState<string>(initialUser?.teamId || '');
  const [section, setSection] = useState(
    initialUser?.section || (effectiveRole === 'teacher' ? 'Faculty Instructor' : 'Classroom')
  );
  const [bio, setBio] = useState(
    initialUser?.bio || (effectiveRole === 'teacher' ? 'Faculty Instructor & Course Administrator' : '')
  );
  const [error, setError] = useState('');

  const handleRoleChange = (newRole: 'student' | 'teacher') => {
    setRole(newRole);
    if (!isEditing) {
      if (newRole === 'teacher') {
        setSection('Faculty Instructor');
      } else {
        setSection('Classroom');
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !username.trim()) {
      setError('Full Name and Username are required.');
      return;
    }
    if (!isEditing && !password.trim()) {
      setError('Password is required for new accounts.');
      return;
    }
    onSaveUser({
      id: initialUser?.id,
      name: name.trim(),
      username: username.trim(),
      password: password.trim() ? password.trim() : undefined,
      role,
      roll: role === 'student' ? (roll.trim() || username.trim()) : undefined,
      section: section.trim(),
      teamId: role === 'student' && teamId ? teamId : null,
      bio: bio.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white border-3 border-black shadow-[8px_8px_0px_0px_#000] w-full max-w-lg p-5 text-xs font-mono max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center border-b-2 border-black pb-2 mb-3 font-black text-sm uppercase">
          <div className="flex items-center gap-2">
            {isEditing ? (
              <Edit3 className="w-4 h-4 stroke-[2.5]" />
            ) : role === 'teacher' ? (
              <GraduationCap className="w-4 h-4 stroke-[2.5]" />
            ) : (
              <UserPlus className="w-4 h-4 stroke-[2.5]" />
            )}
            <span>
              {isEditing
                ? `Edit Profile: ${initialUser?.name}`
                : role === 'teacher'
                ? 'Create New Faculty / Admin'
                : 'Create New Student Profile'}
            </span>
          </div>
          <button onClick={onClose} className="p-1 border border-black hover:bg-neutral-100 font-bold">✕</button>
        </div>

        {error && (
          <div className="mb-3 p-2 bg-[#FB7185] border-2 border-black font-bold text-black flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {/* Account Role Selector - Only teacher can toggle role */}
          {currentIsTeacher && (
            <div>
              <label className="block font-black uppercase mb-1">Account Role *</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleRoleChange('student')}
                  className={`py-2 border-2 border-black font-black uppercase flex items-center justify-center gap-1.5 transition-all ${
                    role === 'student' ? 'bg-[#A3E635] shadow-[2px_2px_0px_0px_#000]' : 'bg-white hover:bg-neutral-50'
                  }`}
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Student</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleChange('teacher')}
                  className={`py-2 border-2 border-black font-black uppercase flex items-center justify-center gap-1.5 transition-all ${
                    role === 'teacher' ? 'bg-[#C084FC] shadow-[2px_2px_0px_0px_#000]' : 'bg-white hover:bg-neutral-50'
                  }`}
                >
                  <GraduationCap className="w-4 h-4" />
                  <span>Teacher / Admin</span>
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block font-black uppercase mb-1">Full Name *</label>
              <input
                type="text"
                required
                placeholder={role === 'student' ? 'e.g. Aadhya Sharma' : 'e.g. Dr. Rajesh Kumar'}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full p-2 border-2 border-black bg-[#FAF7EE] font-bold text-xs focus:outline-none focus:bg-white"
              />
            </div>
            <div>
              <label className="block font-black uppercase mb-1">Username {role === 'student' ? '/ Roll No' : ''} *</label>
              <input
                type="text"
                required
                placeholder={role === 'student' ? 'e.g. 715526106199' : 'e.g. instructor2'}
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (role === 'student' && !roll) setRoll(e.target.value);
                }}
                className="w-full p-2 border-2 border-black bg-[#FAF7EE] font-bold text-xs focus:outline-none focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block font-black uppercase mb-1">
                {isEditing ? 'New Password (leave blank to keep current)' : `Password ${role === 'student' ? '(e.g. DOB ddmmyyyy)' : ''} *`}
              </label>
              <input
                type="password"
                required={!isEditing}
                placeholder={isEditing ? '•••••••• (unchanged)' : 'Enter password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full p-2 border-2 border-black bg-[#FAF7EE] font-bold text-xs focus:outline-none focus:bg-white"
              />
            </div>
            {role === 'student' && (
              <div>
                <label className="block font-black uppercase mb-1">Roll Number</label>
                <input
                  type="text"
                  placeholder="Roll No"
                  value={roll}
                  onChange={(e) => setRoll(e.target.value)}
                  className="w-full p-2 border-2 border-black bg-[#FAF7EE] font-bold text-xs focus:outline-none focus:bg-white"
                />
              </div>
            )}
          </div>

          {role === 'student' && currentIsTeacher && (
            <div>
              <label className="block font-black uppercase mb-1">Assign to Team</label>
              <select
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
                className="w-full p-2 border-2 border-black bg-[#FAF7EE] font-bold text-xs focus:outline-none focus:bg-white"
              >
                <option value="">-- No Team Assigned --</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block font-black uppercase mb-1">Section / Designation</label>
              <input
                type="text"
                placeholder={role === 'student' ? 'Classroom' : 'Faculty Instructor'}
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="w-full p-2 border-2 border-black bg-[#FAF7EE] text-xs focus:outline-none focus:bg-white"
              />
            </div>
            <div>
              <label className="block font-black uppercase mb-1">Bio / Notes</label>
              <input
                type="text"
                placeholder="Short bio or specialization..."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full p-2 border-2 border-black bg-[#FAF7EE] text-xs focus:outline-none focus:bg-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-black">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 bg-neutral-200 border-2 border-black font-bold hover:bg-neutral-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 bg-[#38BDF8] border-2 border-black font-black uppercase shadow-[2px_2px_0px_0px_#000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all"
            >
              {isEditing ? 'Save Changes' : 'Create Account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============================================================================
// TEACHER MODALS: POINTS AWARD (CUSTOM CAPTION + CLASS MODE)
// ============================================================================

function PointsAwardModal({
  appState,
  initialTarget,
  onClose,
  onSubmit,
  onBulkSubmit,
}: {
  appState: AppState;
  initialTarget?: { type: 'student' | 'team'; id: string } | null;
  onClose: () => void;
  onSubmit: (entry: PointsLedgerEntry) => void;
  onBulkSubmit: (entries: PointsLedgerEntry[]) => void;
}) {
  // Top Level Mode: 'single' vs 'class'
  const [awardMode, setAwardMode] = useState<'single' | 'class'>('single');

  // Single Mode State
  const [type, setType] = useState<'student' | 'team'>(initialTarget?.type || 'student');
  const [targetId, setTargetId] = useState(
    initialTarget?.id || (appState.users.find((u: User) => u.role === 'student')?.id || '')
  );
  const [amount, setAmount] = useState<number>(25);
  const [caption, setCaption] = useState('Lab Performance');
  const [note, setNote] = useState('');

  // Class Mode State
  const [classSubMode, setClassSubMode] = useState<'individual' | 'team'>('team');
  const [sessionCaption, setSessionCaption] = useState('Class Sprint Evaluation');
  const [scores, setScores] = useState<Record<string, number>>({});
  const [rowNotes, setRowNotes] = useState<Record<string, string>>({});

  const students = useMemo(() => appState.users.filter((u: User) => u.role === 'student'), [appState.users]);

  // Handle single award submit
  const handleSingleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || amount <= 0) return;
    onSubmit({
      id: 'pl-' + Date.now(),
      targetType: type,
      targetId,
      amount: Number(amount),
      category: caption.trim() || 'Class Evaluation',
      note: note.trim() || 'Commendation awarded.',
      awardedBy: 'Faculty Instructor',
      createdAt: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
  };

  // Handle single row award from class mode
  const handleAwardSingleRow = (id: string, name: string) => {
    const pts = scores[id] || 0;
    if (pts <= 0) return;
    const singleEntry: PointsLedgerEntry = {
      id: 'pl-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
      targetType: classSubMode === 'team' ? 'team' : 'student',
      targetId: id,
      amount: pts,
      category: sessionCaption.trim() || 'Class Mode Evaluation',
      note: (rowNotes[id] || '').trim() || `Class mode score awarded to ${name}`,
      awardedBy: 'Faculty Instructor',
      createdAt: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    onBulkSubmit([singleEntry]);
    // Clear this row
    setScores((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
  };

  // Handle bulk class submit
  const handleClassBulkSubmit = () => {
    const entries: PointsLedgerEntry[] = [];
    const targetType = classSubMode === 'team' ? 'team' : 'student';

    Object.entries(scores).forEach(([id, score]) => {
      if (score > 0) {
        entries.push({
          id: 'pl-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
          targetType,
          targetId: id,
          amount: score,
          category: sessionCaption.trim() || 'Class Mode Evaluation',
          note: (rowNotes[id] || '').trim() || 'Class evaluation score',
          awardedBy: 'Faculty Instructor',
          createdAt: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        });
      }
    });

    if (entries.length > 0) {
      onBulkSubmit(entries);
    }
  };

  const markedCount = Object.values(scores).filter((s) => s > 0).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs">
      <div className={`bg-white border-3 border-black shadow-[8px_8px_0px_0px_#000] w-full ${awardMode === 'class' ? 'max-w-3xl' : 'max-w-md'} p-4 sm:p-5 text-xs font-mono max-h-[92vh] flex flex-col`}>
        
        {/* Header with Title and Mode Switch */}
        <div className="flex justify-between items-center border-b-2 border-black pb-3 mb-3 shrink-0">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-purple-700 stroke-[2.5]" />
            <span className="font-black text-sm uppercase">Award Points & Evaluation</span>
          </div>
          <button onClick={onClose} className="p-1 border border-black hover:bg-neutral-100 font-bold">✕</button>
        </div>

        {/* Mode Selector: Single Target vs Class Mode */}
        <div className="grid grid-cols-2 gap-2 mb-3 shrink-0 font-bold">
          <button
            type="button"
            onClick={() => setAwardMode('single')}
            className={`py-2 border-2 border-black uppercase flex items-center justify-center gap-1.5 transition-all ${
              awardMode === 'single'
                ? 'bg-[#FFE600] shadow-[2px_2px_0px_0px_#000]'
                : 'bg-white hover:bg-neutral-100'
            }`}
          >
            <span>Single Target</span>
          </button>
          <button
            type="button"
            onClick={() => setAwardMode('class')}
            className={`py-2 border-2 border-black uppercase flex items-center justify-center gap-1.5 transition-all ${
              awardMode === 'class'
                ? 'bg-[#C084FC] text-black shadow-[2px_2px_0px_0px_#000]'
                : 'bg-white hover:bg-neutral-100'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Class Mode ⚡</span>
          </button>
        </div>

        {/* VIEW 1: SINGLE TARGET AWARD */}
        {awardMode === 'single' ? (
          <form onSubmit={handleSingleSubmit} className="space-y-3 overflow-y-auto pr-1">
            <div className="grid grid-cols-2 gap-2 font-bold">
              <button
                type="button"
                onClick={() => {
                  setType('student');
                  setTargetId(students[0]?.id || '');
                }}
                className={`py-1.5 border border-black ${type === 'student' ? 'bg-[#A3E635]' : 'bg-white'}`}
              >
                Individual Student
              </button>
              <button
                type="button"
                onClick={() => {
                  setType('team');
                  setTargetId(appState.teams[0]?.id || '');
                }}
                className={`py-1.5 border border-black ${type === 'team' ? 'bg-[#FFE600]' : 'bg-white'}`}
              >
                Entire Team
              </button>
            </div>

            <div>
              <label className="block font-bold mb-1">Select Candidate *</label>
              <select
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full p-2 border border-black bg-[#FAF7EE] font-bold"
              >
                {type === 'student'
                  ? students.map((s: User) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.roll || s.username})
                      </option>
                    ))
                  : appState.teams.map((t: Team) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
              </select>
            </div>

            {/* Custom Points Value Input */}
            <div>
              <label className="block font-bold mb-1">Points Amount (+{amount})</label>
              <div className="flex gap-1 mb-1.5 flex-wrap">
                {[5, 10, 25, 50, 100].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setAmount(n)}
                    className={`px-2 py-0.5 border border-black font-bold ${amount === n ? 'bg-black text-[#FFE600]' : 'bg-white hover:bg-neutral-100'}`}
                  >
                    +{n}
                  </button>
                ))}
              </div>
              <input
                type="number"
                min="1"
                max="1000"
                required
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                placeholder="Enter custom points amount"
                className="w-full p-2 border-2 border-black bg-white font-bold"
              />
            </div>

            {/* Custom Caption Input */}
            <div>
              <label className="block font-bold mb-1">Custom Caption / Category *</label>
              <input
                type="text"
                required
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="e.g. Best Sprint Demo, Lab Performance, etc."
                className="w-full p-2 border-2 border-black bg-white font-bold mb-1"
              />
              <div className="flex gap-1 flex-wrap">
                {['Lab Performance', 'Sprint Demo', 'Hardware Prototype', 'Team Leadership', 'Paper Presentation'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCaption(c)}
                    className="text-[10px] px-1.5 py-0.5 bg-[#FAF7EE] border border-black/50 hover:border-black"
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-bold mb-1">Faculty Commendation Note</label>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional commendation or feedback note..."
                className="w-full p-2 border border-black bg-[#FAF7EE]"
              />
            </div>

            <div className="pt-2 border-t border-black flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 bg-neutral-200 border-2 border-black font-bold hover:bg-neutral-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-[#A3E635] text-black font-black uppercase border-2 border-black shadow-[2px_2px_0px_0px_#000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all"
              >
                Award Points
              </button>
            </div>
          </form>
        ) : (
          /* VIEW 2: CLASS MODE */
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Sub-selector: Individual vs Team */}
            <div className="flex items-center justify-between gap-2 mb-3 shrink-0 flex-wrap">
              <div className="flex gap-1 font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setClassSubMode('team');
                    setScores({});
                  }}
                  className={`px-3 py-1.5 border-2 border-black uppercase text-xs flex items-center gap-1.5 ${
                    classSubMode === 'team' ? 'bg-[#FFE600] shadow-[2px_2px_0px_0px_#000]' : 'bg-white hover:bg-neutral-100'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Teams ({appState.teams.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setClassSubMode('individual');
                    setScores({});
                  }}
                  className={`px-3 py-1.5 border-2 border-black uppercase text-xs flex items-center gap-1.5 ${
                    classSubMode === 'individual' ? 'bg-[#A3E635] shadow-[2px_2px_0px_0px_#000]' : 'bg-white hover:bg-neutral-100'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Individuals ({students.length})</span>
                </button>
              </div>

              {/* Shared Evaluation Caption */}
              <div className="flex-1 min-w-[200px] flex items-center gap-1.5">
                <span className="font-bold text-[11px] uppercase shrink-0">Caption:</span>
                <input
                  type="text"
                  value={sessionCaption}
                  onChange={(e) => setSessionCaption(e.target.value)}
                  placeholder="e.g. Sprint Evaluation"
                  className="w-full p-1.5 border-2 border-black bg-[#FAF7EE] text-xs font-bold focus:outline-none focus:bg-white"
                />
              </div>
            </div>

            {/* List of items with 1 to 10 points give box */}
            <div className="flex-1 overflow-y-auto divide-y-2 divide-black/20 pr-1 space-y-2">
              {classSubMode === 'team' ? (
                appState.teams.map((t: Team) => {
                  const currentScore = scores[t.id] || 0;
                  const rowNote = rowNotes[t.id] || '';
                  const memberCount = appState.users.filter((u: User) => u.teamId === t.id).length;

                  return (
                    <div key={t.id} className="pt-2 pb-2">
                      <div className="flex items-center justify-between mb-1.5 flex-wrap gap-1">
                        <div>
                          <span className="font-black text-xs uppercase">{t.name}</span>
                          <span className="text-[10px] text-neutral-500 ml-2 font-bold font-mono">
                            {memberCount} members
                          </span>
                        </div>
                        {currentScore > 0 && (
                          <span className="font-mono text-xs font-black bg-[#FFE600] px-2 py-0.5 border border-black">
                            Selected: {currentScore} / 10
                          </span>
                        )}
                      </div>

                      {/* 1 to 10 Buttons & Input Box */}
                      <div className="flex items-center gap-1 flex-wrap mb-1.5">
                        <span className="text-[10px] font-bold uppercase text-neutral-600 mr-1">Points:</span>
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                          <button
                            key={num}
                            type="button"
                            onClick={() =>
                              setScores((prev) => ({
                                ...prev,
                                [t.id]: prev[t.id] === num ? 0 : num,
                              }))
                            }
                            className={`w-7 h-7 font-mono font-bold text-xs border border-black transition-all ${
                              currentScore === num
                                ? 'bg-[#FFE600] font-black border-2 border-black scale-105 shadow-[1px_1px_0px_0px_#000]'
                                : 'bg-white hover:bg-neutral-100'
                            }`}
                          >
                            {num}
                          </button>
                        ))}

                        {/* Direct Number Input */}
                        <input
                          type="number"
                          min="1"
                          max="10"
                          value={currentScore || ''}
                          onChange={(e) => {
                            const val = Math.min(10, Math.max(0, Number(e.target.value)));
                            setScores((prev) => ({ ...prev, [t.id]: val }));
                          }}
                          placeholder="1..10"
                          className="w-14 p-1 border border-black text-center font-bold text-xs bg-white ml-1"
                        />
                      </div>

                      {/* Note and Single Row Award */}
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          placeholder="Optional feedback note for this team..."
                          value={rowNote}
                          onChange={(e) => setRowNotes((prev) => ({ ...prev, [t.id]: e.target.value }))}
                          className="flex-1 p-1 text-[11px] border border-black bg-[#FAF7EE] focus:bg-white"
                        />
                        {currentScore > 0 && (
                          <button
                            type="button"
                            onClick={() => handleAwardSingleRow(t.id, t.name)}
                            className="px-2 py-1 bg-[#A3E635] border border-black font-bold text-[10px] uppercase hover:bg-[#86efac] shrink-0"
                          >
                            Award ({currentScore})
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                students.map((student: User) => {
                  const currentScore = scores[student.id] || 0;
                  const rowNote = rowNotes[student.id] || '';
                  const team = appState.teams.find((t: Team) => t.id === student.teamId);

                  return (
                    <div key={student.id} className="pt-2 pb-2">
                      <div className="flex items-center justify-between mb-1.5 flex-wrap gap-1">
                        <div>
                          <span className="font-black text-xs">{student.name}</span>
                          <span className="text-[10px] text-neutral-500 ml-2 font-bold font-mono">
                            {student.roll || student.username} • {team?.name || 'Unassigned'}
                          </span>
                        </div>
                        {currentScore > 0 && (
                          <span className="font-mono text-xs font-black bg-[#A3E635] px-2 py-0.5 border border-black">
                            Selected: {currentScore} / 10
                          </span>
                        )}
                      </div>

                      {/* 1 to 10 Buttons & Input Box */}
                      <div className="flex items-center gap-1 flex-wrap mb-1.5">
                        <span className="text-[10px] font-bold uppercase text-neutral-600 mr-1">Points:</span>
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                          <button
                            key={num}
                            type="button"
                            onClick={() =>
                              setScores((prev) => ({
                                ...prev,
                                [student.id]: prev[student.id] === num ? 0 : num,
                              }))
                            }
                            className={`w-7 h-7 font-mono font-bold text-xs border border-black transition-all ${
                              currentScore === num
                                ? 'bg-[#A3E635] font-black border-2 border-black scale-105 shadow-[1px_1px_0px_0px_#000]'
                                : 'bg-white hover:bg-neutral-100'
                            }`}
                          >
                            {num}
                          </button>
                        ))}

                        {/* Direct Number Input */}
                        <input
                          type="number"
                          min="1"
                          max="10"
                          value={currentScore || ''}
                          onChange={(e) => {
                            const val = Math.min(10, Math.max(0, Number(e.target.value)));
                            setScores((prev) => ({ ...prev, [student.id]: val }));
                          }}
                          placeholder="1..10"
                          className="w-14 p-1 border border-black text-center font-bold text-xs bg-white ml-1"
                        />
                      </div>

                      {/* Note and Single Row Award */}
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          placeholder="Optional feedback note for this student..."
                          value={rowNote}
                          onChange={(e) => setRowNotes((prev) => ({ ...prev, [student.id]: e.target.value }))}
                          className="flex-1 p-1 text-[11px] border border-black bg-[#FAF7EE] focus:bg-white"
                        />
                        {currentScore > 0 && (
                          <button
                            type="button"
                            onClick={() => handleAwardSingleRow(student.id, student.name)}
                            className="px-2 py-1 bg-[#A3E635] border border-black font-bold text-[10px] uppercase hover:bg-[#86efac] shrink-0"
                          >
                            Award ({currentScore})
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Class Mode Footer Actions */}
            <div className="pt-3 border-t-2 border-black flex items-center justify-between shrink-0 flex-wrap gap-2">
              <div className="font-mono text-xs font-bold">
                <span>Targets with points: </span>
                <span className="font-black bg-[#FFE600] px-1.5 py-0.5 border border-black">
                  {markedCount}
                </span>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setScores({});
                    setRowNotes({});
                  }}
                  className="px-3 py-1.5 bg-neutral-200 border-2 border-black font-bold hover:bg-neutral-300"
                >
                  Clear Scores
                </button>
                <button
                  type="button"
                  disabled={markedCount === 0}
                  onClick={handleClassBulkSubmit}
                  className={`px-4 py-1.5 border-2 border-black font-black uppercase shadow-[2px_2px_0px_0px_#000] transition-all flex items-center gap-1.5 ${
                    markedCount > 0
                      ? 'bg-[#C084FC] text-black hover:translate-x-[1px] hover:translate-y-[1px] cursor-pointer'
                      : 'bg-neutral-300 text-neutral-500 cursor-not-allowed shadow-none'
                  }`}
                >
                  <Award className="w-4 h-4 stroke-[2.5]" />
                  <span>⚡ Submit All ({markedCount}) Scores</span>
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

function PdfExportSuiteModal({ appState, getUserPoints, getTeamPoints, onClose, showToast }: any) {
  const [selTeam, setSelTeam] = useState(appState.teams[0]?.id || '');
  const [selStudent, setSelStudent] = useState(
    appState.users.find((u: User) => u.role === 'student')?.id || ''
  );

  const getDoc = () => {
    if (typeof window !== 'undefined' && (window as any).jspdf?.jsPDF) {
      return new (window as any).jspdf.jsPDF();
    }
    return new jsPDF();
  };

  const table = (doc: any, opts: any) => {
    if (typeof doc.autoTable === 'function') doc.autoTable(opts);
    else if (typeof window !== 'undefined' && (window as any).jspdf?.plugin?.autotable) {
      (window as any).jspdf.plugin.autotable(doc, opts);
    }
  };

  // 1. All Teams Points Log
  const exportAllTeams = () => {
    try {
      const doc = getDoc();
      doc.setFillColor(255, 230, 0);
      doc.rect(14, 12, 182, 16, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('TEAMIN ACADEMIC REPORT: ALL TEAMS POINTS LEDGER', 18, 22);
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.text(`Generated: ${new Date().toLocaleString()} | Evaluator: Faculty Instructor`, 14, 34);

      const rows = appState.teams.map((t: Team) => [
        t.name,
        `${appState.users.filter((u: User) => u.teamId === t.id).length} members`,
        `${getTeamPoints(t.id)} pts`,
        t.description,
      ]);

      table(doc, {
        startY: 42,
        head: [['Team Name', 'Members', 'Points', 'Description']],
        body: rows,
        headStyles: { fillColor: [0, 0, 0], textColor: [255, 230, 0], fontStyle: 'bold' },
        theme: 'grid',
      });

      doc.save('TeamIn_All_Teams_Points_Report.pdf');
      showToast('PDF Exported', 'All Teams Points Report generated.', 'success');
    } catch (e) {
      alert('PDF generation failed.');
    }
  };

  // 2. All Students Points Log
  const exportAllStudents = () => {
    try {
      const doc = getDoc();
      const students = appState.users.filter((u: User) => u.role === 'student');

      doc.setFillColor(163, 230, 53);
      doc.rect(14, 12, 182, 16, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('TEAMIN ACADEMIC REPORT: STUDENT POINTS LEDGER', 18, 22);
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.text(`Classroom Students (${students.length}) | Timestamp: ${new Date().toLocaleString()}`, 14, 34);

      const rows = students.map((s: User) => [
        s.roll || s.username || '-',
        s.name,
        appState.teams.find((t: Team) => t.id === s.teamId)?.name || 'Unassigned',
        `${getUserPoints(s.id)} pts`,
      ]);

      table(doc, {
        startY: 42,
        head: [['Roll Number', 'Student Name', 'Assigned Team', 'Individual Points']],
        body: rows,
        headStyles: { fillColor: [0, 0, 0], textColor: [163, 230, 53], fontStyle: 'bold' },
        styles: { fontSize: 7.5 },
        theme: 'grid',
      });

      doc.save('TeamIn_All_Students_Points_Report.pdf');
      showToast('PDF Exported', 'Students Points Report generated.', 'success');
    } catch (e) {
      alert('PDF generation failed.');
    }
  };

  // 3. Single Team Transcript
  const exportSingleTeam = () => {
    try {
      const team = appState.teams.find((t: Team) => t.id === selTeam);
      if (!team) return;
      const doc = getDoc();
      const members = appState.users.filter((u: User) => u.teamId === team.id);

      doc.setFillColor(255, 230, 0);
      doc.rect(14, 12, 182, 16, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text(`OFFICIAL TEAM PERFORMANCE TRANSCRIPT: ${team.name.toUpperCase()}`, 18, 22);

      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.text(`Roster: ${members.map((m: User) => m.name).join(', ')} | Team Points: ${getTeamPoints(team.id)} pts`, 14, 36);

      const rows = appState.pointsLedger
        .filter((e: PointsLedgerEntry) => e.targetType === 'team' && e.targetId === team.id)
        .map((e: PointsLedgerEntry) => [e.createdAt, e.category, `+${e.amount} pts`, e.note]);

      table(doc, {
        startY: 44,
        head: [['Date', 'Category', 'Points', 'Teacher Feedback']],
        body: rows.length > 0 ? rows : [['No awards logged yet', '-', '-', '-']],
        headStyles: { fillColor: [0, 0, 0], textColor: [255, 230, 0] },
        theme: 'grid',
      });

      doc.save(`TeamIn_Team_${team.name.replace(/\s+/g, '_')}_Transcript.pdf`);
      showToast('PDF Exported', `${team.name} Transcript downloaded.`, 'success');
    } catch (e) {
      alert('PDF generation failed.');
    }
  };

  // 4. Single Student Transcript
  const exportSingleStudent = () => {
    try {
      const student = appState.users.find((u: User) => u.id === selStudent);
      if (!student) return;
      const doc = getDoc();

      doc.setFillColor(192, 132, 252);
      doc.rect(14, 12, 182, 16, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text(`OFFICIAL STUDENT ACHIEVEMENT TRANSCRIPT: ${student.name.toUpperCase()}`, 18, 22);

      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.text(`Roll Number: ${student.roll || student.username} | Section: ${student.section || 'Classroom'} | Points: ${getUserPoints(student.id)} pts`, 14, 36);

      const rows = appState.pointsLedger
        .filter((e: PointsLedgerEntry) => e.targetType === 'student' && e.targetId === student.id)
        .map((e: PointsLedgerEntry) => [e.createdAt, e.category, `+${e.amount} pts`, e.note]);

      table(doc, {
        startY: 44,
        head: [['Date', 'Category', 'Points', 'Teacher Commendation']],
        body: rows.length > 0 ? rows : [['No individual awards logged yet', '-', '-', '-']],
        headStyles: { fillColor: [192, 132, 252], textColor: [0, 0, 0] },
        theme: 'grid',
      });

      doc.save(`TeamIn_Student_${student.roll || student.username}_Transcript.pdf`);
      showToast('PDF Exported', `${student.name} Transcript downloaded.`, 'success');
    } catch (e) {
      alert('PDF generation failed.');
    }
  };

  const students = appState.users.filter((u: User) => u.role === 'student');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white border-3 border-black shadow-[8px_8px_0px_0px_#000] w-full max-w-lg p-5 font-mono text-xs">
        <div className="flex justify-between items-center border-b-2 border-black pb-2 mb-3 font-black text-sm uppercase">
          <span>Teacher PDF Export Suite (4 Operations)</span>
          <button onClick={onClose} className="p-1 border border-black">✕</button>
        </div>

        <div className="space-y-3">
          <div className="p-2.5 bg-[#FAF7EE] border border-black flex justify-between items-center">
            <div>
              <strong>1. Export All Teams Points Log</strong>
              <div className="text-[10px] text-neutral-600">Ranks, point totals, itemized records</div>
            </div>
            <button
              onClick={exportAllTeams}
              className="px-2.5 py-1 font-bold bg-[#FFE600] border border-black shadow-[1.5px_1.5px_0px_0px_#000]"
            >
              Export Teams PDF
            </button>
          </div>

          <div className="p-2.5 bg-[#FAF7EE] border border-black flex justify-between items-center">
            <div>
              <strong>2. Export All Students Points Log</strong>
              <div className="text-[10px] text-neutral-600">All 58 students with Roll Numbers & points</div>
            </div>
            <button
              onClick={exportAllStudents}
              className="px-2.5 py-1 font-bold bg-[#A3E635] border border-black shadow-[1.5px_1.5px_0px_0px_#000]"
            >
              Export Students PDF
            </button>
          </div>

          <div className="p-2.5 bg-[#FAF7EE] border border-black space-y-1.5">
            <strong>3. Export Single Team Points Log</strong>
            <div className="flex gap-1.5">
              <select
                value={selTeam}
                onChange={(e) => setSelTeam(e.target.value)}
                className="flex-1 p-1 bg-white border border-black"
              >
                {appState.teams.map((t: Team) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
              <button
                onClick={exportSingleTeam}
                className="px-2.5 py-1 font-bold bg-[#FFE600] border border-black shadow-[1.5px_1.5px_0px_0px_#000]"
              >
                Export
              </button>
            </div>
          </div>

          <div className="p-2.5 bg-[#FAF7EE] border border-black space-y-1.5">
            <strong>4. Export Single Student Points Log</strong>
            <div className="flex gap-1.5">
              <select
                value={selStudent}
                onChange={(e) => setSelStudent(e.target.value)}
                className="flex-1 p-1 bg-white border border-black"
              >
                {students.map((s: User) => (
                  <option key={s.id} value={s.id}>{s.name} ({s.roll})</option>
                ))}
              </select>
              <button
                onClick={exportSingleStudent}
                className="px-2.5 py-1 font-bold bg-[#C084FC] border border-black shadow-[1.5px_1.5px_0px_0px_#000]"
              >
                Export
              </button>
            </div>
          </div>
        </div>

        <div className="text-right pt-3 mt-3 border-t border-black">
          <button onClick={onClose} className="px-3 py-1 font-bold bg-white border border-black">Close</button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// UNIVERSAL SEARCH DROPDOWN COMPONENT
// ============================================================================

function SearchDropdown({ appState, query, onNavigate, isMobile }: any) {
  const q = query.toLowerCase().trim();
  const students = appState.users.filter(
    (u: User) =>
      u.role === 'student' &&
      (u.name.toLowerCase().includes(q) || (u.roll && u.roll.includes(q)))
  );
  const teams = appState.teams.filter((t: Team) => t.name.toLowerCase().includes(q));
  const posts = appState.posts.filter((p: Post) => p.title.toLowerCase().includes(q));

  const containerClass = isMobile
    ? "w-full bg-white max-h-[60vh] overflow-y-auto p-2 font-mono text-xs"
    : "absolute left-0 right-0 mt-1 bg-white border-2 border-black shadow-[4px_4px_0px_0px_#000] max-h-64 overflow-y-auto z-50 p-2 font-mono text-xs";

  return (
    <div className={containerClass}>
      {students.length === 0 && teams.length === 0 && posts.length === 0 ? (
        <p className="text-neutral-500 p-2">No matching records found.</p>
      ) : (
        <div className="space-y-2">
          {students.map((s: User) => (
            <div
              key={s.id}
              onClick={() => onNavigate('student-profile', s.id)}
              className="p-1.5 hover:bg-[#A3E635] cursor-pointer flex justify-between"
            >
              <span>{s.name} ({s.roll})</span>
              <span className="text-[10px] bg-white px-1 border border-black">Student</span>
            </div>
          ))}
          {teams.map((t: Team) => (
            <div
              key={t.id}
              onClick={() => onNavigate('team-profile', t.id)}
              className="p-1.5 hover:bg-[#FFE600] cursor-pointer flex justify-between"
            >
              <span>{t.name}</span>
              <span className="text-[10px] bg-white px-1 border border-black">Team</span>
            </div>
          ))}
          {posts.map((p: Post) => (
            <div
              key={p.id}
              onClick={() => {
                onNavigate('feed');
                setTimeout(() => {
                  const el = document.getElementById(`post-${p.id}`);
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }, 100);
              }}
              className="p-1.5 hover:bg-[#38BDF8] cursor-pointer flex justify-between"
            >
              <span className="truncate">{p.title}</span>
              <span className="text-[10px] bg-white px-1 border border-black">Post</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default App;
