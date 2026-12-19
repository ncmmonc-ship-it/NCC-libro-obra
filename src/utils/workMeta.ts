import type {WorkStatus, WorkTypeCode} from '../types/domain';

export interface WorkTypeMeta {
  code: WorkTypeCode;
  label: string;
  shortLabel: string;
  bgImage: string;
  borderClass: string;
  hoverBorderClass: string;
  tintClass: string;
  labelColorClass: string;
  fallbackGradientClass: string;
}

export const WORK_TYPE_OPTIONS: WorkTypeMeta[] = [
  {
    code: 'AG',
    label: 'Red de Agua (AG)',
    shortLabel: 'Red de Agua',
    bgImage: '/src/assets/images/work_bg_agua_barrio_v2_1797696903684.jpg',
    borderClass: 'border-[#BFDBFE]',
    hoverBorderClass: 'hover:border-[#60A5FA]',
    tintClass: 'bg-[#F8FBFF]',
    labelColorClass: 'text-[#1D4ED8]',
    fallbackGradientClass: 'from-[#EFF6FF] via-white to-white',
  },
  {
    code: 'CL',
    label: 'Red de Cloaca (CL)',
    shortLabel: 'Red de Cloaca',
    bgImage: '/src/assets/images/work_bg_cloaca_barrio_v2_1797696905533.jpg',
    borderClass: 'border-[#FECACA]',
    hoverBorderClass: 'hover:border-[#F87171]',
    tintClass: 'bg-[#FFF9F9]',
    labelColorClass: 'text-[#B91C1C]',
    fallbackGradientClass: 'from-[#FEF2F2] via-white to-white',
  },
  {
    code: 'AG-CL',
    label: 'Red de Agua y Cloaca (AG-CL)',
    shortLabel: 'Red de Agua y Cloaca',
    bgImage: '/src/assets/images/work_bg_agua_cloaca_barrio_1797696697910.jpg',
    borderClass: 'border-[#CBD5E1]',
    hoverBorderClass: 'hover:border-[#64748B]',
    tintClass: 'bg-[#FAFBFD]',
    labelColorClass: 'text-[#0F3D4C]',
    fallbackGradientClass: 'from-[#EFF6FF] via-white to-[#FEF2F2]',
  },
  {
    code: 'OC',
    label: 'Obra Civil (OC)',
    shortLabel: 'Obra Civil',
    bgImage: '/src/assets/images/work_bg_obra_civil_arq_1797696698239.jpg',
    borderClass: 'border-[#C5D8D0]',
    hoverBorderClass: 'hover:border-[#6E9887]',
    tintClass: 'bg-[#F8FBF9]',
    labelColorClass: 'text-[#3F6B5B]',
    fallbackGradientClass: 'from-[#EDF4F1] via-white to-white',
  },
];

export function resolveWorkTypeMeta(typeValue?: string | null): WorkTypeMeta {
  const raw = (typeValue || '').trim().toLowerCase();

  if (
    raw.includes('ag-cl') ||
    (raw.includes('agua') && raw.includes('cloac')) ||
    (raw.includes('agua') && raw.includes('saneamiento'))
  ) {
    return WORK_TYPE_OPTIONS[2];
  }
  if (
    raw.includes('(cl)') ||
    raw === 'cl' ||
    raw.includes('cloac') ||
    raw.includes('depuradora') ||
    raw.includes('desagüe') ||
    raw.includes('desague')
  ) {
    return WORK_TYPE_OPTIONS[1];
  }
  if (
    raw.includes('(ag)') ||
    raw === 'ag' ||
    raw.includes('agua') ||
    raw.includes('acueducto') ||
    raw.includes('potabilizadora')
  ) {
    return WORK_TYPE_OPTIONS[0];
  }
  return WORK_TYPE_OPTIONS[3];
}

export interface WorkStatusMeta {
  label: WorkStatus;
  textColorClass: string;
}

export function getWorkStatusMeta(status: WorkStatus): WorkStatusMeta {
  if (status === 'Finalizada') {
    return {label: 'Finalizada', textColorClass: 'text-[#15803D]'};
  }
  if (status === 'Cancelada') {
    return {label: 'Cancelada', textColorClass: 'text-[#B91C1C]'};
  }
  return {label: 'Activa', textColorClass: 'text-[#1D4ED8]'};
}
