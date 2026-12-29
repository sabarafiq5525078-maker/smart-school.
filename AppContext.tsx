'use client';
import { createContext, useContext } from 'react';
export type AppState = { profile: any; school: any; signOut: () => void; refreshSchool?: () => Promise<void> };
export const AppContext = createContext<AppState>({ profile: null, school: null, signOut: () => {} });
export const useApp = () => useContext(AppContext);
