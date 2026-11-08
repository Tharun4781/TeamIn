import React, { useState } from 'react';
import { 
  Star, 
  MessageSquare, 
  Share2, 
  Bookmark, 
  Lock, 
  Globe, 
  Users, 
  UserCheck, 
  Award, 
  ThumbsUp, 
  Mic, 
  Video, 
  Image as ImageIcon, 
  Send, 
  CheckCircle2, 
  ChevronRight, 
  ShieldCheck 
} from 'lucide-react';
import type { Post, CommentAttachment } from '../types';
import { useApp } from '../context/AppContext';
import { VideoPlayerMock } from './VideoPlayerMock';
import { AudioPlayerMock } from './AudioPlayerMock';

interface PostCardProps {
  post: Post;
}

export const PostCard: React.FC<PostCardProps> = ({ post }) => {
  const { 
    currentUser, 
    ratePost, 
    submitTeacherEvaluation, 
    addComment, 
    upvoteComment, 
    toggleBookmark, 
    sharePost, 
    setActiveView,
    openAwardPointsModal 
  } = useApp();

  // Tab: Overview vs Member Contributions
  const [activeTab, setActiveTab] = useState<'overview' | 'contributions'>('overview');

  // Rating widget state
  const [selectedScore, setSelectedScore] = useState<number>(8);
  const [isRatingOpen, setIsRatingOpen] = useState(false);

  // Teacher Evaluation Modal inside post
  const [isTeacherEvalOpen, setIsTeacherEvalOpen] = useState(false);
  const [teacherEvalScore, setTeacherEvalScore] = useState<number>(
    post.teacherEvaluation?.score || 9.5
  );
  const [teacherEvalFeedback, setTeacherEvalFeedback] = useState<string>(
    post.teacherEvaluation?.feedback || ''
  );

  // Comment section state
  const [isCommentsOpen, setIsCommentsOpen] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [attachmentType, setAttachmentType] = useState<'none' | 'audio' | 'video' | 'image'>('none');
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [audioRecordDuration, setAudioRecordDuration] = useState(0);

  // Privacy Check:
  // Is this private and user is a student who DOES NOT belong to this team?
  const isPrivate = post.visibility === 'PRIVATE_TEAM';
  const isTeacher = currentUser.role === 'TEACHER';
  const isTeamMember = currentUser.teamId && currentUser.teamId === post.teamId;
  const hasAccess = !isPrivate || isTeacher || isTeamMember;

  // Rating aggregate calculation
  const totalVotes = post.ratings.length;
  const avgRating = totalVotes > 0
    ? (post.ratings.reduce((acc, r) => acc + r.score, 0) / totalVotes).toFixed(1)
    : '0.0';

  const userVote = post.ratings.find((r) => r.userId === currentUser.id);
  const isBookmarked = post.bookmarkedBy.includes(currentUser.id);

  // Handle Audio record simulation
  const handleToggleVoiceRecorder = () => {
    if (attachmentType === 'audio') {
      setAttachmentType('none');
      setIsRecordingAudio(false);
    } else {
      setAttachmentType('audio');
      setIsRecordingAudio(true);
      setAudioRecordDuration(0);
      const timer = setInterval(() => {
        setAudioRecordDuration((prev) => {
          if (prev >= 15) {
            clearInterval(timer);
            setIsRecordingAudio(false);
            return prev;
          }
          return prev + 1;
        });
      }, 1000);
    }
  };

  const handlePostComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() && attachmentType === 'none') return;

    let attachment: CommentAttachment | undefined = undefined;
    if (attachmentType === 'audio') {
      attachment = {
        type: 'audio',
        url: 'voice-note.mp3',
        duration: `0:${audioRecordDuration < 10 ? '0' : ''}${audioRecordDuration || 18}`,
        name: `${currentUser.name}_Voice_Critique.wav`,
      };
    } else if (attachmentType === 'video') {
      attachment = {
        type: 'video',
        url: 'video-note.mp4',
        duration: '0:35',
        name: `${currentUser.name}_Loom_Walkthrough.mp4`,
      };
    } else if (attachmentType === 'image') {
      attachment = {
        type: 'image',
        url: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800&auto=format&fit=crop&q=80',
        name: 'Benchmark_Diagram_Evidence.png',
      };
    }

    addComment(post.id, commentText.trim(), attachment);
    setCommentText('');
    setAttachmentType('none');
    setIsRecordingAudio(false);
  };

  const handleTeacherSubmitEval = (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacherEvalFeedback.trim()) return;
    submitTeacherEvaluation(post.id, teacherEvalScore, teacherEvalFeedback.trim());
    setIsTeacherEvalOpen(false);
  };

  // If user doesn't have access to this private post:
  if (!hasAccess) {
    return (
      <div 
        id={`post-${post.id}`}
        className="bg-neutral-100 border-3 border-black p-6 shadow-[4px_4px_0px_0px_#000000] my-6 text-center"
      >
        <div className="w-12 h-12 bg-[#FB7185] border-2 border-black flex items-center justify-center mx-auto mb-3 shadow-[2px_2px_0px_0px_#000000]">
          <Lock className="w-6 h-6 text-black stroke-[2.5]" />
        </div>
        <div className="font-mono text-xs font-bold uppercase bg-black text-[#FFE600] inline-block px-2 py-0.5 border border-black mb-2">
          Private Team Project Post
        </div>
        <h3 className="font-extrabold text-lg text-black mb-1">
          Restricted to {post.teamName || 'Assigned Team'} & Instructor
        </h3>
        <p className="text-xs text-neutral-600 max-w-md mx-auto mb-4 font-mono">
          This sprint submission contains confidential proprietary research and is only visible to registered {post.teamName} members and Prof. Sharma.
        </p>
        <div className="flex items-center justify-center gap-2">
          <span className="text-[11px] font-mono font-bold bg-neutral-200 px-2 py-1 border border-black">
            Your Team: {currentUser.teamName || 'None'}
          </span>
          <button
            onClick={() => setActiveView('feed')}
            className="text-xs font-mono font-bold bg-[#FFE600] px-3 py-1 border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all"
          >
            Back to Feed
          </button>
        </div>
      </div>
    );
  }

  return (
    <article
      id={`post-${post.id}`}
      className="bg-white border-3 border-black shadow-[5px_5px_0px_0px_#000000] my-6 transition-all hover:shadow-[7px_7px_0px_0px_#000000]"
    >
      {/* 1. Header Area */}
      <div className="p-4 sm:p-5 border-b-3 border-black bg-[#FFFDEB]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          
          {/* Author Info */}
          <div className="flex items-start gap-3">
            <button
              onClick={() => setActiveView('student-profile', post.authorId)}
              className="relative group focus:outline-none"
            >
              <img
                src={post.authorAvatar}
                alt={post.authorName}
                className="w-12 h-12 border-2 border-black object-cover group-hover:scale-105 transition-all shadow-[2px_2px_0px_0px_#000000]"
              />
              {post.authorRole === 'TEACHER' && (
                <span className="absolute -bottom-1 -right-1 bg-[#C084FC] border border-black p-0.5">
                  <ShieldCheck className="w-3 h-3 text-black stroke-[3]" />
                </span>
              )}
            </button>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={() => setActiveView('student-profile', post.authorId)}
                  className="font-extrabold text-base text-black hover:underline text-left leading-tight"
                >
                  {post.authorName}
                </button>

                {post.teamName && (
                  <button
                    onClick={() => post.teamId && setActiveView('team-profile', post.teamId)}
                    className="font-mono text-xs font-bold px-2 py-0.5 bg-[#A3E635] text-black border border-black shadow-[1.5px_1.5px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center gap-1"
                  >
                    <Users className="w-3 h-3" />
                    {post.teamName}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 mt-0.5 text-xs font-mono text-neutral-600">
                <span>@{post.authorHandle}</span>
                <span>•</span>
                <span>{post.timestamp}</span>
              </div>
            </div>
          </div>

          {/* Badges: Visibility Pill + Post Type Pill */}
          <div className="flex items-center gap-2 flex-wrap self-start sm:self-center">
            {post.postType === 'TEAM_PROJECT' ? (
              <span className="font-mono text-xs font-bold bg-[#FFE600] text-black px-2.5 py-1 border-2 border-black shadow-[2px_2px_0px_0px_#000000] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 stroke-[2.5]" />
                Team Project
              </span>
            ) : (
              <span className="font-mono text-xs font-bold bg-[#FB7185] text-black px-2.5 py-1 border-2 border-black shadow-[2px_2px_0px_0px_#000000] flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                Solo Spotlight
              </span>
            )}

            {isPrivate ? (
              <span className="font-mono text-xs font-bold bg-neutral-900 text-[#FFE600] px-2 py-1 border-2 border-black shadow-[2px_2px_0px_0px_#000000] flex items-center gap-1">
                <Lock className="w-3 h-3 stroke-[2.5]" />
                Private: Team & Teacher
              </span>
            ) : (
              <span className="font-mono text-xs font-bold bg-white text-black px-2 py-1 border-2 border-black shadow-[2px_2px_0px_0px_#000000] flex items-center gap-1">
                <Globe className="w-3 h-3 stroke-[2.5]" />
                Public Classroom
              </span>
            )}
          </div>

        </div>

        {/* Tab Switcher on Team Posts: Overview vs Member Contributions */}
        {post.postType === 'TEAM_PROJECT' && post.contributions && post.contributions.length > 0 && (
          <div className="flex items-center gap-2 mt-4 pt-3 border-t-2 border-black">
            <button
              onClick={() => setActiveTab('overview')}
              className={`px-3 py-1 font-mono text-xs font-bold border-2 border-black transition-all ${
                activeTab === 'overview'
                  ? 'bg-black text-white shadow-[2px_2px_0px_0px_#000000]'
                  : 'bg-white text-black hover:bg-neutral-100 shadow-[2px_2px_0px_0px_#000000]'
              }`}
            >
              Overview & Media
            </button>
            <button
              onClick={() => setActiveTab('contributions')}
              className={`px-3 py-1 font-mono text-xs font-bold border-2 border-black transition-all flex items-center gap-1.5 ${
                activeTab === 'contributions'
                  ? 'bg-[#FFE600] text-black shadow-[2px_2px_0px_0px_#000000]'
                  : 'bg-white text-black hover:bg-neutral-100 shadow-[2px_2px_0px_0px_#000000]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Member Contributions ({post.contributions.length})
            </button>
          </div>
        )}
      </div>

      {/* 2. Content & Media Area */}
      <div className="p-4 sm:p-6">
        
        {/* If Overview Tab Active */}
        {activeTab === 'overview' ? (
          <div>
            {/* Title */}
            <h2 className="font-black text-xl sm:text-2xl text-black tracking-tight mb-3">
              {post.title}
            </h2>

            {/* Caption */}
            <p className="text-sm sm:text-base text-neutral-800 leading-relaxed font-normal mb-4 whitespace-pre-line">
              {post.caption}
            </p>

            {/* Tags */}
            {post.tags && post.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-5">
                {post.tags.map((tag, idx) => (
                  <span
                    key={idx}
                    className="font-mono text-xs font-bold bg-[#FAF7F2] text-black px-2 py-0.5 border border-black shadow-[1.5px_1.5px_0px_0px_#000000]"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {/* Media Showcase */}
            {post.media && (
              <div className="my-4">
                {post.media.type === 'video' ? (
                  <VideoPlayerMock
                    url={post.media.url}
                    thumbnail={post.media.thumbnail}
                    title={post.media.title}
                  />
                ) : (
                  <div className="border-3 border-black overflow-hidden shadow-[4px_4px_0px_0px_#000000] relative">
                    <img
                      src={post.media.url}
                      alt={post.media.title || post.title}
                      className="w-full max-h-[460px] object-cover bg-neutral-100"
                    />
                    {post.media.title && (
                      <div className="bg-[#FAF7F2] text-black px-3 py-2 border-t-2 border-black font-mono text-xs font-bold flex items-center justify-between">
                        <span>{post.media.title}</span>
                        <span className="bg-[#FFE600] px-1.5 py-0.5 border border-black text-[10px]">
                          Artifact / Asset
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          /* Dedicated Member Contribution Breakdown Grid */
          <div>
            <div className="bg-[#FFFDEB] border-2 border-black p-3 mb-4 flex items-center justify-between">
              <div>
                <h4 className="font-black text-sm text-black flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-black" />
                  Sprint Contribution Matrix
                </h4>
                <p className="text-xs font-mono text-neutral-600">
                  Individual responsibility breakdown verified by Team Lead.
                </p>
              </div>
              {isTeacher && (
                <span className="font-mono text-[11px] font-bold bg-[#C084FC] text-black px-2 py-1 border border-black shadow-[1.5px_1.5px_0px_0px_#000000]">
                  Instructor Grading Mode
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {post.contributions?.map((member) => (
                <div
                  key={member.userId}
                  className="bg-white border-2 border-black p-3.5 shadow-[3px_3px_0px_0px_#000000] flex flex-col justify-between hover:translate-x-[1px] hover:translate-y-[1px] transition-all"
                >
                  <div>
                    <div className="flex items-center gap-2.5 mb-2">
                      <img
                        src={member.userAvatar}
                        alt={member.userName}
                        className="w-9 h-9 border border-black object-cover"
                      />
                      <div>
                        <button
                          onClick={() => setActiveView('student-profile', member.userId)}
                          className="font-extrabold text-sm text-black hover:underline text-left leading-tight"
                        >
                          {member.userName}
                        </button>
                        <span className="inline-block font-mono text-[10px] font-bold bg-[#A3E635] px-1.5 py-0.2 border border-black mt-0.5">
                          {member.roleTag}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-neutral-700 leading-normal font-medium bg-[#FAF7F2] p-2 border border-black">
                      "{member.contributionSummary}"
                    </p>
                  </div>

                  <div className="mt-3 pt-2 border-t border-black/30 flex items-center justify-between">
                    <button
                      onClick={() => setActiveView('student-profile', member.userId)}
                      className="text-[11px] font-mono font-bold text-black hover:underline flex items-center gap-1"
                    >
                      Profile <ChevronRight className="w-3 h-3" />
                    </button>

                    {isTeacher && (
                      <button
                        onClick={() =>
                          openAwardPointsModal({
                            type: 'STUDENT',
                            id: member.userId,
                            name: member.userName,
                          })
                        }
                        className="text-[10px] font-mono font-bold bg-[#C084FC] px-2 py-1 border border-black shadow-[1.5px_1.5px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all"
                      >
                        + Award Points
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 3. Dedicated Teacher Score Box Callout */}
        {post.teacherEvaluation && (
          <div className="mt-5 bg-[#F5EEFB] border-3 border-[#9333EA] p-4 shadow-[4px_4px_0px_0px_#9333EA]">
            <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
              <div className="flex items-center gap-2">
                <span className="bg-[#9333EA] text-white p-1 border border-black">
                  <ShieldCheck className="w-4 h-4 stroke-[3]" />
                </span>
                <span className="font-black text-sm text-[#581C87] uppercase tracking-wide">
                  Teacher Evaluation ({post.teacherEvaluation.teacherName})
                </span>
                <span className="text-[11px] font-mono font-bold text-neutral-500">
                  {post.teacherEvaluation.evaluatedAt}
                </span>
              </div>

              <div className="font-mono text-sm font-black bg-[#FFE600] text-black px-2.5 py-0.5 border-2 border-black shadow-[2px_2px_0px_0px_#000000]">
                ★ {post.teacherEvaluation.score} / 10
              </div>
            </div>

            <p className="text-sm font-medium text-black leading-relaxed italic bg-white/70 p-2.5 border border-[#9333EA]">
              "{post.teacherEvaluation.feedback}"
            </p>

            {isTeacher && (
              <div className="mt-2 text-right">
                <button
                  onClick={() => setIsTeacherEvalOpen(!isTeacherEvalOpen)}
                  className="font-mono text-xs font-bold text-purple-900 underline hover:text-black"
                >
                  Edit Evaluation
                </button>
              </div>
            )}
          </div>
        )}

        {/* If Teacher has not voted or wants to edit, and is in Teacher mode */}
        {isTeacher && (!post.teacherEvaluation || isTeacherEvalOpen) && (
          <div className="mt-4 p-4 bg-[#FFFDEB] border-2 border-black shadow-[3px_3px_0px_0px_#000000]">
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-xs font-bold uppercase text-black flex items-center gap-1.5">
                <Award className="w-4 h-4 text-purple-700" />
                Submit Official Instructor Evaluation
              </span>
              {post.teacherEvaluation && (
                <button
                  onClick={() => setIsTeacherEvalOpen(false)}
                  className="text-xs font-mono font-bold underline"
                >
                  Cancel
                </button>
              )}
            </div>

            <form onSubmit={handleTeacherSubmitEval} className="space-y-3">
              <div className="flex items-center gap-3">
                <label className="font-mono text-xs font-bold">Grade (1-10):</label>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  max="10"
                  value={teacherEvalScore}
                  onChange={(e) => setTeacherEvalScore(Number(e.target.value))}
                  className="w-20 px-2 py-1 font-mono text-sm font-bold border-2 border-black bg-white"
                />
              </div>

              <textarea
                placeholder="Write specific architectural critique, security findings, or praise..."
                value={teacherEvalFeedback}
                onChange={(e) => setTeacherEvalFeedback(e.target.value)}
                rows={2}
                className="w-full text-xs font-medium p-2 border-2 border-black bg-white focus:outline-none"
              />

              <button
                type="submit"
                className="font-mono text-xs font-bold px-3 py-1.5 bg-[#C084FC] text-black border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all"
              >
                Publish Instructor Score
              </button>
            </form>
          </div>
        )}

        {/* 4. Rating & Support Widget (1-10 Scale) */}
        <div className="mt-5 p-3.5 bg-[#FAF7F2] border-2 border-black flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          
          {/* Aggregate Rating Display */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 bg-[#FFE600] px-2.5 py-1 border-2 border-black shadow-[2px_2px_0px_0px_#000000]">
              <Star className="w-4 h-4 fill-black stroke-black" />
              <span className="font-mono text-sm font-black text-black">
                {avgRating} / 10
              </span>
            </div>
            <div className="font-mono text-xs font-bold text-neutral-600">
              ({totalVotes} peer {totalVotes === 1 ? 'vote' : 'votes'})
            </div>
          </div>

          {/* Interactive 1-10 Rating Strip Toggle */}
          <div className="flex items-center gap-2">
            {userVote ? (
              <div className="font-mono text-xs font-bold bg-[#A3E635] px-2.5 py-1 border-2 border-black shadow-[2px_2px_0px_0px_#000000] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 stroke-[2.5]" />
                You Voted: {userVote.score}/10
              </div>
            ) : null}

            <button
              onClick={() => setIsRatingOpen(!isRatingOpen)}
              className="font-mono text-xs font-bold px-3 py-1.5 bg-white hover:bg-[#FFE600] border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center gap-1.5"
            >
              <Star className="w-3.5 h-3.5" />
              {userVote ? 'Change Vote' : 'Rate Project (1–10)'}
            </button>
          </div>

        </div>

        {/* Expanded 1-10 Slider / Button Strip */}
        {isRatingOpen && (
          <div className="mt-2 p-3 bg-white border-2 border-black shadow-[3px_3px_0px_0px_#000000]">
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-xs font-bold uppercase text-neutral-700">
                Cast Your Evaluation (1 = Needs Major Revision, 10 = Exceptional):
              </span>
              <span className="font-mono text-xs font-black bg-[#FFE600] px-2 py-0.5 border border-black">
                {selectedScore} / 10
              </span>
            </div>

            {/* Quick 1 to 10 Button Strip */}
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-1 mb-3">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setSelectedScore(num)}
                  className={`py-1.5 font-mono text-xs font-bold border-2 border-black transition-all ${
                    selectedScore === num
                      ? 'bg-black text-[#FFE600] shadow-[2px_2px_0px_0px_#FFE600]'
                      : 'bg-neutral-100 hover:bg-[#FFE600] text-black'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setIsRatingOpen(false)}
                className="px-3 py-1 font-mono text-xs font-bold border border-black hover:bg-neutral-100"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  ratePost(post.id, selectedScore);
                  setIsRatingOpen(false);
                }}
                className="px-4 py-1 font-mono text-xs font-bold bg-[#A3E635] text-black border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all"
              >
                Submit Score
              </button>
            </div>
          </div>
        )}

      </div>

      {/* 5. LinkedIn-Style Engagement Bar */}
      <div className="px-4 sm:px-6 py-2.5 border-t-3 border-black bg-white flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2">
          
          {/* Support / Rate Quick Button */}
          <button
            onClick={() => setIsRatingOpen(!isRatingOpen)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-bold bg-white hover:bg-[#FFE600] border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none transition-all"
          >
            <ThumbsUp className="w-3.5 h-3.5" />
            <span>Support ({post.likesCount})</span>
          </button>

          {/* Comment Toggle */}
          <button
            onClick={() => setIsCommentsOpen(!isCommentsOpen)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-bold bg-white hover:bg-[#A3E635] border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none transition-all"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Critiques ({post.comments.length})</span>
          </button>

          {/* Share */}
          <button
            onClick={() => sharePost(post.id)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-bold bg-white hover:bg-[#FB7185] border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none transition-all"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Share</span>
          </button>
        </div>

        {/* Bookmark */}
        <button
          onClick={() => toggleBookmark(post.id)}
          className={`p-1.5 border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none transition-all ${
            isBookmarked ? 'bg-[#FFE600]' : 'bg-white hover:bg-neutral-100'
          }`}
          title="Save to bookmarks"
        >
          <Bookmark className="w-4 h-4" />
        </button>
      </div>

      {/* 6. Multi-Modal Comment Section */}
      {isCommentsOpen && (
        <div className="border-t-3 border-black bg-[#FAF7F2] p-4 sm:p-6">
          
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <h4 className="font-mono text-xs font-extrabold uppercase text-black tracking-wider flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-black" />
              Multi-Modal Discussion & Feedback ({post.comments.length})
            </h4>
            <span className="font-mono text-[10px] text-neutral-500 font-bold">
              Instructor critiques automatically pinned
            </span>
          </div>

          {/* Pinned Teacher Comments first, then Peer comments */}
          <div className="space-y-3 mb-6">
            {post.comments.map((comment) => (
              <div
                key={comment.id}
                className={`p-3.5 border-2 border-black transition-all ${
                  comment.isTeacherPinned
                    ? 'bg-[#F5EEFB] border-[#9333EA] shadow-[3px_3px_0px_0px_#9333EA]'
                    : 'bg-white shadow-[2px_2px_0px_0px_#000000]'
                }`}
              >
                {/* Comment Header */}
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <img
                      src={comment.authorAvatar}
                      alt={comment.authorName}
                      className="w-7 h-7 border border-black object-cover"
                    />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-extrabold text-xs text-black">
                          {comment.authorName}
                        </span>
                        {comment.isTeacherPinned && (
                          <span className="font-mono text-[10px] font-black bg-[#C084FC] text-black px-1.5 border border-black">
                            INSTRUCTOR FEEDBACK
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-mono text-neutral-500">
                        @{comment.authorHandle} • {comment.timestamp}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => upvoteComment(post.id, comment.id)}
                    className="flex items-center gap-1 text-[11px] font-mono font-bold bg-white px-2 py-0.5 border border-black hover:bg-neutral-100 shadow-[1px_1px_0px_0px_#000000]"
                  >
                    <ThumbsUp className="w-3 h-3" />
                    <span>{comment.upvotes}</span>
                  </button>
                </div>

                {/* Comment Body */}
                <p className="text-xs sm:text-sm text-neutral-900 leading-relaxed font-normal mb-2 whitespace-pre-line">
                  {comment.content}
                </p>

                {/* Comment Multi-modal Attachment */}
                {comment.attachment && (
                  <div className="mt-2">
                    {comment.attachment.type === 'audio' && (
                      <AudioPlayerMock
                        duration={comment.attachment.duration}
                        name={comment.attachment.name}
                        isTeacher={comment.isTeacherPinned}
                      />
                    )}
                    {comment.attachment.type === 'video' && (
                      <div className="p-2 bg-neutral-900 text-white border-2 border-black">
                        <div className="flex items-center justify-between text-xs font-mono font-bold text-[#FFE600] mb-1">
                          <span className="flex items-center gap-1">
                            <Video className="w-3.5 h-3.5" />
                            {comment.attachment.name}
                          </span>
                          <span>{comment.attachment.duration}</span>
                        </div>
                        <div className="aspect-video bg-neutral-800 flex items-center justify-center font-mono text-xs border border-white/20">
                          ▶ Video Note Mockup Preview
                        </div>
                      </div>
                    )}
                    {comment.attachment.type === 'image' && (
                      <div className="border border-black overflow-hidden max-w-sm">
                        <img
                          src={comment.attachment.url}
                          alt={comment.attachment.name}
                          className="w-full h-auto object-cover"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* New Multi-Modal Comment Input Bar */}
          <form onSubmit={handlePostComment} className="bg-white border-2 border-black p-3 shadow-[3px_3px_0px_0px_#000000]">
            <div className="flex items-start gap-2.5">
              <img
                src={currentUser.avatar}
                alt={currentUser.name}
                className="w-8 h-8 border border-black object-cover mt-1"
              />
              <div className="flex-1">
                <textarea
                  placeholder={
                    isTeacher
                      ? "Write official instructor review (will be pinned to top)..."
                      : "Leave constructive peer critique, ask an architectural question..."
                  }
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  rows={2}
                  className="w-full text-xs sm:text-sm font-medium p-2 border border-black bg-[#FAF7F2] focus:outline-none focus:bg-white resize-none"
                />

                {/* Attachment Preview if any */}
                {attachmentType === 'audio' && (
                  <div className="my-2 p-2 bg-[#FFFDEB] border border-black flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Mic className="w-4 h-4 text-red-600 animate-pulse" />
                      <span className="font-mono text-xs font-bold">
                        {isRecordingAudio ? `Recording Voice Note... (0:${audioRecordDuration < 10 ? '0' : ''}${audioRecordDuration})` : 'Voice Note Ready'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAttachmentType('none');
                        setIsRecordingAudio(false);
                      }}
                      className="text-xs font-mono font-bold text-red-600 underline"
                    >
                      Remove
                    </button>
                  </div>
                )}

                {attachmentType === 'video' && (
                  <div className="my-2 p-2 bg-[#FFFDEB] border border-black flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Video className="w-4 h-4 text-purple-600" />
                      <span className="font-mono text-xs font-bold">
                        Loom/Video Recording Mockup Attached (0:35)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAttachmentType('none')}
                      className="text-xs font-mono font-bold text-red-600 underline"
                    >
                      Remove
                    </button>
                  </div>
                )}

                {attachmentType === 'image' && (
                  <div className="my-2 p-2 bg-[#FFFDEB] border border-black flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 text-blue-600" />
                      <span className="font-mono text-xs font-bold">
                        Benchmark_Evidence.png Attached
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAttachmentType('none')}
                      className="text-xs font-mono font-bold text-red-600 underline"
                    >
                      Remove
                    </button>
                  </div>
                )}

                {/* Attachment Action Buttons */}
                <div className="flex items-center justify-between flex-wrap gap-2 mt-2 pt-2 border-t border-neutral-200">
                  <div className="flex items-center gap-1.5">
                    
                    {/* Voice Note Attachment */}
                    <button
                      type="button"
                      onClick={handleToggleVoiceRecorder}
                      className={`px-2 py-1 text-xs font-mono font-bold border border-black flex items-center gap-1 transition-all ${
                        attachmentType === 'audio'
                          ? 'bg-[#FB7185] text-black shadow-[1.5px_1.5px_0px_0px_#000000]'
                          : 'bg-neutral-100 hover:bg-neutral-200'
                      }`}
                      title="Record Audio Voice Note"
                    >
                      <Mic className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Voice Note</span>
                    </button>

                    {/* Video Note Attachment */}
                    <button
                      type="button"
                      onClick={() => setAttachmentType(attachmentType === 'video' ? 'none' : 'video')}
                      className={`px-2 py-1 text-xs font-mono font-bold border border-black flex items-center gap-1 transition-all ${
                        attachmentType === 'video'
                          ? 'bg-[#C084FC] text-black shadow-[1.5px_1.5px_0px_0px_#000000]'
                          : 'bg-neutral-100 hover:bg-neutral-200'
                      }`}
                      title="Attach Video Note"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Video Note</span>
                    </button>

                    {/* Image Attachment */}
                    <button
                      type="button"
                      onClick={() => setAttachmentType(attachmentType === 'image' ? 'none' : 'image')}
                      className={`px-2 py-1 text-xs font-mono font-bold border border-black flex items-center gap-1 transition-all ${
                        attachmentType === 'image'
                          ? 'bg-[#FFE600] text-black shadow-[1.5px_1.5px_0px_0px_#000000]'
                          : 'bg-neutral-100 hover:bg-neutral-200'
                      }`}
                      title="Attach Screenshot / Diagram"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Screenshot</span>
                    </button>
                  </div>

                  <button
                    type="submit"
                    className="font-mono text-xs font-bold px-4 py-1.5 bg-[#FFE600] hover:bg-[#FFE600]/80 text-black border-2 border-black shadow-[2px_2px_0px_0px_#000000] hover:translate-x-[1px] hover:translate-y-[1px] transition-all flex items-center gap-1.5"
                  >
                    <span>Post</span>
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </div>

              </div>
            </div>
          </form>

        </div>
      )}

    </article>
  );
};
