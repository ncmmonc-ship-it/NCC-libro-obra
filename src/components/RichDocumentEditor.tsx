import {useEffect, useRef, useState} from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  CornerDownLeft,
  FileDown,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Loader2,
  Paperclip,
  Save,
  Sparkles,
  Underline,
  X,
} from 'lucide-react';
import type {
  AttachmentRecord,
  DocRecord,
  DocType,
  DocumentTemplate,
  EditorTypography,
  InstitutionalSettings,
  Work,
} from '../types/domain';
import {
  applyTemplateVariables,
  docTypeLabel,
  formatDateES,
  sanitizeRichHtml,
  stripHtmlToPlainText,
} from '../utils/format';
import {AttachmentsPanel} from './AttachmentsPanel';
import {ConfirmDialog} from './ConfirmDialog';

interface RichDocumentEditorProps {
  open: boolean;
  work: Work;
  doc: DocRecord;
  templates: DocumentTemplate[];
  settings: InstitutionalSettings;
  attachments: AttachmentRecord[];
  onSave: (doc: DocRecord) => Promise<void> | void;
  onExportDocx: (doc: DocRecord) => Promise<void> | void;
  onAddAttachment: (att: AttachmentRecord) => Promise<void> | void;
  onDeleteAttachment: (att: AttachmentRecord) => void;
  onClose: () => void;
}

const FONT_OPTIONS = ['Calibri', 'Arial', 'Times New Roman', 'Georgia', 'Public Sans'];
const SIZE_OPTIONS = [9, 10, 11, 12, 14, 16, 18];
const LINE_HEIGHT_OPTIONS = [
  {label: '1.0', value: 1.0},
  {label: '1.15', value: 1.15},
  {label: '1.35', value: 1.35},
  {label: '1.5', value: 1.5},
  {label: '2.0', value: 2.0},
];

export function RichDocumentEditor({
  open,
  work,
  doc,
  templates,
  settings,
  attachments,
  onSave,
  onExportDocx,
  onAddAttachment,
  onDeleteAttachment,
  onClose,
}: RichDocumentEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const imgInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(doc.title);
  const [reference, setReference] = useState(doc.reference);
  const [date, setDate] = useState(doc.date);
  const [place, setPlace] = useState(doc.place);
  const [number, setNumber] = useState(doc.number);
  const [templateId, setTemplateId] = useState(doc.templateId || '');
  const [typography, setTypography] = useState<EditorTypography>(
    doc.typography || {fontFamily: 'Calibri', fontSizePt: 11, lineHeight: 1.35},
  );
  const [contentHtml, setContentHtml] = useState(doc.contentHtml);
  const [savedNotice, setSavedNotice] = useState('');
  const [exporting, setExporting] = useState(false);
  const [showAttachments, setShowAttachments] = useState(false);

  // AI Assistant state
  const [showAI, setShowAI] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiDraftHtml, setAiDraftHtml] = useState('');

  // Confirm replace modal state (for templates or AI draft)
  const [pendingReplace, setPendingReplace] = useState<{
    title: string;
    description: string;
    newHtml: string;
    newTitle?: string;
    newPlace?: string;
    newTemplateId?: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setTitle(doc.title);
    setReference(doc.reference);
    setDate(doc.date);
    setPlace(doc.place);
    setNumber(doc.number);
    setTemplateId(doc.templateId || '');
    setTypography(doc.typography || {fontFamily: 'Calibri', fontSizePt: 11, lineHeight: 1.35});
    setContentHtml(doc.contentHtml);
    setAiDraftHtml('');
    setAiError('');
    setSavedNotice('');
    setShowAttachments(false);

    requestAnimationFrame(() => {
      if (editorRef.current) {
        editorRef.current.innerHTML = sanitizeRichHtml(doc.contentHtml);
      }
    });
  }, [open, doc]);

  if (!open) return null;

  const execCmd = (command: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    if (editorRef.current) {
      setContentHtml(editorRef.current.innerHTML);
    }
  };

  const handleInsertImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (dataUrl) {
        editorRef.current?.focus();
        document.execCommand('insertImage', false, dataUrl);
        if (editorRef.current) {
          setContentHtml(editorRef.current.innerHTML);
        }
      }
    };
    reader.readAsDataURL(file);
    if (imgInputRef.current) imgInputRef.current.value = '';
  };

  const buildCurrentRecord = (): DocRecord => {
    const rawHtml = editorRef.current ? editorRef.current.innerHTML : contentHtml;
    const cleanHtml = sanitizeRichHtml(rawHtml);
    return {
      ...doc,
      number,
      reference: reference.trim() || doc.reference,
      date,
      title: title.trim() || `${docTypeLabel(doc.type)} ${reference}`,
      place: place.trim(),
      templateId: templateId || undefined,
      contentHtml: cleanHtml,
      typography,
      updatedAt: new Date().toISOString(),
    };
  };

  const handleSave = async () => {
    const updated = buildCurrentRecord();
    await onSave(updated);
    setSavedNotice('Cambios guardados en el dispositivo');
    setTimeout(() => setSavedNotice(''), 2600);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const updated = buildCurrentRecord();
      await onSave(updated);
      await onExportDocx(updated);
    } finally {
      setExporting(false);
    }
  };

  const applyHtmlToEditor = (newHtml: string) => {
    const clean = sanitizeRichHtml(newHtml);
    setContentHtml(clean);
    if (editorRef.current) {
      editorRef.current.innerHTML = clean;
    }
  };

  const handleSelectTemplate = (tplId: string) => {
    if (!tplId) return;
    const tpl = templates.find((t) => t.id === tplId);
    if (!tpl) return;
    const generated = applyTemplateVariables(tpl.contentHtml, work, {
      date,
      reference,
      place: tpl.defaultPlace ? applyTemplateVariables(tpl.defaultPlace, work) : place || work.location,
      organizationName: settings.organizationName,
      departmentName: settings.departmentName,
    });
    const resolvedPlace = tpl.defaultPlace
      ? stripHtmlToPlainText(applyTemplateVariables(tpl.defaultPlace, work))
      : place;

    const currentPlain = stripHtmlToPlainText(editorRef.current?.innerHTML || contentHtml);
    if (currentPlain.length > 0) {
      setPendingReplace({
        title: '¿Reemplazar el contenido actual con el modelo?',
        description: `Se reemplazará el texto redactado actualmente por el modelo "${tpl.title}" con los datos automáticos de la obra.`,
        newHtml: generated,
        newTitle: tpl.title,
        newPlace: resolvedPlace,
        newTemplateId: tpl.id,
      });
    } else {
      setTemplateId(tpl.id);
      setTitle(tpl.title);
      if (resolvedPlace) setPlace(resolvedPlace);
      applyHtmlToEditor(generated);
    }
  };

  const handleGenerateAI = async () => {
    if (!aiPrompt.trim()) {
      setAiError('Describa brevemente la situación ocurrida en obra o la instrucción que desea redactar.');
      return;
    }
    setAiError('');
    setAiLoading(true);
    try {
      const res = await fetch('/api/ai-draft', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          instruction: aiPrompt.trim(),
          docType: doc.type,
          title,
          reference,
          date: formatDateES(date),
          workContext: {
            name: work.name,
            code: work.code,
            type: work.type,
            client: work.client,
            contractor: work.contractor,
            technicalRep: work.technicalRep,
            inspector: work.inspector,
            departmentHead: work.departmentHead,
            location: work.location,
            expediente: work.expedienteNumber,
          },
        }),
      });
      const data = (await res.json()) as {html?: string; error?: string};
      if (!res.ok || !data.html) {
        setAiError(data.error || 'No se pudo generar el texto. Verifique su conexión a Internet.');
        return;
      }
      setAiDraftHtml(sanitizeRichHtml(data.html));
    } catch {
      setAiError(
        'No se pudo conectar con el asistente de redacción. Verifique su conexión a Internet e intente nuevamente.',
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleAppendAIDraft = () => {
    if (!aiDraftHtml) return;
    const current = editorRef.current?.innerHTML || contentHtml;
    const combined = current.trim() ? `${current}<p><br></p>${aiDraftHtml}` : aiDraftHtml;
    applyHtmlToEditor(combined);
    setAiDraftHtml('');
    setSavedNotice('Texto insertado. Revise y guarde los cambios.');
  };

  const handleReplaceWithAIDraft = () => {
    if (!aiDraftHtml) return;
    const currentPlain = stripHtmlToPlainText(editorRef.current?.innerHTML || contentHtml);
    if (currentPlain.length > 0) {
      setPendingReplace({
        title: '¿Reemplazar el texto existente?',
        description:
          'El borrador actual será reemplazado por el texto técnico generado por el asistente. Podrá editarlo libremente antes de guardar.',
        newHtml: aiDraftHtml,
      });
    } else {
      applyHtmlToEditor(aiDraftHtml);
      setAiDraftHtml('');
    }
  };

  const docAttachments = attachments.filter((a) => a.documentId === doc.id);
  const typeLabel: Record<DocType, string> = {
    ACTA: 'Acta de Obra',
    ORDEN_SERVICIO: 'Orden de Servicio',
    NOTA_PEDIDO: 'Nota de Pedido',
  };

  const toolBtn =
    'inline-flex h-8 w-8 items-center justify-center rounded-md text-[#334E58] transition-colors hover:bg-[#E7EEF1] hover:text-[#0F3D4C]';

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#F4F7F8]"
      role="dialog"
      aria-modal="true"
    >
      {/* Top Action Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8E2E6] bg-white px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#526770]">
            <span className="font-semibold text-[#145B6E]">{typeLabel[doc.type]}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{work.code}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{reference}</span>
            {savedNotice && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-[#0F766E]">{savedNotice}</span>
              </>
            )}
          </div>
          <h2 className="truncate text-base font-semibold text-[#0F3D4C] sm:text-lg">
            {title || 'Documento sin título'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAttachments((v) => !v)}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
              showAttachments
                ? 'border-[#0F3D4C] bg-[#EFF5F7] text-[#0F3D4C]'
                : 'border-[#D8E2E6] bg-white text-[#334E58] hover:bg-[#F4F7F8]'
            }`}
          >
            <Paperclip className="h-3.5 w-3.5" />
            <span>Adjuntos ({docAttachments.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAI((v) => !v)}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
              showAI
                ? 'border-[#0EA5E9] bg-[#E0F2FE] text-[#0F3D4C]'
                : 'border-[#D8E2E6] bg-white text-[#0F3D4C] hover:bg-[#E0F2FE]/60'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#0284C7]" />
            <span>Asistente IA</span>
          </button>

          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#145B6E] bg-white px-3 py-2 text-xs font-semibold text-[#145B6E] transition-colors hover:bg-[#EFF5F7] disabled:opacity-60"
          >
            <FileDown className="h-3.5 w-3.5" />
            <span>{exporting ? 'Generando...' : 'Exportar Word'}</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0F3D4C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#145B6E]"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Guardar</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[#526770] transition-colors hover:bg-[#F4F7F8] hover:text-[#0F3D4C]"
            aria-label="Cerrar editor"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left/Center Document Sheet */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-4xl space-y-4">
            {/* Document metadata header form */}
            <div className="rounded-xl border border-[#D8E2E6] bg-white p-4 sm:p-5">
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-12">
                <div className="md:col-span-6">
                  <label className="mb-1 block text-xs font-semibold text-[#334E58]">
                    {doc.type === 'NOTA_PEDIDO' ? 'Asunto / Título' : 'Título del documento'}
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD6DC] px-3 py-2 text-sm text-[#142329] focus:border-[#0EA5E9] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-[#334E58]">
                    N.º / Referencia
                  </label>
                  <input
                    type="text"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD6DC] px-3 py-2 font-mono text-sm text-[#142329] focus:border-[#0EA5E9] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-[#334E58]">
                    N.º correlativo
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={number}
                    onChange={(e) => setNumber(Number(e.target.value) || 1)}
                    className="w-full rounded-lg border border-[#CBD6DC] px-3 py-2 font-mono text-sm text-[#142329] tabular-nums focus:border-[#0EA5E9] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-[#334E58]">
                    Fecha ({formatDateES(date)})
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD6DC] px-2.5 py-2 text-sm text-[#142329] focus:border-[#0EA5E9] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20"
                  />
                </div>

                <div className="md:col-span-6">
                  <label className="mb-1 block text-xs font-semibold text-[#334E58]">
                    Lugar
                  </label>
                  <input
                    type="text"
                    value={place}
                    onChange={(e) => setPlace(e.target.value)}
                    placeholder={work.location || 'Lugar de emisión'}
                    className="w-full rounded-lg border border-[#CBD6DC] px-3 py-2 text-sm text-[#142329] focus:border-[#0EA5E9] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20"
                  />
                </div>

                {templates.length > 0 && (
                  <div className="md:col-span-6">
                    <label className="mb-1 block text-xs font-semibold text-[#334E58]">
                      Cargar modelo predeterminado
                    </label>
                    <select
                      value={templateId}
                      onChange={(e) => handleSelectTemplate(e.target.value)}
                      className="w-full rounded-lg border border-[#CBD6DC] bg-white px-3 py-2 text-sm text-[#142329] focus:border-[#0EA5E9] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20"
                    >
                      <option value="">Seleccionar un modelo...</option>
                      {templates.map((tpl) => (
                        <option key={tpl.id} value={tpl.id}>
                          {tpl.code} — {tpl.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>

            {/* Optional inline attachments drawer */}
            {showAttachments && (
              <div className="rounded-xl border border-[#D8E2E6] bg-white p-4 sm:p-5">
                <AttachmentsPanel
                  workId={work.id}
                  documentId={doc.id}
                  attachments={docAttachments}
                  compact
                  onAddAttachment={onAddAttachment}
                  onDeleteAttachment={onDeleteAttachment}
                />
              </div>
            )}

            {/* Rich Text Toolbar + A4-like Sheet */}
            <div className="overflow-hidden rounded-xl border border-[#D8E2E6] bg-white shadow-xs">
              <div className="flex flex-wrap items-center gap-1.5 border-b border-[#D8E2E6] bg-[#F8FAFB] px-3 py-2">
                <select
                  aria-label="Fuente"
                  value={typography.fontFamily}
                  onChange={(e) =>
                    setTypography((prev) => ({...prev, fontFamily: e.target.value}))
                  }
                  className="h-8 rounded-md border border-[#CBD6DC] bg-white px-2 text-xs text-[#142329]"
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Tamaño de fuente"
                  value={typography.fontSizePt}
                  onChange={(e) =>
                    setTypography((prev) => ({...prev, fontSizePt: Number(e.target.value)}))
                  }
                  className="h-8 rounded-md border border-[#CBD6DC] bg-white px-2 text-xs text-[#142329] tabular-nums"
                >
                  {SIZE_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s} pt
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Interlineado"
                  value={typography.lineHeight}
                  onChange={(e) =>
                    setTypography((prev) => ({...prev, lineHeight: Number(e.target.value)}))
                  }
                  className="h-8 rounded-md border border-[#CBD6DC] bg-white px-2 text-xs text-[#142329] tabular-nums"
                  title="Interlineado"
                >
                  {LINE_HEIGHT_OPTIONS.map((lh) => (
                    <option key={lh.value} value={lh.value}>
                      Int. {lh.label}
                    </option>
                  ))}
                </select>

                <span className="mx-1 h-5 w-px bg-[#D8E2E6]" aria-hidden="true" />

                <button type="button" onClick={() => execCmd('bold')} className={toolBtn} title="Negrita">
                  <Bold className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => execCmd('italic')} className={toolBtn} title="Cursiva">
                  <Italic className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => execCmd('underline')} className={toolBtn} title="Subrayado">
                  <Underline className="h-4 w-4" />
                </button>

                <span className="mx-1 h-5 w-px bg-[#D8E2E6]" aria-hidden="true" />

                <button
                  type="button"
                  onClick={() => execCmd('insertUnorderedList')}
                  className={toolBtn}
                  title="Lista con viñetas"
                >
                  <List className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => execCmd('insertOrderedList')}
                  className={toolBtn}
                  title="Lista numerada"
                >
                  <ListOrdered className="h-4 w-4" />
                </button>

                <span className="mx-1 h-5 w-px bg-[#D8E2E6]" aria-hidden="true" />

                <button type="button" onClick={() => execCmd('justifyLeft')} className={toolBtn} title="Alinear a la izquierda">
                  <AlignLeft className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => execCmd('justifyCenter')} className={toolBtn} title="Centrar">
                  <AlignCenter className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => execCmd('justifyRight')} className={toolBtn} title="Alinear a la derecha">
                  <AlignRight className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => execCmd('justifyFull')} className={toolBtn} title="Justificar">
                  <AlignJustify className="h-4 w-4" />
                </button>

                <span className="mx-1 h-5 w-px bg-[#D8E2E6]" aria-hidden="true" />

                <button
                  type="button"
                  onClick={() => execCmd('insertLineBreak')}
                  className={toolBtn}
                  title="Insertar salto de línea"
                >
                  <CornerDownLeft className="h-4 w-4" />
                </button>

                <input
                  ref={imgInputRef}
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={handleInsertImage}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => imgInputRef.current?.click()}
                  className={toolBtn}
                  title="Insertar imagen"
                >
                  <ImagePlus className="h-4 w-4" />
                </button>
              </div>

              {/* Editable area */}
              <div className="p-6 sm:p-10">
                <div
                  ref={editorRef}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={() => {
                    if (editorRef.current) setContentHtml(editorRef.current.innerHTML);
                  }}
                  className="doc-editor-content"
                  style={{
                    fontFamily: typography.fontFamily,
                    fontSize: `${typography.fontSizePt}pt`,
                    lineHeight: typography.lineHeight,
                  }}
                  aria-label="Contenido del documento"
                />
              </div>
            </div>
          </div>
        </div>

        {/* AI Technical Writing Assistant Sidebar */}
        {showAI && (
          <aside className="flex w-full max-w-sm flex-col border-l border-[#D8E2E6] bg-white sm:w-[370px] fixed inset-y-0 right-0 z-10 lg:static">
            <div className="flex items-center justify-between border-b border-[#D8E2E6] bg-[#F8FAFB] px-4 py-3.5">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#0284C7]" />
                <h3 className="text-sm font-semibold text-[#0F3D4C]">
                  Asistente de redacción
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAI(false)}
                className="rounded p-1 text-[#526770] hover:bg-[#E7EEF1]"
                aria-label="Cerrar asistente"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              <p className="text-xs leading-relaxed text-[#526770]">
                Describa la situación ocurrida en obra o los requerimientos técnicos que necesita comunicar. Se redactará un borrador formal con terminología de ingeniería e inspección para que lo revise antes de aplicarlo.
              </p>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334E58]">
                  Instrucción o situación en obra
                </label>
                <textarea
                  rows={5}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Ej.: En la inspección de hoy se verificó una zanja abierta en calle Belgrano al 400 sin vallado perimetral ni balizamiento nocturno. Intimar a la contratista a regularizar en 24 horas."
                  className="w-full rounded-lg border border-[#CBD6DC] px-3 py-2 text-sm text-[#142329] placeholder:text-[#8499A3] focus:border-[#0EA5E9] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20"
                />
              </div>

              <button
                type="button"
                onClick={handleGenerateAI}
                disabled={aiLoading}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F3D4C] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#145B6E] disabled:opacity-60"
              >
                {aiLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Redactando texto técnico...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>Generar borrador formal</span>
                  </>
                )}
              </button>

              {aiError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800">
                  {aiError}
                </div>
              )}

              {aiDraftHtml && (
                <div className="space-y-3 border-t border-[#E7EEF1] pt-4">
                  <div className="text-xs font-semibold text-[#0F3D4C]">
                    Vista previa del borrador sugerido
                  </div>
                  <div
                    className="max-h-72 overflow-y-auto rounded-lg border border-[#D8E2E6] bg-[#F8FAFB] p-3 text-xs leading-relaxed text-[#142329] [&_p]:mb-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
                    dangerouslySetInnerHTML={{__html: aiDraftHtml}}
                  />
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={handleAppendAIDraft}
                      className="w-full rounded-lg bg-[#145B6E] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0F3D4C]"
                    >
                      Insertar al final del documento
                    </button>
                    <button
                      type="button"
                      onClick={handleReplaceWithAIDraft}
                      className="w-full rounded-lg border border-[#D8E2E6] bg-white px-3 py-2 text-xs font-medium text-[#334E58] transition-colors hover:bg-[#F4F7F8]"
                    >
                      Reemplazar texto actual
                    </button>
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Confirm before replacing existing document text */}
      <ConfirmDialog
        open={Boolean(pendingReplace)}
        title={pendingReplace?.title || ''}
        description={pendingReplace?.description || ''}
        confirmLabel="Sí, reemplazar texto"
        cancelLabel="Conservar actual"
        onCancel={() => setPendingReplace(null)}
        onConfirm={() => {
          if (pendingReplace) {
            if (pendingReplace.newTemplateId) setTemplateId(pendingReplace.newTemplateId);
            if (pendingReplace.newTitle) setTitle(pendingReplace.newTitle);
            if (pendingReplace.newPlace) setPlace(pendingReplace.newPlace);
            applyHtmlToEditor(pendingReplace.newHtml);
            setAiDraftHtml('');
          }
          setPendingReplace(null);
        }}
      />
    </div>
  );
}
