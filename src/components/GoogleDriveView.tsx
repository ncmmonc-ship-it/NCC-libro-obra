import {useEffect, useState} from 'react';
import {
  Cloud,
  CloudDownload,
  CloudUpload,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type {User} from 'firebase/auth';
import {
  type DriveFileItem,
  downloadDriveFileBlob,
  listAllAppFiles,
} from '../services/driveService';
import {formatDateES, formatFileSize} from '../utils/format';

interface GoogleDriveViewProps {
  user: User;
  token: string;
  rootFolderId: string | null;
  rootFolderUrl?: string;
  lastSyncAt: string | null;
  hasRemoteSnapshot: boolean;
  syncing: boolean;
  onSyncSaveRequest: () => void;
  onSyncRestoreRequest: () => void;
  onUploadCatalogExcel: () => Promise<void> | void;
  onSaveBackupSnapshot: () => Promise<void> | void;
  onDeleteDriveFileRequest: (file: DriveFileItem) => void;
  onAuthError: () => void;
  refreshTrigger: number;
}

function fileIcon(mimeType: string, name: string) {
  const lower = name.toLowerCase();
  if (mimeType.includes('image') || lower.endsWith('.jpg') || lower.endsWith('.png')) {
    return <ImageIcon className="h-4 w-4 text-[#0EA5E9]" />;
  }
  if (mimeType.includes('spreadsheet') || lower.endsWith('.xlsx')) {
    return <FileSpreadsheet className="h-4 w-4 text-[#0F766E]" />;
  }
  if (lower.endsWith('.json')) {
    return <Cloud className="h-4 w-4 text-[#145B6E]" />;
  }
  return <FileText className="h-4 w-4 text-[#145B6E]" />;
}

export function GoogleDriveView({
  user,
  token,
  rootFolderId,
  rootFolderUrl,
  lastSyncAt,
  hasRemoteSnapshot,
  syncing,
  onSyncSaveRequest,
  onSyncRestoreRequest,
  onUploadCatalogExcel,
  onSaveBackupSnapshot,
  onDeleteDriveFileRequest,
  onAuthError,
  refreshTrigger,
}: GoogleDriveViewProps) {
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const loadFiles = async () => {
    if (!rootFolderId) return;
    setLoading(true);
    setError('');
    try {
      const list = await listAllAppFiles(token, rootFolderId);
      setFiles(list);
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'DriveAuthError') {
        onAuthError();
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo obtener la lista de archivos desde Google Drive.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFiles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rootFolderId, refreshTrigger]);

  const handleDownloadFile = async (file: DriveFileItem) => {
    try {
      const blob = await downloadDriveFileBlob(token, file.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'DriveAuthError') {
        onAuthError();
        return;
      }
      setError('No se pudo descargar el archivo desde Google Drive.');
    }
  };

  const runAction = async (key: string, fn: () => Promise<void> | void) => {
    setBusyAction(key);
    try {
      await fn();
      await loadFiles();
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'DriveAuthError') {
        onAuthError();
        return;
      }
      setError(
        err instanceof Error ? err.message : 'No se pudo completar la operación en Google Drive.',
      );
    } finally {
      setBusyAction(null);
    }
  };

  const filtered = files.filter((f) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      f.name.toLowerCase().includes(q) ||
      (f.folderPath || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-xl border border-[#D8E2E6] bg-white p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-xl font-bold text-[#0F3D4C] sm:text-2xl">
              Mi Google Drive
            </h1>
            <p className="mt-1.5 text-sm text-[#526770]">
              Cuenta conectada: <strong className="text-[#0F3D4C]">{user.email}</strong>
              {lastSyncAt ? (
                <>
                  {' '}· Última sincronización:{' '}
                  <span className="font-mono text-xs tabular-nums">
                    {formatDateES(lastSyncAt)}
                  </span>
                </>
              ) : null}
            </p>
            <p className="mt-1 text-xs text-[#647982]">
              Todos los documentos se guardan de manera privada dentro de la carpeta <span className="font-mono text-[#0F3D4C]">LIBRO DE OBRA</span> de tu propia cuenta de Google Drive.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {rootFolderUrl && (
              <a
                href={rootFolderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#CBD6DC] bg-white px-3.5 py-2 text-xs font-medium text-[#0F3D4C] transition-colors hover:bg-[#EFF5F7]"
              >
                <FolderOpen className="h-3.5 w-3.5 text-[#145B6E]" />
                <span>Abrir carpeta en Drive</span>
                <ExternalLink className="h-3 w-3 text-[#647982]" />
              </a>
            )}
            <button
              type="button"
              onClick={onSyncSaveRequest}
              disabled={syncing || !rootFolderId}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0F3D4C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#145B6E] disabled:opacity-60"
            >
              {syncing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CloudUpload className="h-3.5 w-3.5" />
              )}
              <span>Guardar datos en Drive</span>
            </button>
          </div>
        </div>

        {/* Quick Drive Actions */}
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#EFF4F6] pt-4">
          <button
            type="button"
            onClick={onSyncRestoreRequest}
            disabled={!hasRemoteSnapshot || syncing}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#CBD6DC] bg-[#F8FAFB] px-3 py-1.5 text-xs font-medium text-[#0F3D4C] transition-colors hover:bg-[#EFF5F7] disabled:opacity-50"
          >
            <CloudDownload className="h-3.5 w-3.5 text-[#145B6E]" />
            <span>Cargar datos desde Drive</span>
          </button>

          <button
            type="button"
            onClick={() => runAction('excel', onUploadCatalogExcel)}
            disabled={busyAction !== null || !rootFolderId}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#CBD6DC] bg-[#F8FAFB] px-3 py-1.5 text-xs font-medium text-[#0F3D4C] transition-colors hover:bg-[#EFF5F7] disabled:opacity-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#0F766E]" />
            <span>
              {busyAction === 'excel' ? 'Subiendo...' : 'Guardar Excel del catálogo en Drive'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => runAction('backup', onSaveBackupSnapshot)}
            disabled={busyAction !== null || !rootFolderId}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#CBD6DC] bg-[#F8FAFB] px-3 py-1.5 text-xs font-medium text-[#0F3D4C] transition-colors hover:bg-[#EFF5F7] disabled:opacity-50"
          >
            <Cloud className="h-3.5 w-3.5 text-[#145B6E]" />
            <span>
              {busyAction === 'backup' ? 'Creando respaldo...' : 'Crear respaldo histórico'}
            </span>
          </button>

          <button
            type="button"
            onClick={loadFiles}
            disabled={loading || !rootFolderId}
            className="ml-auto inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium text-[#145B6E] transition-colors hover:bg-[#EFF5F7]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualizar lista</span>
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
            {error}
          </div>
        )}
      </div>

      {/* Real Drive Files Listing */}
      <div className="rounded-xl border border-[#D8E2E6] bg-white">
        <div className="flex flex-col gap-3 border-b border-[#D8E2E6] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#0F3D4C]">
              Archivos almacenados en tu unidad ({files.length})
            </h2>
            <p className="text-xs text-[#647982]">
              Documentos Word, portadas A4, adjuntos, catálogos Excel y respaldos creados desde LIBRO DE OBRA.
            </p>
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar archivos o carpetas..."
            className="w-full rounded-lg border border-[#CBD6DC] bg-[#F8FAFB] px-3 py-1.5 text-xs text-[#142329] focus:border-[#0EA5E9] focus:bg-white focus:outline-none sm:max-w-xs"
          />
        </div>

        {loading ? (
          <div className="space-y-2 p-5">
            <div className="h-10 animate-pulse rounded-lg bg-[#EFF4F6]" />
            <div className="h-10 animate-pulse rounded-lg bg-[#EFF4F6]" />
            <div className="h-10 animate-pulse rounded-lg bg-[#EFF4F6]" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <Cloud className="h-8 w-8 text-[#7A8F99]" />
            <h3 className="mt-2.5 text-sm font-semibold text-[#0F3D4C]">
              {files.length === 0
                ? 'Aún no hay archivos en tu carpeta LIBRO DE OBRA'
                : 'No hay archivos que coincidan con la búsqueda'}
            </h3>
            <p className="mt-1 max-w-md text-xs text-[#526770]">
              Al exportar documentos Word, generar portadas, subir adjuntos o guardar tus datos en Drive, aparecerán organizados automáticamente aquí.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#EFF4F6] bg-[#F8FAFB] font-semibold text-[#334E58]">
                  <th className="px-4 py-3">Archivo</th>
                  <th className="px-4 py-3">Carpeta</th>
                  <th className="px-4 py-3 text-right">Tamaño</th>
                  <th className="px-4 py-3">Modificado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFF4F6]">
                {filtered.map((f) => (
                  <tr key={f.id} className="hover:bg-[#F8FAFB]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 font-medium text-[#142329]">
                        {fileIcon(f.mimeType, f.name)}
                        <span className="max-w-[280px] truncate" title={f.name}>
                          {f.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#526770]">
                      <span className="max-w-[240px] truncate block" title={f.folderPath}>
                        {f.folderPath}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-[#526770] tabular-nums">
                      {f.size ? formatFileSize(Number(f.size)) : '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[#526770] tabular-nums">
                      {formatDateES(f.modifiedTime)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {f.webViewLink && (
                          <a
                            href={f.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded p-1.5 text-[#145B6E] hover:bg-[#E0F2FE]/60"
                            title="Abrir en Google Drive"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDownloadFile(f)}
                          className="rounded p-1.5 text-[#526770] hover:bg-[#EFF4F6] hover:text-[#0F3D4C]"
                          title="Descargar"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteDriveFileRequest(f)}
                          className="rounded p-1.5 text-[#526770] hover:bg-red-50 hover:text-red-700"
                          title="Eliminar de Google Drive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
