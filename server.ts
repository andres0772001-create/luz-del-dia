import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '2mb' }));

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/reflection', async (req, res) => {
  try {
    const { verseText, citation, bookName, chapterNumber } = req.body ?? {};
    if (!verseText || typeof verseText !== 'string' || !citation || typeof citation !== 'string') {
      res.status(400).json({ error: 'Falta el versículo exacto o la cita bíblica.' });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'El servicio de reflexión no está disponible porque falta configurar GEMINI_API_KEY en el servidor.',
      });
      return;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Versículo bíblico exacto (${citation}, libro ${bookName ?? ''}, capítulo ${chapterNumber ?? ''}):\n"${verseText.trim()}"\n\nGenera una reflexión católica breve para el día de hoy y una oración jaculatoria corta basada únicamente en este versículo.`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction:
          'Eres una guía editorial católica respetuosa, fiel a la enseñanza de la Iglesia Católica. ' +
          'Redacta en español claro, cálido y sereno, fácil de leer para adultos mayores. ' +
          'Distingue claramente entre el texto bíblico recibido y tu explicación pastoral. ' +
          'NUNCA inventes ni cites otros versículos bíblicos de memoria ni modifiques el texto recibido. ' +
          'No te presentes nunca como Dios, un santo ni un sacerdote. ' +
          'Mantén la reflexión entre 2 y 3 oraciones breves y la oración jaculatoria en 1 sola oración.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reflection: {
              type: Type.STRING,
              description: 'Reflexión católica breve (2 a 3 oraciones) fiel al versículo entregado.',
            },
            prayerCue: {
              type: Type.STRING,
              description: 'Oración breve de 1 oración inspirada en el versículo.',
            },
          },
          required: ['reflection', 'prayerCue'],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      res.status(502).json({ error: 'No se recibió respuesta del modelo.' });
      return;
    }

    const parsed = JSON.parse(rawText);
    res.json({
      reflection: String(parsed.reflection ?? '').trim(),
      prayerCue: String(parsed.prayerCue ?? '').trim(),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error al generar la reflexión.';
    console.error('Error en /api/reflection:', message);
    res.status(500).json({ error: message });
  }
});

app.post('/api/quiz', async (req, res) => {
  try {
    const { bookName, chapterNumber, verses } = req.body ?? {};
    if (
      !bookName ||
      typeof bookName !== 'string' ||
      !chapterNumber ||
      !Array.isArray(verses) ||
      verses.length === 0
    ) {
      res.status(400).json({
        error: 'Se necesita el libro, el número de capítulo y los versículos cargados para crear las preguntas.',
      });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'El servicio de preguntas no está disponible porque falta configurar GEMINI_API_KEY en el servidor.',
      });
      return;
    }

    const sanitizedVerses = verses
      .filter((v: unknown) => v && typeof v === 'object' && 'number' in v && 'text' in v)
      .slice(0, 180)
      .map((v: { number: number; text: string }) => `${v.number}. ${String(v.text).trim()}`)
      .join('\n');

    if (!sanitizedVerses) {
      res.status(400).json({ error: 'No hay versículos válidos en este capítulo.' });
      return;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents:
        `Libro: ${bookName}, Capítulo ${chapterNumber}.\n` +
        `Texto bíblico exacto cargado por el usuario:\n${sanitizedVerses}\n\n` +
        `Crea exactamente 5 preguntas de opción múltiple sobre este capítulo.`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction:
          'Eres una guía catequética católica fiel a la enseñanza de la Iglesia Católica. ' +
          'Debes crear exactamente 5 preguntas de comprensión y enseñanza sobre el capítulo proporcionado. ' +
          'REGLA ESTRICTA: Usa ÚNICAMENTE la información presente en los versículos entregados. ' +
          'NUNCA inventes versículos, hechos o palabras que no estén en el texto proporcionado. ' +
          'Si el capítulo es corto, haz 5 preguntas claras enfocadas en distintos detalles reales del texto. ' +
          'En cada explicación, distingue con claridad lo que dice el texto bíblico de la breve reflexión católica, ' +
          'e incluye la cita exacta (por ejemplo: "' +
          `${bookName} ${chapterNumber}, 4"` +
          '). ' +
          'Nunca te presentes como Dios, un santo ni un sacerdote. Usa español claro, amable y legible.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: {
                    type: Type.STRING,
                    description: 'Pregunta clara en español sobre el capítulo.',
                  },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: 'Exactamente 4 opciones de respuesta breves y claras.',
                  },
                  correctIndex: {
                    type: Type.INTEGER,
                    description: 'Índice (0 a 3) de la respuesta correcta.',
                  },
                  explanation: {
                    type: Type.STRING,
                    description:
                      'Explicación serena y fiel al texto, distinguiendo el texto bíblico de la reflexión.',
                  },
                  citation: {
                    type: Type.STRING,
                    description: 'Cita bíblica exacta dentro de este capítulo.',
                  },
                },
                required: ['question', 'options', 'correctIndex', 'explanation', 'citation'],
              },
            },
          },
          required: ['questions'],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      res.status(502).json({ error: 'No se recibió respuesta del modelo para las preguntas.' });
      return;
    }

    const parsed = JSON.parse(rawText);
    const questions = Array.isArray(parsed.questions) ? parsed.questions.slice(0, 5) : [];
    if (questions.length === 0) {
      res.status(502).json({ error: 'No se pudieron construir las preguntas del capítulo.' });
      return;
    }

    res.json({ questions });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error al generar el juego del día.';
    console.error('Error en /api/quiz:', message);
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  const PORT = 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Luz de Cada Día escuchando en http://0.0.0.0:${PORT}`);
  });
}

startServer();
