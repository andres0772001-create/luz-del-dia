import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Loader2,
  RefreshCw,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import { findBookById, getNextCanonicalChapter } from '../data/catholicCanon';
import { getChapterVerses } from '../services/bibleParser';
import {
  isSpeechSynthesisSupported,
  speakSingleText,
  stopAllSpeech,
} from '../services/speechService';
import {
  AppScreen,
  LoadedBibleArchive,
  QuizQuestion,
  UserProgress,
  UserSettings,
} from '../types/bible';
import { MissingTextNotice } from './MissingTextNotice';
import { SacredImage } from './SacredImage';

interface JuegoScreenProps {
  archive: LoadedBibleArchive | null;
  progress: UserProgress;
  settings: UserSettings;
  onCacheQuiz: (chapterKey: string, questions: QuizQuestion[]) => void;
  onCompleteQuiz: (bookId: string, chapter: number, score: number, total: number) => void;
  onSelectChapter: (bookId: string, chapter: number) => void;
  onNavigate: (screen: AppScreen) => void;
  onOpenBibleSheet: () => void;
}

export const JuegoScreen: React.FC<JuegoScreenProps> = ({
  archive,
  progress,
  settings,
  onCacheQuiz,
  onCompleteQuiz,
  onSelectChapter,
  onNavigate,
  onOpenBibleSheet,
}) => {
  const bookId = progress.currentBookId;
  const chapter = progress.currentChapter;
  const chapterKey = `${bookId}:${chapter}`;
  const bookMeta = useMemo(() => findBookById(bookId), [bookId]);
  const verses = useMemo(() => getChapterVerses(archive, bookId, chapter), [archive, bookId, chapter]);

  const [questions, setQuestions] = useState<QuizQuestion[] | null>(
    progress.quizCache[chapterKey] ?? null
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [answersRecord, setAnswersRecord] = useState<boolean[]>([]);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    return () => {
      stopAllSpeech();
    };
  }, []);

  useEffect(() => {
    setCurrentIdx(0);
    setSelectedOption(null);
    setAnswersRecord([]);
    setFinished(false);
    setError(null);

    if (!verses) {
      setQuestions(null);
      return;
    }

    const cached = progress.quizCache[chapterKey];
    if (cached && cached.length > 0) {
      setQuestions(cached);
      return;
    }

    void generateQuiz();
  }, [chapterKey, verses]);

  const generateQuiz = async (forceRefresh = false) => {
    if (!verses || !bookMeta) return;
    if (!forceRefresh && progress.quizCache[chapterKey]?.length) {
      setQuestions(progress.quizCache[chapterKey]);
      return;
    }

    setLoading(true);
    setError(null);
    setCurrentIdx(0);
    setSelectedOption(null);
    setAnswersRecord([]);
    setFinished(false);

    try {
      const res = await fetch('/api/quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookName: bookMeta.name,
          chapterNumber: chapter,
          verses,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudieron preparar las preguntas.');
      }
      const list = Array.isArray(data.questions) ? (data.questions as QuizQuestion[]) : [];
      if (list.length === 0) {
        throw new Error('No se recibieron preguntas válidas para este capítulo.');
      }
      setQuestions(list);
      onCacheQuiz(chapterKey, list);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Ocurrió un error al preparar el juego de hoy.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSelectOption = (optionIdx: number) => {
    if (selectedOption !== null || !questions) return;
    setSelectedOption(optionIdx);
    const isCorrect = optionIdx === questions[currentIdx].correctIndex;
    setAnswersRecord((prev) => [...prev, isCorrect]);
  };

  const handleNextQuestion = () => {
    stopAllSpeech();
    if (!questions) return;
    if (currentIdx + 1 < questions.length) {
      setCurrentIdx((i) => i + 1);
      setSelectedOption(null);
    } else {
      const finalScore = answersRecord.filter(Boolean).length;
      setFinished(true);
      onCompleteQuiz(bookId, chapter, finalScore, questions.length);
    }
  };

  const handleRestart = () => {
    stopAllSpeech();
    setCurrentIdx(0);
    setSelectedOption(null);
    setAnswersRecord([]);
    setFinished(false);
  };

  const handleSpeakQuestion = (q: QuizQuestion) => {
    if (!isSpeechSynthesisSupported()) return;
    const text =
      selectedOption !== null
        ? `${q.explanation}. Cita bíblica: ${q.citation}.`
        : `${q.question}. Opciones: ${q.options.join('. ')}`;
    speakSingleText(text, settings.speechSpeed);
  };

  const handleAdvanceChapter = () => {
    const next = getNextCanonicalChapter(bookId, chapter);
    onSelectChapter(next.bookId, next.chapter);
    onNavigate('capitulo');
  };

  if (!verses) {
    return (
      <MissingTextNotice
        archive={archive}
        requestedBookId={bookId}
        requestedChapter={chapter}
        onOpenBibleSheet={onOpenBibleSheet}
        onJumpToChapter={onSelectChapter}
      />
    );
  }

  const currentQuestion = questions?.[currentIdx];
  const scoreCount = answersRecord.filter(Boolean).length;

  return (
    <div className="space-y-6">
      {/* Encabezado del juego */}
      <section className="rounded-3xl border border-[#e5dcc8] bg-white p-6 shadow-sm dark:border-[#263654] dark:bg-[#172338] sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[#b68934] dark:text-[#dfb65c]">
              Juego del día · {bookMeta?.name ?? bookId} {chapter}
            </p>
            <h1 className="mt-1 font-serif text-3xl font-bold text-[#1b2434] dark:text-[#f5f1e8] sm:text-4xl">
              Cinco preguntas sobre la lectura
            </h1>
          </div>

          {questions && !loading && (
            <button
              type="button"
              onClick={() => void generateQuiz(true)}
              className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[#e5dcc8] bg-[#faf7f0] px-4 py-2 text-sm font-semibold text-[#1b2434] transition-colors hover:bg-[#f3ede0] dark:border-[#263654] dark:bg-[#131e31] dark:text-[#f5f1e8]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Nuevas preguntas</span>
            </button>
          )}
        </div>
      </section>

      {/* Estado de carga */}
      {loading && (
        <div className="rounded-3xl border border-[#e5dcc8] bg-white p-8 text-center shadow-sm dark:border-[#263654] dark:bg-[#172338]">
          <Loader2
            className="mx-auto h-10 w-10 animate-spin text-[#1b3b6f] dark:text-[#dfb65c]"
            aria-hidden="true"
          />
          <h2 className="mt-4 font-serif text-2xl font-bold text-[#1b2434] dark:text-[#f5f1e8]">
            Preparando las 5 preguntas de {bookMeta?.name} {chapter}
          </h2>
          <p className="mt-2 text-base text-[#525d70] dark:text-[#b8c2d4]">
            Revisando únicamente los versículos cargados en tu archivo para elaborar cada explicación
            y su cita bíblica.
          </p>
        </div>
      )}

      {/* Estado de error */}
      {error && !loading && (
        <div
          role="alert"
          className="rounded-3xl border border-[#c85a5a]/40 bg-white p-6 shadow-sm dark:bg-[#172338] sm:p-8"
        >
          <h2 className="font-serif text-2xl font-bold text-[#7f2d2d] dark:text-[#f09090]">
            No se pudieron crear las preguntas ahora
          </h2>
          <p className="reader-prose mt-2 text-[#525d70] dark:text-[#b8c2d4]">{error}</p>
          <button
            type="button"
            onClick={() => void generateQuiz(true)}
            className="mt-5 flex min-h-[52px] items-center gap-2 rounded-xl bg-[#1b3b6f] px-6 py-3 text-base font-semibold text-[#faf7f0] transition-colors hover:bg-[#142d56] dark:bg-[#dfb65c] dark:text-[#0c1422]"
          >
            <RefreshCw className="h-5 w-5" aria-hidden="true" />
            <span>Reintentar</span>
          </button>
        </div>
      )}

      {/* Pregunta activa */}
      {!loading && !error && questions && currentQuestion && !finished && (
        <section className="rounded-3xl border border-[#e5dcc8] bg-white p-6 shadow-sm dark:border-[#263654] dark:bg-[#172338] sm:p-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-semibold text-[#525d70] dark:text-[#b8c2d4] tabular-nums">
              Pregunta {currentIdx + 1} de {questions.length} · Aciertos: {scoreCount}
            </span>

            {isSpeechSynthesisSupported() && (
              <button
                type="button"
                onClick={() => handleSpeakQuestion(currentQuestion)}
                className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[#e5dcc8] bg-[#faf7f0] px-4 py-2 text-sm font-semibold text-[#1b2434] transition-colors hover:bg-[#f3ede0] dark:border-[#263654] dark:bg-[#131e31] dark:text-[#f5f1e8]"
              >
                <Volume2 className="h-4 w-4 text-[#1b3b6f] dark:text-[#7aa2e3]" aria-hidden="true" />
                <span>Escuchar</span>
              </button>
            )}
          </div>

          <div className="mb-6 h-2.5 w-full overflow-hidden rounded-full bg-[#f3ede0] dark:bg-[#0c1422]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#1b3b6f] to-[#b68934] transition-all dark:from-[#7aa2e3] dark:to-[#dfb65c]"
              style={{ width: `${((currentIdx + 1) / questions.length) * 100}%` }}
            />
          </div>

          <h2 className="font-serif text-2xl font-bold leading-snug text-[#1b2434] dark:text-[#f5f1e8] sm:text-3xl text-balance">
            {currentQuestion.question}
          </h2>

          <div className="mt-6 space-y-3">
            {currentQuestion.options.map((opt, idx) => {
              const isChosen = selectedOption === idx;
              const isCorrectOption = idx === currentQuestion.correctIndex;
              const revealed = selectedOption !== null;

              let buttonStyle =
                'border-[#e5dcc8] bg-[#faf7f0] text-[#1b2434] hover:bg-[#f3ede0] dark:border-[#263654] dark:bg-[#131e31] dark:text-[#f5f1e8] dark:hover:bg-[#1c2b45]';

              if (revealed) {
                if (isCorrectOption) {
                  buttonStyle =
                    'border-[#2f7d57] bg-[#eef7f2] text-[#17462f] dark:border-[#55b887] dark:bg-[#132920] dark:text-[#b7ebd0]';
                } else if (isChosen) {
                  buttonStyle =
                    'border-[#b84a4a] bg-[#fdf2f2] text-[#6d2020] dark:border-[#e07a7a] dark:bg-[#2a171c] dark:text-[#f6b1b1]';
                } else {
                  buttonStyle =
                    'border-[#e5dcc8] bg-[#faf7f0]/50 text-[#525d70] opacity-75 dark:border-[#263654] dark:bg-[#0c1422]/40 dark:text-[#909cb2]';
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={revealed}
                  onClick={() => handleSelectOption(idx)}
                  className={`flex min-h-[58px] w-full items-center justify-between gap-4 rounded-2xl border px-5 py-3.5 text-left text-base font-medium transition-colors sm:text-lg ${buttonStyle}`}
                >
                  <span className="flex items-start gap-3">
                    <span className="font-serif text-xl font-bold tabular-nums opacity-75">
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    <span>{opt}</span>
                  </span>

                  {revealed && isCorrectOption && (
                    <CheckCircle2 className="h-6 w-6 shrink-0 text-[#2f7d57] dark:text-[#6bd09d]" aria-hidden="true" />
                  )}
                  {revealed && isChosen && !isCorrectOption && (
                    <XCircle className="h-6 w-6 shrink-0 text-[#b84a4a] dark:text-[#e58989]" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Explicación con cita bíblica */}
          {selectedOption !== null && (
            <div className="mt-6 rounded-2xl border border-[#e5dcc8] bg-[#faf7f0] p-5 dark:border-[#263654] dark:bg-[#131e31]">
              <div className="flex items-center gap-2 text-base font-bold">
                {selectedOption === currentQuestion.correctIndex ? (
                  <>
                    <CheckCircle2 className="h-5 w-5 text-[#2f7d57] dark:text-[#6bd09d]" aria-hidden="true" />
                    <span className="text-[#1e573b] dark:text-[#98dfb8]">¡Respuesta correcta!</span>
                  </>
                ) : (
                  <>
                    <BookOpen className="h-5 w-5 text-[#1b3b6f] dark:text-[#7aa2e3]" aria-hidden="true" />
                    <span className="text-[#1b3b6f] dark:text-[#7aa2e3]">
                      Revisemos lo que dice el texto
                    </span>
                  </>
                )}
              </div>

              <p className="reader-prose mt-2.5 text-[#1b2434] dark:text-[#f5f1e8]">
                {currentQuestion.explanation}
              </p>

              <p className="mt-3 text-sm font-semibold text-[#b68934] dark:text-[#dfb65c]">
                Cita bíblica: {currentQuestion.citation}
              </p>

              <div className="mt-5">
                <button
                  type="button"
                  onClick={handleNextQuestion}
                  className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-xl bg-[#1b3b6f] px-6 py-3 text-base font-semibold text-[#faf7f0] transition-colors hover:bg-[#142d56] dark:bg-[#dfb65c] dark:text-[#0c1422] dark:hover:bg-[#caa14b]"
                >
                  <span>
                    {currentIdx + 1 < questions.length
                      ? 'Siguiente pregunta'
                      : 'Ver resultado final'}
                  </span>
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Pantalla final de resultados */}
      {!loading && !error && questions && finished && (
        <section className="rounded-3xl border border-[#e5dcc8] bg-white p-6 shadow-sm dark:border-[#263654] dark:bg-[#172338] sm:p-8">
          <div className="grid items-center gap-8 md:grid-cols-[220px_1fr]">
            <div className="mx-auto w-48 overflow-hidden stained-arch-frame border border-[#e5dcc8] dark:border-[#263654] md:w-full">
              <SacredImage
                src="/src/assets/images/paloma_espiritu_luz_1797291790235.jpg"
                alt="Paloma luminosa entre vitrales"
                className="aspect-[4/3] w-full object-cover md:aspect-square"
                fallbackTitle="Juego completado"
              />
            </div>

            <div>
              <p className="text-sm font-semibold text-[#b68934] dark:text-[#dfb65c]">
                Repaso completado · {bookMeta?.name} {chapter}
              </p>
              <h2 className="mt-1 font-serif text-3xl font-bold text-[#1b2434] dark:text-[#f5f1e8] tabular-nums">
                Obtuviste {scoreCount} de {questions.length} aciertos
              </h2>
              <p className="reader-prose mt-2 text-[#525d70] dark:text-[#b8c2d4]">
                {scoreCount >= 4
                  ? 'Excelente atención a la Palabra de Dios. Seguimos caminando con serenidad y constancia.'
                  : 'Cada lectura nos ayuda a comprender mejor las Escrituras. Puedes volver a escuchar el capítulo o repetir el repaso cuando gustes.'}
              </p>

              {scoreCount >= 4 && (
                <div className="mt-4 flex items-center gap-2.5 text-sm font-semibold text-[#b68934] dark:text-[#dfb65c]">
                  <Award className="h-5 w-5" aria-hidden="true" />
                  <span>Medalla de San Lucas Evangelista desbloqueada en tu camino</span>
                </div>
              )}

              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <button
                  type="button"
                  onClick={handleAdvanceChapter}
                  className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#1b3b6f] px-6 py-3 text-base font-semibold text-[#faf7f0] transition-colors hover:bg-[#142d56] dark:bg-[#dfb65c] dark:text-[#0c1422] dark:hover:bg-[#caa14b]"
                >
                  <span>Ir al siguiente capítulo</span>
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={handleRestart}
                  className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-[#e5dcc8] bg-[#faf7f0] px-5 py-3 text-base font-semibold text-[#1b2434] transition-colors hover:bg-[#f3ede0] dark:border-[#263654] dark:bg-[#131e31] dark:text-[#f5f1e8]"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Volver a jugar</span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('capitulo')}
                  className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-[#e5dcc8] bg-white px-5 py-3 text-base font-semibold text-[#1b2434] transition-colors hover:bg-[#f3ede0] dark:border-[#263654] dark:bg-[#172338] dark:text-[#f5f1e8]"
                >
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  <span>Releer capítulo</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
