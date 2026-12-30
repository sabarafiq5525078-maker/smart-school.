'use client';
import { useParams } from 'next/navigation';
import { useApp } from '@/components/AppContext';
import { MODULES } from '@/lib/modules';
import ResourcePage from '@/components/ResourcePage';
import AttendancePage from '@/components/pages/AttendancePage';
import ReportsPage from '@/components/pages/ReportsPage';
import AIPage from '@/components/pages/AIPage';
import SettingsPage from '@/components/pages/SettingsPage';
import SecurityPage from '@/components/pages/SecurityPage';
import UsersPage from '@/components/pages/UsersPage';
import PlatformPage from '@/components/pages/PlatformPage';
import ClassesPage from '@/components/pages/ClassesPage';
import HelpPage from '@/components/pages/HelpPage';
import { DateSheetsPage, ExamResultsPage, ExamsPage, QuestionPapersPage } from '@/components/pages/ExamPages';

export default function ModulePage() {
  const { module } = useParams<{ module: string }>();
  const { profile } = useApp();
  switch (module) {
    case 'attendance': return <AttendancePage />;
    case 'reports': return <ReportsPage />;
    case 'ai': return <AIPage />;
    case 'settings': return <SettingsPage />;
    case 'security': return <SecurityPage />;
    case 'users': return <UsersPage />;
    case 'platform': return <PlatformPage />;
    case 'classes': return <ClassesPage />;
    case 'help': return <HelpPage />;
    case 'exams': return <ExamsPage />;
    case 'date-sheets': return <DateSheetsPage />;
    case 'question-papers': return <QuestionPapersPage />;
    case 'exam-results': return <ExamResultsPage />;
  }
  const mod = MODULES[module];
  if (!mod) return <div className="card">Page nahi mila.</div>;
  if (module === 'plans' && profile.role !== 'super_admin') return <div className="card">Access denied.</div>;
  return <ResourcePage mod={mod} />;
}
