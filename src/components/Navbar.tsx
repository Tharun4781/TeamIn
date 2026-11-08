import React, { useState, useRef, useEffect } from 'react';
import { 
  GraduationCap, 
  Search, 
  UserPlus, 
  Award, 
  ShieldCheck, 
  ChevronDown, 
  Trophy, 
  Compass, 
  FileText,
  X
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export const Navbar: React.FC = () => {
  const { 
    currentUser, 
    allUsers, 
    teams, 
    posts, 
    switchUser, 
    setActiveView, 
    openAddStudentModal, 
    openAwardPointsModal, 
    activeView 
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isRoleDropdownOpen, setIsRoleDropdownOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const roleRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setIsSearchOpen(false);
      }
      if (roleRef.current && !roleRef.current.contains(event.target as Node)) {
        setIsRoleDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filtered search results
  const q = searchQuery.toLowerCase().trim();
  const matchedStudents = q
    ? allUsers.filter(
        (u) =>
          u.role === 'STUDENT' &&
          (u.name.toLowerCase().includes(q) ||
            u.handle.toLowerCase().includes(q) ||
            u.skills.some((s) => s.name.toLowerCase().includes(q)))
      )
    : [];

  const matchedTeams = q
    ? teams.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.motto.toLowerCase().includes(q) ||
          t.tags.some((tag) => tag.toLowerCase().includes(q))
      )
    : [];

  const matchedProjects = q
    ? posts.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.caption.toLowerCase().includes(q) ||
          p.tags.some((tag) => tag.toLowerCase().includes(q))
      )
    : [];

  const hasSearchResults = matchedStudents.length > 0 || matchedTeams.length > 0 || matchedProjects.length > 0;

  return (
    <header className="sticky top-0 z-40 bg-[#FAF7F2] border-b-3 border-black">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
        
        {/* Brand Logo */}
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setActiveView('feed')}
            className="flex items-center gap-2.5 group text-left focus:outline-none"
          >
            <div className="w-12 h-12 bg-[#FFE600] border-2 border-black shadow-[3px_3px_0px_0px_#000000] group-hover:translate-x-[2px] group-hover:translate-y-[2px] group-hover:shadow-none transition-all flex items-center justify-center font-black text-2xl tracking-tighter">
              CL
            </div>
            <div className="hidden sm:block">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-2xl tracking-tight text-black">ClassLink</span>
                <span className="bg-[#A3E635] text-black text-xs font-mono font-bold px-1.5 py-0.5 border border-black shadow-[1.5px_1.5px_0px_0px_#000000]">
                  v2.4
                </span>
              </div>
              <p className="text-[11px] font-mono font-semibold tracking-wider text-neutral-600 uppercase">
                LinkedIn for Classroom Teams
              </p>
            </div>
          </button>
        </div>

        {/* Global Search with Live Real-time Dropdown */}
        <div className="flex-1 max-w-md relative" ref={searchRef}>
          <div className="relative">
            <input
              type="text"
              placeholder="Search students, teams, tech stacks, projects..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setIsSearchOpen(true);
              }}
              onFocus={() => setIsSearchOpen(true)}
              className="w-full bg-white text-black placeholder-neutral-500 text-sm font-medium pl-10 pr-9 py-2.5 border-2 border-black shadow-[3px_3px_0px_0px_#000000] focus:outline-none focus:bg-[#FFFDEB] focus:shadow-[4px_4px_0px_0px_#000000] transition-all"
            />
            <Search className="w-4 h-4 text-black absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            {searchQuery && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setIsSearchOpen(false);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-black"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Search Dropdown */}
          {isSearchOpen && searchQuery && (
            <div className="absolute left-0 right-0 mt-2 bg-white border-3 border-black shadow-[6px_6px_0px_0px_#000000] max-h-96 overflow-y-auto z-50 p-2">
              {!hasSearchResults ? (
                <div className="p-4 text-center text-sm font-mono text-neutral-600">
                  No matching students, teams, or posts found for "{searchQuery}".
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Students match */}
                  {matchedStudents.length > 0 && (
                    <div>
                      <div className="text-[11px] font-mono font-bold uppercase text-neutral-500 px-2 py-1 bg-neutral-100 border border-black mb-1">
                        Students ({matchedStudents.length})
                      </div>
                      <div className="space-y-1">
                        {matchedStudents.map((student) => (
                          <div
                            key={student.id}
                            onClick={() => {
                              setActiveView('student-profile', student.id);
                              setIsSearchOpen(false);
                            }}
                            className="flex items-center justify-between p-2 hover:bg-[#FFE600]/30 border border-transparent hover:border-black transition-all cursor-pointer"
                          >
                            <div className="flex items-center gap-2">
                              <img
                                src={student.avatar}
                                alt={student.name}
                                className="w-8 h-8 rounded-none border border-black object-cover"
                              />
                              <div>
                                <div className="font-bold text-sm text-black leading-tight">{student.name}</div>
                                <div className="text-xs font-mono text-neutral-600">@{student.handle} · {student.teamName}</div>
                              </div>
                            </div>
                            <span className="font-mono text-xs font-bold bg-[#A3E635] px-1.5 py-0.5 border border-black">
                              {student.points} pts
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Teams match */}
                  {matchedTeams.length > 0 && (
                    <div>
                      <div className="text-[11px] font-mono font-bold uppercase text-neutral-500 px-2 py-1 bg-neutral-100 border border-black mb-1">
                        Teams ({matchedTeams.length})
                      </div>
                      <div className="space-y-1">
                        {matchedTeams.map((team) => (
                          <div
                            key={team.id}
                            onClick={() => {
                              setActiveView('team-profile', team.id);
                              setIsSearchOpen(false);
                            }}
                            className="flex items-center justify-between p-2 hover:bg-[#A3E635]/30 border border-transparent hover:border-black transition-all cursor-pointer"
                          >
                            <div className="flex items-center gap-2">
                              <img
                                src={team.avatar}
                                alt={team.name}
                                className="w-8 h-8 rounded-none border border-black object-cover"
                              />
                              <div>
                                <div className="font-bold text-sm text-black leading-tight">{team.name}</div>
                                <div className="text-xs font-mono text-neutral-600 truncate max-w-[200px]">{team.motto}</div>
                              </div>
                            </div>
                            <span className="font-mono text-xs font-bold bg-[#FFE600] px-1.5 py-0.5 border border-black">
                              {team.points} pts
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Projects match */}
                  {matchedProjects.length > 0 && (
                    <div>
                      <div className="text-[11px] font-mono font-bold uppercase text-neutral-500 px-2 py-1 bg-neutral-100 border border-black mb-1">
                        Projects & Spotlights ({matchedProjects.length})
                      </div>
                      <div className="space-y-1">
                        {matchedProjects.map((post) => (
                          <div
                            key={post.id}
                            onClick={() => {
                              setActiveView('feed');
                              setIsSearchOpen(false);
                              setTimeout(() => {
                                const el = document.getElementById(`post-${post.id}`);
                                if (el) el.scrollIntoView({ behavior: 'smooth' });
                              }, 150);
                            }}
                            className="p-2 hover:bg-[#FB7185]/20 border border-transparent hover:border-black transition-all cursor-pointer"
                          >
                            <div className="font-bold text-sm text-black line-clamp-1">{post.title}</div>
                            <div className="text-xs font-mono text-neutral-600 flex items-center gap-2 mt-0.5">
                              <span>by {post.authorName}</span>
                              <span>•</span>
                              <span>{post.postType === 'TEAM_PROJECT' ? 'Team Project' : 'Solo'}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Navigation & Role Actions */}
        <div className="flex items-center gap-3">
          
          {/* Quick Nav: Feed / Leaderboard */}
          <div className="hidden md:flex items-center gap-1.5">
            <button
              onClick={() => setActiveView('feed')}
              className={`px-3 py-1.5 text-xs font-mono font-bold border-2 border-black transition-all flex items-center gap-1.5 ${
                activeView === 'feed'
                  ? 'bg-black text-white shadow-[2px_2px_0px_0px_#000000]'
                  : 'bg-white text-black hover:bg-neutral-100 shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px]'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              Feed
            </button>
            <button
              onClick={() => setActiveView('leaderboard')}
              className={`px-3 py-1.5 text-xs font-mono font-bold border-2 border-black transition-all flex items-center gap-1.5 ${
                activeView === 'leaderboard'
                  ? 'bg-black text-white shadow-[2px_2px_0px_0px_#000000]'
                  : 'bg-white text-black hover:bg-neutral-100 shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px]'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              Leaderboard
            </button>
          </div>

          {/* Teacher Super Admin Quick Actions */}
          {currentUser.role === 'TEACHER' && (
            <div className="flex items-center gap-2">
              <button
                onClick={openAddStudentModal}
                className="bg-[#A3E635] text-black text-xs font-bold font-mono px-3 py-2 border-2 border-black shadow-[3px_3px_0px_0px_#000000] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none active:translate-x-[3px] active:translate-y-[3px] transition-all flex items-center gap-1.5"
                title="Create student credential & invite"
              >
                <UserPlus className="w-4 h-4 stroke-[2.5]" />
                <span className="hidden lg:inline">+ Add Student Credential</span>
              </button>

              <button
                onClick={() => openAwardPointsModal()}
                className="bg-[#C084FC] text-black text-xs font-bold font-mono px-3 py-2 border-2 border-black shadow-[3px_3px_0px_0px_#000000] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none active:translate-x-[3px] active:translate-y-[3px] transition-all flex items-center gap-1.5"
                title="Award Points to Team or Student"
              >
                <Award className="w-4 h-4 stroke-[2.5]" />
                <span className="hidden lg:inline">Award Points</span>
              </button>
            </div>
          )}

          {/* Role Switcher Dropdown */}
          <div className="relative" ref={roleRef}>
            <button
              onClick={() => setIsRoleDropdownOpen(!isRoleDropdownOpen)}
              className={`flex items-center gap-2 px-2.5 py-1.5 border-2 border-black shadow-[3px_3px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all ${
                currentUser.role === 'TEACHER' ? 'bg-[#C084FC]/30 border-black' : 'bg-white'
              }`}
            >
              <div className="relative">
                <img
                  src={currentUser.avatar}
                  alt={currentUser.name}
                  className="w-8 h-8 border border-black object-cover"
                />
                {currentUser.role === 'TEACHER' && (
                  <span className="absolute -top-1 -right-1 bg-[#C084FC] text-black border border-black rounded-none p-0.5">
                    <ShieldCheck className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                )}
              </div>

              <div className="text-left hidden sm:block">
                <div className="text-xs font-extrabold text-black leading-tight flex items-center gap-1">
                  <span>{currentUser.name}</span>
                </div>
                <div className="text-[10px] font-mono font-bold tracking-tight text-neutral-600">
                  {currentUser.role === 'TEACHER' ? '★ TEACHER VIP' : `@${currentUser.handle}`}
                </div>
              </div>

              <ChevronDown className="w-4 h-4 text-black stroke-[2.5]" />
            </button>

            {/* Persona Switcher Menu */}
            {isRoleDropdownOpen && (
              <div className="absolute right-0 mt-2 w-72 bg-white border-3 border-black shadow-[6px_6px_0px_0px_#000000] z-50 p-2">
                <div className="px-2 py-1.5 border-b-2 border-black mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-mono font-bold uppercase text-neutral-500">Switch Active Role</span>
                  <span className="text-[10px] font-mono bg-[#FFE600] px-1 border border-black font-bold">Simulate</span>
                </div>

                {/* Teacher Option */}
                <div className="mb-2">
                  <div className="text-[10px] font-mono font-bold text-neutral-500 px-2 py-0.5">TEACHER (SUPER ADMIN)</div>
                  <button
                    onClick={() => {
                      switchUser('user-teacher-sharma');
                      setIsRoleDropdownOpen(false);
                    }}
                    className={`w-full text-left p-2 flex items-center justify-between border-2 transition-all ${
                      currentUser.role === 'TEACHER'
                        ? 'bg-[#C084FC]/40 border-black shadow-[2px_2px_0px_0px_#000000]'
                        : 'border-transparent hover:border-black hover:bg-neutral-50'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <GraduationCap className="w-5 h-5 text-purple-700" />
                      <div>
                        <div className="font-bold text-xs text-black">Prof. Sharma</div>
                        <div className="text-[10px] font-mono text-neutral-600">Head of Evaluation & Systems</div>
                      </div>
                    </div>
                    {currentUser.role === 'TEACHER' && (
                      <span className="text-[10px] font-mono font-black bg-[#C084FC] px-1 border border-black">ACTIVE</span>
                    )}
                  </button>
                </div>

                {/* Student Options */}
                <div>
                  <div className="text-[10px] font-mono font-bold text-neutral-500 px-2 py-0.5">STUDENTS</div>
                  <div className="space-y-1">
                    {allUsers
                      .filter((u) => u.role === 'STUDENT')
                      .slice(0, 4)
                      .map((student) => (
                        <button
                          key={student.id}
                          onClick={() => {
                            switchUser(student.id);
                            setIsRoleDropdownOpen(false);
                          }}
                          className={`w-full text-left p-2 flex items-center justify-between border-2 transition-all ${
                            currentUser.id === student.id
                              ? 'bg-[#A3E635]/40 border-black shadow-[2px_2px_0px_0px_#000000]'
                              : 'border-transparent hover:border-black hover:bg-neutral-50'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <img
                              src={student.avatar}
                              alt={student.name}
                              className="w-6 h-6 border border-black object-cover"
                            />
                            <div>
                              <div className="font-bold text-xs text-black">{student.name}</div>
                              <div className="text-[10px] font-mono text-neutral-600">{student.teamName}</div>
                            </div>
                          </div>
                          <span className="text-[10px] font-mono font-bold bg-[#FFE600] px-1 border border-black">
                            {student.points} pts
                          </span>
                        </button>
                      ))}
                  </div>
                </div>

                {/* View Current Profile */}
                <div className="mt-2 pt-2 border-t-2 border-black">
                  <button
                    onClick={() => {
                      if (currentUser.role === 'STUDENT') {
                        setActiveView('student-profile', currentUser.id);
                      } else {
                        setActiveView('feed');
                      }
                      setIsRoleDropdownOpen(false);
                    }}
                    className="w-full py-1.5 text-center text-xs font-mono font-bold bg-neutral-100 hover:bg-[#FFE600] border border-black transition-all flex items-center justify-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    View My Full Profile & Ledger
                  </button>
                </div>

              </div>
            )}
          </div>

        </div>

      </div>
    </header>
  );
};
