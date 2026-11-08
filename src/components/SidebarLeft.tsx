import React from 'react';
import { 
  User as UserIcon, 
  Users, 
  Trophy, 
  FilePlus, 
  ShieldCheck, 
  Award, 
  ArrowUpRight,
  Layers
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export const SidebarLeft: React.FC = () => {
  const { 
    currentUser, 
    setActiveView, 
    activeView, 
    openCreatePostModal, 
    openLedgerModal,
    feedFilter,
    setFeedFilter 
  } = useApp();

  const isTeacher = currentUser.role === 'TEACHER';

  return (
    <aside className="space-y-4">
      
      {/* User Mini-Card */}
      <div className="bg-white border-3 border-black shadow-[4px_4px_0px_0px_#000000] p-4 relative overflow-hidden">
        
        {/* Banner strip */}
        <div className={`h-12 -mx-4 -mt-4 border-b-2 border-black mb-3 ${
          isTeacher ? 'bg-[#C084FC]' : 'bg-[#FFE600]'
        }`} />

        <div className="flex items-start gap-3">
          <div className="relative -mt-6">
            <img
              src={currentUser.avatar}
              alt={currentUser.name}
              className="w-14 h-14 border-2 border-black object-cover bg-white shadow-[2px_2px_0px_0px_#000000]"
            />
            {isTeacher && (
              <span className="absolute -bottom-1 -right-1 bg-[#C084FC] border border-black p-0.5">
                <ShieldCheck className="w-3.5 h-3.5 text-black stroke-[3]" />
              </span>
            )}
          </div>

          <div className="flex-1 min-w-0">
            <h3 className="font-black text-base text-black truncate leading-tight">
              {currentUser.name}
            </h3>
            <p className="font-mono text-xs text-neutral-600 truncate">
              @{currentUser.handle}
            </p>
          </div>
        </div>

        {/* Headline */}
        <p className="mt-3 text-xs text-neutral-800 line-clamp-2 font-medium">
          {currentUser.headline}
        </p>

        {/* Team Tag if student */}
        {!isTeacher && currentUser.teamName && (
          <div className="mt-2.5">
            <button
              onClick={() => currentUser.teamId && setActiveView('team-profile', currentUser.teamId)}
              className="w-full text-left font-mono text-xs font-bold bg-[#A3E635] text-black px-2 py-1 border border-black shadow-[1.5px_1.5px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center justify-between"
            >
              <span className="flex items-center gap-1.5 truncate">
                <Users className="w-3.5 h-3.5" />
                {currentUser.teamName}
              </span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Points Counter & Ledger Launcher */}
        <div className="mt-3 pt-3 border-t-2 border-black bg-[#FAF7F2] -mx-4 -mb-4 p-3 flex items-center justify-between">
          <div>
            <div className="font-mono text-[10px] font-bold uppercase text-neutral-600">
              {isTeacher ? 'Evaluator Score' : 'Total Points'}
            </div>
            <div className="font-mono text-lg font-black text-black flex items-center gap-1">
              <Award className="w-4 h-4 text-purple-700" />
              <span>{currentUser.points}</span>
              <span className="text-xs font-normal text-neutral-600">pts</span>
            </div>
          </div>

          <button
            onClick={() => openLedgerModal(isTeacher ? undefined : currentUser.id)}
            className="text-[11px] font-mono font-bold bg-[#FFE600] px-2.5 py-1 border border-black shadow-[1.5px_1.5px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all"
          >
            Ledger →
          </button>
        </div>

      </div>

      {/* Primary Action Button */}
      <button
        onClick={() => openCreatePostModal(isTeacher ? 'SOLO_SPOTLIGHT' : 'TEAM_PROJECT')}
        className="w-full bg-[#FFE600] text-black font-extrabold text-sm py-3 px-4 border-3 border-black shadow-[4px_4px_0px_0px_#000000] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none active:translate-x-[3px] active:translate-y-[3px] transition-all flex items-center justify-center gap-2"
      >
        <FilePlus className="w-5 h-5 stroke-[2.5]" />
        <span>+ Publish Project Post</span>
      </button>

      {/* Navigation Menu */}
      <div className="bg-white border-3 border-black shadow-[4px_4px_0px_0px_#000000] p-2 space-y-1">
        
        <button
          onClick={() => setActiveView('feed')}
          className={`w-full p-2.5 text-xs font-mono font-bold border-2 transition-all flex items-center gap-2.5 ${
            activeView === 'feed'
              ? 'bg-black text-white border-black shadow-[2px_2px_0px_0px_#000000]'
              : 'border-transparent hover:border-black hover:bg-neutral-50 text-black'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Classroom Feed</span>
        </button>

        {!isTeacher && (
          <button
            onClick={() => setActiveView('student-profile', currentUser.id)}
            className={`w-full p-2.5 text-xs font-mono font-bold border-2 transition-all flex items-center gap-2.5 ${
              activeView === 'student-profile'
                ? 'bg-black text-white border-black shadow-[2px_2px_0px_0px_#000000]'
                : 'border-transparent hover:border-black hover:bg-neutral-50 text-black'
            }`}
          >
            <UserIcon className="w-4 h-4" />
            <span>My Individual Profile</span>
          </button>
        )}

        {!isTeacher && currentUser.teamId && (
          <button
            onClick={() => setActiveView('team-profile', currentUser.teamId)}
            className={`w-full p-2.5 text-xs font-mono font-bold border-2 transition-all flex items-center gap-2.5 ${
              activeView === 'team-profile'
                ? 'bg-black text-white border-black shadow-[2px_2px_0px_0px_#000000]'
                : 'border-transparent hover:border-black hover:bg-neutral-50 text-black'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>My Team Hub</span>
          </button>
        )}

        <button
          onClick={() => setActiveView('leaderboard')}
          className={`w-full p-2.5 text-xs font-mono font-bold border-2 transition-all flex items-center gap-2.5 ${
            activeView === 'leaderboard'
              ? 'bg-black text-white border-black shadow-[2px_2px_0px_0px_#000000]'
              : 'border-transparent hover:border-black hover:bg-neutral-50 text-black'
          }`}
        >
          <Trophy className="w-4 h-4" />
          <span>Classroom Leaderboard</span>
        </button>

      </div>

      {/* Feed Filters Quick Box (When on Feed) */}
      {activeView === 'feed' && (
        <div className="bg-[#FAF7F2] border-2 border-black p-3 shadow-[3px_3px_0px_0px_#000000]">
          <div className="font-mono text-[11px] font-bold uppercase text-neutral-600 mb-2">
            Feed Scope
          </div>
          <div className="space-y-1">
            {[
              { id: 'ALL', label: 'All Feed' },
              { id: 'TEAM_SHOWCASES', label: 'Team Showcases' },
              { id: 'SOLO_SPOTLIGHTS', label: 'Solo Spotlights' },
              { id: 'MY_TEAM', label: 'My Team Only' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setFeedFilter(f.id as any)}
                className={`w-full text-left px-2.5 py-1.5 font-mono text-xs font-bold border transition-all ${
                  feedFilter === f.id
                    ? 'bg-[#FFE600] border-black shadow-[1.5px_1.5px_0px_0px_#000000]'
                    : 'bg-white border-black/30 hover:border-black text-neutral-800'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      )}

    </aside>
  );
};
