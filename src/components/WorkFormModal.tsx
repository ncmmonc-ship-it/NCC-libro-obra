import {useEffect, useState} from 'react';
import {X} from 'lucide-react';
import type {CatalogData, Work, WorkStatus} from '../types/domain';
import {addCalendarDays, formatDateES, generateId, todayISO} from '../utils/format';
import {WORK_TYPE_OPTIONS, resolveWorkTypeMeta} from '../utils/workMeta';
import {WorkTypeIcon} from './WorkTypeIcon';

interface WorkFormModalProps {
  open: boolean;
  initialWork: Work | null;
  catalog: CatalogData;
  onSave: (work: Work) => Promise<void> | void;
  onClose: () => void;
}

export function WorkFormModal({
  open,
  initialWork,
  catalog,
  onSave,
  onClose,
}: WorkFormModalProps) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [type, setType] = useState(WORK_TYPE_OPTIONS[0].label);
  const [previousCode, setPreviousCode] = useState('');
  const [executiveProjectNumber, setExecutiveProjectNumber] = useState('');
  const [expedienteNumber, setExpedienteNumber] = useState('');
  const [gespNumber, setGespNumber] = useState('');

  const [client, setClient] = useState('');
  const [contractor, setContractor] = useState('');
  const [contractAmount, setContractAmount] = useState('');
  const [technicalRep, setTechnicalRep] = useState('');

  const [startDate, setStartDate] = useState(todayISO());
  const [termDays, setTermDays] = useState('180');
  const [manualEndDate, setManualEndDate] = useState(false);
  const [endDate, setEndDate] = useState('');
  const [actDate, setActDate] = useState(todayISO());

  const [departmentHead, setDepartmentHead] = useState('');
  const [inspector, setInspector] = useState('');
  const [inspectorPhone, setInspectorPhone] = useState('');
  const [inspectorEmail, setInspectorEmail] = useState('');

  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<WorkStatus>('Activa');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (initialWork) {
      setName(initialWork.name);
      setCode(initialWork.code);
      setType(resolveWorkTypeMeta(initialWork.type).label);
      setPreviousCode(initialWork.previousCode || '');
      setExecutiveProjectNumber(initialWork.executiveProjectNumber || '');
      setExpedienteNumber(initialWork.expedienteNumber || '');
      setGespNumber(initialWork.gespNumber || '');
      setClient(initialWork.client || '');
      setContractor(initialWork.contractor || '');
      setContractAmount(
        initialWork.contractAmount !== null && initialWork.contractAmount !== undefined
          ? String(initialWork.contractAmount)
          : '',
      );
      setTechnicalRep(initialWork.technicalRep || '');
      setStartDate(initialWork.startDate || todayISO());
      setTermDays(initialWork.termDays !== null ? String(initialWork.termDays) : '');
      setManualEndDate(Boolean(initialWork.manualEndDate));
      setEndDate(initialWork.endDate || '');
      setActDate(initialWork.actDate || '');
      setDepartmentHead(initialWork.departmentHead || '');
      setInspector(initialWork.inspector || '');
      setInspectorPhone(initialWork.inspectorPhone || '');
      setInspectorEmail(initialWork.inspectorEmail || '');
      setLocation(initialWork.location || '');
      setDescription(initialWork.description || '');
      setStatus(initialWork.status);
    } else {
      const today = todayISO();
      setName('');
      setCode('');
      setType(WORK_TYPE_OPTIONS[0].label);
      setPreviousCode('');
      setExecutiveProjectNumber('');
      setExpedienteNumber('');
      setGespNumber('');
      setClient(catalog.clients[0]?.name || '');
      setContractor('');
      setContractAmount('');
      setTechnicalRep('');
      setStartDate(today);
      setTermDays('180');
      setManualEndDate(false);
      setEndDate(addCalendarDays(today, 180));
      setActDate(today);
      setDepartmentHead('');
      setInspector('');
      setInspectorPhone('');
      setInspectorEmail('');
      setLocation('');
      setDescription('');
      setStatus('Activa');
    }
  }, [open, initialWork, catalog.clients]);

  useEffect(() => {
    if (!manualEndDate && startDate && termDays !== '') {
      const daysNum = Number(termDays);
      if (Number.isFinite(daysNum) && daysNum >= 0) {
        setEndDate(addCalendarDays(startDate, daysNum));
      }
    }
  }, [startDate, termDays, manualEndDate]);

  if (!open) return null;

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = 'Ingrese el nombre de la obra.';
    if (!code.trim()) next.code = 'Ingrese el código de obra.';
    if (!client.trim()) next.client = 'Indique el comitente.';
    if (!contractor.trim()) next.contractor = 'Indique la empresa contratista.';
    if (contractAmount.trim() !== '') {
      const amt = Number(contractAmount.replace(',', '.'));
      if (Number.isNaN(amt) || amt < 0) {
        next.contractAmount = 'Ingrese un monto numérico válido.';
      }
    }
    if (termDays.trim() !== '') {
      const days = Number(termDays);
      if (Number.isNaN(days) || days < 0 || !Number.isInteger(days)) {
        next.termDays = 'Ingrese un número entero de días corridos.';
      }
    }
    if (inspectorEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inspectorEmail.trim())) {
      next.inspectorEmail = 'El correo electrónico no tiene un formato válido.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      const now = new Date().toISOString();
      const parsedAmount =
        contractAmount.trim() === '' ? null : Number(contractAmount.replace(',', '.'));
      const parsedDays = termDays.trim() === '' ? null : Number(termDays);
      const computedEnd = manualEndDate
        ? endDate
        : startDate && parsedDays !== null
          ? addCalendarDays(startDate, parsedDays)
          : endDate;

      const work: Work = {
        id: initialWork?.id || generateId(),
        name: name.trim(),
        code: code.trim(),
        type: type.trim(),
        previousCode: previousCode.trim(),
        executiveProjectNumber: executiveProjectNumber.trim(),
        expedienteNumber: expedienteNumber.trim(),
        gespNumber: gespNumber.trim(),
        client: client.trim(),
        contractor: contractor.trim(),
        contractAmount: parsedAmount,
        technicalRep: technicalRep.trim(),
        startDate,
        termDays: parsedDays,
        endDate: computedEnd,
        manualEndDate,
        actDate,
        departmentHead: departmentHead.trim(),
        inspector: inspector.trim(),
        inspectorPhone: inspectorPhone.trim(),
        inspectorEmail: inspectorEmail.trim(),
        location: location.trim(),
        description: description.trim(),
        status,
        createdAt: initialWork?.createdAt || now,
        updatedAt: now,
      };
      await onSave(work);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full rounded-lg border border-[#CBD6DC] bg-white px-3 py-2 text-sm text-[#142329] transition-colors placeholder:text-[#8499A3] focus:border-[#0EA5E9] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20';
  const labelCls = 'mb-1 block text-xs font-semibold text-[#334E58]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F3D4C]/45 p-3 sm:p-6 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#D8E2E6] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#D8E2E6] bg-[#F8FAFB] px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-[#0F3D4C]">
              {initialWork ? 'Editar información de obra' : 'Registrar nueva obra'}
            </h2>
            <p className="mt-0.5 text-xs text-[#526770]">
              Complete los datos técnicos, contractuales y responsables de inspección.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[#526770] transition-colors hover:bg-[#E7EEF1] hover:text-[#0F3D4C]"
            aria-label="Cerrar formulario"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable form */}
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-7 overflow-y-auto px-6 py-6">
            {/* Sección 1: Identificación */}
            <section>
              <h3 className="mb-3.5 border-b border-[#E7EEF1] pb-2 text-sm font-semibold text-[#0F3D4C]">
                Identificación
              </h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                <div className="md:col-span-8">
                  <label className={labelCls}>Nombre de la obra *</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={inputCls}
                    placeholder="Ej.: Ampliación Red de Agua Potable — Sector Sur"
                  />
                  {errors.name && <p className="mt-1 text-xs text-red-700">{errors.name}</p>}
                </div>
                <div className="md:col-span-4">
                  <label className={labelCls}>Código de obra *</label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className={`${inputCls} font-mono`}
                    placeholder="SAN-2026-015"
                  />
                  {errors.code && <p className="mt-1 text-xs text-red-700">{errors.code}</p>}
                </div>

                <div className="md:col-span-5">
                  <label className={labelCls}>Tipo de obra</label>
                  <div className="flex items-center gap-2">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#D8E2E6] bg-[#F8FAFB]">
                      <WorkTypeIcon
                        code={resolveWorkTypeMeta(type).code}
                        className="h-5 w-5 shrink-0"
                      />
                    </div>
                    <select
                      value={type}
                      onChange={(e) => setType(e.target.value)}
                      className={inputCls}
                    >
                      {WORK_TYPE_OPTIONS.map((wt) => (
                        <option key={wt.code} value={wt.label}>
                          {wt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="md:col-span-3">
                  <label className={labelCls}>Código anterior</label>
                  <input
                    type="text"
                    value={previousCode}
                    onChange={(e) => setPreviousCode(e.target.value)}
                    className={`${inputCls} font-mono`}
                    placeholder="Opcional"
                  />
                </div>
                <div className="md:col-span-4">
                  <label className={labelCls}>N.º proyecto ejecutivo</label>
                  <input
                    type="text"
                    value={executiveProjectNumber}
                    onChange={(e) => setExecutiveProjectNumber(e.target.value)}
                    className={`${inputCls} font-mono`}
                    placeholder="PE-2026-000"
                  />
                </div>

                <div className="md:col-span-6">
                  <label className={labelCls}>N.º de expediente</label>
                  <input
                    type="text"
                    value={expedienteNumber}
                    onChange={(e) => setExpedienteNumber(e.target.value)}
                    className={`${inputCls} font-mono`}
                    placeholder="EXP-0000-000000/2026"
                  />
                </div>
                <div className="md:col-span-6">
                  <label className={labelCls}>N.º de obra en GESP</label>
                  <input
                    type="text"
                    value={gespNumber}
                    onChange={(e) => setGespNumber(e.target.value)}
                    className={`${inputCls} font-mono`}
                    placeholder="GESP-00000"
                  />
                </div>
              </div>
            </section>

            {/* Sección 2: Información contractual */}
            <section>
              <h3 className="mb-3.5 border-b border-[#E7EEF1] pb-2 text-sm font-semibold text-[#0F3D4C]">
                Información contractual
              </h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className={labelCls}>Comitente *</label>
                  <input
                    type="text"
                    list="catalog-clients-list"
                    value={client}
                    onChange={(e) => setClient(e.target.value)}
                    className={inputCls}
                    placeholder="Organismo o ente comitente"
                  />
                  <datalist id="catalog-clients-list">
                    {catalog.clients.map((c) => (
                      <option key={c.id} value={c.name} />
                    ))}
                  </datalist>
                  {errors.client && <p className="mt-1 text-xs text-red-700">{errors.client}</p>}
                </div>
                <div>
                  <label className={labelCls}>Contratista *</label>
                  <input
                    type="text"
                    list="catalog-contractors-list"
                    value={contractor}
                    onChange={(e) => setContractor(e.target.value)}
                    className={inputCls}
                    placeholder="Empresa adjudicataria"
                  />
                  <datalist id="catalog-contractors-list">
                    {catalog.contractors.map((c) => (
                      <option key={c.id} value={c.name} />
                    ))}
                  </datalist>
                  {errors.contractor && (
                    <p className="mt-1 text-xs text-red-700">{errors.contractor}</p>
                  )}
                </div>
                <div>
                  <label className={labelCls}>Monto de obra (IVA incluido)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={contractAmount}
                    onChange={(e) => setContractAmount(e.target.value)}
                    className={`${inputCls} tabular-nums`}
                    placeholder="0.00"
                  />
                  {errors.contractAmount && (
                    <p className="mt-1 text-xs text-red-700">{errors.contractAmount}</p>
                  )}
                </div>
                <div>
                  <label className={labelCls}>Representante técnico</label>
                  <input
                    type="text"
                    list="catalog-reps-list"
                    value={technicalRep}
                    onChange={(e) => setTechnicalRep(e.target.value)}
                    className={inputCls}
                    placeholder="Profesional designado por la contratista"
                  />
                  <datalist id="catalog-reps-list">
                    {catalog.technicalReps.map((r) => (
                      <option key={r.id} value={r.name} />
                    ))}
                  </datalist>
                </div>
              </div>
            </section>

            {/* Sección 3: Información temporal */}
            <section>
              <h3 className="mb-3.5 border-b border-[#E7EEF1] pb-2 text-sm font-semibold text-[#0F3D4C]">
                Información temporal
              </h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                <div className="md:col-span-3">
                  <label className={labelCls}>Fecha de inicio</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className={inputCls}
                  />
                  <span className="mt-1 block text-[11px] text-[#647982] tabular-nums">
                    {formatDateES(startDate)}
                  </span>
                </div>
                <div className="md:col-span-3">
                  <label className={labelCls}>Plazo (días corridos)</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={termDays}
                    onChange={(e) => setTermDays(e.target.value)}
                    className={`${inputCls} tabular-nums`}
                    placeholder="180"
                  />
                  {errors.termDays && (
                    <p className="mt-1 text-xs text-red-700">{errors.termDays}</p>
                  )}
                </div>
                <div className="md:col-span-3">
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-semibold text-[#334E58]">
                      Fecha de terminación
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-[#145B6E]">
                      <input
                        type="checkbox"
                        checked={manualEndDate}
                        onChange={(e) => setManualEndDate(e.target.checked)}
                        className="rounded border-[#CBD6DC]"
                      />
                      Manual
                    </label>
                  </div>
                  <input
                    type="date"
                    value={endDate}
                    readOnly={!manualEndDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className={`${inputCls} ${!manualEndDate ? 'bg-[#F4F7F8] text-[#526770]' : ''}`}
                  />
                  <span className="mt-1 block text-[11px] text-[#647982] tabular-nums">
                    {formatDateES(endDate)}
                    {!manualEndDate && endDate ? ' (calculada)' : ''}
                  </span>
                </div>
                <div className="md:col-span-3">
                  <label className={labelCls}>Fecha de acta</label>
                  <input
                    type="date"
                    value={actDate}
                    onChange={(e) => setActDate(e.target.value)}
                    className={inputCls}
                  />
                  <span className="mt-1 block text-[11px] text-[#647982] tabular-nums">
                    {formatDateES(actDate)}
                  </span>
                </div>
              </div>
            </section>

            {/* Sección 4: Responsables */}
            <section>
              <h3 className="mb-3.5 border-b border-[#E7EEF1] pb-2 text-sm font-semibold text-[#0F3D4C]">
                Responsables
              </h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className={labelCls}>Jefe del Departamento de Obras</label>
                  <input
                    type="text"
                    value={departmentHead}
                    onChange={(e) => setDepartmentHead(e.target.value)}
                    className={inputCls}
                    placeholder="Nombre y título profesional"
                  />
                </div>
                <div>
                  <label className={labelCls}>Inspector de obras</label>
                  <input
                    type="text"
                    value={inspector}
                    onChange={(e) => setInspector(e.target.value)}
                    className={inputCls}
                    placeholder="Nombre y título del inspector"
                  />
                </div>
                <div>
                  <label className={labelCls}>Celular del inspector</label>
                  <input
                    type="tel"
                    value={inspectorPhone}
                    onChange={(e) => setInspectorPhone(e.target.value)}
                    className={`${inputCls} tabular-nums`}
                    placeholder="+54 9 ..."
                  />
                </div>
                <div>
                  <label className={labelCls}>Correo electrónico del inspector</label>
                  <input
                    type="email"
                    value={inspectorEmail}
                    onChange={(e) => setInspectorEmail(e.target.value)}
                    className={inputCls}
                    placeholder="inspector@organismo.gob"
                  />
                  {errors.inspectorEmail && (
                    <p className="mt-1 text-xs text-red-700">{errors.inspectorEmail}</p>
                  )}
                </div>
              </div>
            </section>

            {/* Sección 5: Otros datos */}
            <section>
              <h3 className="mb-3.5 border-b border-[#E7EEF1] pb-2 text-sm font-semibold text-[#0F3D4C]">
                Otros datos
              </h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                <div className="md:col-span-8">
                  <label className={labelCls}>Ubicación</label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className={inputCls}
                    placeholder="Barrio, calles, localidad o progresivas"
                  />
                </div>
                <div className="md:col-span-4">
                  <label className={labelCls}>Estado de la obra</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as WorkStatus)}
                    className={inputCls}
                  >
                    <option value="Activa">Activa</option>
                    <option value="Finalizada">Finalizada</option>
                    <option value="Cancelada">Cancelada</option>
                  </select>
                </div>
                <div className="md:col-span-12">
                  <label className={labelCls}>Descripción</label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className={inputCls}
                    placeholder="Alcance técnico, longitudes de cañería, diámetros, componentes principales..."
                  />
                </div>
              </div>
            </section>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 border-t border-[#D8E2E6] bg-[#F8FAFB] px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="whitespace-nowrap rounded-lg border border-[#D8E2E6] bg-white px-4 py-2 text-sm font-medium text-[#142329] transition-colors hover:bg-[#F4F7F8]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="whitespace-nowrap rounded-lg bg-[#0F3D4C] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#145B6E] disabled:opacity-60"
            >
              {saving ? 'Guardando...' : initialWork ? 'Guardar cambios' : 'Crear obra'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
