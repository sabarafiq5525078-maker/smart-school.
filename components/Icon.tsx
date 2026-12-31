'use client';
import * as L from 'lucide-react';
export default function Icon({ name, className }: { name: string; className?: string }) {
  const C = (L as any)[name] || L.Circle;
  return <C className={className || 'h-5 w-5'} />;
}
