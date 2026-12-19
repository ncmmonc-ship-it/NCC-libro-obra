import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import type {DocRecord, InstitutionalSettings, Work} from '../types/domain';
import {docTypeLabel, formatCurrency, formatDateES} from '../utils/format';

const TEAL_DEEP = '0F3D4C';
const TEAL_ACCENT = '145B6E';
const CELESTE_LIGHT = 'E8F4F8';
const BORDER_GRAY = 'C6D3D8';
const TEXT_DARK = '142329';
const TEXT_MUTED = '4B6069';

// A4 dimensions in twips: 210mm x 297mm = 11906 x 16838 twips
const A4_WIDTH = 11906;
const A4_HEIGHT = 16838;
const MARGIN_LR = 1134; // ~2cm
const MARGIN_TB = 1134; // ~2cm
const CONTENT_WIDTH = A4_WIDTH - MARGIN_LR * 2; // 9638 twips

async function loadLogoBytes(): Promise<Uint8Array | null> {
  try {
    const res = await fetch('/logo-docx.png');
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function safeFilename(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9-_]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 80);
}

interface TextStyleState {
  bold?: boolean;
  italics?: boolean;
  underline?: boolean;
  strike?: boolean;
  font?: string;
  sizeHalfPt?: number;
}

function dataUrlToUint8Array(dataUrl: string): {data: Uint8Array; type: 'png' | 'jpg' | 'gif' | 'bmp'} | null {
  try {
    const match = dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) return null;
    const rawType = match[1].toLowerCase();
    const imgType: 'png' | 'jpg' | 'gif' | 'bmp' =
      rawType === 'png'
        ? 'png'
        : rawType === 'gif'
          ? 'gif'
          : rawType === 'bmp'
            ? 'bmp'
            : 'jpg';
    const binary = atob(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return {data: bytes, type: imgType};
  } catch {
    return null;
  }
}

function getAlignment(el: HTMLElement): (typeof AlignmentType)[keyof typeof AlignmentType] {
  const align = (el.style.textAlign || el.getAttribute('align') || '').toLowerCase();
  if (align === 'center') return AlignmentType.CENTER;
  if (align === 'right') return AlignmentType.RIGHT;
  if (align === 'justify') return AlignmentType.JUSTIFIED;
  return AlignmentType.LEFT;
}

function collectInlineRuns(
  node: Node,
  style: TextStyleState,
): Array<TextRun | ImageRun> {
  const runs: Array<TextRun | ImageRun> = [];

  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? '';
    if (text.length > 0) {
      runs.push(
        new TextRun({
          text,
          bold: style.bold,
          italics: style.italics,
          underline: style.underline ? {} : undefined,
          strike: style.strike,
          font: style.font || 'Calibri',
          size: style.sizeHalfPt || 22,
          color: TEXT_DARK,
        }),
      );
    }
    return runs;
  }

  if (node.nodeType !== Node.ELEMENT_NODE) return runs;
  const el = node as HTMLElement;
  const tag = el.tagName.toUpperCase();

  if (tag === 'BR') {
    runs.push(new TextRun({break: 1}));
    return runs;
  }

  if (tag === 'IMG') {
    const src = el.getAttribute('src') || '';
    const parsed = dataUrlToUint8Array(src);
    if (parsed) {
      runs.push(
        new ImageRun({
          type: parsed.type,
          data: parsed.data,
          transformation: {width: 440, height: 280},
        }),
      );
    } else {
      runs.push(
        new TextRun({
          text: `[Imagen: ${el.getAttribute('alt') || 'adjunta'}]`,
          italics: true,
          color: TEXT_MUTED,
          font: style.font || 'Calibri',
          size: style.sizeHalfPt || 20,
        }),
      );
    }
    return runs;
  }

  const nextStyle: TextStyleState = {...style};
  if (tag === 'STRONG' || tag === 'B') nextStyle.bold = true;
  if (tag === 'EM' || tag === 'I') nextStyle.italics = true;
  if (tag === 'U') nextStyle.underline = true;
  if (tag === 'S' || tag === 'STRIKE') nextStyle.strike = true;

  if (el.style.fontWeight === 'bold' || Number(el.style.fontWeight) >= 600) nextStyle.bold = true;
  if (el.style.fontStyle === 'italic') nextStyle.italics = true;
  if (el.style.textDecoration?.includes('underline')) nextStyle.underline = true;
  if (el.style.fontFamily) {
    nextStyle.font = el.style.fontFamily.split(',')[0].replace(/['"]/g, '').trim() || nextStyle.font;
  }
  const faceAttr = el.getAttribute('face');
  if (faceAttr) nextStyle.font = faceAttr;
  if (el.style.fontSize) {
    const ptMatch = el.style.fontSize.match(/([\d.]+)pt/);
    const pxMatch = el.style.fontSize.match(/([\d.]+)px/);
    if (ptMatch) nextStyle.sizeHalfPt = Math.round(Number(ptMatch[1]) * 2);
    else if (pxMatch) nextStyle.sizeHalfPt = Math.round(Number(pxMatch[1]) * 0.75 * 2);
  }

  for (const child of Array.from(el.childNodes)) {
    runs.push(...collectInlineRuns(child, nextStyle));
  }
  return runs;
}

function htmlToDocxBlocks(
  html: string,
  baseFont: string,
  baseSizePt: number,
  baseLineHeight: number,
): Array<Paragraph | Table> {
  const parser = new DOMParser();
  const parsed = parser.parseFromString(`<div>${html}</div>`, 'text/html');
  const root = parsed.body.firstElementChild;
  if (!root) return [new Paragraph({text: ''})];

  const blocks: Array<Paragraph | Table> = [];
  const lineTwips = Math.round(baseLineHeight * 240);
  const baseStyle: TextStyleState = {
    font: baseFont || 'Calibri',
    sizeHalfPt: Math.round((baseSizePt || 11) * 2),
  };

  const processChildren = (container: Element, listLevel = 0): void => {
    for (const child of Array.from(container.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) {
        const text = (child.textContent || '').trim();
        if (text) {
          blocks.push(
            new Paragraph({
              spacing: {after: 120, line: lineTwips},
              children: [
                new TextRun({
                  text,
                  font: baseStyle.font,
                  size: baseStyle.sizeHalfPt,
                  color: TEXT_DARK,
                }),
              ],
            }),
          );
        }
        continue;
      }

      if (child.nodeType !== Node.ELEMENT_NODE) continue;
      const el = child as HTMLElement;
      const tag = el.tagName.toUpperCase();

      if (tag === 'UL' || tag === 'OL') {
        const isOrdered = tag === 'OL';
        for (const li of Array.from(el.children)) {
          if (li.tagName.toUpperCase() === 'LI') {
            const runs = collectInlineRuns(li, baseStyle);
            blocks.push(
              new Paragraph({
                numbering: isOrdered
                  ? {reference: 'ordered-list', level: Math.min(listLevel, 2)}
                  : undefined,
                bullet: !isOrdered ? {level: Math.min(listLevel, 2)} : undefined,
                spacing: {after: 80, line: lineTwips},
                alignment: getAlignment(li as HTMLElement),
                children: runs.length
                  ? runs
                  : [new TextRun({text: '', font: baseStyle.font, size: baseStyle.sizeHalfPt})],
              }),
            );
          }
        }
      } else if (tag === 'H1' || tag === 'H2' || tag === 'H3') {
        const runs = collectInlineRuns(el, {
          ...baseStyle,
          bold: true,
          sizeHalfPt: tag === 'H1' ? 30 : tag === 'H2' ? 26 : 24,
        });
        blocks.push(
          new Paragraph({
            heading:
              tag === 'H1'
                ? HeadingLevel.HEADING_1
                : tag === 'H2'
                  ? HeadingLevel.HEADING_2
                  : HeadingLevel.HEADING_3,
            spacing: {before: 180, after: 100, line: lineTwips},
            alignment: getAlignment(el),
            children: runs,
          }),
        );
      } else if (tag === 'TABLE') {
        const rows = Array.from(el.querySelectorAll('tr'));
        if (rows.length) {
          const docxRows = rows.map(
            (tr) =>
              new TableRow({
                children: Array.from(tr.children).map((cell) => {
                  const isHeader = cell.tagName.toUpperCase() === 'TH';
                  const cellRuns = collectInlineRuns(cell, {
                    ...baseStyle,
                    bold: isHeader ? true : baseStyle.bold,
                    sizeHalfPt: 20,
                  });
                  return new TableCell({
                    shading: isHeader ? {fill: CELESTE_LIGHT, type: ShadingType.CLEAR} : undefined,
                    borders: cellBorders(BORDER_GRAY),
                    margins: {top: 80, bottom: 80, left: 120, right: 120},
                    children: [new Paragraph({children: cellRuns})],
                  });
                }),
              }),
          );
          blocks.push(
            new Table({
              width: {size: 100, type: WidthType.PERCENTAGE},
              rows: docxRows,
            }),
          );
        }
      } else if (tag === 'DIV') {
        // Recurse if div contains block children
        const hasBlockChildren = Array.from(el.children).some((c) =>
          ['P', 'UL', 'OL', 'DIV', 'TABLE', 'H1', 'H2', 'H3', 'BLOCKQUOTE'].includes(
            c.tagName.toUpperCase(),
          ),
        );
        if (hasBlockChildren) {
          processChildren(el, listLevel);
        } else {
          const runs = collectInlineRuns(el, baseStyle);
          blocks.push(
            new Paragraph({
              alignment: getAlignment(el),
              spacing: {after: 110, line: lineTwips},
              children: runs.length
                ? runs
                : [new TextRun({text: '', font: baseStyle.font, size: baseStyle.sizeHalfPt})],
            }),
          );
        }
      } else if (tag === 'BLOCKQUOTE') {
        const runs = collectInlineRuns(el, {...baseStyle, italics: true});
        blocks.push(
          new Paragraph({
            indent: {left: 420, right: 240},
            spacing: {before: 80, after: 120, line: lineTwips},
            shading: {fill: 'F4F7F8', type: ShadingType.CLEAR},
            children: runs,
          }),
        );
      } else if (tag === 'HR') {
        blocks.push(
          new Paragraph({
            border: {bottom: {color: BORDER_GRAY, size: 6, style: BorderStyle.SINGLE}},
            spacing: {before: 100, after: 120},
          }),
        );
      } else {
        const runs = collectInlineRuns(el, baseStyle);
        blocks.push(
          new Paragraph({
            alignment: getAlignment(el),
            spacing: {after: 120, line: lineTwips},
            children: runs.length
              ? runs
              : [new TextRun({text: '', font: baseStyle.font, size: baseStyle.sizeHalfPt})],
          }),
        );
      }
    }
  };

  processChildren(root);
  return blocks.length ? blocks : [new Paragraph({text: ''})];
}

function cellBorders(color: string, size = 4) {
  const b = {style: BorderStyle.SINGLE, size, color};
  return {top: b, bottom: b, left: b, right: b};
}

function noBorders() {
  const b = {style: BorderStyle.NONE, size: 0, color: 'FFFFFF'};
  return {top: b, bottom: b, left: b, right: b};
}

function kvRow(label: string, value: string): TableRow {
  return new TableRow({
    children: [
      new TableCell({
        width: {size: 32, type: WidthType.PERCENTAGE},
        shading: {fill: 'F2F6F8', type: ShadingType.CLEAR},
        borders: cellBorders(BORDER_GRAY),
        margins: {top: 70, bottom: 70, left: 120, right: 120},
        verticalAlign: VerticalAlign.CENTER,
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: label,
                bold: true,
                size: 18,
                font: 'Calibri',
                color: TEAL_DEEP,
              }),
            ],
          }),
        ],
      }),
      new TableCell({
        width: {size: 68, type: WidthType.PERCENTAGE},
        borders: cellBorders(BORDER_GRAY),
        margins: {top: 70, bottom: 70, left: 120, right: 120},
        verticalAlign: VerticalAlign.CENTER,
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: value || '—',
                size: 19,
                font: 'Calibri',
                color: TEXT_DARK,
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

function buildInstitutionalHeader(
  settings: InstitutionalSettings,
  work: Work,
  logoBytes: Uint8Array | null,
  subtitleRight: string,
): Header {
  const logoCellChildren = logoBytes
    ? [
        new Paragraph({
          alignment: AlignmentType.LEFT,
          children: [
            new ImageRun({
              type: 'png',
              data: logoBytes,
              transformation: {width: 44, height: 44},
            }),
          ],
        }),
      ]
    : [
        new Paragraph({
          children: [
            new TextRun({text: 'LO', bold: true, size: 28, color: TEAL_DEEP, font: 'Calibri'}),
          ],
        }),
      ];

  return new Header({
    children: [
      new Table({
        width: {size: 100, type: WidthType.PERCENTAGE},
        borders: {
          top: {style: BorderStyle.NONE, size: 0, color: 'FFFFFF'},
          left: {style: BorderStyle.NONE, size: 0, color: 'FFFFFF'},
          right: {style: BorderStyle.NONE, size: 0, color: 'FFFFFF'},
          insideHorizontal: {style: BorderStyle.NONE, size: 0, color: 'FFFFFF'},
          insideVertical: {style: BorderStyle.NONE, size: 0, color: 'FFFFFF'},
          bottom: {style: BorderStyle.SINGLE, size: 12, color: TEAL_DEEP},
        },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: {size: 11, type: WidthType.PERCENTAGE},
                borders: noBorders(),
                verticalAlign: VerticalAlign.CENTER,
                margins: {bottom: 90},
                children: logoCellChildren,
              }),
              new TableCell({
                width: {size: 59, type: WidthType.PERCENTAGE},
                borders: noBorders(),
                verticalAlign: VerticalAlign.CENTER,
                margins: {left: 80, bottom: 90},
                children: [
                  new Paragraph({
                    spacing: {after: 20},
                    children: [
                      new TextRun({
                        text: settings.organizationName.toUpperCase(),
                        bold: true,
                        size: 18,
                        color: TEAL_DEEP,
                        font: 'Calibri',
                      }),
                    ],
                  }),
                  new Paragraph({
                    spacing: {after: 0},
                    children: [
                      new TextRun({
                        text: settings.departmentName,
                        size: 17,
                        color: TEXT_MUTED,
                        font: 'Calibri',
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: {size: 30, type: WidthType.PERCENTAGE},
                borders: noBorders(),
                verticalAlign: VerticalAlign.CENTER,
                margins: {bottom: 90},
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    spacing: {after: 20},
                    children: [
                      new TextRun({
                        text: subtitleRight,
                        bold: true,
                        size: 17,
                        color: TEAL_ACCENT,
                        font: 'Calibri',
                      }),
                    ],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    spacing: {after: 0},
                    children: [
                      new TextRun({
                        text: `Código: ${work.code || 'S/C'}`,
                        size: 16,
                        color: TEXT_MUTED,
                        font: 'Calibri',
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

export async function buildDocumentDocxBlob(
  docRecord: DocRecord,
  work: Work,
  settings: InstitutionalSettings,
): Promise<{blob: Blob; filename: string}> {
  const logoBytes = await loadLogoBytes();
  const typeText = docTypeLabel(docRecord.type).toUpperCase();
  const contentBlocks = htmlToDocxBlocks(
    docRecord.contentHtml,
    docRecord.typography?.fontFamily || 'Calibri',
    docRecord.typography?.fontSizePt || 11,
    docRecord.typography?.lineHeight || 1.35,
  );

  const signatureColumns =
    docRecord.type === 'ACTA'
      ? [
          {role: 'Jefe del Departamento de Obras', name: work.departmentHead},
          {role: 'Inspector/a de Obras', name: work.inspector},
          {role: 'Representante Técnico', name: work.technicalRep},
        ]
      : docRecord.type === 'ORDEN_SERVICIO'
        ? [
            {role: 'Emite — Inspección de Obras', name: work.inspector},
            {role: 'Recibe — Representante Técnico', name: work.technicalRep},
          ]
        : [
            {role: 'Presenta — Representante Técnico', name: work.technicalRep},
            {role: 'Recibe — Inspección de Obras', name: work.inspector},
          ];

  const signatureTable = new Table({
    width: {size: 100, type: WidthType.PERCENTAGE},
    borders: {
      top: {style: BorderStyle.NONE, size: 0, color: 'FFFFFF'},
      bottom: {style: BorderStyle.NONE, size: 0, color: 'FFFFFF'},
      left: {style: BorderStyle.NONE, size: 0, color: 'FFFFFF'},
      right: {style: BorderStyle.NONE, size: 0, color: 'FFFFFF'},
      insideHorizontal: {style: BorderStyle.NONE, size: 0, color: 'FFFFFF'},
      insideVertical: {style: BorderStyle.NONE, size: 0, color: 'FFFFFF'},
    },
    rows: [
      new TableRow({
        children: signatureColumns.map(
          (col) =>
            new TableCell({
              width: {size: Math.floor(100 / signatureColumns.length), type: WidthType.PERCENTAGE},
              borders: noBorders(),
              margins: {top: 480, bottom: 40, left: 160, right: 160},
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  border: {top: {style: BorderStyle.SINGLE, size: 6, color: TEAL_DEEP}},
                  spacing: {before: 0, after: 60},
                  children: [
                    new TextRun({
                      text: col.name || '________________________',
                      bold: true,
                      size: 18,
                      font: 'Calibri',
                      color: TEXT_DARK,
                    }),
                  ],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: {after: 0},
                  children: [
                    new TextRun({
                      text: col.role,
                      size: 16,
                      font: 'Calibri',
                      color: TEXT_MUTED,
                    }),
                  ],
                }),
              ],
            }),
        ),
      }),
    ],
  });

  const doc = new Document({
    numbering: {
      config: [
        {
          reference: 'ordered-list',
          levels: [
            {
              level: 0,
              format: LevelFormat.DECIMAL,
              text: '%1.',
              alignment: AlignmentType.LEFT,
              style: {paragraph: {indent: {left: 540, hanging: 260}}},
            },
            {
              level: 1,
              format: LevelFormat.LOWER_LETTER,
              text: '%2)',
              alignment: AlignmentType.LEFT,
              style: {paragraph: {indent: {left: 900, hanging: 260}}},
            },
            {
              level: 2,
              format: LevelFormat.LOWER_ROMAN,
              text: '%3.',
              alignment: AlignmentType.LEFT,
              style: {paragraph: {indent: {left: 1260, hanging: 260}}},
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: {width: A4_WIDTH, height: A4_HEIGHT},
            margin: {
              top: MARGIN_TB + 280,
              bottom: MARGIN_TB,
              left: MARGIN_LR,
              right: MARGIN_LR,
              header: 480,
              footer: 480,
            },
          },
        },
        headers: {
          default: buildInstitutionalHeader(settings, work, logoBytes, `${typeText} · ${docRecord.reference}`),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                border: {top: {style: BorderStyle.SINGLE, size: 6, color: BORDER_GRAY}},
                spacing: {before: 80},
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: `LIBRO DE OBRA  ·  ${work.code || ''}  ·  ${docRecord.reference}  ·  Página `,
                    size: 16,
                    color: TEXT_MUTED,
                    font: 'Calibri',
                  }),
                  new TextRun({children: [PageNumber.CURRENT], size: 16, color: TEXT_MUTED, font: 'Calibri'}),
                  new TextRun({text: ' de ', size: 16, color: TEXT_MUTED, font: 'Calibri'}),
                  new TextRun({children: [PageNumber.TOTAL_PAGES], size: 16, color: TEXT_MUTED, font: 'Calibri'}),
                ],
              }),
            ],
          }),
        },
        children: [
          // Compact work & document metadata strip
          new Table({
            width: {size: 100, type: WidthType.PERCENTAGE},
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    columnSpan: 2,
                    shading: {fill: TEAL_DEEP, type: ShadingType.CLEAR},
                    borders: cellBorders(TEAL_DEEP),
                    margins: {top: 100, bottom: 100, left: 140, right: 140},
                    children: [
                      new Paragraph({
                        spacing: {after: 20},
                        children: [
                          new TextRun({
                            text: `${typeText} N.º ${docRecord.reference}`,
                            bold: true,
                            size: 24,
                            color: 'FFFFFF',
                            font: 'Calibri',
                          }),
                        ],
                      }),
                      new Paragraph({
                        spacing: {after: 0},
                        children: [
                          new TextRun({
                            text: docRecord.title,
                            size: 20,
                            color: 'DDF2FA',
                            font: 'Calibri',
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
              kvRow('Obra', `${work.name} (${work.code})`),
              kvRow('Tipo / Expediente / GESP', `${work.type || '—'}  |  Exp.: ${work.expedienteNumber || '—'}  |  GESP: ${work.gespNumber || '—'}`),
              kvRow('Comitente / Contratista', `${work.client || '—'}  |  Contratista: ${work.contractor || '—'}`),
              kvRow('Fecha del documento / Lugar', `${formatDateES(docRecord.date)}  |  ${docRecord.place || work.location || '—'}`),
              kvRow('Inspección / Rep. Técnico', `${work.inspector || '—'}  |  Rep. Téc.: ${work.technicalRep || '—'}`),
            ],
          }),

          new Paragraph({spacing: {before: 240, after: 80}, text: ''}),

          // Body content
          ...contentBlocks,

          // Signatures block
          new Paragraph({spacing: {before: 360}, text: ''}),
          signatureTable,
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const filename = `${safeFilename(work.code || 'OBRA')}_${safeFilename(docRecord.reference)}_${safeFilename(docRecord.title)}.docx`;
  return {blob, filename};
}

export async function exportDocumentToDocx(
  docRecord: DocRecord,
  work: Work,
  settings: InstitutionalSettings,
): Promise<{blob: Blob; filename: string}> {
  const result = await buildDocumentDocxBlob(docRecord, work, settings);
  downloadBlob(result.blob, result.filename);
  return result;
}

export async function buildBookCoverDocxBlob(
  coverType: 'ACTAS_OS' | 'NOTAS_PEDIDO',
  work: Work,
  settings: InstitutionalSettings,
): Promise<{blob: Blob; filename: string}> {
  const logoBytes = await loadLogoBytes();
  const isActas = coverType === 'ACTAS_OS';
  const mainTitle = isActas
    ? 'LIBRO DE ACTAS Y\nÓRDENES DE SERVICIO'
    : 'LIBRO DE\nNOTAS DE PEDIDO';
  const subtitle = isActas
    ? 'Registro oficial de apertura, seguimiento, verificaciones y directivas emitidas por la Inspección de Obras'
    : 'Registro oficial de solicitudes, comunicaciones técnicas y presentaciones emitidas por la Empresa Contratista';

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {width: A4_WIDTH, height: A4_HEIGHT},
            margin: {top: 900, bottom: 900, left: 1000, right: 1000},
            borders: {
              pageBorderTop: {style: BorderStyle.DOUBLE, size: 18, color: TEAL_DEEP, space: 20},
              pageBorderBottom: {style: BorderStyle.DOUBLE, size: 18, color: TEAL_DEEP, space: 20},
              pageBorderLeft: {style: BorderStyle.DOUBLE, size: 18, color: TEAL_DEEP, space: 20},
              pageBorderRight: {style: BorderStyle.DOUBLE, size: 18, color: TEAL_DEEP, space: 20},
            },
          },
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: {before: 180, after: 140},
            children: logoBytes
              ? [
                  new ImageRun({
                    type: 'png',
                    data: logoBytes,
                    transformation: {width: 112, height: 112},
                  }),
                ]
              : [
                  new TextRun({
                    text: 'LIBRO DE OBRA',
                    bold: true,
                    size: 32,
                    color: TEAL_DEEP,
                  }),
                ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: {after: 40},
            children: [
              new TextRun({
                text: settings.organizationName.toUpperCase(),
                bold: true,
                size: 26,
                color: TEAL_DEEP,
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: {after: 380},
            children: [
              new TextRun({
                text: settings.departmentName,
                size: 22,
                color: TEXT_MUTED,
                font: 'Calibri',
              }),
            ],
          }),
          // Main framed title box
          new Table({
            width: {size: 100, type: WidthType.PERCENTAGE},
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    shading: {fill: TEAL_DEEP, type: ShadingType.CLEAR},
                    borders: cellBorders(TEAL_DEEP, 12),
                    margins: {top: 280, bottom: 280, left: 240, right: 240},
                    children: mainTitle.split('\n').map(
                      (line, idx) =>
                        new Paragraph({
                          alignment: AlignmentType.CENTER,
                          spacing: {after: idx === 0 ? 40 : 0},
                          children: [
                            new TextRun({
                              text: line,
                              bold: true,
                              size: 48,
                              color: 'FFFFFF',
                              font: 'Calibri',
                            }),
                          ],
                        }),
                    ),
                  }),
                ],
              }),
              new TableRow({
                children: [
                  new TableCell({
                    shading: {fill: CELESTE_LIGHT, type: ShadingType.CLEAR},
                    borders: cellBorders(TEAL_ACCENT, 6),
                    margins: {top: 120, bottom: 120, left: 260, right: 260},
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new TextRun({
                            text: subtitle,
                            italics: true,
                            size: 19,
                            color: TEAL_DEEP,
                            font: 'Calibri',
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),

          new Paragraph({spacing: {before: 360, after: 140}, text: ''}),

          // Complete obra identification sheet
          new Table({
            width: {size: 100, type: WidthType.PERCENTAGE},
            rows: [
              kvRow('Nombre de la Obra', work.name),
              kvRow('Código de Obra', work.code),
              kvRow('Código Anterior', work.previousCode || '—'),
              kvRow('Tipo de Obra', work.type || '—'),
              kvRow('N.º de Proyecto Ejecutivo', work.executiveProjectNumber || '—'),
              kvRow('N.º de Expediente', work.expedienteNumber || '—'),
              kvRow('N.º de Obra en GESP', work.gespNumber || '—'),
              kvRow('Comitente', work.client || '—'),
              kvRow('Empresa Contratista', work.contractor || '—'),
              kvRow('Monto de Obra (IVA incluido)', formatCurrency(work.contractAmount)),
              kvRow('Representante Técnico', work.technicalRep || '—'),
              kvRow('Ubicación', work.location || '—'),
              kvRow('Fecha de Inicio', formatDateES(work.startDate)),
              kvRow('Plazo de Ejecución', work.termDays ? `${work.termDays} días corridos` : '—'),
              kvRow('Fecha de Terminación', formatDateES(work.endDate)),
              kvRow('Fecha de Acta', formatDateES(work.actDate)),
              kvRow('Jefe del Depto. de Obras', work.departmentHead || '—'),
              kvRow('Inspector/a de Obras', work.inspector || '—'),
              kvRow('Celular / Correo Inspector', `${work.inspectorPhone || '—'}  |  ${work.inspectorEmail || '—'}`),
            ],
          }),

          new Paragraph({spacing: {before: 360}, text: ''}),
          new Table({
            width: {size: CONTENT_WIDTH, type: WidthType.DXA},
            borders: noBorders(),
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: {size: 50, type: WidthType.PERCENTAGE},
                    borders: noBorders(),
                    margins: {left: 160, right: 160, top: 200},
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        border: {top: {style: BorderStyle.SINGLE, size: 6, color: TEAL_DEEP}},
                        children: [
                          new TextRun({
                            text: 'TOMO N.º ____  ·  FOLIOS ____ AL ____',
                            bold: true,
                            size: 18,
                            color: TEAL_DEEP,
                            font: 'Calibri',
                          }),
                        ],
                      }),
                    ],
                  }),
                  new TableCell({
                    width: {size: 50, type: WidthType.PERCENTAGE},
                    borders: noBorders(),
                    margins: {left: 160, right: 160, top: 200},
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        border: {top: {style: BorderStyle.SINGLE, size: 6, color: TEAL_DEEP}},
                        children: [
                          new TextRun({
                            text: 'FIRMA Y SELLO AUTORIDAD',
                            bold: true,
                            size: 18,
                            color: TEAL_DEEP,
                            font: 'Calibri',
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const label = isActas ? 'PORTADA_LIBRO_ACTAS_Y_OS' : 'PORTADA_LIBRO_NOTAS_DE_PEDIDO';
  const filename = `${safeFilename(work.code || 'OBRA')}_${label}.docx`;
  return {blob, filename};
}

export async function exportBookCoverToDocx(
  coverType: 'ACTAS_OS' | 'NOTAS_PEDIDO',
  work: Work,
  settings: InstitutionalSettings,
): Promise<{blob: Blob; filename: string}> {
  const result = await buildBookCoverDocxBlob(coverType, work, settings);
  downloadBlob(result.blob, result.filename);
  return result;
}
