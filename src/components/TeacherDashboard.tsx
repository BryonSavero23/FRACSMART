import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard, Users, BarChart3, LogOut,
  Calculator, Download, X, ChevronUp, ChevronDown,
  AlertTriangle, TrendingUp, Star, FileText,
  Brain, Loader2, Activity, Trophy, Target, Calendar,
  CheckCircle, XCircle, ArrowRight, Clock,
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, BarChart, Bar, Cell,
} from 'recharts';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import type { Session, SessionAnswer, TestQuestion, TestSession, TestAnswer } from '../lib/supabase';
import type { MisconceptionType } from '../lib/misconceptionTypes';
import { MISCONCEPTION_LABELS, MISCONCEPTION_TYPES_LIST, MISCONCEPTION_COLORS, MISCONCEPTION_ORDER } from '../lib/misconceptionTypes';
import { buildMisconceptionProfile } from '../lib/misconceptionProfile';

// ─── Types ──────────────────────────────────────────────────────────────────

interface Student {
  id: string;
  name: string;
  classCode: string;
  preScore: number;
  postScore: number;
  topMisconception: string;
  misconceptionCounts: Record<NonNullable<MisconceptionType>, number>;
  status: 'Improved' | 'Needs Attention' | 'Not Started';
  isAtRisk: boolean;
  teacherNote: string;
}

type Tab = 'overview' | 'heatmap' | 'practice' | 'report';

function getStatus(pre: number, post: number): Student['status'] {
  if (pre === 0 && post === 0) return 'Not Started';
  if (post > pre) return 'Improved';
  return 'Needs Attention';
}

function getTopMisconception(counts: Student['misconceptionCounts']): string {
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return top && top[1] > 0
    ? (MISCONCEPTION_LABELS[top[0] as NonNullable<MisconceptionType>] ?? top[0])
    : '—';
}

// ─── Local types ─────────────────────────────────────────────────────────────

interface EnrichedTestAnswer {
  questionNum: number;
  questionId: string | null;
  studentNumerator: number | null;
  studentDenominator: number | null;
  isCorrect: boolean;
  misconceptionType: string | null;
  testType: 'pre' | 'post';
}

function formatFraction(num: number | null, den: number | null): string {
  if (num === null || den === null) return '—';
  if (den === 1) return String(num);
  return `${num}/${den}`;
}

// ─── CSV export ──────────────────────────────────────────────────────────────

function downloadCSV(students: Student[]) {
  const headers = [
    'Name', 'Class', 'Pre-Test Score', 'Post-Test Score', 'Improvement',
    'Top Misconception', 'Status', 'Additive Interference', 'Whole Number Bias',
    'Only Multiplied Denominators', 'Only Multiplied Numerators', 'Mixed Number Error',
    'Simplification Confusion', 'Other Errors',
  ];
  const rows = students.map(s => [
    s.name, s.classCode, s.preScore, s.postScore,
    s.postScore - s.preScore, s.topMisconception, s.status,
    s.misconceptionCounts.adding_fractions, s.misconceptionCounts.whole_number_bias,
    s.misconceptionCounts.denominator_only, s.misconceptionCounts.numerator_only,
    s.misconceptionCounts.mixed_number_error,
    s.misconceptionCounts.unsimplified, s.misconceptionCounts.other,
  ]);
  const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'class_report.csv';
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Sidebar ─────────────────────────────────────────────────────────────────

interface TeacherSidebarProps {
  activeTab: Tab;
  setActiveTab: (t: Tab) => void;
  onLogout: () => void;
  teacherName: string | undefined;
}

function TeacherSidebar({ activeTab, setActiveTab, onLogout, teacherName }: TeacherSidebarProps) {
  const NAV = [
    { id: 'overview' as Tab, label: 'Dashboard', icon: LayoutDashboard },
    { id: 'heatmap' as Tab, label: 'Heatmap', icon: BarChart3 },
    { id: 'practice' as Tab, label: "Students' Practice", icon: Activity },
    { id: 'report' as Tab, label: "Student Report", icon: FileText },
  ];

  return (
    <aside className="flex flex-col w-60 min-h-screen flex-shrink-0" style={{ backgroundColor: '#1E1A3C' }}>
      <div className="flex items-center gap-3 px-5 py-6 border-b border-white/10">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: '#5C35A0' }}>
          <Calculator className="w-5 h-5 text-white" />
        </div>
        <div>
          <div className="text-white font-heading text-lg leading-none">FracSmart</div>
          <div className="text-white/50 text-[10px] leading-tight mt-0.5">Master Fractions, Smartly!</div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 flex flex-col gap-1">
        {NAV.map(item => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold w-full text-left transition-all duration-150 ${
                isActive ? 'text-white shadow-md' : 'text-white/60 hover:text-white hover:bg-white/10'
              }`}
              style={isActive ? { backgroundColor: '#5C35A0' } : {}}
            >
              <Icon className="w-5 h-5 flex-shrink-0" />
              {item.label}
            </button>
          );
        })}

        <div className="mt-auto pt-4 border-t border-white/10">
          <button
            onClick={onLogout}
            className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold w-full text-left text-white/60 hover:text-white hover:bg-red-500/20 transition-all duration-150"
          >
            <LogOut className="w-5 h-5 flex-shrink-0" />
            Logout
          </button>
        </div>
      </nav>

      <div className="px-4 py-4 border-t border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0" style={{ backgroundColor: '#5C35A0' }}>
            {teacherName ? teacherName.charAt(0).toUpperCase() : 'T'}
          </div>
          <div className="min-w-0">
            <div className="text-white text-sm font-semibold truncate">{teacherName || 'Teacher'}</div>
            <span
              className="text-[10px] px-2 py-0.5 rounded-full text-white font-semibold inline-block mt-0.5"
              style={{ backgroundColor: '#F5A623' }}
            >
              Teacher
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
}

// ─── Status Badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: Student['status'] }) {
  const styles: Record<Student['status'], string> = {
    'Improved': 'bg-green-100 text-green-700',
    'Needs Attention': 'bg-orange-100 text-orange-700',
    'Not Started': 'bg-gray-100 text-gray-500',
  };
  return (
    <span className={`text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap ${styles[status]}`}>
      {status}
    </span>
  );
}

// ─── Class Overview Cards ─────────────────────────────────────────────────────

function OverviewCards({ students }: { students: Student[] }) {
  const active = students.filter(s => s.preScore > 0 && s.postScore > 0);
  const total = students.length;
  const avgPre = active.length ? Math.round(active.reduce((s, x) => s + x.preScore, 0) / active.length * 100 / 8) : 0;
  const avgPost = active.length ? Math.round(active.reduce((s, x) => s + x.postScore, 0) / active.length * 100 / 8) : 0;
  const improved = active.filter(s => s.postScore > s.preScore).length;
  const improvedPct = active.length ? Math.round((improved / active.length) * 100) : 0;

  const cards = [
    { icon: <Users className="w-5 h-5 text-white" />, bg: 'bg-indigo-500', label: 'Total Students', value: String(total), sub: `${active.length} completed both tests` },
    { icon: <FileText className="w-5 h-5 text-white" />, bg: 'bg-blue-500', label: 'Avg Pre-Test', value: `${avgPre}%`, sub: 'Class baseline' },
    { icon: <TrendingUp className="w-5 h-5 text-white" />, bg: 'bg-green-500', label: 'Avg Post-Test', value: `${avgPost}%`, sub: `+${avgPost - avgPre}% avg improvement` },
    { icon: <Star className="w-5 h-5 text-white" />, bg: 'bg-amber-500', label: 'Improvement Rate', value: `${improvedPct}%`, sub: `${improved} of ${active.length} students improved` },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      {cards.map((c, i) => (
        <div key={i} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${c.bg}`}>{c.icon}</div>
            <span className="text-xs font-semibold text-gray-500">{c.label}</span>
          </div>
          <p className="text-2xl font-bold text-gray-800">{c.value}</p>
          <p className="text-xs text-gray-400 mt-1">{c.sub}</p>
        </div>
      ))}
    </div>
  );
}

// ─── Question Breakdown Table ─────────────────────────────────────────────────

interface QuestionBreakdownTableProps {
  answers: EnrichedTestAnswer[];
  testQuestions: TestQuestion[];
}

function QuestionBreakdownTable({ answers, testQuestions }: QuestionBreakdownTableProps) {
  const questionById = React.useMemo(
    () => Object.fromEntries(testQuestions.map(q => [q.id, q])),
    [testQuestions],
  );
  const questionByOrder = React.useMemo(
    () => Object.fromEntries(testQuestions.map(q => [q.sort_order, q])),
    [testQuestions],
  );

  const sorted = [...answers].sort((a, b) => a.questionNum - b.questionNum);

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-100">
      <table className="w-full text-xs">
        <thead>
          <tr className="bg-gray-50 text-gray-400 font-semibold uppercase tracking-wide text-[10px]">
            <th className="px-2 py-2 text-center w-6">Q</th>
            <th className="px-2 py-2 text-center">Student</th>
            <th className="px-2 py-2 text-center">Correct</th>
            <th className="px-2 py-2 text-left">Misconception</th>
            <th className="px-2 py-2 text-center w-7"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {sorted.map(a => {
            const tq = a.questionId ? questionById[a.questionId] : questionByOrder[a.questionNum];
            const studentAns = formatFraction(a.studentNumerator, a.studentDenominator);
            const correctAns = tq
              ? formatFraction(tq.correct_numerator, tq.correct_denominator)
              : '—';
            const mType = a.misconceptionType as NonNullable<MisconceptionType> | null;
            const label = a.isCorrect
              ? null
              : mType
                ? (MISCONCEPTION_LABELS[mType] ?? a.misconceptionType)
                : 'Other';
            const badgeColor = mType && !a.isCorrect
              ? (MISCONCEPTION_COLORS[mType] ?? '#6b7280')
              : null;

            return (
              <tr key={`${a.testType}-${a.questionNum}`} className={!a.isCorrect ? 'bg-red-50/30' : ''}>
                <td className="px-2 py-2 text-center font-bold text-gray-500">{a.questionNum}</td>
                <td className="px-2 py-2 text-center font-mono font-semibold text-gray-700">{studentAns}</td>
                <td className="px-2 py-2 text-center font-mono text-gray-400">{correctAns}</td>
                <td className="px-2 py-2">
                  {label ? (
                    <span
                      className="inline-block px-1.5 py-0.5 rounded text-white text-[10px] font-semibold leading-tight"
                      style={{ backgroundColor: badgeColor ?? '#6b7280' }}
                    >
                      {label}
                    </span>
                  ) : (
                    <span className="text-gray-300 text-[10px]">correct</span>
                  )}
                </td>
                <td className="px-2 py-2 text-center">
                  {a.isCorrect
                    ? <CheckCircle className="w-3.5 h-3.5 text-green-500 mx-auto" />
                    : <XCircle className="w-3.5 h-3.5 text-red-400 mx-auto" />}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ─── Individual Student Panel ─────────────────────────────────────────────────

interface StudentPanelProps {
  student: Student | null;
  note: string;
  onNoteChange: (v: string) => void;
  onClose: () => void;
  studentAnswers: EnrichedTestAnswer[];
  testQuestions: TestQuestion[];
}

function StudentPanel({ student, note, onNoteChange, onClose, studentAnswers, testQuestions }: StudentPanelProps) {
  const isOpen = student !== null;
  const preAnswers = studentAnswers
    .filter(a => a.testType === 'pre')
    .sort((a, b) => a.questionNum - b.questionNum);
  const postAnswers = studentAnswers
    .filter(a => a.testType === 'post')
    .sort((a, b) => a.questionNum - b.questionNum);

  return (
    <>
      {isOpen && <div className="fixed inset-0 bg-black/20 z-30" onClick={onClose} />}
      <div
        className={`fixed top-0 right-0 h-full w-96 max-w-full bg-white shadow-2xl z-40 flex flex-col transition-transform duration-300 ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {student && (
          <>
            <div
              className="flex items-center justify-between px-6 py-5 border-b border-white/10"
              style={{ backgroundColor: '#5C35A0' }}
            >
              <div>
                <h3 className="text-white font-bold text-lg leading-tight">{student.name}</h3>
                <div className="mt-1"><StatusBadge status={student.status} /></div>
              </div>
              <button onClick={onClose} className="text-white/70 hover:text-white transition-colors ml-2 flex-shrink-0">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {/* Score comparison */}
              <div className="flex items-center justify-center gap-6 mb-6 p-4 bg-gray-50 rounded-2xl">
                <div className="text-center">
                  <div className="text-xs text-gray-500 font-semibold mb-1">Pre-Test</div>
                  <div className="text-3xl font-bold" style={{ color: '#5C35A0' }}>
                    {student.preScore}<span className="text-lg text-gray-400">/8</span>
                  </div>
                  <div className="text-xs text-gray-400">{Math.round((student.preScore / 8) * 100)}%</div>
                </div>
                <div className="flex flex-col items-center">
                  <TrendingUp className="w-6 h-6 text-green-500" />
                  <span className={`text-sm font-bold mt-1 ${student.postScore > student.preScore ? 'text-green-600' : 'text-red-500'}`}>
                    {student.postScore > student.preScore ? '+' : ''}{student.postScore - student.preScore}
                  </span>
                </div>
                <div className="text-center">
                  <div className="text-xs text-gray-500 font-semibold mb-1">Post-Test</div>
                  <div className="text-3xl font-bold" style={{ color: '#F5A623' }}>
                    {student.postScore}<span className="text-lg text-gray-400">/8</span>
                  </div>
                  <div className="text-xs text-gray-400">{Math.round((student.postScore / 8) * 100)}%</div>
                </div>
              </div>

              {/* Misconception breakdown */}
              <h4 className="font-bold text-gray-700 text-sm mb-3 flex items-center gap-2">
                <Brain className="w-4 h-4 text-indigo-400" />
                Misconception Breakdown
              </h4>
              <div className="space-y-2.5 mb-6">
                {(() => {
                  const profile = buildMisconceptionProfile(student.misconceptionCounts);
                  return MISCONCEPTION_TYPES_LIST.map(mt => {
                    const count = student.misconceptionCounts[mt.key];
                    const level = count > 0 ? profile[mt.key] : undefined;
                    return (
                      <div key={mt.key} className="flex items-center gap-3">
                        <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: mt.color }} />
                        <span className="text-xs text-gray-600 flex-1 truncate">{mt.label}</span>
                        <div className="w-16 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{ width: `${Math.min(100, (count / 5) * 100)}%`, backgroundColor: mt.color }}
                          />
                        </div>
                        <span className="text-xs font-bold text-gray-600 w-3 text-right">{count}</span>
                        {level ? (
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded w-8 text-center ${
                            level === 'high' ? 'bg-red-100 text-red-600' :
                            level === 'medium' ? 'bg-orange-100 text-orange-600' :
                            'bg-yellow-50 text-yellow-600'
                          }`}>
                            {level === 'high' ? 'High' : level === 'medium' ? 'Med' : 'Low'}
                          </span>
                        ) : (
                          <span className="w-8" />
                        )}
                      </div>
                    );
                  });
                })()}
              </div>

              {/* Per-question breakdown */}
              {(preAnswers.length > 0 || postAnswers.length > 0) && (
                <div className="mb-6">
                  <h4 className="font-bold text-gray-700 text-sm mb-3 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-indigo-400" />
                    Question Breakdown
                  </h4>
                  {preAnswers.length > 0 && (
                    <div className="mb-4">
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Pre-Test</p>
                      <QuestionBreakdownTable answers={preAnswers} testQuestions={testQuestions} />
                    </div>
                  )}
                  {postAnswers.length > 0 && (
                    <div>
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Post-Test</p>
                      <QuestionBreakdownTable answers={postAnswers} testQuestions={testQuestions} />
                    </div>
                  )}
                </div>
              )}

              {/* Teacher note */}
              <h4 className="font-bold text-gray-700 text-sm mb-2">Teacher Notes (private)</h4>
              <textarea
                value={note}
                onChange={e => onNoteChange(e.target.value)}
                placeholder="Add a private note about this student..."
                rows={4}
                className="w-full border border-gray-200 rounded-xl p-3 text-sm text-gray-700 placeholder-gray-300 focus:outline-none focus:border-indigo-400 resize-none transition-colors"
              />
            </div>
          </>
        )}
      </div>
    </>
  );
}

// ─── Overview Tab ─────────────────────────────────────────────────────────────

interface OverviewTabProps {
  students: Student[];
  onSelectStudent: (s: Student) => void;
}

function OverviewTab({ students, onSelectStudent }: OverviewTabProps) {
  const [atRiskOnly, setAtRiskOnly] = useState(false);
  const displayed = atRiskOnly ? students.filter(s => s.isAtRisk) : students;

  return (
    <div>
      <OverviewCards students={students} />

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 flex-wrap gap-3">
          <h3 className="font-bold text-gray-800 flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-500" />
            Student List
            <span className="text-xs text-gray-400 font-normal ml-1">{displayed.length} student{displayed.length !== 1 ? 's' : ''}</span>
          </h3>
          <button
            onClick={() => setAtRiskOnly(v => !v)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
              atRiskOnly ? 'text-white shadow-md' : 'bg-orange-50 text-orange-600 hover:bg-orange-100'
            }`}
            style={atRiskOnly ? { backgroundColor: '#F5A623' } : {}}
          >
            <AlertTriangle className="w-4 h-4" />
            {atRiskOnly ? 'Show All Students' : 'Show At-Risk Only'}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                <th className="px-6 py-3 text-left">Name</th>
                <th className="px-4 py-3 text-center">Pre-Test</th>
                <th className="px-4 py-3 text-center">Post-Test</th>
                <th className="px-4 py-3 text-center">Improvement</th>
                <th className="px-4 py-3 text-left hidden lg:table-cell">Top Misconception</th>
                <th className="px-4 py-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {displayed.map(s => {
                const improvement = s.postScore - s.preScore;
                return (
                  <tr
                    key={s.id}
                    onClick={() => onSelectStudent(s)}
                    className={`cursor-pointer transition-colors ${
                      s.isAtRisk && atRiskOnly ? 'bg-red-50 hover:bg-red-100' : 'hover:bg-indigo-50'
                    }`}
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
                          style={{ backgroundColor: '#5C35A0' }}
                        >
                          {s.name.charAt(0)}
                        </div>
                        <div>
                          <div className="font-semibold text-sm text-gray-800">{s.name}</div>
                          <div className="text-xs text-gray-400">{s.classCode}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-center">
                      <span className="font-bold text-gray-600">{s.preScore}/8</span>
                      <div className="text-xs text-gray-400">{Math.round((s.preScore / 8) * 100)}%</div>
                    </td>
                    <td className="px-4 py-4 text-center">
                      <span className="font-bold text-gray-800">{s.postScore}/8</span>
                      <div className="text-xs text-gray-400">{Math.round((s.postScore / 8) * 100)}%</div>
                    </td>
                    <td className="px-4 py-4 text-center">
                      <span className={`font-bold flex items-center justify-center gap-0.5 text-sm ${
                        improvement > 0 ? 'text-green-600' : improvement < 0 ? 'text-red-500' : 'text-gray-400'
                      }`}>
                        {improvement > 0 && <ChevronUp className="w-4 h-4" />}
                        {improvement < 0 && <ChevronDown className="w-4 h-4" />}
                        {improvement > 0 ? `+${improvement}` : improvement}
                      </span>
                    </td>
                    <td className="px-4 py-4 hidden lg:table-cell">
                      <span className="text-sm text-gray-600">{s.topMisconception}</span>
                    </td>
                    <td className="px-4 py-4 text-center">
                      <StatusBadge status={s.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── Heatmap Tab ──────────────────────────────────────────────────────────────

function HeatmapTab({ students }: { students: Student[] }) {
  const active = students.filter(s => s.preScore > 0 || s.postScore > 0);

  const getCellStyle = (count: number, color: string): React.CSSProperties => {
    if (count === 0) return { backgroundColor: '#f9fafb' };
    const opacity = Math.min(1, 0.2 + (count / 5) * 0.8);
    return { backgroundColor: color, opacity };
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
      <div className="px-6 py-5 border-b border-gray-100">
        <h3 className="font-bold text-gray-800 flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-indigo-500" />
          Misconception Heatmap
        </h3>
        <p className="text-gray-400 text-xs mt-1">
          Color intensity = number of errors per student. Darker = more errors. Click a cell to see details.
        </p>
      </div>

      <div className="overflow-x-auto p-6">
        <div className="inline-block min-w-full">
          {/* Column headers */}
          <div className="flex gap-1 mb-1">
            <div className="w-44 flex-shrink-0" />
            {MISCONCEPTION_TYPES_LIST.map(mt => (
              <div key={mt.key} className="w-24 flex-shrink-0 text-center">
                <span className="text-xs font-bold" style={{ color: mt.color }}>{mt.short}</span>
              </div>
            ))}
          </div>

          {/* Student rows */}
          {active.map(s => (
            <div key={s.id} className="flex gap-1 mb-1 items-center">
              <div className="w-44 flex-shrink-0 pr-3">
                <span className="text-xs font-semibold text-gray-700 truncate block">{s.name}</span>
              </div>
              {MISCONCEPTION_TYPES_LIST.map(mt => {
                const count = s.misconceptionCounts[mt.key];
                return (
                  <div
                    key={mt.key}
                    className="w-24 flex-shrink-0 h-10 flex items-center justify-center rounded-lg border border-gray-100"
                    style={getCellStyle(count, mt.color)}
                    title={`${s.name} — ${mt.label}: ${count} error${count !== 1 ? 's' : ''}`}
                  >
                    <span className={`text-xs font-bold ${count > 0 ? 'text-white' : 'text-gray-300'}`}>
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="px-6 py-4 border-t border-gray-100 flex items-center gap-4 flex-wrap">
        <span className="text-xs text-gray-500 font-semibold">Errors:</span>
        {[0, 1, 2, 3, 4].map(n => (
          <div key={n} className="flex items-center gap-1.5">
            <div
              className="w-6 h-6 rounded border border-gray-200 flex items-center justify-center"
              style={n === 0 ? { backgroundColor: '#f9fafb' } : { backgroundColor: '#8b5cf6', opacity: 0.2 + (n / 5) * 0.8 }}
            >
              <span className={`text-[10px] font-bold ${n > 0 ? 'text-white' : 'text-gray-300'}`}>{n}</span>
            </div>
            <span className="text-xs text-gray-400">{n === 0 ? 'None' : n === 4 ? '4+' : ''}</span>
          </div>
        ))}
        <span className="text-xs text-gray-400 ml-2">Hover cells for details</span>
      </div>
    </div>
  );
}

// ─── Practice Progress Tab ───────────────────────────────────────────────────

interface PracticeProgressTabProps {
  students: Student[];
}

function PracticeProgressTab({ students }: PracticeProgressTabProps) {
  const [selectedId, setSelectedId] = useState<string>('');
  const [sessions, setSessions] = useState<Session[]>([]);
  const [allAnswers, setAllAnswers] = useState<SessionAnswer[]>([]);
  const [loading, setLoading] = useState(false);

  const selectedStudent = students.find(s => s.id === selectedId) ?? null;

  useEffect(() => {
    if (!selectedId) return;
    setLoading(true);
    setSessions([]);
    setAllAnswers([]);

    const fetchPractice = async () => {
      const { data: sessionsData } = await supabase
        .from('sessions')
        .select('*')
        .eq('student_id', selectedId)
        .order('created_at', { ascending: true });

      const s = sessionsData ?? [];
      setSessions(s);

      if (s.length > 0) {
        const ids = s.map(x => x.id);
        const { data: answersData } = await supabase
          .from('session_answers')
          .select('*')
          .in('session_id', ids);
        setAllAnswers(answersData ?? []);
      }

      setLoading(false);
    };

    fetchPractice();
  }, [selectedId]);

  const totalPoints = sessions.reduce((sum, s) => sum + s.score, 0);
  const totalAnswers = allAnswers.length;
  const correctAnswers = allAnswers.filter(a => a.is_correct).length;
  const accuracy = totalAnswers > 0 ? Math.round((correctAnswers / totalAnswers) * 100) : 0;
  const bestScore = sessions.length > 0 ? Math.max(...sessions.map(s => s.score)) : 0;

  const scoreChartData = sessions.map((s, i) => ({
    name: `S${i + 1}`,
    score: s.score,
    accuracy: s.questions_answered > 0 ? Math.round((s.correct_answers / s.questions_answered) * 100) : 0,
  }));

  const misconceptionCounts: Record<string, number> = {};
  allAnswers.forEach(a => {
    if (!a.is_correct && a.misconception_type) {
      misconceptionCounts[a.misconception_type] = (misconceptionCounts[a.misconception_type] || 0) + 1;
    }
  });
  const misconceptionData = Object.entries(misconceptionCounts).map(([type, count]) => ({
    name: MISCONCEPTION_LABELS[type as NonNullable<MisconceptionType>] ?? type,
    type,
    count,
    color: MISCONCEPTION_COLORS[type as NonNullable<MisconceptionType>] ?? '#6b7280',
  }));

  return (
    <div>
      {/* Student selector */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 mb-6 flex items-center gap-4 flex-wrap">
        <Users className="w-5 h-5 text-indigo-500 flex-shrink-0" />
        <span className="text-sm font-semibold text-gray-700">Select Student:</span>
        <select
          value={selectedId}
          onChange={e => setSelectedId(e.target.value)}
          className="border border-gray-200 rounded-xl px-4 py-2 text-sm text-gray-700 focus:outline-none focus:border-indigo-400 bg-white min-w-[220px]"
        >
          <option value="">— Choose a student —</option>
          {students.map(s => (
            <option key={s.id} value={s.id}>{s.name} ({s.classCode})</option>
          ))}
        </select>
      </div>

      {/* Empty state */}
      {!selectedId && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 py-20 text-center">
          <Activity className="w-14 h-14 text-gray-200 mx-auto mb-4" />
          <p className="text-gray-400 font-semibold">Select a student to view their practice progress</p>
        </div>
      )}

      {/* Loading */}
      {selectedId && loading && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin" style={{ color: '#5C35A0' }} />
        </div>
      )}

      {/* No sessions */}
      {selectedId && !loading && sessions.length === 0 && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 py-20 text-center">
          <BarChart3 className="w-14 h-14 text-gray-200 mx-auto mb-4" />
          <p className="text-gray-500 font-semibold text-lg mb-1">No Practice Sessions Yet</p>
          <p className="text-gray-400 text-sm">{selectedStudent?.name} hasn't completed any practice sessions.</p>
        </div>
      )}

      {/* Progress content */}
      {selectedId && !loading && sessions.length > 0 && (
        <>
          {/* Stat cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {[
              { icon: <Trophy className="w-5 h-5 text-white" />, bg: 'bg-amber-500', label: 'Total Points', value: String(totalPoints) },
              { icon: <Target className="w-5 h-5 text-white" />, bg: 'bg-green-500', label: 'Overall Accuracy', value: `${accuracy}%` },
              { icon: <TrendingUp className="w-5 h-5 text-white" />, bg: 'bg-indigo-500', label: 'Best Score', value: String(bestScore) },
              { icon: <Calendar className="w-5 h-5 text-white" />, bg: 'bg-purple-500', label: 'Sessions', value: String(sessions.length) },
            ].map((c, i) => (
              <div key={i} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
                <div className="flex items-center gap-3 mb-3">
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${c.bg}`}>{c.icon}</div>
                  <span className="text-xs font-semibold text-gray-500">{c.label}</span>
                </div>
                <p className="text-2xl font-bold text-gray-800">{c.value}</p>
              </div>
            ))}
          </div>

          {/* Score history chart */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 mb-6">
            <h3 className="font-bold text-gray-800 mb-1 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-indigo-500" />
              Score History
            </h3>
            <p className="text-gray-400 text-xs mb-4">Score and accuracy per practice session</p>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={scoreChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} unit="%" />
                  <Tooltip
                    contentStyle={{ borderRadius: '10px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Line yAxisId="left" type="monotone" dataKey="score" stroke="#5C35A0" strokeWidth={3} dot={{ fill: '#5C35A0', r: 5 }} name="Score" />
                  <Line yAxisId="right" type="monotone" dataKey="accuracy" stroke="#22c55e" strokeWidth={2} strokeDasharray="5 5" dot={{ fill: '#22c55e', r: 4 }} name="Accuracy %" />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-center gap-6 mt-3">
              <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-sm" style={{ backgroundColor: '#5C35A0' }} /><span className="text-xs text-gray-500">Score</span></div>
              <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-sm bg-green-500" /><span className="text-xs text-gray-500">Accuracy %</span></div>
            </div>
          </div>

          {/* Misconception chart */}
          {misconceptionData.length > 0 && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 mb-6">
              <h3 className="font-bold text-gray-800 mb-1 flex items-center gap-2">
                <Brain className="w-5 h-5 text-indigo-400" />
                Common Mistakes
              </h3>
              <p className="text-gray-400 text-xs mb-4">Misconception type frequency across all practice sessions</p>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={misconceptionData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis dataKey="name" type="category" width={140} tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{ borderRadius: '10px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    />
                    <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                      {misconceptionData.map((entry, i) => (
                        <Cell key={i} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Session history */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100">
              <h3 className="font-bold text-gray-800 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-indigo-500" />
                Session History
                <span className="text-xs text-gray-400 font-normal ml-1">{sessions.length} session{sessions.length !== 1 ? 's' : ''}</span>
              </h3>
            </div>
            <div className="divide-y divide-gray-50">
              {sessions.slice().reverse().map((session, i) => {
                const num = sessions.length - i;
                const acc = session.questions_answered > 0
                  ? Math.round((session.correct_answers / session.questions_answered) * 100)
                  : 0;
                return (
                  <div key={session.id} className="flex items-center justify-between px-6 py-4">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold text-white flex-shrink-0" style={{ backgroundColor: '#5C35A0' }}>
                        #{num}
                      </div>
                      <div>
                        <p className="font-semibold text-sm text-gray-700">
                          {new Date(session.created_at).toLocaleDateString('en-MY', { weekday: 'short', month: 'short', day: 'numeric' })}
                        </p>
                        <p className="text-xs text-gray-400 capitalize">{session.difficulty} difficulty</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="text-center">
                        <p className="text-base font-bold text-indigo-600">{session.score}</p>
                        <p className="text-xs text-gray-400">pts</p>
                      </div>
                      <div className="text-center">
                        <p className="text-base font-bold text-green-600">{acc}%</p>
                        <p className="text-xs text-gray-400">accuracy</p>
                      </div>
                      <div className="text-center">
                        <p className="text-base font-bold text-amber-600">{session.correct_answers}/{session.questions_answered}</p>
                        <p className="text-xs text-gray-400">correct</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ─── Student Report Tab ──────────────────────────────────────────────────────

function formatTimeSec(ms: number): string {
  const totalSec = Math.round(ms / 1000);
  const m = Math.floor(totalSec / 60).toString().padStart(2, '0');
  const s = (totalSec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

interface ReportStatCardProps {
  icon: React.ReactNode;
  iconBg: string;
  title: string;
  pre: string;
  post: string;
  delta: string;
  deltaPositive: boolean;
}

function ReportStatCard({ icon, iconBg, title, pre, post, delta, deltaPositive }: ReportStatCardProps) {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${iconBg}`}>{icon}</div>
        <span className="text-sm font-semibold text-gray-500">{title}</span>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-lg font-bold text-gray-400">{pre}</span>
        <ArrowRight className="w-4 h-4 text-gray-300 flex-shrink-0" />
        <span className="text-xl font-bold text-gray-800">{post}</span>
      </div>
      <span className={`text-xs font-bold ${deltaPositive ? 'text-green-600' : 'text-red-500'}`}>{delta}</span>
    </div>
  );
}

interface StudentReportTabProps {
  students: Student[];
}

function StudentReportTab({ students }: StudentReportTabProps) {
  const [selectedId, setSelectedId] = useState<string>('');
  const [testData, setTestData] = useState<{
    preSession: TestSession;
    postSession: TestSession;
    preAnswers: TestAnswer[];
    postAnswers: TestAnswer[];
  } | null>(null);
  const [loading, setLoading] = useState(false);

  const selectedStudent = students.find(s => s.id === selectedId) ?? null;

  useEffect(() => {
    if (!selectedId) { setTestData(null); return; }
    setLoading(true);
    setTestData(null);

    const fetchReport = async () => {
      const { data: testSessions } = await supabase
        .from('test_sessions')
        .select('*')
        .eq('student_id', selectedId)
        .in('test_type', ['pre', 'post'])
        .order('created_at', { ascending: false });

      if (testSessions?.length) {
        const preSession = testSessions.find((s: TestSession) => s.test_type === 'pre');
        const postSession = testSessions.find((s: TestSession) => s.test_type === 'post');

        if (preSession && postSession) {
          const [preAnswersRes, postAnswersRes] = await Promise.all([
            supabase.from('test_answers').select('*').eq('session_id', preSession.id).order('question_num'),
            supabase.from('test_answers').select('*').eq('session_id', postSession.id).order('question_num'),
          ]);
          setTestData({
            preSession,
            postSession,
            preAnswers: preAnswersRes.data ?? [],
            postAnswers: postAnswersRes.data ?? [],
          });
        }
      }
      setLoading(false);
    };

    fetchReport();
  }, [selectedId]);

  const totalQ = 8;

  const renderReport = () => {
    if (!testData) return null;
    const { preSession, postSession, preAnswers, postAnswers } = testData;
    const preScore = preSession.score;
    const postScore = postSession.score;
    const preAccuracy = Math.round((preScore / totalQ) * 100);
    const postAccuracy = Math.round((postScore / totalQ) * 100);
    const scoreDelta = postScore - preScore;
    const accuracyDelta = postAccuracy - preAccuracy;

    const preTimeMs = preSession.started_at && preSession.completed_at
      ? new Date(preSession.completed_at).getTime() - new Date(preSession.started_at).getTime()
      : 0;
    const postTimeMs = postSession.started_at && postSession.completed_at
      ? new Date(postSession.completed_at).getTime() - new Date(postSession.started_at).getTime()
      : 0;
    const timeDelta = preTimeMs - postTimeMs;

    const counts: Record<string, { pre: number; post: number }> = {};
    MISCONCEPTION_ORDER.forEach(t => { counts[t] = { pre: 0, post: 0 }; });
    preAnswers.forEach((a: TestAnswer) => {
      const mt = a.misconception_type as NonNullable<MisconceptionType> | null;
      if (mt && mt in counts) counts[mt].pre++;
    });
    postAnswers.forEach((a: TestAnswer) => {
      const mt = a.misconception_type as NonNullable<MisconceptionType> | null;
      if (mt && mt in counts) counts[mt].post++;
    });

    const misconceptionRows = MISCONCEPTION_ORDER.map(type => ({
      type,
      label: MISCONCEPTION_LABELS[type],
      color: MISCONCEPTION_COLORS[type],
      pre: counts[type].pre,
      post: counts[type].post,
      improvement: counts[type].pre - counts[type].post,
    }));

    const chartData = [
      { name: 'Pre-Test', score: preAccuracy },
      { name: 'Post-Test', score: postAccuracy },
    ];

    const improved = scoreDelta > 0;
    const summaryMessage = improved
      ? 'Excellent progress! Keep up the great work.'
      : scoreDelta === 0
      ? "Keep practicing — they'll improve!"
      : "Don't give up! Every mistake is a lesson.";

    return (
      <>
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 bg-amber-400 rounded-2xl flex items-center justify-center shadow-md">
            <Trophy className="w-7 h-7 text-white" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-800">Summary of {selectedStudent?.name}'s Progress</h2>
            <p className="text-gray-500 text-sm">Pre-Test vs Post-Test comparison</p>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <ReportStatCard
            icon={<Target className="w-5 h-5 text-white" />}
            iconBg="bg-indigo-500"
            title="Score Improvement"
            pre={`${preScore} / ${totalQ}`}
            post={`${postScore} / ${totalQ}`}
            delta={scoreDelta >= 0 ? `+${scoreDelta} points improvement!` : `${scoreDelta} points`}
            deltaPositive={scoreDelta >= 0}
          />
          <ReportStatCard
            icon={<TrendingUp className="w-5 h-5 text-white" />}
            iconBg="bg-green-500"
            title="Accuracy Improvement"
            pre={`${preAccuracy}%`}
            post={`${postAccuracy}%`}
            delta={accuracyDelta >= 0 ? `+${accuracyDelta}% improvement!` : `${accuracyDelta}%`}
            deltaPositive={accuracyDelta >= 0}
          />
          <ReportStatCard
            icon={<Clock className="w-5 h-5 text-white" />}
            iconBg="bg-blue-500"
            title="Time Taken"
            pre={formatTimeSec(preTimeMs)}
            post={formatTimeSec(postTimeMs)}
            delta={timeDelta > 0 ? 'Student is faster!' : timeDelta === 0 ? 'Same speed' : 'Took a bit longer'}
            deltaPositive={timeDelta >= 0}
          />
          <ReportStatCard
            icon={<CheckCircle className="w-5 h-5 text-white" />}
            iconBg="bg-amber-500"
            title="Questions Attempted"
            pre={`${preAnswers.length} / ${totalQ}`}
            post={`${postAnswers.length} / ${totalQ}`}
            delta={preAnswers.length === totalQ && postAnswers.length === totalQ ? 'Great consistency!' : 'Keep going!'}
            deltaPositive={true}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
            <h3 className="font-bold text-gray-800 mb-1 flex items-center gap-2">
              <Brain className="w-5 h-5 text-indigo-500" />
              Misconception Breakdown
            </h3>
            <p className="text-gray-400 text-xs mb-4">Number of errors per misconception type</p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-gray-400 border-b border-gray-100">
                    <th className="text-left pb-2 font-semibold">Misconception Type</th>
                    <th className="text-center pb-2 font-semibold w-20">Pre-Test</th>
                    <th className="text-center pb-2 font-semibold w-20">Post-Test</th>
                    <th className="text-center pb-2 font-semibold w-24">Improvement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {misconceptionRows.map(row => (
                    <tr key={row.type}>
                      <td className="py-2">
                        <div className="flex items-center gap-2">
                          <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: row.color }} />
                          <span className="text-gray-700 text-xs font-medium">{row.label}</span>
                        </div>
                      </td>
                      <td className="py-2 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <span className="font-bold text-gray-700">{row.pre}</span>
                          {row.pre > 0 && (
                            <div className="w-12 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                              <div className="h-full rounded-full" style={{ width: `${Math.min(100, (row.pre / 4) * 100)}%`, backgroundColor: row.color }} />
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="py-2 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <span className="font-bold text-gray-700">{row.post}</span>
                          {row.post > 0 && (
                            <div className="w-12 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                              <div className="h-full rounded-full" style={{ width: `${Math.min(100, (row.post / 4) * 100)}%`, backgroundColor: row.color }} />
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="py-2 text-center">
                        {row.improvement > 0 && <span className="text-green-600 font-bold text-xs">-{row.improvement} ↓</span>}
                        {row.improvement < 0 && <span className="text-red-500 font-bold text-xs">+{Math.abs(row.improvement)} ↑</span>}
                        {row.improvement === 0 && row.pre === 0 && <span className="text-gray-300 text-xs">—</span>}
                        {row.improvement === 0 && row.pre > 0 && <span className="text-gray-400 font-bold text-xs">0</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex items-center gap-2 bg-amber-50 rounded-lg px-3 py-2">
              <Star className="w-4 h-4 text-amber-500 flex-shrink-0" />
              <p className="text-amber-700 text-xs">Fewer mistakes = better understanding of fractions!</p>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 flex-1">
              <h3 className="font-bold text-gray-800 mb-1 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-green-500" />
                Performance Improvement
              </h3>
              <p className="text-gray-400 text-xs mb-4">Score (%) — Pre-Test vs Post-Test</p>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} barCategoryGap="40%">
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fontWeight: 600 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                    <Tooltip
                      formatter={(value) => [`${value}%`, 'Score']}
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    />
                    <Bar dataKey="score" radius={[6, 6, 0, 0]}>
                      {chartData.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={index === 0 ? '#5C35A0' : '#F5A623'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div
              className="rounded-2xl p-5 text-white flex items-center gap-4"
              style={{ backgroundColor: improved ? '#5C35A0' : '#6b7280' }}
            >
              <div className="text-4xl flex-shrink-0">🧠</div>
              <div>
                <div className="font-bold flex items-center gap-1 mb-1">
                  {improved ? 'Excellent Progress!' : 'Keep Practicing!'}
                  {improved && <Star className="w-4 h-4 text-amber-300" />}
                </div>
                <p className="text-white/90 text-sm">{summaryMessage}</p>
                {improved && <p className="text-white/70 text-xs mt-1">Keep up the great work and continue practicing!</p>}
              </div>
            </div>
          </div>
        </div>
      </>
    );
  };

  return (
    <div>
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 mb-6 flex items-center gap-4 flex-wrap">
        <Users className="w-5 h-5 text-indigo-500 flex-shrink-0" />
        <span className="text-sm font-semibold text-gray-700">Select Student:</span>
        <select
          value={selectedId}
          onChange={e => setSelectedId(e.target.value)}
          className="border border-gray-200 rounded-xl px-4 py-2 text-sm text-gray-700 focus:outline-none focus:border-indigo-400 bg-white min-w-[220px]"
        >
          <option value="">— Choose a student —</option>
          {students.map(s => (
            <option key={s.id} value={s.id}>{s.name} ({s.classCode})</option>
          ))}
        </select>
      </div>

      {!selectedId && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 py-20 text-center">
          <FileText className="w-14 h-14 text-gray-200 mx-auto mb-4" />
          <p className="text-gray-400 font-semibold">Select a student to view their report</p>
        </div>
      )}

      {selectedId && loading && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin" style={{ color: '#5C35A0' }} />
        </div>
      )}

      {selectedId && !loading && !testData && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 py-20 text-center">
          <Trophy className="w-14 h-14 text-gray-200 mx-auto mb-4" />
          <p className="text-gray-500 font-semibold text-lg mb-1">No Test Report Available</p>
          <p className="text-gray-400 text-sm">{selectedStudent?.name} has not completed both the Pre-Test and Post-Test yet.</p>
        </div>
      )}

      {selectedId && !loading && testData && renderReport()}
    </div>
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────

export function TeacherDashboard() {
  const { teacher, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [teacherNotes, setTeacherNotes] = useState<Record<string, string>>({});
  const [students, setStudents] = useState<Student[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [testQuestions, setTestQuestions] = useState<TestQuestion[]>([]);
  const [studentAnswersMap, setStudentAnswersMap] = useState<Record<string, EnrichedTestAnswer[]>>({});

  useEffect(() => {
    if (!teacher) return;
    setLoadingStudents(true);

    const fetchData = async () => {
      const { data: classCodes } = await supabase
        .from('class_codes')
        .select('code')
        .eq('teacher_id', teacher.id);

      const codes = classCodes?.map(c => c.code) ?? [];

      // If teacher has assigned class codes use them; otherwise show all students
      const baseQuery = supabase.from('students').select('*');
      const { data: studentsData } = codes.length > 0
        ? await baseQuery.in('class_code', codes)
        : await baseQuery;

      if (!studentsData || studentsData.length === 0) {
        setStudents([]);
        setLoadingStudents(false);
        return;
      }

      const studentIds = studentsData.map(s => s.id);

      const { data: testSessions } = await supabase
        .from('test_sessions')
        .select('*')
        .in('student_id', studentIds);

      const allSessions = testSessions ?? [];
      const sessionIds = allSessions.map(s => s.id);

      const [testAnswersResult, testQuestionsResult] = await Promise.all([
        sessionIds.length > 0
          ? supabase.from('test_answers').select('*').in('session_id', sessionIds)
          : Promise.resolve({ data: [] as any[] }),
        supabase.from('test_questions').select('*').eq('is_active', true).order('sort_order'),
      ]);

      const allAnswers = testAnswersResult.data ?? [];
      const allTestQuestions = (testQuestionsResult.data ?? []) as TestQuestion[];
      setTestQuestions(allTestQuestions);

      const sessionTypeMap: Record<string, 'pre' | 'post'> = {};
      allSessions.forEach((s: any) => { sessionTypeMap[s.id] = s.test_type; });

      const answersMap: Record<string, EnrichedTestAnswer[]> = {};

      const mapped: Student[] = studentsData.map(student => {
        const studentSessions = allSessions.filter(s => s.student_id === student.id);
        const preSessions = studentSessions
          .filter(s => s.test_type === 'pre')
          .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        const postSessions = studentSessions
          .filter(s => s.test_type === 'post')
          .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

        const preScore = preSessions[0]?.score ?? 0;
        const postScore = postSessions[0]?.score ?? 0;

        // For breakdown table: answers from the most recent pre and post session only
        const latestSessionIds = new Set<string>();
        if (preSessions[0]) latestSessionIds.add(preSessions[0].id);
        if (postSessions[0]) latestSessionIds.add(postSessions[0].id);
        answersMap[student.id] = allAnswers
          .filter((a: any) => latestSessionIds.has(a.session_id))
          .map((a: any) => ({
            questionNum: a.question_num,
            questionId: a.question_id ?? null,
            studentNumerator: a.student_numerator ?? null,
            studentDenominator: a.student_denominator ?? null,
            isCorrect: a.is_correct,
            misconceptionType: a.misconception_type ?? null,
            testType: sessionTypeMap[a.session_id] ?? 'pre',
          }));

        const studentSessionIds = new Set(studentSessions.map(s => s.id));
        const studentAnswers = allAnswers.filter((a: any) => studentSessionIds.has(a.session_id));

        const misconceptionCounts: Student['misconceptionCounts'] = {
          adding_fractions: 0,
          whole_number_bias: 0,
          denominator_only: 0,
          numerator_only: 0,
          mixed_number_error: 0,
          unsimplified: 0,
          other: 0,
        };

        studentAnswers.forEach(a => {
          if (!a.is_correct && a.misconception_type) {
            const key = a.misconception_type as keyof typeof misconceptionCounts;
            if (key in misconceptionCounts) {
              misconceptionCounts[key]++;
            } else {
              misconceptionCounts.other++;
            }
          }
        });

        return {
          id: student.id,
          name: student.name,
          classCode: student.class_code,
          preScore,
          postScore,
          misconceptionCounts,
          topMisconception: getTopMisconception(misconceptionCounts),
          status: getStatus(preScore, postScore),
          isAtRisk: postScore <= 4 || postScore <= preScore,
          teacherNote: '',
        };
      });

      setStudents(mapped);
      setStudentAnswersMap(answersMap);
      setLoadingStudents(false);
    };

    fetchData();
  }, [teacher?.id]);

  const handleNoteChange = (note: string) => {
    if (!selectedStudent) return;
    setTeacherNotes(prev => ({ ...prev, [selectedStudent.id]: note }));
  };

  if (loadingStudents) {
    return (
      <div className="flex min-h-screen bg-gray-50 items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin" style={{ color: '#5C35A0' }} />
          <p className="text-gray-500 text-sm">Loading class data…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      <TeacherSidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onLogout={logout}
        teacherName={teacher?.username}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <div className="bg-white border-b border-gray-100 px-8 py-4 flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-xl font-bold text-gray-800">
              {activeTab === 'overview' ? 'Class Overview' : activeTab === 'heatmap' ? 'Misconception Heatmap' : activeTab === 'practice' ? "Students' Practice Progress" : "Student Report"}
            </h1>
            <p className="text-gray-400 text-sm">
              {activeTab === 'overview'
                ? 'Pre-test and post-test results for all students'
                : activeTab === 'heatmap'
                ? 'Error frequency by student and misconception type'
                : activeTab === 'practice'
                ? 'Select a student to view their practice session history'
                : "View a student's My Report summary"}
            </p>
          </div>
          <button
            onClick={() => downloadCSV(students)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-white text-sm font-semibold shadow-md hover:opacity-90 transition-all"
            style={{ backgroundColor: '#5C35A0' }}
          >
            <Download className="w-4 h-4" />
            Download Class Report
          </button>
        </div>

        <div className="flex-1 p-6 lg:p-8 overflow-y-auto">
          {activeTab === 'overview' && (
            <OverviewTab students={students} onSelectStudent={setSelectedStudent} />
          )}
          {activeTab === 'heatmap' && (
            <HeatmapTab students={students} />
          )}
          {activeTab === 'practice' && (
            <PracticeProgressTab students={students} />
          )}
          {activeTab === 'report' && (
            <StudentReportTab students={students} />
          )}
        </div>
      </div>

      <StudentPanel
        student={selectedStudent}
        note={selectedStudent ? (teacherNotes[selectedStudent.id] ?? '') : ''}
        onNoteChange={handleNoteChange}
        onClose={() => setSelectedStudent(null)}
        studentAnswers={selectedStudent ? (studentAnswersMap[selectedStudent.id] ?? []) : []}
        testQuestions={testQuestions}
      />
    </div>
  );
}
