import React, { useState } from 'react';
import { X, FileDown, Search } from 'lucide-react';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import type { AppState, Assignment, Classroom, Team, User } from '../types';
import {
  computeTeamAssignmentEvaluation,
  computeTeamCumulativeSummary,
} from '../../shared/grading.js';
import {
  exportStudentReportCardPdf,
  exportTeamReportCardPdf,
  getReportGeneratedTimestamp,
} from '../utils/reportCardPdf';

// 1. Class Creation / Edit Modal (Join Code & Archive Support)
export const ClassModal: React.FC<{
  classToEdit: Classroom | null;
  onSave: (payload: {
    id?: string;
    name: string;
    code: string;
    semester: string;
    archived?: boolean;
    regenerateJoinCode?: boolean;
  }) => Promise<void>;
  onClose: () => void;
}> = ({ classToEdit, onSave, onClose }) => {
  const [name, setName] = useState(classToEdit?.name || '');
  const [code, setCode] = useState(classToEdit?.code || '');
  const [semester, setSemester] = useState(classToEdit?.semester || 'Academic Year 2026');
  const [archived, setArchived] = useState(Boolean(classToEdit?.archived));
  const [regenerateJoinCode, setRegenerateJoinCode] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave({
        id: classToEdit?.id,
        name: name.trim(),
        code: code.trim() || name.trim(),
        semester: semester.trim(),
        archived: classToEdit ? archived : undefined,
        regenerateJoinCode: classToEdit ? regenerateJoinCode : undefined,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-md">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            {classToEdit ? 'Edit Class Settings' : 'Create New Class'}
          </h2>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Class Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., ECE - Section A"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Class Code</label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g., ECE-A"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Academic Term</label>
            <input
              type="text"
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          {classToEdit && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 font-medium">Student Join Code</span>
                <span className="font-mono font-bold text-slate-900 tracking-wider bg-white border border-slate-300 px-2 py-0.5 rounded">
                  {classToEdit.joinCode || 'AUTO'}
                </span>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={regenerateJoinCode}
                  onChange={(e) => setRegenerateJoinCode(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Generate a new join code on save</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={archived}
                  onChange={(e) => setArchived(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Archive this class (hides join code &amp; moves to Archived)</span>
              </label>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium border border-slate-300 rounded-md bg-white hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Class'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// 2. Team Creation / Edit Modal (With Class Assignment & Member Selection)
export const TeamModal: React.FC<{
  classes: Classroom[];
  students: User[];
  teamToEdit: Team | null;
  defaultClassId?: string;
  onSave: (payload: {
    id?: string;
    name: string;
    classId: string;
    description: string;
    memberIds: string[];
  }) => Promise<void>;
  onClose: () => void;
}> = ({ classes, students, teamToEdit, defaultClassId, onSave, onClose }) => {
  const [name, setName] = useState(teamToEdit?.name || '');
  const [classId, setClassId] = useState(
    teamToEdit?.classId || defaultClassId || classes[0]?.id || ''
  );
  const [description, setDescription] = useState(teamToEdit?.description || '');
  const [selectedIds, setSelectedIds] = useState<string[]>(
    teamToEdit ? students.filter((s) => s.teamId === teamToEdit.id).map((s) => s.id) : []
  );
  const [query, setQuery] = useState('');
  const [classScopeOnly, setClassScopeOnly] = useState(true);
  const [saving, setSaving] = useState(false);

  const toggleStudent = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const classMap = new Map(classes.map((c) => [c.id, c]));

  const filteredStudents = students.filter((s) => {
    if (classScopeOnly && !selectedIds.includes(s.id) && s.classId && s.classId !== classId) {
      return false;
    }
    const matchesSearch =
      !query ||
      s.name.toLowerCase().includes(query.toLowerCase()) ||
      (s.roll || '').toLowerCase().includes(query.toLowerCase());
    return matchesSearch;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !classId) return;
    setSaving(true);
    try {
      await onSave({
        id: teamToEdit?.id,
        name: name.trim(),
        classId,
        description: description.trim(),
        memberIds: selectedIds,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-xl max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            {teamToEdit ? 'Edit Team & Roster' : 'Create Project Team'}
          </h2>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-4 flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Team Name *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Team Delta — Vision AI"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Assigned Class *</label>
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Team Scope / Domain</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Project track or laboratory focus..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="border border-slate-200 rounded-md overflow-hidden">
            <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-slate-700">
                  Assign Members ({selectedIds.length} selected)
                </span>
                <label className="inline-flex items-center gap-1 text-[11px] text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={classScopeOnly}
                    onChange={(e) => setClassScopeOnly(e.target.checked)}
                    className="rounded border-slate-300 text-slate-900"
                  />
                  <span>Same class only</span>
                </label>
              </div>
              <div className="relative w-48">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter student or roll..."
                  className="w-full pl-7 pr-2 py-1 text-xs border border-slate-300 rounded bg-white focus:outline-none"
                />
              </div>
            </div>
            <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
              {filteredStudents.map((s) => {
                const checked = selectedIds.includes(s.id);
                const sCls = s.classId ? classMap.get(s.classId) : null;
                return (
                  <label
                    key={s.id}
                    className={`flex items-center justify-between px-3 py-2 text-xs cursor-pointer hover:bg-slate-50 ${
                      checked ? 'bg-slate-50 font-medium' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleStudent(s.id)}
                        className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                      />
                      <span className="font-mono text-slate-500">{s.roll || s.username}</span>
                      <span className="text-slate-800 truncate">{s.name}</span>
                      {sCls && sCls.id !== classId && (
                        <span className="text-[10px] px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded shrink-0">
                          {sCls.code}
                        </span>
                      )}
                    </div>
                    {s.teamId && s.teamId !== teamToEdit?.id && (
                      <span className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded shrink-0">
                        Will reassign
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium border border-slate-300 rounded-md bg-white hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Team'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// 3. User Provisioning Modal (Students & Additional Faculty Admins)
export const UserModal: React.FC<{
  classes: Classroom[];
  teams: Team[];
  userToEdit: User | null;
  initialRole: 'student' | 'teacher';
  onSave: (payload: any) => Promise<void>;
  onClose: () => void;
}> = ({ classes, teams, userToEdit, initialRole, onSave, onClose }) => {
  const [role, setRole] = useState<'student' | 'teacher'>(userToEdit?.role || initialRole);
  const [name, setName] = useState(userToEdit?.name || '');
  const [username, setUsername] = useState(userToEdit?.username || '');
  const [password, setPassword] = useState('');
  const [classId, setClassId] = useState(userToEdit?.classId || classes[0]?.id || '');
  const [teamId, setTeamId] = useState(userToEdit?.teamId || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const teamsInClass = teams.filter((t) => t.classId === classId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || !username.trim() || (!userToEdit && !password.trim())) {
      setError('Name, Username/Roll No, and Password are required.');
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, any> = {
        id: userToEdit?.id,
        role,
        name: name.trim(),
        username: username.trim(),
        roll: role === 'student' ? username.trim() : undefined,
        classId: role === 'student' ? classId : null,
        teamId: role === 'student' ? teamId || null : null,
      };
      if (password.trim()) {
        payload.password = password.trim();
      }
      await onSave(payload);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Could not save user account.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-md">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            {userToEdit ? 'Edit Account' : role === 'teacher' ? 'Add Faculty Admin' : 'Add Student'}
          </h2>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-2.5 text-xs bg-rose-50 border border-rose-200 text-rose-800 rounded">
              {error}
            </div>
          )}

          {!userToEdit && (
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-md">
              <button
                type="button"
                onClick={() => setRole('student')}
                className={`py-1.5 text-xs font-medium rounded ${
                  role === 'student' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Student Account
              </button>
              <button
                type="button"
                onClick={() => setRole('teacher')}
                className={`py-1.5 text-xs font-medium rounded ${
                  role === 'teacher' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Faculty Admin
              </button>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={role === 'teacher' ? 'e.g., Dr. Kavitha S' : 'e.g., ARUN KUMAR M'}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {role === 'student' ? 'Roll No / Username *' : 'Username *'}
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {userToEdit ? 'New Password (optional)' : 'Password *'}
              </label>
              <input
                type="text"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  userToEdit
                    ? 'Leave blank to keep existing'
                    : role === 'student'
                    ? 'ddmmyyyy'
                    : 'Passcode'
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                required={!userToEdit}
              />
            </div>
          </div>

          {role === 'student' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Class</label>
                <select
                  value={classId}
                  onChange={(e) => {
                    setClassId(e.target.value);
                    setTeamId('');
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Team</label>
                <select
                  value={teamId}
                  onChange={(e) => setTeamId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  <option value="">Unassigned</option>
                  {teamsInClass.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium border border-slate-300 rounded-md bg-white hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// 4. Official PDF Marksheet & Report Card Exporter
export const PdfExportModal: React.FC<{
  appState: AppState;
  onClose: () => void;
}> = ({ appState, onClose }) => {
  const [reportMode, setReportMode] = useState<'summary' | 'matrix' | 'team' | 'student'>('team');
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string>(
    appState.assignments[0]?.id || 'ALL'
  );
  const [selectedTeamId, setSelectedTeamId] = useState<string>(appState.teams[0]?.id || '');
  const students = appState.users
    .filter((u) => u.role === 'student')
    .sort((a, b) => (a.roll || a.username).localeCompare(b.roll || b.username));
  const [selectedStudentId, setSelectedStudentId] = useState<string>(students[0]?.id || '');

  const exportPdf = () => {
    if (reportMode === 'team' && selectedTeamId) {
      exportTeamReportCardPdf(appState, selectedTeamId, selectedAssignmentId);
      onClose();
      return;
    }
    if (reportMode === 'student' && selectedStudentId) {
      exportStudentReportCardPdf(appState, selectedStudentId, selectedAssignmentId);
      onClose();
      return;
    }

    const doc = new jsPDF() as any;
    const classMap = new Map(appState.classes.map((c) => [c.id, c]));

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('CLASSOS ACADEMIC EVALUATION MARKSHEET', 14, 18);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`Generated: ${getReportGeneratedTimestamp()}`, 14, 24);

    if (reportMode === 'summary') {
      const rows = appState.teams.map((t) => {
        const cls = classMap.get(t.classId);
        const members = students.filter((s) => s.teamId === t.id);
        const sum = computeTeamCumulativeSummary(t, members, appState.assignments, appState.evaluations);
        return [
          t.name,
          cls?.name || 'Class',
          String(members.length),
          `${sum.assignmentsCount}`,
          `${sum.teamTotal} / ${sum.maxPossible}`,
        ];
      });
      doc.autoTable({
        startY: 30,
        head: [['Team Name', 'Class Name', 'Members', 'Assignments', 'Team Total (Sum)']],
        body: rows,
        styles: { fontSize: 9 },
        headStyles: { fillColor: [15, 23, 42] },
      });
      doc.save('ClassOS_All_Teams_Marksheet.pdf');
    } else {
      const assignment: Assignment | undefined =
        appState.assignments.find((a) => a.id === selectedAssignmentId) || appState.assignments[0];
      if (!assignment) return;
      const cls = classMap.get(assignment.classId);
      doc.setFontSize(10);
      doc.text(`Assignment: ${assignment.title} (${cls?.name || ''})`, 14, 30);

      const classTeams = appState.teams.filter((t) => t.classId === assignment.classId);
      let cursorY = 38;

      if (classTeams.length === 0) {
        doc.setFontSize(9);
        doc.text('No teams registered in this class yet.', 14, cursorY);
      } else {
        for (const team of classTeams) {
          if (cursorY > 250) {
            doc.addPage();
            cursorY = 20;
          }
          const members = students.filter((s) => s.teamId === team.id);
          const evalRes = computeTeamAssignmentEvaluation(team, members, assignment, appState.evaluations);

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10);
          doc.text(`${team.name}  —  Team Total: ${evalRes.teamTotal} / ${evalRes.maxPossibleTeamScore}`, 14, cursorY);
          cursorY += 3;

          const headRow = [
            'Roll No',
            'Student Name',
            ...assignment.instants.map((i) => `${i.name} (/${i.maxMarks}, ${i.weightage}%)`),
            'Member (/100)',
          ];
          const bodyRows = evalRes.memberBreakdown.map((mb) => [
            mb.student.roll || mb.student.username,
            mb.student.name,
            ...mb.breakdown.map((b) =>
              mb.evaluation?.absent
                ? 'ABS'
                : b.marks !== null
                ? `${b.marks} (${b.weightedScore}%)`
                : 'Pending'
            ),
            mb.evaluation?.absent ? '0 (ABS)' : String(mb.weightedTotal),
          ]);
          bodyRows.push([
            'TEAM TOTAL',
            `${team.name} (Sum of Members)`,
            ...assignment.instants.map(() => ''),
            `${evalRes.teamTotal} / ${evalRes.maxPossibleTeamScore}`,
          ]);

          doc.autoTable({
            startY: cursorY,
            head: [headRow],
            body: bodyRows,
            styles: { fontSize: 8 },
            headStyles: { fillColor: [30, 58, 138] },
          });
          cursorY = (doc.lastAutoTable?.finalY || cursorY + 20) + 10;
        }
      }

      const safeTitle = assignment.title.replace(/[^a-zA-Z0-9_-]+/g, '_');
      doc.save(`ClassOS_${safeTitle}_Rubric_Report.pdf`);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-md">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Export Official PDF Report</h2>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                ['team', 'Team Report Card'],
                ['student', 'Student Report Card'],
                ['matrix', 'Assignment Matrix'],
                ['summary', 'All Teams Summary'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setReportMode(mode)}
                className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors ${
                  reportMode === mode
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {reportMode === 'team' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Select Team</label>
              <select
                value={selectedTeamId}
                onChange={(e) => setSelectedTeamId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {appState.teams.map((t) => {
                  const cls = appState.classes.find((c) => c.id === t.classId);
                  return (
                    <option key={t.id} value={t.id}>
                      {t.name} ({cls?.name || 'Class'})
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          {reportMode === 'student' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Select Student</label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.roll || s.username} — {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {reportMode !== 'summary' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Assignment Scope</label>
              <select
                value={selectedAssignmentId}
                onChange={(e) => setSelectedAssignmentId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {reportMode !== 'matrix' && (
                  <option value="ALL">All Graded Assignments (Cumulative Report Card)</option>
                )}
                {appState.assignments.map((a) => {
                  const cls = appState.classes.find((c) => c.id === a.classId);
                  return (
                    <option key={a.id} value={a.id}>
                      {a.title} ({cls?.name || 'Class'})
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          <p className="text-xs text-slate-500">
            Includes rubric breakdowns, Absent tags, jury panel summary (when scored by evaluators), official faculty remarks, and signature lines.
          </p>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium border border-slate-300 rounded-md bg-white hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={exportPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800"
            >
              <FileDown className="w-4 h-4" />
              <span>Download PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
