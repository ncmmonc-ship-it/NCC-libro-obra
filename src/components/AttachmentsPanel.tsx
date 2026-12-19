import {useEffect, useRef, useState} from 'react';
import {
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Paperclip,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {AttachmentFormat, AttachmentRecord, DocRecord} from '../types/domain';
import {formatDateES, formatFileSize, generateId} from '../utils/format';

interface AttachmentsPanelProps {
  workId: string;
  documentId?: string;
  attachments: AttachmentRecord[];
  documents?: DocRecord[];
  compact?: boolean;
  onAddAttachment: (att: AttachmentRecord) => Promise<void> | void;
  onDeleteAttachment: (att: AttachmentRecord) => void;
}

const ALLOWED_EXTENSIONS: Record<string, {format: AttachmentFormat; mime: string}> = {
  pdf: {format: 'pdf', mime: 'application/pdf'},
  docx: {
    format: 'docx',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
  xlsx: {
    format: 'xlsx',
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  },
  jpg: {format: 'jpg', mime: 'image/jpeg'},
  jpeg: {format: 'jpg', mime: 'image/jpeg'},
  png: {format: 'png', mime: 'image/png'},
};

function formatIcon(format: AttachmentFormat) {
  switch (format) {
    case 'jpg':
    case 'png':
      return <ImageIcon className="h-4 w-4 text-[#0EA5E9]" />;
    case 'xlsx':
      return <FileSpreadsheet className="h-4 w-4 text-[#0F766E]" />;
    case 'pdf':
      return <FileText className="h-4 w-4 text-red-700" />;
    default:
      return <FileText className="h-4 w-4 text-[#145B6E]" />;
  }
}

export function AttachmentsPanel({
  workId,
  documentId,
  attachments,
  documents,
  compact = false,
  onAddAttachment,
  onDeleteAttachment,
}: AttachmentsPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [previewItem, setPreviewItem] = useState<{
    att: AttachmentRecord;
    url: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (previewItem?.url) {
        URL.revokeObjectURL(previewItem.url);
      }
    };
  }, [previewItem]);

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    for (const file of files) {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const spec = ALLOWED_EXTENSIONS[ext];
      if (!spec) {
        setError(
          `El archivo "${file.name}" no tiene un formato permitido. Formatos admitidos: PDF, DOCX, XLSX, JPG, PNG.`,
        );
        continue;
      }
      if (file.size > 25 * 1024 * 1024) {
        setError(`El archivo "${file.name}" supera el límite recomendado de 25 MB.`);
        continue;
      }
      const record: AttachmentRecord = {
        id: generateId(),
        workId,
        documentId,
        fileName: file.name,
        mimeType: file.type || spec.mime,
        format: spec.format,
        sizeBytes: file.size,
        blob: file,
        uploadedAt: new Date().toISOString(),
      };
      await onAddAttachment(record);
    }

    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDownload = (att: AttachmentRecord) => {
    const url = URL.createObjectURL(att.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = att.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const handlePreview = (att: AttachmentRecord) => {
    if (previewItem?.url) {
      URL.revokeObjectURL(previewItem.url);
    }
    const url = URL.createObjectURL(att.blob);
    setPreviewItem({att, url});
  };

  const docMap = new Map((documents || []).map((d) => [d.id, d]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-semibold text-[#0F3D4C]">
            {compact ? 'Archivos adjuntos del registro' : 'Repositorio de archivos adjuntos'}
          </h4>
          <p className="text-xs text-[#526770]">
            Formatos admitidos: PDF, DOCX, XLSX, JPG y PNG (guardados localmente en este dispositivo).
          </p>
        </div>

        <div>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.docx,.xlsx,.jpg,.jpeg,.png"
            onChange={handleFilesSelected}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-[#0F3D4C] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F3D4C] transition-colors hover:bg-[#EFF5F7]"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Adjuntar archivo</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
          {error}
        </div>
      )}

      {attachments.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD6DC] bg-[#F8FAFB] px-4 py-8 text-center">
          <Paperclip className="h-6 w-6 text-[#7A8F99]" />
          <p className="mt-2 text-xs text-[#526770]">
            No hay archivos adjuntos todavía.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#D8E2E6] bg-white">
          <table className="w-full min-w-[520px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#D8E2E6] bg-[#F8FAFB] font-semibold text-[#334E58]">
                <th className="px-3.5 py-2.5">Archivo</th>
                {!compact && <th className="px-3.5 py-2.5">Vinculado a</th>}
                <th className="px-3.5 py-2.5">Tipo</th>
                <th className="px-3.5 py-2.5 text-right">Tamaño</th>
                <th className="px-3.5 py-2.5">Fecha</th>
                <th className="px-3.5 py-2.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFF4F6]">
              {attachments.map((att) => {
                const linkedDoc = att.documentId ? docMap.get(att.documentId) : undefined;
                const canPreview =
                  att.format === 'jpg' || att.format === 'png' || att.format === 'pdf';
                return (
                  <tr key={att.id} className="hover:bg-[#F8FAFB]">
                    <td className="px-3.5 py-2.5">
                      <div className="flex items-center gap-2 font-medium text-[#142329]">
                        {formatIcon(att.format)}
                        <span className="max-w-[240px] truncate" title={att.fileName}>
                          {att.fileName}
                        </span>
                      </div>
                    </td>
                    {!compact && (
                      <td className="px-3.5 py-2.5 text-[#526770]">
                        {linkedDoc ? `${linkedDoc.reference} — ${linkedDoc.title}` : 'Archivo general de obra'}
                      </td>
                    )}
                    <td className="px-3.5 py-2.5 font-mono uppercase text-[#526770]">
                      {att.format}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-right font-mono text-[#526770] tabular-nums">
                      {formatFileSize(att.sizeBytes)}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-[#526770] tabular-nums">
                      {formatDateES(att.uploadedAt)}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        {canPreview && (
                          <button
                            type="button"
                            onClick={() => handlePreview(att)}
                            className="rounded p-1.5 text-[#526770] hover:bg-[#EFF4F6] hover:text-[#0F3D4C]"
                            title="Visualizar"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDownload(att)}
                          className="rounded p-1.5 text-[#526770] hover:bg-[#EFF4F6] hover:text-[#0F3D4C]"
                          title="Descargar"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteAttachment(att)}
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

      {/* Preview Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0F3D4C]/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#D8E2E6] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#D8E2E6] px-5 py-3">
              <div className="min-w-0">
                <h4 className="truncate text-sm font-semibold text-[#0F3D4C]">
                  {previewItem.att.fileName}
                </h4>
                <p className="text-xs text-[#526770]">
                  {previewItem.att.format.toUpperCase()} · {formatFileSize(previewItem.att.sizeBytes)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownload(previewItem.att)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F3D4C] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#145B6E]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Descargar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(previewItem.url);
                    setPreviewItem(null);
                  }}
                  className="rounded-lg p-1.5 text-[#526770] hover:bg-[#F4F7F8]"
                  aria-label="Cerrar vista previa"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="flex flex-1 items-center justify-center overflow-auto bg-[#F4F7F8] p-4">
              {previewItem.att.format === 'pdf' ? (
                <iframe
                  src={previewItem.url}
                  title={previewItem.att.fileName}
                  className="h-[72vh] w-full rounded-lg border border-[#D8E2E6] bg-white"
                />
              ) : (
                <img
                  src={previewItem.url}
                  alt={previewItem.att.fileName}
                  className="max-h-[72vh] max-w-full rounded-lg border border-[#D8E2E6] object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
