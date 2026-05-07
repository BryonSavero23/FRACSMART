# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev        # Start Vite dev server
npm run build      # Production build
npm run lint       # ESLint
npm run typecheck  # TypeScript check (no emit)
npm run preview    # Preview production build
```

There is no test framework configured.

## Architecture

**FracSmart** is a React + TypeScript SPA for teaching fraction multiplication to students, with a teacher analytics dashboard. Backend is Supabase (PostgreSQL).

### Tech Stack

- React 18 + TypeScript (strict mode) + Vite
- Zustand for client state (`src/store/quizStore.ts`)
- Supabase client in `src/lib/supabase.ts` — also holds all TypeScript DB interfaces
- Tailwind CSS; brand colors: purple `#5C35A0`, orange `#F5A623`, navy `#1E1A3C`
- Fonts: Fredoka One (headings), Nunito (body) via Google Fonts

### App Routing & State

`src/components/App.tsx` is the root — it holds top-level view state and renders the current "page" via conditional rendering (no router library). The AuthContext (`src/contexts/AuthContext.tsx`) wraps the app and stores `student_id` / `teacher_id` in localStorage.

Student flow: **Login → PreTest → Learn → Practice (beginner → intermediate → advanced) → PostTest → Results**. The post-test is gated behind completing all three practice difficulty levels; this gate is tracked via localStorage flags.

Quiz pre/post-test state (scores, answers) lives in the Zustand store (`quizStore.ts`). Detailed session data is written to Supabase on session completion.

### Misconception Detection Engine

`src/lib/misconceptionDetection.ts` is the core domain logic. It detects one of seven misconception types from a student's answer and the correct answer:

| Type | Pattern |
|---|---|
| `adding_fractions` | Added numerators and denominators instead of multiplying |
| `denominator_only` | Multiplied denominators but added numerators |
| `numerator_only` | Multiplied numerators but added denominators |
| `whole_number_bias` | Ignored denominators entirely |
| `mixed_number_error` | Failed to convert mixed number to improper fraction |
| `unsimplified` | Correct value but not in lowest terms |
| `other` | Catch-all |

Detection uses priority-ordered pattern matching. `src/lib/misconceptionProfile.ts` aggregates these per student, and `src/lib/misconceptionTypes.ts` holds type definitions and display labels.

### Question Data

- `src/data/questions.ts` — hard-coded pre/post-test questions (mixed numbers, varied difficulty)
- Practice questions are generated dynamically in `PracticeMode.tsx` by difficulty tier; distractors are derived from operands to surface specific misconception patterns
- Word problems use a Malaysian cultural context (names, foods, settings)

### Teacher Dashboard

`src/components/TeacherDashboard.tsx` fetches real Supabase data for student analytics: pre/post-test comparison, misconception heatmaps, per-student profiles, and CSV export. `src/data/mockTeacherData.ts` exists for fallback/dev use.

### Database Tables (Supabase)

`students`, `teachers`, `class_codes`, `sessions`, `session_answers`, `test_sessions`, `test_answers`, `practice_questions`, `test_questions`, `lessons`. All TypeScript types for these are in `src/lib/supabase.ts`.

### Notable Constraints

- Teacher credentials are stored with minimal hashing — avoid changes that further weaken auth security.
- Supabase anon key is in `.env`; this is expected for client-side Supabase usage.
- No router library — new "pages" are added as conditional render branches in `App.tsx`.
