import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../../api/client';
import type { Exam, User } from '../../types';
import {
  Plus,
  FileSpreadsheet,
  Users,
  Clock,
  Trash2,
  Edit2,
  Send,
  X,
  Layers,
  Shuffle,
  Calendar,
} from 'lucide-react';

export const ExamManagementPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [exams, setExams] = useState<Exam[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Assign Modal
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [selectedExamForAssign, setSelectedExamForAssign] = useState<Exam | null>(null);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);

  useEffect(() => {
    if (searchParams.get('action') === 'new') {
      navigate('/admin/exams/new', { replace: true });
    }
  }, [searchParams, navigate]);

  const fetchExams = async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/exams');
      setExams(res.data.exams || []);
    } catch (err) {
      console.error('Failed to load exams:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchStudents = async () => {
    try {
      const stuRes = await api.get('/admin/students?limit=100');
      setStudents(stuRes.data.students || []);
    } catch (err) {
      console.error('Failed to load students:', err);
    }
  };

  useEffect(() => {
    fetchExams();
    fetchStudents();
  }, []);

  const handleTogglePublish = async (id: string) => {
    try {
      await api.patch(`/exams/${id}/publish`);
      fetchExams();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to toggle publication state');
    }
  };

  const handleDeleteExam = async (id: string) => {
    if (!confirm('Are you sure you want to delete this exam configuration?')) return;
    try {
      await api.delete(`/exams/${id}`);
      fetchExams();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to delete examination');
    }
  };

  const handleOpenAssign = (exam: Exam) => {
    setSelectedExamForAssign(exam);
    setSelectedStudentIds([]);
    setIsAssignOpen(true);
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExamForAssign || selectedStudentIds.length === 0) return;

    try {
      await api.post(`/exams/${selectedExamForAssign.id}/assign`, {
        studentIds: selectedStudentIds,
      });
      setIsAssignOpen(false);
      setSelectedExamForAssign(null);
      fetchExams();
      alert(`Exam successfully assigned to ${selectedStudentIds.length} candidate(s).`);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to assign candidates');
    }
  };

  const formatResultPolicy = (exam: Exam) => {
    if (exam.showResultImmediately) return 'Immediate Result';
    if (exam.resultReleaseAt) {
      return `Release: ${new Date(exam.resultReleaseAt).toLocaleString()}`;
    }
    if (exam.resultDelayMinutes) {
      return `Result Timer: +${exam.resultDelayMinutes}m`;
    }
    return 'Manual Result Release';
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-[#DCD6CD] dark:border-[#2E323B] gap-4">
        <div>
          <h1 className="text-xl font-serif font-bold text-[#1C1D21] dark:text-[#FBF9F5]">
            Exam Schedules & Builder
          </h1>
          <p className="text-xs text-[#575A65] dark:text-[#8E929E] mt-0.5">
            Configure examination structures, per-student shuffling, result release schedules, and candidate assignments
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/admin/exams/new')}
          className="inline-flex items-center gap-1.5 bg-[#1A2B4C] hover:bg-[#121F38] text-[#FBF9F5] text-xs font-mono uppercase tracking-wider px-4 py-2 border border-[#1C1D21] btn-tactile"
        >
          <Plus className="w-3.5 h-3.5 text-[#C88A2D]" />
          <span>New Examination</span>
        </button>
      </div>

      {/* Exam List */}
      <div className="grid grid-cols-1 gap-4">
        {isLoading ? (
          <div className="bg-white dark:bg-[#161B22] p-12 border border-[#DCD6CD] dark:border-[#2E323B] text-center shadow-tactile">
            <div className="w-6 h-6 border-2 border-[#1A2B4C] dark:border-[#C88A2D] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <p className="font-mono text-xs text-[#575A65] dark:text-[#8E929E]">Loading exams...</p>
          </div>
        ) : exams.length === 0 ? (
          <div className="bg-white dark:bg-[#161B22] p-12 border border-[#DCD6CD] dark:border-[#2E323B] text-center shadow-tactile">
            <FileSpreadsheet className="w-8 h-8 text-[#8E929E] mx-auto mb-2" />
            <h3 className="text-sm font-serif font-bold">No exams configured</h3>
            <p className="text-xs text-[#575A65] dark:text-[#8E929E] mt-1">
              Launch the full-screen Exam Builder to create your first test paper.
            </p>
          </div>
        ) : (
          exams.map((exam) => (
            <div
              key={exam.id}
              className="bg-white dark:bg-[#161B22] border border-[#DCD6CD] dark:border-[#2E323B] shadow-tactile p-5 hover:border-[#C88A2D] transition flex flex-col md:flex-row md:items-center md:justify-between gap-4"
            >
              <div className="space-y-2 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-serif font-bold text-base text-[#1C1D21] dark:text-[#FBF9F5]">
                    {exam.title}
                  </h3>
                  <span
                    className={`font-mono text-[10px] uppercase font-bold px-2 py-0.5 border ${
                      exam.isPublished
                        ? 'bg-[#EBF5F0] text-[#236B47] border-[#236B47]/40'
                        : 'bg-[#F4EFEA] dark:bg-[#21262D] text-[#575A65] dark:text-[#8E929E] border-[#DCD6CD] dark:border-[#2E323B]'
                    }`}
                  >
                    {exam.isPublished ? 'Published' : 'Draft'}
                  </span>
                  <span className="font-mono text-[10px] bg-[#1A2B4C]/10 dark:bg-[#1A2B4C] text-[#1A2B4C] dark:text-[#C88A2D] px-2 py-0.5 border border-[#1A2B4C]/20">
                    {exam.examEnvironment}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] bg-[#FBF3E4] dark:bg-[#C88A2D]/15 text-[#8A5A12] dark:text-[#C88A2D] px-2 py-0.5 border border-[#C88A2D]/40">
                    <Calendar className="w-3 h-3" />
                    {formatResultPolicy(exam)}
                  </span>
                  {(exam.shuffleQuestions || exam.shuffleOptions) && (
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] bg-[#F4EFEA] dark:bg-[#21262D] text-[#575A65] dark:text-[#8E929E] px-2 py-0.5 border border-[#DCD6CD] dark:border-[#2E323B]">
                      <Shuffle className="w-3 h-3 text-[#C88A2D]" />
                      {exam.shuffleQuestions && exam.shuffleOptions
                        ? 'Shuffle Q + Opts'
                        : exam.shuffleQuestions
                        ? 'Shuffle Qs'
                        : 'Shuffle Opts'}
                    </span>
                  )}
                </div>

                {exam.description && (
                  <p className="text-xs text-[#575A65] dark:text-[#8E929E] leading-normal">
                    {exam.description}
                  </p>
                )}

                <div className="flex items-center gap-4 text-xs font-mono text-[#575A65] dark:text-[#8E929E] flex-wrap pt-1">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#C88A2D]" />
                    <span>{exam.duration} Min</span>
                  </span>
                  <span className="font-bold text-[#1C1D21] dark:text-[#FBF9F5]">
                    {exam.totalMarks} Marks
                  </span>
                  <span className="flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5 text-[#8E929E]" />
                    <span>{exam.sections?.length || 0} Sections</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-[#8E929E]" />
                    <span>{exam._count?.assignments || 0} Assigned</span>
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 shrink-0 border-t md:border-t-0 border-[#DCD6CD] dark:border-[#2E323B] pt-3 md:pt-0">
                <button
                  type="button"
                  onClick={() => handleTogglePublish(exam.id)}
                  className={`font-mono text-xs font-bold px-3 py-1.5 border btn-tactile ${
                    exam.isPublished
                      ? 'bg-[#FBF3E4] text-[#8A5A12] border-[#C88A2D]'
                      : 'bg-[#236B47] text-white border-[#1C1D21]'
                  }`}
                >
                  {exam.isPublished ? 'UNPUBLISH' : 'PUBLISH'}
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenAssign(exam)}
                  className="font-mono text-xs font-bold px-3 py-1.5 bg-[#1A2B4C] text-white border border-[#1C1D21] btn-tactile flex items-center gap-1"
                >
                  <Send className="w-3 h-3 text-[#C88A2D]" />
                  <span>ASSIGN</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/admin/exams/${exam.id}/edit`)}
                  className="p-2 border border-[#DCD6CD] dark:border-[#2E323B] hover:border-[#C88A2D] hover:text-[#C88A2D] transition cursor-pointer"
                  title="Open in Full-Screen Builder"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteExam(exam.id)}
                  className="p-2 border border-[#DCD6CD] dark:border-[#2E323B] hover:border-[#A83232] hover:text-[#A83232] transition cursor-pointer"
                  title="Delete Exam"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* ASSIGN CANDIDATES MODAL */}
      {isAssignOpen && selectedExamForAssign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1117]/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-[#161B22] border border-[#1C1D21] dark:border-[#2E323B] shadow-tactile-lg max-w-lg w-full p-6 text-xs flex flex-col max-h-[80vh]">
            <div className="flex items-center justify-between pb-3 border-b border-[#DCD6CD] dark:border-[#2E323B]">
              <h3 className="text-base font-serif font-bold">Assign Candidates to Exam</h3>
              <button
                type="button"
                onClick={() => setIsAssignOpen(false)}
                className="text-[#8E929E] hover:text-[#1C1D21] dark:hover:text-white p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAssignSubmit} className="py-4 space-y-3 flex-1 overflow-y-auto">
              <div className="bg-[#F4EFEA] dark:bg-[#0E1117] p-3 border border-[#DCD6CD] dark:border-[#2E323B]">
                <span className="font-serif font-bold text-sm">{selectedExamForAssign.title}</span>
                <p className="text-[11px] text-[#575A65] dark:text-[#8E929E] mt-0.5">
                  Select candidates below to grant access to this test paper.
                </p>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="font-mono font-bold uppercase text-[11px]">
                  Enrolled Students ({students.length})
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedStudentIds(students.map((s) => s.id))}
                  className="text-[#1A2B4C] dark:text-[#C88A2D] font-mono font-bold text-[11px] hover:underline cursor-pointer"
                >
                  SELECT ALL
                </button>
              </div>

              <div className="space-y-1 max-h-56 overflow-y-auto border border-[#DCD6CD] dark:border-[#2E323B] p-2">
                {students.map((stu) => {
                  const isSelected = selectedStudentIds.includes(stu.id);
                  return (
                    <label
                      key={stu.id}
                      className="flex items-center justify-between p-2 hover:bg-[#F4EFEA] dark:hover:bg-[#21262D] cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => {
                            if (e.target.checked) setSelectedStudentIds([...selectedStudentIds, stu.id]);
                            else setSelectedStudentIds(selectedStudentIds.filter((id) => id !== stu.id));
                          }}
                          className="accent-[#1A2B4C]"
                        />
                        <div>
                          <div className="font-semibold">{stu.name}</div>
                          <div className="text-[10px] text-[#8E929E] font-mono">{stu.email}</div>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-[#DCD6CD] dark:border-[#2E323B] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAssignOpen(false)}
                  className="px-3 py-1.5 border border-[#DCD6CD] dark:border-[#2E323B] font-mono cursor-pointer"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={selectedStudentIds.length === 0}
                  className="px-4 py-1.5 bg-[#1A2B4C] text-white font-mono font-bold border border-[#1C1D21] btn-tactile disabled:opacity-50"
                >
                  ASSIGN ({selectedStudentIds.length})
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExamManagementPage;
