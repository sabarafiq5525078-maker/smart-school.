'use client';
import { useState } from 'react';
import Icon from '@/components/Icon';

// Har feature ki apni (alag) illustration. Sab ek hi style mein banaye gaye hain: gol kinare wale kaghaz/cards,
// purple + navy + gold. Rang CSS variables se aate hain, is liye Light aur Dark dono mein sahi dikhte hain.
// Sab SVG hain: kisi bhi size par saaf (pixelate / stretch nahi hote).

const Stage = ({ children }: { children: React.ReactNode }) => (
  <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" role="img" aria-hidden="true" focusable="false">
    <rect width="320" height="200" className="i-stage" />
    <rect x="-30" y="120" width="380" height="100" className="i-stage2" opacity=".7" transform="rotate(-6 160 160)" />
    <rect x="262" y="14" width="34" height="34" rx="10" className="i-g2" opacity=".35" />
    <rect x="22" y="150" width="26" height="26" rx="8" className="i-p2" opacity=".45" />
    {children}
  </svg>
);

const Paper = ({ x, y, w, h, r = 10 }: { x: number; y: number; w: number; h: number; r?: number }) => (
  <>
    <rect x={x + 3} y={y + 6} width={w} height={h} rx={r} className="i-shadow" />
    <rect x={x} y={y} width={w} height={h} rx={r} className="i-paper" />
  </>
);
const Lines = ({ x, y, w, n, gap = 11 }: { x: number; y: number; w: number; n: number; gap?: number }) => (
  <>{Array.from({ length: n }).map((_, i) => <rect key={i} x={x} y={y + i * gap} width={i % 3 === 2 ? w * 0.6 : w} height="5" rx="2.5" className="i-line" />)}</>
);
const Tick = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <path d={`M${x} ${y} l${4 * s} ${4 * s} l${8 * s} ${-9 * s}`} className="i-gs" strokeWidth={3 * s} strokeLinecap="round" strokeLinejoin="round" />
);
const Person = ({ x, y, s = 1, cap = false }: { x: number; y: number; s?: number; cap?: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <circle cx="0" cy="-8" r="9" className="i-p" />
    <path d="M-16 20 C-16 4 16 4 16 20 Z" className="i-p" />
    {cap && <><path d="M-14 -17 L0 -24 L14 -17 L0 -10 Z" className="i-g" /><rect x="-7" y="-14" width="14" height="5" className="i-g" opacity=".0" /></>}
  </g>
);

const SCENES: Record<string, () => JSX.Element> = {
  fees: () => (
    <Stage>
      <Paper x={96} y={16} w={128} h={170} />
      <rect x="96" y="16" width="128" height="30" rx="10" className="i-p" />
      <rect x="96" y="34" width="128" height="12" className="i-p" />
      <rect x="110" y="26" width="46" height="6" rx="3" className="i-g2" />
      <Lines x={110} y={60} w={100} n={3} />
      <rect x="110" y="98" width="100" height="1.6" className="i-line" />
      <Lines x={110} y={108} w={100} n={2} />
      <rect x="108" y="140" width="104" height="26" rx="8" className="i-g2" />
      <text x="118" y="158" fontSize="12" fontWeight="800" className="i-ink" fontFamily="sans-serif">PKR</text>
      <rect x="150" y="150" width="52" height="7" rx="3.5" className="i-g" />
      <g className="il-bob">
        {[0, 1, 2].map((i) => <g key={i}><ellipse cx="252" cy={168 - i * 11} rx="24" ry="8" className="i-g" /><rect x="228" y={158 - i * 11} width="48" height="10" className="i-g" /><ellipse cx="252" cy={158 - i * 11} rx="24" ry="8" className="i-g2" /></g>)}
      </g>
      <rect x="40" y="60" width="44" height="30" rx="8" className="i-b" /><rect x="40" y="68" width="44" height="6" className="i-b2" />
    </Stage>
  ),
  registration: () => (
    <Stage>
      <Paper x={72} y={18} w={176} h={166} r={12} />
      <rect x="88" y="34" width="44" height="52" rx="10" className="i-p2" />
      <Person x={110} y={62} s={1.05} />
      <Lines x={146} y={38} w={86} n={4} gap={13} />
      <rect x="88" y="100" width="144" height="16" rx="6" className="i-stage2" /><rect x="88" y="100" width="144" height="16" rx="6" className="i-lines" strokeWidth="1.4" />
      <rect x="88" y="124" width="144" height="16" rx="6" className="i-stage2" /><rect x="88" y="124" width="144" height="16" rx="6" className="i-lines" strokeWidth="1.4" />
      <rect x="88" y="150" width="70" height="22" rx="8" className="i-g" /><rect x="100" y="158" width="46" height="6" rx="3" className="i-ink" opacity=".75" />
      <g className="il-bob"><rect x="248" y="96" width="40" height="40" rx="12" className="i-p" /><path d="M258 116 h20 M268 106 v20" className="i-g2" stroke="currentColor" strokeWidth="0" /><path d="M259 116h18M268 107v18" stroke="rgb(var(--il-g2))" strokeWidth="4" strokeLinecap="round" /></g>
    </Stage>
  ),
  classes: () => (
    <Stage>
      <rect x="52" y="20" width="216" height="92" rx="10" className="i-g" />
      <rect x="58" y="26" width="204" height="80" rx="7" className="i-b" />
      <path d="M74 50 h60 M74 66 h90 M74 82 h44" className="i-g2" stroke="currentColor" strokeWidth="0" />
      <path d="M74 50h60M74 66h90M74 82h44" stroke="rgb(var(--il-g2))" strokeWidth="4" strokeLinecap="round" opacity=".9" />
      <path d="M196 76 l8 8 l16 -20" stroke="rgb(var(--il-g))" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(${62 + i * 54} 128)`}>
          <rect x="0" y="0" width="40" height="8" rx="3" className="i-p" /><rect x="4" y="8" width="4" height="22" className="i-p2" /><rect x="32" y="8" width="4" height="22" className="i-p2" />
          <circle cx="20" cy="-10" r="7" className={i % 2 ? 'i-g' : 'i-p2'} />
        </g>
      ))}
    </Stage>
  ),
  attendance: () => (
    <Stage>
      <Paper x={50} y={18} w={220} h={166} />
      <rect x="50" y="18" width="220" height="28" rx="10" className="i-p" /><rect x="50" y="34" width="220" height="12" className="i-p" />
      {['M', 'T', 'W', 'T', 'F'].map((d, i) => <text key={i} x={98 + i * 34} y="37" fontSize="11" fontWeight="800" className="i-g2" textAnchor="middle" fontFamily="sans-serif">{d}</text>)}
      {Array.from({ length: 4 }).map((_, r) => (
        <g key={r}>
          <rect x="62" y={60 + r * 30} width="22" height="6" rx="3" className="i-line" /><rect x="62" y={70 + r * 30} width="14" height="5" rx="2.5" className="i-line" />
          {Array.from({ length: 5 }).map((__, c) => {
            const absent = (r === 1 && c === 2) || (r === 3 && c === 0);
            return absent ? <path key={c} d={`M${91 + c * 34} ${63 + r * 30} l10 10 m0 -10 l-10 10`} stroke="rgb(var(--il-r))" strokeWidth="3" strokeLinecap="round" /> : <Tick key={c} x={91 + c * 34} y={69 + r * 30} />;
          })}
        </g>
      ))}
      <g className="il-bob" transform="rotate(32 270 150)"><rect x="262" y="120" width="10" height="56" rx="3" className="i-g" /><path d="M262 176 l5 10 l5 -10z" className="i-ink" /></g>
    </Stage>
  ),
  'teacher-attendance': () => (
    <Stage>
      <rect x="62" y="14" width="168" height="176" rx="12" className="i-b" />
      <rect x="116" y="8" width="60" height="16" rx="6" className="i-g" />
      <rect x="72" y="30" width="148" height="152" rx="8" className="i-paper" />
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(82 ${42 + i * 34})`}>
          <rect width="24" height="24" rx="7" className="i-p2" /><circle cx="12" cy="9" r="4.5" className="i-p" /><path d="M4 21 C4 13 20 13 20 21z" className="i-p" />
          <rect x="32" y="3" width="52" height="6" rx="3" className="i-ink" opacity=".75" /><rect x="32" y="14" width="34" height="5" rx="2.5" className="i-line" />
          <rect x="100" y="2" width="30" height="20" rx="7" className={i === 2 ? 'i-r' : 'i-g2'} opacity={i === 2 ? .55 : 1} />
          {i === 2 ? <path d="M110 8l10 8m0-8l-10 8" stroke="rgb(var(--il-ink))" strokeWidth="2.4" strokeLinecap="round" /> : <path d="M108 12l5 5l9-10" stroke="rgb(var(--il-ink))" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />}
        </g>
      ))}
      <g className="il-bob"><path d="M262 20 v34" stroke="rgb(var(--il-g))" strokeWidth="3" /><rect x="238" y="52" width="48" height="66" rx="9" className="i-paper" /><rect x="238" y="52" width="48" height="16" rx="9" className="i-g" /><circle cx="262" cy="86" r="9" className="i-p2" /><Person x={262} y={90} s={0.5} /><rect x="248" y="104" width="28" height="4" rx="2" className="i-line" /></g>
    </Stage>
  ),
  timetable: () => (
    <Stage>
      <Paper x={44} y={20} w={232} h={162} />
      <rect x="44" y="20" width="232" height="26" rx="10" className="i-p" /><rect x="44" y="34" width="232" height="12" className="i-p" />
      {[84, 212].map((x) => <rect key={x} x={x} y="12" width="8" height="18" rx="4" className="i-g" />)}
      {Array.from({ length: 5 }).map((_, c) => <rect key={c} x={56 + c * 44} y="54" width="38" height="8" rx="4" className="i-line" />)}
      {[[0, 0, 28, 'i-b2'], [0, 40, 40, 'i-g2'], [1, 14, 36, 'i-p2'], [1, 62, 22, 'i-b2'], [2, 0, 40, 'i-g2'], [2, 52, 32, 'i-p2'], [3, 22, 30, 'i-b2'], [3, 62, 22, 'i-g2'], [4, 0, 28, 'i-p2'], [4, 38, 46, 'i-b2']].map(([c, y, h, k], i) => (
        <rect key={i} x={56 + (c as number) * 44} y={70 + (y as number)} width="38" height={h as number} rx="6" className={k as string} />
      ))}
      <rect x="146" y="116" width="38" height="4" rx="2" className="i-g" />
    </Stage>
  ),
  exams: () => (
    <Stage>
      <Paper x={84} y={16} w={140} h={170} />
      <rect x="98" y="30" width="62" height="8" rx="4" className="i-p" /><rect x="98" y="44" width="40" height="5" rx="2.5" className="i-line" />
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(98 ${66 + i * 28})`}>
          <rect width="14" height="14" rx="4" className="i-stage2" /><rect width="14" height="14" rx="4" className="i-lines" strokeWidth="1.5" />
          {i < 2 && <Tick x={3} y={7} s={0.55} />}
          <rect x="22" y="1" width={88 - i * 8} height="5" rx="2.5" className="i-ink" opacity=".55" /><rect x="22" y="10" width="64" height="4" rx="2" className="i-line" />
        </g>
      ))}
      <g className="il-bob" transform="rotate(30 262 130)"><rect x="255" y="92" width="14" height="70" rx="3" className="i-g" /><rect x="255" y="92" width="14" height="13" rx="3" className="i-p" /><path d="M255 162 l7 15 l7 -15z" className="i-g2" /><path d="M259.5 172 l2.5 5 l2.5 -5z" className="i-ink" /></g>
      <circle cx="58" cy="60" r="20" className="i-paper" /><circle cx="58" cy="60" r="20" className="i-gs" strokeWidth="4" /><path d="M58 48v13l9 5" className="i-inks" strokeWidth="3" strokeLinecap="round" />
    </Stage>
  ),
  results: () => (
    <Stage>
      <Paper x={66} y={16} w={176} h={170} />
      <rect x="66" y="16" width="176" height="28" rx="10" className="i-b" /><rect x="66" y="32" width="176" height="12" className="i-b" />
      <rect x="80" y="26" width="60" height="7" rx="3.5" className="i-g2" />
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(80 ${56 + i * 28})`}>
          <rect width="76" height="6" rx="3" className="i-ink" opacity=".5" /><rect x="0" y="11" width="46" height="4" rx="2" className="i-line" />
          <rect x="96" y="0" width="40" height="8" rx="4" className="i-line" /><rect x="96" y="0" width={[36, 30, 38, 24][i]} height="8" rx="4" className="i-p" />
          <rect x="140" y="-3" width="22" height="18" rx="6" className={i === 0 ? 'i-g' : 'i-g2'} /><text x="151" y="10" fontSize="11" fontWeight="800" textAnchor="middle" className="i-ink" fontFamily="sans-serif">{['A+', 'A', 'A+', 'B'][i]}</text>
        </g>
      ))}
      <g className="il-bob">
        <path d="M262 150 l-10 34 l14 -8 l14 8 l-10 -34z" className="i-p" />
        <circle cx="262" cy="130" r="26" className="i-g" /><circle cx="262" cy="130" r="19" className="i-g2" /><path d="M262 119 l4.2 8.6 9.4 1.3 -6.8 6.6 1.6 9.4 -8.4 -4.4 -8.4 4.4 1.6 -9.4 -6.8 -6.6 9.4 -1.3z" className="i-g" />
      </g>
    </Stage>
  ),
  reports: () => (
    <Stage>
      <Paper x={150} y={30} w={112} h={150} />
      <Lines x={164} y={46} w={84} n={3} />
      <rect x="164" y="96" width="84" height="64" rx="8" className="i-stage2" />
      <path d="M170 150 L190 128 L206 138 L242 106" className="i-bs" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <Paper x={44} y={44} w={140} h={136} />
      {[34, 52, 40, 70, 58, 86].map((h, i) => <rect key={i} x={58 + i * 20} y={166 - h} width="13" height={h} rx="4" className={i % 2 ? 'i-g' : 'i-p'} />)}
      <rect x="58" y="56" width="52" height="7" rx="3.5" className="i-ink" opacity=".6" /><rect x="58" y="68" width="34" height="5" rx="2.5" className="i-line" />
      <g className="il-bob"><path d="M268 70 l5 10 l11 1.5 l-8 8 l2 11 l-10 -5.5 l-10 5.5 l2 -11 l-8 -8 l11 -1.5z" className="i-g" /></g>
    </Stage>
  ),
  teachers: () => (
    <Stage>
      <rect x="40" y="22" width="130" height="80" rx="9" className="i-g" /><rect x="45" y="27" width="120" height="70" rx="6" className="i-b" />
      <path d="M58 46h50M58 62h80M58 78h36" stroke="rgb(var(--il-g2))" strokeWidth="4" strokeLinecap="round" />
      <Paper x={150} y={52} w={130} h={128} r={12} />
      <rect x="150" y="52" width="130" height="36" rx="12" className="i-p" /><rect x="150" y="72" width="130" height="16" className="i-p" />
      <g className="il-bob"><circle cx="190" cy="92" r="24" className="i-paper" /><circle cx="190" cy="92" r="24" className="i-gs" strokeWidth="3.5" /><Person x={190} y={96} s={1} cap /></g>
      <rect x="222" y="62" width="44" height="6" rx="3" className="i-g2" />
      <rect x="166" y="132" width="98" height="7" rx="3.5" className="i-ink" opacity=".6" /><rect x="166" y="146" width="60" height="5" rx="2.5" className="i-line" />
      <rect x="166" y="160" width="34" height="12" rx="6" className="i-p2" /><rect x="206" y="160" width="40" height="12" rx="6" className="i-g2" />
    </Stage>
  ),
  students: () => (
    <Stage>
      <g transform="rotate(-8 130 110)"><Paper x={60} y={42} w={130} h={100} r={12} /><rect x="60" y="42" width="130" height="22" rx="12" className="i-b" /><rect x="60" y="54" width="130" height="10" className="i-b" /></g>
      <Paper x={110} y={50} w={150} h={116} r={12} />
      <rect x="110" y="50" width="150" height="26" rx="12" className="i-p" /><rect x="110" y="64" width="150" height="12" className="i-p" />
      <rect x="124" y="58" width="50" height="6" rx="3" className="i-g2" />
      <g className="il-bob"><rect x="124" y="88" width="48" height="58" rx="10" className="i-p2" /><Person x={148} y={118} s={1.15} /></g>
      <Lines x={186} y={92} w={60} n={3} gap={14} />
      <rect x="186" y="136" width="44" height="14" rx="7" className="i-g" /><rect x="194" y="141" width="28" height="4" rx="2" className="i-ink" opacity=".7" />
    </Stage>
  ),
  school: () => (
    <Stage>
      <ellipse cx="160" cy="182" rx="120" ry="8" className="i-shadow" />
      <rect x="62" y="84" width="196" height="94" rx="4" className="i-paper" />
      <path d="M48 86 L160 30 L272 86 Z" className="i-p" /><path d="M72 84 L160 42 L248 84 Z" className="i-p2" opacity=".55" />
      <circle cx="160" cy="68" r="9" className="i-g" /><circle cx="160" cy="68" r="4" className="i-paper" />
      {[78, 106, 198, 226].map((x) => <rect key={x} x={x} y="98" width="12" height="34" rx="3" className="i-b2" />)}
      {[78, 106, 198, 226].map((x) => <rect key={x} x={x} y="144" width="12" height="22" rx="3" className="i-line" />)}
      <rect x="136" y="116" width="48" height="62" rx="6" className="i-b" /><path d="M160 116 v62" className="i-g2" stroke="currentColor" strokeWidth="0" /><path d="M160 118v60" stroke="rgb(var(--il-g))" strokeWidth="2.5" />
      <rect x="124" y="176" width="72" height="6" rx="2" className="i-line" /><rect x="114" y="180" width="92" height="6" rx="2" className="i-line" opacity=".7" />
      <g className="il-bob"><path d="M160 30 v-20" stroke="rgb(var(--il-ink))" strokeWidth="2.5" /><path d="M160 10 h22 l-6 7 l6 7 h-22z" className="i-g" /></g>
    </Stage>
  ),
};

// Baqi (sahayak) modules ke liye: ek jaisa saaf scene + module ka apna icon. Har module ka rang/kaghaz thora alag rakha gaya hai.
function Generic({ icon, seed }: { icon: string; seed: number }) {
  const acc = ['i-p', 'i-b', 'i-g'][seed % 3];
  const acc2 = ['i-p2', 'i-b2', 'i-p2'][seed % 3];
  const flip = seed % 2 === 0;
  return (
    <div className="relative h-full w-full">
      <svg viewBox="0 0 320 140" preserveAspectRatio="xMidYMid slice" role="img" aria-hidden="true" focusable="false">
        <rect width="320" height="140" className="i-stage" />
        <rect x="-20" y="80" width="360" height="80" className="i-stage2" opacity=".7" transform="rotate(-5 160 110)" />
        <g transform={`rotate(${flip ? -9 : 9} 160 70)`}><rect x={flip ? 64 : 176} y="26" width="80" height="92" rx="10" className="i-paper" /><rect x={flip ? 74 : 186} y="40" width="46" height="5" rx="2.5" className="i-line" /><rect x={flip ? 74 : 186} y="52" width="60" height="5" rx="2.5" className="i-line" /><rect x={flip ? 74 : 186} y="64" width="34" height="5" rx="2.5" className="i-line" /></g>
        <rect x={flip ? 186 : 52} y="36" width="76" height="70" rx="10" className={acc2} opacity=".35" />
        <rect x="262" y="14" width="30" height="30" rx="9" className="i-g2" opacity=".4" />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <span className="il-bob grid h-[56px] w-[56px] place-items-center rounded-2xl shadow-gold ring-2 ring-white/50" style={{ background: 'linear-gradient(135deg,#67E8F9,#06B6D4 55%,#0891B2)', color: '#0F1B3F' }}>
          <Icon name={icon} className="h-7 w-7" />
        </span>
      </div>
    </div>
  );
}

// Asli tasveer: public/features/<key>.jpg (ya .webp). File maujood ho to photo dikhti hai, warna neeche wali illustration.
function Illustration({ k, icon, index }: { k: string; icon: string; index: number }) {
  const S = SCENES[k];
  if (S) return <S />;
  return <Generic icon={icon} seed={index} />;
}
export default function FeatureArt({ k, icon, index = 0, title = '' }: { k: string; icon: string; index?: number; title?: string }) {
  const [ext, setExt] = useState(0);
  const exts = ['jpg', 'webp'];
  if (ext >= exts.length) return <Illustration k={k} icon={icon} index={index} />;
  return (
    <>
      <img
        src={`/features/${k}.${exts[ext]}`} alt={title} loading={index < 4 ? 'eager' : 'lazy'} decoding="async"
        onError={() => setExt((e) => e + 1)} className="fphoto"
      />
      <span className="fphoto-shade" aria-hidden />
    </>
  );
}
export const hasScene = (k: string) => k in SCENES;

// Homepage ke Intro Box ke andar dikhne wali "dashboard" tasveer (sirf illustration: koi nakli number/data nahi).
export function HeroArt() {
  return (
    <svg viewBox="0 0 420 320" role="img" aria-label="School dashboard illustration" className="h-auto w-full">
      <defs>
        <linearGradient id="hg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#67E8F9" /><stop offset="1" stopColor="#06B6D4" /></linearGradient>
      </defs>
      <rect x="22" y="262" width="376" height="14" rx="7" className="i-shadow" />
      <rect x="28" y="22" width="364" height="246" rx="22" className="i-paper" />
      <rect x="28" y="22" width="364" height="246" rx="22" fill="none" stroke="rgb(6 182 212)" strokeOpacity=".55" strokeWidth="1.5" />
      <rect x="28" y="22" width="364" height="34" rx="22" className="i-p" /><rect x="28" y="40" width="364" height="16" className="i-p" />
      {[0, 1, 2].map((i) => <rect key={i} x={46 + i * 16} y="33" width="9" height="9" rx="4.5" className={i === 0 ? 'i-g' : 'i-g2'} opacity={i === 0 ? 1 : 0.6} />)}
      <rect x="40" y="70" width="64" height="186" rx="14" className="i-stage" />
      {[0, 1, 2, 3, 4].map((i) => <g key={i}><rect x="52" y={84 + i * 34} width="16" height="16" rx="5" className={i === 0 ? 'i-g' : 'i-p2'} /><rect x="74" y={89 + i * 34} width="20" height="5" rx="2.5" className={i === 0 ? 'i-ink' : 'i-line'} opacity={i === 0 ? 0.6 : 1} /></g>)}
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${118 + i * 88} 70)`}>
          <rect width="80" height="56" rx="12" className="i-stage2" />
          <rect x="10" y="12" width="26" height="6" rx="3" className="i-ink" opacity=".5" />
          <rect x="10" y="26" width="44" height="12" rx="4" className={['i-p', 'i-b', 'i-g'][i]} />
          <rect x="10" y="44" width="30" height="4" rx="2" className="i-line" />
        </g>
      ))}
      <rect x="118" y="138" width="166" height="118" rx="14" className="i-stage2" />
      {[34, 56, 44, 76, 62, 92, 70].map((h, i) => <rect key={i} x={132 + i * 21} y={242 - h} width="13" height={h} rx="4" className={i % 3 === 2 ? 'i-g' : 'i-p'} />)}
      <path d="M134 214 L160 196 L186 204 L214 170 L242 178 L268 156" className="i-bs" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="296" y="138" width="86" height="118" rx="14" className="i-stage2" />
      {[0, 1, 2, 3].map((i) => <g key={i}><rect x="306" y={150 + i * 26} width="22" height="22" rx="7" className={['i-p2', 'i-g2', 'i-b2', 'i-p2'][i]} /><rect x="334" y={154 + i * 26} width="38" height="5" rx="2.5" className="i-ink" opacity=".5" /><rect x="334" y={164 + i * 26} width="26" height="4" rx="2" className="i-line" /></g>)}
      <g className="il-bob">
        <rect x="334" y="6" width="68" height="48" rx="14" fill="url(#hg1)" />
        <path d="M368 18c-7 0-11 5-11 11v6l-4 5h30l-4-5v-6c0-6-4-11-11-11z" fill="#0F1B3F" /><rect x="363" y="43" width="10" height="4" rx="2" fill="#0F1B3F" />
      </g>
      <g className="il-bob" style={{ animationDelay: '-2s' }}>
        <rect x="6" y="206" width="74" height="60" rx="14" className="i-paper" /><rect x="6" y="206" width="74" height="60" rx="14" fill="none" stroke="rgb(6 182 212)" strokeOpacity=".7" strokeWidth="1.5" />
        <rect x="6" y="206" width="74" height="18" rx="14" className="i-b" /><rect x="6" y="216" width="74" height="8" className="i-b" />
        {[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => <rect key={r + '-' + c} x={16 + c * 15} y={232 + r * 10} width="9" height="6" rx="2" className={(r + c) % 4 === 1 ? 'i-g' : 'i-line'} />))}
      </g>
    </svg>
  );
}
