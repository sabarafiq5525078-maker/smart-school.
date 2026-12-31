// Foreign-key ke hisaab se tartib (parents pehle).
export const TABLES = ['classes','subjects','teachers','students','teacher_classes','school_holidays','attendance_sessions','student_requests','attendance','attendance_corrections','teacher_attendance','fees','payments','exams','exam_schedule','question_papers','results','timetable','notices','events','library_books','library_issues','transport_vehicles','inventory_items','staff_leaves','payroll','complaints','visitors','admissions','documents','meetings','emergency_contacts','parent_messages','notifications'];
// Database khud calculate karta hai - insert nahi kiye ja sakte
export const GENERATED = { fees: ['balance'], results: ['percentage', 'grade'] };
