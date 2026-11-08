# ClassLink ⚡
### Neo-Brutalist LinkedIn for Classroom Teams & Sprint Showcases

ClassLink is a full-featured, responsive classroom collaboration platform styled strictly in a high-contrast **Neo-Brutalism** aesthetic (`border-3 border-black`, hard un-blurred drop shadows `shadow-[4px_4px_0px_0px_#000000]`, vibrant pastel & punchy accents, bold Space Grotesk headers, JetBrains Mono tags, and tactile click micro-interactions).

---

## 🚀 Live Dev Server
- **URL**: `http://localhost:5173/`

---

## 🎨 Neo-Brutalist Design Tokens
- **Borders & Shadows**: 2px/3px solid black borders, hard un-blurred offsets (`4px 4px 0 0 #000`).
- **Tactile Micro-Interactions**: Elements shift diagonally on hover (`hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none`).
- **Color Palette**:
  - Background: Crisp off-white (`#FAF7F2`)
  - Primary Accent: Electric Yellow (`#FFE600`)
  - Secondary Accent: Soft Mint (`#A3E635`)
  - Tertiary Accent: Punchy Coral (`#FB7185`) & Orange (`#F97316`)
  - Teacher VIP Accent: Rich Lavender / Violet (`#C084FC`)
- **Typography**: Space Grotesk for display headers, JetBrains Mono for tags, badges, and counters.
- **Global Smooth Scrolling**: Enforced via `html { scroll-behavior: smooth; }`.

---

## 👥 Dual-Role System (Seamless Switcher in Navbar)
Click the persona dropdown in the top-right of the navbar to switch between roles:

1. **Teacher Mode (Prof. Sharma - Super Admin)**:
   - **Top-Pinned Comments**: Comments are automatically pinned to the top of discussions with a heavy lavender border and an `[INSTRUCTOR FEEDBACK]` badge.
   - **Dedicated Teacher Score Box**: Prominent violet callout card (`★ 9.6 / 10`) displaying official instructor evaluations distinct from peer averages.
   - **Instructor Evaluation Editor**: Teacher can submit or edit official 1-10 grades with detailed architectural feedback.
   - **Quick Action "+ Add Student Credential"**: Enrolls new students, auto-generates temporary passwords, assigns teams, and automatically copies credentials to the clipboard.
   - **Award Points Modal**: Grants points to Teams or Individual Students across categories (*Innovation*, *Collaboration*, *Code Quality*, *Sprint Presentation*, *Peer Mentorship*, *Architecture Excellence*) with celebratory confetti!
   - **Unrestricted Access**: Can view both Public Classroom posts and Confidential / Private Team posts.

2. **Student Mode (Aarav Patel, Priya Nair, Ananya Sen, etc.)**:
   - Belongs to an assigned team (`Team CyberPulse` or `Team BioTech`).
   - Individual Profile with personalized Points Ledger, Solo Spotlights, and verifiable Skill Endorsements.
   - Team Hub with shared team points, sprint post archives, and member rosters.
   - Can cast 1–10 peer votes (dynamically recalculating the aggregate average).
   - Can leave multi-modal comments with live audio voice note simulations, video note mockups, and screenshot attachments.
   - Access restriction: Cannot view private posts belonging to other teams (renders a secure lock notice).

---

## 📦 Features & Architecture

### 1. Interactive Post Card Architecture
- **Header**: Avatar, Name, Team Tag, Timestamp, Visibility Pill (`Public Classroom` or `Private: Team & Teacher Only`), and Post Type Badge (`Team Project` or `Solo Spotlight`).
- **Content & Media**:
  - Image artifacts with captions.
  - Interactive embedded **Video Player Mockup** with custom neo-brutalist controls (play/pause, seek scrubber, volume mute/unmute, fullscreen).
  - Audio Voice Note Player Mockup with animated waveform bars.
- **Dedicated Contribution Breakdown Tab**:
  - Toggle between `[ Overview & Media | Member Contributions ]`.
  - Member Contributions displays a clean grid of participating students, their exact role tags, and verified sprint responsibilities. Clickable to student profiles.
- **Interactive Rating Widget (1–10 Scale)**:
  - 1–10 button strip with dynamic aggregate average calculation.
  - Dedicated Teacher Evaluation callout box.
- **LinkedIn Engagement Bar**:
  - `Support (Rate)`, `Critiques (Comments)`, `Share` (copies direct URL to clipboard with toast notification), and `Bookmark`.
- **Multi-Modal Comment Section**:
  - Supports Text comments.
  - Simulated Audio Voice Note Recorder with live timer and waveform preview.
  - Video Note attachment mockup.
  - Image screenshot attachment mockup.
  - Pinned teacher critiques at the very top.

### 2. Profile Views
- **Student Profile View**:
  - Header banner, avatar, bio, total individual points counter, social links.
  - Points Ledger modal trigger showing recent awards.
  - Tabs for `Personal Posts`, `Team Projects Contributed To`, and `Skill Endorsements` (with peer "+ Endorse" buttons).
- **Team Profile View**:
  - Team banner, motto, aggregated team points counter, member roster with roles.
  - Complete archive of the team's public and private sprint posts.
- **Classroom Leaderboard View**:
  - Full-page standings for both Teams and Individual Contributors with real-time filtering and quick point awarding.

### 3. Modals
- `CreatePostModal`: Dynamic team member contribution builder (add/remove rows, assign students, roles, summaries), media attachments, visibility options.
- `AwardPointsModal`: Select Team or Student, preset point amounts (+10, +25, +50, +100), category selector, note, canvas confetti blast.
- `AddStudentModal`: Name, handle, initial team assignment, auto-generated strong temporary password, one-click clipboard copy.
- `PointsLedgerModal`: Chronological audit log of all teacher point awards.

---

## 🛠️ Tech Stack
- **Framework**: React 19 + TypeScript + Vite 8
- **Styling**: Tailwind CSS v3 with custom Neo-Brutalist configuration
- **Icons**: Lucide React
- **Celebration Effects**: Canvas Confetti
- **Typography**: Space Grotesk & JetBrains Mono (Google Fonts)
