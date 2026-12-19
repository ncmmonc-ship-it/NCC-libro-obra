import type {DocType, Work} from '../types/domain';

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Formats YYYY-MM-DD (or ISO timestamp) into DD/MM/AAAA */
export function formatDateES(isoDate?: string | null): string {
  if (!isoDate) return '—';
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '—';
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

const MONTHS_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** Formats YYYY-MM-DD into formal long Spanish legal date: "18 de diciembre de 2026" */
export function formatLongDateES(isoDate?: string | null): string {
  if (!isoDate) return '[fecha]';
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return formatDateES(isoDate);
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return `${day} de ${MONTHS_ES[month] ?? ''} de ${year}`;
}

/** Formats ISO timestamp into "DD/MM/AAAA · HH:MM hs" */
export function formatDateTimeES(isoTimestamp?: string | null): string {
  if (!isoTimestamp) return '—';
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} · ${hh}:${min} hs`;
}

/** Formats YYYY-MM into "Diciembre 2026" */
export function formatMonthLabelES(yearMonth: string): string {
  const match = yearMonth.match(/^(\d{4})-(\d{2})$/);
  if (!match) return yearMonth;
  const year = Number(match[1]);
  const monthName = MONTHS_ES[Number(match[2]) - 1] ?? '';
  return `${monthName.charAt(0).toUpperCase()}${monthName.slice(1)} ${year}`;
}

export function currentYearMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

/** Adds calendar days (días corridos) to YYYY-MM-DD and returns YYYY-MM-DD */
export function addCalendarDays(startIso: string, days: number): string {
  if (!startIso || !Number.isFinite(days)) return '';
  const match = startIso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return '';
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(date.getTime())) return '';
  date.setDate(date.getDate() + Math.max(0, Math.round(days)));
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatCurrency(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '—';
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function docTypeLabel(type: DocType): string {
  switch (type) {
    case 'ACTA':
      return 'Acta';
    case 'ORDEN_SERVICIO':
      return 'Orden de Servicio';
    case 'NOTA_PEDIDO':
      return 'Nota de Pedido';
  }
}

export function docTypePrefix(type: DocType): string {
  switch (type) {
    case 'ACTA':
      return 'ACTA';
    case 'ORDEN_SERVICIO':
      return 'OS';
    case 'NOTA_PEDIDO':
      return 'NP';
  }
}

export function formatReference(type: DocType, number: number): string {
  return `${docTypePrefix(type)}-${String(number).padStart(3, '0')}`;
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Light allow-list sanitizer for rich editor HTML before rendering or saving */
export function sanitizeRichHtml(rawHtml: string): string {
  if (typeof DOMParser === 'undefined') return rawHtml;
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${rawHtml}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return '';

  const allowedTags = new Set([
    'P',
    'BR',
    'STRONG',
    'B',
    'EM',
    'I',
    'U',
    'S',
    'UL',
    'OL',
    'LI',
    'H1',
    'H2',
    'H3',
    'H4',
    'DIV',
    'SPAN',
    'BLOCKQUOTE',
    'IMG',
    'TABLE',
    'THEAD',
    'TBODY',
    'TR',
    'TH',
    'TD',
    'HR',
  ]);

  const cleanNode = (node: Node): void => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as HTMLElement;
        const tag = el.tagName.toUpperCase();
        if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META'].includes(tag)) {
          el.remove();
          continue;
        }
        if (!allowedTags.has(tag)) {
          // unwrap unknown tag preserving children
          while (el.firstChild) {
            node.insertBefore(el.firstChild, el);
          }
          el.remove();
          continue;
        }
        // Strip inline event handlers and unsafe URLs
        for (const attr of Array.from(el.attributes)) {
          const name = attr.name.toLowerCase();
          if (name.startsWith('on')) {
            el.removeAttribute(attr.name);
          } else if (name === 'src') {
            const val = attr.value.trim();
            if (
              !(
                val.startsWith('data:image/') ||
                val.startsWith('blob:') ||
                val.startsWith('http://') ||
                val.startsWith('https://') ||
                val.startsWith('/')
              )
            ) {
              el.removeAttribute(attr.name);
            }
          } else if (name === 'style') {
            // Keep only safe typography/alignment styles
            const safeProps = [
              'text-align',
              'font-family',
              'font-size',
              'line-height',
              'font-weight',
              'font-style',
              'text-decoration',
              'margin-left',
            ];
            const filtered = attr.value
              .split(';')
              .map((part) => part.trim())
              .filter((part) => {
                const idx = part.indexOf(':');
                if (idx === -1) return false;
                const prop = part.slice(0, idx).trim().toLowerCase();
                return safeProps.includes(prop);
              })
              .join('; ');
            if (filtered) {
              el.setAttribute('style', filtered);
            } else {
              el.removeAttribute('style');
            }
          } else if (!['alt', 'title', 'width', 'height', 'colspan', 'rowspan', 'align', 'face', 'size'].includes(name)) {
            el.removeAttribute(attr.name);
          }
        }
        cleanNode(el);
      } else if (child.nodeType === Node.COMMENT_NODE) {
        child.remove();
      }
    }
  };

  cleanNode(root);
  return root.innerHTML;
}

/** Interpolates work and document placeholders into template HTML */
export function applyTemplateVariables(
  templateHtml: string,
  work: Work,
  extras?: {
    date?: string;
    reference?: string;
    place?: string;
    organizationName?: string;
    departmentName?: string;
  },
): string {
  const dateIso = extras?.date || todayISO();
  const replacements: Record<string, string> = {
    '{{OBRA_NOMBRE}}': escapeHtml(work.name || '[Nombre de la obra]'),
    '{{OBRA_CODIGO}}': escapeHtml(work.code || '[Código de obra]'),
    '{{OBRA_TIPO}}': escapeHtml(work.type || '[Tipo de obra]'),
    '{{CODIGO_ANTERIOR}}': escapeHtml(work.previousCode || 'S/D'),
    '{{PROYECTO_EJECUTIVO}}': escapeHtml(work.executiveProjectNumber || 'S/D'),
    '{{EXPEDIENTE}}': escapeHtml(work.expedienteNumber || '[N.º de expediente]'),
    '{{GESP}}': escapeHtml(work.gespNumber || 'S/D'),
    '{{COMITENTE}}': escapeHtml(work.client || '[Comitente]'),
    '{{CONTRATISTA}}': escapeHtml(work.contractor || '[Empresa Contratista]'),
    '{{MONTO_OBRA}}': escapeHtml(formatCurrency(work.contractAmount)),
    '{{REPRESENTANTE_TECNICO}}': escapeHtml(work.technicalRep || '[Representante Técnico]'),
    '{{FECHA_INICIO}}': escapeHtml(formatDateES(work.startDate)),
    '{{PLAZO_DIAS}}': escapeHtml(work.termDays ? `${work.termDays} días corridos` : '[Plazo]'),
    '{{FECHA_TERMINACION}}': escapeHtml(formatDateES(work.endDate)),
    '{{FECHA_ACTA}}': escapeHtml(formatDateES(work.actDate)),
    '{{JEFE_DEPARTAMENTO}}': escapeHtml(work.departmentHead || '[Jefe del Departamento de Obras]'),
    '{{INSPECTOR}}': escapeHtml(work.inspector || '[Inspector de Obras]'),
    '{{INSPECTOR_CELULAR}}': escapeHtml(work.inspectorPhone || '[Celular]'),
    '{{INSPECTOR_EMAIL}}': escapeHtml(work.inspectorEmail || '[Correo electrónico]'),
    '{{UBICACION}}': escapeHtml(work.location || '[Ubicación]'),
    '{{DESCRIPCION}}': escapeHtml(work.description || ''),
    '{{FECHA_DOC}}': escapeHtml(formatDateES(dateIso)),
    '{{FECHA_LARGA}}': escapeHtml(formatLongDateES(dateIso)),
    '{{REFERENCIA}}': escapeHtml(extras?.reference || '[N.º de registro]'),
    '{{LUGAR}}': escapeHtml(extras?.place || work.location || '[Lugar]'),
    '{{ORGANISMO}}': escapeHtml(extras?.organizationName || 'Dirección de Infraestructura Sanitaria'),
    '{{DEPARTAMENTO}}': escapeHtml(extras?.departmentName || 'Departamento de Obras'),
  };

  let out = templateHtml;
  for (const [token, value] of Object.entries(replacements)) {
    out = out.split(token).join(value);
  }
  return out;
}

export function stripHtmlToPlainText(html: string): string {
  if (typeof DOMParser === 'undefined') return html.replace(/<[^>]+>/g, ' ');
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
}
