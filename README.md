# Grand Tech AI — Vice City Heist

An interactive GTA VI / Vice City themed mission-based technical event platform built with React 19, Vite, TailwindCSS, Framer Motion, React Router, and Supabase (Anonymous Auth, PostgreSQL, and Realtime).

## Features

- **Home Screen (`/`)**: Animated GTA VI intro, Vice City sunset boulevard backdrop, and bottom-right **ENTER** CTA.
- **Crew Login (`/login`)**: Team Name registration with Supabase Anonymous Authentication and PostgreSQL `teams` record creation.
- **Interactive City Map Dashboard (`/dashboard`)**:
  - Live 60-minute countdown timer, segmented Vault Progress bar (`12.5%` per mission), Missions Completed (`X / 8`), Wanted Heat stars, right-side Live Leaderboard, and **Submit Heist** anytime.
  - Non-linear Leonida map with 9 glowing target blips (`Police HQ`, `Puzzle Park`, `Detective Office`, `Hacker Cafe`, `AI Studio`, `Escape Garage`, `Radio Tower`, `Logic Lab`, `Final Vault`) accessible in any order once Admin starts the heist.
- **8 Interactive Missions**:
  1. **Police HQ**: Code Debugging (Python, Java, C)
  2. **Puzzle Park**: Logic Puzzles (Number Sequence, Pattern Matrix, Interactive 4×4 Vice Sudoku)
  3. **Detective Office**: CCTV Observation Challenge with custom SVG surveillance scene
  4. **Hacker Cafe**: Mini Coding Terminal with live JS unit test runner (Palindrome, Prime, Reverse Number)
  5. **AI Studio**: Prompt Engineering for a Student Management System with live rubric checklist & autosave
  6. **Escape Garage**: Interactive Shortest Path Graph Puzzle avoiding police roadblocks
  7. **Radio Tower**: Signal Decoding (Binary, ASCII, Morse, Caesar Cipher)
  8. **Logic Lab**: AI Hallucination Audit Challenge
- **Result Screen (`/result`)**: GTA-style Heist Summary card with completion percentage, rating, and crew rank tier.
- **Admin Panel (`/admin`)**: Separate Admin Login (Supabase Email/Password or Organizer Passcode), live Start / Pause / End / Reset event timer controls, live leaderboard, mission answer inspector, manual scoring, Delete / Clear History, and CSV export.

## Supabase Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a Supabase project and run the SQL in [supabase/schema.sql](supabase/schema.sql) inside **SQL Editor**.
3. Enable **Anonymous Sign-Ins** in **Authentication → Providers → Anonymous Sign-Ins**.
4. Create an Admin user under **Authentication → Users** (non-anonymous) if you want email/password Admin login.
5. Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`:
   ```bash
   cp .env.example .env
   ```
   *(If `.env` is left unconfigured, the app automatically runs in local browser storage sandbox mode for instant testing.)*
6. Run locally:
   ```bash
   npm run dev
   ```
7. Build for production:
   ```bash
   npm run build
   ```
