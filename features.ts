// Homepage ka feature catalog. Har entry ek ASAL module (lib/modules.ts / dashboard page) se jura hai.
// Koi dummy card nahi: href hamesha maujooda route ki taraf jata hai, aur roles NAV ke roles se match karte hain.
import { ADMIN, ALL, FIN, STAFF } from './modules';

export type Feature = {
  key: string; title: string; desc: string; bullets?: string[]; href: string; roles: string[];
  icon: string; table?: string; unit?: string; from: string; to: string; showcase?: boolean;
};

// Baqi modules ke liye chuni hui, Emerald theme se mel khane wali rang jorian (gehra, halka).
const PALETTE: [string, string][] = [
  ['#1D4ED8', '#93C5FD'], ['#6D28D9', '#A78BFA'], ['#0E7490', '#67E8F9'], ['#3B5BDB', '#91A7FF'],
  ['#2563EB', '#60A5FA'], ['#4F46E5', '#818CF8'], ['#7C5CF6', '#C4B5FD'], ['#0891B2', '#22D3EE'],
  ['#1D4ED8', '#93C5FD'], ['#6D28D9', '#A78BFA'], ['#0E7490', '#67E8F9'], ['#3B5BDB', '#91A7FF'],
];
const auto = (i: number): [string, string] => PALETTE[i % PALETTE.length];

// Pehle 12: user ki di hui tarteeb. Har ek ka apna rang.
const MAIN: Feature[] = [
  { key: 'fees', title: 'Student Fee Management', icon: 'Wallet', href: '/dashboard/fees', roles: [...FIN, 'parent', 'student'], table: 'fees', unit: 'fee records', from: '#2563EB', to: '#60A5FA', showcase: true,
    desc: 'Manage student fee records, payment history, pending dues and fee reports in one organized system.', bullets: ['PKR mein fees aur discounts', 'Printable fee receipts', 'Pending fees ek nazar mein'] },
  { key: 'registration', title: 'Student Registration', icon: 'UserPlus', href: '/dashboard/students?new=1', roles: ADMIN, table: 'students', unit: 'registered', from: '#4F46E5', to: '#818CF8', showcase: true,
    desc: 'Register new students, manage personal information, maintain academic records and assign each student to a class.', bullets: ['Duplicate Student ID reject', 'Parent & student login link', 'Class ke saath foran link'] },
  { key: 'classes', title: 'Class-Wise Student Management', icon: 'School', href: '/dashboard/classes', roles: ALL, table: 'classes', unit: 'classes', from: '#7C5CF6', to: '#C4B5FD', showcase: true,
    desc: 'Give every class its own dashboard for students, attendance, fees, timetable, exams and results.', bullets: ['Class kholein, sirf us ka data', 'Poori class promote / transfer', 'Teacher assignment'] },
  { key: 'attendance', title: 'Student Attendance', icon: 'CalendarCheck', href: '/dashboard/attendance', roles: ALL, table: 'attendance', unit: 'marks', from: '#0891B2', to: '#22D3EE', showcase: true,
    desc: 'Record daily student attendance, monitor present and absent students, and review class-wise reports.', bullets: ['Present / Absent / Late / Leave', 'Teacher sirf apni class mark kare', 'Date-wise records'] },
  { key: 'teacher-attendance', title: 'Teacher Attendance', icon: 'UserCheck', href: '/dashboard/teacher-attendance', roles: STAFF, table: 'teacher_attendance', unit: 'marks', from: '#1D4ED8', to: '#93C5FD', showcase: true,
    desc: 'Maintain teacher attendance records, monitor staff presence and review daily and monthly reports.', bullets: ['Daily staff record', 'Late / leave tracking', 'Payroll se munsalik'] },
  { key: 'timetable', title: 'Timetable Management', icon: 'CalendarDays', href: '/dashboard/timetable', roles: ALL, table: 'timetable', unit: 'periods', from: '#6D28D9', to: '#A78BFA', showcase: true,
    desc: 'Plan class and teacher timetables with built-in protection against scheduling clashes.', bullets: ['Conflict-free scheduling', 'Break periods', 'Class-wise timetable'] },
  { key: 'exams', title: 'Examination', icon: 'ClipboardList', href: '/dashboard/exams', roles: ALL, table: 'exams', unit: 'exams', from: '#0E7490', to: '#67E8F9', showcase: true,
    desc: 'Create monthly, mid-term and final exams and link each one to its class.', bullets: ['Exam schedule', 'Class-wise exams', 'Total marks set karein'] },
  { key: 'results', title: 'Results', icon: 'Award', href: '/dashboard/results', roles: ALL, table: 'results', unit: 'results', from: '#3B5BDB', to: '#91A7FF', showcase: true,
    desc: 'Enter marks and get percentage, grade and pass or fail automatically on a clear result sheet.', bullets: ['Auto grade & percentage', 'Subject-wise marks', 'Result sheet with position'] },
  { key: 'reports', title: 'Class-Wise Reports', icon: 'BarChart3', href: '/dashboard/reports', roles: STAFF, from: '#2563EB', to: '#60A5FA', showcase: true,
    desc: 'Generate class-wise and date-wise reports for students, attendance, fees and results, ready to print or export.', bullets: ['Class aur date filter', 'Print & Save as PDF', 'Excel export'] },
  { key: 'teachers', title: 'Teacher Management', icon: 'GraduationCap', href: '/dashboard/teachers', roles: STAFF, table: 'teachers', unit: 'teachers', from: '#4F46E5', to: '#818CF8', showcase: true,
    desc: 'Keep teacher profiles, qualifications, subjects and login accounts together in one place.', bullets: ['Teacher profiles', 'Class assignment', 'Login account link'] },
  { key: 'students', title: 'Student Management', icon: 'Users', href: '/dashboard/students', roles: ALL, table: 'students', unit: 'students', from: '#7C5CF6', to: '#C4B5FD', showcase: true,
    desc: 'View student profiles, print ID cards and certificates, and track every student’s full history.', bullets: ['Profile / ID card / certificate print', 'Status: active, transferred, left', 'Search aur filter'] },
  { key: 'school', title: 'School Management', icon: 'Building2', href: '/dashboard/settings', roles: ['school_owner', 'administrator'], from: '#0891B2', to: '#22D3EE', showcase: true,
    desc: 'Manage your school profile, logo, security, data backup and user roles from one place.', bullets: ['School profile & logo', 'Full data backup', 'Users & roles'] },
];

// Baqi tamam asli modules (jo project mein pehle se maujood hain).
const REST: Omit<Feature, 'from' | 'to'>[] = [
  { key: 'date-sheets', title: 'Exam Date Sheets', icon: 'CalendarRange', href: '/dashboard/date-sheets', roles: ALL, table: 'exam_schedule', unit: 'papers', desc: 'Subject-wise date sheets with print / PDF and sharing with students, parents and teachers.' },
  { key: 'question-papers', title: 'Question Paper Library', icon: 'FileStack', href: '/dashboard/question-papers', roles: [...ADMIN, 'teacher'], table: 'question_papers', unit: 'papers', desc: 'Class, subject and year wise paper archive (PDF and images).' },
  { key: 'exam-results', title: 'Marks & Result Cards', icon: 'ClipboardCheck', href: '/dashboard/exam-results', roles: ALL, desc: 'Marks entry, class result sheets and printable result cards.' },
  { key: 'payments', title: 'Payments & Receipts', icon: 'Receipt', href: '/dashboard/payments', roles: [...FIN, 'parent', 'student'], table: 'payments', unit: 'payments', desc: 'Record fee payments and print receipts.' },
  { key: 'subjects', title: 'Subjects', icon: 'BookOpen', href: '/dashboard/subjects', roles: ALL, table: 'subjects', unit: 'subjects', desc: 'Organize subjects by class or across the whole school.' },
  { key: 'teacher-classes', title: 'Teacher Assignment', icon: 'Link2', href: '/dashboard/teacher-classes', roles: STAFF, table: 'teacher_classes', unit: 'assignments', desc: 'Assign teachers to classes so each sees only their own.' },
  { key: 'ai', title: 'AI Assistant', icon: 'Bot', href: '/dashboard/ai', roles: STAFF, desc: 'Ask questions and draft messages using your own school data.' },
  { key: 'notices', title: 'School Notices', icon: 'Megaphone', href: '/dashboard/notices', roles: ALL, table: 'notices', unit: 'notices', desc: 'Share notices with parents, students and staff.' },
  { key: 'notifications', title: 'Notifications', icon: 'Bell', href: '/dashboard/notifications', roles: ALL, table: 'notifications', unit: 'alerts', desc: 'Stay on top of important alerts and updates.' },
  { key: 'events', title: 'Events Calendar', icon: 'PartyPopper', href: '/dashboard/events', roles: ALL, table: 'events', unit: 'events', desc: 'Keep school events and dates in one calendar.' },
  { key: 'library-books', title: 'Library', icon: 'Library', href: '/dashboard/library-books', roles: STAFF, table: 'library_books', unit: 'books', desc: 'Maintain the book catalogue and available copies.' },
  { key: 'library-issues', title: 'Library Issue & Return', icon: 'BookMarked', href: '/dashboard/library-issues', roles: STAFF, table: 'library_issues', unit: 'issues', desc: 'Track book issues, due dates and returns.' },
  { key: 'transport', title: 'Transport', icon: 'Bus', href: '/dashboard/transport', roles: ALL, table: 'transport_vehicles', unit: 'vehicles', desc: 'Manage vehicles, routes, drivers and transport fees.' },
  { key: 'inventory', title: 'Inventory', icon: 'Package', href: '/dashboard/inventory', roles: STAFF, table: 'inventory_items', unit: 'items', desc: 'Track school items and their condition.' },
  { key: 'staff-leaves', title: 'Staff Leave Management', icon: 'Briefcase', href: '/dashboard/staff-leaves', roles: STAFF, table: 'staff_leaves', unit: 'requests', desc: 'Review and approve or reject staff leave requests.' },
  { key: 'payroll', title: 'Salary & Payroll', icon: 'Banknote', href: '/dashboard/payroll', roles: FIN, table: 'payroll', unit: 'entries', desc: 'Confidential salary records for finance roles only.' },
  { key: 'admissions', title: 'Admission Applications', icon: 'ClipboardCheck', href: '/dashboard/admissions', roles: STAFF, table: 'admissions', unit: 'applications', desc: 'Follow the status of new admission applications.' },
  { key: 'visitors', title: 'Visitor Management', icon: 'DoorOpen', href: '/dashboard/visitors', roles: STAFF, table: 'visitors', unit: 'visits', desc: 'Log visitor entry and exit.' },
  { key: 'documents', title: 'School Documents', icon: 'FolderOpen', href: '/dashboard/documents', roles: STAFF, table: 'documents', unit: 'files', desc: 'Private document storage for your school only.' },
  { key: 'meetings', title: 'Meetings', icon: 'Handshake', href: '/dashboard/meetings', roles: STAFF, table: 'meetings', unit: 'meetings', desc: 'Keep meeting agendas and minutes.' },
  { key: 'emergency', title: 'Emergency Contacts', icon: 'Siren', href: '/dashboard/emergency', roles: STAFF, table: 'emergency_contacts', unit: 'contacts', desc: 'Keep emergency contacts for every student.' },
  { key: 'parent-messages', title: 'Parent Messages', icon: 'MessageSquare', href: '/dashboard/parent-messages', roles: STAFF, table: 'parent_messages', unit: 'messages', desc: 'Draft parent messages with approval before sending.' },
  { key: 'complaints', title: 'Complaints & Support', icon: 'MessageSquareWarning', href: '/dashboard/complaints', roles: ALL, table: 'complaints', unit: 'complaints', desc: 'Log complaints and follow their status.' },
  { key: 'users', title: 'Users & Roles', icon: 'UserCog', href: '/dashboard/users', roles: ['school_owner', 'administrator'], desc: 'Create and manage teacher, accountant and parent accounts.' },
  { key: 'security', title: 'Security Center', icon: 'ShieldCheck', href: '/dashboard/security', roles: ALL, desc: 'Two-factor sign-in, login history and audit logs.' },
  { key: 'help', title: 'Help & Support', icon: 'LifeBuoy', href: '/dashboard/help', roles: ALL, desc: 'Guides and ways to reach support.' },
  { key: 'platform', title: 'Platform Admin', icon: 'Globe', href: '/dashboard/platform', roles: ['super_admin'], desc: 'Manage schools and their subscriptions.' },
  { key: 'plans', title: 'Subscription Plans', icon: 'Tags', href: '/dashboard/plans', roles: ['super_admin'], desc: 'Set pricing, limits and features for each plan.' },
];

export const FEATURES: Feature[] = [
  ...MAIN,
  ...REST.map((f, i) => { const [from, to] = auto(i); return { ...f, from, to } as Feature; }),
];

export const gradient = (f: Feature) => `linear-gradient(135deg, ${f.from}, ${f.to})`;
// Visitor (login ke baghair) ko super-admin ke siva sab kuch nazar aata hai; login user ko sirf wo jo uske role ko milta hai.
export const visibleFor = (role: string | null | undefined) =>
  FEATURES.filter((f) => (role ? f.roles.includes(role) : !(f.roles.length === 1 && f.roles[0] === 'super_admin')));
