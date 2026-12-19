import {useRef, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import type {CatalogData} from '../types/domain';
import {
  type CatalogImportPreview,
  exportCatalogToExcel,
  parseCatalogExcelFile,
} from '../services/excelCatalog';
import {formatDateES} from '../utils/format';

interface CatalogExcelViewProps {
  catalog: CatalogData;
  onReplaceCatalog: (newCatalog: CatalogData) => Promise<void> | void;
}

type CatalogTab = 'actas' | 'ordenes' | 'comitentes' | 'contratistas' | 'representantes';

export function CatalogExcelView({catalog, onReplaceCatalog}: CatalogExcelViewProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState<CatalogTab>('actas');
  const [preview, setPreview] = useState<CatalogImportPreview | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [importing, setImporting] = useState(false);

  const handleDownload = () => {
    exportCatalogToExcel(catalog);
    setSuccess('Se descargó el archivo Excel del catálogo con las 5 hojas.');
    setTimeout(() => setSuccess(''), 3500);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setSuccess('');
    setImporting(true);
    try {
      const parsed = await parseCatalogExcelFile(file, catalog);
      setPreview(parsed);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? `No se pudo leer el archivo Excel: ${err.message}`
          : 'El archivo seleccionado no es un Excel (.xlsx) válido.',
      );
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleConfirmImport = async () => {
    if (!preview) return;
    await onReplaceCatalog(preview.catalog);
    setPreview(null);
    setSuccess(
      'Catálogo actualizado correctamente. Las obras y documentos existentes no fueron modificados.',
    );
  };

  const tabs: Array<{id: CatalogTab; label: string; count: number}> = [
    {id: 'actas', label: 'Modelos de Actas', count: catalog.actTemplates.length},
    {id: 'ordenes', label: 'Órdenes de Servicio', count: catalog.orderTemplates.length},
    {id: 'comitentes', label: 'Comitentes', count: catalog.clients.length},
    {id: 'contratistas', label: 'Contratistas', count: catalog.contractors.length},
    {id: 'representantes', label: 'Representantes Técnicos', count: catalog.technicalReps.length},
  ];

  return (
    <div className="space-y-6">
      {/* Header panel */}
      <div className="rounded-xl border border-[#D8E2E6] bg-white p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <h1 className="text-xl font-bold text-[#0F3D4C] sm:text-2xl">
              EXCEL DEL CATÁLOGO
            </h1>
            <p className="mt-1.5 text-sm text-[#526770]">
              Administre los modelos de actas, órdenes de servicio, comitentes, contratistas y representantes técnicos desde un único archivo Excel (.xlsx). Las obras y registros existentes se mantienen intactos al actualizar los catálogos.
            </p>
            <p className="mt-2 text-xs text-[#647982]">
              Última actualización del catálogo:{' '}
              <span className="font-mono tabular-nums">{formatDateES(catalog.updatedAt)}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-[#0F3D4C] bg-white px-4 py-2.5 text-sm font-medium text-[#0F3D4C] transition-colors hover:bg-[#EFF5F7]"
            >
              <Download className="h-4 w-4" />
              <span>Descargar Excel</span>
            </button>

            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={importing}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#0F3D4C] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#145B6E] disabled:opacity-60"
            >
              <Upload className="h-4 w-4" />
              <span>{importing ? 'Leyendo archivo...' : 'Subir Excel actualizado'}</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs text-teal-900">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}
      </div>

      {/* Preview before confirming replacement */}
      {preview && (
        <section className="rounded-xl border border-[#0EA5E9] bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-[#0F3D4C]">
                Vista previa de cambios antes de aplicar
              </h2>
              <p className="mt-1 text-xs text-[#526770]">
                Revise las diferencias detectadas entre el catálogo actual y el archivo subido. Ninguna obra ni documento existente será modificado.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="whitespace-nowrap rounded-lg border border-[#D8E2E6] bg-white px-4 py-2 text-xs font-medium text-[#334E58] hover:bg-[#F4F7F8]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                className="whitespace-nowrap rounded-lg bg-[#0F3D4C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#145B6E]"
              >
                Confirmar y actualizar catálogos
              </button>
            </div>
          </div>

          {preview.warnings.length > 0 && (
            <div className="mt-4 space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              {preview.warnings.map((w, i) => (
                <div key={i}>• {w}</div>
              ))}
            </div>
          )}

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {preview.diffs.map((d) => {
              const hasChanges = d.added.length || d.updated.length || d.removed.length;
              return (
                <div
                  key={d.sheetName}
                  className="rounded-lg border border-[#D8E2E6] bg-[#F8FAFB] p-4 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#0F3D4C]">{d.label}</span>
                    <span className="font-mono text-[#526770] tabular-nums">
                      {d.currentCount} → {d.incomingCount}
                    </span>
                  </div>
                  {!hasChanges ? (
                    <p className="mt-2 text-[#647982]">Sin cambios detectados.</p>
                  ) : (
                    <div className="mt-2 space-y-1.5">
                      {d.added.length > 0 && (
                        <div className="text-[#0F766E]">
                          <strong>+{d.added.length} nuevos:</strong>{' '}
                          {d.added.slice(0, 3).join(', ')}
                          {d.added.length > 3 ? ` y ${d.added.length - 3} más` : ''}
                        </div>
                      )}
                      {d.updated.length > 0 && (
                        <div className="text-[#0369A1]">
                          <strong>{d.updated.length} modificados:</strong>{' '}
                          {d.updated.slice(0, 3).join(', ')}
                          {d.updated.length > 3 ? ` y ${d.updated.length - 3} más` : ''}
                        </div>
                      )}
                      {d.removed.length > 0 && (
                        <div className="text-red-700">
                          <strong>-{d.removed.length} eliminados:</strong>{' '}
                          {d.removed.slice(0, 3).join(', ')}
                          {d.removed.length > 3 ? ` y ${d.removed.length - 3} más` : ''}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Current catalog browser */}
      <div className="rounded-xl border border-[#D8E2E6] bg-white">
        <div className="flex items-center gap-1 overflow-x-auto border-b border-[#D8E2E6] px-4 py-3">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors shrink-0 ${
                activeTab === tab.id
                  ? 'bg-[#0F3D4C] text-white'
                  : 'text-[#526770] hover:bg-[#EFF5F7] hover:text-[#0F3D4C]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  activeTab === tab.id ? 'text-[#BAE6FD]' : 'text-[#7A8F99]'
                }`}
              >
                ({tab.count})
              </span>
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          {(activeTab === 'actas' || activeTab === 'ordenes') && (
            <table className="w-full min-w-[600px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#EFF4F6] bg-[#F8FAFB] font-semibold text-[#334E58]">
                  <th className="px-4 py-3">Código</th>
                  <th className="px-4 py-3">Título del modelo</th>
                  <th className="px-4 py-3">Lugar predeterminado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFF4F6]">
                {(activeTab === 'actas' ? catalog.actTemplates : catalog.orderTemplates).map(
                  (t) => (
                    <tr key={t.id} className="hover:bg-[#F8FAFB]">
                      <td className="whitespace-nowrap px-4 py-3 font-mono font-medium text-[#145B6E]">
                        {t.code}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#0F3D4C]">{t.title}</td>
                      <td className="px-4 py-3 text-[#526770]">{t.defaultPlace || '—'}</td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          )}

          {(activeTab === 'comitentes' ||
            activeTab === 'contratistas' ||
            activeTab === 'representantes') && (
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#EFF4F6] bg-[#F8FAFB] font-semibold text-[#334E58]">
                  <th className="px-4 py-3">Nombre / Razón social</th>
                  <th className="px-4 py-3">CUIT / Matrícula</th>
                  <th className="px-4 py-3">Correo</th>
                  <th className="px-4 py-3">Teléfono</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFF4F6]">
                {(activeTab === 'comitentes'
                  ? catalog.clients
                  : activeTab === 'contratistas'
                    ? catalog.contractors
                    : catalog.technicalReps
                ).map((ent) => (
                  <tr key={ent.id} className="hover:bg-[#F8FAFB]">
                    <td className="px-4 py-3 font-medium text-[#0F3D4C]">
                      {ent.name}
                      {ent.address && (
                        <div className="mt-0.5 font-normal text-[#647982]">{ent.address}</div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[#334E58]">
                      {[ent.taxId, ent.registration].filter(Boolean).join(' · ') || '—'}
                    </td>
                    <td className="px-4 py-3 text-[#145B6E]">{ent.email || '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[#334E58] tabular-nums">
                      {ent.phone || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="flex items-center gap-2 border-t border-[#EFF4F6] bg-[#F8FAFB] px-4 py-3 text-xs text-[#526770]">
          <FileSpreadsheet className="h-4 w-4 shrink-0 text-[#145B6E]" />
          <span>
            Variables automáticas admitidas en los modelos de texto:{' '}
            <span className="font-mono text-[11px] text-[#0F3D4C]">
              {'{{OBRA_NOMBRE}}'}, {'{{OBRA_CODIGO}}'}, {'{{CONTRATISTA}}'}, {'{{COMITENTE}}'}, {'{{INSPECTOR}}'}, {'{{REPRESENTANTE_TECNICO}}'}, {'{{FECHA_LARGA}}'}, {'{{MONTO_OBRA}}'}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
