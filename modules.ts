// Har module ki configuration. ResourcePage in configs se list/add/edit/delete/search/export banata hai.
export type Field = {
  name: string; label: string;
  type?: 'text' | 'number' | 'date' | 'email' | 'tel' | 'textarea' | 'select' | 'ref' | 'file' | 'checkbox';
  options?: string[];
  ref?: { table: string; label: string; filter?: Record<string, string>; byClass?: boolean };
  required?: boolean; readOnly?: boolean; hideInTable?: boolean;
};
export type Mod = {
  key: string; title: string; table: string; desc?: string; fields: Field[];
  write?: string[]; order?: string; asc?: boolean; pk?: string; classFilter?: boolean; print?: ('profile' | 'idcard' | 'certificate' | 'receipt')[];
};

export const ADMIN = ['school_owner', 'administrator', 'principal'];
export const FIN = ['school_owner', 'administrator', 'accountant'];
export const STAFF = [...ADMIN, 'accountant', 'teacher'];
export const ALL = [...STAFF, 'parent', 'student'];

const cls = (name = 'class_id', label = 'Class', required = true): Field => ({ name, label, type: 'ref', required, ref: { table: 'classes', label: 'name' } });
const stu = (readOnly = false): Field => ({ name: 'student_id', label: 'Student', type: 'ref', required: !readOnly, readOnly, ref: { table: 'students', label: 'full_name', byClass: true } });
const tch = (name = 'teacher_id', required = true): Field => ({ name, label: 'Teacher', type: 'ref', required, ref: { table: 'teachers', label: 'full_name' } });
const sel = (name: string, label: string, options: string[], required = false): Field => ({ name, label, type: 'select', options, required });

export const MODULES: Record<string, Mod> = {
  students: {
    key: 'students', title: 'Student Management', table: 'students', classFilter: true, print: ['profile', 'idcard', 'certificate'],
    desc: 'Students ka admission, profile, class transfer aur records.',
    fields: [
      { name: 'full_name', label: 'Student Name', required: true },
      { name: 'student_code', label: 'Student ID', required: true },
      { name: 'father_name', label: 'Father Name' }, { name: 'mother_name', label: 'Mother Name', hideInTable: true },
      { name: 'dob', label: 'Date of Birth', type: 'date', hideInTable: true },
      sel('gender', 'Gender', ['Male', 'Female', 'Other']),
      { name: 'admission_no', label: 'Admission No', hideInTable: true },
      cls(), { name: 'roll_no', label: 'Roll No' },
      { name: 'contact', label: 'Contact', type: 'tel', hideInTable: true },
      { name: 'parent_contact', label: 'Parent Contact', type: 'tel' },
      { name: 'parent_email', label: 'Parent Email', type: 'email', hideInTable: true },
      { name: 'address', label: 'Address', type: 'textarea', hideInTable: true },
      { name: 'admission_date', label: 'Admission Date', type: 'date', hideInTable: true },
      { name: 'previous_school', label: 'Previous School', hideInTable: true },
      { name: 'photo_path', label: 'Photograph', type: 'file', hideInTable: true },
      sel('status', 'Status', ['active', 'transferred', 'left', 'archived']),
      { name: 'parent_user_id', label: 'Parent Account', type: 'ref', hideInTable: true, ref: { table: 'profiles', label: 'full_name', filter: { role: 'parent' } } },
      { name: 'user_id', label: 'Student Account', type: 'ref', hideInTable: true, ref: { table: 'profiles', label: 'full_name', filter: { role: 'student' } } },
    ],
  },
  teachers: {
    key: 'teachers', title: 'Teacher Management', table: 'teachers', desc: 'Teachers ki profiles aur qualification.',
    fields: [
      { name: 'full_name', label: 'Teacher Name', required: true }, { name: 'teacher_code', label: 'Teacher ID', required: true },
      { name: 'qualification', label: 'Qualification' }, { name: 'subject_specialization', label: 'Subject Specialization' },
      { name: 'experience_years', label: 'Experience (years)', type: 'number', hideInTable: true },
      { name: 'contact', label: 'Contact', type: 'tel' }, { name: 'email', label: 'Email', type: 'email', hideInTable: true },
      { name: 'address', label: 'Address', type: 'textarea', hideInTable: true },
      { name: 'joining_date', label: 'Joining Date', type: 'date', hideInTable: true },
      { name: 'photo_path', label: 'Photograph', type: 'file', hideInTable: true },
      { name: 'user_id', label: 'Login Account', type: 'ref', hideInTable: true, ref: { table: 'profiles', label: 'full_name', filter: { role: 'teacher' } } },
    ],
  },
  classes: {
    key: 'classes', title: 'Class Management', table: 'classes', order: 'sort_order', asc: true,
    desc: 'Classes aur sections banayein (Playgroup se Class 12 tak, ya custom). Class kholne par sirf usi class ka data nazar aata hai.',
    fields: [{ name: 'name', label: 'Class Name', required: true }, { name: 'section', label: 'Section' }, { name: 'class_teacher_name', label: 'Class Teacher' }, { name: 'academic_year', label: 'Academic Year' }, { name: 'capacity', label: 'Capacity', type: 'number' }, { name: 'sort_order', label: 'Order', type: 'number', hideInTable: true }],
  },
  subjects: {
    key: 'subjects', title: 'Subjects', table: 'subjects', desc: 'Subjects (class ke saath ya school-wide).',
    fields: [{ name: 'name', label: 'Subject', required: true }, cls('class_id', 'Class', false)],
  },
  'teacher-classes': {
    key: 'teacher-classes', title: 'Teacher Class Assignment', table: 'teacher_classes',
    desc: 'Teacher ko class assign karein. Teacher sirf apni assigned classes ka data dekh/mark kar sakta hai.',
    fields: [{ name: 'teacher_user_id', label: 'Teacher (login account)', type: 'ref', required: true, ref: { table: 'profiles', label: 'full_name', filter: { role: 'teacher' } } }, cls()],
  },
  fees: {
    key: 'fees', title: 'Fee Management', table: 'fees', classFilter: true, write: FIN,
    desc: 'Monthly, admission, exam, transport fees; discount aur late fee. Amounts PKR mein.',
    fields: [
      stu(), { name: 'title', label: 'Title', required: true },
      sel('fee_type', 'Fee Type', ['monthly', 'admission', 'exam', 'transport', 'other']),
      { name: 'month', label: 'Month (e.g. 2026-11)' },
      { name: 'amount', label: 'Amount (PKR)', type: 'number', required: true },
      { name: 'discount', label: 'Discount / Scholarship', type: 'number' }, { name: 'late_fee', label: 'Late Fee', type: 'number' },
      { name: 'paid', label: 'Paid', type: 'number', readOnly: true }, { name: 'balance', label: 'Pending', type: 'number', readOnly: true },
      { name: 'due_date', label: 'Due Date', type: 'date' },
    ],
  },
  payments: {
    key: 'payments', title: 'Payments & Receipts', table: 'payments', write: FIN, print: ['receipt'],
    desc: 'Fee payment record karein aur printable receipt nikalein.',
    fields: [
      { name: 'fee_id', label: 'Fee', type: 'ref', required: true, ref: { table: 'fees', label: 'title' } }, stu(true),
      { name: 'amount', label: 'Amount (PKR)', type: 'number', required: true },
      { name: 'paid_on', label: 'Paid On', type: 'date' }, sel('method', 'Method', ['cash', 'bank', 'easypaisa', 'jazzcash', 'cheque']),
      { name: 'receipt_no', label: 'Receipt No', readOnly: true },
    ],
  },
  exams: {
    key: 'exams', title: 'Examination', table: 'exams', classFilter: true, desc: 'Exams banayein aur class se link karein.',
    fields: [{ name: 'name', label: 'Exam Name', required: true }, { name: 'exam_type', label: 'Type' }, cls(), { name: 'start_date', label: 'Date', type: 'date' }, { name: 'total_marks', label: 'Total Marks', type: 'number' }, { name: 'passing_marks', label: 'Passing Marks', type: 'number', hideInTable: true }],
  },
  results: {
    key: 'results', title: 'Results', table: 'results', classFilter: true, write: [...ADMIN, 'teacher'],
    desc: 'Marks enter karein. Percentage, grade (A1–F) aur pass/fail khud calculate hota hai.',
    fields: [
      { name: 'exam_id', label: 'Exam', type: 'ref', required: true, ref: { table: 'exams', label: 'name' } }, stu(),
      { name: 'subject_id', label: 'Subject', type: 'ref', required: true, ref: { table: 'subjects', label: 'name' } },
      { name: 'total_marks', label: 'Total Marks', type: 'number', required: true }, { name: 'obtained_marks', label: 'Obtained', type: 'number', required: true },
      { name: 'percentage', label: '%', type: 'number', readOnly: true }, { name: 'grade', label: 'Grade', readOnly: true }, { name: 'result', label: 'Result', readOnly: true },
    ],
  },
  timetable: {
    key: 'timetable', title: 'Timetable', table: 'timetable', classFilter: true, order: 'period', asc: true,
    desc: 'Teacher, class aur room conflicts database level par rok diye jate hain.',
    fields: [
      cls(), sel('day', 'Day', ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], true), { name: 'period', label: 'Period', type: 'number', required: true },
      { name: 'start_time', label: 'Start (08:00)' }, { name: 'end_time', label: 'End (08:40)' },
      { name: 'subject_id', label: 'Subject', type: 'ref', ref: { table: 'subjects', label: 'name' } }, tch('teacher_id', false),
      { name: 'room', label: 'Room' }, { name: 'is_break', label: 'Break period', type: 'checkbox' },
    ],
  },
  'teacher-attendance': {
    key: 'teacher-attendance', title: 'Teacher Attendance', table: 'teacher_attendance', desc: 'Roz ki teacher attendance.',
    fields: [tch(), { name: 'date', label: 'Date', type: 'date', required: true }, sel('status', 'Status', ['present', 'absent', 'late', 'leave'], true)],
  },
  payroll: {
    key: 'payroll', title: 'Salary & Payroll', table: 'payroll', write: FIN, desc: 'Confidential: sirf owner/administrator/accountant dekh sakte hain.',
    fields: [tch(), { name: 'month', label: 'Month (2026-11)', required: true }, { name: 'amount', label: 'Salary (PKR)', type: 'number', required: true }, sel('status', 'Status', ['unpaid', 'paid']), { name: 'paid_on', label: 'Paid On', type: 'date' }],
  },
  'staff-leaves': {
    key: 'staff-leaves', title: 'Staff Leave Management', table: 'staff_leaves', desc: 'Teachers ki chuttiyan approve/reject karein.',
    fields: [tch(), { name: 'from_date', label: 'From', type: 'date', required: true }, { name: 'to_date', label: 'To', type: 'date', required: true }, { name: 'reason', label: 'Reason', type: 'textarea' }, sel('status', 'Status', ['pending', 'approved', 'rejected'])],
  },
  notices: { key: 'notices', title: 'School Notices', table: 'notices', desc: 'Parents, students aur staff ke liye notices.', fields: [{ name: 'title', label: 'Title', required: true }, { name: 'body', label: 'Details', type: 'textarea' }, { name: 'publish_date', label: 'Date', type: 'date' }, sel('audience', 'Audience', ['all', 'parents', 'students', 'staff'])] },
  events: { key: 'events', title: 'Events Calendar', table: 'events', order: 'event_date', fields: [{ name: 'title', label: 'Event', required: true }, { name: 'event_date', label: 'Date', type: 'date', required: true }, { name: 'description', label: 'Description', type: 'textarea' }] },
  'library-books': { key: 'library-books', title: 'Library – Books', table: 'library_books', fields: [{ name: 'title', label: 'Title', required: true }, { name: 'author', label: 'Author' }, { name: 'isbn', label: 'ISBN' }, { name: 'copies', label: 'Copies', type: 'number' }] },
  'library-issues': { key: 'library-issues', title: 'Library – Issue & Return', table: 'library_issues', fields: [{ name: 'book_id', label: 'Book', type: 'ref', required: true, ref: { table: 'library_books', label: 'title' } }, stu(), { name: 'issue_date', label: 'Issue Date', type: 'date' }, { name: 'due_date', label: 'Due Date', type: 'date' }, { name: 'return_date', label: 'Return Date', type: 'date' }] },
  transport: { key: 'transport', title: 'Transport', table: 'transport_vehicles', desc: 'Vehicles, routes aur driver records.', fields: [{ name: 'vehicle_no', label: 'Vehicle No', required: true }, { name: 'route', label: 'Route' }, { name: 'driver_name', label: 'Driver' }, { name: 'driver_phone', label: 'Driver Phone', type: 'tel' }, { name: 'capacity', label: 'Capacity', type: 'number' }, { name: 'fee_amount', label: 'Transport Fee (PKR)', type: 'number' }] },
  inventory: { key: 'inventory', title: 'Inventory', table: 'inventory_items', fields: [{ name: 'item_name', label: 'Item', required: true }, { name: 'category', label: 'Category' }, { name: 'quantity', label: 'Quantity', type: 'number' }, { name: 'location', label: 'Location' }, sel('condition', 'Condition', ['new', 'good', 'needs repair', 'damaged'])] },
  complaints: { key: 'complaints', title: 'Complaints & Support', table: 'complaints', write: ALL, desc: 'Parents/teachers/students ki shikayat likhein; admin status update karta hai.', fields: [{ name: 'from_name', label: 'From' }, sel('from_type', 'Type', ['parent', 'teacher', 'student']), sel('category', 'Category', ['academic', 'fee', 'transport', 'discipline', 'facilities', 'other']), { name: 'description', label: 'Complaint', type: 'textarea', required: true }, sel('status', 'Status', ['open', 'in progress', 'resolved'])] },
  visitors: { key: 'visitors', title: 'Visitor Management', table: 'visitors', fields: [{ name: 'visitor_name', label: 'Visitor', required: true }, { name: 'purpose', label: 'Purpose' }, { name: 'whom_to_meet', label: 'Meeting' }, { name: 'visit_date', label: 'Date', type: 'date' }, { name: 'time_in', label: 'Time In' }, { name: 'time_out', label: 'Time Out' }] },
  admissions: { key: 'admissions', title: 'Admission Applications', table: 'admissions', fields: [{ name: 'applicant_name', label: 'Applicant', required: true }, { name: 'father_name', label: 'Father' }, { name: 'class_applied', label: 'Class' }, { name: 'contact', label: 'Contact', type: 'tel' }, sel('status', 'Status', ['new', 'reviewing', 'accepted', 'rejected'])] },
  documents: { key: 'documents', title: 'School Documents', table: 'documents', desc: 'Private storage – sirf aap ke school ke staff dekh sakte hain.', fields: [{ name: 'title', label: 'Title', required: true }, { name: 'doc_type', label: 'Type' }, { name: 'file_path', label: 'File', type: 'file' }] },
  meetings: { key: 'meetings', title: 'Meetings', table: 'meetings', fields: [{ name: 'title', label: 'Meeting', required: true }, { name: 'meeting_date', label: 'Date', type: 'date' }, { name: 'agenda', label: 'Agenda', type: 'textarea' }, { name: 'minutes', label: 'Minutes', type: 'textarea' }] },
  emergency: { key: 'emergency', title: 'Emergency Contacts', table: 'emergency_contacts', fields: [stu(), { name: 'contact_name', label: 'Name', required: true }, { name: 'relation', label: 'Relation' }, { name: 'phone', label: 'Phone', type: 'tel', required: true }] },
  'parent-messages': { key: 'parent-messages', title: 'Parent Messages', table: 'parent_messages', desc: 'Message draft karein (AI se bhi), approve karne ke baad hi "sent" mark hota hai.', fields: [stu(), { name: 'subject', label: 'Subject', required: true }, { name: 'body', label: 'Message', type: 'textarea', required: true }, sel('status', 'Status', ['draft', 'approved', 'sent'])] },
  notifications: { key: 'notifications', title: 'Notifications', table: 'notifications', fields: [{ name: 'title', label: 'Title', required: true }, { name: 'message', label: 'Message', type: 'textarea' }] },
  plans: { key: 'plans', pk: 'code', title: 'Subscription Plans', table: 'plans', order: 'code', asc: true, write: ['super_admin'], desc: 'Platform admin: pricing, limits aur features configure karein.', fields: [{ name: 'code', label: 'Code', required: true }, { name: 'name', label: 'Name', required: true }, { name: 'monthly_price_pkr', label: 'Monthly (PKR)', type: 'number' }, { name: 'annual_price_pkr', label: 'Annual (PKR)', type: 'number' }, { name: 'student_limit', label: 'Student Limit', type: 'number', required: true }, { name: 'user_limit', label: 'User Limit', type: 'number', required: true }, { name: 'active', label: 'Active', type: 'checkbox' }] },
};

export type NavItem = { label: string; href: string; icon: string; roles: string[] };
export const NAV: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: 'LayoutDashboard', roles: ALL },
  { label: 'Registration', href: '/dashboard/registration', icon: 'UserPlus', roles: ADMIN },
  { label: 'Students', href: '/dashboard/students', icon: 'Users', roles: ALL },
  { label: 'Teachers', href: '/dashboard/teachers', icon: 'GraduationCap', roles: STAFF },
  { label: 'Classes', href: '/dashboard/classes', icon: 'School', roles: ALL },
  { label: 'Attendance', href: '/dashboard/attendance', icon: 'CalendarCheck', roles: ALL },
  { label: 'Teacher Attendance', href: '/dashboard/teacher-attendance', icon: 'UserCheck', roles: STAFF },
  { label: 'Fee Management', href: '/dashboard/fees', icon: 'Wallet', roles: [...FIN, 'parent', 'student'] },
  { label: 'Payments', href: '/dashboard/payments', icon: 'Receipt', roles: [...FIN, 'parent', 'student'] },
  { label: 'Timetable', href: '/dashboard/timetable', icon: 'CalendarDays', roles: ALL },
  { label: 'Examination', href: '/dashboard/exams', icon: 'ClipboardList', roles: ALL },
  { label: 'Date Sheets', href: '/dashboard/date-sheets', icon: 'CalendarRange', roles: ALL },
  { label: 'Question Papers', href: '/dashboard/question-papers', icon: 'FileStack', roles: [...ADMIN, 'teacher'] },
  { label: 'Marks & Result Cards', href: '/dashboard/exam-results', icon: 'ClipboardCheck', roles: ALL },
  { label: 'Results', href: '/dashboard/results', icon: 'Award', roles: ALL },
  { label: 'Subjects', href: '/dashboard/subjects', icon: 'BookOpen', roles: ALL },
  { label: 'AI Assistant', href: '/dashboard/ai', icon: 'Bot', roles: STAFF },
  { label: 'Reports', href: '/dashboard/reports', icon: 'BarChart3', roles: STAFF },
  { label: 'Notices', href: '/dashboard/notices', icon: 'Megaphone', roles: ALL },
  { label: 'Notifications', href: '/dashboard/notifications', icon: 'Bell', roles: ALL },
  { label: 'Events', href: '/dashboard/events', icon: 'PartyPopper', roles: ALL },
  { label: 'Library', href: '/dashboard/library-books', icon: 'Library', roles: STAFF },
  { label: 'Library Issues', href: '/dashboard/library-issues', icon: 'BookMarked', roles: STAFF },
  { label: 'Transport', href: '/dashboard/transport', icon: 'Bus', roles: ALL },
  { label: 'Inventory', href: '/dashboard/inventory', icon: 'Package', roles: STAFF },
  { label: 'Staff Leaves', href: '/dashboard/staff-leaves', icon: 'Briefcase', roles: STAFF },
  { label: 'Payroll', href: '/dashboard/payroll', icon: 'Banknote', roles: FIN },
  { label: 'Teacher Assignment', href: '/dashboard/teacher-classes', icon: 'Link2', roles: STAFF },
  { label: 'Admissions', href: '/dashboard/admissions', icon: 'UserPlus', roles: STAFF },
  { label: 'Visitors', href: '/dashboard/visitors', icon: 'DoorOpen', roles: STAFF },
  { label: 'Documents', href: '/dashboard/documents', icon: 'FolderOpen', roles: STAFF },
  { label: 'Meetings', href: '/dashboard/meetings', icon: 'Handshake', roles: STAFF },
  { label: 'Emergency Contacts', href: '/dashboard/emergency', icon: 'Siren', roles: STAFF },
  { label: 'Parent Messages', href: '/dashboard/parent-messages', icon: 'MessageSquare', roles: STAFF },
  { label: 'Complaints', href: '/dashboard/complaints', icon: 'MessageSquareWarning', roles: ALL },
  { label: 'Users & Roles', href: '/dashboard/users', icon: 'UserCog', roles: ['school_owner', 'administrator'] },
  { label: 'Settings', href: '/dashboard/settings', icon: 'Settings', roles: ['school_owner', 'administrator'] },
  { label: 'Security', href: '/dashboard/security', icon: 'ShieldCheck', roles: ALL },
  { label: 'Help & Support', href: '/dashboard/help', icon: 'LifeBuoy', roles: ALL },
  { label: 'Platform', href: '/dashboard/platform', icon: 'Globe', roles: ['super_admin'] },
  { label: 'Plans', href: '/dashboard/plans', icon: 'Tags', roles: ['super_admin'] },
];
