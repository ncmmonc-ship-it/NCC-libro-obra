import {useState} from 'react';
import {Download, Monitor, Smartphone, WifiOff, X} from 'lucide-react';
import {useOnlineStatus, usePWAInstall} from '../hooks/usePWAInstall';

function detectPlatform(): 'windows' | 'android' | 'ios' | 'other' {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent;
  if (/iphone|ipad|ipod/i.test(ua)) return 'ios';
  if (/android/i.test(ua)) return 'android';
  if (/windows/i.test(ua)) return 'windows';
  return 'other';
}

export function PWAInstallButton({
  variant = 'sidebar',
  showGuideWhenUnavailable = false,
}: {
  variant?: 'sidebar' | 'panel';
  showGuideWhenUnavailable?: boolean;
}) {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const platform = detectPlatform();

  if (isInstalled) {
    if (variant === 'panel') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#145B6E]">
          {platform === 'android' ? (
            <Smartphone className="h-4 w-4 shrink-0" />
          ) : (
            <Monitor className="h-4 w-4 shrink-0" />
          )}
          <span>Aplicación instalada en este dispositivo</span>
        </span>
      );
    }
    return null;
  }

  const installLabel =
    platform === 'windows'
      ? 'Instalar en Windows'
      : platform === 'android'
        ? 'Instalar app Android'
        : 'Instalar aplicación';

  const buttonClass =
    variant === 'sidebar'
      ? 'flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#7DD3FC]/35 bg-[#145B6E] px-3 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1D758C]'
      : 'inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#0F3D4C] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#145B6E]';

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={buttonClass}>
        {platform === 'android' ? (
          <Smartphone className="h-4 w-4 shrink-0" />
        ) : platform === 'windows' ? (
          <Monitor className="h-4 w-4 shrink-0" />
        ) : (
          <Download className="h-4 w-4 shrink-0" />
        )}
        <span>{installLabel}</span>
      </button>
    );
  }

  if (isIOS || showGuideWhenUnavailable) {
    const guideLabel = isIOS
      ? 'Instalar en móvil'
      : platform === 'windows'
        ? 'Cómo instalar en Windows'
        : platform === 'android'
          ? 'Cómo instalar en Android'
          : 'Cómo instalar en tu dispositivo';

    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={
            variant === 'sidebar'
              ? buttonClass
              : 'inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-[#D8E2E6] bg-white px-4 py-2 text-sm font-medium text-[#0F3D4C] transition-colors hover:bg-[#F4F7F8]'
          }
        >
          {platform === 'android' || isIOS ? (
            <Smartphone className="h-4 w-4 shrink-0" />
          ) : (
            <Monitor className="h-4 w-4 shrink-0" />
          )}
          <span>{guideLabel}</span>
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F3D4C]/45 p-4">
            <div className="w-full max-w-md rounded-xl border border-[#D8E2E6] bg-white p-6 text-[#142329] shadow-xl">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-base font-semibold text-[#0F3D4C]">
                  Instalar LIBRO DE OBRA
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="rounded p-1 text-[#526770] hover:bg-[#F4F7F8]"
                  aria-label="Cerrar"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-4 text-sm text-[#526770]">
                <div>
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold text-[#0F3D4C]">
                    <Monitor className="h-4 w-4 text-[#145B6E]" />
                    <span>Escritorio PC Windows (Chrome o Edge)</span>
                  </h4>
                  <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-xs leading-relaxed">
                    <li>Abre la aplicación en Microsoft Edge o Google Chrome.</li>
                    <li>Pulsa el ícono de instalar en la barra de direcciones (o Menú → Aplicaciones → Instalar este sitio como aplicación).</li>
                    <li>Confirma para tener su acceso directo en el Escritorio y Menú Inicio.</li>
                  </ol>
                </div>

                <div className="border-t border-[#EFF4F6] pt-3">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold text-[#0F3D4C]">
                    <Smartphone className="h-4 w-4 text-[#145B6E]" />
                    <span>Celular Android (Chrome — WebAPK)</span>
                  </h4>
                  <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-xs leading-relaxed">
                    <li>Abre este enlace en Google Chrome desde tu celular Android.</li>
                    <li>Toca el menú de tres puntos (⋮) y elige «Instalar aplicación» o «Agregar a la pantalla principal».</li>
                    <li>Inicia sesión con la misma cuenta Google que usas en Windows para ver los mismos datos en tiempo real.</li>
                  </ol>
                </div>

                <div className="border-t border-[#EFF4F6] pt-3">
                  <h4 className="text-xs font-semibold text-[#0F3D4C]">iPhone / iPad (Safari)</h4>
                  <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-xs leading-relaxed">
                    <li>Pulsa el botón Compartir en la barra de Safari.</li>
                    <li>Selecciona «Agregar a pantalla de inicio» y confirma.</li>
                  </ol>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full rounded-lg bg-[#0F3D4C] py-2.5 text-sm font-medium text-white hover:bg-[#145B6E]"
              >
                Entendido
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-amber-700/20 bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg"
      role="status"
    >
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>Modo sin conexión — Los cambios se guardan en el dispositivo y se sincronizan al reconectar.</span>
    </div>
  );
}
