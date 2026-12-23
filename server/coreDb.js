import fs from 'node:fs';
import path from 'node:path';
import { loadDbFromGDrive, saveDbToGDrive } from './gdrive.js';
import {
  computeSubmissionApprovalState,
  computeTeamAssignmentEvaluation,
  generateJoinCode,
  isAssignmentVisibleToStudent,
} from '../shared/grading.js';

// Load local .env / import.env variables cleanly if not already present in process.env
function loadLocalEnvFiles() {
  const candidates = ['.env.local', '.env', 'import.env'];
  for (const filename of candidates) {
    const filePath = path.resolve(process.cwd(), filename);
    if (!fs.existsSync(filePath)) continue;
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        const eqIdx = line.indexOf('=');
        if (eqIdx <= 0) continue;
        const key = line.slice(0, eqIdx).trim();
        let val = line.slice(eqIdx + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (key && !(key in process.env)) {
          process.env[key] = val;
        }
      }
    } catch {
      // ignore env read errors
    }
  }
}

loadLocalEnvFiles();

export const DEFAULT_CLASS_ID = 'class-ece-c';

export const ECE_STUDENTS = [
  { roll: '715526106119', name: 'RITIKA S', dob: '07082008' },
  { roll: '715526106120', name: 'ROHAN KUMAR K V', dob: '04092008' },
  { roll: '715526106121', name: 'ROHITH KUMAR KANNAN', dob: '02102008' },
  { roll: '715526106122', name: 'RUBASRI R', dob: '04092008' },
  { roll: '715526106123', name: 'RUMAANA M', dob: '08102008' },
  { roll: '715526106124', name: 'SAM DHINAKARAN K', dob: '04032008' },
  { roll: '715526106125', name: 'SAMRITHA B', dob: '28022009' },
  { roll: '715526106126', name: 'SANJAY J', dob: '01112008' },
  { roll: '715526106127', name: 'N R SANJAY PRANAV', dob: '20102008' },
  { roll: '715526106128', name: 'S SANJAYKARTHIKEYA', dob: '21072008' },
  { roll: '715526106129', name: 'SANJAYSRINIVAS K', dob: '23072008' },
  { roll: '715526106130', name: 'SANJIT KARTHIKEYA C', dob: '23112008' },
  { roll: '715526106131', name: 'V S SANTHOSH', dob: '25062008' },
  { roll: '715526106132', name: 'SARATHI V', dob: '28022008' },
  { roll: '715526106133', name: 'SARVESH R N', dob: '18052009' },
  { roll: '715526106134', name: 'SASHVANTH R L', dob: '14072009' },
  { roll: '715526106135', name: 'SASMITHA V', dob: '21082008' },
  { roll: '715526106136', name: 'SELVARAGAVAN S', dob: '22082009' },
  { roll: '715526106137', name: 'SHAASHINEE S', dob: '21052009' },
  { roll: '715526106138', name: 'SHARUJAN V', dob: '21052009' },
  { roll: '715526106139', name: 'SHASHANK P', dob: '02032009' },
  { roll: '715526106140', name: 'SHREYA VIJAI', dob: '24022008' },
  { roll: '715526106141', name: 'SIDDHARTH S', dob: '03042008' },
  { roll: '715526106142', name: 'SIVARANJANI U', dob: '04112008' },
  { roll: '715526106143', name: 'SOMESWAR R', dob: '11032009' },
  { roll: '715526106144', name: 'SREEMITHA V U', dob: '10112008' },
  { roll: '715526106145', name: 'SRI HARI D', dob: '11102008' },
  { roll: '715526106146', name: 'SRI NITHISH D', dob: '31012009' },
  { roll: '715526106147', name: 'SRIDANYA P', dob: '27022009' },
  { roll: '715526106148', name: 'SRISTHIKA L', dob: '22022009' },
  { roll: '715526106149', name: 'SUJAN P', dob: '02032009' },
  { roll: '715526106150', name: 'SUKHESH M', dob: '29122008' },
  { roll: '715526106151', name: 'SURIYA V S', dob: '23012008' },
  { roll: '715526106152', name: 'SURUTHIKA R', dob: '17062009' },
  { roll: '715526106153', name: 'SUSINILAVAN R', dob: '05012009' },
  { roll: '715526106154', name: 'SWETHA K', dob: '23112008' },
  { roll: '715526106155', name: 'SWETHA T G R', dob: '11102008' },
  { roll: '715526106156', name: 'TARUN S S', dob: '25112008' },
  { roll: '715526106157', name: 'THAMARAI SELVAN I', dob: '25022009' },
  { roll: '715526106158', name: 'THARUN KUMAR P', dob: '10092008' },
  { roll: '715526106159', name: 'THARUN SIVAKUMAR M', dob: '12072008' },
  { roll: '715526106160', name: 'THARUNADHITHYA V', dob: '25092008' },
  { roll: '715526106161', name: 'THIVYAVARSHINI C', dob: '15032009' },
  { roll: '715526106163', name: 'VARSHANA SREE G', dob: '01042009' },
  { roll: '715526106164', name: 'VEDHA VIKASHINI D', dob: '05032009' },
  { roll: '715526106165', name: 'VETRIVEL T', dob: '08042009' },
  { roll: '715526106166', name: 'VIGNESH ATHITHYAN M', dob: '21092008' },
  { roll: '715526106167', name: 'VIGNESH SARAVANAN K', dob: '05062008' },
  { roll: '715526106168', name: 'VIJAYANISHANTH D', dob: '07112006' },
  { roll: '715526106169', name: 'VIKAS KARTHIK S', dob: '24022008' },
  { roll: '715526106170', name: 'VIKASH P P', dob: '11122008' },
  { roll: '715526106171', name: 'VINOTH BALAJI S', dob: '19072009' },
  { roll: '715526106172', name: 'VISHNUCHARAN P', dob: '20122009' },
  { roll: '715526106173', name: 'VIVIN M (Edappadi)', dob: '31122008' },
  { roll: '715526106174', name: 'VIVIN M (Vadavalli)', dob: '21012008' },
  { roll: '715526106175', name: 'YADHUNANDHAN C A M', dob: '17062008' },
  { roll: '715526106176', name: 'YASHWANTH K', dob: '17112008' },
  { roll: '715526106177', name: 'YOGAMALENI R', dob: '18022009' },
];

export const ECE_C_TEAMS_CONFIG = [
  {
    id: 'team-ecec-1',
    name: 'Team 1 — Brainstormers',
    classId: DEFAULT_CLASS_ID,
    description:
      'SDG 6 • SDG Impact: Improper Segregation of Wastes | IdeaLab: System to maintain lendable lab components/tools and space usage',
    memberRolls: ['715526106120', '715526106150', '715526106152', '715526106173', '715526106163', '715526106133'],
  },
  {
    id: 'team-ecec-2',
    name: 'Team 2 — VISION 6',
    classId: DEFAULT_CLASS_ID,
    description:
      'SDG 15 • SDG Impact: Improper Waste Segregation & Plastic Pollution | IdeaLab: Difficulty in accessing timetable and venue of people/classes/events in the college',
    memberRolls: ['715526106143', '715526106134', '715526106174', '715526106124', '715526106164', '715526106153'],
  },
  {
    id: 'team-ecec-3',
    name: 'Team 3 — Technotainment',
    classId: DEFAULT_CLASS_ID,
    description:
      'SDG 7 • SDG Impact: Electricity wastage in classroom | IdeaLab: Need for a support system to assist students to manage deadlines and tasks',
    memberRolls: ['715526106168', '715526106129', '715526106165', '715526106175', '715526106135', '715526106144'],
  },
  {
    id: 'team-ecec-4',
    name: 'Team 4 — Hexa Snipers™',
    classId: DEFAULT_CLASS_ID,
    description:
      'IdeaLab: Stocks maintenance at home — food, ready to eat and snacks/nuts to make the best use before expiry and fill stocks in time',
    memberRolls: ['715526106155', '715526106145', '715526106166', '715526106126', '715526106151'],
  },
  {
    id: 'team-ecec-5',
    name: 'Team 5 — THE SORCERERS',
    classId: DEFAULT_CLASS_ID,
    description:
      'SDG 3 • SDG Impact: Lack of Canteen Cleanliness | IdeaLab: Support system to assist faculty members to manage deadlines, attendance reports and tasks',
    memberRolls: ['715526106156', '715526106127', '715526106167', '715526106177', '715526106137', '715526106146'],
  },
  {
    id: 'team-ecec-6',
    name: 'Team 6 — SILVER EAGLES',
    classId: DEFAULT_CLASS_ID,
    description:
      'SDG 4 • SDG Impact: Difficulty of Bio-background students in learning CS & Tech | IdeaLab: Teaching learning lacks interaction and fun',
    memberRolls: ['715526106128', '715526106125', '715526106176', '715526106138', '715526106147', '715526106157'],
  },
  {
    id: 'team-ecec-7',
    name: 'Team 7 — INNOVIBE',
    classId: DEFAULT_CLASS_ID,
    description:
      'SDG 8 • SDG Impact: Students struggle to identify skills & opportunities | IdeaLab: Team Assessment and Consolidation is hard',
    memberRolls: ['715526106148', '715526106154', '715526106139', '715526106158', '715526106169', '715526106136'],
  },
  {
    id: 'team-ecec-8',
    name: 'Team 8 — Daring Dominators',
    classId: DEFAULT_CLASS_ID,
    description:
      'SDG 5 • SDG Impact: Fear of reporting incidents & committee awareness | IdeaLab: Solutions to remind about occasions (like birthdays)',
    memberRolls: ['715526106159', '715526106149', '715526106170', '715526106119', '715526106122', '715526106130'],
  },
  {
    id: 'team-ecec-9',
    name: 'Team 9 — TECH NOVICE',
    classId: DEFAULT_CLASS_ID,
    description:
      'SDG 9 • SDG Impact: Lack of campus fire monitoring system | IdeaLab: Campus Lost-and-Found Assistance (struggling to find lost items)',
    memberRolls: ['715526106131', '715526106141', '715526106160', '715526106171', '715526106142', '715526106123'],
  },
  {
    id: 'team-ecec-10',
    name: 'Team 10 — Venture5',
    classId: DEFAULT_CLASS_ID,
    description:
      'SDG 10 • SDG Impact: Sound-dependent home alerts for deaf/hard-of-hearing safety | IdeaLab: Student-to-student help and resource sharing',
    memberRolls: ['715526106140', '715526106161', '715526106172', '715526106132', '715526106121'],
  },
];

export const ECE_C_ROLL_TEAM_MAP = new Map(
  ECE_C_TEAMS_CONFIG.flatMap((t) => t.memberRolls.map((roll) => [roll, t.id]))
);

const DEFAULT_COMMENT_BANK = [
  {
    id: 'cb-good-proto',
    label: 'Strong Prototype',
    text: 'Well-engineered working prototype with clear problem alignment. Good demonstration of core concept.',
    createdAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'cb-slides-clarity',
    label: 'Refine Slides',
    text: 'Please tighten the slide deck structure and add measurable impact metrics for the next review.',
    createdAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'cb-explain-approach',
    label: 'Clarify Approach',
    text: 'Explain your technical methodology, trade-offs, and block diagram in greater detail during presentation.',
    createdAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'cb-excellent-team',
    label: 'Excellent Teamwork',
    text: 'Strong collaborative execution across all team members with clear individual ownership.',
    createdAt: '2026-11-01T00:00:00.000Z',
  },
];

export function pushNotification(db, notif) {
  const entry = {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    recipientRole: notif.recipientRole === 'teacher' ? 'teacher' : 'student',
    recipientId: notif.recipientId ? String(notif.recipientId) : undefined,
    classId: notif.classId ? String(notif.classId) : undefined,
    teamId: notif.teamId ? String(notif.teamId) : undefined,
    assignmentId: notif.assignmentId ? String(notif.assignmentId) : undefined,
    title: String(notif.title || 'Update').trim(),
    message: String(notif.message || '').trim(),
    type: notif.type || 'assignment',
    readBy: [],
    createdAt: new Date().toISOString(),
  };
  const current = Array.isArray(db.notifications) ? db.notifications : [];
  db.notifications = [entry, ...current].slice(0, 150);
  return entry;
}

export function createInitialDatabase() {
  const defaultClass = {
    id: DEFAULT_CLASS_ID,
    name: 'ECE - Section C',
    code: 'ECE-C',
    semester: 'Academic Year 2026',
    joinCode: 'ECEC26',
    archived: false,
    createdAt: '2026-11-01',
  };

  const superAdmin = {
    id: 'u-admin',
    username: 'admin',
    password: 'admin',
    name: 'Prof. SuperAdmin',
    role: 'teacher',
    section: 'Faculty Instructor',
    classId: null,
    teamId: null,
    bio: 'Faculty Instructor & Program Administrator',
  };

  const initialTeams = ECE_C_TEAMS_CONFIG.map(({ id, name, classId, description }) => ({
    id,
    name,
    classId,
    description,
    createdAt: '2026-11-01',
  }));

  const students = ECE_STUDENTS.map((s) => ({
    id: `u-${s.roll}`,
    username: s.roll,
    password: s.dob,
    name: s.name,
    role: 'student',
    roll: s.roll,
    dob: s.dob,
    section: defaultClass.name,
    classId: DEFAULT_CLASS_ID,
    teamId: ECE_C_ROLL_TEAM_MAP.get(s.roll) || null,
    bio: `Roll No: ${s.roll}`,
  }));

  return {
    schemaVersion: 2,
    classes: [defaultClass],
    users: [superAdmin, ...students],
    teams: initialTeams,
    assignments: [],
    announcements: [],
    questionResponses: [],
    commentBank: DEFAULT_COMMENT_BANK,
    notifications: [],
    submissions: [],
    evaluations: [],
    adminComments: [],
  };
}

export function normalizeUsersWithBaseline(parsedUsers, teams) {
  const initial = createInitialDatabase();
  const teamClassMap = new Map((teams || []).map((t) => [t.id, t.classId || DEFAULT_CLASS_ID]));
  const userMap = new Map();

  initial.users.forEach((u) => userMap.set(u.username.toLowerCase(), u));

  if (Array.isArray(parsedUsers)) {
    parsedUsers.forEach((u) => {
      if (u && u.username) {
        const key = u.username.toLowerCase();
        const existing = userMap.get(key);
        const canonicalId =
          u.role === 'student' && u.roll ? `u-${u.roll}` : existing ? existing.id : u.id;
        const merged = {
          ...existing,
          ...u,
          id: canonicalId,
        };
        if (merged.role === 'student') {
          merged.classId =
            merged.classId ||
            (merged.teamId && teamClassMap.get(merged.teamId)) ||
            DEFAULT_CLASS_ID;
        } else {
          merged.classId = null;
          merged.teamId = null;
        }
        // Strip unused social avatar URLs
        delete merged.avatar;
        userMap.set(key, merged);
      }
    });
  }

  return Array.from(userMap.values());
}

export function normalizeDatabase(raw) {
  const initial = createInitialDatabase();
  const safe = raw && typeof raw === 'object' ? raw : {};

  // Classes (guarantee stable unique joinCode + archived default)
  const classMap = new Map();
  const usedJoinCodes = new Set();
  initial.classes.forEach((c) => {
    classMap.set(c.id, c);
    if (c.joinCode) usedJoinCodes.add(c.joinCode.toUpperCase());
  });
  if (Array.isArray(safe.classes)) {
    safe.classes.forEach((c) => {
      if (c && c.id && c.name) {
        const existingDefault = classMap.get(c.id);
        let joinCode = String(c.joinCode || existingDefault?.joinCode || '').trim().toUpperCase();
        if (!joinCode || (usedJoinCodes.has(joinCode) && existingDefault?.joinCode !== joinCode)) {
          do {
            joinCode = generateJoinCode();
          } while (usedJoinCodes.has(joinCode));
        }
        usedJoinCodes.add(joinCode);
        classMap.set(c.id, {
          id: String(c.id),
          name: String(c.name).trim(),
          code: String(c.code || c.name).trim(),
          semester: String(c.semester || 'Academic Year 2026').trim(),
          joinCode,
          archived: Boolean(c.archived),
          createdAt: c.createdAt || new Date().toISOString(),
        });
      }
    });
  }
  const classes = Array.from(classMap.values());

  // Teams
  const rawTeams =
    Array.isArray(safe.teams) && safe.teams.length > 0 ? safe.teams : initial.teams;
  const teams = rawTeams.map((t) => ({
    id: String(t.id),
    name: String(t.name).trim(),
    classId: classMap.has(t.classId) ? t.classId : DEFAULT_CLASS_ID,
    description: String(t.description || '').trim(),
    createdAt: t.createdAt || new Date().toISOString(),
  }));

  // Users
  const users = normalizeUsersWithBaseline(safe.users, teams);

  // Assignments / Classwork (supports Assignment, Study Material, Question, Topics, Draft/Schedule)
  const assignments = Array.isArray(safe.assignments)
    ? safe.assignments.map((a) => ({
        id: String(a.id),
        classId: classMap.has(a.classId) ? a.classId : DEFAULT_CLASS_ID,
        title: String(a.title || 'Untitled Assignment').trim(),
        description: String(a.description || '').trim(),
        topic: String(a.topic || '').trim(),
        itemType: ['assignment', 'material', 'question'].includes(a.itemType) ? a.itemType : 'assignment',
        status: ['published', 'draft', 'scheduled'].includes(a.status) ? a.status : 'published',
        scheduledFor: a.scheduledFor ? String(a.scheduledFor) : '',
        dueDate: String(a.dueDate || ''),
        dueTime: String(a.dueTime || ''),
        allowMediaSubmission: a.allowMediaSubmission !== false,
        acceptingSubmissions: a.acceptingSubmissions !== false,
        lockAfterDue: Boolean(a.lockAfterDue),
        attachments: Array.isArray(a.attachments) ? a.attachments : [],
        questionPrompt: String(a.questionPrompt || '').trim(),
        questionType: a.questionType === 'mcq' ? 'mcq' : 'short_answer',
        questionOptions: Array.isArray(a.questionOptions)
          ? a.questionOptions.map((o) => String(o).trim()).filter(Boolean)
          : [],
        instants: Array.isArray(a.instants)
          ? a.instants.map((inst, idx) => ({
              id: String(inst.id || `inst-${idx + 1}`),
              name: String(inst.name || `Criterion ${idx + 1}`).trim(),
              maxMarks: Math.max(1, Number(inst.maxMarks) || 10),
              weightage: Math.max(0, Number(inst.weightage) || 0),
              order: Number(inst.order ?? idx + 1),
            }))
          : [],
        createdBy: String(a.createdBy || 'u-admin'),
        createdAt: a.createdAt || new Date().toISOString(),
      }))
    : [];

  // Announcements (Admin-only stream posts)
  const announcements = Array.isArray(safe.announcements) ? safe.announcements : [];

  // Question check-in responses (private student answers)
  const questionResponses = Array.isArray(safe.questionResponses) ? safe.questionResponses : [];

  // Reusable feedback bank for teachers
  const commentBank = Array.isArray(safe.commentBank) ? safe.commentBank : DEFAULT_COMMENT_BANK;

  // Persistent notification history
  const notifications = Array.isArray(safe.notifications) ? safe.notifications.slice(0, 150) : [];

  // Submissions
  const submissions = Array.isArray(safe.submissions) ? safe.submissions : [];

  // Evaluations
  const evaluations = Array.isArray(safe.evaluations) ? safe.evaluations : [];

  // Faculty evaluation audit trail (teacher-only, capped at 500 recent events)
  const auditLog = Array.isArray(safe.auditLog) ? safe.auditLog.slice(0, 500) : [];

  // Admin comments (strictly only teacher comments preserved)
  const teacherIds = new Set(users.filter((u) => u.role === 'teacher').map((u) => u.id));
  const adminComments = Array.isArray(safe.adminComments)
    ? safe.adminComments.filter((c) => teacherIds.has(c.authorId))
    : [];

  return {
    schemaVersion: 2,
    classes,
    users,
    teams,
    assignments,
    announcements,
    questionResponses,
    commentBank,
    notifications,
    submissions,
    evaluations,
    auditLog,
    adminComments,
  };
}

/**
 * Attaches live teammate permission summary to a submission and redacts
 * draft content from faculty views until 100% of teammates approve.
 */
export function enrichSubmissionWithApproval(submission, allUsers, maskUnapprovedForFaculty = false) {
  const teamMembers = submission.teamId
    ? allUsers.filter((u) => u.role === 'student' && u.teamId === submission.teamId)
    : [];
  const approval = computeSubmissionApprovalState(submission, teamMembers);
  const approvalSummary = {
    requiredCount: approval.requiredCount,
    approvedCount: approval.approvedCount,
    rejectedCount: approval.rejectedCount,
    pendingMemberIds: approval.pendingMemberIds,
    isFullyApproved: approval.isFullyApproved,
  };

  if (maskUnapprovedForFaculty && !approval.isFullyApproved) {
    return {
      id: submission.id,
      assignmentId: submission.assignmentId,
      classId: submission.classId,
      teamId: submission.teamId,
      submittedBy: '',
      title: 'Draft Pending Teammate Permission',
      summary: '',
      attachments: [],
      contributorIds: [],
      submittedAt: submission.submittedAt,
      approvalRequired: true,
      approvedBy: [],
      rejectedBy: [],
      approvedAt: null,
      approvalStatus: approval.status,
      approvalSummary,
    };
  }

  return {
    ...submission,
    approvedBy: approval.approvedIds,
    rejectedBy: approval.rejectedIds,
    approvalStatus: approval.status,
    approvalSummary,
  };
}

/**
 * Enforces privacy & role isolation:
 * - Teachers/Admins receive complete database (passwords redacted for peers except admin management,
 *   and unapproved student submission drafts withheld until all teammates accept).
 * - Students receive ONLY their own account, their own team (and basic teammate labels),
 *   their own enrolled class, their class's assignments, their team/own submissions,
 *   their own personal evaluation scores, and admin comments targeted at them or their team.
 *   Other students' profiles, other teams, and classmates' marks are stripped!
 */
export function sanitizeDbForUser(db, requesterId) {
  if (!requesterId) {
    return null;
  }
  const requester = db.users.find((u) => u.id === requesterId);
  if (!requester) {
    return null;
  }

  if (requester.role === 'teacher') {
    const teacherNotifications = (db.notifications || []).filter(
      (n) => n.recipientRole === 'teacher'
    );
    return {
      ...db,
      announcements: db.announcements || [],
      questionResponses: db.questionResponses || [],
      commentBank: db.commentBank || [],
      notifications: teacherNotifications,
      auditLog: db.auditLog || [],
      submissions: db.submissions.map((s) => enrichSubmissionWithApproval(s, db.users, true)),
    };
  }

  // Strictly scoped student payload (no public profiles, no peer marks, no other teams)
  const studentClassId = requester.classId || DEFAULT_CLASS_ID;
  const studentTeamId = requester.teamId || null;

  const visibleClasses = db.classes.filter((c) => c.id === studentClassId);
  const visibleTeams = studentTeamId ? db.teams.filter((t) => t.id === studentTeamId) : [];

  const visibleUsers = db.users
    .filter(
      (u) =>
        u.id === requester.id ||
        (studentTeamId && u.teamId === studentTeamId) ||
        u.role === 'teacher'
    )
    .map((u) => {
      if (u.id === requester.id) return u;
      // Never expose passwords or personal DOB/bio of teammates or faculty
      return {
        id: u.id,
        username: u.username,
        password: '',
        name: u.name,
        role: u.role,
        roll: u.role === 'student' ? u.roll : undefined,
        classId: u.classId,
        teamId: u.teamId,
        section: u.section,
      };
    });

  const nowMs = Date.now();
  const visibleAssignments = db.assignments.filter(
    (a) => a.classId === studentClassId && isAssignmentVisibleToStudent(a, nowMs)
  );
  const visibleAssignmentIds = new Set(visibleAssignments.map((a) => a.id));

  const visibleAnnouncements = (db.announcements || []).filter(
    (ann) => ann.classId === studentClassId
  );

  const visibleQuestionResponses = (db.questionResponses || []).filter(
    (qr) => qr.studentId === requester.id && visibleAssignmentIds.has(qr.assignmentId)
  );

  const visibleNotifications = (db.notifications || []).filter(
    (n) =>
      n.recipientRole === 'student' &&
      ((n.recipientId && n.recipientId === requester.id) ||
        (!n.recipientId && n.teamId && studentTeamId && n.teamId === studentTeamId) ||
        (!n.recipientId && !n.teamId && (!n.classId || n.classId === studentClassId)))
  );

  const visibleSubmissions = db.submissions
    .filter(
      (s) =>
        visibleAssignmentIds.has(s.assignmentId) &&
        ((studentTeamId && s.teamId === studentTeamId) || s.submittedBy === requester.id)
    )
    .map((s) => enrichSubmissionWithApproval(s, db.users, false));
  const visibleSubIds = new Set(visibleSubmissions.map((s) => s.id));

  // Students only see RETURNED evaluations (draft marks, private jury breakdowns & audit logs stay hidden)
  const returnedEvaluations = db.evaluations.filter((e) => e.returned !== false);
  const visibleEvaluations = returnedEvaluations
    .filter((e) => e.studentId === requester.id)
    .map(({ evaluatorScores: _ignored, ...rest }) => rest);
  const teamTotals = {};
  if (studentTeamId) {
    const teamObj = db.teams.find((t) => t.id === studentTeamId);
    const members = db.users.filter((u) => u.role === 'student' && u.teamId === studentTeamId);
    if (teamObj) {
      for (const a of visibleAssignments) {
        const res = computeTeamAssignmentEvaluation(teamObj, members, a, returnedEvaluations);
        teamTotals[a.id] = {
          teamTotal: res.teamTotal,
          maxPossibleTeamScore: res.maxPossibleTeamScore,
          memberCount: res.memberCount,
        };
      }
    }
  }

  // Admin comments targeted at this student, their team, or their submissions
  const visibleComments = db.adminComments.filter(
    (c) =>
      (visibleAssignmentIds.has(c.assignmentId) || c.assignmentId === 'general') &&
      ((c.targetType === 'student' && c.targetId === requester.id) ||
        (c.targetType === 'team' && studentTeamId && c.targetId === studentTeamId) ||
        (c.targetType === 'submission' && visibleSubIds.has(c.targetId)))
  );

  return {
    classes: visibleClasses,
    users: visibleUsers,
    teams: visibleTeams,
    assignments: visibleAssignments,
    announcements: visibleAnnouncements,
    questionResponses: visibleQuestionResponses,
    commentBank: [],
    notifications: visibleNotifications,
    submissions: visibleSubmissions,
    evaluations: visibleEvaluations,
    auditLog: [],
    adminComments: visibleComments,
    teamTotals,
  };
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'classlink_db.json');

let inMemoryDb = null;
let cloudSyncChain = Promise.resolve();
let cloudInitDone = false;

function writeDbFileLocally(db) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
  } catch (err) {
    console.error('[ClassOS DB] Error writing local DB file:', err);
  }
}

export function getDb() {
  if (inMemoryDb) return inMemoryDb;
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
      inMemoryDb = normalizeDatabase(raw);
      return inMemoryDb;
    }
  } catch (err) {
    console.error('[ClassOS DB] Error loading local DB file:', err);
  }

  inMemoryDb = createInitialDatabase();
  writeDbFileLocally(inMemoryDb);
  return inMemoryDb;
}

const cloudInitPromise = (async () => {
  try {
    const localDb = getDb();
    const remoteRaw = await loadDbFromGDrive();
    // Only restore Drive backup if it belongs to schema v2 (classes & assignments) so legacy v1 snapshots never overwrite ECE-C 10 teams
    const isRemoteV2 =
      remoteRaw &&
      Array.isArray(remoteRaw.classes) &&
      remoteRaw.classes.length > 0 &&
      (remoteRaw.schemaVersion >= 2 || Array.isArray(remoteRaw.assignments));

    if (isRemoteV2) {
      const localHasMoreData =
        localDb.assignments.length > (remoteRaw.assignments?.length || 0) ||
        localDb.evaluations.length > (remoteRaw.evaluations?.length || 0);
      if (!localHasMoreData) {
        inMemoryDb = normalizeDatabase(remoteRaw);
        writeDbFileLocally(inMemoryDb);
        console.log('[ClassOS DB] Restored live database snapshot from Google Drive.');
      }
    }
  } catch (err) {
    console.warn('[ClassOS DB] Cloud restore skipped:', err?.message || err);
  } finally {
    cloudInitDone = true;
  }
})();

export async function ensureDbReady() {
  if (cloudInitDone) return getDb();
  await Promise.race([cloudInitPromise, new Promise((resolve) => setTimeout(resolve, 4000))]);
  return getDb();
}

export function saveDb(db) {
  inMemoryDb = db;
  writeDbFileLocally(db);
  const snapshot = JSON.parse(JSON.stringify(db));
  cloudSyncChain = cloudSyncChain
    .then(() => saveDbToGDrive(snapshot))
    .catch((err) => console.warn('[ClassOS DB] Cloud sync error:', err?.message || err));
  return cloudSyncChain;
}

getDb();
