import React from 'react';
import { 
  Trophy, 
  Award, 
  Flame, 
  Calendar, 
  PlusCircle 
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export const SidebarRight: React.FC = () => {
  const { 
    teams, 
    allUsers, 
    currentUser, 
    setActiveView, 
    openAwardPointsModal 
  } = useApp();

  const isTeacher = currentUser.role === 'TEACHER';

  // Sort teams by points descending
  const sortedTeams = [...teams].sort((a, b) => b.points - a.points);

  // Sort students by points descending
  const sortedStudents = allUsers
    .filter((u) => u.role === 'STUDENT')
    .sort((a, b) => b.points - a.points)
    .slice(0, 4);

  return (
    <aside className="space-y-4">
      
      {/* Top Teams Leaderboard Card */}
      <div className="bg-white border-3 border-black shadow-[4px_4px_0px_0px_#000000] p-4">
        
        <div className="flex items-center justify-between pb-2 border-b-2 border-black mb-3">
          <div className="flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-black" />
            <h3 className="font-black text-sm text-black tracking-tight uppercase">
              Top Teams
            </h3>
          </div>
          <button
            onClick={() => setActiveView('leaderboard')}
            className="text-[11px] font-mono font-bold text-neutral-600 hover:text-black hover:underline"
          >
            Full Board →
          </button>
        </div>

        <div className="space-y-2.5">
          {sortedTeams.slice(0, 3).map((team, idx) => {
            const rankColors = ['bg-[#FFE600]', 'bg-[#A3E635]', 'bg-[#FB7185]'];
            return (
              <div
                key={team.id}
                className="p-2.5 bg-[#FAF7F2] border-2 border-black shadow-[2px_2px_0px_0px_#000000] flex items-center justify-between gap-2 hover:translate-x-[1px] hover:translate-y-[1px] transition-all"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-6 h-6 border border-black flex items-center justify-center font-mono text-xs font-black shrink-0 ${
                      rankColors[idx] || 'bg-white'
                    }`}
                  >
                    #{idx + 1}
                  </span>

                  <div className="min-w-0">
                    <button
                      onClick={() => setActiveView('team-profile', team.id)}
                      className="font-extrabold text-xs text-black hover:underline text-left truncate block"
                    >
                      {team.name}
                    </button>
                    <span className="text-[10px] font-mono text-neutral-600 truncate block">
                      {team.members.length} members
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-mono text-xs font-black bg-white px-1.5 py-0.5 border border-black">
                    {team.points} pts
                  </span>

                  {isTeacher && (
                    <button
                      onClick={() =>
                        openAwardPointsModal({
                          type: 'TEAM',
                          id: team.id,
                          name: team.name,
                        })
                      }
                      className="p-1 bg-[#C084FC] border border-black hover:bg-purple-300 transition-all"
                      title="Award points to this team"
                    >
                      <Award className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

      </div>

      {/* Top Student Contributors Card */}
      <div className="bg-white border-3 border-black shadow-[4px_4px_0px_0px_#000000] p-4">
        
        <div className="flex items-center justify-between pb-2 border-b-2 border-black mb-3">
          <div className="flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-orange-600" />
            <h3 className="font-black text-sm text-black tracking-tight uppercase">
              Top Contributors
            </h3>
          </div>
          <span className="font-mono text-[10px] bg-[#A3E635] px-1 border border-black font-bold">
            Live
          </span>
        </div>

        <div className="space-y-2">
          {sortedStudents.map((student, idx) => (
            <div
              key={student.id}
              className="p-2 border border-black flex items-center justify-between gap-2 hover:bg-[#FFFDEB] transition-all"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono text-xs font-black text-neutral-400 w-4 text-center shrink-0">
                  {idx + 1}
                </span>
                <img
                  src={student.avatar}
                  alt={student.name}
                  className="w-7 h-7 border border-black object-cover shrink-0"
                />
                <div className="min-w-0">
                  <button
                    onClick={() => setActiveView('student-profile', student.id)}
                    className="font-extrabold text-xs text-black hover:underline truncate block text-left"
                  >
                    {student.name}
                  </button>
                  <span className="text-[10px] font-mono text-neutral-500 truncate block">
                    {student.teamName || 'Independent'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="font-mono text-xs font-bold text-black">
                  {student.points} pts
                </span>

                {isTeacher && (
                  <button
                    onClick={() =>
                      openAwardPointsModal({
                        type: 'STUDENT',
                        id: student.id,
                        name: student.name,
                      })
                    }
                    className="p-1 bg-[#C084FC] border border-black hover:bg-purple-300 transition-all"
                    title="Award individual points"
                  >
                    <PlusCircle className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

      </div>

      {/* Classroom Announcements & Upcoming Deadlines */}
      <div className="bg-[#FFFDEB] border-3 border-black shadow-[4px_4px_0px_0px_#000000] p-4">
        
        <div className="flex items-center gap-2 pb-2 border-b-2 border-black mb-3">
          <Calendar className="w-4 h-4 text-black" />
          <h3 className="font-black text-xs uppercase tracking-tight text-black">
            Sprint Deadlines & Events
          </h3>
        </div>

        <div className="space-y-3 font-mono text-xs">
          
          <div className="border-l-3 border-[#FB7185] pl-2.5">
            <div className="font-black text-black">Sprint 4 Architecture Freeze</div>
            <div className="text-[11px] text-neutral-600">Friday, 11:59 PM • All Teams</div>
          </div>

          <div className="border-l-3 border-[#A3E635] pl-2.5">
            <div className="font-black text-black">Peer Code & UI Review Session</div>
            <div className="text-[11px] text-neutral-600">Monday, 02:00 PM • Room 402</div>
          </div>

          <div className="border-l-3 border-[#C084FC] pl-2.5">
            <div className="font-black text-black">Final Showcase Demo Day</div>
            <div className="text-[11px] text-neutral-600">Dec 15th • Auditorium Stage</div>
          </div>

        </div>

      </div>

    </aside>
  );
};
