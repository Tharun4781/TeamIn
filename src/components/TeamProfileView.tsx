import React, { useState } from 'react';
import { 
  ArrowLeft, 
  Users, 
  Award, 
  ChevronRight, 
  FilePlus 
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PostCard } from './PostCard';

interface TeamProfileViewProps {
  teamId: string;
}

export const TeamProfileView: React.FC<TeamProfileViewProps> = ({ teamId }) => {
  const { 
    teams, 
    allUsers, 
    posts, 
    currentUser, 
    setActiveView, 
    openAwardPointsModal, 
    openCreatePostModal 
  } = useApp();

  const [activeTab, setActiveTab] = useState<'all' | 'public' | 'private'>('all');

  const team = teams.find((t) => t.id === teamId) || teams[0];
  const isTeacher = currentUser.role === 'TEACHER';
  const isTeamMember = currentUser.teamId === team.id;

  // Find all posts belonging to this team
  const teamPosts = posts.filter((p) => p.teamId === team.id);

  // Filter posts based on privacy & active tab
  const accessiblePosts = teamPosts.filter((p) => {
    if (activeTab === 'public' && p.visibility !== 'PUBLIC') return false;
    if (activeTab === 'private' && p.visibility !== 'PRIVATE_TEAM') return false;
    return true;
  });

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      
      {/* Back Button */}
      <button
        onClick={() => setActiveView('feed')}
        className="font-mono text-xs font-bold px-3 py-1.5 bg-white border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center gap-1.5"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Classroom Feed</span>
      </button>

      {/* Team Header Card */}
      <div className="bg-white border-3 border-black shadow-[6px_6px_0px_0px_#000000] overflow-hidden">
        
        {/* Banner */}
        <div className="h-40 sm:h-52 relative border-b-3 border-black overflow-hidden bg-neutral-900">
          <img
            src={team.banner}
            alt={team.name}
            className="w-full h-full object-cover opacity-80"
          />
          <div className="absolute top-3 left-3">
            <span className="font-mono text-xs font-black bg-[#FFE600] text-black px-2.5 py-1 border-2 border-black shadow-[2px_2px_0px_0px_#000000]">
              TEAM PROJECT HUB
            </span>
          </div>
        </div>

        {/* Team Details */}
        <div className="p-5 sm:p-6 relative">
          
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 -mt-16 sm:-mt-20 mb-4">
            <div className="relative">
              <img
                src={team.avatar}
                alt={team.name}
                className="w-24 h-24 sm:w-28 sm:h-28 border-3 border-black object-cover bg-white shadow-[4px_4px_0px_0px_#000000]"
              />
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 flex-wrap">
              {isTeacher && (
                <button
                  onClick={() =>
                    openAwardPointsModal({
                      type: 'TEAM',
                      id: team.id,
                      name: team.name,
                    })
                  }
                  className="font-mono text-xs font-bold px-3.5 py-2 bg-[#C084FC] text-black border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center gap-1.5"
                >
                  <Award className="w-4 h-4" />
                  <span>Award Team Points</span>
                </button>
              )}

              {(isTeamMember || isTeacher) && (
                <button
                  onClick={() => openCreatePostModal('TEAM_PROJECT')}
                  className="font-mono text-xs font-bold px-3.5 py-2 bg-[#FFE600] text-black border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center gap-1.5"
                >
                  <FilePlus className="w-4 h-4" />
                  <span>+ New Team Sprint Post</span>
                </button>
              )}
            </div>
          </div>

          {/* Titles & Motto */}
          <div>
            <h1 className="font-black text-2xl sm:text-3xl text-black tracking-tight">
              {team.name}
            </h1>
            <p className="font-mono text-sm font-bold text-neutral-800 mt-1">
              "{team.motto}"
            </p>

            {/* Tech Tags */}
            <div className="flex items-center gap-1.5 mt-3 flex-wrap">
              {team.tags.map((tag) => (
                <span
                  key={tag}
                  className="font-mono text-xs font-bold bg-[#FAF7F2] text-black px-2 py-0.5 border border-black shadow-[1px_1px_0px_0px_#000000]"
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>

          {/* Shared Team Points Counter */}
          <div className="mt-5 p-4 bg-[#FAF7F2] border-2 border-black flex items-center justify-between flex-wrap gap-3">
            <div>
              <span className="font-mono text-xs font-bold uppercase text-neutral-600 block">
                Aggregated Team Points
              </span>
              <div className="font-mono text-2xl font-black text-black flex items-center gap-1.5">
                <Award className="w-6 h-6 text-purple-700" />
                <span>{team.points}</span>
                <span className="text-sm font-normal text-neutral-600">pts</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold bg-[#A3E635] px-2.5 py-1 border border-black">
                {team.members.length} Enrolled Members
              </span>
              <span className="font-mono text-xs font-bold bg-[#FFE600] px-2.5 py-1 border border-black">
                {teamPosts.length} Sprints Logged
              </span>
            </div>
          </div>

        </div>

      </div>

      {/* Member Roster Grid */}
      <div className="bg-white border-3 border-black shadow-[4px_4px_0px_0px_#000000] p-5">
        <div className="flex items-center justify-between pb-3 border-b-2 border-black mb-4">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-black" />
            <h3 className="font-mono text-sm font-black uppercase text-black">
              Team Member Roster & Assigned Roles
            </h3>
          </div>
          <span className="font-mono text-xs font-bold text-neutral-600">
            Click student to view profile
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {team.members.map((member) => {
            const student = allUsers.find((u) => u.id === member.userId);
            if (!student) return null;
            return (
              <div
                key={member.userId}
                onClick={() => setActiveView('student-profile', student.id)}
                className="p-3 bg-[#FAF7F2] border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all cursor-pointer flex items-center justify-between"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={student.avatar}
                    alt={student.name}
                    className="w-10 h-10 border border-black object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <span className="font-extrabold text-sm text-black truncate block leading-tight">
                      {student.name}
                    </span>
                    <span className="font-mono text-[10px] font-bold text-neutral-600 truncate block">
                      {member.roleTag}
                    </span>
                    <span className="font-mono text-[10px] font-bold bg-[#FFE600] px-1 border border-black inline-block mt-1">
                      {student.points} pts
                    </span>
                  </div>
                </div>

                <ChevronRight className="w-4 h-4 text-neutral-500 shrink-0" />
              </div>
            );
          })}
        </div>
      </div>

      {/* Team Posts Archive with Filter Tabs */}
      <div className="space-y-4">
        <div className="bg-white border-2 border-black p-3 flex items-center justify-between flex-wrap gap-2">
          <h3 className="font-mono text-sm font-black uppercase text-black flex items-center gap-2">
            <span>Team Project Feed & Sprint Archive ({accessiblePosts.length})</span>
          </h3>

          <div className="flex items-center gap-1.5">
            {[
              { id: 'all', label: 'All Sprints' },
              { id: 'public', label: 'Public Only' },
              { id: 'private', label: 'Confidential / Private' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-2.5 py-1 font-mono text-xs font-bold border transition-all ${
                  activeTab === tab.id
                    ? 'bg-black text-white border-black shadow-[1.5px_1.5px_0px_0px_#000000]'
                    : 'bg-white border-black hover:bg-neutral-100 text-black'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {accessiblePosts.length === 0 ? (
          <div className="p-8 text-center bg-white border-2 border-black font-mono text-xs text-neutral-600">
            No sprint project posts found matching this filter.
          </div>
        ) : (
          accessiblePosts.map((post) => <PostCard key={post.id} post={post} />)
        )}
      </div>

    </div>
  );
};
