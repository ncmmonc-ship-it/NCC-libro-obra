import {useRef, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  HardDrive,
  Monitor,
  MonitorSmartphone,
  RefreshCw,
  Save,
  Smartphone,
  Upload,
} from 'lucide-react';
import type {BackupPayload, InstitutionalSettings} from '../types/domain';
import {APP_VERSION} from '../config/appVersion';
import {exportBackupPayload} from '../db/indexedDb';
import {formatDateTimeES} from '../utils/format';
import {ConfirmDialog} from './ConfirmDialog';
import {PWAInstallButton} from './PWAInstallButton';

export type SyncStatusState = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

interface BackupSettingsViewProps {
  settings: InstitutionalSettings;
  stats: {works: number; documents: number; attachments: number};
  userEmail?: string | null;
  syncStatus?: SyncStatusState;
  lastSyncAt?: string | null;
  onManualSync?: () => Promise<void> | void;
  onSaveSettings: (settings: InstitutionalSettings) => Promise<void> | void;
  onRestoreBackup: (payload: BackupPayload) => Promise<void> | void;
}

export function BackupSettingsView({
  settings,
  stats,
  userEmail,
  syncStatus = 'idle',
  lastSyncAt,
  onManualSync,
  onSaveSettings,
  onRestoreBackup,
}: BackupSettingsViewProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [orgName, setOrgName] = useState(settings.organizationName);
  const [deptName, setDeptName] = useState(settings.departmentName);
  const [cityDefault, setCityDefault] = useState(settings.cityDefault);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<BackupPayload | null>(null);
  const [appUrl, setAppUrl] = useState(() => {
    if (typeof window !== 'undefined' && !window.location.host.includes('ais-dev-')) {
      return window.location.origin;
    }
    return 'https://ais-pre-ukpfqcpao6gpagt4b4ehyv-162950379372.us-east1.run.app';
  });

  const downloadTextFile = (content: string, filename: string, mime = 'text/plain;charset=utf-8') => {
    const blob = new Blob([content], {type: mime});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const handleDownloadWindowsPortable = () => {
    const cleanUrl = appUrl.trim() || 'https://ais-pre-ukpfqcpao6gpagt4b4ehyv-162950379372.us-east1.run.app';
    const batLines = [
      '@echo off',
      `title LIBRO DE OBRA v${APP_VERSION} - Portable`,
      `set "APP_URL=${cleanUrl}"`,
      '',
      'if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" (',
      '  start "" "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" --app="%APP_URL%"',
      '  exit /b 0',
      ')',
      'if exist "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" (',
      '  start "" "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" --app="%APP_URL%"',
      '  exit /b 0',
      ')',
      'if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" (',
      '  start "" "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" --app="%APP_URL%"',
      '  exit /b 0',
      ')',
      'if exist "%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe" (',
      '  start "" "%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe" --app="%APP_URL%"',
      '  exit /b 0',
      ')',
      'start "" "%APP_URL%"',
      '',
    ];
    downloadTextFile(
      batLines.join('\r\n'),
      `LIBRO_DE_OBRA_Portable_v${APP_VERSION}.bat`,
      'application/x-bat;charset=utf-8',
    );
    setNotice(`Lanzador portable v${APP_VERSION} para Windows descargado. Haz doble clic para ejecutarlo sin instalar.`);
    setTimeout(() => setNotice(''), 4200);
  };

  const handleDownloadApkGuide = () => {
    const cleanUrl = appUrl.trim() || 'https://ais-pre-ukpfqcpao6gpagt4b4ehyv-162950379372.us-east1.run.app';
    const guide = [
      `GUÍA PARA GENERAR APK (ANDROID) Y EJECUTABLE PORTABLE (.EXE WINDOWS) — v${APP_VERSION}`,
      '============================================================================',
      '',
      `URL publicada de LIBRO DE OBRA: ${cleanUrl}`,
      '',
      'ACTUALIZACIONES REMOTAS (CUENTA MAESTRA)',
      '----------------------------------------',
      'Tanto el .APK como el ejecutable portable (.bat o .exe) cargan la URL publicada,',
      'por lo que al publicar cambios y avisar desde el Panel administrador (cuenta',
      'maestra), todos los dispositivos instalados reciben la actualizacion sin tener',
      'que reinstalar cada vez. Solo necesitas regenerar los archivos si cambias el',
      'nombre, el icono o la URL base.',
      '',
      '1) GENERAR ARCHIVO .APK PARA ANDROID (sin instalar Android Studio)',
      '------------------------------------------------------------------',
      'a. Abre https://www.pwabuilder.com en tu navegador.',
      `b. Pega esta URL: ${cleanUrl}`,
      'c. Pulsa "Start", luego en Android elige "Package for stores".',
      'd. Descarga el paquete ZIP que contiene el archivo .apk listo para instalar.',
      '   (Usa Trusted Web Activity / Chrome, por lo que el inicio de sesion con Google',
      '    y la sincronizacion con Google Drive funcionan de forma nativa.)',
      '',
      '2) EJECUTAR PORTABLE EN PC WINDOWS (sin instalacion)',
      '----------------------------------------------------',
      `Opcion A (inmediata): usa el archivo LIBRO_DE_OBRA_Portable_v${APP_VERSION}.bat descargado.`,
      '   Copialo al Escritorio o a un pendrive y haz doble clic. Abre la aplicacion',
      '   en una ventana independiente de escritorio sin instalar nada.',
      '',
      'Opcion B (archivo LIBRO_DE_OBRA_Portable.exe unico):',
      '   En una PC con Node.js instalado, entra a la carpeta packaging/windows-portable',
      '   del proyecto y ejecuta:',
      '     npm install',
      '     npm run dist:portable',
      '   El ejecutable unico quedara en packaging/windows-portable/dist/LIBRO_DE_OBRA_Portable.exe',
      '',
      '3) VINCULACION ENTRE PC WINDOWS Y ANDROID',
      '-----------------------------------------',
      'Inicia sesion en ambos equipos con la misma cuenta Google. Todos los datos,',
      'actas, ordenes, notas, fotos y apuntes con lapiz optico se actualizan',
      'automaticamente mediante datos_libro_obra.json en tu Google Drive.',
      '',
    ].join('\r\n');
    downloadTextFile(guide, `GUIA_APK_Y_WINDOWS_PORTABLE_v${APP_VERSION}.txt`);
    setNotice(`Guía v${APP_VERSION} para APK y .EXE portable descargada.`);
    setTimeout(() => setNotice(''), 3800);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(appUrl.trim());
      setNotice('URL publicada copiada al portapapeles.');
      setTimeout(() => setNotice(''), 2800);
    } catch {
      setError('No se pudo copiar la URL automáticamente.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveSettings({
      ...settings,
      organizationName: orgName.trim() || settings.organizationName,
      departmentName: deptName.trim() || settings.departmentName,
      cityDefault: cityDefault.trim() || settings.cityDefault,
    });
    setNotice('Datos institucionales actualizados para los próximos documentos Word.');
    setTimeout(() => setNotice(''), 3200);
  };

  const handleExportBackup = async () => {
    setError('');
    setExporting(true);
    try {
      const payload = await exportBackupPayload();
      const json = JSON.stringify(payload);
      const blob = new Blob([json], {type: 'application/json'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `RESPALDO_LIBRO_DE_OBRA_${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      setNotice('Copia de seguridad completa descargada correctamente.');
    } catch {
      setError('No se pudo generar la copia de seguridad.');
    } finally {
      setExporting(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const text = await file.text();
      const payload = JSON.parse(text) as BackupPayload;
      if (!payload || payload.app !== 'LIBRO DE OBRA' || !Array.isArray(payload.works)) {
        setError('El archivo seleccionado no es una copia de seguridad válida de LIBRO DE OBRA.');
        return;
      }
      setPendingRestore(payload);
    } catch {
      setError('No se pudo interpretar el archivo JSON de respaldo.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const syncLabel =
    syncStatus === 'syncing'
      ? 'Sincronizando con Google Drive...'
      : syncStatus === 'synced'
        ? 'Vinculado y actualizado con Google Drive'
        : syncStatus === 'offline'
          ? 'Sin conexión — pendiente de sincronizar'
          : syncStatus === 'error'
            ? 'Error al sincronizar — reintenta manualmente'
            : 'Sincronización automática activa';

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#D8E2E6] bg-white p-6">
        <h1 className="text-xl font-bold text-[#0F3D4C] sm:text-2xl">
          Vinculación, respaldos y configuración
        </h1>
        <p className="mt-1.5 text-sm text-[#526770]">
          Los datos se guardan en este dispositivo (IndexedDB) y se sincronizan automáticamente con tu carpeta privada <span className="font-medium text-[#0F3D4C]">LIBRO DE OBRA</span> en Google Drive.
        </p>

        {notice && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs text-teal-900">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Windows PC & Android Linking Card */}
      <section className="rounded-xl border border-[#D8E2E6] bg-white p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <MonitorSmartphone className="h-5 w-5 shrink-0 text-[#145B6E]" />
              <h2 className="text-base font-semibold text-[#0F3D4C]">
                Vinculación PC Windows y Android (APK) — v{APP_VERSION}
              </h2>
            </div>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#526770]">
              Instala la aplicación en tu computadora con Windows y en tu celular Android, e inicia sesión en ambos con la misma cuenta Google
              {userEmail ? (
                <>
                  {' '}
                  (<span className="font-medium text-[#0F3D4C]">{userEmail}</span>)
                </>
              ) : null}
              . Todo lo que crees, edites o fotografíes en un equipo se fusiona y actualiza automáticamente en el otro mediante{' '}
              <span className="font-mono text-xs text-[#0F3D4C]">datos_libro_obra.json</span> en tu Google Drive.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {onManualSync && (
              <button
                type="button"
                onClick={onManualSync}
                disabled={syncStatus === 'syncing'}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-[#0F3D4C] bg-white px-4 py-2 text-sm font-medium text-[#0F3D4C] transition-colors hover:bg-[#EFF5F7] disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-4 w-4 shrink-0 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                />
                <span>Sincronizar ahora</span>
              </button>
            )}
            <PWAInstallButton variant="panel" showGuideWhenUnavailable />
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-1 gap-4 border-t border-[#EFF4F6] pt-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-[#647982]">Estado de vinculación</dt>
            <dd className="mt-0.5 font-medium text-[#0F3D4C]">{syncLabel}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#647982]">Última sincronización</dt>
            <dd className="mt-0.5 font-mono text-xs font-medium text-[#0F3D4C] tabular-nums">
              {lastSyncAt ? formatDateTimeES(lastSyncAt) : 'Pendiente'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#647982]">Archivo compartido en Drive</dt>
            <dd className="mt-0.5 truncate font-mono text-xs text-[#526770]">
              LIBRO DE OBRA / datos_libro_obra.json
            </dd>
          </div>
        </dl>

        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[#EFF4F6] pt-5 lg:grid-cols-2">
          {/* Windows Portable */}
          <div className="rounded-lg border border-[#E5ECEF] bg-[#F7FAFB] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0F3D4C]">
              <Monitor className="h-4 w-4 shrink-0 text-[#145B6E]" />
              <span>PC Windows — Versión Portable (sin instalar)</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#526770]">
              Descarga un lanzador directo (<span className="font-mono">.bat</span>) que puedes llevar en un pendrive o en el Escritorio. Al hacer doble clic abre la app en una ventana independiente sin necesidad de instalación y mantiene el inicio de sesión con Google Drive.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownloadWindowsPortable}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0F3D4C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#145B6E]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Descargar Portable v{APP_VERSION} (.bat)</span>
              </button>
            </div>
          </div>

          {/* Android APK */}
          <div className="rounded-lg border border-[#E5ECEF] bg-[#F7FAFB] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0F3D4C]">
              <Smartphone className="h-4 w-4 shrink-0 text-[#145B6E]" />
              <span>Android — Paquete .APK (PWABuilder)</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#526770]">
              Este servidor en la nube no incluye Android SDK ni compilador Windows para generar binarios <span className="font-mono">.apk</span> / <span className="font-mono">.exe</span> aquí directamente. Usa la URL publicada en <span className="font-medium text-[#0F3D4C]">pwabuilder.com</span> para obtener el archivo <span className="font-mono">.apk</span> firmado listo para instalar (o compila <span className="font-mono">packaging/</span> en tu PC).
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownloadApkGuide}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#0F3D4C] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F3D4C] hover:bg-[#EFF5F7]"
              >
                <FileCode2 className="h-3.5 w-3.5" />
                <span>Descargar guía v{APP_VERSION}</span>
              </button>
              <a
                href="https://www.pwabuilder.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#145B6E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0F3D4C]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Abrir PWABuilder</span>
              </a>
            </div>
          </div>
        </div>

        {/* Shared URL field used by launchers & PWABuilder */}
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
          <label htmlFor="published-app-url" className="shrink-0 text-xs font-medium text-[#526770]">
            URL publicada:
          </label>
          <input
            id="published-app-url"
            type="url"
            value={appUrl}
            onChange={(e) => setAppUrl(e.target.value)}
            className="min-w-0 flex-1 rounded-lg border border-[#CBD6DC] bg-white px-3 py-1.5 font-mono text-xs text-[#142329] focus:border-[#0EA5E9] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20"
          />
          <button
            type="button"
            onClick={handleCopyUrl}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#CBD6DC] bg-white px-3 py-1.5 text-xs font-medium text-[#0F3D4C] hover:bg-[#EFF5F7]"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Copiar URL</span>
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Backup card */}
        <section className="rounded-xl border border-[#D8E2E6] bg-white p-6">
          <div className="flex items-center gap-2.5">
            <HardDrive className="h-5 w-5 text-[#145B6E]" />
            <h2 className="text-base font-semibold text-[#0F3D4C]">
              Almacenamiento local y respaldos
            </h2>
          </div>

          <dl className="mt-4 grid grid-cols-3 gap-4 border-y border-[#EFF4F6] py-4 text-center">
            <div>
              <dt className="text-xs text-[#647982]">Obras</dt>
              <dd className="mt-1 font-mono text-xl font-semibold text-[#0F3D4C] tabular-nums">
                {stats.works}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#647982]">Documentos</dt>
              <dd className="mt-1 font-mono text-xl font-semibold text-[#0F3D4C] tabular-nums">
                {stats.documents}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#647982]">Adjuntos</dt>
              <dd className="mt-1 font-mono text-xl font-semibold text-[#0F3D4C] tabular-nums">
                {stats.attachments}
              </dd>
            </div>
          </dl>

          <p className="mt-4 text-xs leading-relaxed text-[#526770]">
            La copia de seguridad incluye todas las obras, actas, órdenes de servicio, notas de pedido, fotografías, archivos adjuntos y catálogos en un solo archivo descargable.
          </p>

          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleExportBackup}
              disabled={exporting}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#0F3D4C] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#145B6E] disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              <span>{exporting ? 'Exportando...' : 'Exportar respaldo completo'}</span>
            </button>

            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-[#0F3D4C] bg-white px-4 py-2.5 text-sm font-medium text-[#0F3D4C] transition-colors hover:bg-[#EFF5F7]"
            >
              <Upload className="h-4 w-4" />
              <span>Restaurar respaldo</span>
            </button>
          </div>
        </section>

        {/* Institutional header settings */}
        <section className="rounded-xl border border-[#D8E2E6] bg-white p-6">
          <h2 className="text-base font-semibold text-[#0F3D4C]">
            Encabezado institucional (Word y Portadas)
          </h2>
          <p className="mt-1 text-xs text-[#526770]">
            Estos datos se imprimen automáticamente en el membrete de los archivos DOCX y portadas A4.
          </p>

          <form onSubmit={handleSaveSettings} className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334E58]">
                Nombre del organismo / institución
              </label>
              <input
                type="text"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                className="w-full rounded-lg border border-[#CBD6DC] px-3 py-2 text-sm text-[#142329] focus:border-[#0EA5E9] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334E58]">
                Departamento / Dirección
              </label>
              <input
                type="text"
                value={deptName}
                onChange={(e) => setDeptName(e.target.value)}
                className="w-full rounded-lg border border-[#CBD6DC] px-3 py-2 text-sm text-[#142329] focus:border-[#0EA5E9] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334E58]">
                Ciudad / localidad predeterminada
              </label>
              <input
                type="text"
                value={cityDefault}
                onChange={(e) => setCityDefault(e.target.value)}
                className="w-full rounded-lg border border-[#CBD6DC] px-3 py-2 text-sm text-[#142329] focus:border-[#0EA5E9] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20"
              />
            </div>
            <div className="flex items-center justify-end pt-2">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0F3D4C] px-4 py-2 text-sm font-medium text-white hover:bg-[#145B6E]"
              >
                <Save className="h-4 w-4" />
                <span>Guardar datos</span>
              </button>
            </div>
          </form>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(pendingRestore)}
        title="¿Restaurar copia de seguridad?"
        description={
          pendingRestore
            ? `Se reemplazarán los datos actuales del dispositivo por ${pendingRestore.works.length} obras, ${(pendingRestore.documents || []).length} documentos y ${(pendingRestore.attachments || []).length} adjuntos del respaldo.`
            : ''
        }
        confirmLabel="Sí, restaurar respaldo"
        cancelLabel="Cancelar"
        danger
        onCancel={() => setPendingRestore(null)}
        onConfirm={async () => {
          if (pendingRestore) {
            await onRestoreBackup(pendingRestore);
            setNotice('Copia de seguridad restaurada correctamente.');
          }
          setPendingRestore(null);
        }}
      />
    </div>
  );
}
