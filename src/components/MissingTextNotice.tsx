import React from 'react';
import { ArrowRight, BookOpen, Upload } from 'lucide-react';
import { findBookById } from '../data/catholicCanon';
import { getFirstAvailableChapter } from '../services/bibleParser';
import { LoadedBibleArchive } from '../types/bible';
import { SacredImage } from './SacredImage';

interface MissingTextNoticeProps {
  archive: LoadedBibleArchive | null;
  requestedBookId: string;
  requestedChapter: number;
  onOpenBibleSheet: () => void;
  onJumpToChapter?: (bookId: string, chapter: number) => void;
}

export const MissingTextNotice: React.FC<MissingTextNoticeProps> = ({
  archive,
  requestedBookId,
  requestedChapter,
  onOpenBibleSheet,
  onJumpToChapter,
}) => {
  const bookMeta = findBookById(requestedBookId);
  const bookName = bookMeta?.name ?? requestedBookId;
  const firstAvailable = getFirstAvailableChapter(archive);
  const firstAvailableBook = firstAvailable ? findBookById(firstAvailable.bookId) : null;

  return (
    <div className="rounded-3xl border border-[#e5dcc8] bg-white p-6 shadow-sm dark:border-[#263654] dark:bg-[#172338] sm:p-8">
      <div className="grid items-center gap-6 md:grid-cols-[200px_1fr]">
        <div className="mx-auto w-44 overflow-hidden stained-arch-frame border border-[#e5dcc8] dark:border-[#263654] md:w-full">
          <SacredImage
            src="/src/assets/images/angel_custodio_luz_1797291790287.jpg"
            alt="Ángel custodio sosteniendo una lámpara dorada frente a un vitral"
            className="aspect-square w-full object-cover"
            fallbackTitle="Archivo Bíblico"
          />
        </div>

        <div>
          <p className="text-sm font-medium text-[#b68934] dark:text-[#dfb65c]">
            Aviso de fidelidad bíblica
          </p>
          <h2 className="mt-1 font-serif text-2xl font-bold text-[#1b2434] dark:text-[#f5f1e8] sm:text-3xl text-balance">
            {archive
              ? `Falta el texto de ${bookName}, capítulo ${requestedChapter}`
              : 'Aún no has cargado tu Biblia católica'}
          </h2>
          <p className="reader-prose mt-3 text-[#525d70] dark:text-[#b8c2d4]">
            {archive
              ? `En el archivo "${archive.fileName}" no se encontró ${bookName} ${requestedChapter}. Por respeto a la Palabra de Dios, esta aplicación nunca inventa ni completa versículos de memoria.`
              : 'Para leer el versículo del día, escuchar el capítulo diario y jugar, carga primero tu archivo de Biblia católica (.json o .txt). Nunca inventamos versículos de memoria.'}
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <button
              type="button"
              onClick={onOpenBibleSheet}
              className="flex min-h-[52px] items-center justify-center gap-2.5 rounded-xl bg-[#1b3b6f] px-6 py-3 text-base font-semibold text-[#faf7f0] transition-colors hover:bg-[#142d56] dark:bg-[#dfb65c] dark:text-[#0c1422] dark:hover:bg-[#caa14b]"
            >
              <Upload className="h-5 w-5" aria-hidden="true" />
              <span>Cargar archivo de Biblia católica</span>
            </button>

            {firstAvailable && firstAvailableBook && onJumpToChapter && (
              <button
                type="button"
                onClick={() => onJumpToChapter(firstAvailable.bookId, firstAvailable.chapter)}
                className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-[#e5dcc8] bg-[#faf7f0] px-5 py-3 text-base font-semibold text-[#1b2434] transition-colors hover:bg-[#f3ede0] dark:border-[#263654] dark:bg-[#131e31] dark:text-[#f5f1e8] dark:hover:bg-[#1d2b45]"
              >
                <BookOpen className="h-5 w-5 text-[#1b3b6f] dark:text-[#7aa2e3]" aria-hidden="true" />
                <span>
                  Ir a {firstAvailableBook.name} {firstAvailable.chapter}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
