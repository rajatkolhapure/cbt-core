import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';
import {
  CheckCircle2,
  XCircle,
  HelpCircle,
  ArrowLeft,
  FileText,
  LogOut,
  AlertTriangle,
  Clock,
} from 'lucide-react';

interface SectionSummary {
  sectionName: string;
  totalQuestions: number;
  attemptedCount: number;
  correctCount: number;
  incorrectCount: number;
  marksObtained: number;
  totalPossibleMarks: number;
  accuracy: number;
}

interface EvaluationData {
  marksObtained?: number;
  totalPossibleMarks?: number;
  percentage?: number;
  accuracy?: number;
  correctCount?: number;
  incorrectCount?: number;
  unansweredCount?: number;
  sectionSummaries?: SectionSummary[];
}

interface ResultPayload {
  pending?: boolean;
  message?: string;
  submittedAt?: string;
  releaseAt?: string | null;
  evaluation?: EvaluationData;
  attempt?: {
    id?: string;
    submittedAt?: string;
  };
  exam?: {
    id?: string;
    title?: string;
  };
}

export const ExamResultPage: React.FC = () => {
  const { attemptId } = useParams<{ attemptId: string }>();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [resultData, setResultData] = useState<ResultPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [countdownText, setCountdownText] = useState<string>('');

  const fetchResults = async () => {
    if (!attemptId) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await api.get(`/attempts/${attemptId}/result`);
      setResultData(res.data);
    } catch (err) {
      console.error('Failed to load result:', err);
      setLoadError('Unable to retrieve scorecard for this attempt.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchResults();
  }, [attemptId]);

  useEffect(() => {
    if (!resultData?.pending || !resultData?.releaseAt) {
      setCountdownText('');
      return;
    }

    const targetMs = new Date(resultData.releaseAt).getTime();
    const updateCountdown = () => {
      const diff = targetMs - Date.now();
      if (diff <= 0) {
        setCountdownText('00:00:00');
        fetchResults();
        return false;
      }
      const days = Math.floor(diff / 86_400_000);
      const hours = Math.floor((diff % 86_400_000) / 3_600_000);
      const mins = Math.floor((diff % 3_600_000) / 60_000);
      const secs = Math.floor((diff % 60_000) / 1000);
      const hms = [hours, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
      setCountdownText(days > 0 ? `${days}d ${hms}` : hms);
      return true;
    };

    if (!updateCountdown()) return;
    const interval = setInterval(() => {
      if (!updateCountdown()) clearInterval(interval);
    }, 1000);
    return () => clearInterval(interval);
  }, [resultData?.pending, resultData?.releaseAt]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const candidateName = user?.name || 'Candidate';
  const candidateEmail = user?.email || 'student@cbt.com';
  const candidateInitials =
    candidateName
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'ST';

  const evaluation = resultData?.evaluation || {};
  const attempt = resultData?.attempt || {};
  const exam = resultData?.exam || {};

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#0B0F17] text-[#F3F4F6] selection:bg-[#C85A32]/40 font-sans">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12 pb-14">
        {/* Top Masthead matching HomeOverview */}
        <header className="flex min-h-[86px] items-center justify-between border-b border-[#263044]/70">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl border border-[#D4A373]/35 bg-[#D4A373]/10 text-[#D4A373] shadow-sm">
              <FileText size={19} />
            </div>
            <div>
              <p className="font-bold tracking-tight text-base sm:text-lg text-[#F3F4F6]">
                Testing portal
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-[#F3F4F6]">{candidateName}</p>
              <p className="font-mono text-[10px] text-[#8791A5]">{candidateEmail}</p>
            </div>
            <div
              className="grid size-10 place-items-center rounded-full border border-[#D4A373]/40 bg-[#302B28] font-mono text-xs font-bold text-[#D4A373] shadow-inner select-none"
              title="Profile initials"
            >
              {candidateInitials}
            </div>
            <button
              onClick={handleLogout}
              aria-label="Logout from testing portal"
              className="hidden items-center gap-2 rounded-lg border border-[#2B3548] px-3.5 py-2 font-mono text-[10px] uppercase tracking-[.16em] text-[#9DA6B8] hover:border-[#C85A32] hover:text-[#F3F4F6] active:translate-y-[1px] transition sm:flex focus:outline-none focus:ring-1 focus:ring-[#C85A32] cursor-pointer"
            >
              <LogOut size={14} />
              <span>LOGOUT</span>
            </button>
          </div>
        </header>

        {/* Main Content */}
        <section className="relative py-8 sm:py-10">
          {/* Ambient Glow */}
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-gradient-to-br from-[#C85A32]/10 via-[#38BDF8]/5 to-transparent blur-[120px] pointer-events-none -z-10" />

          {/* Back to Home Link */}
          <div className="mb-6 flex items-center justify-between">
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-xl border border-[#263044] bg-[#151C2C] px-4 py-2 font-mono text-[11px] uppercase tracking-[.14em] text-[#9DA6B8] hover:border-[#D4A373]/60 hover:text-[#F3F4F6] transition"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#D4A373]" />
              <span>Back to Home</span>
            </Link>
          </div>

          {isLoading ? (
            <div className="space-y-6">
              <div className="animate-pulse rounded-2xl border border-[#263044] bg-[#151C2C] p-6 h-40" />
              <div className="grid gap-4 sm:grid-cols-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="animate-pulse rounded-2xl border border-[#263044] bg-[#151C2C] p-5 h-32"
                  />
                ))}
              </div>
              <div className="animate-pulse rounded-2xl border border-[#263044] bg-[#151C2C] p-6 h-56" />
            </div>
          ) : !resultData || loadError ? (
            <div className="rounded-2xl border border-[#263044] bg-[#151C2C] p-12 text-center shadow-lg">
              <AlertTriangle className="w-10 h-10 text-[#EF4444] mx-auto mb-3" />
              <h2 className="text-lg font-bold text-[#F3F4F6]">Result Not Available</h2>
              <p className="text-xs font-mono text-[#8791A5] mt-1">
                {loadError || 'Unable to retrieve scorecard for this attempt.'}
              </p>
              <Link
                to="/"
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#C85A32] px-5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[.14em] text-white hover:bg-[#B54E29] transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Home</span>
              </Link>
            </div>
          ) : resultData.pending ? (
            <div className="rounded-2xl border border-[#263044] bg-[#151C2C] p-10 sm:p-12 text-center shadow-lg max-w-2xl mx-auto">
              <div className="w-14 h-14 mx-auto mb-4 rounded-2xl border border-[#D4A373]/40 bg-[#D4A373]/10 flex items-center justify-center text-[#D4A373]">
                <Clock className="w-7 h-7" />
              </div>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[.16em] text-[#D4A373] bg-[#D4A373]/10 px-3 py-1 rounded-full border border-[#D4A373]/30 mb-3">
                Submission Recorded
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-[#F3F4F6]">
                {exam.title || 'Examination Submitted'}
              </h2>
              <p className="text-sm text-[#9DA6B8] mt-2">
                {resultData.message || 'Your responses have been recorded. Results will be published soon.'}
              </p>

              {resultData.releaseAt && countdownText && (
                <div className="mt-6 inline-block rounded-xl border border-[#263044] bg-[#111724] px-6 py-4">
                  <span className="block font-mono text-[10px] uppercase tracking-[.15em] text-[#8791A5]">
                    Results Unlock In
                  </span>
                  <div className="font-mono text-2xl sm:text-3xl font-bold text-[#D4A373] mt-1 tracking-wider">
                    {countdownText}
                  </div>
                  <span className="block font-mono text-[11px] text-[#8791A5] mt-1">
                    Scheduled: {new Date(resultData.releaseAt).toLocaleString()}
                  </span>
                </div>
              )}

              {resultData.submittedAt && (
                <p className="text-xs font-mono text-[#8791A5] mt-5">
                  Submitted on {new Date(resultData.submittedAt).toLocaleString()}
                </p>
              )}

              <div className="mt-6">
                <Link
                  to="/student"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#C85A32] px-5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[.14em] text-white hover:bg-[#B54E29] transition"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Return to Dashboard</span>
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Headline Score & Percentage / Accuracy Banner */}
              <div className="rounded-2xl border border-[#263044] bg-[#151C2C] p-6 shadow-lg flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
                <div className="space-y-2.5">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[.16em] text-[#10B981] bg-[#10B981]/10 px-2.5 py-1 rounded-full border border-[#10B981]/30">
                    <CheckCircle2 className="w-3 h-3" />
                    Examination Evaluated
                  </span>
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F3F4F6]">
                    {exam.title || 'Examination Results'}
                  </h1>
                  {attempt.submittedAt && (
                    <p className="text-xs text-[#8791A5] font-mono">
                      Submitted on {new Date(attempt.submittedAt).toLocaleString()}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-4 sm:gap-6 bg-[#111724] p-4 sm:p-5 rounded-xl border border-[#263044]">
                  <div className="text-center">
                    <span className="font-mono text-[10px] uppercase tracking-[.15em] text-[#8791A5] block">
                      Marks Obtained
                    </span>
                    <div className="text-2xl sm:text-3xl font-bold text-[#D4A373] font-mono mt-1">
                      {evaluation.marksObtained ?? 0}{' '}
                      <span className="text-xs sm:text-sm font-normal text-[#8791A5]">
                        / {evaluation.totalPossibleMarks ?? 0}
                      </span>
                    </div>
                  </div>

                  <div className="text-center border-x border-[#263044] px-3 sm:px-5">
                    <span className="font-mono text-[10px] uppercase tracking-[.15em] text-[#8791A5] block">
                      Percentage
                    </span>
                    <div className="text-2xl sm:text-3xl font-bold text-[#10B981] font-mono mt-1">
                      {evaluation.percentage ?? 0}%
                    </div>
                  </div>

                  <div className="text-center">
                    <span className="font-mono text-[10px] uppercase tracking-[.15em] text-[#8791A5] block">
                      Accuracy
                    </span>
                    <div className="text-2xl sm:text-3xl font-bold text-[#38BDF8] font-mono mt-1">
                      {evaluation.accuracy ?? 0}%
                    </div>
                  </div>
                </div>
              </div>

              {/* Question Summary Cards */}
              <div className="grid gap-4 sm:grid-cols-3">
                <article className="relative overflow-hidden rounded-2xl border border-[#263044] border-t-2 border-t-[#10B981] bg-[#151C2C] p-5 shadow-lg">
                  <div className="flex items-start justify-between">
                    <div className="grid size-9 place-items-center rounded-lg bg-[#10B981]/10 text-[#10B981]">
                      <CheckCircle2 size={18} />
                    </div>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#10B981]">
                      VERIFIED
                    </span>
                  </div>
                  <p className="mt-3 text-3xl font-bold tracking-tight text-[#F3F4F6] font-mono">
                    {evaluation.correctCount ?? 0}
                  </p>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[.15em] text-[#8791A5]">
                    CORRECT ANSWERS
                  </p>
                </article>

                <article className="relative overflow-hidden rounded-2xl border border-[#263044] border-t-2 border-t-[#EF4444] bg-[#151C2C] p-5 shadow-lg">
                  <div className="flex items-start justify-between">
                    <div className="grid size-9 place-items-center rounded-lg bg-[#EF4444]/10 text-[#EF4444]">
                      <XCircle size={18} />
                    </div>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#EF4444]">
                      NEGATIVE / ZERO
                    </span>
                  </div>
                  <p className="mt-3 text-3xl font-bold tracking-tight text-[#F3F4F6] font-mono">
                    {evaluation.incorrectCount ?? 0}
                  </p>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[.15em] text-[#8791A5]">
                    INCORRECT ANSWERS
                  </p>
                </article>

                <article className="relative overflow-hidden rounded-2xl border border-[#263044] border-t-2 border-t-[#D4A373] bg-[#151C2C] p-5 shadow-lg">
                  <div className="flex items-start justify-between">
                    <div className="grid size-9 place-items-center rounded-lg bg-[#D4A373]/10 text-[#D4A373]">
                      <HelpCircle size={18} />
                    </div>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#8791A5]">
                      SKIPPED
                    </span>
                  </div>
                  <p className="mt-3 text-3xl font-bold tracking-tight text-[#F3F4F6] font-mono">
                    {evaluation.unansweredCount ?? 0}
                  </p>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[.15em] text-[#8791A5]">
                    UNANSWERED
                  </p>
                </article>
              </div>

              {/* Subject-Wise Performance Breakdown Table */}
              <div className="rounded-2xl border border-[#263044] bg-[#151C2C] shadow-lg overflow-hidden">
                <div className="px-6 py-4 border-b border-[#263044] flex items-center justify-between">
                  <h2 className="font-mono text-xs font-bold uppercase tracking-[.15em] text-[#F3F4F6]">
                    Subject-Wise Performance Breakdown
                  </h2>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#8791A5]">
                    SECTIONAL TELEMETRY
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#111724] border-b border-[#263044] text-[#8791A5] font-mono uppercase tracking-[.12em] text-[10px]">
                        <th className="py-3.5 px-6">Subject / Section</th>
                        <th className="py-3.5 px-4 text-center">Total Qs</th>
                        <th className="py-3.5 px-4 text-center">Attempted</th>
                        <th className="py-3.5 px-4 text-center text-[#10B981]">Correct</th>
                        <th className="py-3.5 px-4 text-center text-[#EF4444]">Incorrect</th>
                        <th className="py-3.5 px-4 text-center">Marks Obtained</th>
                        <th className="py-3.5 px-6 text-center">Accuracy (%)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#263044]/70 font-mono">
                      {evaluation.sectionSummaries && evaluation.sectionSummaries.length > 0 ? (
                        evaluation.sectionSummaries.map((sec, idx) => (
                          <tr key={idx} className="hover:bg-[#1B2438]/60 transition-colors">
                            <td className="py-3.5 px-6 font-sans font-semibold text-[#F3F4F6]">
                              {sec.sectionName}
                            </td>
                            <td className="py-3.5 px-4 text-center text-[#9DA6B8]">
                              {sec.totalQuestions}
                            </td>
                            <td className="py-3.5 px-4 text-center font-medium text-[#F3F4F6]">
                              {sec.attemptedCount}
                            </td>
                            <td className="py-3.5 px-4 text-center text-[#10B981] font-bold">
                              {sec.correctCount}
                            </td>
                            <td className="py-3.5 px-4 text-center text-[#EF4444] font-bold">
                              {sec.incorrectCount}
                            </td>
                            <td className="py-3.5 px-4 text-center font-bold text-[#D4A373]">
                              {sec.marksObtained} / {sec.totalPossibleMarks}
                            </td>
                            <td className="py-3.5 px-6 text-center text-[#38BDF8] font-bold">
                              {sec.accuracy}%
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td
                            colSpan={7}
                            className="py-8 px-6 text-center text-xs font-mono text-[#8791A5]"
                          >
                            No sectional breakdown available for this attempt.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
};

export default ExamResultPage;
