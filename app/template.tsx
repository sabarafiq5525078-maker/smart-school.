'use client';
import { motion } from 'framer-motion';

// Halki, smooth page transition. Sirf opacity (transform nahi) taake fixed sidebar/header kabhi na hile.
export default function Template({ children }: { children: React.ReactNode }) {
  return <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35, ease: 'easeOut' }}>{children}</motion.div>;
}
