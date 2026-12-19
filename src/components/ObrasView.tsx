import {useMemo, useState} from 'react';
import {
  ArrowRight,
  Building2,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type {DocRecord, ViewMode, Work, WorkStatus} from '../types/domain';
import {getWorkStatusMeta, resolveWorkTypeMeta} from '../utils/workMeta';
import {WorkTypeIcon} from './WorkTypeIcon';

interface ObrasViewProps {
  works: Work[];
  documents: DocRecord[];
  onCreateWork: () => void;
  onEditWork: (work: Work) => void;
  onDeleteWork: (work: Work) => void;
  onOpenWork: (workId: string) => void;
}

export function ObrasView({
  works,
  documents,
  onCreateWork,
  onEditWork,
  onDeleteWork,
  onOpenWork,
}: ObrasViewProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Todas' | WorkStatus>('Todas');
  const [viewMode, setViewMode] = useState<ViewMode>('mosaico');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [failedBgImages, setFailedBgImages] = useState<Record<string, boolean>>({});

  const docCountsByWork = useMemo(() => {
    const map = new Map<string, {actas: number; os: number; np: number}>();
    for (const d of documents) {
      const curr = map.get(d.workId) || {actas: 0, os: 0, np: 0};
      if (d.type === 'ACTA') curr.actas += 1;
      else if (d.type === 'ORDEN_SERVICIO') curr.os += 1;
      else if (d.type === 'NOTA_PEDIDO') curr.np += 1;
      map.set(d.workId, curr);
    }
    return map;
  }, [documents]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return works.filter((w) => {
      if (statusFilter !== 'Todas' && w.status !== statusFilter) return false;
      if (!q) return true;
      const typeMeta = resolveWorkTypeMeta(w.type);
      return (
        w.name.toLowerCase().includes(q) ||
        w.code.toLowerCase().includes(q) ||
        w.type.toLowerCase().includes(q) ||
        typeMeta.code.toLowerCase().includes(q) ||
        typeMeta.label.toLowerCase().includes(q) ||
        w.contractor.toLowerCase().includes(q) ||
        w.client.toLowerCase().includes(q) ||
        w.inspector.toLowerCase().includes(q) ||
        w.expedienteNumber.toLowerCase().includes(q)
      );
    });
  }, [works, query, statusFilter]);

  const activeCount = works.filter((w) => w.status === 'Activa').length;
  const finishedCount = works.filter((w) => w.status === 'Finalizada').length;
  const cancelledCount = works.filter((w) => w.status === 'Cancelada').length;

  return (
    <div className="space-y-6">
      {/* Institutional Hero Header */}
      <div className="relative overflow-hidden rounded-xl border border-[#D8E2E6] bg-[#0F3D4C]">
        {!heroImgFailed && (
          <img
            src="/src/assets/images/hero_sanitary_engineering_1797645081394.jpg"
            alt="Infraestructura sanitaria y obras civiles"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover object-center opacity-45"
          />
        )}
        <div className="relative bg-gradient-to-r from-[#0F3D4C]/95 via-[#0F3D4C]/82 to-[#145B6E]/60 px-6 py-7 sm:px-8 sm:py-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <h1 className="text-balance text-2xl font-bold tracking-tight text-white sm:text-3xl">
                LIBRO DE OBRA
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#E0F2FE] sm:text-base">
                Organiza tus obras y lleva al día sus actas, órdenes y notas desde un solo lugar.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-5 text-white sm:gap-6">
              <div>
                <div className="font-mono text-2xl font-semibold tabular-nums">{works.length}</div>
                <div className="text-xs text-[#BAE6FD]">Obras</div>
              </div>
              <div className="h-8 w-px bg-white/20" aria-hidden="true" />
              <div>
                <div className="font-mono text-2xl font-semibold tabular-nums">{activeCount}</div>
                <div className="text-xs text-[#BAE6FD]">Activas</div>
              </div>
              <div className="h-8 w-px bg-white/20" aria-hidden="true" />
              <div>
                <div className="font-mono text-2xl font-semibold tabular-nums">{finishedCount}</div>
                <div className="text-xs text-[#BAE6FD]">Finalizadas</div>
              </div>
              <div className="h-8 w-px bg-white/20" aria-hidden="true" />
              <div>
                <div className="font-mono text-2xl font-semibold tabular-nums">{cancelledCount}</div>
                <div className="text-xs text-[#BAE6FD]">Canceladas</div>
              </div>
              <div className="h-8 w-px bg-white/20" aria-hidden="true" />
              <div>
                <div className="font-mono text-2xl font-semibold tabular-nums">{documents.length}</div>
                <div className="text-xs text-[#BAE6FD]">Documentos</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Controls Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#D8E2E6] bg-white p-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647982]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar obra por nombre o tipo (AG, CL, OC)..."
              className="w-full rounded-lg border border-[#CBD6DC] bg-[#F8FAFB] py-2 pl-9 pr-3 text-sm text-[#142329] placeholder:text-[#7A8F99] focus:border-[#0EA5E9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20"
            />
          </div>

          <div
            className="inline-flex items-center gap-1 overflow-x-auto rounded-lg bg-[#EFF4F6] p-1"
            role="tablist"
            aria-label="Filtrar obras por estado"
          >
            {(['Todas', 'Activa', 'Finalizada', 'Cancelada'] as const).map((st) => (
              <button
                key={st}
                type="button"
                role="tab"
                aria-selected={statusFilter === st}
                onClick={() => setStatusFilter(st)}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  statusFilter === st
                    ? 'bg-white text-[#0F3D4C] shadow-xs'
                    : 'text-[#526770] hover:text-[#0F3D4C]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2.5 sm:justify-end">
          <div className="inline-flex items-center rounded-lg border border-[#D8E2E6] bg-[#F8FAFB] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('lista')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'lista'
                  ? 'bg-white text-[#0F3D4C] shadow-xs'
                  : 'text-[#526770] hover:text-[#0F3D4C]'
              }`}
              aria-label="Vista de lista"
            >
              <List className="h-3.5 w-3.5" />
              <span>Lista</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('mosaico')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'mosaico'
                  ? 'bg-white text-[#0F3D4C] shadow-xs'
                  : 'text-[#526770] hover:text-[#0F3D4C]'
              }`}
              aria-label="Vista de mosaico"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Mosaico</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onCreateWork}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#0F3D4C] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#145B6E]"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>Nueva obra</span>
          </button>
        </div>
      </div>

      {/* Empty state */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#C2D0D6] bg-white px-6 py-14 text-center">
          <Building2 className="h-10 w-10 text-[#647982]" />
          <h3 className="mt-3 text-base font-semibold text-[#0F3D4C]">
            {works.length === 0
              ? 'Todavía no hay obras registradas'
              : 'No se encontraron obras con los filtros aplicados'}
          </h3>
          <p className="mt-1 max-w-md text-sm text-[#526770]">
            {works.length === 0
              ? 'Cree su primera obra para administrar su Libro de Actas, Órdenes de Servicio, Notas de Pedido y adjuntos técnicos.'
              : 'Pruebe modificando el texto de búsqueda o cambiando el estado seleccionado.'}
          </p>
          {works.length === 0 && (
            <button
              type="button"
              onClick={onCreateWork}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#0F3D4C] px-4 py-2 text-sm font-medium text-white hover:bg-[#145B6E]"
            >
              <Plus className="h-4 w-4" />
              <span>Registrar primera obra</span>
            </button>
          )}
        </div>
      ) : viewMode === 'mosaico' ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((work) => {
            const counts = docCountsByWork.get(work.id) || {actas: 0, os: 0, np: 0};
            const typeMeta = resolveWorkTypeMeta(work.type);
            const statusMeta = getWorkStatusMeta(work.status);
            const bgFailed = Boolean(failedBgImages[typeMeta.bgImage]);

            return (
              <article
                key={work.id}
                className={`group relative flex min-h-[178px] flex-col justify-between overflow-hidden rounded-xl border bg-gradient-to-br ${typeMeta.fallbackGradientClass} ${typeMeta.borderClass} ${typeMeta.hoverBorderClass} p-5 transition-all hover:shadow-md`}
              >
                {/* Type-specific CAD background graphic */}
                {!bgFailed && (
                  <img
                    src={typeMeta.bgImage}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedBgImages((prev) => ({...prev, [typeMeta.bgImage]: true}))
                    }
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-85 transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                )}
                {/* Soft readability scrim so text always maintains strong contrast */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white via-white/90 via-45% to-white/15"
                />

                <div className="relative z-10">
                  {/* Status above work name + Work type with colored icon */}
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                    <span className={`font-semibold ${statusMeta.textColorClass}`}>
                      {statusMeta.label}
                    </span>
                    <span className="text-[#94A3B8]" aria-hidden="true">
                      ·
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 font-medium ${typeMeta.labelColorClass}`}
                    >
                      <WorkTypeIcon code={typeMeta.code} className="h-4 w-4 shrink-0" />
                      <span>{typeMeta.label}</span>
                    </span>
                  </div>

                  {/* Work name only */}
                  <h2 className="mt-2.5 max-w-[82%] text-balance text-lg font-bold leading-snug text-[#0F3D4C] sm:text-xl">
                    <button
                      type="button"
                      onClick={() => onOpenWork(work.id)}
                      className="text-left transition-colors hover:text-[#145B6E]"
                    >
                      {work.name}
                    </button>
                  </h2>
                </div>

                {/* Counts + Edit / Delete / Open */}
                <div className="relative z-10 mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#0F3D4C]/10 pt-3.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#334E58] tabular-nums">
                    <span>Actas: {counts.actas}</span>
                    <span className="text-[#94A3B8]" aria-hidden="true">
                      ·
                    </span>
                    <span>Órdenes: {counts.os}</span>
                    <span className="text-[#94A3B8]" aria-hidden="true">
                      ·
                    </span>
                    <span>Notas: {counts.np}</span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEditWork(work)}
                      className="rounded-lg bg-white/80 p-2 text-[#334E58] backdrop-blur-[1px] transition-colors hover:bg-white hover:text-[#0F3D4C]"
                      title="Editar obra"
                      aria-label="Editar obra"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteWork(work)}
                      className="rounded-lg bg-white/80 p-2 text-[#334E58] backdrop-blur-[1px] transition-colors hover:bg-red-50 hover:text-red-700"
                      title="Eliminar obra"
                      aria-label="Eliminar obra"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenWork(work.id)}
                      className="ml-1 inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0F3D4C] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#145B6E]"
                    >
                      <span>Abrir</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#D8E2E6] bg-white">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#D8E2E6] bg-[#F8FAFB] text-xs font-semibold text-[#334E58]">
                <th className="px-4 py-3">Tipo</th>
                <th className="px-4 py-3">Obra</th>
                <th className="px-4 py-3 text-right">Actas</th>
                <th className="px-4 py-3 text-right">Órdenes</th>
                <th className="px-4 py-3 text-right">Notas</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFF4F6]">
              {filtered.map((work) => {
                const counts = docCountsByWork.get(work.id) || {actas: 0, os: 0, np: 0};
                const typeMeta = resolveWorkTypeMeta(work.type);
                const statusMeta = getWorkStatusMeta(work.status);

                return (
                  <tr key={work.id} className="transition-colors hover:bg-[#F8FAFB]">
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${typeMeta.labelColorClass}`}
                        title={typeMeta.label}
                      >
                        <WorkTypeIcon code={typeMeta.code} className="h-4 w-4 shrink-0" />
                        <span>{typeMeta.code}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => onOpenWork(work.id)}
                        className="text-left font-semibold text-[#0F3D4C] hover:text-[#145B6E]"
                      >
                        {work.name}
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-[#334E58] tabular-nums">
                      {counts.actas}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-[#334E58] tabular-nums">
                      {counts.os}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-[#334E58] tabular-nums">
                      {counts.np}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold">
                      <span className={statusMeta.textColorClass}>{statusMeta.label}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditWork(work)}
                          className="rounded p-1.5 text-[#526770] hover:bg-[#EFF4F6] hover:text-[#0F3D4C]"
                          title="Editar"
                          aria-label="Editar obra"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteWork(work)}
                          className="rounded p-1.5 text-[#526770] hover:bg-red-50 hover:text-red-700"
                          title="Eliminar"
                          aria-label="Eliminar obra"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenWork(work.id)}
                          className="ml-1 rounded-md bg-[#0F3D4C] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#145B6E]"
                        >
                          Abrir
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
    </div>
  );
}
