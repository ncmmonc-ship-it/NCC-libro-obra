import {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowDownUp,
  ArrowLeft,
  CalendarPlus,
  Camera,
  Download,
  ImagePlus,
  LayoutGrid,
  List,
  Trash2,
  X,
} from 'lucide-react';
import type {PhotoMonth, PhotoRecord} from '../types/domain';
import {
  currentYearMonth,
  formatDateTimeES,
  formatFileSize,
  formatMonthLabelES,
  generateId,
} from '../utils/format';

interface PhotoLogTabProps {
  workId: string;
  months: PhotoMonth[];
  photos: PhotoRecord[];
  onCreateMonth: (month: PhotoMonth) => Promise<void> | void;
  onDeleteMonth: (month: PhotoMonth) => void;
  onSavePhoto: (photo: PhotoRecord, month: PhotoMonth) => Promise<void> | void;
  onDeletePhoto: (photo: PhotoRecord) => void;
}

interface PendingCapture {
  blob: Blob;
  previewUrl: string;
  fileName: string;
  mimeType: string;
  capturedAt: string;
}

type PhotoViewMode = 'galeria' | 'lista';
type SortOrder = 'recientes' | 'viejas';

function PhotoThumbnail({
  photo,
  className,
  onClick,
}: {
  photo: PhotoRecord;
  className: string;
  onClick?: () => void;
}) {
  const [url, setUrl] = useState<string>('');

  useEffect(() => {
    const objectUrl = URL.createObjectURL(photo.blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [photo.blob]);

  if (!url) {
    return <div className={`${className} bg-[#EFF4F6]`} />;
  }

  return (
    <img
      src={url}
      alt={photo.caption || `Fotografía tomada el ${formatDateTimeES(photo.capturedAt)}`}
      onClick={onClick}
      className={className}
    />
  );
}

export function PhotoLogTab({
  workId,
  months,
  photos,
  onCreateMonth,
  onDeleteMonth,
  onSavePhoto,
  onDeletePhoto,
}: PhotoLogTabProps) {
  const [selectedMonthId, setSelectedMonthId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<PhotoViewMode>('galeria');
  const [sortOrder, setSortOrder] = useState<SortOrder>('recientes');

  // New month modal state
  const [showNewMonthModal, setShowNewMonthModal] = useState(false);
  const [newYearMonth, setNewYearMonth] = useState(currentYearMonth());
  const [monthError, setMonthError] = useState('');

  // Camera & file capture state
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [pendingCapture, setPendingCapture] = useState<PendingCapture | null>(null);
  const [captionInput, setCaptionInput] = useState('');
  const [savingPhoto, setSavingPhoto] = useState(false);

  // Full-size lightbox
  const [lightboxPhoto, setLightboxPhoto] = useState<{photo: PhotoRecord; url: string} | null>(
    null,
  );

  const sortedMonths = useMemo(
    () => [...months].sort((a, b) => b.yearMonth.localeCompare(a.yearMonth)),
    [months],
  );

  const selectedMonth = selectedMonthId
    ? sortedMonths.find((m) => m.id === selectedMonthId) || null
    : null;

  const monthPhotos = useMemo(() => {
    if (!selectedMonth) return [];
    const list = photos.filter((p) => p.monthId === selectedMonth.id);
    return list.sort((a, b) =>
      sortOrder === 'recientes'
        ? b.capturedAt.localeCompare(a.capturedAt)
        : a.capturedAt.localeCompare(b.capturedAt),
    );
  }, [photos, selectedMonth, sortOrder]);

  // Clean up camera stream on unmount
  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, []);

  // Clean up pending preview URL when changed or unmounted
  useEffect(() => {
    return () => {
      if (pendingCapture?.previewUrl) {
        URL.revokeObjectURL(pendingCapture.previewUrl);
      }
    };
  }, [pendingCapture]);

  // Clean up lightbox URL when closed
  useEffect(() => {
    return () => {
      if (lightboxPhoto?.url) {
        URL.revokeObjectURL(lightboxPhoto.url);
      }
    };
  }, [lightboxPhoto]);

  const stopCameraStream = () => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  };

  const handleCloseCamera = () => {
    stopCameraStream();
    setCameraModalOpen(false);
    setCameraError('');
  };

  const handleOpenCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      cameraInputRef.current?.click();
      return;
    }
    try {
      setCameraModalOpen(true);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {facingMode: {ideal: 'environment'}, width: {ideal: 1920}, height: {ideal: 1080}},
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
    } catch {
      stopCameraStream();
      setCameraModalOpen(false);
      // Fallback cleanly to native mobile camera / file input
      cameraInputRef.current?.click();
    }
  };

  const handleShutterClick = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError('La cámara todavía no está lista. Espere un instante.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const capturedAt = new Date().toISOString();
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const stamp = capturedAt.replace(/[:.]/g, '-').slice(0, 19);
        const previewUrl = URL.createObjectURL(blob);
        stopCameraStream();
        setCameraModalOpen(false);
        setCaptionInput('');
        setPendingCapture({
          blob,
          previewUrl,
          fileName: `FOTO_${stamp}.jpg`,
          mimeType: 'image/jpeg',
          capturedAt,
        });
      },
      'image/jpeg',
      0.9,
    );
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const capturedAt = new Date().toISOString();
    const previewUrl = URL.createObjectURL(file);
    setCaptionInput('');
    setPendingCapture({
      blob: file,
      previewUrl,
      fileName: file.name || `FOTO_${capturedAt.replace(/[:.]/g, '-').slice(0, 19)}.jpg`,
      mimeType: file.type || 'image/jpeg',
      capturedAt,
    });
    if (cameraInputRef.current) cameraInputRef.current.value = '';
    if (galleryInputRef.current) galleryInputRef.current.value = '';
  };

  const handleCancelPendingPhoto = () => {
    if (pendingCapture?.previewUrl) {
      URL.revokeObjectURL(pendingCapture.previewUrl);
    }
    setPendingCapture(null);
    setCaptionInput('');
  };

  const handleSavePendingPhoto = async () => {
    if (!pendingCapture || !selectedMonth) return;
    setSavingPhoto(true);
    try {
      const record: PhotoRecord = {
        id: generateId(),
        workId,
        monthId: selectedMonth.id,
        fileName: pendingCapture.fileName,
        mimeType: pendingCapture.mimeType,
        sizeBytes: pendingCapture.blob.size,
        caption: captionInput.trim() || undefined,
        capturedAt: pendingCapture.capturedAt,
        blob: pendingCapture.blob,
      };
      await onSavePhoto(record, selectedMonth);
      URL.revokeObjectURL(pendingCapture.previewUrl);
      setPendingCapture(null);
      setCaptionInput('');
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleCreateMonthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMonthError('');
    if (!/^\d{4}-\d{2}$/.test(newYearMonth)) {
      setMonthError('Seleccione un mes y año válidos.');
      return;
    }
    const exists = sortedMonths.some((m) => m.yearMonth === newYearMonth);
    if (exists) {
      setMonthError(`Ya existe un registro fotográfico para ${formatMonthLabelES(newYearMonth)}.`);
      return;
    }
    const newMonth: PhotoMonth = {
      id: generateId(),
      workId,
      yearMonth: newYearMonth,
      label: formatMonthLabelES(newYearMonth),
      createdAt: new Date().toISOString(),
    };
    await onCreateMonth(newMonth);
    setShowNewMonthModal(false);
    setSelectedMonthId(newMonth.id);
  };

  const handleOpenLightbox = (photo: PhotoRecord) => {
    if (lightboxPhoto?.url) URL.revokeObjectURL(lightboxPhoto.url);
    setLightboxPhoto({photo, url: URL.createObjectURL(photo.blob)});
  };

  const handleDownloadPhoto = (photo: PhotoRecord) => {
    const url = URL.createObjectURL(photo.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = photo.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const suggestNextUnusedMonth = (): string => {
    const current = currentYearMonth();
    if (!sortedMonths.some((m) => m.yearMonth === current)) return current;
    const latest = sortedMonths[0].yearMonth;
    const [y, m] = latest.split('-').map(Number);
    const nextDate = new Date(y, m, 1);
    return `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-4">
      {/* Hidden native inputs for mobile camera capture & file selection */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileSelected}
        className="hidden"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/*"
        onChange={handleFileSelected}
        className="hidden"
      />

      {!selectedMonth ? (
        /* Months Overview */
        <>
          <div className="flex flex-col gap-3 rounded-xl border border-[#D8E2E6] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-semibold text-[#0F3D4C]">
                Registro fotográfico mensual
              </h3>
              <p className="mt-1 text-xs text-[#526770]">
                Organice las fotografías de avance y verificaciones de obra por mes. Cada toma guarda su fecha y hora debajo de la imagen.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setNewYearMonth(suggestNextUnusedMonth());
                setMonthError('');
                setShowNewMonthModal(true);
              }}
              className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#0F3D4C] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#145B6E] shrink-0"
            >
              <CalendarPlus className="h-4 w-4" />
              <span>Generar nuevo mes de registro fotográfico</span>
            </button>
          </div>

          {sortedMonths.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#C2D0D6] bg-white px-6 py-12 text-center">
              <Camera className="h-9 w-9 text-[#7A8F99]" />
              <h4 className="mt-3 text-sm font-semibold text-[#0F3D4C]">
                No hay meses de registro fotográfico creados
              </h4>
              <p className="mt-1 max-w-md text-xs text-[#526770]">
                Presione &ldquo;Generar nuevo mes de registro fotográfico&rdquo; para comenzar a tomar y almacenar fotografías organizadas por mes.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {sortedMonths.map((month) => {
                const count = photos.filter((p) => p.monthId === month.id).length;
                const latestPhoto = photos
                  .filter((p) => p.monthId === month.id)
                  .sort((a, b) => b.capturedAt.localeCompare(a.capturedAt))[0];

                return (
                  <article
                    key={month.id}
                    className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#D8E2E6] bg-white transition-shadow hover:shadow-md"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedMonthId(month.id)}
                      className="block w-full text-left"
                    >
                      <div className="aspect-[16/10] w-full overflow-hidden bg-[#F0F5F7]">
                        {latestPhoto ? (
                          <PhotoThumbnail
                            photo={latestPhoto}
                            className="h-full w-full object-cover transition-transform duration-200 hover:scale-[1.02]"
                          />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center text-[#7A8F99]">
                            <Camera className="h-7 w-7" />
                            <span className="mt-1 text-xs">Sin fotografías</span>
                          </div>
                        )}
                      </div>
                      <div className="px-4 pt-3.5 pb-2">
                        <div className="flex items-center justify-between gap-2 text-xs text-[#526770]">
                          <span className="font-mono">{month.yearMonth}</span>
                          <span className="tabular-nums">
                            {count} {count === 1 ? 'foto' : 'fotos'}
                          </span>
                        </div>
                        <h4 className="mt-1 text-base font-semibold text-[#0F3D4C]">
                          {month.label}
                        </h4>
                      </div>
                    </button>

                    <div className="flex items-center justify-between border-t border-[#EFF4F6] px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => setSelectedMonthId(month.id)}
                        className="text-xs font-semibold text-[#145B6E] hover:text-[#0F3D4C]"
                      >
                        Abrir registro del mes
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMonth(month)}
                        className="rounded-md p-1.5 text-[#526770] transition-colors hover:bg-red-50 hover:text-red-700"
                        title={`Eliminar mes ${month.label}`}
                        aria-label={`Eliminar mes ${month.label}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* Inside Selected Month View */
        <>
          <div className="flex flex-col gap-4 rounded-xl border border-[#D8E2E6] bg-white p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <button
                  type="button"
                  onClick={() => setSelectedMonthId(null)}
                  className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#145B6E] hover:text-[#0F3D4C]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Volver a todos los meses</span>
                </button>
                <h3 className="text-lg font-bold text-[#0F3D4C]">
                  {selectedMonth.label}
                </h3>
                <p className="text-xs text-[#526770] tabular-nums">
                  {monthPhotos.length} {monthPhotos.length === 1 ? 'fotografía' : 'fotografías'} · Orden:{' '}
                  {sortOrder === 'recientes' ? 'más recientes arriba' : 'más viejas arriba'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenCamera}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#0F3D4C] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#145B6E]"
                >
                  <Camera className="h-4 w-4" />
                  <span>Tomar fotografía</span>
                </button>
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-[#0F3D4C] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0F3D4C] transition-colors hover:bg-[#EFF5F7]"
                >
                  <ImagePlus className="h-4 w-4" />
                  <span>Cargar imagen</span>
                </button>
              </div>
            </div>

            {/* View mode + Sort toggle bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFF4F6] pt-3.5">
              <button
                type="button"
                onClick={() =>
                  setSortOrder((prev) => (prev === 'recientes' ? 'viejas' : 'recientes'))
                }
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-[#CBD6DC] bg-[#F8FAFB] px-3 py-1.5 text-xs font-medium text-[#0F3D4C] transition-colors hover:bg-[#EFF5F7]"
              >
                <ArrowDownUp className="h-3.5 w-3.5 text-[#145B6E]" />
                <span>
                  {sortOrder === 'recientes'
                    ? 'Orden: Recientes primero'
                    : 'Orden: Viejas primero'}
                </span>
              </button>

              <div className="inline-flex items-center rounded-lg border border-[#D8E2E6] bg-[#F8FAFB] p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('galeria')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    viewMode === 'galeria'
                      ? 'bg-white text-[#0F3D4C] shadow-xs'
                      : 'text-[#526770] hover:text-[#0F3D4C]'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span>Galería</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('lista')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    viewMode === 'lista'
                      ? 'bg-white text-[#0F3D4C] shadow-xs'
                      : 'text-[#526770] hover:text-[#0F3D4C]'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  <span>Lista</span>
                </button>
              </div>
            </div>
          </div>

          {monthPhotos.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#C2D0D6] bg-white px-6 py-12 text-center">
              <Camera className="h-8 w-8 text-[#7A8F99]" />
              <h4 className="mt-2.5 text-sm font-semibold text-[#0F3D4C]">
                Todavía no hay fotografías en {selectedMonth.label}
              </h4>
              <p className="mt-1 text-xs text-[#526770]">
                Utilice &ldquo;Tomar fotografía&rdquo; o &ldquo;Cargar imagen&rdquo; para agregar registros. Las últimas tomas aparecerán arriba.
              </p>
            </div>
          ) : viewMode === 'galeria' ? (
            /* Galería view — text strictly OUTSIDE and BELOW the photograph */
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {monthPhotos.map((photo) => (
                <figure
                  key={photo.id}
                  className="overflow-hidden rounded-xl border border-[#D8E2E6] bg-white transition-shadow hover:shadow-md"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#F0F5F7]">
                    <PhotoThumbnail
                      photo={photo}
                      onClick={() => handleOpenLightbox(photo)}
                      className="h-full w-full cursor-zoom-in object-cover"
                    />
                  </div>
                  <figcaption className="flex items-start justify-between gap-2 border-t border-[#EFF4F6] px-3.5 py-2.5">
                    <div className="min-w-0">
                      <div className="font-mono text-[11px] font-medium text-[#334E58] tabular-nums">
                        {formatDateTimeES(photo.capturedAt)}
                      </div>
                      {photo.caption && (
                        <div className="mt-0.5 truncate text-xs text-[#526770]" title={photo.caption}>
                          {photo.caption}
                        </div>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => handleDownloadPhoto(photo)}
                        className="rounded p-1.5 text-[#526770] hover:bg-[#EFF5F7] hover:text-[#0F3D4C]"
                        title="Descargar fotografía"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePhoto(photo)}
                        className="rounded p-1.5 text-[#526770] hover:bg-red-50 hover:text-red-700"
                        title="Eliminar fotografía"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </figcaption>
                </figure>
              ))}
            </div>
          ) : (
            /* Lista view */
            <div className="overflow-x-auto rounded-xl border border-[#D8E2E6] bg-white">
              <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#D8E2E6] bg-[#F8FAFB] font-semibold text-[#334E58]">
                    <th className="px-4 py-3">Fotografía</th>
                    <th className="px-4 py-3">Fecha y hora de la toma</th>
                    <th className="px-4 py-3">Observación / Archivo</th>
                    <th className="px-4 py-3 text-right">Tamaño</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFF4F6]">
                  {monthPhotos.map((photo) => (
                    <tr key={photo.id} className="hover:bg-[#F8FAFB]">
                      <td className="px-4 py-2.5">
                        <div className="h-12 w-16 overflow-hidden rounded-md border border-[#D8E2E6] bg-[#F0F5F7]">
                          <PhotoThumbnail
                            photo={photo}
                            onClick={() => handleOpenLightbox(photo)}
                            className="h-full w-full cursor-zoom-in object-cover"
                          />
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono font-medium text-[#0F3D4C] tabular-nums">
                        {formatDateTimeES(photo.capturedAt)}
                      </td>
                      <td className="px-4 py-2.5 text-[#334E58]">
                        {photo.caption || photo.fileName}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-[#526770] tabular-nums">
                        {formatFileSize(photo.sizeBytes)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDownloadPhoto(photo)}
                            className="rounded p-1.5 text-[#526770] hover:bg-[#EFF5F7] hover:text-[#0F3D4C]"
                            title="Descargar"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeletePhoto(photo)}
                            className="rounded p-1.5 text-[#526770] hover:bg-red-50 hover:text-red-700"
                            title="Eliminar"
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
        </>
      )}

      {/* Create New Month Modal */}
      {showNewMonthModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F3D4C]/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateMonthSubmit}
            className="w-full max-w-sm rounded-xl border border-[#D8E2E6] bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-semibold text-[#0F3D4C]">
                  Nuevo mes de registro fotográfico
                </h3>
                <p className="mt-1 text-xs text-[#526770]">
                  Seleccione el mes y año para agrupar las fotografías de esta obra.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewMonthModal(false)}
                className="rounded-lg p-1 text-[#526770] hover:bg-[#F4F7F8]"
                aria-label="Cerrar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4">
              <label className="mb-1.5 block text-xs font-semibold text-[#334E58]">
                Mes y año
              </label>
              <input
                type="month"
                value={newYearMonth}
                onChange={(e) => setNewYearMonth(e.target.value)}
                required
                className="w-full rounded-lg border border-[#CBD6DC] px-3 py-2 text-sm text-[#142329] focus:border-[#0EA5E9] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20"
              />
              {monthError && <p className="mt-1.5 text-xs text-red-700">{monthError}</p>}
            </div>

            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewMonthModal(false)}
                className="rounded-lg border border-[#D8E2E6] bg-white px-4 py-2 text-xs font-medium text-[#142329] hover:bg-[#F4F7F8]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0F3D4C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#145B6E]"
              >
                Crear mes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Live Camera Capture Modal */}
      {cameraModalOpen && (
        <div
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-[#0F1F26]/90 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl overflow-hidden rounded-xl border border-white/15 bg-[#0F3D4C] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-white">
              <span className="text-sm font-semibold">Tomar fotografía</span>
              <button
                type="button"
                onClick={handleCloseCamera}
                className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 hover:text-white"
                aria-label="Cerrar cámara"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="relative flex aspect-[4/3] w-full items-center justify-center bg-black">
              <video
                ref={videoRef}
                playsInline
                autoPlay
                muted
                className="h-full w-full object-cover"
              />
            </div>
            {cameraError && (
              <p className="bg-amber-900/60 px-4 py-2 text-xs text-amber-100">{cameraError}</p>
            )}
            <div className="flex items-center justify-center gap-4 px-4 py-4">
              <button
                type="button"
                onClick={handleCloseCamera}
                className="rounded-lg border border-white/25 px-4 py-2.5 text-xs font-medium text-white hover:bg-white/10"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleShutterClick}
                className="inline-flex items-center gap-2 rounded-lg bg-white px-6 py-2.5 text-sm font-semibold text-[#0F3D4C] hover:bg-[#E0F2FE]"
              >
                <Camera className="h-4 w-4" />
                <span>Capturar foto</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Preview Modal: EXACTLY 2 buttons (Guardar / Cancelar) + date/time BELOW outside image */}
      {pendingCapture && (
        <div
          className="fixed inset-0 z-[65] flex items-center justify-center bg-[#0F3D4C]/65 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl overflow-hidden rounded-xl border border-[#D8E2E6] bg-white shadow-2xl">
            <div className="bg-[#0F1F26]">
              <img
                src={pendingCapture.previewUrl}
                alt="Vista previa de la fotografía capturada"
                className="max-h-[58vh] w-full object-contain"
              />
            </div>

            {/* Text strictly OUTSIDE and BELOW the photo */}
            <div className="space-y-3 p-5">
              <div className="font-mono text-xs font-medium text-[#334E58] tabular-nums">
                Fecha y hora de la toma: {formatDateTimeES(pendingCapture.capturedAt)}
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#526770]">
                  Observación o ubicación (opcional)
                </label>
                <input
                  type="text"
                  value={captionInput}
                  onChange={(e) => setCaptionInput(e.target.value)}
                  placeholder="Ej.: Excavación zanja calle Belgrano prog. 0+240"
                  className="w-full rounded-lg border border-[#CBD6DC] px-3 py-2 text-sm text-[#142329] focus:border-[#0EA5E9] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleCancelPendingPhoto}
                  disabled={savingPhoto}
                  className="min-w-[112px] rounded-lg border border-[#CBD6DC] bg-white px-5 py-2.5 text-sm font-medium text-[#142329] transition-colors hover:bg-[#F4F7F8]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSavePendingPhoto}
                  disabled={savingPhoto}
                  className="min-w-[112px] rounded-lg bg-[#0F3D4C] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#145B6E] disabled:opacity-60"
                >
                  {savingPhoto ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal: photo clean, timestamp outside and below */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0F1F26]/85 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            URL.revokeObjectURL(lightboxPhoto.url);
            setLightboxPhoto(null);
          }}
        >
          <div
            className="w-full max-w-4xl overflow-hidden rounded-xl border border-[#D8E2E6] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-black">
              <img
                src={lightboxPhoto.url}
                alt={lightboxPhoto.photo.caption || 'Fotografía de obra'}
                className="max-h-[75vh] w-full object-contain"
              />
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-[#EFF4F6] px-5 py-3.5">
              <div className="min-w-0">
                <div className="font-mono text-xs font-semibold text-[#0F3D4C] tabular-nums">
                  {formatDateTimeES(lightboxPhoto.photo.capturedAt)}
                </div>
                {lightboxPhoto.photo.caption && (
                  <p className="mt-0.5 text-sm text-[#526770]">{lightboxPhoto.photo.caption}</p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownloadPhoto(lightboxPhoto.photo)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F3D4C] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#145B6E]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Descargar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(lightboxPhoto.url);
                    setLightboxPhoto(null);
                  }}
                  className="rounded-lg border border-[#D8E2E6] p-1.5 text-[#526770] hover:bg-[#F4F7F8]"
                  aria-label="Cerrar vista"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
