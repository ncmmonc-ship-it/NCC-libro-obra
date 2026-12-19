import {useMemo, useState} from 'react';
import {
  ArrowLeft,
  BookOpen,
  Camera,
  ClipboardList,
  FileDown,
  FileText,
  History,
  LayoutGrid,
  List,
  Paperclip,
  PenTool,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  AttachmentRecord,
  CatalogData,
  DocRecord,
  DocType,
  DocumentTemplate,
  FieldNote,
  InstitutionalSettings,
  PhotoMonth,
  PhotoRecord,
  ViewMode,
  Work,
  WorkStatus,
  WorkTab,
} from '../types/domain';
import {
  applyTemplateVariables,
  docTypeLabel,
  formatCurrency,
  formatDateES,
  formatReference,
  generateId,
  stripHtmlToPlainText,
  todayISO,
} from '../utils/format';
import {AttachmentsPanel} from './AttachmentsPanel';
import {PhotoLogTab} from './PhotoLogTab';
import {FieldNotesTab} from './FieldNotesTab';
import {WorkTypeIcon} from './WorkTypeIcon';
import {getWorkStatusMeta, resolveWorkTypeMeta} from '../utils/workMeta';

interface WorkWorkspaceProps {
  work: Work;
  documents: DocRecord[];
  attachments: AttachmentRecord[];
  photoMonths: PhotoMonth[];
  photos: PhotoRecord[];
  fieldNotes: FieldNote[];
  catalog: CatalogData;
  settings: InstitutionalSettings;
  onBack: () => void;
  onEditWork: (work: Work) => void;
  onChangeWorkStatus: (work: Work, status: WorkStatus) => Promise<void> | void;
  onOpenEditor: (doc: DocRecord, templates: DocumentTemplate[]) => void;
  onDeleteDocument: (doc: DocRecord) => void;
  onExportDocument: (doc: DocRecord) => Promise<void> | void;
  onExportCover: (coverType: 'ACTAS_OS' | 'NOTAS_PEDIDO') => Promise<void> | void;
  onAddAttachment: (att: AttachmentRecord) => Promise<void> | void;
  onDeleteAttachment: (att: AttachmentRecord) => void;
  onCreatePhotoMonth: (month: PhotoMonth) => Promise<void> | void;
  onDeletePhotoMonth: (month: PhotoMonth) => void;
  onSavePhoto: (photo: PhotoRecord, month: PhotoMonth) => Promise<void> | void;
  onDeletePhoto: (photo: PhotoRecord) => void;
  onSaveFieldNote: (note: FieldNote) => Promise<void> | void;
  onDeleteFieldNote: (note: FieldNote) => void;
}

export function WorkWorkspace({
  work,
  documents,
  attachments,
  photoMonths,
  photos,
  fieldNotes,
  catalog,
  settings,
  onBack,
  onEditWork,
  onChangeWorkStatus,
  onOpenEditor,
  onDeleteDocument,
  onExportDocument,
  onExportCover,
  onAddAttachment,
  onDeleteAttachment,
  onCreatePhotoMonth,
  onDeletePhotoMonth,
  onSavePhoto,
  onDeletePhoto,
  onSaveFieldNote,
  onDeleteFieldNote,
}: WorkWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<WorkTab>('resumen');
  const [viewMode, setViewMode] = useState<ViewMode>('mosaico');
  const [docSearch, setDocSearch] = useState('');
  const [archiveTypeFilter, setArchiveTypeFilter] = useState<'TODAS' | DocType>('TODAS');
  const [coverLoading, setCoverLoading] = useState<string | null>(null);
  const [headerBgFailed, setHeaderBgFailed] = useState(false);

  const typeMeta = resolveWorkTypeMeta(work.type);
  const statusMeta = getWorkStatusMeta(work.status);
  const isFinished = work.status === 'Finalizada';
  const isCancelled = work.status === 'Cancelada';

  const handleToggleFinishSwitch = () => {
    const nextStatus: WorkStatus = isFinished ? 'Activa' : 'Finalizada';
    void onChangeWorkStatus(work, nextStatus);
  };

  const handleToggleCancelledCheckbox = (checked: boolean) => {
    void onChangeWorkStatus(work, checked ? 'Cancelada' : 'Activa');
  };

  const workDocs = useMemo(
    () => documents.filter((d) => d.workId === work.id),
    [documents, work.id],
  );
  const workAttachments = useMemo(
    () => attachments.filter((a) => a.workId === work.id),
    [attachments, work.id],
  );
  const workPhotoMonths = useMemo(
    () => photoMonths.filter((m) => m.workId === work.id),
    [photoMonths, work.id],
  );
  const workPhotos = useMemo(
    () => photos.filter((p) => p.workId === work.id),
    [photos, work.id],
  );
  const workFieldNotes = useMemo(
    () => fieldNotes.filter((n) => n.workId === work.id),
    [fieldNotes, work.id],
  );

  const actas = useMemo(
    () =>
      workDocs
        .filter((d) => d.type === 'ACTA')
        .sort((a, b) => b.date.localeCompare(a.date) || b.number - a.number),
    [workDocs],
  );
  const ordenes = useMemo(
    () =>
      workDocs
        .filter((d) => d.type === 'ORDEN_SERVICIO')
        .sort((a, b) => b.date.localeCompare(a.date) || b.number - a.number),
    [workDocs],
  );
  const notas = useMemo(
    () =>
      workDocs
        .filter((d) => d.type === 'NOTA_PEDIDO')
        .sort((a, b) => b.date.localeCompare(a.date) || b.number - a.number),
    [workDocs],
  );

  const getNextNumber = (type: DocType): number => {
    const matching = workDocs.filter((d) => d.type === type);
    if (!matching.length) return 1;
    return Math.max(...matching.map((d) => d.number)) + 1;
  };

  const handleCreateDoc = (type: DocType, template?: DocumentTemplate) => {
    const nextNum = getNextNumber(type);
    const ref = formatReference(type, nextNum);
    const date = todayISO();
    const resolvedPlace = template?.defaultPlace
      ? stripHtmlToPlainText(applyTemplateVariables(template.defaultPlace, work))
      : work.location || settings.cityDefault;

    const initialHtml = template
      ? applyTemplateVariables(template.contentHtml, work, {
          date,
          reference: ref,
          place: resolvedPlace,
          organizationName: settings.organizationName,
          departmentName: settings.departmentName,
        })
      : '<p></p>';

    const newDoc: DocRecord = {
      id: generateId(),
      workId: work.id,
      type,
      number: nextNum,
      reference: ref,
      date,
      title:
        template?.title ||
        (type === 'ACTA'
          ? 'Nueva Acta de Obra'
          : type === 'ORDEN_SERVICIO'
            ? 'Nueva Orden de Servicio'
            : 'Nueva Nota de Pedido'),
      place: resolvedPlace,
      templateId: template?.id,
      contentHtml: initialHtml,
      typography: {fontFamily: 'Calibri', fontSizePt: 11, lineHeight: 1.35},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const availableTemplates =
      type === 'ACTA'
        ? catalog.actTemplates
        : type === 'ORDEN_SERVICIO'
          ? catalog.orderTemplates
          : [];
    onOpenEditor(newDoc, availableTemplates);
  };

  const handleEditExistingDoc = (d: DocRecord) => {
    const availableTemplates =
      d.type === 'ACTA'
        ? catalog.actTemplates
        : d.type === 'ORDEN_SERVICIO'
          ? catalog.orderTemplates
          : [];
    onOpenEditor(d, availableTemplates);
  };

  const triggerCover = async (coverType: 'ACTAS_OS' | 'NOTAS_PEDIDO') => {
    setCoverLoading(coverType);
    try {
      await onExportCover(coverType);
    } finally {
      setCoverLoading(null);
    }
  };

  const filterDocs = (list: DocRecord[]) => {
    const q = docSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.reference.toLowerCase().includes(q) ||
        formatDateES(d.date).includes(q) ||
        stripHtmlToPlainText(d.contentHtml).toLowerCase().includes(q),
    );
  };

  const renderRecordsCollection = (
    list: DocRecord[],
    emptyTitle: string,
    emptyDesc: string,
    onCreateBlank: () => void,
    templates?: DocumentTemplate[],
  ) => {
    const visible = filterDocs(list);

    return (
      <div className="space-y-4">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 rounded-xl border border-[#D8E2E6] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647982]" />
            <input
              type="search"
              value={docSearch}
              onChange={(e) => setDocSearch(e.target.value)}
              placeholder="Buscar por título, referencia o fecha..."
              className="w-full rounded-lg border border-[#CBD6DC] bg-[#F8FAFB] py-2 pl-9 pr-3 text-sm text-[#142329] focus:border-[#0EA5E9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-lg border border-[#D8E2E6] bg-[#F8FAFB] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('lista')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium ${
                  viewMode === 'lista'
                    ? 'bg-white text-[#0F3D4C] shadow-xs'
                    : 'text-[#526770] hover:text-[#0F3D4C]'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>Lista</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('mosaico')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium ${
                  viewMode === 'mosaico'
                    ? 'bg-white text-[#0F3D4C] shadow-xs'
                    : 'text-[#526770] hover:text-[#0F3D4C]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Mosaico</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onCreateBlank}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0F3D4C] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#145B6E]"
            >
              <Plus className="h-4 w-4" />
              <span>Nuevo registro</span>
            </button>
          </div>
        </div>

        {/* Default Templates Quick Launch */}
        {templates && templates.length > 0 && (
          <div className="rounded-xl border border-[#D8E2E6] bg-white p-4">
            <div className="mb-2.5 text-xs font-semibold text-[#334E58]">
              Modelos predeterminados (incorporan automáticamente los datos de la obra)
            </div>
            <div className="flex flex-wrap gap-2">
              {templates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() =>
                    handleCreateDoc(
                      activeTab === 'actas' ? 'ACTA' : 'ORDEN_SERVICIO',
                      tpl,
                    )
                  }
                  className="rounded-lg border border-[#CBD6DC] bg-[#F8FAFB] px-3 py-1.5 text-left text-xs font-medium text-[#0F3D4C] transition-colors hover:border-[#145B6E] hover:bg-[#E0F2FE]/50"
                >
                  <span className="mr-1.5 font-mono text-[11px] text-[#145B6E]">{tpl.code}</span>
                  <span>{tpl.title}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Records list / mosaic */}
        {visible.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#C2D0D6] bg-white px-6 py-12 text-center">
            <FileText className="mx-auto h-8 w-8 text-[#7A8F99]" />
            <h4 className="mt-2.5 text-sm font-semibold text-[#0F3D4C]">{emptyTitle}</h4>
            <p className="mt-1 text-xs text-[#526770]">{emptyDesc}</p>
          </div>
        ) : viewMode === 'mosaico' ? (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
            {visible.map((d) => {
              const snippet = stripHtmlToPlainText(d.contentHtml).slice(0, 140);
              const attCount = workAttachments.filter((a) => a.documentId === d.id).length;
              return (
                <article
                  key={d.id}
                  className="flex flex-col justify-between rounded-xl border border-[#D8E2E6] bg-white p-4 transition-shadow hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#526770]">
                      <span className="font-mono font-medium text-[#145B6E]">{d.reference}</span>
                      <span className="font-mono tabular-nums">{formatDateES(d.date)}</span>
                    </div>
                    <div className="mt-1 text-[11px] font-medium text-[#647982]">
                      {docTypeLabel(d.type)}
                      {attCount > 0 ? ` · ${attCount} adj.` : ''}
                    </div>
                    <h4 className="mt-1.5 text-sm font-semibold leading-snug text-[#0F3D4C]">
                      <button
                        type="button"
                        onClick={() => handleEditExistingDoc(d)}
                        className="text-left hover:text-[#145B6E]"
                      >
                        {d.title}
                      </button>
                    </h4>
                    <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#526770]">
                      {snippet || 'Sin contenido redactado.'}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-end gap-1 border-t border-[#EFF4F6] pt-3">
                    <button
                      type="button"
                      onClick={() => handleEditExistingDoc(d)}
                      className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#0F3D4C] hover:bg-[#EFF5F7]"
                      title="Editar documento"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportDocument(d)}
                      className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#145B6E] hover:bg-[#E0F2FE]/60"
                      title="Descargar en Word (.docx)"
                    >
                      <FileDown className="h-3.5 w-3.5" />
                      <span>Word</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteDocument(d)}
                      className="rounded-md p-1.5 text-[#526770] hover:bg-red-50 hover:text-red-700"
                      title="Eliminar"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#D8E2E6] bg-white">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#D8E2E6] bg-[#F8FAFB] font-semibold text-[#334E58]">
                  <th className="px-4 py-3">Referencia</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Título / Asunto</th>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3 text-right">Adj.</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFF4F6]">
                {visible.map((d) => {
                  const attCount = workAttachments.filter((a) => a.documentId === d.id).length;
                  return (
                    <tr key={d.id} className="hover:bg-[#F8FAFB]">
                      <td className="whitespace-nowrap px-4 py-3 font-mono font-medium text-[#145B6E]">
                        {d.reference}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-[#526770]">
                        {docTypeLabel(d.type)}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#0F3D4C]">
                        <button
                          type="button"
                          onClick={() => handleEditExistingDoc(d)}
                          className="text-left hover:text-[#145B6E]"
                        >
                          {d.title}
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-[#334E58] tabular-nums">
                        {formatDateES(d.date)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-[#526770] tabular-nums">
                        {attCount}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleEditExistingDoc(d)}
                            className="rounded p-1.5 text-[#526770] hover:bg-[#EFF4F6] hover:text-[#0F3D4C]"
                            title="Editar"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onExportDocument(d)}
                            className="rounded p-1.5 text-[#145B6E] hover:bg-[#E0F2FE]/60"
                            title="Descargar en Word"
                          >
                            <FileDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteDocument(d)}
                            className="rounded p-1.5 text-[#526770] hover:bg-red-50 hover:text-red-700"
                            title="Eliminar"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  };

  const tabs: Array<{id: WorkTab; label: string; count?: number; icon: React.ReactNode}> = [
    {id: 'resumen', label: 'Datos generales', icon: <ClipboardList className="h-4 w-4" />},
    {id: 'actas', label: 'Libro de Actas', count: actas.length, icon: <BookOpen className="h-4 w-4" />},
    {id: 'ordenes', label: 'Órdenes de Servicio', count: ordenes.length, icon: <FileText className="h-4 w-4" />},
    {id: 'notas', label: 'Notas de Pedido', count: notas.length, icon: <FileText className="h-4 w-4" />},
    {id: 'fotos', label: 'Registro fotográfico', count: workPhotos.length, icon: <Camera className="h-4 w-4" />},
    {id: 'apuntes', label: 'Apuntes de Obra', count: workFieldNotes.length, icon: <PenTool className="h-4 w-4" />},
    {id: 'archivo', label: 'Consulta anteriores', count: workDocs.length, icon: <History className="h-4 w-4" />},
    {id: 'archivos', label: 'Adjuntos', count: workAttachments.length, icon: <Paperclip className="h-4 w-4" />},
  ];

  const archiveList = useMemo(() => {
    const base =
      archiveTypeFilter === 'TODAS'
        ? workDocs
        : workDocs.filter((d) => d.type === archiveTypeFilter);
    return [...base].sort((a, b) => b.date.localeCompare(a.date) || b.number - a.number);
  }, [workDocs, archiveTypeFilter]);

  return (
    <div className="space-y-5">
      {/* Workspace Header */}
      <div
        className={`relative overflow-hidden rounded-xl border bg-gradient-to-br ${typeMeta.fallbackGradientClass} ${typeMeta.borderClass}`}
      >
        {!headerBgFailed && (
          <img
            src={typeMeta.bgImage}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setHeaderBgFailed(true)}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-55"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white via-white/92 via-45% to-white/45"
        />

        <div className="relative z-10 p-5 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <button
                type="button"
                onClick={onBack}
                className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#145B6E] transition-colors hover:text-[#0F3D4C]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Volver a Obras</span>
              </button>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#526770]">
                <span className={`font-semibold ${statusMeta.textColorClass}`}>
                  {statusMeta.label}
                </span>
                <span className="text-[#94A3B8]" aria-hidden="true">
                  ·
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 font-medium ${typeMeta.labelColorClass}`}
                >
                  <WorkTypeIcon code={typeMeta.code} className="h-4 w-4 shrink-0" />
                  <span>{typeMeta.label}</span>
                </span>
                <span className="text-[#94A3B8]" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono font-semibold text-[#145B6E]">{work.code}</span>
              </div>

              <h1 className="mt-1.5 text-balance text-xl font-bold text-[#0F3D4C] sm:text-2xl">
                {work.name}
              </h1>
              {work.location && (
                <p className="mt-1 text-sm text-[#526770]">{work.location}</p>
              )}

              {/* Requested Status Switch (Activa blue / Finalizada green) + Cancelada red checkbox */}
              <div className="mt-4 flex flex-wrap items-center gap-5 border-t border-[#0F3D4C]/10 pt-3.5">
                <div className="inline-flex items-center gap-2.5">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isFinished}
                    aria-label="Cambiar estado entre Activa y Finalizada"
                    onClick={handleToggleFinishSwitch}
                    className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
                      isFinished
                        ? 'bg-[#16A34A] focus-visible:ring-[#16A34A]'
                        : isCancelled
                          ? 'bg-[#CBD5E1] focus-visible:ring-[#94A3B8]'
                          : 'bg-[#2563EB] focus-visible:ring-[#2563EB]'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                        isFinished ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                  <span
                    className={`text-sm font-semibold transition-colors ${
                      isFinished
                        ? 'text-[#15803D]'
                        : isCancelled
                          ? 'text-[#64748B]'
                          : 'text-[#1D4ED8]'
                    }`}
                  >
                    {isFinished ? 'Finalizada' : 'Activa'}
                  </span>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 select-none">
                  <input
                    type="checkbox"
                    checked={isCancelled}
                    onChange={(e) => handleToggleCancelledCheckbox(e.target.checked)}
                    className="h-4 w-4 cursor-pointer rounded border-[#DC2626] accent-[#DC2626]"
                  />
                  <span
                    className={`text-sm transition-colors ${
                      isCancelled
                        ? 'font-bold text-[#B91C1C]'
                        : 'font-medium text-[#B91C1C]/85 hover:text-[#B91C1C]'
                    }`}
                  >
                    Obra cancelada
                  </span>
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => triggerCover('ACTAS_OS')}
                disabled={coverLoading !== null}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#CBD6DC] bg-white/95 px-3 py-2 text-xs font-medium text-[#0F3D4C] transition-colors hover:bg-[#EFF5F7] disabled:opacity-60"
              >
                <FileDown className="h-3.5 w-3.5 text-[#145B6E]" />
                <span>
                  {coverLoading === 'ACTAS_OS' ? 'Generando...' : 'Portada Actas y OS'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => triggerCover('NOTAS_PEDIDO')}
                disabled={coverLoading !== null}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#CBD6DC] bg-white/95 px-3 py-2 text-xs font-medium text-[#0F3D4C] transition-colors hover:bg-[#EFF5F7] disabled:opacity-60"
              >
                <FileDown className="h-3.5 w-3.5 text-[#145B6E]" />
                <span>
                  {coverLoading === 'NOTAS_PEDIDO' ? 'Generando...' : 'Portada Notas de Pedido'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onEditWork(work)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0F3D4C] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#145B6E]"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Editar datos</span>
              </button>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav
            className="mt-5 flex gap-1 overflow-x-auto border-t border-[#0F3D4C]/10 pt-3"
            aria-label="Secciones de la obra"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setDocSearch('');
                  }}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium transition-colors shrink-0 ${
                    active
                      ? 'bg-[#0F3D4C] text-white'
                      : 'text-[#334E58] hover:bg-white/80 hover:text-[#0F3D4C]'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        active ? 'text-[#BAE6FD]' : 'text-[#647982]'
                      }`}
                    >
                      ({tab.count})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'resumen' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-8">
            <section className="rounded-xl border border-[#D8E2E6] bg-white p-5">
              <h3 className="border-b border-[#EFF4F6] pb-2.5 text-sm font-semibold text-[#0F3D4C]">
                Identificación y datos contractuales
              </h3>
              <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-[#647982]">Código de obra</dt>
                  <dd className="mt-0.5 font-mono font-medium text-[#142329]">{work.code}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#647982]">Código anterior</dt>
                  <dd className="mt-0.5 font-mono text-[#142329]">{work.previousCode || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#647982]">N.º de proyecto ejecutivo</dt>
                  <dd className="mt-0.5 font-mono text-[#142329]">{work.executiveProjectNumber || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#647982]">N.º de expediente</dt>
                  <dd className="mt-0.5 font-mono text-[#142329]">{work.expedienteNumber || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#647982]">N.º de obra en GESP</dt>
                  <dd className="mt-0.5 font-mono text-[#142329]">{work.gespNumber || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#647982]">Monto de obra (IVA incluido)</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-[#0F3D4C] tabular-nums">
                    {formatCurrency(work.contractAmount)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#647982]">Comitente</dt>
                  <dd className="mt-0.5 font-medium text-[#142329]">{work.client || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#647982]">Empresa contratista</dt>
                  <dd className="mt-0.5 font-medium text-[#142329]">{work.contractor || '—'}</dd>
                </div>
              </dl>
              {work.description && (
                <div className="mt-5 border-t border-[#EFF4F6] pt-4">
                  <div className="text-xs text-[#647982]">Descripción técnica</div>
                  <p className="mt-1 text-sm leading-relaxed text-[#334E58]">{work.description}</p>
                </div>
              )}
            </section>

            <section className="rounded-xl border border-[#D8E2E6] bg-white p-5">
              <h3 className="border-b border-[#EFF4F6] pb-2.5 text-sm font-semibold text-[#0F3D4C]">
                Información temporal
              </h3>
              <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                <div>
                  <dt className="text-xs text-[#647982]">Fecha de inicio</dt>
                  <dd className="mt-0.5 font-mono font-medium text-[#142329] tabular-nums">
                    {formatDateES(work.startDate)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#647982]">Plazo de ejecución</dt>
                  <dd className="mt-0.5 font-mono text-[#142329] tabular-nums">
                    {work.termDays !== null ? `${work.termDays} días` : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#647982]">Fecha de terminación</dt>
                  <dd className="mt-0.5 font-mono font-medium text-[#142329] tabular-nums">
                    {formatDateES(work.endDate)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#647982]">Fecha de acta</dt>
                  <dd className="mt-0.5 font-mono text-[#142329] tabular-nums">
                    {formatDateES(work.actDate)}
                  </dd>
                </div>
              </dl>
            </section>
          </div>

          <div className="space-y-5 lg:col-span-4">
            <section className="rounded-xl border border-[#D8E2E6] bg-white p-5">
              <h3 className="border-b border-[#EFF4F6] pb-2.5 text-sm font-semibold text-[#0F3D4C]">
                Responsables
              </h3>
              <dl className="mt-4 space-y-3.5 text-sm">
                <div>
                  <dt className="text-xs text-[#647982]">Jefe del Departamento de Obras</dt>
                  <dd className="mt-0.5 font-medium text-[#142329]">{work.departmentHead || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#647982]">Inspector/a de obras</dt>
                  <dd className="mt-0.5 font-medium text-[#142329]">{work.inspector || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#647982]">Celular del inspector</dt>
                  <dd className="mt-0.5 font-mono text-[#142329] tabular-nums">
                    {work.inspectorPhone || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#647982]">Correo del inspector</dt>
                  <dd className="mt-0.5 break-all text-[#145B6E]">{work.inspectorEmail || '—'}</dd>
                </div>
                <div className="border-t border-[#EFF4F6] pt-3">
                  <dt className="text-xs text-[#647982]">Representante técnico (Contratista)</dt>
                  <dd className="mt-0.5 font-medium text-[#142329]">{work.technicalRep || '—'}</dd>
                </div>
              </dl>
            </section>

            <section className="rounded-xl border border-[#D8E2E6] bg-white p-5">
              <h3 className="border-b border-[#EFF4F6] pb-2.5 text-sm font-semibold text-[#0F3D4C]">
                Resumen de registros
              </h3>
              <div className="mt-3 divide-y divide-[#EFF4F6] text-sm">
                <button
                  type="button"
                  onClick={() => setActiveTab('actas')}
                  className="flex w-full items-center justify-between py-2.5 text-left hover:text-[#145B6E]"
                >
                  <span>Libro de Actas</span>
                  <span className="font-mono font-semibold tabular-nums">{actas.length}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('ordenes')}
                  className="flex w-full items-center justify-between py-2.5 text-left hover:text-[#145B6E]"
                >
                  <span>Órdenes de Servicio</span>
                  <span className="font-mono font-semibold tabular-nums">{ordenes.length}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('notas')}
                  className="flex w-full items-center justify-between py-2.5 text-left hover:text-[#145B6E]"
                >
                  <span>Notas de Pedido</span>
                  <span className="font-mono font-semibold tabular-nums">{notas.length}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('apuntes')}
                  className="flex w-full items-center justify-between py-2.5 text-left hover:text-[#145B6E]"
                >
                  <span>Apuntes de Obra</span>
                  <span className="font-mono font-semibold tabular-nums">{workFieldNotes.length}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('archivos')}
                  className="flex w-full items-center justify-between py-2.5 text-left hover:text-[#145B6E]"
                >
                  <span>Archivos adjuntos</span>
                  <span className="font-mono font-semibold tabular-nums">{workAttachments.length}</span>
                </button>
              </div>
            </section>
          </div>
        </div>
      )}

      {activeTab === 'actas' &&
        renderRecordsCollection(
          actas,
          'No hay actas registradas',
          'Seleccione un modelo predeterminado arriba o cree un acta en blanco para comenzar.',
          () => handleCreateDoc('ACTA'),
          catalog.actTemplates,
        )}

      {activeTab === 'ordenes' &&
        renderRecordsCollection(
          ordenes,
          'No hay órdenes de servicio registradas',
          'Use cualquiera de los 9 modelos predeterminados para emitir una orden con los datos de la obra.',
          () => handleCreateDoc('ORDEN_SERVICIO'),
          catalog.orderTemplates,
        )}

      {activeTab === 'notas' &&
        renderRecordsCollection(
          notas,
          'No hay notas de pedido registradas',
          'Cree una nueva nota de pedido con numeración correlativa automática.',
          () => handleCreateDoc('NOTA_PEDIDO'),
        )}

      {activeTab === 'archivo' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#D8E2E6] bg-white p-3.5">
            {(
              [
                {id: 'TODAS', label: 'Todos los documentos'},
                {id: 'ACTA', label: 'Actas'},
                {id: 'ORDEN_SERVICIO', label: 'Órdenes de Servicio'},
                {id: 'NOTA_PEDIDO', label: 'Notas de Pedido'},
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setArchiveTypeFilter(f.id)}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  archiveTypeFilter === f.id
                    ? 'bg-[#0F3D4C] text-white'
                    : 'bg-[#F4F7F8] text-[#526770] hover:text-[#0F3D4C]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {renderRecordsCollection(
            archiveList,
            'Sin documentos en el historial',
            'Los registros creados en las secciones de Actas, Órdenes y Notas aparecerán aquí cronológicamente.',
            () => handleCreateDoc('ORDEN_SERVICIO'),
          )}
        </div>
      )}

      {activeTab === 'fotos' && (
        <PhotoLogTab
          workId={work.id}
          months={workPhotoMonths}
          photos={workPhotos}
          onCreateMonth={onCreatePhotoMonth}
          onDeleteMonth={onDeletePhotoMonth}
          onSavePhoto={onSavePhoto}
          onDeletePhoto={onDeletePhoto}
        />
      )}

      {activeTab === 'apuntes' && (
        <FieldNotesTab
          work={work}
          notes={workFieldNotes}
          onSaveNote={onSaveFieldNote}
          onDeleteNote={onDeleteFieldNote}
          onSaveToAttachments={onAddAttachment}
        />
      )}

      {activeTab === 'archivos' && (
        <div className="rounded-xl border border-[#D8E2E6] bg-white p-5">
          <AttachmentsPanel
            workId={work.id}
            attachments={workAttachments}
            documents={workDocs}
            onAddAttachment={onAddAttachment}
            onDeleteAttachment={onDeleteAttachment}
          />
        </div>
      )}
    </div>
  );
}
