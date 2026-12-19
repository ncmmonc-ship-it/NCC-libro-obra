import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
});

interface DraftRequestBody {
  instruction?: string;
  docType?: 'ACTA' | 'ORDEN_SERVICIO' | 'NOTA_PEDIDO';
  title?: string;
  reference?: string;
  date?: string;
  workContext?: {
    name?: string;
    code?: string;
    type?: string;
    client?: string;
    contractor?: string;
    technicalRep?: string;
    inspector?: string;
    departmentHead?: string;
    location?: string;
    expediente?: string;
  };
}

function buildSystemInstruction(docType: string): string {
  const typeLabel =
    docType === 'ACTA'
      ? 'Acta de Obra'
      : docType === 'ORDEN_SERVICIO'
        ? 'Orden de Servicio emitida por la Inspección de Obras hacia la Empresa Contratista'
        : 'Nota de Pedido emitida por la Empresa Contratista hacia la Inspección de Obras';

  return `Eres un asistente especializado en redacción técnica y administrativa para un Departamento de Obras e Inspección de obras civiles e infraestructura sanitaria (redes de agua potable, colectoras cloacales, estaciones de bombeo y plantas potabilizadoras).

Tu tarea es redactar el cuerpo formal de una ${typeLabel}, completamente en español rioplatense/neutro técnico-administrativo formal.

Pautas obligatorias:
- Utiliza terminología propia de la ingeniería civil, sanitaria y la inspección de obras públicas (ej.: pliego de especificaciones técnicas, tapada, zanjeo, entibado, prueba hidráulica de estanqueidad, acopio, señalización vial, interferencias de servicios, representante técnico, inspección de obra, plazo de ejecución).
- Mantén un tono administrativo, objetivo, claro, preciso e impersonal.
- Evita expresiones coloquiales, informales o vagas.
- Estructura el texto en párrafos bien redactados y, cuando corresponda, utiliza listas numeradas o con viñetas para requerimientos concretos, plazos o verificaciones.
- No inventes números de expediente, fechas ni nombres que no hayan sido proporcionados; si falta un dato puntual, utiliza un marcador entre corchetes como [indicar plazo en horas/días].
- Devuelve únicamente el texto en formato HTML limpio y simple usando solo etiquetas <p>, <strong>, <em>, <u>, <ul>, <ol>, <li>, <br>. No incluyas bloques de código Markdown ni etiquetas <html>/<body>.`;
}

async function createServer() {
  const app = express();
  app.use(express.json({limit: '2mb'}));

  app.post('/api/ai-draft', async (req, res) => {
    try {
      const body = req.body as DraftRequestBody;
      const instruction = (body.instruction || '').trim();
      if (!instruction) {
        res.status(400).json({error: 'Debe ingresar una instrucción o descripción de la situación ocurrida en obra.'});
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error:
            'El servicio de redacción asistida no está disponible porque falta configurar GEMINI_API_KEY en el servidor.',
        });
        return;
      }

      const docType = body.docType || 'ORDEN_SERVICIO';
      const ctx = body.workContext || {};
      const contextLines = [
        ctx.name ? `Obra: ${ctx.name}` : '',
        ctx.code ? `Código de obra: ${ctx.code}` : '',
        ctx.type ? `Tipo de obra: ${ctx.type}` : '',
        ctx.location ? `Ubicación: ${ctx.location}` : '',
        ctx.expediente ? `Expediente: ${ctx.expediente}` : '',
        ctx.client ? `Comitente: ${ctx.client}` : '',
        ctx.contractor ? `Contratista: ${ctx.contractor}` : '',
        ctx.technicalRep ? `Representante Técnico: ${ctx.technicalRep}` : '',
        ctx.inspector ? `Inspector de Obra: ${ctx.inspector}` : '',
        ctx.departmentHead ? `Jefe del Depto. de Obras: ${ctx.departmentHead}` : '',
        body.title ? `Título / Asunto: ${body.title}` : '',
        body.reference ? `Número / Referencia: ${body.reference}` : '',
        body.date ? `Fecha: ${body.date}` : '',
      ].filter(Boolean);

      const userPrompt = `${
        contextLines.length ? `DATOS DE LA OBRA Y DEL DOCUMENTO:\n${contextLines.join('\n')}\n\n` : ''
      }SITUACIÓN O INSTRUCCIÓN DEL USUARIO:\n${instruction}\n\nRedacta el texto técnico-administrativo formal correspondiente.`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: userPrompt,
        system_instruction: buildSystemInstruction(docType),
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const rawText = (interaction.output_text || '').trim();
      if (!rawText) {
        res.status(502).json({error: 'El asistente no devolvió contenido. Intente reformular la instrucción.'});
        return;
      }

      // Strip accidental markdown fences if any
      const cleanedHtml = rawText
        .replace(/^```(?:html)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      res.json({html: cleanedHtml});
    } catch (error: unknown) {
      const errObj = error as {status?: number; message?: string};
      const status = typeof errObj?.status === 'number' ? errObj.status : 500;
      const msg = errObj?.message || 'Error al generar el texto técnico.';

      if (status === 403 || msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
        res.status(403).json({
          error:
            'No se pudo validar la clave del servicio de IA. Verifique la configuración en Settings > Secrets.',
        });
        return;
      }
      if (status === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'Se alcanzó el límite temporal de solicitudes al asistente de IA. Intente nuevamente en unos instantes.',
        });
        return;
      }
      res.status(500).json({error: `Error al consultar el asistente de redacción: ${msg}`});
    }
  });

  app.get('/api/health', (_req, res) => {
    res.json({ok: true});
  });

  if (!isProduction) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
            res.setHeader('Access-Control-Allow-Origin', '*');
          } else if (filePath.endsWith('sw.js')) {
            res.setHeader('Service-Worker-Allowed', '/');
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      }),
    );
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LIBRO DE OBRA server running on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
