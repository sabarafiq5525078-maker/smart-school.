// Class search ka matching logic. Number exact match hota hai: "1" sirf Class 1 laye ga, 10/11/12 nahi.
export type ClassRow = { id: string; name: string; section: string };
const NOISE = new Set(['class', 'classes', 'grade', 'std', 'standard', 'cls', 'the', 'of']);

export const classLabel = (c: ClassRow) => `${c.name}${c.section ? ' ' + c.section : ''}`.trim();

export function matchClasses(all: ClassRow[], query: string): ClassRow[] {
  const q = query.toLowerCase().trim();
  if (!q) return [];
  const tokens = (q.match(/\d+|[a-z\u0600-\u06ff]+/g) || []).filter((t) => !NOISE.has(t));
  if (!tokens.length) return [];
  const nums = tokens.filter((t) => /^\d+$/.test(t)).map((t) => String(Number(t)));
  const words = tokens.filter((t) => !/^\d+$/.test(t));
  const scored = all.map((c) => {
    const hay = `${c.name} ${c.section}`.toLowerCase();
    const cNums = (c.name.match(/\d+/g) || []).map((n) => String(Number(n)));
    let score = 0;
    if (nums.length) {
      if (!nums.every((n) => cNums.includes(n))) return { c, score: 0 };
      score += 10;
    }
    if (words.length) {
      // "10 a" / "10a" => section A; ya naam ka lafz (nursery, prep...)
      const ok = words.every((w) => hay.includes(w) || c.section.toLowerCase() === w);
      if (!ok) return { c, score: 0 };
      score += 5;
      if (c.section.toLowerCase() === words[words.length - 1]) score += 3;
    }
    if (hay.startsWith(q)) score += 2;
    return { c, score };
  });
  return scored.filter((x) => x.score > 0).sort((a, b) => b.score - a.score || a.c.name.localeCompare(b.c.name, undefined, { numeric: true }) || a.c.section.localeCompare(b.c.section)).map((x) => x.c);
}
