'use client';
import Link from 'next/link';
import { memo } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Lock } from 'lucide-react';
import Counter from '@/components/Counter';
import FeatureArt from '@/components/FeatureArt';
import type { Feature } from '@/lib/features';

/* =====================================================================================
   FEATURE CARDS (rectangular)
   Har asli module ka apna card: upar uski apni illustration, phir heading aur chhota sa description.
   Card poora ek link hai – click karte hi wahi asli module khulta hai (guest ko pehle login, phir wahi module).
   Grid: mobile 1 column, chhoti screen 2, laptop 3, bari screen 4. Saare cards ek jaisi height/spacing mein.
   ===================================================================================== */
const Card = memo(function Card({ f, i, to, count, locked, compact }: { f: Feature; i: number; to: string; count?: number; locked: boolean; compact?: boolean }) {
  return (
    <motion.li
      initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-30px' }}
      transition={{ duration: 0.45, delay: (i % 4) * 0.06 }} className="h-full list-none"
    >
      <Link href={to} aria-label={`${f.title} kholein`} className={`fcard group ${compact ? 'compact' : ''}`}>
        <div className="fcard-media">
          <FeatureArt k={f.key} icon={f.icon} index={i} title={f.title} />
          {typeof count === 'number' ? (
            <span className="fcard-badge"><Counter value={count} /> {f.unit}</span>
          ) : locked ? (
            <span className="fcard-badge"><Lock className="h-3 w-3" /> Login</span>
          ) : null}
          <span className="fcard-line" aria-hidden />
        </div>
        <div className="fcard-body">
          <h3 className="fcard-title">{f.title}</h3>
          <p className="fcard-desc">{f.desc}</p>
          <span className="fcard-cta">Open module <ArrowRight className="h-4 w-4" /></span>
        </div>
      </Link>
    </motion.li>
  );
});

const GRID = 'grid grid-cols-1 gap-5 min-[560px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';

export function FeatureGrid({ showcase, more, hrefFor, counts, locked }: { showcase: Feature[]; more: Feature[]; hrefFor: (f: Feature) => string; counts: Record<string, number>; locked: boolean }) {
  const cnt = (f: Feature) => (f.table && typeof counts[f.table] === 'number' ? counts[f.table] : undefined);
  return (
    <div>
      <ul className={GRID} aria-label="Core modules">
        {showcase.map((f, i) => <Card key={f.key} f={f} i={i} to={hrefFor(f)} count={cnt(f)} locked={locked} />)}
      </ul>

      {more.length > 0 && (
        <>
          <div className="mt-20 text-center">
            <p className="eyebrow">More modules</p>
            <h3 className="font-display mt-2 text-2xl font-bold text-navy sm:text-3xl">Everything else your school needs</h3>
            <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">Every card below opens the real module in your dashboard.</p>
          </div>
          <ul className={`${GRID} mt-10`} aria-label="More modules">
            {more.map((f, i) => <Card key={f.key} f={f} i={i + showcase.length} to={hrefFor(f)} count={cnt(f)} locked={locked} compact />)}
          </ul>
        </>
      )}
    </div>
  );
}
