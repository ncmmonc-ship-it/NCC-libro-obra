import * as XLSX from 'xlsx';
import type {CatalogData, CatalogEntity, DocumentTemplate} from '../types/domain';
import {generateId} from '../utils/format';

export interface SheetDiffSummary {
  sheetName: string;
  label: string;
  currentCount: number;
  incomingCount: number;
  added: string[];
  updated: string[];
  removed: string[];
}

export interface CatalogImportPreview {
  catalog: CatalogData;
  diffs: SheetDiffSummary[];
  warnings: string[];
}

export function buildCatalogExcelBlob(catalog: CatalogData): {blob: Blob; filename: string} {
  const wb = XLSX.utils.book_new();

  const actRows = catalog.actTemplates.map((t) => ({
    ID: t.id,
    Codigo: t.code,
    Titulo: t.title,
    Lugar_Predeterminado: t.defaultPlace || '',
    Contenido_HTML: t.contentHtml,
  }));

  const osRows = catalog.orderTemplates.map((t) => ({
    ID: t.id,
    Codigo: t.code,
    Titulo: t.title,
    Lugar_Predeterminado: t.defaultPlace || '',
    Contenido_HTML: t.contentHtml,
  }));

  const mapEntities = (list: CatalogEntity[]) =>
    list.map((e) => ({
      ID: e.id,
      Nombre: e.name,
      CUIT_ID: e.taxId || '',
      Matricula_Registro: e.registration || '',
      Email: e.email || '',
      Telefono: e.phone || '',
      Domicilio: e.address || '',
      Observaciones: e.notes || '',
    }));

  const wsActas = XLSX.utils.json_to_sheet(actRows);
  const wsOS = XLSX.utils.json_to_sheet(osRows);
  const wsComitentes = XLSX.utils.json_to_sheet(mapEntities(catalog.clients));
  const wsContratistas = XLSX.utils.json_to_sheet(mapEntities(catalog.contractors));
  const wsReps = XLSX.utils.json_to_sheet(mapEntities(catalog.technicalReps));

  // Set readable column widths
  wsActas['!cols'] = [{wch: 22}, {wch: 10}, {wch: 46}, {wch: 28}, {wch: 80}];
  wsOS['!cols'] = [{wch: 22}, {wch: 10}, {wch: 46}, {wch: 28}, {wch: 80}];
  const entCols = [
    {wch: 16},
    {wch: 40},
    {wch: 18},
    {wch: 18},
    {wch: 28},
    {wch: 18},
    {wch: 30},
    {wch: 28},
  ];
  wsComitentes['!cols'] = entCols;
  wsContratistas['!cols'] = entCols;
  wsReps['!cols'] = entCols;

  XLSX.utils.book_append_sheet(wb, wsActas, 'Modelos_Actas');
  XLSX.utils.book_append_sheet(wb, wsOS, 'Modelos_Ordenes_Servicio');
  XLSX.utils.book_append_sheet(wb, wsComitentes, 'Comitentes');
  XLSX.utils.book_append_sheet(wb, wsContratistas, 'Contratistas');
  XLSX.utils.book_append_sheet(wb, wsReps, 'Representantes_Tecnicos');

  const today = new Date().toISOString().slice(0, 10);
  const filename = `EXCEL_CATALOGO_LIBRO_DE_OBRA_${today}.xlsx`;
  const out = XLSX.write(wb, {bookType: 'xlsx', type: 'array'}) as ArrayBuffer;
  const blob = new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  return {blob, filename};
}

export function exportCatalogToExcel(catalog: CatalogData): void {
  const {blob, filename} = buildCatalogExcelBlob(catalog);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function getStr(row: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const val = row[key];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return String(val).trim();
    }
  }
  return '';
}

function parseTemplatesSheet(
  wb: XLSX.WorkBook,
  sheetName: string,
  fallback: DocumentTemplate[],
  warnings: string[],
): DocumentTemplate[] {
  const ws = wb.Sheets[sheetName];
  if (!ws) {
    warnings.push(`No se encontró la hoja "${sheetName}". Se conservarán los registros actuales.`);
    return fallback;
  }
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {defval: ''});
  const parsed: DocumentTemplate[] = [];
  for (const r of rows) {
    const title = getStr(r, 'Titulo', 'Título', 'titulo', 'Nombre');
    const contentHtml = getStr(r, 'Contenido_HTML', 'Contenido', 'contenido', 'Texto');
    if (!title) continue;
    parsed.push({
      id: getStr(r, 'ID', 'id') || generateId(),
      code: getStr(r, 'Codigo', 'Código', 'codigo') || `MOD-${parsed.length + 1}`,
      title,
      defaultPlace: getStr(r, 'Lugar_Predeterminado', 'Lugar', 'lugar'),
      contentHtml: contentHtml || `<p>${title}</p>`,
    });
  }
  return parsed;
}

function parseEntitiesSheet(
  wb: XLSX.WorkBook,
  sheetName: string,
  fallback: CatalogEntity[],
  warnings: string[],
): CatalogEntity[] {
  const ws = wb.Sheets[sheetName];
  if (!ws) {
    warnings.push(`No se encontró la hoja "${sheetName}". Se conservarán los registros actuales.`);
    return fallback;
  }
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {defval: ''});
  const parsed: CatalogEntity[] = [];
  for (const r of rows) {
    const name = getStr(r, 'Nombre', 'nombre', 'Razon_Social', 'Razón Social');
    if (!name) continue;
    parsed.push({
      id: getStr(r, 'ID', 'id') || generateId(),
      name,
      taxId: getStr(r, 'CUIT_ID', 'CUIT', 'ID_Fiscal'),
      registration: getStr(r, 'Matricula_Registro', 'Matricula', 'Registro'),
      email: getStr(r, 'Email', 'Correo', 'email'),
      phone: getStr(r, 'Telefono', 'Teléfono', 'Celular'),
      address: getStr(r, 'Domicilio', 'Direccion', 'Dirección'),
      notes: getStr(r, 'Observaciones', 'Notas'),
    });
  }
  return parsed;
}

function diffItems<T extends {id: string}>(
  sheetName: string,
  label: string,
  current: T[],
  incoming: T[],
  getTitle: (item: T) => string,
  getSignature: (item: T) => string,
): SheetDiffSummary {
  const currMap = new Map(current.map((i) => [i.id, i]));
  const incMap = new Map(incoming.map((i) => [i.id, i]));

  const added: string[] = [];
  const updated: string[] = [];
  const removed: string[] = [];

  for (const item of incoming) {
    const existing = currMap.get(item.id);
    if (!existing) {
      added.push(getTitle(item));
    } else if (getSignature(existing) !== getSignature(item)) {
      updated.push(getTitle(item));
    }
  }

  for (const item of current) {
    if (!incMap.has(item.id)) {
      removed.push(getTitle(item));
    }
  }

  return {
    sheetName,
    label,
    currentCount: current.length,
    incomingCount: incoming.length,
    added,
    updated,
    removed,
  };
}

export async function parseCatalogExcelFile(
  file: File,
  currentCatalog: CatalogData,
): Promise<CatalogImportPreview> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, {type: 'array'});
  const warnings: string[] = [];

  const actTemplates = parseTemplatesSheet(
    wb,
    'Modelos_Actas',
    currentCatalog.actTemplates,
    warnings,
  );
  const orderTemplates = parseTemplatesSheet(
    wb,
    'Modelos_Ordenes_Servicio',
    currentCatalog.orderTemplates,
    warnings,
  );
  const clients = parseEntitiesSheet(wb, 'Comitentes', currentCatalog.clients, warnings);
  const contractors = parseEntitiesSheet(wb, 'Contratistas', currentCatalog.contractors, warnings);
  const technicalReps = parseEntitiesSheet(
    wb,
    'Representantes_Tecnicos',
    currentCatalog.technicalReps,
    warnings,
  );

  const tplSig = (t: DocumentTemplate) => `${t.code}|${t.title}|${t.defaultPlace || ''}|${t.contentHtml}`;
  const entSig = (e: CatalogEntity) =>
    `${e.name}|${e.taxId || ''}|${e.registration || ''}|${e.email || ''}|${e.phone || ''}|${e.address || ''}|${e.notes || ''}`;

  const diffs: SheetDiffSummary[] = [
    diffItems('Modelos_Actas', 'Modelos de Actas', currentCatalog.actTemplates, actTemplates, (t) => t.title, tplSig),
    diffItems('Modelos_Ordenes_Servicio', 'Modelos de Órdenes de Servicio', currentCatalog.orderTemplates, orderTemplates, (t) => t.title, tplSig),
    diffItems('Comitentes', 'Catálogo de Comitentes', currentCatalog.clients, clients, (e) => e.name, entSig),
    diffItems('Contratistas', 'Catálogo de Contratistas', currentCatalog.contractors, contractors, (e) => e.name, entSig),
    diffItems('Representantes_Tecnicos', 'Representantes Técnicos', currentCatalog.technicalReps, technicalReps, (e) => e.name, entSig),
  ];

  return {
    catalog: {
      actTemplates,
      orderTemplates,
      clients,
      contractors,
      technicalReps,
      updatedAt: new Date().toISOString(),
    },
    diffs,
    warnings,
  };
}
