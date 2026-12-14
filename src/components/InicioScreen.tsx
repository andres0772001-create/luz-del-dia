import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Gamepad2,
  Loader2,
  Pause,
  RefreshCw,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  computeSpiritualLevel,
  findBookById,
  SAINT_MEDALS,
} from '../data/catholicCanon';
import { getChapterVerses, getDailyVerseFromArchive } from '../services/bibleParser';
import {
  getFormattedSpanishDate,
  getTodayDateKey,
} from '../services/progressStorage';
import {
  isSpeechSynthesisSupported,
  speakSingleText,
  stopAllSpeech,
} from '../services/speechService';
import {
  AppScreen,
  DailyReflectionCache,
  LoadedBibleArchive,
  UserProgress,
  UserSettings,
} from '../types/bible';
import { SacredImage } from './SacredImage';

interface InicioScreenProps {
  archive: LoadedBibleArchive | null;
  progress: UserProgress;
  settings: UserSettings;
  onNavigate: (screen: AppScreen) => void;
  onOpenBibleSheet: () => void;
  onCacheReflection: (cache: DailyReflectionCache) => void;
}

export const InicioScreen: React.FC<InicioScreenProps> = ({
  archive,
  progress,
  settings,
  onNavigate,
  onOpenBibleSheet,
  onCacheReflection,
}) => {
  const todayKey = getTodayDateKey();
  const formattedDate = useMemo(() => getFormattedSpanishDate(), []);
  const levelInfo = useMemo(() => computeSpiritualLevel(progress.points), [progress.points]);

  const dailyVerse = useMemo(
    () =>
      getDailyVerseFromArchive(
        archive,
        progress.currentBookId,
        progress.currentChapter,
        todayKey
      ),
    [archive, progress.currentBookId, progress.currentChapter, todayKey]
  );

  const [reflectionData, setReflectionData] = useState<{
    reflection: string;
    prayerCue: string;
  } | null>(null);
  const [loadingReflection, setLoadingReflection] = useState(false);
  const [reflectionError, setReflectionError] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const scheduledBook = findBookById(progress.currentBookId);
  const scheduledChapterAvailable = Boolean(
    getChapterVerses(archive, progress.currentBookId, progress.currentChapter)
  );
  const currentChapterKey = `${progress.currentBookId}:${progress.currentChapter}`;
  const quizRecord = progress.completedQuizzes[currentChapterKey];

  useEffect(() => {
    return () => {
      stopAllSpeech();
    };
  }, []);

  useEffect(() => {
    if (!dailyVerse) {
      setReflectionData(null);
      setReflectionError(null);
      return;
    }

    const cached = progress.dailyReflectionCache;
    if (
      cached &&
      cached.date === todayKey &&
      cached.citation === dailyVerse.citation &&
      cached.verseText === dailyVerse.verse.text
    ) {
      setReflectionData({
        reflection: cached.reflection,
        prayerCue: cached.prayerCue,
      });
      setReflectionError(null);
      return;
    }

    let active = true;
    const fetchReflection = async () => {
      setLoadingReflection(true);
      setReflectionError(null);
      try {
        const res = await fetch('/api/reflection', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            verseText: dailyVerse.verse.text,
            citation: dailyVerse.citation,
            bookName: dailyVerse.bookName,
            chapterNumber: dailyVerse.chapter,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'No se pudo obtener la reflexión de hoy.');
        }
        if (!active) return;
        const result = {
          reflection: String(data.reflection || ''),
          prayerCue: String(data.prayerCue || ''),
        };
        setReflectionData(result);
        onCacheReflection({
          date: todayKey,
          citation: dailyVerse.citation,
          verseText: dailyVerse.verse.text,
          reflection: result.reflection,
          prayerCue: result.prayerCue,
        });
      } catch (err: unknown) {
        if (!active) return;
        setReflectionError(
          err instanceof Error
            ? err.message
            : 'No fue posible preparar la reflexión en este momento.'
        );
      } finally {
        if (active) setLoadingReflection(false);
      }
    };

    fetchReflection();
    return () => {
      active = false;
    };
  }, [dailyVerse, todayKey]);

  const handleToggleListen = () => {
    if (!dailyVerse) return;
    if (isSpeaking) {
      stopAllSpeech();
      setIsSpeaking(false);
      return;
    }

    const spokenParts = [
      `Versículo del día, ${dailyVerse.citation}.`,
      dailyVerse.verse.text,
    ];
    if (reflectionData?.reflection) {
      spokenParts.push('Reflexión católica.', reflectionData.reflection);
    }
    if (reflectionData?.prayerCue) {
      spokenParts.push(reflectionData.prayerCue);
    }

    speakSingleText(
      spokenParts.join(' '),
      settings.speechSpeed,
      () => setIsSpeaking(true),
      () => setIsSpeaking(false),
      () => setIsSpeaking(false)
    );
  };

  const handleRetryReflection = async () => {
    if (!dailyVerse) return;
    setLoadingReflection(true);
    setReflectionError(null);
    try {
      const res = await fetch('/api/reflection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          verseText: dailyVerse.verse.text,
          citation: dailyVerse.citation,
          bookName: dailyVerse.bookName,
          chapterNumber: dailyVerse.chapter,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo obtener la reflexión.');
      }
      const result = {
        reflection: String(data.reflection || ''),
        prayerCue: String(data.prayerCue || ''),
      };
      setReflectionData(result);
      onCacheReflection({
        date: todayKey,
        citation: dailyVerse.citation,
        verseText: dailyVerse.verse.text,
        reflection: result.reflection,
        prayerCue: result.prayerCue,
      });
    } catch (err: unknown) {
      setReflectionError(
        err instanceof Error ? err.message : 'Error al reintentar la reflexión.'
      );
    } finally {
      setLoadingReflection(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Hero Banner: Stained glass sanctuary + daily summary */}
      <section className="relative overflow-hidden rounded-3xl border border-[#e5dcc8] bg-white shadow-sm dark:border-[#263654] dark:bg-[#172338]">
        <div className="halo-glow pointer-events-none absolute inset-0" />
        <div className="relative grid items-stretch lg:grid-cols-12">
          <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7">
            <div>
              <p className="text-sm font-medium capitalize text-[#b68934] dark:text-[#dfb65c]">
                {formattedDate} · Camino de fe
              </p>
              <h1 className="mt-2 font-serif text-3xl font-bold tracking-tight text-[#1b2434] dark:text-[#f5f1e8] sm:text-4xl lg:text-5xl text-balance">
                Paz y bien en tu lectura de hoy
              </h1>
              <p className="reader-prose mt-3 max-w-xl text-[#525d70] dark:text-[#b8c2d4]">
                Un instante sereno para escuchar la Palabra de Dios, recorrer un capítulo de la
                Biblia católica y fortalecer tu caminar diario.
              </p>
            </div>

            <div className="mt-6 border-t border-[#e5dcc8] pt-5 dark:border-[#263654]">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#525d70] dark:text-[#b8c2d4] tabular-nums">
                <span>
                  Nivel: <strong className="text-[#1b2434] dark:text-[#f5f1e8]">{levelInfo.level}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Racha: <strong className="text-[#1b2434] dark:text-[#f5f1e8]">{progress.streakDays} días</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Puntos: <strong className="text-[#1b2434] dark:text-[#f5f1e8]">{progress.points}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Capítulos leídos:{' '}
                  <strong className="text-[#1b2434] dark:text-[#f5f1e8]">
                    {progress.completedChapters.length}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          <div className="relative min-h-[220px] lg:col-span-5 lg:min-h-[300px]">
            <SacredImage
              src="/src/assets/images/hero_luz_stained_glass_1797291789620.jpg"
              alt="Vitral luminoso de catedral en tonos azul mariano, marfil y oro"
              className="h-full w-full object-cover"
              fallbackTitle="Luz de Cada Día"
            />
          </div>
        </div>
      </section>

      {/* Versículo del día */}
      <section aria-labelledby="titulo-versiculo-dia">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="titulo-versiculo-dia"
              className="font-serif text-2xl font-bold text-[#1b2434] dark:text-[#f5f1e8] sm:text-3xl"
            >
              Versículo del día
            </h2>
            <p className="text-sm text-[#525d70] dark:text-[#b8c2d4]">
              Palabra exacta de tu archivo bíblico católico
            </p>
          </div>
          {archive && (
            <button
              type="button"
              onClick={onOpenBibleSheet}
              className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[#e5dcc8] bg-white px-4 py-2 text-sm font-semibold text-[#1b2434] transition-colors hover:bg-[#f3ede0] dark:border-[#263654] dark:bg-[#172338] dark:text-[#f5f1e8] dark:hover:bg-[#1f2e4a]"
            >
              <Upload className="h-4 w-4 text-[#b68934] dark:text-[#dfb65c]" aria-hidden="true" />
              <span>Cambiar archivo</span>
            </button>
          )}
        </div>

        {!dailyVerse ? (
          <div className="rounded-3xl border border-[#e5dcc8] bg-white p-6 shadow-sm dark:border-[#263654] dark:bg-[#172338] sm:p-8">
            <div className="grid items-center gap-6 md:grid-cols-[180px_1fr]">
              <div className="mx-auto w-40 overflow-hidden stained-arch-frame border border-[#e5dcc8] dark:border-[#263654] md:w-full">
                <SacredImage
                  src="/src/assets/images/angel_custodio_luz_1797291790287.jpg"
                  alt="Ilustración sacra de un ángel custodio con lámpara de luz"
                  className="aspect-square w-full object-cover"
                  fallbackTitle="Carga tu Biblia"
                />
              </div>
              <div>
                <h3 className="font-serif text-2xl font-bold text-[#1b2434] dark:text-[#f5f1e8]">
                  Carga tu Biblia católica para recibir el versículo de hoy
                </h3>
                <p className="reader-prose mt-2 text-[#525d70] dark:text-[#b8c2d4]">
                  No inventamos ni completamos versículos de memoria. Sube tu archivo de Biblia
                  católica (.json o .txt) y mostraremos aquí una frase bíblica real con su cita y
                  reflexión católica.
                </p>
                <div className="mt-5">
                  <button
                    type="button"
                    onClick={onOpenBibleSheet}
                    className="flex min-h-[52px] items-center justify-center gap-2.5 rounded-xl bg-[#1b3b6f] px-6 py-3 text-base font-semibold text-[#faf7f0] transition-colors hover:bg-[#142d56] dark:bg-[#dfb65c] dark:text-[#0c1422] dark:hover:bg-[#caa14b]"
                  >
                    <Upload className="h-5 w-5" aria-hidden="true" />
                    <span>Cargar archivo de Biblia católica</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-3xl border border-[#e5dcc8] bg-white p-6 shadow-sm dark:border-[#263654] dark:bg-[#172338] sm:p-8">
            <div className="space-y-6">
              <div>
                <p className="text-sm font-semibold text-[#b68934] dark:text-[#dfb65c]">
                  Texto bíblico · {dailyVerse.citation}
                </p>
                <blockquote className="mt-3 font-serif text-2xl font-semibold leading-snug text-[#1b2434] dark:text-[#f5f1e8] sm:text-3xl text-balance">
                  “{dailyVerse.verse.text}”
                </blockquote>
              </div>

              <hr className="border-[#e5dcc8] dark:border-[#263654]" />

              {/* Reflexión católica generada por Gemini */}
              <div>
                <p className="text-sm font-semibold text-[#1b3b6f] dark:text-[#7aa2e3]">
                  Reflexión católica breve
                </p>

                {loadingReflection && (
                  <div className="mt-3 flex items-center gap-3 text-base text-[#525d70] dark:text-[#b8c2d4]">
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                    <span>Preparando una reflexión serena sobre este versículo...</span>
                  </div>
                )}

                {reflectionError && !loadingReflection && (
                  <div className="mt-3 rounded-2xl border border-[#e5dcc8] bg-[#faf7f0] p-4 dark:border-[#263654] dark:bg-[#131e31]">
                    <p className="text-sm text-[#525d70] dark:text-[#b8c2d4]">{reflectionError}</p>
                    <button
                      type="button"
                      onClick={handleRetryReflection}
                      className="mt-3 flex min-h-[44px] items-center gap-2 rounded-xl border border-[#e5dcc8] bg-white px-4 py-2 text-sm font-semibold text-[#1b2434] transition-colors hover:bg-[#f3ede0] dark:border-[#263654] dark:bg-[#172338] dark:text-[#f5f1e8]"
                    >
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                      <span>Intentar de nuevo</span>
                    </button>
                  </div>
                )}

                {reflectionData && !loadingReflection && (
                  <div className="mt-2 space-y-3">
                    <p className="reader-prose text-[#1b2434] dark:text-[#f5f1e8]">
                      {reflectionData.reflection}
                    </p>
                    {reflectionData.prayerCue && (
                      <p className="font-serif text-xl italic text-[#525d70] dark:text-[#b8c2d4]">
                        {reflectionData.prayerCue}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-3 pt-2 sm:flex-row">
                <button
                  type="button"
                  disabled={!isSpeechSynthesisSupported()}
                  onClick={handleToggleListen}
                  className="flex min-h-[54px] items-center justify-center gap-2.5 rounded-xl bg-[#1b3b6f] px-6 py-3 text-base font-semibold text-[#faf7f0] transition-colors hover:bg-[#142d56] disabled:opacity-50 dark:bg-[#dfb65c] dark:text-[#0c1422] dark:hover:bg-[#caa14b]"
                >
                  {isSpeaking ? (
                    <>
                      <Pause className="h-5 w-5" aria-hidden="true" />
                      <span>Detener audio</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-5 w-5" aria-hidden="true" />
                      <span>Escuchar versículo y reflexión</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('capitulo')}
                  className="flex min-h-[54px] items-center justify-center gap-2 rounded-xl border border-[#e5dcc8] bg-[#faf7f0] px-6 py-3 text-base font-semibold text-[#1b2434] transition-colors hover:bg-[#f3ede0] dark:border-[#263654] dark:bg-[#131e31] dark:text-[#f5f1e8] dark:hover:bg-[#1d2b45]"
                >
                  <BookOpen className="h-5 w-5 text-[#1b3b6f] dark:text-[#7aa2e3]" aria-hidden="true" />
                  <span>Ir al capítulo de hoy</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Accesos principales del día */}
      <section aria-label="Actividades de hoy">
        <div className="grid gap-6 md:grid-cols-2">
          {/* Card: Capítulo de hoy */}
          <article className="flex flex-col justify-between overflow-hidden rounded-3xl border border-[#e5dcc8] bg-white shadow-sm dark:border-[#263654] dark:bg-[#172338]">
            <div className="grid items-stretch sm:grid-cols-[150px_1fr]">
              <div className="h-44 sm:h-full">
                <SacredImage
                  src="/src/assets/images/santo_lectura_luz_1797291791158.jpg"
                  alt="Santo leyendo las Sagradas Escrituras junto a una vela"
                  className="h-full w-full object-cover"
                  fallbackTitle="Capítulo de hoy"
                />
              </div>
              <div className="flex flex-col justify-between p-6">
                <div>
                  <p className="text-sm font-medium text-[#b68934] dark:text-[#dfb65c]">
                    Lectura secuencial · {scheduledBook?.testament === 'AT' ? 'Antiguo Testamento' : 'Nuevo Testamento'}
                  </p>
                  <h3 className="mt-1 font-serif text-2xl font-bold text-[#1b2434] dark:text-[#f5f1e8]">
                    {scheduledBook?.name ?? 'Capítulo'} {progress.currentChapter}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#525d70] dark:text-[#b8c2d4]">
                    {scheduledChapterAvailable
                      ? 'Escucha el capítulo narrado en español con resaltado versículo por versículo y control de velocidad.'
                      : 'Abre esta sección para cargar el archivo bíblico o elegir el capítulo disponible.'}
                  </p>
                </div>

                <div className="mt-5">
                  <button
                    type="button"
                    onClick={() => onNavigate('capitulo')}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1b3b6f] px-5 py-2.5 text-base font-semibold text-[#faf7f0] transition-colors hover:bg-[#142d56] dark:bg-[#7aa2e3] dark:text-[#0c1422] dark:hover:bg-[#92b5ec]"
                  >
                    <span>Abrir capítulo de hoy</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </article>

          {/* Card: Juego del día */}
          <article className="flex flex-col justify-between overflow-hidden rounded-3xl border border-[#e5dcc8] bg-white shadow-sm dark:border-[#263654] dark:bg-[#172338]">
            <div className="grid items-stretch sm:grid-cols-[150px_1fr]">
              <div className="h-44 sm:h-full">
                <SacredImage
                  src="/src/assets/images/paloma_espiritu_luz_1797291790235.jpg"
                  alt="Paloma blanca luminosa rodeada de rayos dorados y vitrales"
                  className="h-full w-full object-cover"
                  fallbackTitle="Juego del día"
                />
              </div>
              <div className="flex flex-col justify-between p-6">
                <div>
                  <p className="text-sm font-medium text-[#b68934] dark:text-[#dfb65c]">
                    Repaso en 5 preguntas ·{' '}
                    {quizRecord ? `Mejor marca: ${quizRecord.score}/${quizRecord.total}` : 'Pendiente hoy'}
                  </p>
                  <h3 className="mt-1 font-serif text-2xl font-bold text-[#1b2434] dark:text-[#f5f1e8]">
                    Juego del capítulo de hoy
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#525d70] dark:text-[#b8c2d4]">
                    Responde 5 preguntas basadas fielmente en{' '}
                    {scheduledBook?.name ?? 'el capítulo'} {progress.currentChapter}, con explicación
                    católica y cita exacta.
                  </p>
                </div>

                <div className="mt-5">
                  <button
                    type="button"
                    onClick={() => onNavigate('juego')}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#1b3b6f] bg-transparent px-5 py-2.5 text-base font-semibold text-[#1b3b6f] transition-colors hover:bg-[#1b3b6f] hover:text-[#faf7f0] dark:border-[#dfb65c] dark:text-[#dfb65c] dark:hover:bg-[#dfb65c] dark:hover:text-[#0c1422]"
                  >
                    <Gamepad2 className="h-5 w-5" aria-hidden="true" />
                    <span>Jugar ahora</span>
                  </button>
                </div>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* Avance y medallas de santos */}
      <section
        aria-labelledby="titulo-medallas"
        className="rounded-3xl border border-[#e5dcc8] bg-white p-6 shadow-sm dark:border-[#263654] dark:bg-[#172338] sm:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2
              id="titulo-medallas"
              className="font-serif text-2xl font-bold text-[#1b2434] dark:text-[#f5f1e8]"
            >
              Tu camino y medallas de santos
            </h2>
            <p className="text-sm text-[#525d70] dark:text-[#b8c2d4] tabular-nums">
              {levelInfo.nextLevel
                ? `Nivel actual: ${levelInfo.level} · Faltan ${levelInfo.pointsToNext} puntos para ${levelInfo.nextLevel}`
                : 'Has alcanzado el nivel Apóstol'}
            </p>
          </div>
          <span className="text-sm font-semibold text-[#b68934] dark:text-[#dfb65c] tabular-nums">
            {progress.unlockedMedals.length} / {SAINT_MEDALS.length} medallas
          </span>
        </div>

        <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-[#f3ede0] dark:bg-[#0c1422]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#1b3b6f] to-[#b68934] transition-all dark:from-[#7aa2e3] dark:to-[#dfb65c]"
            style={{ width: `${Math.max(4, levelInfo.progressPercent)}%` }}
          />
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SAINT_MEDALS.map((medal) => {
            const unlocked = progress.unlockedMedals.includes(medal.id);
            return (
              <div
                key={medal.id}
                className={`rounded-2xl border p-4 transition-colors ${
                  unlocked
                    ? 'border-[#b68934]/50 bg-[#faf7f0] dark:border-[#dfb65c]/40 dark:bg-[#131e31]'
                    : 'border-[#e5dcc8] bg-[#faf7f0]/40 opacity-70 dark:border-[#263654] dark:bg-[#0c1422]/40'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Award
                    className={`h-5 w-5 shrink-0 ${
                      unlocked
                        ? 'text-[#b68934] dark:text-[#dfb65c]'
                        : 'text-[#8c95a6] dark:text-[#637089]'
                    }`}
                    aria-hidden="true"
                  />
                  <h3 className="font-serif text-lg font-bold text-[#1b2434] dark:text-[#f5f1e8]">
                    {medal.saintName}
                  </h3>
                </div>
                <p className="mt-1 text-sm font-semibold text-[#1b3b6f] dark:text-[#7aa2e3]">
                  {medal.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#525d70] dark:text-[#b8c2d4]">
                  {unlocked ? medal.description : medal.requirementLabel}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
