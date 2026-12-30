import { NextResponse } from 'next/server';
import { bearer, rateLimited, userClient } from '@/lib/server';

export const runtime = 'nodejs';
export const maxDuration = 30;

const tz = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' });

export async function POST(req: Request) {
  const token = bearer(req);
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const sb = userClient(token); // RLS lagu: AI sirf wohi dekhta hai jo user dekh sakta hai
  const { data: u } = await sb.auth.getUser(token);
  if (!u.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (rateLimited(`ai:${u.user.id}`, 15, 60_000)) return NextResponse.json({ error: 'Bohat zyada sawal. Ek minute baad try karein.' }, { status: 429 });
  if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json({ error: 'AI abhi configure nahi: server par ANTHROPIC_API_KEY set karein.' }, { status: 503 });

  const { data: me } = await sb.from('profiles').select('role, school_id').eq('id', u.user.id).maybeSingle();
  if (!me || !['school_owner', 'administrator', 'principal', 'accountant', 'teacher'].includes(me.role)) return NextResponse.json({ error: 'AI assistant sirf staff ke liye hai.' }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const message = String(body.message || '').slice(0, 1000);
  if (!message.trim()) return NextResponse.json({ error: 'Sawal likhein.' }, { status: 400 });
  const history = (Array.isArray(body.history) ? body.history : []).slice(-6).filter((m: any) => ['user', 'assistant'].includes(m?.role)).map((m: any) => ({ role: m.role, content: String(m.content).slice(0, 2000) }));

  const t = tz(); const month = t.slice(0, 7); const d30 = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const [classes, students, attToday, tAtt, pays, fees, att30, res] = await Promise.all([
    sb.from('classes').select('id,name,section'),
    sb.from('students').select('id,full_name,class_id').eq('status', 'active').limit(5000),
    sb.from('attendance').select('status,class_id,students(full_name)').eq('date', t).limit(5000),
    sb.from('teacher_attendance').select('status,teachers(full_name)').eq('date', t),
    sb.from('payments').select('amount').gte('paid_on', `${month}-01`).limit(5000),
    sb.from('fees').select('title,balance,class_id,due_date,students(full_name,parent_contact)').gt('balance', 0).order('due_date').limit(60),
    sb.from('attendance').select('student_id,status,students(full_name)').eq('status', 'absent').gte('date', d30).limit(5000),
    sb.from('results').select('percentage,subjects(name),students(full_name)').limit(5000),
  ]);

  const cn = (id: string) => { const c = (classes.data || []).find((x: any) => x.id === id); return c ? `${c.name} ${c.section}`.trim() : id; };
  const perClass: Record<string, { n: number; present: number; marked: number }> = {};
  (students.data || []).forEach((s: any) => ((perClass[cn(s.class_id)] ||= { n: 0, present: 0, marked: 0 }).n++));
  (attToday.data || []).forEach((a: any) => { const o = (perClass[cn(a.class_id)] ||= { n: 0, present: 0, marked: 0 }); o.marked++; if (a.status === 'present' || a.status === 'late') o.present++; });
  const absent30: Record<string, number> = {}; (att30.data || []).forEach((r: any) => { const k = r.students?.full_name || r.student_id; absent30[k] = (absent30[k] || 0) + 1; });
  const subj: Record<string, number[]> = {}; (res.data || []).forEach((r: any) => (subj[r.subjects?.name || '?'] ||= []).push(Number(r.percentage)));

  const context = {
    date: t, user_role: me.role, note: 'Empty/zero values can mean the user has no permission or no data yet.',
    total_active_students: (students.data || []).length,
    classes: Object.entries(perClass).map(([name, o]) => ({ class: name, students: o.n, marked_today: o.marked, present_today: o.present, attendance_pct_today: o.marked ? Math.round((o.present / o.marked) * 100) : null })),
    absent_students_today: (attToday.data || []).filter((a: any) => a.status === 'absent').map((a: any) => a.students?.full_name),
    teachers_absent_today: (tAtt.data || []).filter((a: any) => a.status === 'absent').map((a: any) => a.teachers?.full_name),
    fee_collected_this_month_pkr: (pays.data || []).reduce((s: number, p: any) => s + Number(p.amount), 0),
    pending_fees_top60: (fees.data || []).map((f: any) => ({ student: f.students?.full_name, class: cn(f.class_id), fee: f.title, pending_pkr: f.balance, due: f.due_date, parent_contact: f.students?.parent_contact })),
    students_absent_3plus_days_last_30: Object.entries(absent30).filter(([, n]) => n >= 3).map(([name, days]) => ({ name, days })),
    subject_average_pct: Object.entries(subj).map(([name, a]) => ({ subject: name, avg: Math.round(a.reduce((x, y) => x + y, 0) / a.length), entries: a.length })),
  };

  const system = `You are Smart School's AI office assistant for a school in Pakistan. Answer ONLY using the JSON data provided below. Never invent numbers or names. If the data is empty or missing, say so and mention it may be due to permissions or no records yet. Reply in the same language/script the user writes in (Urdu, Roman Urdu or English), be brief and clear, amounts in PKR. When asked to draft parent messages, write a polite draft and remind that a staff member must review/approve before sending.\n\nSCHOOL DATA (user role: ${me.role}):\n${JSON.stringify(context)}`;

  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: process.env.AI_MODEL || 'claude-sonnet-5-5', max_tokens: 900, system, messages: [...history, { role: 'user', content: message }] }),
  });
  if (!r.ok) return NextResponse.json({ error: 'AI service error. API key / model name check karein.' }, { status: 502 });
  const j = await r.json();
  return NextResponse.json({ answer: (j.content || []).map((c: any) => c.text || '').join('') });
}
