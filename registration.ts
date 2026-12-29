// Registration flow (School -> Class -> Students): rules shared by the browser forms and the server routes.
// The database (migration 005) re-checks every rule, so these never replace server-side validation.

export const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,29}$/;
export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const LOGO_MAX_BYTES = 2 * 1024 * 1024;
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

const squash = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim();
export const phoneOk = (s: string) => /^\+?[0-9][0-9 -]{5,20}$/.test(s) && s.replace(/\D/g, '').length >= 10 && s.replace(/\D/g, '').length <= 15;

export type SchoolFields = { school_name: string; principal_name: string; email: string; phone: string; address: string; city: string; username: string };

/** Step 1 – school form. `clean` is the trimmed/normalised copy to send or store. */
export function validateSchoolFields(raw: SchoolFields) {
  const clean: SchoolFields = {
    school_name: squash(raw.school_name).slice(0, 150), principal_name: squash(raw.principal_name).slice(0, 120),
    email: String(raw.email ?? '').trim().toLowerCase().slice(0, 254), phone: squash(raw.phone).slice(0, 30),
    address: squash(raw.address).slice(0, 250), city: squash(raw.city).slice(0, 80), username: String(raw.username ?? '').trim().toLowerCase(),
  };
  const errors: Record<string, string> = {};
  if (!clean.school_name) errors.school_name = 'School name is required.';
  else if (clean.school_name.length < 3) errors.school_name = 'School name must be at least 3 characters.';
  if (!clean.principal_name) errors.principal_name = 'Principal name is required.';
  if (!clean.email) errors.email = 'School email is required.';
  else if (!EMAIL_RE.test(clean.email)) errors.email = 'Enter a valid email address, like office@yourschool.edu.pk.';
  if (!clean.phone) errors.phone = 'Contact number is required.';
  else if (!phoneOk(clean.phone)) errors.phone = 'Enter a valid number with 10 to 15 digits, for example 0300-1234567.';
  if (!clean.address) errors.address = 'School address is required.';
  else if (clean.address.length < 8) errors.address = 'Please enter the full address (street, area, city).';
  if (!clean.username) errors.username = 'Choose a school username.';
  else if (!USERNAME_RE.test(clean.username)) errors.username = 'Use 3 to 30 lowercase letters, numbers, dots, dashes or underscores. Start with a letter or number.';
  return { clean, errors };
}

/** Academic years offered in the class form: last year, this year, next two (Pakistan sessions are usually written 2026-2027). */
export function academicYears(now = new Date()) {
  const y = now.getFullYear(); const base = now.getMonth() >= 2 ? y : y - 1;   // a new session starts around March/April
  return [base - 1, base, base + 1, base + 2].map((s) => `${s}-${s + 1}`);
}
export const defaultAcademicYear = (now = new Date()) => academicYears(now)[1];

export const CLASS_SUGGESTIONS = ['Playgroup', 'Nursery', 'Prep', ...Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`)];
export const SECTION_CHOICES = ['A', 'B', 'C', 'D', 'E', 'F'];

export type ClassFields = { name: string; section: string; teacher: string; year: string; capacity: string };
export function validateClassFields(f: ClassFields) {
  const e: Record<string, string> = {};
  const name = squash(f.name); const section = f.section.trim().toUpperCase(); const teacher = squash(f.teacher); const cap = Number(f.capacity);
  if (!name) e.name = 'Class name is required, for example Class 1.'; else if (name.length > 60) e.name = 'Class name must be 60 characters or fewer.';
  if (!section) e.section = 'Choose or type a section, for example A.'; else if (!/^[A-Z0-9]{1,10}$/.test(section)) e.section = 'Section can only contain letters or numbers (up to 10).';
  if (!teacher) e.teacher = 'Class teacher name is required.';
  if (!f.year) e.year = 'Choose the academic year.';
  if (!f.capacity.trim()) e.capacity = 'Total student capacity is required.';
  else if (!Number.isInteger(cap) || cap < 1 || cap > 1000) e.capacity = 'Capacity must be a whole number between 1 and 1000.';
  return { errors: e, clean: { name, section, teacher, year: f.year, capacity: cap } };
}

export type StudentFields = {
  full_name: string; father_name: string; dob: string; gender: string; admission_no: string; parent_contact: string; parent_email: string;
  address: string; admission_date: string; previous_school: string;
};
export function validateStudentFields(f: StudentFields, today: string) {
  const e: Record<string, string> = {};
  const c = {
    full_name: squash(f.full_name), father_name: squash(f.father_name), dob: f.dob, gender: f.gender, admission_no: f.admission_no.trim(),
    parent_contact: squash(f.parent_contact), parent_email: f.parent_email.trim().toLowerCase(), address: squash(f.address),
    admission_date: f.admission_date, previous_school: squash(f.previous_school),
  };
  if (!c.full_name) e.full_name = 'Student full name is required.';
  if (!c.father_name) e.father_name = "Father's name is required.";
  if (!c.dob) e.dob = 'Date of birth is required.';
  else if (c.dob >= today) e.dob = 'Date of birth must be in the past.';
  else if (c.dob > `${Number(today.slice(0, 4)) - 1}${today.slice(4)}`) e.dob = 'The student must be at least 1 year old.';
  else if (c.dob < `${Number(today.slice(0, 4)) - 35}${today.slice(4)}`) e.dob = 'Date of birth is not valid.';
  if (!['Male', 'Female', 'Other'].includes(c.gender)) e.gender = 'Please choose a gender.';
  if (!c.admission_no) e.admission_no = 'Admission number is required.'; else if (c.admission_no.length > 40) e.admission_no = 'Admission number must be 40 characters or fewer.';
  if (!c.parent_contact) e.parent_contact = 'Parent contact number is required.'; else if (!phoneOk(c.parent_contact)) e.parent_contact = 'Enter a valid number with 10 to 15 digits, for example 0300-1234567.';
  if (!c.parent_email) e.parent_email = 'Parent email is required.'; else if (!EMAIL_RE.test(c.parent_email)) e.parent_email = 'Enter a valid email address.';
  if (!c.address) e.address = 'Home address is required.';
  if (!c.admission_date) e.admission_date = 'Admission date is required.';
  else if (c.dob && c.admission_date < c.dob) e.admission_date = 'Admission date cannot be before the date of birth.';
  return { errors: e, clean: c };
}

/** Which DB error belongs to which form field (so the message appears next to the input, not only at the top). */
export function fieldForDbError(msg: string): string | null {
  const m = msg.toLowerCase();
  if (m.includes('admission number')) return 'admission_no';
  if (m.includes('parent email')) return 'parent_email';
  if (m.includes('parent contact')) return 'parent_contact';
  if (m.includes('date of birth')) return 'dob';
  if (m.includes('admission date')) return 'admission_date';
  if (m.includes('already registered in') || m.includes('student full name')) return 'full_name';
  if (m.includes("father's name")) return 'father_name';
  if (m.includes('gender')) return 'gender';
  if (m.includes('home address')) return 'address';
  if (m.includes('previous school')) return 'previous_school';
  return null;
}
export function fieldForClassError(msg: string): string | null {
  const m = msg.toLowerCase();
  if (m.includes('already registered')) return 'section';
  if (m.includes('class name')) return 'name';
  if (m.includes('section')) return 'section';
  if (m.includes('teacher')) return 'teacher';
  if (m.includes('academic year')) return 'year';
  if (m.includes('capacity')) return 'capacity';
  return null;
}

export type ClassRow = { id: string; name: string; section: string; class_teacher_name: string | null; academic_year: string | null; capacity: number | null; students: number };
export type Overview = { school: { id: string; name: string; school_code: string; username: string | null; principal_name: string | null; email: string; phone: string | null; address: string | null; logo_path: string | null }; classes: ClassRow[]; students_total: number };

export type StepState = 'done' | 'current' | 'locked';
/** Step 1 is done as soon as the school exists (you can only be here after registering it). */
export function stepStates(o: Overview | null): { school: StepState; klass: StepState; students: StepState; done: number; percent: number } {
  const hasSchool = !!o?.school; const hasClass = (o?.classes.length ?? 0) > 0; const hasStudents = (o?.students_total ?? 0) > 0;
  const school: StepState = hasSchool ? 'done' : 'current';
  const klass: StepState = hasClass ? 'done' : hasSchool ? 'current' : 'locked';
  const students: StepState = hasStudents ? 'done' : hasClass ? 'current' : 'locked';
  const done = [school, klass, students].filter((s) => s === 'done').length;
  return { school, klass, students, done, percent: Math.round((done / 3) * 100) };
}
export const classLabel = (c: { name: string; section: string }) => (c.section ? `${c.name} – Section ${c.section}` : c.name);
