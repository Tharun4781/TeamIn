import React, { useState } from 'react';
import { 
  Trophy, 
  Award, 
  Users, 
  Flame, 
  ArrowLeft, 
  Plus, 
  Search,
  ExternalLink
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export const LeaderboardView: React.FC = () => {
  const { 
    teams, 
    allUsers, 
    currentUser, 
    setActiveView, 
    openAwardPointsModal, 
    openLedgerModal 
  } = useApp();

  const [activeTab, setActiveTab] = useState<'teams' | 'students'>('teams');
  const [searchTerm, setSearchTerm] = useState('');

  const isTeacher = currentUser.role === 'TEACHER';

  // Teams sorted by points
  const sortedTeams = [...teams].sort((a, b) => b.points - a.points);
  const filteredTeams = sortedTeams.filter((t) =>
    t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    t.motto.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Students sorted by points
  const students = allUsers.filter((u) => u.role === 'STUDENT');
  const sortedStudents = [...students].sort((a, b) => b.points - a.points);
  const filteredStudents = sortedStudents.filter((s) =>
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.handle.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (s.teamName && s.teamName.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      
      {/* Back Button */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => setActiveView('feed')}
          className="font-mono text-xs font-bold px-3 py-1.5 bg-white border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Feed</span>
        </button>

        <button
          onClick={() => openLedgerModal()}
          className="font-mono text-xs font-bold px-3 py-1.5 bg-[#FFE600] text-black border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center gap-1.5"
        >
          <Award className="w-4 h-4" />
          <span>Complete Evaluation Audit Log</span>
        </button>
      </div>

      {/* Header Banner */}
      <div className="bg-[#FFE600] border-3 border-black shadow-[6px_6px_0px_0px_#000000] p-6 relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Trophy className="w-6 h-6 text-black stroke-[2.5]" />
              <h1 className="font-black text-2xl sm:text-3xl text-black tracking-tight uppercase">
                Classroom Standings
              </h1>
            </div>
            <p className="font-mono text-xs sm:text-sm text-neutral-800 font-bold max-w-xl">
              Real-time rankings based on teacher sprint evaluations, architecture benchmarks, and peer support.
            </p>
          </div>

          {isTeacher && (
            <button
              onClick={() => openAwardPointsModal()}
              className="font-mono text-xs font-bold px-4 py-2.5 bg-[#C084FC] text-black border-2 border-black shadow-[3px_3px_0px_0px_#000000] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none transition-all flex items-center gap-1.5 shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Award Points to Any Recipient</span>
            </button>
          )}
        </div>
      </div>

      {/* Controls Bar */}
      <div className="bg-white border-3 border-black shadow-[4px_4px_0px_0px_#000000] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Tab switchers */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('teams')}
            className={`px-4 py-2 font-mono text-xs font-bold border-2 border-black transition-all flex items-center gap-1.5 ${
              activeTab === 'teams'
                ? 'bg-black text-white shadow-[2px_2px_0px_0px_#000000]'
                : 'bg-white text-black hover:bg-neutral-100'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Team Rankings ({sortedTeams.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('students')}
            className={`px-4 py-2 font-mono text-xs font-bold border-2 border-black transition-all flex items-center gap-1.5 ${
              activeTab === 'students'
                ? 'bg-[#A3E635] text-black shadow-[2px_2px_0px_0px_#000000]'
                : 'bg-white text-black hover:bg-neutral-100'
            }`}
          >
            <Flame className="w-4 h-4" />
            <span>Individual Contributors ({sortedStudents.length})</span>
          </button>
        </div>

        {/* Filter input */}
        <div className="relative max-w-xs w-full">
          <input
            type="text"
            placeholder={`Filter ${activeTab}...`}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full text-xs font-mono p-2 pl-8 bg-[#FAF7F2] border-2 border-black focus:outline-none"
          />
          <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {/* Leaderboard Lists */}
      {activeTab === 'teams' ? (
        <div className="space-y-3">
          {filteredTeams.map((team, idx) => {
            const rankBadges = [
              'bg-[#FFE600] text-black',
              'bg-[#A3E635] text-black',
              'bg-[#FB7185] text-black',
            ];
            const badgeClass = rankBadges[idx] || 'bg-neutral-200 text-black';

            return (
              <div
                key={team.id}
                className="bg-white border-3 border-black shadow-[4px_4px_0px_0px_#000000] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:translate-x-[2px] hover:translate-y-[2px] transition-all"
              >
                <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 border-2 border-black flex items-center justify-center font-mono text-lg font-black shrink-0 ${badgeClass}`}
                  >
                    #{idx + 1}
                  </div>

                  <img
                    src={team.avatar}
                    alt={team.name}
                    className="w-12 h-12 border-2 border-black object-cover shrink-0"
                  />

                  <div className="min-w-0">
                    <button
                      onClick={() => setActiveView('team-profile', team.id)}
                      className="font-black text-lg text-black hover:underline text-left block truncate"
                    >
                      {team.name}
                    </button>
                    <p className="text-xs font-mono text-neutral-600 truncate">
                      "{team.motto}"
                    </p>
                    <div className="flex items-center gap-1.5 mt-1">
                      {team.tags.map((t) => (
                        <span
                          key={t}
                          className="font-mono text-[10px] bg-[#FAF7F2] px-1.5 border border-black"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 pt-3 sm:pt-0 border-t sm:border-t-0 border-neutral-200">
                  <div className="text-left sm:text-right">
                    <span className="font-mono text-[10px] font-bold text-neutral-500 uppercase block">
                      Team Points
                    </span>
                    <span className="font-mono text-xl font-black text-black">
                      {team.points} pts
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setActiveView('team-profile', team.id)}
                      className="px-3 py-1.5 font-mono text-xs font-bold bg-[#FAF7F2] border-2 border-black hover:bg-neutral-100 transition-all flex items-center gap-1"
                    >
                      <span>Hub</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>

                    {isTeacher && (
                      <button
                        onClick={() =>
                          openAwardPointsModal({
                            type: 'TEAM',
                            id: team.id,
                            name: team.name,
                          })
                        }
                        className="px-3 py-1.5 font-mono text-xs font-bold bg-[#C084FC] text-black border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all"
                      >
                        + Award
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredStudents.map((student, idx) => {
            const rankBadges = [
              'bg-[#FFE600] text-black',
              'bg-[#A3E635] text-black',
              'bg-[#FB7185] text-black',
            ];
            const badgeClass = rankBadges[idx] || 'bg-neutral-200 text-black';

            return (
              <div
                key={student.id}
                className="bg-white border-3 border-black shadow-[4px_4px_0px_0px_#000000] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:translate-x-[2px] hover:translate-y-[2px] transition-all"
              >
                <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 border-2 border-black flex items-center justify-center font-mono text-lg font-black shrink-0 ${badgeClass}`}
                  >
                    #{idx + 1}
                  </div>

                  <img
                    src={student.avatar}
                    alt={student.name}
                    className="w-12 h-12 border-2 border-black object-cover shrink-0"
                  />

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setActiveView('student-profile', student.id)}
                        className="font-black text-lg text-black hover:underline text-left block truncate"
                      >
                        {student.name}
                      </button>
                      <span className="font-mono text-xs text-neutral-500">
                        @{student.handle}
                      </span>
                    </div>

                    <p className="text-xs font-mono text-neutral-700 truncate">
                      {student.headline}
                    </p>

                    {student.teamName && (
                      <span className="inline-block font-mono text-[10px] font-bold bg-[#A3E635] px-1.5 border border-black mt-1">
                        {student.teamName}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 pt-3 sm:pt-0 border-t sm:border-t-0 border-neutral-200">
                  <div className="text-left sm:text-right">
                    <span className="font-mono text-[10px] font-bold text-neutral-500 uppercase block">
                      Individual Score
                    </span>
                    <span className="font-mono text-xl font-black text-black">
                      {student.points} pts
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setActiveView('student-profile', student.id)}
                      className="px-3 py-1.5 font-mono text-xs font-bold bg-[#FAF7F2] border-2 border-black hover:bg-neutral-100 transition-all flex items-center gap-1"
                    >
                      <span>Profile</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>

                    {isTeacher && (
                      <button
                        onClick={() =>
                          openAwardPointsModal({
                            type: 'STUDENT',
                            id: student.id,
                            name: student.name,
                          })
                        }
                        className="px-3 py-1.5 font-mono text-xs font-bold bg-[#C084FC] text-black border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all"
                      >
                        + Award
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
};
