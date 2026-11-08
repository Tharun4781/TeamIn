import React, { createContext, useContext, useState } from 'react';
import confetti from 'canvas-confetti';
import type { 
  User, 
  Team, 
  Post, 
  PointsLedgerEntry, 
  ToastMessage, 
  PostType, 
  Visibility, 
  PointCategory,
  CommentAttachment
} from '../types';
import { 
  TEACHER_USER, 
  INITIAL_STUDENTS, 
  INITIAL_TEAMS, 
  INITIAL_POSTS, 
  INITIAL_LEDGER 
} from '../data/mockData';

export type FeedFilterType = 'ALL' | 'TEAM_SHOWCASES' | 'SOLO_SPOTLIGHTS' | 'MY_TEAM';

interface AppContextType {
  currentUser: User;
  allUsers: User[];
  teams: Team[];
  posts: Post[];
  ledger: PointsLedgerEntry[];
  toasts: ToastMessage[];
  activeView: 'feed' | 'student-profile' | 'team-profile' | 'leaderboard';
  selectedUserId: string | null;
  selectedTeamId: string | null;
  feedFilter: FeedFilterType;
  searchQuery: string;
  isCreatePostModalOpen: boolean;
  createPostInitialType: PostType;
  isAwardPointsModalOpen: boolean;
  awardPointsTarget: { type: 'STUDENT' | 'TEAM'; id: string; name: string } | null;
  isAddStudentModalOpen: boolean;
  isLedgerModalOpen: boolean;
  ledgerFilterTargetId: string | null;

  // Actions
  switchUser: (userId: string) => void;
  setActiveView: (view: 'feed' | 'student-profile' | 'team-profile' | 'leaderboard', id?: string) => void;
  setFeedFilter: (filter: FeedFilterType) => void;
  setSearchQuery: (query: string) => void;
  showToast: (title: string, message: string, type?: ToastMessage['type']) => void;
  removeToast: (id: string) => void;

  // Modals
  openCreatePostModal: (type?: PostType) => void;
  closeCreatePostModal: () => void;
  openAwardPointsModal: (target?: { type: 'STUDENT' | 'TEAM'; id: string; name: string }) => void;
  closeAwardPointsModal: () => void;
  openAddStudentModal: () => void;
  closeAddStudentModal: () => void;
  openLedgerModal: (targetId?: string) => void;
  closeLedgerModal: () => void;

  // Post Actions
  createPost: (postData: {
    title: string;
    caption: string;
    postType: PostType;
    visibility: Visibility;
    tags: string[];
    media?: {
      type: 'image' | 'video' | 'slides' | 'demo';
      url: string;
      title?: string;
    };
    contributions?: {
      userId: string;
      userName: string;
      userAvatar: string;
      roleTag: string;
      contributionSummary: string;
    }[];
  }) => void;
  ratePost: (postId: string, score: number, feedback?: string) => void;
  submitTeacherEvaluation: (postId: string, score: number, feedback: string) => void;
  addComment: (postId: string, content: string, attachment?: CommentAttachment) => void;
  upvoteComment: (postId: string, commentId: string) => void;
  toggleBookmark: (postId: string) => void;
  sharePost: (postId: string) => void;

  // Teacher / Classroom Actions
  awardPoints: (
    targetType: 'STUDENT' | 'TEAM',
    targetId: string,
    points: number,
    category: PointCategory,
    note: string
  ) => void;
  addNewStudent: (data: {
    name: string;
    handle: string;
    email: string;
    teamId: string;
    temporaryPassword: string;
    headline?: string;
  }) => void;
  endorseSkill: (targetUserId: string, skillName: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User>(TEACHER_USER);
  const [allUsers, setAllUsers] = useState<User[]>([TEACHER_USER, ...INITIAL_STUDENTS]);
  const [teams, setTeams] = useState<Team[]>(INITIAL_TEAMS);
  const [posts, setPosts] = useState<Post[]>(INITIAL_POSTS);
  const [ledger, setLedger] = useState<PointsLedgerEntry[]>(INITIAL_LEDGER);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Navigation & Views
  const [activeView, setActiveViewState] = useState<'feed' | 'student-profile' | 'team-profile' | 'leaderboard'>('feed');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [feedFilter, setFeedFilter] = useState<FeedFilterType>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals state
  const [isCreatePostModalOpen, setIsCreatePostModalOpen] = useState(false);
  const [createPostInitialType, setCreatePostInitialType] = useState<PostType>('TEAM_PROJECT');
  const [isAwardPointsModalOpen, setIsAwardPointsModalOpen] = useState(false);
  const [awardPointsTarget, setAwardPointsTarget] = useState<{ type: 'STUDENT' | 'TEAM'; id: string; name: string } | null>(null);
  const [isAddStudentModalOpen, setIsAddStudentModalOpen] = useState(false);
  const [isLedgerModalOpen, setIsLedgerModalOpen] = useState(false);
  const [ledgerFilterTargetId, setLedgerFilterTargetId] = useState<string | null>(null);

  const showToast = (title: string, message: string, type: ToastMessage['type'] = 'success') => {
    const id = 'toast-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
    setToasts((prev) => [...prev, { id, title, message, type }]);
    setTimeout(() => {
      removeToast(id);
    }, 4500);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const switchUser = (userId: string) => {
    const target = allUsers.find((u) => u.id === userId);
    if (target) {
      setCurrentUser(target);
      showToast(
        'Switched Persona',
        `Now operating as ${target.name} (${target.role === 'TEACHER' ? 'Teacher Super Admin' : target.teamName || 'Student'})`,
        target.role === 'TEACHER' ? 'purple' : 'info'
      );
    }
  };

  const setActiveView = (view: 'feed' | 'student-profile' | 'team-profile' | 'leaderboard', id?: string) => {
    setActiveViewState(view);
    if (view === 'student-profile' && id) {
      setSelectedUserId(id);
    } else if (view === 'team-profile' && id) {
      setSelectedTeamId(id);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Modals helpers
  const openCreatePostModal = (type: PostType = 'TEAM_PROJECT') => {
    setCreatePostInitialType(type);
    setIsCreatePostModalOpen(true);
  };

  const closeCreatePostModal = () => setIsCreatePostModalOpen(false);

  const openAwardPointsModal = (target?: { type: 'STUDENT' | 'TEAM'; id: string; name: string }) => {
    if (target) {
      setAwardPointsTarget(target);
    } else {
      setAwardPointsTarget({
        type: 'TEAM',
        id: teams[0]?.id || 'team-cyberpulse',
        name: teams[0]?.name || 'Team CyberPulse',
      });
    }
    setIsAwardPointsModalOpen(true);
  };

  const closeAwardPointsModal = () => {
    setIsAwardPointsModalOpen(false);
    setAwardPointsTarget(null);
  };

  const openAddStudentModal = () => setIsAddStudentModalOpen(true);
  const closeAddStudentModal = () => setIsAddStudentModalOpen(false);

  const openLedgerModal = (targetId?: string) => {
    setLedgerFilterTargetId(targetId || null);
    setIsLedgerModalOpen(true);
  };

  const closeLedgerModal = () => {
    setIsLedgerModalOpen(false);
    setLedgerFilterTargetId(null);
  };

  // Post Actions
  const createPost = (postData: {
    title: string;
    caption: string;
    postType: PostType;
    visibility: Visibility;
    tags: string[];
    media?: {
      type: 'image' | 'video' | 'slides' | 'demo';
      url: string;
      title?: string;
    };
    contributions?: {
      userId: string;
      userName: string;
      userAvatar: string;
      roleTag: string;
      contributionSummary: string;
    }[];
  }) => {
    const newPost: Post = {
      id: 'post-' + Date.now(),
      title: postData.title,
      caption: postData.caption,
      postType: postData.postType,
      visibility: postData.visibility,
      authorId: currentUser.id,
      authorName: currentUser.name,
      authorHandle: currentUser.handle,
      authorAvatar: currentUser.avatar,
      authorRole: currentUser.role,
      teamId: postData.postType === 'TEAM_PROJECT' ? currentUser.teamId : undefined,
      teamName: postData.postType === 'TEAM_PROJECT' ? currentUser.teamName : undefined,
      timestamp: 'Just now',
      tags: postData.tags.length > 0 ? postData.tags : ['Classroom', 'SprintUpdate'],
      media: postData.media,
      contributions: postData.contributions,
      ratings: [],
      comments: [],
      likesCount: 1,
      sharesCount: 0,
      bookmarkedBy: [],
    };

    setPosts((prev) => [newPost, ...prev]);
    showToast('Published Successfully!', 'Your project post is live in ClassLink feed.', 'success');
  };

  const ratePost = (postId: string, score: number, feedback?: string) => {
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        const filteredRatings = post.ratings.filter((r) => r.userId !== currentUser.id);
        const newRating = {
          userId: currentUser.id,
          userName: currentUser.name,
          userRole: currentUser.role,
          score,
          feedback,
          timestamp: 'Just now',
        };
        return {
          ...post,
          ratings: [...filteredRatings, newRating],
        };
      })
    );
    showToast('Vote Registered', `You awarded a rating of ${score}/10!`, 'success');
  };

  const submitTeacherEvaluation = (postId: string, score: number, feedback: string) => {
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        return {
          ...post,
          teacherEvaluation: {
            score,
            feedback,
            teacherName: currentUser.name,
            evaluatedAt: 'Just now',
          },
        };
      })
    );
    showToast('Teacher Evaluation Published', `Official score of ${score}/10 recorded.`, 'purple');
  };

  const addComment = (postId: string, content: string, attachment?: CommentAttachment) => {
    const isTeacher = currentUser.role === 'TEACHER';
    const newComment = {
      id: 'comment-' + Date.now(),
      postId,
      authorId: currentUser.id,
      authorName: currentUser.name,
      authorHandle: currentUser.handle,
      authorAvatar: currentUser.avatar,
      authorRole: currentUser.role,
      content,
      timestamp: 'Just now',
      isTeacherPinned: isTeacher,
      upvotes: 0,
      attachment,
    };

    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        // If teacher comment, pin to the top; otherwise chronological at the bottom
        let updatedComments = [...post.comments];
        if (isTeacher) {
          updatedComments = [newComment, ...updatedComments];
        } else {
          updatedComments = [...updatedComments, newComment];
        }
        return {
          ...post,
          comments: updatedComments,
        };
      })
    );

    showToast(
      isTeacher ? 'Instructor Feedback Pinned' : 'Comment Posted',
      isTeacher ? 'Your critique is pinned at the top of the post.' : 'Your peer feedback has been added.',
      isTeacher ? 'purple' : 'success'
    );
  };

  const upvoteComment = (postId: string, commentId: string) => {
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        return {
          ...post,
          comments: post.comments.map((c) =>
            c.id === commentId ? { ...c, upvotes: c.upvotes + 1 } : c
          ),
        };
      })
    );
  };

  const toggleBookmark = (postId: string) => {
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        const isBookmarked = post.bookmarkedBy.includes(currentUser.id);
        const bookmarkedBy = isBookmarked
          ? post.bookmarkedBy.filter((id) => id !== currentUser.id)
          : [...post.bookmarkedBy, currentUser.id];
        return { ...post, bookmarkedBy };
      })
    );
    showToast('Bookmarks Updated', 'Post saved to your bookmarks collection.', 'info');
  };

  const sharePost = (postId: string) => {
    const url = `${window.location.origin}/#post-${postId}`;
    navigator.clipboard.writeText(url).catch(() => {});
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, sharesCount: p.sharesCount + 1 } : p))
    );
    showToast('Link Copied to Clipboard', `Direct shareable URL generated for #${postId}!`, 'info');
  };

  const awardPoints = (
    targetType: 'STUDENT' | 'TEAM',
    targetId: string,
    pointsAmount: number,
    category: PointCategory,
    note: string
  ) => {
    let targetName = '';

    if (targetType === 'STUDENT') {
      const student = allUsers.find((u) => u.id === targetId);
      if (student) {
        targetName = student.name;
        setAllUsers((prev) =>
          prev.map((u) => (u.id === targetId ? { ...u, points: u.points + pointsAmount } : u))
        );
        if (currentUser.id === targetId) {
          setCurrentUser((prev) => ({ ...prev, points: prev.points + pointsAmount }));
        }
      }
    } else {
      const team = teams.find((t) => t.id === targetId);
      if (team) {
        targetName = team.name;
        setTeams((prev) =>
          prev.map((t) => (t.id === targetId ? { ...t, points: t.points + pointsAmount } : t))
        );
      }
    }

    const newLedgerEntry: PointsLedgerEntry = {
      id: 'ledger-' + Date.now(),
      targetType,
      targetId,
      targetName: targetName || 'Recipient',
      points: pointsAmount,
      category,
      note: note || `Awarded by ${currentUser.name}`,
      awardedBy: currentUser.name,
      timestamp: 'Just now',
    };

    setLedger((prev) => [newLedgerEntry, ...prev]);

    // Neo-brutalist celebratory confetti!
    try {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#FFE600', '#A3E635', '#FB7185', '#C084FC', '#000000'],
      });
    } catch {
      // fallback if canvas not available
    }

    showToast(
      `+${pointsAmount} Points Awarded!`,
      `Successfully granted to ${targetName} for [${category}].`,
      'purple'
    );
  };

  const addNewStudent = (data: {
    name: string;
    handle: string;
    email: string;
    teamId: string;
    temporaryPassword: string;
    headline?: string;
  }) => {
    const assignedTeam = teams.find((t) => t.id === data.teamId);
    const newStudent: User = {
      id: 'user-' + Date.now(),
      name: data.name,
      handle: data.handle.replace('@', ''),
      avatar: `https://api.dicebear.com/7.x/bottts-neutral/svg?seed=${data.handle}`,
      role: 'STUDENT',
      teamId: data.teamId,
      teamName: assignedTeam ? assignedTeam.name : 'Unassigned',
      headline: data.headline || `Junior Software Engineer | ${assignedTeam?.name || 'ClassLink'}`,
      bio: `Newly enrolled classroom member in ${assignedTeam?.name || 'Computer Science'}. Ready to build impactful projects!`,
      points: 50, // Welcome points
      email: data.email,
      skills: [
        { name: 'JavaScript', endorsements: 1 },
        { name: 'Git', endorsements: 1 },
      ],
    };

    setAllUsers((prev) => [...prev, newStudent]);

    // Update team roster
    if (data.teamId) {
      setTeams((prev) =>
        prev.map((t) => {
          if (t.id !== data.teamId) return t;
          return {
            ...t,
            members: [
              ...t.members,
              { userId: newStudent.id, roleTag: 'Team Contributor', joinedDate: 'Just now' },
            ],
          };
        })
      );
    }

    // Copy temporary credentials to clipboard
    const credText = `ClassLink Student Credentials:\nName: ${data.name}\nHandle: @${newStudent.handle}\nTemporary Password: ${data.temporaryPassword}\nTeam: ${assignedTeam?.name || 'Unassigned'}`;
    navigator.clipboard.writeText(credText).catch(() => {});

    showToast(
      'Student Enrolled & Credentials Copied!',
      `${data.name} (@${newStudent.handle}) created. Credentials copied to clipboard.`,
      'success'
    );
  };

  const endorseSkill = (targetUserId: string, skillName: string) => {
    setAllUsers((prev) =>
      prev.map((u) => {
        if (u.id !== targetUserId) return u;
        return {
          ...u,
          skills: u.skills.map((s) =>
            s.name === skillName ? { ...s, endorsements: s.endorsements + 1 } : s
          ),
        };
      })
    );
    showToast('Endorsement Cast', `You endorsed ${skillName}!`, 'info');
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        allUsers,
        teams,
        posts,
        ledger,
        toasts,
        activeView,
        selectedUserId,
        selectedTeamId,
        feedFilter,
        searchQuery,
        isCreatePostModalOpen,
        createPostInitialType,
        isAwardPointsModalOpen,
        awardPointsTarget,
        isAddStudentModalOpen,
        isLedgerModalOpen,
        ledgerFilterTargetId,

        switchUser,
        setActiveView,
        setFeedFilter,
        setSearchQuery,
        showToast,
        removeToast,

        openCreatePostModal,
        closeCreatePostModal,
        openAwardPointsModal,
        closeAwardPointsModal,
        openAddStudentModal,
        closeAddStudentModal,
        openLedgerModal,
        closeLedgerModal,

        createPost,
        ratePost,
        submitTeacherEvaluation,
        addComment,
        upvoteComment,
        toggleBookmark,
        sharePost,

        awardPoints,
        addNewStudent,
        endorseSkill,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
