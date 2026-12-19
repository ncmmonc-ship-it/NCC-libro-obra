export type WorkStatus = 'Activa' | 'Finalizada' | 'Cancelada';
export type WorkTypeCode = 'AG' | 'CL' | 'AG-CL' | 'OC';

export type DocType = 'ACTA' | 'ORDEN_SERVICIO' | 'NOTA_PEDIDO';

export interface Work {
  id: string;
  // Identificación
  name: string;
  code: string;
  type: string;
  previousCode: string;
  executiveProjectNumber: string;
  expedienteNumber: string;
  gespNumber: string;
  // Información contractual
  client: string; // Comitente
  contractor: string; // Contratista
  contractAmount: number | null; // Monto IVA incluido
  technicalRep: string; // Representante técnico
  // Información temporal (YYYY-MM-DD internal storage, displayed DD/MM/AAAA)
  startDate: string;
  termDays: number | null; // Plazo en días corridos
  endDate: string;
  manualEndDate: boolean;
  actDate: string; // Fecha de acta
  // Responsables
  departmentHead: string; // Jefe del Depto. de Obras
  inspector: string; // Inspector de obras
  inspectorPhone: string;
  inspectorEmail: string;
  // Otros datos
  location: string;
  description: string;
  status: WorkStatus;
  createdAt: string;
  updatedAt: string;
}

export interface EditorTypography {
  fontFamily: string;
  fontSizePt: number;
  lineHeight: number;
}

export interface DocRecord {
  id: string;
  workId: string;
  type: DocType;
  number: number; // Correlativo por tipo dentro de cada obra
  reference: string; // Ej. ACTA-001, OS-001, NP-001
  date: string; // YYYY-MM-DD
  title: string;
  place: string; // Especialmente para Órdenes de Servicio y Actas
  templateId?: string;
  contentHtml: string;
  typography: EditorTypography;
  createdAt: string;
  updatedAt: string;
}

export type AttachmentFormat = 'pdf' | 'docx' | 'xlsx' | 'jpg' | 'png';

export interface AttachmentRecord {
  id: string;
  workId: string;
  documentId?: string; // undefined = adjunto general de la obra
  fileName: string;
  mimeType: string;
  format: AttachmentFormat;
  sizeBytes: number;
  blob: Blob;
  uploadedAt: string;
}

export interface DocumentTemplate {
  id: string;
  code: string;
  title: string;
  defaultReferencePrefix?: string;
  defaultPlace?: string;
  contentHtml: string;
}

export interface CatalogEntity {
  id: string;
  name: string;
  taxId?: string; // CUIT / Identificación
  registration?: string; // Matrícula / Registro
  email?: string;
  phone?: string;
  address?: string;
  notes?: string;
}

export interface CatalogData {
  actTemplates: DocumentTemplate[];
  orderTemplates: DocumentTemplate[];
  clients: CatalogEntity[]; // Comitentes
  contractors: CatalogEntity[]; // Contratistas
  technicalReps: CatalogEntity[]; // Representantes técnicos
  updatedAt: string;
}

export interface InstitutionalSettings {
  organizationName: string;
  departmentName: string;
  cityDefault: string;
  electronicAddressHint: string;
}

export interface PhotoMonth {
  id: string;
  workId: string;
  yearMonth: string; // YYYY-MM
  label: string; // Ej.: Diciembre 2026
  createdAt: string;
}

export interface PhotoRecord {
  id: string;
  workId: string;
  monthId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  caption?: string;
  capturedAt: string; // ISO timestamp exact capture moment
  blob: Blob;
  driveFileId?: string;
}

export interface SerializedAttachment extends Omit<AttachmentRecord, 'blob'> {
  base64Data: string;
}

export interface SerializedPhotoRecord extends Omit<PhotoRecord, 'blob'> {
  base64Data: string;
}

export type FieldNotePaperStyle = 'blanco' | 'rayado' | 'cuadriculado' | 'punteado';
export type FieldNoteTool =
  | 'texto'
  | 'seleccion'
  | 'pluma'
  | 'lapiz'
  | 'resaltador'
  | 'borrador'
  | 'lazo'
  | 'formas';
export type FieldNoteShapeType = 'linea' | 'flecha' | 'rectangulo' | 'elipse' | 'triangulo';

export interface InkPoint {
  x: number;
  y: number;
  p: number; // pressure 0..1
}

export interface InkStroke {
  id: string;
  tool: 'pluma' | 'lapiz' | 'resaltador' | 'forma';
  color: string;
  width: number;
  opacity: number;
  points: InkPoint[];
  shapeType?: FieldNoteShapeType;
}

export interface FieldNoteTextBox {
  id: string;
  x: number;
  y: number;
  width: number;
  text: string;
  fontSize: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  color: string;
}

export interface FieldNote {
  id: string;
  workId: string;
  title: string;
  date: string; // YYYY-MM-DD
  paperStyle: FieldNotePaperStyle;
  canvasWidth: number;
  canvasHeight: number;
  strokes: InkStroke[];
  textBoxes: FieldNoteTextBox[];
  createdAt: string;
  updatedAt: string;
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  app: 'LIBRO DE OBRA';
  works: Work[];
  documents: DocRecord[];
  attachments: SerializedAttachment[];
  photoMonths?: PhotoMonth[];
  photos?: SerializedPhotoRecord[];
  fieldNotes?: FieldNote[];
  deletedIds?: Record<string, string>;
  deviceLabel?: string;
  catalog: CatalogData;
  settings: InstitutionalSettings;
}

export type MainRoute = 'obras' | 'drive' | 'catalogo' | 'respaldo' | 'admin';
export type WorkTab = 'resumen' | 'actas' | 'ordenes' | 'notas' | 'fotos' | 'apuntes' | 'archivos' | 'archivo';
export type ViewMode = 'lista' | 'mosaico';
