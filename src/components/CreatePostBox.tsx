import React from 'react';
import { Users, UserCheck, Video, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const CreatePostBox: React.FC = () => {
  const { currentUser, openCreatePostModal } = useApp();
  const isTeacher = currentUser.role === 'TEACHER';

  return (
    <div className="bg-white border-3 border-black shadow-[5px_5px_0px_0px_#000000] p-4 mb-6">
      
      {/* Top Input Trigger */}
      <div className="flex items-center gap-3">
        <img
          src={currentUser.avatar}
          alt={currentUser.name}
          className="w-10 h-10 border-2 border-black object-cover shrink-0"
        />
        <button
          onClick={() => openCreatePostModal(isTeacher ? 'SOLO_SPOTLIGHT' : 'TEAM_PROJECT')}
          className="flex-1 text-left px-4 py-2.5 bg-[#FAF7F2] border-2 border-black font-medium text-xs sm:text-sm text-neutral-600 hover:bg-[#FFFDEB] hover:text-black transition-all cursor-pointer shadow-[2px_2px_0px_0px_#000000]"
        >
          {isTeacher
            ? "Post classroom announcement, design sprint brief, or solo lab notes..."
            : `What did ${currentUser.teamName || 'you'} ship in this sprint? Share demo or code...`}
        </button>
      </div>

      {/* Quick Action Category Buttons */}
      <div className="flex items-center justify-between flex-wrap gap-2 mt-3 pt-3 border-t-2 border-black">
        
        <div className="flex items-center gap-2 flex-wrap">
          {!isTeacher && (
            <button
              onClick={() => openCreatePostModal('TEAM_PROJECT')}
              className="px-2.5 py-1 text-xs font-mono font-bold bg-[#FFE600] border border-black shadow-[1.5px_1.5px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center gap-1.5"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Team Showcase</span>
            </button>
          )}

          <button
            onClick={() => openCreatePostModal('SOLO_SPOTLIGHT')}
            className="px-2.5 py-1 text-xs font-mono font-bold bg-[#FB7185] text-black border border-black shadow-[1.5px_1.5px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center gap-1.5"
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Solo Spotlight</span>
          </button>

          <button
            onClick={() => openCreatePostModal('TEAM_PROJECT')}
            className="px-2.5 py-1 text-xs font-mono font-bold bg-[#A3E635] text-black border border-black shadow-[1.5px_1.5px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center gap-1.5"
          >
            <Video className="w-3.5 h-3.5" />
            <span>Video Demo</span>
          </button>
        </div>

        <button
          onClick={() => openCreatePostModal()}
          className="text-xs font-mono font-black text-purple-900 flex items-center gap-1 hover:underline"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Add Member Breakdown</span>
        </button>

      </div>

    </div>
  );
};
