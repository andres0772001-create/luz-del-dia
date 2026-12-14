import React, { useEffect, useState } from 'react';
import { BookOpen, Gamepad2, Home, SlidersHorizontal } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { BibleArchiveSheet } from './components/BibleArchiveSheet';
import { CapituloScreen } from './components/CapituloScreen';
import { InicioScreen } from './components/InicioScreen';
import { JuegoScreen } from './components/JuegoScreen';
import { loadBibleArchive } from './services/bibleStorage';
import {
  cacheChapterQuiz,
  cacheDailyReflection,
  loadUserProgress,
  loadUserSettings,
  recordChapterCompleted,
  recordQuizCompleted,
  saveUserProgress,
  saveUserSettings,
} from './services/progressStorage';
import {
  AppScreen,
  DailyReflectionCache,
  LoadedBibleArchive,
  QuizQuestion,
  UserProgress,
  UserSettings,
} from './types/bible';

export default function App() {
  const [activeScreen, setActiveScreen] = useState<AppScreen>('inicio');
  const [archive, setArchive] = useState<LoadedBibleArchive | null>(null);
  const [progress, setProgress] = useState<UserProgress>(() => loadUserProgress());
  const [settings, setSettings] = useState<UserSettings>(() => loadUserSettings());
  const [isBibleSheetOpen, setIsBibleSheetOpen] = useState(false);

  useEffect(() => {
    void loadBibleArchive().then((loaded) => {
      if (loaded) setArchive(loaded);
    });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveUserSettings(settings);
  }, [settings]);

  const handleSelectChapter = (bookId: string, chapter: number) => {
    const next: UserProgress = {
      ...progress,
      currentBookId: bookId,
      currentChapter: chapter,
    };
    setProgress(next);
    saveUserProgress(next);
  };

  const handleCompleteChapter = (bookId: string, chapter: number, advanceToNext: boolean) => {
    const updated = recordChapterCompleted(progress, bookId, chapter, advanceToNext);
    setProgress(updated);
  };

  const handleCompleteQuiz = (bookId: string, chapter: number, score: number, total: number) => {
    const updated = recordQuizCompleted(progress, bookId, chapter, score, total);
    setProgress(updated);
  };

  const handleCacheReflection = (cache: DailyReflectionCache) => {
    const updated = cacheDailyReflection(progress, cache);
    setProgress(updated);
  };

  const handleCacheQuiz = (chapterKey: string, questions: QuizQuestion[]) => {
    const updated = cacheChapterQuiz(progress, chapterKey, questions);
    setProgress(updated);
  };

  const navItems: { id: AppScreen; label: string; mobileLabel: string; icon: React.ElementType }[] =
    [
      { id: 'inicio', label: 'Inicio', mobileLabel: 'Inicio', icon: Home },
      { id: 'capitulo', label: 'Capítulo de hoy', mobileLabel: 'Capítulo', icon: BookOpen },
      { id: 'juego', label: 'Juego del día', mobileLabel: 'Juego', icon: Gamepad2 },
    ];

  return (
    <div
      className={`min-h-screen bg-[#faf7f0] text-[#1b2434] transition-colors dark:bg-[#0c1422] dark:text-[#f5f1e8] font-scale-${settings.fontScale}`}
    >
      {/* Barra superior (Contrato de 3 zonas limpio en escritorio y barra compacta en móvil) */}
      <header className="sticky top-0 z-30 border-b border-[#e5dcc8] bg-[#faf7f0]/92 backdrop-blur-md dark:border-[#263654] dark:bg-[#0c1422]/92">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:h-16">
          {/* Zona 1: Marca en una sola línea */}
          <button
            type="button"
            onClick={() => setActiveScreen('inicio')}
            className="font-serif text-xl font-bold tracking-tight text-[#1b3b6f] whitespace-nowrap shrink-0 dark:text-[#dfb65c] sm:text-2xl"
          >
            Luz de Cada Día
          </button>

          {/* Zona 2: Enlaces de navegación en una línea */}
          <nav aria-label="Navegación principal" className="hidden md:flex items-center gap-7">
            {navItems.map((item) => {
              const isActive = activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveScreen(item.id)}
                  className={`min-h-[44px] border-b-2 px-1 text-base font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'border-[#1b3b6f] text-[#1b3b6f] dark:border-[#dfb65c] dark:text-[#dfb65c]'
                      : 'border-transparent text-[#525d70] hover:text-[#1b2434] dark:text-[#b8c2d4] dark:hover:text-[#f5f1e8]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zona 3: 1 acción principal contextual */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setIsBibleSheetOpen(true)}
              className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[#e5dcc8] bg-white px-3.5 py-2 text-sm font-semibold text-[#1b2434] transition-colors hover:bg-[#f3ede0] whitespace-nowrap shrink-0 dark:border-[#263654] dark:bg-[#172338] dark:text-[#f5f1e8] dark:hover:bg-[#1f2e4a]"
            >
              <SlidersHorizontal className="h-4 w-4 text-[#b68934] dark:text-[#dfb65c]" aria-hidden="true" />
              <span>Biblia y lectura</span>
            </button>
          </div>
        </div>
      </header>

      {/* Contenido principal */}
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6 md:pb-12 md:pt-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeScreen}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            {activeScreen === 'inicio' && (
              <InicioScreen
                archive={archive}
                progress={progress}
                settings={settings}
                onNavigate={setActiveScreen}
                onOpenBibleSheet={() => setIsBibleSheetOpen(true)}
                onCacheReflection={handleCacheReflection}
              />
            )}

            {activeScreen === 'capitulo' && (
              <CapituloScreen
                archive={archive}
                progress={progress}
                settings={settings}
                onUpdateSettings={setSettings}
                onSelectChapter={handleSelectChapter}
                onCompleteChapter={handleCompleteChapter}
                onNavigate={setActiveScreen}
                onOpenBibleSheet={() => setIsBibleSheetOpen(true)}
              />
            )}

            {activeScreen === 'juego' && (
              <JuegoScreen
                archive={archive}
                progress={progress}
                settings={settings}
                onCacheQuiz={handleCacheQuiz}
                onCompleteQuiz={handleCompleteQuiz}
                onSelectChapter={handleSelectChapter}
                onNavigate={setActiveScreen}
                onOpenBibleSheet={() => setIsBibleSheetOpen(true)}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Pie sobrio en escritorio */}
      <footer className="hidden border-t border-[#e5dcc8] py-6 text-center text-sm text-[#525d70] dark:border-[#263654] dark:text-[#b8c2d4] md:block">
        Luz de Cada Día · Lectura católica con fidelidad al canon de 73 libros
      </footer>

      {/* Navegación inferior ergonómica para pulgar en celular */}
      <nav
        aria-label="Navegación móvil"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#e5dcc8] bg-[#faf7f0]/95 backdrop-blur-md dark:border-[#263654] dark:bg-[#0c1422]/95 md:hidden"
      >
        <div className="grid h-16 grid-cols-3 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveScreen(item.id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 transition-colors ${
                  isActive
                    ? 'text-[#1b3b6f] dark:text-[#dfb65c]'
                    : 'text-[#525d70] dark:text-[#b8c2d4]'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Panel de archivo bíblico, tema oscuro y tamaño de letra */}
      <BibleArchiveSheet
        isOpen={isBibleSheetOpen}
        onClose={() => setIsBibleSheetOpen(false)}
        archive={archive}
        onArchiveUpdated={setArchive}
        settings={settings}
        onUpdateSettings={setSettings}
      />
    </div>
  );
}
