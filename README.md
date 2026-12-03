<h1 align="center">🧮 FracSmart</h1>

<p align="center">
  <b>A game-like tutor for fraction multiplication that detects <i>why</i> a student got it wrong,<br>
  plus a teacher dashboard that turns those mistakes into class-wide insight.</b>
</p>

<p align="center">
  <a href="https://fracsmart.vercel.app"><img src="https://img.shields.io/badge/live-demo-5C35A0?logo=vercel&logoColor=white" alt="Live demo"></a>
  <img src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black" alt="React 18">
  <img src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Supabase-Postgres-3FCF8E?logo=supabase&logoColor=white" alt="Supabase">
  <img src="https://img.shields.io/badge/Zustand-state-F5A623" alt="Zustand">
</p>

<p align="center">
  <a href="https://fracsmart.vercel.app"><img src="docs/screenshot.jpg" alt="FracSmart landing page with student and teacher sign-in" width="760"></a>
</p>

---

## 💡 Why it's different

Most quiz apps mark an answer right or wrong. FracSmart's **misconception detection engine** works out *which* mistake a student made, so teachers can fix the misunderstanding instead of just re-teaching the topic.

| Misconception | What the student did |
|---|---|
| Additive interference | Added numerators and denominators instead of multiplying |
| Only multiplied denominators | Multiplied denominators but added numerators |
| Only multiplied numerators | Multiplied numerators but added denominators |
| Whole-number bias | Ignored the denominators entirely |
| Mixed-number error | Didn't convert a mixed number to an improper fraction |
| Simplification confusion | Right value, but not in lowest terms |

Detection uses priority-ordered pattern matching (`src/lib/misconceptionDetection.ts`), and results are aggregated into a profile for each student.

## 🎒 For students

**Pre-test → Learn → Practice (beginner → intermediate → advanced) → Post-test → Results**

- Lessons and practice questions with word problems set in a **Malaysian context** (local names, foods and places)
- Practice questions are generated per difficulty level, with wrong-answer options designed to expose specific misconceptions
- Stars, badges and streaks keep it fun; the post-test unlocks only after all three practice levels

## 🧑‍🏫 For teachers

- **Pre-test vs post-test** comparison for the class
- **Misconception heatmaps** and **individual student profiles**
- Question and lesson management
- **CSV export** of results

## 🛠️ Tech stack

| Layer | Tools |
|---|---|
| Frontend | React 18, TypeScript (strict), Vite, Tailwind CSS, lucide-react |
| State | Zustand |
| Charts and delight | Recharts, canvas-confetti |
| Backend | Supabase (Postgres) — sessions, answers, questions, lessons, class codes |
| Hosting | Vercel |

## 🚀 Run locally

```bash
git clone https://github.com/BryonSavero23/FRACSMART.git
cd FRACSMART
npm install
# create .env with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev
```

Database schema: apply the SQL files in `supabase/migrations/` to your Supabase project.

| Command | Does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |

## 📁 Key files

```text
src/
├── lib/misconceptionDetection.ts   the engine: answer → misconception type
├── lib/misconceptionProfile.ts     per-student aggregation
├── components/PracticeMode.tsx     tiered question generation
├── components/TeacherDashboard.tsx analytics, heatmaps, CSV export
└── store/quizStore.ts              pre/post-test state (Zustand)
```

---

<p align="center">Built by <a href="https://github.com/BryonSavero23">Bryon Savero</a></p>
