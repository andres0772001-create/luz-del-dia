import React, { useRef, useState } from 'react';
import {
  BookOpenCheck,
  CheckCircle2,
  Download,
  Moon,
  Sun,
  Trash2,
  Type as TypeIcon,
  Upload,
  X,
} from 'lucide-react';
import { CATHOLIC_CANON_BOOKS } from '../data/catholicCanon';
import { downloadEmptyBibleTemplate, parseBibleFileContent } from '../services/bibleParser';
import { clearBibleArchive, saveBibleArchive } from '../services/bibleStorage';
import { FontScale, LoadedBibleArchive, UserSettings } from '../types/bible';

interface BibleArchiveSheetProps {
  isOpen: boolean;
  onClose: () => void;
  archive: LoadedBibleArchive | null;
  onArchiveUpdated: (archive: LoadedBibleArchive | null) => void;
  settings: UserSettings;
  onUpdateSettings: (next: UserSettings) => void;
}

export const BibleArchiveSheet: React.FC<BibleArchiveSheetProps> = ({
  isOpen,
  onClose,
  archive,
  onArchiveUpdated,
  settings,
  onUpdateSettings,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [unrecognizedList, setUnrecognizedList] = useState<string[]>([]);

  if (!isOpen) return null;

  const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setLoadingFile(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    setUnrecognizedList([]);

    try {
      const content = await file.text();
      const { archive: parsedArchive, unrecognizedBooks } = parseBibleFileContent(
        file.name,
        content
      );
      await saveBibleArchive(parsedArchive);
      onArchiveUpdated(parsedArchive);
      setUnrecognizedList(unrecognizedBooks);
      setSuccessMessage(
        `Archivo cargado correctamente: ${parsedArchive.totalBooksLoaded} libros y ${parsedArchive.totalChaptersLoaded} capítulos listos para leer.`
      );
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'No pudimos leer el archivo seleccionado. Verifica que sea .json o .txt.'
      );
    } finally {
      setLoadingFile(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleClearArchive = async () => {
    await clearBibleArchive();
    onArchiveUpdated(null);
    setSuccessMessage('Se quitó el archivo bíblico guardado.');
    setErrorMessage(null);
    setUnrecognizedList([]);
  };

  const fontScaleOptions: { value: FontScale; label: string; sample: string }[] = [
    { value: 'normal', label: 'Normal', sample: 'Aa' },
    { value: 'large', label: 'Grande', sample: 'Aa' },
    { value: 'xlarge', label: 'Muy grande', sample: 'Aa' },
  ];

  const loadedDeuterocanonicals = archive
    ? CATHOLIC_CANON_BOOKS.filter(
        (b) => (b.deuterocanonical || b.hasGreekAdditions) && Boolean(archive.books[b.id])
      )
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0c1422]/60 backdrop-blur-sm md:items-center md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ajustes-titulo"
    >
      <div className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[#e5dcc8] bg-[#faf7f0] text-[#1b2434] shadow-2xl dark:border-[#263654] dark:bg-[#131e31] dark:text-[#f5f1e8] md:rounded-3xl">
        <div className="mx-auto mt-3 h-1.5 w-12 rounded-full bg-[#d6ccb4] dark:bg-[#2b3c5e] md:hidden" />

        <div className="flex items-center justify-between border-b border-[#e5dcc8] px-6 py-4 dark:border-[#263654]">
          <div>
            <h2 id="ajustes-titulo" className="font-serif text-2xl font-bold tracking-tight">
              Biblia Católica y Accesibilidad
            </h2>
            <p className="text-sm text-[#525d70] dark:text-[#b8c2d4]">
              Personaliza la lectura cómoda y gestiona tu archivo bíblico
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#e5dcc8] bg-white text-[#1b2434] transition-colors hover:bg-[#f3ede0] focus-visible:outline-2 focus-visible:outline-[#1b3b6f] dark:border-[#263654] dark:bg-[#172338] dark:text-[#f5f1e8] dark:hover:bg-[#1f2e4a]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
          {/* Modo Claro / Oscuro */}
          <section aria-label="Apariencia visual">
            <h3 className="mb-3 text-base font-semibold">Tema de lectura</h3>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, darkMode: false })}
                className={`flex min-h-[52px] items-center justify-center gap-2.5 rounded-xl border px-4 py-3 text-base font-semibold transition-colors ${
                  !settings.darkMode
                    ? 'border-[#1b3b6f] bg-[#1b3b6f] text-[#faf7f0]'
                    : 'border-[#e5dcc8] bg-white text-[#1b2434] hover:bg-[#f3ede0] dark:border-[#263654] dark:bg-[#172338] dark:text-[#f5f1e8]'
                }`}
              >
                <Sun className="h-5 w-5" aria-hidden="true" />
                <span>Marfil (Día)</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, darkMode: true })}
                className={`flex min-h-[52px] items-center justify-center gap-2.5 rounded-xl border px-4 py-3 text-base font-semibold transition-colors ${
                  settings.darkMode
                    ? 'border-[#dfb65c] bg-[#dfb65c] text-[#0c1422]'
                    : 'border-[#e5dcc8] bg-white text-[#1b2434] hover:bg-[#f3ede0] dark:border-[#263654] dark:bg-[#172338] dark:text-[#f5f1e8]'
                }`}
              >
                <Moon className="h-5 w-5" aria-hidden="true" />
                <span>Santuario (Oscuro)</span>
              </button>
            </div>
          </section>

          {/* Tamaño de letra para adultos mayores */}
          <section aria-label="Tamaño de letra">
            <div className="mb-3 flex items-center gap-2">
              <TypeIcon className="h-5 w-5 text-[#b68934] dark:text-[#dfb65c]" aria-hidden="true" />
              <h3 className="text-base font-semibold">Tamaño del texto bíblico</h3>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {fontScaleOptions.map((opt) => {
                const active = settings.fontScale === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, fontScale: opt.value })}
                    className={`flex min-h-[54px] flex-col items-center justify-center rounded-xl border px-3 py-2.5 transition-colors ${
                      active
                        ? 'border-[#1b3b6f] bg-[#1b3b6f] text-[#faf7f0] dark:border-[#7aa2e3] dark:bg-[#7aa2e3] dark:text-[#0c1422]'
                        : 'border-[#e5dcc8] bg-white text-[#1b2434] hover:bg-[#f3ede0] dark:border-[#263654] dark:bg-[#172338] dark:text-[#f5f1e8]'
                    }`}
                  >
                    <span
                      className={`font-serif font-bold leading-none ${
                        opt.value === 'normal'
                          ? 'text-base'
                          : opt.value === 'large'
                            ? 'text-xl'
                            : 'text-2xl'
                      }`}
                    >
                      {opt.sample}
                    </span>
                    <span className="mt-1 text-xs font-medium">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <hr className="border-[#e5dcc8] dark:border-[#263654]" />

          {/* Archivo de Biblia Católica */}
          <section aria-label="Archivo de Biblia católica">
            <div className="mb-2 flex items-center gap-2">
              <BookOpenCheck
                className="h-5 w-5 text-[#1b3b6f] dark:text-[#7aa2e3]"
                aria-hidden="true"
              />
              <h3 className="text-base font-semibold">Archivo de Biblia Católica</h3>
            </div>
            <p className="mb-4 text-sm leading-relaxed text-[#525d70] dark:text-[#b8c2d4]">
              Por fidelidad a la Palabra, Luz de Cada Día nunca inventa ni completa versículos de
              memoria. Todo versículo, narración y pregunta proviene únicamente del archivo católico
              que tú cargues aquí (compatible con los 73 libros del canon católico).
            </p>

            {archive ? (
              <div className="mb-4 rounded-2xl border border-[#e5dcc8] bg-white p-4 dark:border-[#263654] dark:bg-[#172338]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#1b3b6f] dark:text-[#7aa2e3]">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>Archivo activo: {archive.translationLabel}</span>
                    </div>
                    <p className="mt-1 text-sm text-[#525d70] dark:text-[#b8c2d4] tabular-nums">
                      {archive.fileName} · {archive.totalBooksLoaded} de 73 libros ·{' '}
                      {archive.totalChaptersLoaded} capítulos · {archive.totalVersesLoaded} versículos
                    </p>
                    {loadedDeuterocanonicals.length > 0 && (
                      <p className="mt-1.5 text-xs text-[#525d70] dark:text-[#b8c2d4]">
                        Deuterocanónicos y secciones griegas detectadas:{' '}
                        {loadedDeuterocanonicals.map((b) => b.name).join(', ')}.
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleClearArchive}
                    className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#e5dcc8] px-3 py-2 text-sm font-medium text-[#7f2d2d] transition-colors hover:bg-[#fdf2f2] dark:border-[#263654] dark:text-[#f09090] dark:hover:bg-[#2b1a22]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>Quitar</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="mb-4 rounded-2xl border border-dashed border-[#b68934]/60 bg-[#f3ede0]/60 p-4 text-sm text-[#525d70] dark:border-[#dfb65c]/40 dark:bg-[#172338] dark:text-[#b8c2d4]">
                Aún no hay ningún archivo cargado. Selecciona un archivo <strong>.json</strong> o{' '}
                <strong>.txt</strong> de tu Biblia católica para comenzar.
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.txt,application/json,text/plain"
              onChange={handleFileSelected}
              className="hidden"
            />

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                disabled={loadingFile}
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-[52px] flex-1 items-center justify-center gap-2.5 rounded-xl bg-[#1b3b6f] px-5 py-3 text-base font-semibold text-[#faf7f0] transition-colors hover:bg-[#142d56] disabled:opacity-60 dark:bg-[#dfb65c] dark:text-[#0c1422] dark:hover:bg-[#caa14b]"
              >
                <Upload className="h-5 w-5" aria-hidden="true" />
                <span>{loadingFile ? 'Procesando archivo...' : 'Cargar archivo (.json / .txt)'}</span>
              </button>

              <button
                type="button"
                onClick={downloadEmptyBibleTemplate}
                className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-[#e5dcc8] bg-white px-4 py-3 text-sm font-semibold text-[#1b2434] transition-colors hover:bg-[#f3ede0] dark:border-[#263654] dark:bg-[#172338] dark:text-[#f5f1e8] dark:hover:bg-[#1f2e4a]"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Descargar plantilla JSON</span>
              </button>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-[#c85a5a]/40 bg-[#fdf2f2] p-3.5 text-sm text-[#7f2d2d] dark:bg-[#2a171c] dark:text-[#f6b1b1]"
              >
                {errorMessage}
              </div>
            )}

            {successMessage && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-[#2f7d57]/35 bg-[#eef7f2] p-3.5 text-sm text-[#1e573b] dark:bg-[#132920] dark:text-[#98dfb8]"
              >
                {successMessage}
              </div>
            )}

            {unrecognizedList.length > 0 && (
              <p className="mt-3 text-xs text-[#525d70] dark:text-[#b8c2d4]">
                Nombres no reconocidos omitidos: {unrecognizedList.slice(0, 8).join(', ')}
                {unrecognizedList.length > 8 ? '...' : ''}.
              </p>
            )}
          </section>
        </div>

        <div className="border-t border-[#e5dcc8] bg-[#f3ede0]/60 px-6 py-4 dark:border-[#263654] dark:bg-[#0c1422]/60">
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[#e5dcc8] bg-white px-6 py-2.5 text-base font-semibold text-[#1b2434] transition-colors hover:bg-[#f3ede0] dark:border-[#263654] dark:bg-[#172338] dark:text-[#f5f1e8]"
          >
            Listo, volver a la lectura
          </button>
        </div>
      </div>
    </div>
  );
};
