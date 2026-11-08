import React, { useState } from 'react';
import { 
  X, 
  Users, 
  UserCheck, 
  Lock, 
  Globe, 
  Plus, 
  Trash2, 
  Sparkles, 
  Image as ImageIcon,
  Video
} from 'lucide-react';
import type { PostType, Visibility } from '../types';
import { useApp } from '../context/AppContext';

export const CreatePostModal: React.FC = () => {
  const { 
    currentUser, 
    allUsers, 
    createPost, 
    isCreatePostModalOpen, 
    closeCreatePostModal, 
    createPostInitialType 
  } = useApp();

  const [postType, setPostType] = useState<PostType>(createPostInitialType || 'TEAM_PROJECT');
  const [visibility, setVisibility] = useState<Visibility>('PUBLIC');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaTitle, setMediaTitle] = useState('');

  // Dynamic Contributions List for Team Projects
  const [contributions, setContributions] = useState<
    { userId: string; roleTag: string; contributionSummary: string }[]
  >([
    {
      userId: currentUser.id,
      roleTag: 'Team Contributor',
      contributionSummary: 'Core architecture and sprint feature integration.',
    },
  ]);

  if (!isCreatePostModalOpen) return null;

  const eligibleStudents = allUsers.filter((u) => u.role === 'STUDENT');

  const handleAddContributionRow = () => {
    // pick next student not already in contributions
    const existingIds = new Set(contributions.map((c) => c.userId));
    const nextStudent = eligibleStudents.find((s) => !existingIds.has(s.id)) || eligibleStudents[0];
    if (nextStudent) {
      setContributions([
        ...contributions,
        {
          userId: nextStudent.id,
          roleTag: 'Specialist Contributor',
          contributionSummary: 'Supported component development and testing.',
        },
      ]);
    }
  };

  const handleRemoveContributionRow = (idx: number) => {
    setContributions(contributions.filter((_, i) => i !== idx));
  };

  const handleContributionChange = (
    idx: number,
    field: 'userId' | 'roleTag' | 'contributionSummary',
    value: string
  ) => {
    setContributions(
      contributions.map((c, i) => (i === idx ? { ...c, [field]: value } : c))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !caption.trim()) return;

    const parsedTags = tagInput
      .split(',')
      .map((t) => t.trim().replace(/^#/, ''))
      .filter((t) => t.length > 0);

    // Build contributions payload
    let resolvedContributions = undefined;
    if (postType === 'TEAM_PROJECT') {
      resolvedContributions = contributions.map((c) => {
        const student = allUsers.find((u) => u.id === c.userId);
        return {
          userId: c.userId,
          userName: student?.name || 'Classmate',
          userAvatar:
            student?.avatar ||
            'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
          roleTag: c.roleTag,
          contributionSummary: c.contributionSummary,
        };
      });
    }

    createPost({
      title: title.trim(),
      caption: caption.trim(),
      postType,
      visibility,
      tags: parsedTags.length > 0 ? parsedTags : ['Classroom', 'SprintUpdate'],
      media: mediaUrl.trim()
        ? {
            type: mediaType,
            url: mediaUrl.trim(),
            title: mediaTitle.trim() || title.trim(),
          }
        : undefined,
      contributions: resolvedContributions,
    });

    closeCreatePostModal();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white border-3 border-black shadow-[8px_8px_0px_0px_#000000] w-full max-w-2xl max-h-[90vh] overflow-y-auto my-8">
        
        {/* Modal Header */}
        <div className="bg-[#FFE600] border-b-3 border-black p-4 flex items-center justify-between sticky top-0 z-10">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 bg-black"></span>
            <h2 className="font-black text-lg text-black uppercase tracking-tight">
              Create New Project Post
            </h2>
          </div>
          <button
            onClick={closeCreatePostModal}
            className="p-1 bg-white border-2 border-black hover:bg-neutral-100 transition-all shadow-[2px_2px_0px_0px_#000000]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
          
          {/* Post Type & Privacy Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            
            {/* Post Type Selector */}
            <div>
              <label className="block font-mono text-xs font-bold text-black uppercase mb-1.5">
                Post Category
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPostType('TEAM_PROJECT')}
                  className={`py-2 px-3 font-mono text-xs font-bold border-2 border-black transition-all flex items-center justify-center gap-1.5 ${
                    postType === 'TEAM_PROJECT'
                      ? 'bg-[#FFE600] shadow-[2px_2px_0px_0px_#000000]'
                      : 'bg-white hover:bg-neutral-100'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Team Project</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPostType('SOLO_SPOTLIGHT')}
                  className={`py-2 px-3 font-mono text-xs font-bold border-2 border-black transition-all flex items-center justify-center gap-1.5 ${
                    postType === 'SOLO_SPOTLIGHT'
                      ? 'bg-[#FB7185] shadow-[2px_2px_0px_0px_#000000]'
                      : 'bg-white hover:bg-neutral-100'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Solo Spotlight</span>
                </button>
              </div>
            </div>

            {/* Visibility Selector */}
            <div>
              <label className="block font-mono text-xs font-bold text-black uppercase mb-1.5">
                Audience Privacy
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setVisibility('PUBLIC')}
                  className={`py-2 px-3 font-mono text-xs font-bold border-2 border-black transition-all flex items-center justify-center gap-1.5 ${
                    visibility === 'PUBLIC'
                      ? 'bg-[#A3E635] shadow-[2px_2px_0px_0px_#000000]'
                      : 'bg-white hover:bg-neutral-100'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Public Classroom</span>
                </button>
                <button
                  type="button"
                  onClick={() => setVisibility('PRIVATE_TEAM')}
                  className={`py-2 px-3 font-mono text-xs font-bold border-2 border-black transition-all flex items-center justify-center gap-1.5 ${
                    visibility === 'PRIVATE_TEAM'
                      ? 'bg-neutral-900 text-[#FFE600] shadow-[2px_2px_0px_0px_#000000]'
                      : 'bg-white hover:bg-neutral-100'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Team & Teacher Only</span>
                </button>
              </div>
            </div>

          </div>

          {/* Title */}
          <div>
            <label className="block font-mono text-xs font-bold text-black uppercase mb-1">
              Project Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. CyberPulse v2.0: Sub-50ms Telemetry Stream"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full text-sm font-bold p-2.5 bg-[#FAF7F2] border-2 border-black shadow-[2px_2px_0px_0px_#000000] focus:outline-none focus:bg-white"
            />
          </div>

          {/* Caption */}
          <div>
            <label className="block font-mono text-xs font-bold text-black uppercase mb-1">
              Sprint Caption & Architecture Summary *
            </label>
            <textarea
              required
              rows={3}
              placeholder="Describe technical challenges solved, benchmarks achieved, or design iterations..."
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="w-full text-sm font-medium p-2.5 bg-[#FAF7F2] border-2 border-black shadow-[2px_2px_0px_0px_#000000] focus:outline-none focus:bg-white resize-y"
            />
          </div>

          {/* Tags */}
          <div>
            <label className="block font-mono text-xs font-bold text-black uppercase mb-1">
              Tags (Comma separated)
            </label>
            <input
              type="text"
              placeholder="Robotics, WebRTC, ROS2, Sprint4, Rust"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              className="w-full text-xs font-mono p-2 bg-[#FAF7F2] border-2 border-black focus:outline-none focus:bg-white"
            />
          </div>

          {/* Media Attachment Options */}
          <div className="p-3 bg-[#FAF7F2] border-2 border-black">
            <label className="block font-mono text-xs font-bold text-black uppercase mb-2 flex items-center justify-between">
              <span>Media Showcase (Optional)</span>
              <span className="font-mono text-[10px] text-neutral-500 font-normal">URL or Unsplash Link</span>
            </label>

            <div className="flex items-center gap-2 mb-2">
              <button
                type="button"
                onClick={() => setMediaType('image')}
                className={`px-3 py-1 font-mono text-xs font-bold border-2 border-black flex items-center gap-1 ${
                  mediaType === 'image' ? 'bg-[#FFE600]' : 'bg-white'
                }`}
              >
                <ImageIcon className="w-3 h-3" /> Image / Screenshot
              </button>
              <button
                type="button"
                onClick={() => setMediaType('video')}
                className={`px-3 py-1 font-mono text-xs font-bold border-2 border-black flex items-center gap-1 ${
                  mediaType === 'video' ? 'bg-[#C084FC]' : 'bg-white'
                }`}
              >
                <Video className="w-3 h-3" /> Video Demo MP4
              </button>
            </div>

            <div className="space-y-2">
              <input
                type="url"
                placeholder={
                  mediaType === 'video'
                    ? 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4'
                    : 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1200'
                }
                value={mediaUrl}
                onChange={(e) => setMediaUrl(e.target.value)}
                className="w-full text-xs font-mono p-2 bg-white border border-black focus:outline-none"
              />
              <input
                type="text"
                placeholder="Media caption / asset title (e.g. Telemetry Overlay Snapshot)"
                value={mediaTitle}
                onChange={(e) => setMediaTitle(e.target.value)}
                className="w-full text-xs p-2 bg-white border border-black focus:outline-none"
              />
            </div>
          </div>

          {/* Dedicated Member Contribution Breakdown Builder (If Team Project) */}
          {postType === 'TEAM_PROJECT' && (
            <div className="p-3 bg-[#FFFDEB] border-2 border-black space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-mono text-xs font-black uppercase text-black flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-black" />
                    Member Contribution Matrix
                  </h4>
                  <p className="text-[11px] font-mono text-neutral-600">
                    Specify which students worked on this sprint and their specific responsibilities.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddContributionRow}
                  className="font-mono text-xs font-bold bg-[#A3E635] text-black px-2.5 py-1 border border-black shadow-[1.5px_1.5px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Member</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {contributions.map((row, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 bg-white border border-black shadow-[2px_2px_0px_0px_#000000] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {/* Student Picker */}
                        <select
                          value={row.userId}
                          onChange={(e) =>
                            handleContributionChange(idx, 'userId', e.target.value)
                          }
                          className="text-xs font-mono font-bold p-1.5 border border-black bg-[#FAF7F2]"
                        >
                          {eligibleStudents.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} ({s.teamName || 'Solo'})
                            </option>
                          ))}
                        </select>

                        {/* Role Tag */}
                        <input
                          type="text"
                          placeholder="Role Tag (e.g. Lead UI / Backend)"
                          value={row.roleTag}
                          onChange={(e) =>
                            handleContributionChange(idx, 'roleTag', e.target.value)
                          }
                          className="text-xs font-mono font-bold p-1.5 border border-black bg-[#FAF7F2]"
                        />
                      </div>

                      {contributions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveContributionRow(idx)}
                          className="p-1.5 text-neutral-500 hover:text-red-600 border border-transparent hover:border-black transition-all"
                          title="Remove member row"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <input
                      type="text"
                      placeholder="Exact contribution summary (e.g. Designed Figma tokens & benchmarked latency)"
                      value={row.contributionSummary}
                      onChange={(e) =>
                        handleContributionChange(idx, 'contributionSummary', e.target.value)
                      }
                      className="w-full text-xs p-1.5 border border-black bg-[#FAF7F2]"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Modal Footer Actions */}
          <div className="pt-3 border-t-2 border-black flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={closeCreatePostModal}
              className="px-4 py-2 font-mono text-xs font-bold border-2 border-black hover:bg-neutral-100 transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 font-mono text-xs font-bold bg-[#FFE600] text-black border-2 border-black shadow-[3px_3px_0px_0px_#000000] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none active:translate-x-[3px] active:translate-y-[3px] transition-all flex items-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" />
              <span>Publish Post Now</span>
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
