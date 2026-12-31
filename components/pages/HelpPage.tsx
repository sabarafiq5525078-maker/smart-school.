'use client';
export default function HelpPage() {
  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-extrabold text-navy">Help & Support</h1>
      <div className="card space-y-2 text-sm text-slate-600">
        <p><b className="text-navy">Shuruaat:</b> 1) Classes banayein 2) Subjects 3) Students/Teachers add karein 4) Users & Roles se teacher/parent accounts banayein 5) Teacher Assignment se teacher ko class dein.</p>
        <p><b className="text-navy">Attendance:</b> Attendance menu mein class aur date chunein.</p>
        <p><b className="text-navy">Fees:</b> Pehle Fee Management mein fee banayein, phir Payments mein payment likhein; receipt print karein.</p>
        <p><b className="text-navy">Support:</b> support@yourdomain.com (apna asli email set karein).</p>
      </div>
    </div>
  );
}
