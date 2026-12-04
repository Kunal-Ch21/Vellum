'use client';
import { createContext, useContext } from 'react';
import type { Note, Mode } from '@/lib/types';
export const StudioContext = createContext<{
  note: Note;
  updateNote: (patch: Partial<Note>) => void;
  mode: Mode;
  notify: (text: string) => void;
  openNote: (title: string) => void;
}>({} as never);
export const useStudio = () => useContext(StudioContext);
