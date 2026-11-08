export type Role = 'TEACHER' | 'STUDENT';

export interface User {
  id: string;
  name: string;
  handle: string;
  avatar: string;
  role: Role;
  teamId?: string; // e.g. 'team-cyberpulse'
  teamName?: string;
  headline: string;
  bio: string;
  points: number;
  email: string;
  githubUrl?: string;
  linkedinUrl?: string;
  skills: { name: string; endorsements: number }[];
}

export interface TeamMember {
  userId: string;
  role: string;
  contributionSummary: string;
}

export interface Team {
  id: string;
  name: string;
  slug: string;
  motto: string;
  avatar: string;
  banner: string;
  points: number;
  leadStudentId: string;
  members: {
    userId: string;
    roleTag: string;
    joinedDate: string;
  }[];
  tags: string[];
}

export interface RatingVote {
  userId: string;
  userName: string;
  userRole: Role;
  score: number; // 1 to 10
  feedback?: string;
  timestamp: string;
}

export interface CommentAttachment {
  type: 'image' | 'audio' | 'video';
  url: string;
  duration?: string; // for audio/video e.g. "0:45"
  name?: string;
}

export interface Comment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  authorRole: Role;
  content: string;
  timestamp: string;
  isTeacherPinned?: boolean;
  upvotes: number;
  attachment?: CommentAttachment;
}

export type PostType = 'TEAM_PROJECT' | 'SOLO_SPOTLIGHT';
export type Visibility = 'PUBLIC' | 'PRIVATE_TEAM';

export interface Post {
  id: string;
  title: string;
  caption: string;
  postType: PostType;
  visibility: Visibility;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  authorRole: Role;
  teamId?: string;
  teamName?: string;
  timestamp: string;
  tags: string[];
  media?: {
    type: 'image' | 'video' | 'slides' | 'demo';
    url: string;
    thumbnail?: string;
    title?: string;
  };
  contributions?: {
    userId: string;
    userName: string;
    userAvatar: string;
    roleTag: string;
    contributionSummary: string;
  }[];
  ratings: RatingVote[];
  teacherEvaluation?: {
    score: number;
    feedback: string;
    teacherName: string;
    evaluatedAt: string;
  };
  comments: Comment[];
  likesCount: number;
  sharesCount: number;
  bookmarkedBy: string[]; // user IDs
}

export type PointCategory = 
  | 'Innovation'
  | 'Collaboration'
  | 'Code Quality'
  | 'Sprint Presentation'
  | 'Peer Mentorship'
  | 'Architecture Excellence';

export interface PointsLedgerEntry {
  id: string;
  targetType: 'STUDENT' | 'TEAM';
  targetId: string;
  targetName: string;
  points: number;
  category: PointCategory;
  note: string;
  awardedBy: string; // e.g. 'Prof. Sharma'
  timestamp: string;
}

export interface ToastMessage {
  id: string;
  title: string;
  message: string;
  type: 'success' | 'info' | 'warning' | 'purple';
}
