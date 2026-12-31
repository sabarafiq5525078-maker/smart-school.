'use client';
import { useApp } from '@/components/AppContext';
import ExamShell from '@/components/exams/ExamShell';
import ExamDashboard from '@/components/exams/ExamDashboard';
import DateSheets from '@/components/exams/DateSheets';
import PapersLibrary from '@/components/exams/PapersLibrary';
import ExamResults from '@/components/exams/ExamResults';
import { ADMIN } from '@/lib/modules';

export function ExamsPage() {
  return <ExamShell title="Examination" desc="Har class ke tests aur exams ek hi jagah: schedule, papers, date sheet aur marks. Har class aur har school ka record bilkul alag hai."><ExamDashboard /></ExamShell>;
}
export function DateSheetsPage() {
  return <ExamShell title="Date Sheets" desc="Subject-wise dates aur timing tay karein, PDF/print nikalein aur students, parents aur teachers ke saath share karein."><DateSheets /></ExamShell>;
}
export function QuestionPapersPage() {
  const { profile } = useApp();
  if (![...ADMIN, 'teacher'].includes(profile?.role)) return <div className="card">Question Paper Library sirf admin aur teachers ke liye hai.</div>;
  return <ExamShell title="Question Paper Library" desc="PDF aur image papers class, subject, exam type aur saal ke mutabiq mehfooz karein; purane saalon ka archive rakhein."><PapersLibrary /></ExamShell>;
}
export function ExamResultsPage() {
  return <ExamShell title="Marks & Result Cards" desc="Marks enter karein (percentage, grade, pass/fail khud), class result sheet aur student result card print/PDF karein."><ExamResults /></ExamShell>;
}
