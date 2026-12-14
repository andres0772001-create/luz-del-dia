import { CATHOLIC_CANON_BOOKS, resolveBookId } from '../data/catholicCanon';
import { BibleVerse, LoadedBibleArchive, LoadedBibleBook } from '../types/bible';

export interface ParseBibleResult {
  archive: LoadedBibleArchive;
  unrecognizedBooks: string[];
}

function addVerse(
  booksMap: Record<string, LoadedBibleBook>,
  bookId: string,
  chapterNum: number,
  verseNum: number,
  text: string
) {
  const cleanText = text.trim();
  if (!cleanText || Number.isNaN(chapterNum) || chapterNum <= 0 || Number.isNaN(verseNum) || verseNum <= 0) {
    return;
  }
  if (!booksMap[bookId]) {
    booksMap[bookId] = { bookId, chapters: {} };
  }
  if (!booksMap[bookId].chapters[chapterNum]) {
    booksMap[bookId].chapters[chapterNum] = [];
  }
  const existing = booksMap[bookId].chapters[chapterNum];
  if (!existing.some((v) => v.number === verseNum)) {
    existing.push({ number: verseNum, text: cleanText });
  }
}

function finalizeArchive(
  booksMap: Record<string, LoadedBibleBook>,
  fileName: string,
  translationLabel: string
): LoadedBibleArchive {
  let totalBooksLoaded = 0;
  let totalChaptersLoaded = 0;
  let totalVersesLoaded = 0;

  for (const bookId of Object.keys(booksMap)) {
    const book = booksMap[bookId];
    const chapterKeys = Object.keys(book.chapters);
    if (chapterKeys.length > 0) {
      totalBooksLoaded += 1;
    }
    for (const chKey of chapterKeys) {
      const chNum = Number(chKey);
      book.chapters[chNum].sort((a, b) => a.number - b.number);
      totalChaptersLoaded += 1;
      totalVersesLoaded += book.chapters[chNum].length;
    }
  }

  return {
    fileName,
    translationLabel,
    uploadedAt: new Date().toISOString(),
    books: booksMap,
    totalBooksLoaded,
    totalChaptersLoaded,
    totalVersesLoaded,
  };
}

function parseChapterData(
  booksMap: Record<string, LoadedBibleBook>,
  bookId: string,
  chapterNum: number,
  chapterData: unknown
) {
  if (Array.isArray(chapterData)) {
    chapterData.forEach((item, idx) => {
      if (typeof item === 'string') {
        addVerse(booksMap, bookId, chapterNum, idx + 1, item);
      } else if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        const vNum = Number(obj.verse ?? obj.versiculo ?? obj.num ?? obj.number ?? idx + 1);
        const vText = String(obj.text ?? obj.texto ?? obj.content ?? '');
        addVerse(booksMap, bookId, chapterNum, vNum, vText);
      }
    });
  } else if (chapterData && typeof chapterData === 'object') {
    const obj = chapterData as Record<string, unknown>;
    if (Array.isArray(obj.verses ?? obj.versiculos)) {
      parseChapterData(booksMap, bookId, chapterNum, obj.verses ?? obj.versiculos);
      return;
    }
    for (const [vKey, vVal] of Object.entries(obj)) {
      if (typeof vVal === 'string') {
        addVerse(booksMap, bookId, chapterNum, Number(vKey), vVal);
      } else if (vVal && typeof vVal === 'object') {
        const vObj = vVal as Record<string, unknown>;
        addVerse(
          booksMap,
          bookId,
          chapterNum,
          Number(vKey),
          String(vObj.text ?? vObj.texto ?? '')
        );
      }
    }
  }
}

export function parseBibleFileContent(fileName: string, rawContent: string): ParseBibleResult {
  const booksMap: Record<string, LoadedBibleBook> = {};
  const unrecognizedSet = new Set<string>();
  let translationLabel = 'Biblia Católica cargada';

  const trimmed = rawContent.trim();
  if (!trimmed) {
    throw new Error('El archivo seleccionado está vacío.');
  }

  if (fileName.toLowerCase().endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
    let data: unknown;
    try {
      data = JSON.parse(trimmed);
    } catch {
      throw new Error('El archivo JSON no tiene un formato válido. Verifica las llaves y comas.');
    }

    if (Array.isArray(data)) {
      for (const item of data) {
        if (!item || typeof item !== 'object') continue;
        const row = item as Record<string, unknown>;

        if (Array.isArray(row.chapters ?? row.capitulos)) {
          const rawBookName = String(row.name ?? row.nombre ?? row.book ?? row.libro ?? '');
          const bookId = resolveBookId(rawBookName);
          if (!bookId) {
            if (rawBookName) unrecognizedSet.add(rawBookName);
            continue;
          }
          const chapters = (row.chapters ?? row.capitulos) as unknown[];
          chapters.forEach((ch, idx) => {
            if (ch && typeof ch === 'object' && !Array.isArray(ch)) {
              const chObj = ch as Record<string, unknown>;
              const chNum = Number(chObj.chapter ?? chObj.capitulo ?? chObj.number ?? idx + 1);
              parseChapterData(booksMap, bookId, chNum, chObj.verses ?? chObj.versiculos ?? chObj);
            } else {
              parseChapterData(booksMap, bookId, idx + 1, ch);
            }
          });
        } else {
          const rawBookName = String(row.book ?? row.libro ?? row.bookName ?? '');
          const bookId = resolveBookId(rawBookName);
          if (!bookId) {
            if (rawBookName) unrecognizedSet.add(rawBookName);
            continue;
          }
          const chNum = Number(row.chapter ?? row.capitulo ?? row.cap ?? 1);
          const vNum = Number(row.verse ?? row.versiculo ?? row.ver ?? 1);
          const text = String(row.text ?? row.texto ?? row.content ?? '');
          addVerse(booksMap, bookId, chNum, vNum, text);
        }
      }
    } else if (data && typeof data === 'object') {
      const root = data as Record<string, unknown>;
      if (typeof root.version === 'string' && root.version.trim()) {
        translationLabel = root.version.trim();
      } else if (typeof root.translation === 'string' && root.translation.trim()) {
        translationLabel = root.translation.trim();
      } else if (typeof root.nombre === 'string' && root.nombre.trim()) {
        translationLabel = root.nombre.trim();
      }

      const candidateBooks = root.books ?? root.libros;
      if (Array.isArray(candidateBooks)) {
        for (const bItem of candidateBooks) {
          if (!bItem || typeof bItem !== 'object') continue;
          const bObj = bItem as Record<string, unknown>;
          const rawBookName = String(bObj.name ?? bObj.nombre ?? bObj.book ?? bObj.libro ?? bObj.id ?? '');
          const bookId = resolveBookId(rawBookName);
          if (!bookId) {
            if (rawBookName) unrecognizedSet.add(rawBookName);
            continue;
          }
          const chapters = bObj.chapters ?? bObj.capitulos;
          if (Array.isArray(chapters)) {
            chapters.forEach((ch, idx) => {
              if (ch && typeof ch === 'object' && !Array.isArray(ch)) {
                const chObj = ch as Record<string, unknown>;
                const chNum = Number(chObj.chapter ?? chObj.capitulo ?? chObj.number ?? idx + 1);
                parseChapterData(booksMap, bookId, chNum, chObj.verses ?? chObj.versiculos ?? chObj);
              } else {
                parseChapterData(booksMap, bookId, idx + 1, ch);
              }
            });
          } else if (chapters && typeof chapters === 'object') {
            for (const [chKey, chVal] of Object.entries(chapters as Record<string, unknown>)) {
              parseChapterData(booksMap, bookId, Number(chKey), chVal);
            }
          }
        }
      } else {
        for (const [key, val] of Object.entries(root)) {
          if (['version', 'translation', 'nombre', 'metadata', 'language'].includes(key.toLowerCase())) {
            continue;
          }
          const bookId = resolveBookId(key);
          if (!bookId) {
            unrecognizedSet.add(key);
            continue;
          }
          if (Array.isArray(val)) {
            val.forEach((ch, idx) => parseChapterData(booksMap, bookId, idx + 1, ch));
          } else if (val && typeof val === 'object') {
            for (const [chKey, chVal] of Object.entries(val as Record<string, unknown>)) {
              parseChapterData(booksMap, bookId, Number(chKey), chVal);
            }
          }
        }
      }
    }
  } else {
    const lines = trimmed.split(/\r?\n/);
    const lineRegex = /^(.+?)\s+(\d+)[:.,](\d+)\s+(.+)$/;
    for (const line of lines) {
      const match = line.trim().match(lineRegex);
      if (!match) continue;
      const [, rawBookName, chStr, vStr, text] = match;
      const bookId = resolveBookId(rawBookName);
      if (!bookId) {
        unrecognizedSet.add(rawBookName);
        continue;
      }
      addVerse(booksMap, bookId, Number(chStr), Number(vStr), text);
    }
  }

  const archive = finalizeArchive(booksMap, fileName, translationLabel);
  if (archive.totalVersesLoaded === 0) {
    throw new Error(
      'No se encontraron versículos válidos en el archivo. Revisa la guía de formato compatible.'
    );
  }

  return {
    archive,
    unrecognizedBooks: Array.from(unrecognizedSet),
  };
}

export function getFirstAvailableChapter(archive: LoadedBibleArchive | null): {
  bookId: string;
  chapter: number;
} | null {
  if (!archive) return null;
  for (const book of CATHOLIC_CANON_BOOKS) {
    const loadedBook = archive.books[book.id];
    if (!loadedBook) continue;
    const chapters = Object.keys(loadedBook.chapters)
      .map(Number)
      .filter((n) => (loadedBook.chapters[n]?.length ?? 0) > 0)
      .sort((a, b) => a - b);
    if (chapters.length > 0) {
      return { bookId: book.id, chapter: chapters[0] };
    }
  }
  return null;
}

export function getChapterVerses(
  archive: LoadedBibleArchive | null,
  bookId: string,
  chapter: number
): BibleVerse[] | null {
  if (!archive) return null;
  const book = archive.books[bookId];
  if (!book) return null;
  const verses = book.chapters[chapter];
  if (!verses || verses.length === 0) return null;
  return verses;
}

export function getDailyVerseFromArchive(
  archive: LoadedBibleArchive | null,
  preferredBookId: string,
  preferredChapter: number,
  dateKey: string
): {
  bookId: string;
  bookName: string;
  chapter: number;
  verse: BibleVerse;
  citation: string;
} | null {
  if (!archive) return null;

  let targetBookId = preferredBookId;
  let targetChapter = preferredChapter;
  let verses = getChapterVerses(archive, targetBookId, targetChapter);

  if (!verses) {
    const first = getFirstAvailableChapter(archive);
    if (!first) return null;
    targetBookId = first.bookId;
    targetChapter = first.chapter;
    verses = getChapterVerses(archive, targetBookId, targetChapter);
  }

  if (!verses || verses.length === 0) return null;

  let hash = 0;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) % 100000;
  }
  const chosen = verses[hash % verses.length];
  const bookMeta = CATHOLIC_CANON_BOOKS.find((b) => b.id === targetBookId);
  const bookName = bookMeta?.name ?? targetBookId;

  return {
    bookId: targetBookId,
    bookName,
    chapter: targetChapter,
    verse: chosen,
    citation: `${bookName} ${targetChapter}, ${chosen.number}`,
  };
}

export function downloadEmptyBibleTemplate() {
  const template = {
    version: 'Nombre de tu edición católica (ej. Biblia de Jerusalén / Torres Amat / Straubinger)',
    instrucciones:
      'Coloca aquí los versículos exactos de tu Biblia católica. Puedes usar cualquiera de los 73 libros del canon católico, incluyendo Tobías, Judit, 1 y 2 Macabeos, Sabiduría, Eclesiástico, Baruc, y los capítulos completos de Ester y Daniel.',
    books: [
      {
        name: 'Génesis',
        chapters: [
          {
            chapter: 1,
            verses: [
              { verse: 1, text: '[Texto exacto del versículo 1 de tu Biblia católica]' },
              { verse: 2, text: '[Texto exacto del versículo 2 de tu Biblia católica]' },
            ],
          },
        ],
      },
    ],
  };

  const blob = new Blob([JSON.stringify(template, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'plantilla-biblia-catolica.json';
  anchor.click();
  URL.revokeObjectURL(url);
}
