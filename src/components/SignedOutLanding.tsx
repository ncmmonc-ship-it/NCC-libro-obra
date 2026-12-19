import {useState} from 'react';
import {AlertCircle, FolderLock, HardDriveDownload, Loader2, ShieldCheck} from 'lucide-react';

interface SignedOutLandingProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice?: string | null;
}

export function SignedOutLanding({
  onSignIn,
  isSigningIn,
  notice,
}: SignedOutLandingProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#F4F7F8] flex flex-col lg:flex-row">
      {/* Left Institutional Visual Panel */}
      <div className="relative flex flex-col justify-between overflow-hidden bg-[#0F3D4C] px-8 py-10 text-white lg:w-1/2 lg:px-14 lg:py-14">
        {!imgFailed && (
          <img
            src="/src/assets/images/hero_sanitary_engineering_1797645081394.jpg"
            alt="Obra civil e infraestructura sanitaria"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover opacity-35"
          />
        )}
        <div className="relative flex items-center gap-3.5">
          <img
            src="/pwa-192x192.png"
            alt="Logotipo Libro de Obra"
            className="h-11 w-11 rounded-xl object-cover ring-1 ring-white/25"
          />
          <div>
            <div className="font-display text-lg font-bold tracking-wide text-white">
              LIBRO DE OBRA
            </div>
            <div className="text-xs text-[#BAE6FD]">
              Gestión técnica e inspección de obras
            </div>
          </div>
        </div>

        <div className="relative my-12 max-w-lg lg:my-0">
          <h1 className="text-balance text-3xl font-bold leading-tight text-white sm:text-4xl">
            Organiza tus obras y lleva al día sus actas, órdenes y notas desde un solo lugar.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-[#E0F2FE] sm:text-base">
            Cada integrante del equipo inicia sesión con su propia cuenta de Google y almacena sus obras, documentos Word, portadas A4, catálogos Excel y archivos adjuntos de forma privada en su propio Google Drive.
          </p>
        </div>

        <div className="relative grid grid-cols-1 gap-4 border-t border-white/15 pt-6 text-xs text-[#D6ECF4] sm:grid-cols-3">
          <div className="flex items-start gap-2.5">
            <FolderLock className="mt-0.5 h-4 w-4 shrink-0 text-[#7DD3FC]" />
            <span>Espacio privado en el Google Drive de cada usuario.</span>
          </div>
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#7DD3FC]" />
            <span>Acceso solo a los archivos creados por esta aplicación.</span>
          </div>
          <div className="flex items-start gap-2.5">
            <HardDriveDownload className="mt-0.5 h-4 w-4 shrink-0 text-[#7DD3FC]" />
            <span>Copia local aislada por cuenta para consulta sin conexión.</span>
          </div>
        </div>
      </div>

      {/* Right Connect Panel */}
      <div className="flex flex-1 items-center justify-center px-6 py-12 lg:px-14">
        <div className="w-full max-w-md rounded-xl border border-[#D8E2E6] bg-white p-8 shadow-sm">
          <h2 className="text-2xl font-bold text-[#0F3D4C]">
            Iniciar sesión con Google
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#526770]">
            Conecta tu cuenta personal o laboral de Google para abrir tu espacio en <strong>Google Drive</strong> y crear la carpeta <span className="font-mono text-xs text-[#0F3D4C]">LIBRO DE OBRA</span> donde se guardará tu documentación.
          </p>

          {notice && (
            <div
              className="mt-5 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-900"
              role="alert"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          <div className="mt-7">
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="flex w-full items-center justify-center gap-3 rounded-lg border border-[#CBD6DC] bg-white px-5 py-3 text-sm font-semibold text-[#1F2937] shadow-xs transition-colors hover:bg-[#F8FAFB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0EA5E9] disabled:opacity-65"
            >
              {isSigningIn ? (
                <Loader2 className="h-5 w-5 animate-spin text-[#0F3D4C]" />
              ) : (
                <svg
                  className="h-5 w-5 shrink-0"
                  viewBox="0 0 48 48"
                  aria-hidden="true"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                  <path fill="none" d="M0 0h48v48H0z" />
                </svg>
              )}
              <span>{isSigningIn ? 'Conectando con Google...' : 'Continuar con Google'}</span>
            </button>
          </div>

          <div className="mt-6 border-t border-[#EFF4F6] pt-5 text-xs leading-relaxed text-[#647982]">
            Al compartir esta aplicación con compañeros de trabajo, cada persona verá únicamente sus propios registros y archivos vinculados a su cuenta de Google. No se accede a otros archivos de tu unidad.
          </div>
        </div>
      </div>
    </div>
  );
}
