import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Gamepad2,
  Pause,
  Play,
  Square,
  Volume2,
} from 'lucide-react';
import {
  findBookById,
  getNextCanonicalChapter,
  getPreviousCanonicalChapter,
} from '../data/catholicCanon';
import { getChapterVerses } from '../services/bibleParser';
import {
  ChapterNarrator,
  isSpeechSynthesisSupported,
  NarrationStatus,
} from '../services/speechService';
import {
  AppScreen,
  LoadedBibleArchive,
  SpeechSpeed,
  UserProgress,
  UserSettings,
} from '../types/bible';
import { MissingTextNotice } from './MissingTextNotice';

interface CapituloScreenProps {
  archive: LoadedBibleArchive | null;
  progress: UserProgress;
  settings: UserSettings;
  onUpdateSettings: (next: UserSettings) => void;
  onSelectChapter: (bookId: string, chapter: number) => void;
  onCompleteChapter: (bookId: string, chapter: number, advanceToNext: boolean) => void;
  onNavigate: (screen: AppScreen) => void;
  onOpenBibleSheet: () => void;
}

const SPEED_OPTIONS: { value: SpeechSpeed; label: string }[] = [
  { value: 0.75, label: '0.75x Lento' },
  { value: 0.9, label: '0.9x Sereno' },
  { value: 1.0, label: '1.0x Normal' },
  { value: 1.15, label: '1.15x Ágil' },
];

export const CapituloScreen: React.FC<CapituloScreenProps> = ({
  archive,
  progress,
  settings,
  onUpdateSettings,
  onSelectChapter,
  onCompleteChapter,
  onNavigate,
  onOpenBibleSheet,
}) => {
  const bookId = progress.currentBookId;
  const chapter = progress.currentChapter;
  const bookMeta = useMemo(() => findBookById(bookId), [bookId]);
  const verses = useMemo(() => getChapterVerses(archive, bookId, chapter), [archive, bookId, chapter]);

  const chapterKey = `${bookId}:${chapter}`;
  const isCompleted = progress.completedChapters.includes(chapterKey);

  const [narrationStatus, setNarrationStatus] = useState<NarrationStatus>('idle');
  const [activeVerseNumber, setActiveVerseNumber] = useState<number | null>(null);
  const [justCompletedBanner, setJustCompletedBanner] = useState(false);

  const narratorRef = useRef<ChapterNarrator | null>(null);
  const verseRefs = useRef<Record<number, HTMLButtonElement | null>>({});

  useEffect(() => {
    const narrator = new ChapterNarrator({
      onVerseChange: (vNum) => setActiveVerseNumber(vNum),
      onStatusChange: (status) => setNarrationStatus(status),
    });
    narratorRef.current = narrator;
    return () => {
      narrator.stop();
    };
  }, []);

  useEffect(() => {
    narratorRef.current?.stop();
    setJustCompletedBanner(false);
  }, [bookId, chapter]);

  useEffect(() => {
    if (activeVerseNumber !== null) {
      const el = verseRefs.current[activeVerseNumber];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [activeVerseNumber]);

  const handlePlayOrResume = () => {
    if (!verses || !narratorRef.current) return;
    if (narrationStatus === 'paused') {
      narratorRef.current.resume();
    } else if (narrationStatus === 'playing') {
      narratorRef.current.pause();
    } else {
      narratorRef.current.start(verses, 0, settings.speechSpeed);
    }
  };

  const handleStop = () => {
    narratorRef.current?.stop();
  };

  const handleSpeedChange = (newSpeed: SpeechSpeed) => {
    onUpdateSettings({ ...settings, speechSpeed: newSpeed });
    narratorRef.current?.setRate(newSpeed);
  };

  const handleStartFromVerse = (index: number) => {
    if (!verses || !narratorRef.current || !isSpeechSynthesisSupported()) return;
    narratorRef.current.start(verses, index, settings.speechSpeed);
  };

  const handlePrevChapter = () => {
    const prev = getPreviousCanonicalChapter(bookId, chapter);
    onSelectChapter(prev.bookId, prev.chapter);
  };

  const handleNextChapter = () => {
    const next = getNextCanonicalChapter(bookId, chapter);
    onSelectChapter(next.bookId, next.chapter);
  };

  const handleMarkCompleted = () => {
    onCompleteChapter(bookId, chapter, false);
    setJustCompletedBanner(true);
  };

  const speechAvailable = isSpeechSynthesisSupported();

  return (
    <div className="space-y-6">
      {/* Cabecera del capítulo */}
      <section className="rounded-3xl border border-[#e5dcc8] bg-white p-6 shadow-sm dark:border-[#263654] dark:bg-[#172338] sm:p-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-medium text-[#b68934] dark:text-[#dfb65c]">
              {bookMeta?.testament === 'AT' ? 'Antiguo Testamento' : 'Nuevo Testamento'} ·{' '}
              {bookMeta?.category ?? 'Sagrada Escritura'}
              {bookMeta?.deuterocanonical ? ' · Deuterocanónico' : ''}
              {bookMeta?.hasGreekAdditions ? ' · Incluye partes griegas' : ''}
            </p>
            <h1 className="mt-1 font-serif text-3xl font-bold text-[#1b2434] dark:text-[#f5f1e8] sm:text-4xl">
              {bookMeta?.name ?? bookId}, Capítulo {chapter}
            </h1>
            <p className="mt-1 text-sm text-[#525d70] dark:text-[#b8c2d4] tabular-nums">
              {verses
                ? `${verses.length} versículos cargados${isCompleted ? ' · Completado' : ''}`
                : 'Capítulo sin texto cargado en tu archivo'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handlePrevChapter}
              className="flex min-h-[48px] items-center gap-2 rounded-xl border border-[#e5dcc8] bg-[#faf7f0] px-4 py-2.5 text-sm font-semibold text-[#1b2434] transition-colors hover:bg-[#f3ede0] dark:border-[#263654] dark:bg-[#131e31] dark:text-[#f5f1e8] dark:hover:bg-[#1d2b45]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Anterior</span>
            </button>
            <button
              type="button"
              onClick={handleNextChapter}
              className="flex min-h-[48px] items-center gap-2 rounded-xl border border-[#e5dcc8] bg-[#faf7f0] px-4 py-2.5 text-sm font-semibold text-[#1b2434] transition-colors hover:bg-[#f3ede0] dark:border-[#263654] dark:bg-[#131e31] dark:text-[#f5f1e8] dark:hover:bg-[#1d2b45]"
            >
              <span>Siguiente</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Barra de narración en español */}
        {verses && (
          <div className="mt-6 border-t border-[#e5dcc8] pt-5 dark:border-[#263654]">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={!speechAvailable}
                  onClick={handlePlayOrResume}
                  className="flex min-h-[54px] items-center justify-center gap-2.5 rounded-xl bg-[#1b3b6f] px-6 py-3 text-base font-semibold text-[#faf7f0] transition-colors hover:bg-[#142d56] disabled:opacity-50 dark:bg-[#dfb65c] dark:text-[#0c1422] dark:hover:bg-[#caa14b]"
                >
                  {narrationStatus === 'playing' ? (
                    <>
                      <Pause className="h-5 w-5" aria-hidden="true" />
                      <span>Pausar lectura</span>
                    </>
                  ) : narrationStatus === 'paused' ? (
                    <>
                      <Play className="h-5 w-5" aria-hidden="true" />
                      <span>Continuar lectura</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-5 w-5" aria-hidden="true" />
                      <span>Escuchar capítulo en voz alta</span>
                    </>
                  )}
                </button>

                {narrationStatus !== 'idle' && (
                  <button
                    type="button"
                    onClick={handleStop}
                    className="flex min-h-[54px] items-center justify-center gap-2 rounded-xl border border-[#e5dcc8] bg-[#faf7f0] px-5 py-3 text-base font-semibold text-[#1b2434] transition-colors hover:bg-[#f3ede0] dark:border-[#263654] dark:bg-[#131e31] dark:text-[#f5f1e8]"
                  >
                    <Square className="h-4 w-4" aria-hidden="true" />
                    <span>Detener</span>
                  </button>
                )}
              </div>

              {/* Control de velocidad */}
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Velocidad de narración">
                <span className="mr-1 text-sm font-medium text-[#525d70] dark:text-[#b8c2d4]">
                  Velocidad:
                </span>
                {SPEED_OPTIONS.map((opt) => {
                  const active = settings.speechSpeed === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleSpeedChange(opt.value)}
                      className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-[#1b3b6f] bg-[#1b3b6f] text-[#faf7f0] dark:border-[#7aa2e3] dark:bg-[#7aa2e3] dark:text-[#0c1422]'
                          : 'border-[#e5dcc8] bg-[#faf7f0] text-[#1b2434] hover:bg-[#f3ede0] dark:border-[#263654] dark:bg-[#131e31] dark:text-[#f5f1e8]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {!speechAvailable && (
              <p className="mt-3 text-sm text-[#7f2d2d] dark:text-[#f09090]">
                Tu navegador no admite lectura en voz alta automática; puedes leer el texto completo a
                continuación.
              </p>
            )}

            {speechAvailable && (
              <p className="mt-3 text-xs text-[#525d70] dark:text-[#b8c2d4]">
                Consejo: también puedes tocar cualquier versículo para iniciar la narración desde ese
                punto.
              </p>
            )}
          </div>
        )}
      </section>

      {/* Contenido del capítulo o aviso de falta de texto */}
      {!verses ? (
        <MissingTextNotice
          archive={archive}
          requestedBookId={bookId}
          requestedChapter={chapter}
          onOpenBibleSheet={onOpenBibleSheet}
          onJumpToChapter={onSelectChapter}
        />
      ) : (
        <section
          aria-label="Texto bíblico del capítulo"
          className="rounded-3xl border border-[#e5dcc8] bg-white p-5 shadow-sm dark:border-[#263654] dark:bg-[#172338] sm:p-8"
        >
          <div className="space-y-2.5">
            {verses.map((v, idx) => {
              const isHighlighted = activeVerseNumber === v.number;
              return (
                <button
                  key={v.number}
                  ref={(el) => {
                    verseRefs.current[v.number] = el;
                  }}
                  type="button"
                  onClick={() => handleStartFromVerse(idx)}
                  className={`block w-full rounded-2xl px-4 py-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#1b3b6f] dark:focus-visible:outline-[#dfb65c] ${
                    isHighlighted
                      ? 'bg-[#f3ede0] ring-2 ring-[#b68934]/70 dark:bg-[#1f2f4d] dark:ring-[#dfb65c]/75'
                      : 'hover:bg-[#faf7f0] dark:hover:bg-[#131e31]'
                  }`}
                >
                  <p className="reader-verse text-[#1b2434] dark:text-[#f5f1e8]">
                    <span
                      className={`mr-3 inline-block min-w-[1.75rem] font-serif text-lg font-bold tabular-nums ${
                        isHighlighted
                          ? 'text-[#b68934] dark:text-[#dfb65c]'
                          : 'text-[#1b3b6f] dark:text-[#7aa2e3]'
                      }`}
                    >
                      {v.number}
                    </span>
                    <span>{v.text}</span>
                  </p>
                </button>
              );
            })}
          </div>

          {/* Cierre del capítulo y acciones de avance */}
          <div className="mt-8 border-t border-[#e5dcc8] pt-6 dark:border-[#263654]">
            {justCompletedBanner && (
              <div
                role="status"
                className="mb-5 rounded-2xl border border-[#2f7d57]/35 bg-[#eef7f2] p-4 text-base text-[#1e573b] dark:bg-[#132920] dark:text-[#98dfb8]"
              >
                Capítulo guardado en tu camino espiritual. Sumaste puntos y mantienes viva tu racha
                diaria.
              </div>
            )}

            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <button
                type="button"
                onClick={handleMarkCompleted}
                className={`flex min-h-[54px] flex-1 items-center justify-center gap-2.5 rounded-xl px-6 py-3 text-base font-semibold transition-colors ${
                  isCompleted
                    ? 'border border-[#2f7d57]/40 bg-[#eef7f2] text-[#1e573b] dark:bg-[#132920] dark:text-[#98dfb8]'
                    : 'bg-[#1b3b6f] text-[#faf7f0] hover:bg-[#142d56] dark:bg-[#dfb65c] dark:text-[#0c1422] dark:hover:bg-[#caa14b]'
                }`}
              >
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                <span>
                  {isCompleted
                    ? 'Capítulo completado en tu camino'
                    : 'Marcar capítulo como leído (+25 puntos)'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('juego')}
                className="flex min-h-[54px] items-center justify-center gap-2.5 rounded-xl border border-[#1b3b6f] bg-transparent px-6 py-3 text-base font-semibold text-[#1b3b6f] transition-colors hover:bg-[#1b3b6f] hover:text-[#faf7f0] dark:border-[#dfb65c] dark:text-[#dfb65c] dark:hover:bg-[#dfb65c] dark:hover:text-[#0c1422]"
              >
                <Gamepad2 className="h-5 w-5" aria-hidden="true" />
                <span>Jugar 5 preguntas de este capítulo</span>
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
