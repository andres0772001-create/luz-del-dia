import { getNextCanonicalChapter } from '../data/catholicCanon';
import {
  DailyReflectionCache,
  QuizQuestion,
  UserProgress,
  UserSettings,
} from '../types/bible';

const PROGRESS_KEY = 'luz_progress_v1';
const SETTINGS_KEY = 'luz_settings_v1';

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getFormattedSpanishDate(): string {
  return new Intl.DateTimeFormat('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());
}

export const DEFAULT_PROGRESS: UserProgress = {
  points: 0,
  streakDays: 0,
  lastActiveDate: null,
  currentBookId: 'genesis',
  currentChapter: 1,
  completedChapters: [],
  completedQuizzes: {},
  unlockedMedals: [],
  dailyReflectionCache: null,
  quizCache: {},
};

export const DEFAULT_SETTINGS: UserSettings = {
  darkMode: false,
  fontScale: 'large',
  speechSpeed: 0.9,
};

export function loadUserProgress(): UserProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      completedChapters: Array.isArray(parsed.completedChapters) ? parsed.completedChapters : [],
      completedQuizzes: parsed.completedQuizzes ?? {},
      unlockedMedals: Array.isArray(parsed.unlockedMedals) ? parsed.unlockedMedals : [],
      quizCache: parsed.quizCache ?? {},
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function saveUserProgress(progress: UserProgress): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function loadUserSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<UserSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveUserSettings(settings: UserSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota issues safely
  }
}

function evaluateMedals(progress: UserProgress): string[] {
  const medals = new Set(progress.unlockedMedals);
  if (progress.completedChapters.length >= 1) {
    medals.add('san_jeronimo');
  }
  if (progress.streakDays >= 3) {
    medals.add('santa_teresa');
  }
  const hasStrongQuiz = Object.values(progress.completedQuizzes).some((q) => q.score >= 4);
  if (hasStrongQuiz) {
    medals.add('san_lucas');
  }
  if (progress.points >= 150) {
    medals.add('san_agustin');
  }
  return Array.from(medals);
}

function updateStreak(progress: UserProgress): { streakDays: number; lastActiveDate: string } {
  const today = getTodayDateKey();
  const yesterday = getYesterdayDateKey();

  if (progress.lastActiveDate === today) {
    return { streakDays: Math.max(1, progress.streakDays), lastActiveDate: today };
  }
  if (progress.lastActiveDate === yesterday) {
    return { streakDays: progress.streakDays + 1, lastActiveDate: today };
  }
  return { streakDays: 1, lastActiveDate: today };
}

export function recordChapterCompleted(
  progress: UserProgress,
  bookId: string,
  chapter: number,
  advanceToNext = true
): UserProgress {
  const chapterKey = `${bookId}:${chapter}`;
  const alreadyCompleted = progress.completedChapters.includes(chapterKey);
  const { streakDays, lastActiveDate } = updateStreak(progress);
  const next = advanceToNext
    ? getNextCanonicalChapter(bookId, chapter)
    : { bookId: progress.currentBookId, chapter: progress.currentChapter };

  const updated: UserProgress = {
    ...progress,
    points: alreadyCompleted ? progress.points : progress.points + 25,
    streakDays,
    lastActiveDate,
    currentBookId: next.bookId,
    currentChapter: next.chapter,
    completedChapters: alreadyCompleted
      ? progress.completedChapters
      : [...progress.completedChapters, chapterKey],
  };
  updated.unlockedMedals = evaluateMedals(updated);
  saveUserProgress(updated);
  return updated;
}

export function recordQuizCompleted(
  progress: UserProgress,
  bookId: string,
  chapter: number,
  score: number,
  total: number
): UserProgress {
  const chapterKey = `${bookId}:${chapter}`;
  const prev = progress.completedQuizzes[chapterKey];
  const { streakDays, lastActiveDate } = updateStreak(progress);

  const earnedPoints = prev ? Math.max(0, (score - prev.score) * 10) : score * 10 + 15;

  const updated: UserProgress = {
    ...progress,
    points: progress.points + earnedPoints,
    streakDays,
    lastActiveDate,
    completedQuizzes: {
      ...progress.completedQuizzes,
      [chapterKey]: {
        score: prev ? Math.max(prev.score, score) : score,
        total,
        date: getTodayDateKey(),
      },
    },
  };
  updated.unlockedMedals = evaluateMedals(updated);
  saveUserProgress(updated);
  return updated;
}

export function cacheDailyReflection(
  progress: UserProgress,
  cache: DailyReflectionCache
): UserProgress {
  const updated: UserProgress = {
    ...progress,
    dailyReflectionCache: cache,
  };
  saveUserProgress(updated);
  return updated;
}

export function cacheChapterQuiz(
  progress: UserProgress,
  chapterKey: string,
  questions: QuizQuestion[]
): UserProgress {
  const updated: UserProgress = {
    ...progress,
    quizCache: {
      ...progress.quizCache,
      [chapterKey]: questions,
    },
  };
  saveUserProgress(updated);
  return updated;
}
