import React, { useState } from 'react';
import { X, UserPlus, KeyRound, Copy, Check, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const AddStudentModal: React.FC = () => {
  const { teams, addNewStudent, isAddStudentModalOpen, closeAddStudentModal } = useApp();

  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [email, setEmail] = useState('');
  const [teamId, setTeamId] = useState(teams[0]?.id || 'team-cyberpulse');
  const [headline, setHeadline] = useState('');
  const [temporaryPassword, setTemporaryPassword] = useState('SprintPass#2026!');
  const [copied, setCopied] = useState(false);

  if (!isAddStudentModalOpen) return null;

  const handleGeneratePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%';
    let res = 'Class#';
    for (let i = 0; i < 8; i++) {
      res += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setTemporaryPassword(res);
  };

  const handleCopyCredentials = () => {
    const text = `ClassLink Login Details:\nStudent: ${name || 'New Student'}\nHandle: @${handle.replace('@', '')}\nTeam: ${teams.find((t) => t.id === teamId)?.name || 'Unassigned'}\nTemporary Password: ${temporaryPassword}`;
    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !handle.trim() || !email.trim()) return;

    addNewStudent({
      name: name.trim(),
      handle: handle.trim().replace(/^@/, ''),
      email: email.trim(),
      teamId,
      temporaryPassword,
      headline: headline.trim(),
    });

    closeAddStudentModal();
    setName('');
    setHandle('');
    setEmail('');
    setHeadline('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white border-3 border-black shadow-[8px_8px_0px_0px_#000000] w-full max-w-lg">
        
        {/* Header */}
        <div className="bg-[#A3E635] border-b-3 border-black p-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-black stroke-[2.5]" />
            <h2 className="font-black text-lg text-black uppercase tracking-tight">
              Create Student Credential
            </h2>
          </div>
          <button
            onClick={closeAddStudentModal}
            className="p-1 bg-white border-2 border-black hover:bg-neutral-100 transition-all shadow-[2px_2px_0px_0px_#000000]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          
          <div className="bg-[#FAF7F2] p-2.5 border-2 border-black text-xs font-mono text-neutral-700 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-purple-700 shrink-0" />
            <span>
              Teacher Admin Privilege: Enrolls student into the class roster and generates single-sign-on credentials.
            </span>
          </div>

          {/* Student Full Name */}
          <div>
            <label className="block font-mono text-xs font-bold text-black uppercase mb-1">
              Student Full Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Maya Lin"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!handle) {
                  setHandle(e.target.value.toLowerCase().replace(/\s+/g, '_'));
                }
                if (!email) {
                  setEmail(
                    `${e.target.value.toLowerCase().replace(/\s+/g, '.')}@student.classlink.edu`
                  );
                }
              }}
              className="w-full text-sm font-bold p-2.5 bg-[#FAF7F2] border-2 border-black focus:outline-none focus:bg-white"
            />
          </div>

          {/* Handle & Email */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-xs font-bold text-black uppercase mb-1">
                Handle / Username *
              </label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-neutral-500 font-bold text-xs">
                  @
                </span>
                <input
                  type="text"
                  required
                  placeholder="maya_lin"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value.replace(/^@/, ''))}
                  className="w-full text-xs font-mono font-bold pl-7 pr-2.5 py-2.5 bg-[#FAF7F2] border-2 border-black focus:outline-none focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block font-mono text-xs font-bold text-black uppercase mb-1">
                Institutional Email *
              </label>
              <input
                type="email"
                required
                placeholder="maya.lin@student.classlink.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full text-xs font-mono font-bold p-2.5 bg-[#FAF7F2] border-2 border-black focus:outline-none focus:bg-white"
              />
            </div>
          </div>

          {/* Initial Team Assignment */}
          <div>
            <label className="block font-mono text-xs font-bold text-black uppercase mb-1">
              Initial Team Assignment
            </label>
            <select
              value={teamId}
              onChange={(e) => setTeamId(e.target.value)}
              className="w-full font-mono text-xs font-bold p-2.5 bg-[#FAF7F2] border-2 border-black"
            >
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name} ({team.motto})
                </option>
              ))}
            </select>
          </div>

          {/* Specialization / Headline */}
          <div>
            <label className="block font-mono text-xs font-bold text-black uppercase mb-1">
              Headline / Specialization (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Distributed Databases & Consensus Protocols"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="w-full text-xs font-medium p-2 bg-[#FAF7F2] border-2 border-black focus:outline-none focus:bg-white"
            />
          </div>

          {/* Temporary Password & Auto-generator */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-mono text-xs font-bold text-black uppercase">
                Temporary Password
              </label>
              <button
                type="button"
                onClick={handleGeneratePassword}
                className="font-mono text-[10px] font-bold text-purple-800 underline hover:text-black flex items-center gap-1"
              >
                <KeyRound className="w-3 h-3" /> Auto-generate Strong
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                required
                value={temporaryPassword}
                onChange={(e) => setTemporaryPassword(e.target.value)}
                className="flex-1 font-mono text-xs font-black p-2 bg-yellow-50 border-2 border-black"
              />
              <button
                type="button"
                onClick={handleCopyCredentials}
                className="px-3 py-2 bg-white border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center gap-1 font-mono text-xs font-bold"
                title="Copy Credential Snippet"
              >
                {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          {/* Actions */}
          <div className="pt-3 border-t-2 border-black flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={closeAddStudentModal}
              className="px-4 py-2 font-mono text-xs font-bold border-2 border-black hover:bg-neutral-100 transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 font-mono text-xs font-bold bg-[#A3E635] hover:bg-green-400 text-black border-2 border-black shadow-[3px_3px_0px_0px_#000000] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none transition-all flex items-center gap-1.5"
            >
              <UserPlus className="w-4 h-4" />
              <span>Enroll Student & Copy</span>
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
