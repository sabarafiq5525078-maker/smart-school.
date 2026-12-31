// Shared password policy (browser + server). Server (API routes) is the final authority.
export const PW_MIN = 10;
const COMMON = ['password', 'password1', 'password123', '12345678', '123456789', '1234567890', 'qwerty123', 'qwertyuiop', 'iloveyou', 'admin123', 'welcome1', 'letmein123', 'smartschool', 'school123', 'pakistan123', 'abcd1234', 'changeme', 'p@ssw0rd', 'pass1234'];

/** Returns a list of problems (empty list = password is acceptable). */
export function checkPassword(pw: string, ctx: { email?: string; name?: string } = {}): string[] {
  const p = pw || ''; const out: string[] = [];
  if (p.length < PW_MIN) out.push(`Kam az kam ${PW_MIN} characters hon.`);
  if (p.length > 128) out.push('Password 128 characters se chhota ho.');
  const kinds = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(p)).length;
  if (kinds < 3) out.push('Capital, small, number aur symbol mein se kam az kam 3 qisam ke characters hon.');
  const low = p.toLowerCase();
  if (COMMON.some((c) => low.includes(c))) out.push('Yeh password bohat aam hai, koi aur chunein.');
  if (/(.)\1{3,}/.test(p)) out.push('Aik hi character baar baar na likhein (jaise aaaa).');
  const local = (ctx.email || '').split('@')[0].toLowerCase();
  if (local.length >= 4 && low.includes(local)) out.push('Password mein email ka naam shamil na ho.');
  const nm = (ctx.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (nm.length >= 5 && low.replace(/[^a-z0-9]/g, '').includes(nm)) out.push('Password mein school/user ka naam shamil na ho.');
  return out;
}

/** 0 (very weak) .. 4 (strong) – only for the strength meter. */
export function passwordScore(pw: string): number {
  if (!pw) return 0;
  if (checkPassword(pw).length) return Math.min(2, Math.floor(pw.length / 6));
  return pw.length >= 16 ? 4 : pw.length >= 13 ? 3 : 3;
}

/** Cryptographically random password that always satisfies the policy. */
export function generatePassword(len = 14): string {
  const sets = ['abcdefghjkmnpqrstuvwxyz', 'ABCDEFGHJKMNPQRSTUVWXYZ', '23456789', '#$%&*+-=?@'];
  const all = sets.join('');
  const rnd = (n: number) => { const b = new Uint32Array(1); const lim = Math.floor(0x100000000 / n) * n; let x: number; do { crypto.getRandomValues(b); x = b[0]; } while (x >= lim); return x % n; };
  const chars = sets.map((s) => s[rnd(s.length)]);
  while (chars.length < len) chars.push(all[rnd(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) { const j = rnd(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  return chars.join('');
}
