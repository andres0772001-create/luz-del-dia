export type Testament = 'AT' | 'NT';

export type BookCategory =
  | 'Pentateuco'
  | 'Históricos'
  | 'Poéticos y Sapienciales'
  | 'Profetas'
  | 'Evangelios y Hechos'
  | 'Cartas Paulinas'
  | 'Cartas Católicas'
  | 'Apocalipsis';

export interface CatholicBookMeta {
  id: string;
  order: number;
  name: string;
  shortName: string;
  testament: Testament;
  category: BookCategory;
  chaptersCount: number;
  deuterocanonical?: boolean;
  hasGreekAdditions?: boolean;
  aliases: string[];
}

export interface BibleVerse {
  number: number;
  text: string;
}

export interface LoadedBibleBook {
  bookId: string;
  chapters: Record<number, BibleVerse[]>;
}

export interface LoadedBibleArchive {
  fileName: string;
  translationLabel: string;
  uploadedAt: string;
  books: Record<string, LoadedBibleBook>;
  totalBooksLoaded: number;
  totalChaptersLoaded: number;
  totalVersesLoaded: number;
}

export type SpiritualLevel = 'Peregrino' | 'Discípulo' | 'Apóstol';

export interface SaintMedal {
  id: string;
  saintName: string;
  title: string;
  description: string;
  requirementLabel: string;
}

export interface DailyReflectionCache {
  date: string;
  citation: string;
  verseText: string;
  reflection: string;
  prayerCue: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  citation: string;
}

export interface CompletedQuizResult {
  score: number;
  total: number;
  date: string;
}

export interface UserProgress {
  points: number;
  streakDays: number;
  lastActiveDate: string | null;
  currentBookId: string;
  currentChapter: number;
  completedChapters: string[];
  completedQuizzes: Record<string, CompletedQuizResult>;
  unlockedMedals: string[];
  dailyReflectionCache: DailyReflectionCache | null;
  quizCache: Record<string, QuizQuestion[]>;
}

export type FontScale = 'normal' | 'large' | 'xlarge';
export type SpeechSpeed = 0.75 | 0.9 | 1.0 | 1.15;

export interface UserSettings {
  darkMode: boolean;
  fontScale: FontScale;
  speechSpeed: SpeechSpeed;
}

export type AppScreen = 'inicio' | 'capitulo' | 'juego';
