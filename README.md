# BrightSteps — Interactive Computer-Based Learning Tool (Project ID: 25SCP06)

An inclusive, self-paced, cross-platform Progressive Web Application (PWA) designed for students with intellectual disabilities, accompanied by a role-based Teacher & Parent Monitoring Portal.

## Features

- **Student Learning Portal**: Welcome screen with Sunny mascot, learner profile picker, 6 visual learning cards (Alphabets A–Z, Numbers 1–20, 6 Shapes, 8 Colours, 24 Everyday Objects across 6 categories, and 10 step-by-step Daily-Life Skills), rewards/badges, and zero timers/leaderboards.
- **Reusable Game Engine**: Multiple-Choice, Matching, Identify the Object, Counting (with adaptive simple addition), and Daily-Life Sequence ordering games with unlimited attempts and positive encouragement.
- **Adaptive Difficulty Engine**: Automatically adjusts between Beginner, Intermediate, and Advanced based on consecutive performance while allowing manual teacher overrides.
- **Audio & Accessibility**: Web Speech API narration (with text caption fallback), gentle Web Audio chimes, Repeat Audio, Mute/Unmute, Font Size scaling, Calm/Warm/High-Contrast themes, and Reduced Motion mode.
- **Verified Accounts**: Separate Student & Parent and Admin & Teacher logins. Emails are confirmed with a code, parents confirm each student, admins approve teachers, and weak passwords are refused.
- **Teacher & Parent Portal**: Role-based access, Student Management, Lesson & Activity Management, real-time Recharts Analytics across learning domains, and Activity History.
- **PWA & Cross-Platform**: Web App Manifest, Service Worker offline caching, and responsive layouts from 360px mobile to 1920px desktop.

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```
2. Run locally:
   ```bash
   npm run dev
   ```
3. Run tests & production build:
   ```bash
   npm test
   npm run build
   ```

## Email verification and Supabase

- `npm run dev` uses the live BrightSteps Supabase project and sends real codes by email.
  The email sender must be set up first: [supabase/SETUP.md](supabase/SETUP.md), steps 2 to 4.
- `npm run demo` uses a database in your browser with demo accounts and on-screen test codes.
