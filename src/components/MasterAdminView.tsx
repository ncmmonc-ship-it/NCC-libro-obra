import {useCallback, useEffect, useState} from 'react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  RefreshCw,
  Send,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  APP_VERSION,
  MASTER_ADMIN_EMAIL,
  bumpPatchVersion,
  compareSemver,
  isValidSemver,
} from '../config/appVersion';
import {
  listUserDevices,
  saveReleaseConfig,
  setUserAccessStatus,
  type ReleaseConfigData,
  type UserDeviceData,
} from '../services/firestoreAdmin';
import {formatDateTimeES} from '../utils/format';
import {ConfirmDialog} from './ConfirmDialog';

interface MasterAdminViewProps {
  currentUserUid: string;
  releaseConfig: ReleaseConfigData | null;
}

export function MasterAdminView({
  currentUserUid,
  releaseConfig,
}: MasterAdminViewProps) {
  const [latestVersion, setLatestVersion] = useState(
    releaseConfig?.latestVersion || APP_VERSION,
  );
  const [minSupportedVersion, setMinSupportedVersion] = useState(
    releaseConfig?.minSupportedVersion || APP_VERSION,
  );
  const [forceUpdate, setForceUpdate] = useState(Boolean(releaseConfig?.forceUpdate));
  const [releaseNotes, setReleaseNotes] = useState(releaseConfig?.releaseNotes || '');
  const [apkUrl, setApkUrl] = useState(releaseConfig?.apkUrl || '');
  const [windowsPortableUrl, setWindowsPortableUrl] = useState(
    releaseConfig?.windowsPortableUrl || '',
  );
  const [announcement, setAnnouncement] = useState(releaseConfig?.announcement || '');

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const [devices, setDevices] = useState<UserDeviceData[]>([]);
  const [loadingDevices, setLoadingDevices] = useState(false);
  const [pendingToggleUser, setPendingToggleUser] = useState<UserDeviceData | null>(null);

  useEffect(() => {
    if (!releaseConfig) return;
    setLatestVersion(releaseConfig.latestVersion);
    setMinSupportedVersion(releaseConfig.minSupportedVersion);
    setForceUpdate(releaseConfig.forceUpdate);
    setReleaseNotes(releaseConfig.releaseNotes);
    setApkUrl(releaseConfig.apkUrl);
    setWindowsPortableUrl(releaseConfig.windowsPortableUrl);
    setAnnouncement(releaseConfig.announcement);
  }, [releaseConfig]);

  const loadDevices = useCallback(async () => {
    setLoadingDevices(true);
    try {
      const list = await listUserDevices();
      setDevices(list);
    } catch {
      setError('No se pudo cargar la lista de usuarios vinculados.');
    } finally {
      setLoadingDevices(false);
    }
  }, []);

  useEffect(() => {
    void loadDevices();
  }, [loadDevices]);

  const handlePublishRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!isValidSemver(latestVersion.trim()) || !isValidSemver(minSupportedVersion.trim())) {
      setError('Las versiones deben tener formato numérico (ejemplo: 1.2.1).');
      return;
    }

    setSaving(true);
    try {
      await saveReleaseConfig({
        latestVersion,
        minSupportedVersion,
        forceUpdate,
        releaseNotes,
        apkUrl,
        windowsPortableUrl,
        announcement,
      });
      setNotice(
        `Actualización v${latestVersion.trim()} publicada. Todos los PC Windows y Android recibirán el aviso automáticamente.`,
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo publicar la actualización en la base central.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmToggleAccess = async () => {
    if (!pendingToggleUser) return;
    const nextStatus = pendingToggleUser.accessStatus === 'blocked' ? 'active' : 'blocked';
    setError('');
    try {
      await setUserAccessStatus(pendingToggleUser.uid, nextStatus);
      setDevices((prev) =>
        prev.map((d) =>
          d.uid === pendingToggleUser.uid ? {...d, accessStatus: nextStatus} : d,
        ),
      );
      setNotice(
        nextStatus === 'blocked'
          ? `Acceso bloqueado para ${pendingToggleUser.email}.`
          : `Acceso habilitado nuevamente para ${pendingToggleUser.email}.`,
      );
    } catch {
      setError('No se pudo actualizar el estado de acceso del usuario.');
    } finally {
      setPendingToggleUser(null);
    }
  };

  const activeCount = devices.filter((d) => d.accessStatus === 'active').length;
  const outdatedCount = releaseConfig
    ? devices.filter((d) => compareSemver(d.appVersion, releaseConfig.latestVersion) < 0)
        .length
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-xl border border-[#D8E2E6] bg-white p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#145B6E]">
              <ShieldCheck className="h-4 w-4" />
              <span>Cuenta maestra administradora</span>
            </div>
            <h1 className="mt-1 text-xl font-bold text-[#0F3D4C] sm:text-2xl">
              Panel de administración y actualizaciones
            </h1>
            <p className="mt-1.5 text-sm text-[#526770]">
              Vinculado exclusivamente a{' '}
              <span className="font-mono font-semibold text-[#0F3D4C]">
                {MASTER_ADMIN_EMAIL}
              </span>
              . Controla la versión publicada, enlaces de descarga de APK / Windows Portable y acceso de los equipos conectados. Los datos de obras de cada usuario permanecen privados en su propio Google Drive.
            </p>
          </div>
          <div className="shrink-0 rounded-lg border border-[#D8E2E6] bg-[#F8FAFB] px-3.5 py-2 text-right">
            <div className="text-[10px] font-medium text-[#647982]">Versión local</div>
            <div className="font-mono text-sm font-bold text-[#0F3D4C] tabular-nums">
              v{APP_VERSION}
            </div>
          </div>
        </div>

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

      {/* Release Management Form */}
      <section className="rounded-xl border border-[#D8E2E6] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFF4F6] pb-3">
          <div>
            <h2 className="text-base font-semibold text-[#0F3D4C]">
              Control remoto de versiones (PC Windows y Android APK)
            </h2>
            <p className="mt-0.5 text-xs text-[#526770]">
              {releaseConfig?.updatedAtIso
                ? `Última publicación: v${releaseConfig.latestVersion} · ${formatDateTimeES(releaseConfig.updatedAtIso)}`
                : 'Todavía no publicaste una configuración remota de versión.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const bumped = bumpPatchVersion(latestVersion || APP_VERSION);
              setLatestVersion(bumped);
            }}
            className="rounded-lg border border-[#CBD6DC] bg-white px-3 py-1.5 text-xs font-medium text-[#0F3D4C] hover:bg-[#EFF5F7]"
          >
            Subir versión (+0.0.1)
          </button>
        </div>

        <form onSubmit={handlePublishRelease} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334E58]">
                Última versión disponible
              </label>
              <input
                type="text"
                value={latestVersion}
                onChange={(e) => setLatestVersion(e.target.value)}
                placeholder="1.2.1"
                className="w-full rounded-lg border border-[#CBD6DC] px-3 py-2 font-mono text-sm text-[#142329] focus:border-[#0EA5E9] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334E58]">
                Versión mínima admitida
              </label>
              <input
                type="text"
                value={minSupportedVersion}
                onChange={(e) => setMinSupportedVersion(e.target.value)}
                placeholder="1.2.0"
                className="w-full rounded-lg border border-[#CBD6DC] px-3 py-2 font-mono text-sm text-[#142329] focus:border-[#0EA5E9] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20"
              />
            </div>
            <div className="flex items-end pb-1">
              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#0F3D4C]">
                <input
                  type="checkbox"
                  checked={forceUpdate}
                  onChange={(e) => setForceUpdate(e.target.checked)}
                  className="h-4 w-4 rounded border-[#CBD6DC] text-[#0F3D4C] focus:ring-[#0EA5E9]"
                />
                <span>Forzar actualización obligatoria</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334E58]">
                Enlace de descarga .APK Android (opcional, HTTPS)
              </label>
              <input
                type="url"
                value={apkUrl}
                onChange={(e) => setApkUrl(e.target.value)}
                placeholder="https://.../libro-de-obra.apk"
                className="w-full rounded-lg border border-[#CBD6DC] px-3 py-2 font-mono text-xs text-[#142329] focus:border-[#0EA5E9] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334E58]">
                Enlace de descarga Windows Portable .EXE / .BAT (opcional, HTTPS)
              </label>
              <input
                type="url"
                value={windowsPortableUrl}
                onChange={(e) => setWindowsPortableUrl(e.target.value)}
                placeholder="https://.../LIBRO_DE_OBRA_Portable.exe"
                className="w-full rounded-lg border border-[#CBD6DC] px-3 py-2 font-mono text-xs text-[#142329] focus:border-[#0EA5E9] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334E58]">
              Novedades de la actualización
            </label>
            <textarea
              rows={2}
              maxLength={1000}
              value={releaseNotes}
              onChange={(e) => setReleaseNotes(e.target.value)}
              placeholder="Ejemplo: Mejoras en Apuntes de Obra con lápiz óptico y sincronización con Google Drive."
              className="w-full rounded-lg border border-[#CBD6DC] px-3 py-2 text-sm text-[#142329] focus:border-[#0EA5E9] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#334E58]">
              Aviso general para todos los equipos (opcional)
            </label>
            <input
              type="text"
              maxLength={500}
              value={announcement}
              onChange={(e) => setAnnouncement(e.target.value)}
              placeholder="Mensaje informativo visible en la parte superior de la app..."
              className="w-full rounded-lg border border-[#CBD6DC] px-3 py-2 text-sm text-[#142329] focus:border-[#0EA5E9] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20"
            />
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#0F3D4C] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#145B6E] disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              <span>{saving ? 'Publicando...' : 'Publicar actualización para todos'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Connected Users & Devices Table */}
      <section className="rounded-xl border border-[#D8E2E6] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFF4F6] pb-3">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[#145B6E]" />
            <div>
              <h2 className="text-base font-semibold text-[#0F3D4C]">
                Usuarios y equipos vinculados ({devices.length})
              </h2>
              <p className="text-xs text-[#647982] tabular-nums">
                {activeCount} habilitado(s)
                {outdatedCount > 0 ? ` · ${outdatedCount} con versión anterior` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadDevices()}
            disabled={loadingDevices}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD6DC] bg-white px-3 py-1.5 text-xs font-medium text-[#0F3D4C] hover:bg-[#EFF5F7] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingDevices ? 'animate-spin' : ''}`} />
            <span>Actualizar lista</span>
          </button>
        </div>

        {devices.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#647982]">
            {loadingDevices
              ? 'Cargando usuarios vinculados...'
              : 'Aún no hay otros dispositivos registrados en la base central.'}
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#D8E2E6] bg-[#F8FAFB] font-semibold text-[#334E58]">
                  <th className="px-3 py-2.5">Usuario</th>
                  <th className="px-3 py-2.5">Equipo</th>
                  <th className="px-3 py-2.5">Versión</th>
                  <th className="px-3 py-2.5">Última conexión</th>
                  <th className="px-3 py-2.5">Estado</th>
                  <th className="px-3 py-2.5 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFF4F6]">
                {devices.map((d) => {
                  const isSelf = d.uid === currentUserUid;
                  const isOutdated =
                    releaseConfig &&
                    compareSemver(d.appVersion, releaseConfig.latestVersion) < 0;
                  return (
                    <tr key={d.uid} className="hover:bg-[#F8FAFB]">
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-[#0F3D4C]">
                          {d.displayName || 'Usuario'}
                          {isSelf ? ' (tú)' : ''}
                        </div>
                        <div className="font-mono text-[11px] text-[#647982]">{d.email}</div>
                      </td>
                      <td className="px-3 py-2.5 text-[#334E58]">{d.deviceLabel}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono tabular-nums">
                        <span className={isOutdated ? 'font-semibold text-amber-700' : 'text-[#0F3D4C]'}>
                          v{d.appVersion}
                        </span>
                        {isOutdated && (
                          <span className="ml-1.5 text-[10px] text-amber-700">
                            (desactualizada)
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[#526770] tabular-nums">
                        {formatDateTimeES(d.lastSeenAtIso)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-semibold">
                        <span
                          className={
                            d.accessStatus === 'active' ? 'text-[#0F766E]' : 'text-red-700'
                          }
                        >
                          {d.accessStatus === 'active' ? 'Habilitado' : 'Bloqueado'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right">
                        {!isSelf && (
                          <button
                            type="button"
                            onClick={() => setPendingToggleUser(d)}
                            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium ${
                              d.accessStatus === 'active'
                                ? 'text-red-700 hover:bg-red-50'
                                : 'text-[#0F766E] hover:bg-teal-50'
                            }`}
                          >
                            <Ban className="h-3.5 w-3.5" />
                            <span>
                              {d.accessStatus === 'active' ? 'Bloquear' : 'Habilitar'}
                            </span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(pendingToggleUser)}
        title={
          pendingToggleUser?.accessStatus === 'active'
            ? '¿Bloquear acceso a este usuario?'
            : '¿Habilitar acceso nuevamente?'
        }
        description={
          pendingToggleUser
            ? pendingToggleUser.accessStatus === 'active'
              ? `Se impedirá temporalmente el uso de la aplicación a ${pendingToggleUser.email}. Sus datos en Google Drive no se borran.`
              : `Se permitirá nuevamente el acceso a ${pendingToggleUser.email}.`
            : ''
        }
        confirmLabel={
          pendingToggleUser?.accessStatus === 'active' ? 'Bloquear acceso' : 'Habilitar acceso'
        }
        cancelLabel="Cancelar"
        danger={pendingToggleUser?.accessStatus === 'active'}
        onConfirm={handleConfirmToggleAccess}
        onCancel={() => setPendingToggleUser(null)}
      />
    </div>
  );
}
