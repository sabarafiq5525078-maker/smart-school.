'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useApp } from '@/components/AppContext';
import { ADMIN } from '@/lib/modules';

export type Cls = { id: string; name: string; section: string | null };
export type Subj = { id: string; name: string; class_id: string | null };

// Classes / subjects / teachers. Teacher ko sirf apni assigned classes milti hain (RLS bhi yahi rokti hai).
export function useExamRefs() {
  const { profile } = useApp();
  const isAdmin = ADMIN.includes(profile?.role);
  const [classes, setClasses] = useState<Cls[]>([]); const [subjects, setSubjects] = useState<Subj[]>([]); const [teachers, setTeachers] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let on = true;
    (async () => {
      const [c, s, t] = await Promise.all([
        supabase.from('classes').select('id,name,section').order('sort_order').order('name'),
        supabase.from('subjects').select('id,name,class_id').order('name').limit(2000),
        supabase.from('teachers').select('full_name').order('full_name').limit(500),
      ]);
      let cls: Cls[] = c.data || [];
      if (profile?.role === 'teacher') {
        const { data: tc } = await supabase.from('teacher_classes').select('class_id').eq('teacher_user_id', profile.id);
        const ids = new Set((tc || []).map((x: any) => x.class_id)); cls = cls.filter((x) => ids.has(x.id));
      } else if (profile?.role === 'parent' || profile?.role === 'student') {
        const { data: st } = await supabase.from('students').select('class_id');
        const ids = new Set((st || []).map((x: any) => x.class_id)); cls = cls.filter((x) => ids.has(x.id));
      }
      if (!on) return;
      setClasses(cls); setSubjects(s.data || []); setTeachers((t.data || []).map((x: any) => x.full_name)); setReady(true);
    })();
    return () => { on = false; };
  }, [profile?.id, profile?.role]);
  const subjectsFor = (classId?: string | null) => subjects.filter((s) => !s.class_id || s.class_id === classId);
  return { classes, subjects, teachers, ready, isAdmin, subjectsFor };
}
