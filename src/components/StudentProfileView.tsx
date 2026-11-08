import React, { useState } from 'react';
import { 
  ArrowLeft, 
  Award, 
  Users, 
  Plus, 
  ThumbsUp, 
  Code2, 
  Mail, 
  CheckCircle2, 
  FilePlus 
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PostCard } from './PostCard';

interface StudentProfileViewProps {
  userId: string;
}

export const StudentProfileView: React.FC<StudentProfileViewProps> = ({ userId }) => {
  const { 
    allUsers, 
    posts, 
    currentUser, 
    setActiveView, 
    openAwardPointsModal, 
    openLedgerModal, 
    openCreatePostModal,
    endorseSkill 
  } = useApp();

  const [activeTab, setActiveTab] = useState<'personal' | 'team_contributions' | 'skills'>('personal');

  const student = allUsers.find((u) => u.id === userId) || allUsers[1];
  const isTeacher = currentUser.role === 'TEACHER';
  const isSelf = currentUser.id === student.id;

  // Filter posts
  // 1. Personal posts authored by student
  const personalPosts = posts.filter(
    (p) => p.authorId === student.id && p.postType === 'SOLO_SPOTLIGHT'
  );

  // 2. Team projects contributed to (either authored or listed in contributions)
  const teamProjects = posts.filter(
    (p) =>
      p.postType === 'TEAM_PROJECT' &&
      (p.authorId === student.id || p.contributions?.some((c) => c.userId === student.id))
  );

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      
      {/* Back to Feed button */}
      <button
        onClick={() => setActiveView('feed')}
        className="font-mono text-xs font-bold px-3 py-1.5 bg-white border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center gap-1.5"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Classroom Feed</span>
      </button>

      {/* Main Profile Header Card */}
      <div className="bg-white border-3 border-black shadow-[6px_6px_0px_0px_#000000] overflow-hidden">
        
        {/* Banner */}
        <div className="h-36 sm:h-44 bg-gradient-to-r from-[#FFE600] via-[#A3E635] to-[#38BDF8] border-b-3 border-black relative p-4 flex items-end justify-between">
          <span className="font-mono text-xs font-black bg-black text-white px-2 py-0.5 border border-black shadow-[2px_2px_0px_0px_#FFE600]">
            STUDENT PORTFOLIO
          </span>

          {student.teamName && (
            <button
              onClick={() => student.teamId && setActiveView('team-profile', student.teamId)}
              className="font-mono text-xs font-bold bg-white text-black px-3 py-1 border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:bg-[#FFE600] transition-all flex items-center gap-1"
            >
              <Users className="w-3.5 h-3.5" />
              <span>{student.teamName} Hub →</span>
            </button>
          )}
        </div>

        {/* Profile Info Row */}
        <div className="p-5 sm:p-6 relative">
          
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 -mt-16 sm:-mt-20 mb-4">
            
            {/* Avatar */}
            <div className="relative">
              <img
                src={student.avatar}
                alt={student.name}
                className="w-24 h-24 sm:w-28 sm:h-28 border-3 border-black object-cover bg-white shadow-[4px_4px_0px_0px_#000000]"
              />
            </div>

            {/* Top Right Action Buttons */}
            <div className="flex items-center gap-2 flex-wrap">
              {/* Points Ledger Modal Trigger */}
              <button
                onClick={() => openLedgerModal(student.id)}
                className="font-mono text-xs font-bold px-3 py-2 bg-[#FFE600] text-black border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center gap-1.5"
              >
                <Award className="w-4 h-4" />
                <span>Points Ledger</span>
              </button>

              {/* Award Points Button (If teacher) */}
              {isTeacher && (
                <button
                  onClick={() =>
                    openAwardPointsModal({
                      type: 'STUDENT',
                      id: student.id,
                      name: student.name,
                    })
                  }
                  className="font-mono text-xs font-bold px-3 py-2 bg-[#C084FC] text-black border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>Award Points</span>
                </button>
              )}

              {/* Create Solo Post button */}
              {(isSelf || isTeacher) && (
                <button
                  onClick={() => openCreatePostModal('SOLO_SPOTLIGHT')}
                  className="font-mono text-xs font-bold px-3 py-2 bg-[#A3E635] text-black border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center gap-1.5"
                >
                  <FilePlus className="w-4 h-4" />
                  <span>Create Solo Post</span>
                </button>
              )}
            </div>

          </div>

          {/* Name & Bio */}
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-black text-2xl sm:text-3xl text-black tracking-tight">
                {student.name}
              </h1>
              <span className="font-mono text-xs font-bold bg-neutral-100 text-neutral-700 px-2 py-0.5 border border-black">
                @{student.handle}
              </span>
            </div>

            <p className="font-mono text-sm text-neutral-800 font-bold mt-1">
              {student.headline}
            </p>

            <p className="text-sm text-neutral-700 mt-2 max-w-2xl leading-relaxed">
              {student.bio}
            </p>

            {/* Social / Contact Links */}
            <div className="flex items-center gap-3 mt-3 flex-wrap font-mono text-xs font-bold">
              <span className="flex items-center gap-1 text-neutral-700">
                <Mail className="w-3.5 h-3.5" />
                {student.email}
              </span>
              {student.githubUrl && (
                <a
                  href={student.githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 text-black hover:underline"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  github.com/{student.handle}
                </a>
              )}
            </div>
          </div>

          {/* Bold Score Counter Banner */}
          <div className="mt-5 p-3.5 bg-[#FAF7F2] border-2 border-black flex items-center justify-between flex-wrap gap-3">
            <div>
              <span className="font-mono text-xs font-bold uppercase text-neutral-600 block">
                Total Individual Points
              </span>
              <div className="font-mono text-2xl font-black text-black flex items-center gap-1.5">
                <Award className="w-6 h-6 text-purple-700" />
                <span>{student.points}</span>
                <span className="text-sm font-normal text-neutral-600">pts</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold bg-[#FFE600] px-2 py-1 border border-black shadow-[1.5px_1.5px_0px_0px_#000000]">
                {personalPosts.length} Solo Spotlights
              </span>
              <span className="font-mono text-xs font-bold bg-[#A3E635] px-2 py-1 border border-black shadow-[1.5px_1.5px_0px_0px_#000000]">
                {teamProjects.length} Team Sprints
              </span>
            </div>
          </div>

        </div>

        {/* Profile Tabs */}
        <div className="border-t-3 border-black bg-[#FAF7F2] px-4 flex items-center gap-2 overflow-x-auto">
          {[
            { id: 'personal', label: `Personal Posts (${personalPosts.length})` },
            { id: 'team_contributions', label: `Team Projects Contributed To (${teamProjects.length})` },
            { id: 'skills', label: `Skill Endorsements (${student.skills.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`py-3 px-3.5 font-mono text-xs font-bold border-b-3 transition-all whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-black bg-white text-black shadow-[0px_2px_0px_0px_#FFE600]'
                  : 'border-transparent text-neutral-600 hover:text-black'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

      </div>

      {/* Tab Contents */}
      <div>
        {activeTab === 'personal' && (
          <div className="space-y-4">
            {personalPosts.length === 0 ? (
              <div className="p-8 text-center bg-white border-2 border-black font-mono text-xs text-neutral-600">
                No solo spotlights published yet.
              </div>
            ) : (
              personalPosts.map((post) => <PostCard key={post.id} post={post} />)
            )}
          </div>
        )}

        {activeTab === 'team_contributions' && (
          <div className="space-y-4">
            {teamProjects.length === 0 ? (
              <div className="p-8 text-center bg-white border-2 border-black font-mono text-xs text-neutral-600">
                No team project contributions recorded yet.
              </div>
            ) : (
              teamProjects.map((post) => <PostCard key={post.id} post={post} />)
            )}
          </div>
        )}

        {activeTab === 'skills' && (
          <div className="bg-white border-3 border-black shadow-[4px_4px_0px_0px_#000000] p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4 pb-2 border-b-2 border-black">
              <div>
                <h3 className="font-mono text-sm font-black uppercase text-black">
                  Verified Technical Skills & Peer Endorsements
                </h3>
                <p className="text-xs font-mono text-neutral-600">
                  Peers and faculty can validate competency on individual proficiencies.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {student.skills.map((skill) => (
                <div
                  key={skill.name}
                  className="p-3 bg-[#FAF7F2] border-2 border-black shadow-[2px_2px_0px_0px_#000000] flex items-center justify-between hover:translate-x-[1px] hover:translate-y-[1px] transition-all"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-green-700" />
                    <div>
                      <span className="font-extrabold text-sm text-black block">
                        {skill.name}
                      </span>
                      <span className="font-mono text-[11px] text-neutral-600">
                        {skill.endorsements} endorsements
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => endorseSkill(student.id, skill.name)}
                    className="px-2.5 py-1 font-mono text-xs font-bold bg-[#A3E635] text-black border border-black shadow-[1.5px_1.5px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center gap-1"
                  >
                    <ThumbsUp className="w-3 h-3" />
                    <span>+ Endorse</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

    </div>
  );
};
