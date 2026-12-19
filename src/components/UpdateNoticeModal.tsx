import {useState} from 'react';
import {
  Ban,
  Download,
  Megaphone,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  APP_VERSION,
  MASTER_ADMIN_EMAIL,
  compareSemver,
} from '../config/appVersion';
import type {ReleaseConfigData} from '../services/firestoreAdmin';

async function forceRefreshAppCache(): Promise<void> {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    // Proceed with reload even if cache cleanup fails
  }
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('_upd', String(Date.now()));
    window.location.replace(url.toString());
  } catch {
    window.location.reload();
  }
}

export function UpdateNoticeBannerAndModal({
  releaseConfig,
  isMasterAdmin,
}: {
  releaseConfig: ReleaseConfigData | null;
  isMasterAdmin: boolean;
}) {
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null);
  const [dismissedAnnouncement, setDismissedAnnouncement] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  if (!releaseConfig) return null;

  const isMandatory =
    !isMasterAdmin &&
    releaseConfig.forceUpdate &&
    compareSemver(APP_VERSION, releaseConfig.minSupportedVersion) < 0;

  const hasNewVersion =
    compareSemver(APP_VERSION, releaseConfig.latestVersion) < 0 &&
    dismissedVersion !== releaseConfig.latestVersion;

  const showAnnouncement =
    Boolean(releaseConfig.announcement.trim()) &&
    dismissedAnnouncement !== releaseConfig.announcement;

  const handleUpdateClick = async () => {
    setUpdating(true);
    await forceRefreshAppCache();
  };

  const isAndroid =
    typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);

  return (
    <>
      {/* Admin Broadcast Announcement */}
      {showAnnouncement && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-[#BAE6FD] bg-[#EFF8FF] px-4 py-2.5 text-xs text-[#0F3D4C]">
          <div className="flex min-w-0 items-center gap-2">
            <Megaphone className="h-4 w-4 shrink-0 text-[#145B6E]" />
            <span className="font-medium">{releaseConfig.announcement}</span>
          </div>
          <button
            type="button"
            onClick={() => setDismissedAnnouncement(releaseConfig.announcement)}
            className="rounded p-1 text-[#526770] hover:bg-[#DCEBF0]"
            aria-label="Cerrar aviso"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Optional Update Banner */}
      {!isMandatory && hasNewVersion && (
        <div className="mb-4 flex flex-col gap-3 rounded-xl border border-[#145B6E]/25 bg-[#0F3D4C] px-4 py-3 text-white sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#BAE6FD]">
              Nueva versión disponible · v{releaseConfig.latestVersion} (tienes v{APP_VERSION})
            </div>
            {releaseConfig.releaseNotes && (
              <p className="mt-0.5 text-xs text-[#E0F2FE]">{releaseConfig.releaseNotes}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {releaseConfig.apkUrl && isAndroid && (
              <a
                href={releaseConfig.apkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Descargar APK</span>
              </a>
            )}
            {releaseConfig.windowsPortableUrl && !isAndroid && (
              <a
                href={releaseConfig.windowsPortableUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Descargar Portable</span>
              </a>
            )}
            <button
              type="button"
              onClick={handleUpdateClick}
              disabled={updating}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0EA5E9] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0284C7] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${updating ? 'animate-spin' : ''}`} />
              <span>{updating ? 'Actualizando...' : 'Actualizar ahora'}</span>
            </button>
            <button
              type="button"
              onClick={() => setDismissedVersion(releaseConfig.latestVersion)}
              className="rounded p-1 text-[#BAE6FD] hover:bg-white/10"
              aria-label="Posponer aviso"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Mandatory Forced Update Modal */}
      {isMandatory && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0F3D4C]/70 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-xl border border-[#D8E2E6] bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-2.5 text-[#0F3D4C]">
              <ShieldAlert className="h-6 w-6 shrink-0 text-[#145B6E]" />
              <h2 className="text-lg font-bold">Actualización obligatoria</h2>
            </div>
            <p className="mt-2 text-sm text-[#526770]">
              El administrador publicó la versión{' '}
              <span className="font-mono font-semibold text-[#0F3D4C]">
                v{releaseConfig.latestVersion}
              </span>{' '}
              (tu equipo tiene v{APP_VERSION}). Actualiza para continuar trabajando de forma segura.
            </p>
            {releaseConfig.releaseNotes && (
              <div className="mt-3 rounded-lg border border-[#E5ECEF] bg-[#F8FAFB] px-3.5 py-2.5 text-xs text-[#334E58]">
                {releaseConfig.releaseNotes}
              </div>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleUpdateClick}
                disabled={updating}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#0F3D4C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#145B6E] disabled:opacity-60"
              >
                <RefreshCw className={`h-4 w-4 ${updating ? 'animate-spin' : ''}`} />
                <span>{updating ? 'Actualizando...' : 'Actualizar ahora'}</span>
              </button>
              {releaseConfig.apkUrl && (
                <a
                  href={releaseConfig.apkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#0F3D4C] px-3.5 py-2.5 text-xs font-semibold text-[#0F3D4C] hover:bg-[#EFF5F7]"
                >
                  <Download className="h-4 w-4" />
                  <span>APK</span>
                </a>
              )}
              {releaseConfig.windowsPortableUrl && (
                <a
                  href={releaseConfig.windowsPortableUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#0F3D4C] px-3.5 py-2.5 text-xs font-semibold text-[#0F3D4C] hover:bg-[#EFF5F7]"
                >
                  <Download className="h-4 w-4" />
                  <span>Windows</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function BlockedAccountScreen({onLogout}: {onLogout: () => void}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F4F7F8] p-4">
      <div className="w-full max-w-md rounded-xl border border-[#D8E2E6] bg-white p-7 text-center shadow-sm">
        <Ban className="mx-auto h-10 w-10 text-red-700" />
        <h1 className="mt-3 text-xl font-bold text-[#0F3D4C]">Acceso deshabilitado</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#526770]">
          La cuenta maestra administradora ({MASTER_ADMIN_EMAIL}) pausó temporalmente el acceso de esta cuenta. Tus archivos personales en Google Drive no fueron eliminados.
        </p>
        <button
          type="button"
          onClick={onLogout}
          className="mt-5 w-full rounded-lg bg-[#0F3D4C] py-2.5 text-sm font-semibold text-white hover:bg-[#145B6E]"
        >
          Cerrar sesión
        </button>
      </div>
    </div>
  );
}
