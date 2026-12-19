import type {CatalogData, DocRecord, InstitutionalSettings, Work} from '../types/domain';
import {applyTemplateVariables} from '../utils/format';

export const DEFAULT_SETTINGS: InstitutionalSettings = {
  organizationName: 'Dirección Provincial de Agua y Saneamiento',
  departmentName: 'Departamento de Obras e Inspección',
  cityDefault: 'Ciudad Capital',
  electronicAddressHint: 'inspeccion.obras@organismo.gob',
};

export const DEFAULT_CATALOG: CatalogData = {
  updatedAt: '2026-12-18T00:00:00.000Z',
  actTemplates: [
    {
      id: 'acta-apertura-os',
      code: 'ACT-01',
      title: 'Acta de apertura de libros de actas y órdenes de servicio',
      defaultReferencePrefix: 'ACTA',
      defaultPlace: 'En obra / Sede del Departamento de Obras',
      contentHtml: `<p>En la localidad de <strong>{{LUGAR}}</strong>, a los <strong>{{FECHA_LARGA}}</strong>, se reúnen el/la Jefe del {{DEPARTAMENTO}}, <strong>{{JEFE_DEPARTAMENTO}}</strong>, el/la Inspector/a de Obras, <strong>{{INSPECTOR}}</strong>, en representación de <strong>{{COMITENTE}}</strong>, y el/la Representante Técnico/a, <strong>{{REPRESENTANTE_TECNICO}}</strong>, por la firma contratista <strong>{{CONTRATISTA}}</strong>, en el marco de la obra denominada <strong>"{{OBRA_NOMBRE}}"</strong> (Código: <strong>{{OBRA_CODIGO}}</strong>, Expediente N.º <strong>{{EXPEDIENTE}}</strong>, Proyecto Ejecutivo N.º <strong>{{PROYECTO_EJECUTIVO}}</strong>).</p>
<p>En este acto se procede a la <strong>apertura formal del Libro de Actas y del Libro de Órdenes de Servicio</strong> correspondientes a la obra de referencia, dejando constancia de que los mismos constan de hojas correlativas y numeradas, destinadas al registro oficial de todas las actuaciones, directivas técnicas, verificaciones y comunicaciones que emita la Inspección de Obras durante el desarrollo contractual.</p>
<p>Se deja establecido que:</p>
<ol>
<li>Todas las constancias asentadas en los presentes libros tendrán carácter fehaciente y serán de cumplimiento obligatorio conforme a lo establecido en los Pliegos de Bases y Condiciones Generales y Particulares.</li>
<li>La Empresa Contratista deberá garantizar la permanencia de los libros en el obrador y a disposición permanente de la Inspección de Obras.</li>
<li>El monto contractual asciende a <strong>{{MONTO_OBRA}}</strong> (IVA incluido), con un plazo de ejecución de <strong>{{PLAZO_DIAS}}</strong>.</li>
</ol>
<p>Previa lectura y ratificación de su contenido, las partes firman al pie en prueba de conformidad.</p>`,
    },
    {
      id: 'acta-apertura-np',
      code: 'ACT-02',
      title: 'Acta de apertura del libro de notas de pedido',
      defaultReferencePrefix: 'ACTA',
      defaultPlace: 'En obra / Sede del Departamento de Obras',
      contentHtml: `<p>En <strong>{{LUGAR}}</strong>, siendo el día <strong>{{FECHA_LARGA}}</strong>, se procede a labrar la presente Acta de Apertura del <strong>Libro de Notas de Pedido</strong> correspondiente a la obra <strong>"{{OBRA_NOMBRE}}"</strong> (Código: <strong>{{OBRA_CODIGO}}</strong>, Expediente N.º <strong>{{EXPEDIENTE}}</strong>, N.º GESP: <strong>{{GESP}}</strong>).</p>
<p>Intervienen en este acto por el Comitente (<strong>{{COMITENTE}}</strong>) el/la Inspector/a de Obras <strong>{{INSPECTOR}}</strong> y por la Contratista (<strong>{{CONTRATISTA}}</strong>) su Representante Técnico/a <strong>{{REPRESENTANTE_TECNICO}}</strong>.</p>
<p>El presente libro queda formalmente habilitado para canalizar las solicitudes, consultas técnicas, presentaciones de documentación, pedidos de aprobación de materiales, ampliaciones de plazo y toda otra comunicación formal dirigida por la Empresa Contratista hacia la Inspección de Obras.</p>
<ul>
<li>Toda Nota de Pedido deberá ser emitida con numeración correlativa, fecha, asunto claro y firma del Representante Técnico.</li>
<li>La sola presentación de una Nota de Pedido no implicará aprobación tácita hasta tanto exista pronunciamiento expreso mediante Orden de Servicio o Acta.</li>
<li>Se establece como canal de contacto de la Inspección el correo <strong>{{INSPECTOR_EMAIL}}</strong> y el teléfono <strong>{{INSPECTOR_CELULAR}}</strong>.</li>
</ul>
<p>Se cierra el presente acto firmando los intervinientes de plena conformidad.</p>`,
    },
    {
      id: 'acta-inicio-obra',
      code: 'ACT-03',
      title: 'Acta de inicio de obra',
      defaultReferencePrefix: 'ACTA',
      defaultPlace: 'Lugar de emplazamiento de la obra',
      contentHtml: `<p>En la ciudad/localidad de <strong>{{LUGAR}}</strong>, a los <strong>{{FECHA_LARGA}}</strong>, reunidos en el sitio de emplazamiento de la obra <strong>"{{OBRA_NOMBRE}}"</strong> (Código de Obra: <strong>{{OBRA_CODIGO}}</strong>, Expediente N.º <strong>{{EXPEDIENTE}}</strong>, Proyecto Ejecutivo N.º <strong>{{PROYECTO_EJECUTIVO}}</strong>), comparecen:</p>
<ul>
<li>Por el Comitente (<strong>{{COMITENTE}}</strong>): Jefe del {{DEPARTAMENTO}}, <strong>{{JEFE_DEPARTAMENTO}}</strong>, e Inspector/a de Obras, <strong>{{INSPECTOR}}</strong>.</li>
<li>Por la Empresa Contratista (<strong>{{CONTRATISTA}}</strong>): Representante Técnico/a, <strong>{{REPRESENTANTE_TECNICO}}</strong>.</li>
</ul>
<p>Habiéndose verificado el cumplimiento de los requisitos previos contractuales, se procede a dar <strong>INICIO FORMAL</strong> a los trabajos objeto del contrato, fijándose las siguientes fechas y condiciones:</p>
<ol>
<li><strong>Fecha de inicio de obra:</strong> {{FECHA_INICIO}}.</li>
<li><strong>Plazo de ejecución contractual:</strong> {{PLAZO_DIAS}}.</li>
<li><strong>Fecha prevista de terminación:</strong> {{FECHA_TERMINACION}}.</li>
<li><strong>Monto contractual (IVA incluido):</strong> {{MONTO_OBRA}}.</li>
<li><strong>Ubicación:</strong> {{UBICACION}}.</li>
</ol>
<p>La Inspección hace entrega formal del terreno/área de intervención a la Empresa Contratista, quien manifiesta recibirlo en condiciones aptas para la ejecución de los trabajos previstos en la documentación técnica y pliegos licitatorios.</p>
<p>En prueba de conformidad se suscribe la presente Acta de Inicio de Obra.</p>`,
    },
  ],
  orderTemplates: [
    {
      id: 'os-designacion-inspeccion',
      code: 'OS-01',
      title: 'Designación de inspección y domicilio electrónico',
      defaultPlace: 'Oficina de Inspección de Obras',
      contentHtml: `<p>Por medio de la presente Orden de Servicio N.º <strong>{{REFERENCIA}}</strong>, emitida en el marco de la obra <strong>"{{OBRA_NOMBRE}}"</strong> (Código: <strong>{{OBRA_CODIGO}}</strong>, Expediente N.º <strong>{{EXPEDIENTE}}</strong>), el {{DEPARTAMENTO}} comunica formalmente a la Empresa Contratista <strong>{{CONTRATISTA}}</strong> que ha sido designado/a como <strong>Inspector/a de Obras</strong> el/la profesional <strong>{{INSPECTOR}}</strong>, bajo la supervisión de <strong>{{JEFE_DEPARTAMENTO}}</strong>.</p>
<p>A todos los efectos de la coordinación operativa y las notificaciones digitales complementarias a los libros oficiales, se fijan los siguientes datos de contacto institucional:</p>
<ul>
<li><strong>Domicilio electrónico oficial de la Inspección:</strong> {{INSPECTOR_EMAIL}}</li>
<li><strong>Teléfono de contacto:</strong> {{INSPECTOR_CELULAR}}</li>
</ul>
<p>Se solicita a la Empresa Contratista que, dentro del plazo de <strong>48 horas hábiles</strong> contadas a partir de la recepción de la presente, informe mediante Nota de Pedido el domicilio electrónico constituido por su Representante Técnico (<strong>{{REPRESENTANTE_TECNICO}}</strong>), teléfono de guardia y nómina de responsables en obra.</p>`,
    },
    {
      id: 'os-calificacion-contratista',
      code: 'OS-02',
      title: 'Planilla de calificación de la empresa contratista',
      defaultPlace: 'Oficina de Inspección de Obras',
      contentHtml: `<p>Se notifica a la Empresa Contratista <strong>{{CONTRATISTA}}</strong> que, conforme a la normativa vigente de seguimiento contractual aplicable a la obra <strong>"{{OBRA_NOMBRE}}"</strong> (Código: <strong>{{OBRA_CODIGO}}</strong>), esta Inspección confeccionará periódicamente la <strong>Planilla de Calificación de Desempeño</strong>.</p>
<p>En dicha evaluación se ponderarán los siguientes criterios técnicos y administrativos:</p>
<ol>
<li>Cumplimiento del plan de trabajos y curva de inversión aprobada.</li>
<li>Calidad de materiales, equipos y mano de obra empleada en las redes e instalaciones.</li>
<li>Cumplimiento en tiempo y forma de las Órdenes de Servicio emitidas.</li>
<li>Condiciones de seguridad, higiene, señalización y orden en frentes de obra.</li>
<li>Presentación oportuna de documentación técnica, laboral y certificaciones.</li>
</ol>
<p>El resultado de cada evaluación será puesto en conocimiento de la superioridad del {{DEPARTAMENTO}} y formará parte de los antecedentes técnicos de la obra.</p>`,
    },
    {
      id: 'os-seguridad-acopio',
      code: 'OS-03',
      title: 'Seguridad de obra y acopio de materiales',
      defaultPlace: 'Frente de obra — {{UBICACION}}',
      contentHtml: `<p>Esta Inspección de Obras intima a la Empresa Contratista <strong>{{CONTRATISTA}}</strong> a adoptar y sostener de manera permanente las medidas de <strong>seguridad vial, higiene laboral y correcto acopio de materiales</strong> en todos los frentes activos de la obra <strong>"{{OBRA_NOMBRE}}"</strong> (Código: <strong>{{OBRA_CODIGO}}</strong>).</p>
<p>En particular, deberá darse estricto cumplimiento a:</p>
<ul>
<li>Delimitación perimetral completa de excavaciones, zanjas y cámaras mediante vallado rígido, mallas de seguridad y balizamiento luminoso nocturno.</li>
<li>Utilización obligatoria de Elementos de Protección Personal (EPP) por todo el personal afectado y subcontratistas.</li>
<li>Entibado o talud de seguridad reglamentario en excavaciones cuya profundidad lo requiera, conforme al protocolo de seguridad aprobado.</li>
<li>Acopio ordenado de cañerías, piezas especiales, áridos y suelos retirados, evitando obstruir escurrimientos pluviales, accesos vehiculares y veredas peatonales.</li>
</ul>
<p>El incumplimiento de cualquiera de los puntos señalados habilitará la paralización preventiva del frente afectado hasta su inmediata regularización.</p>`,
    },
    {
      id: 'os-permisos-interferencias',
      code: 'OS-04',
      title: 'Permisos e interferencias',
      defaultPlace: 'Oficina de Inspección de Obras',
      contentHtml: `<p>En relación con las tareas de apertura de zanjas, rotura de pavimentos/veredas y tendido de cañerías previstas en la obra <strong>"{{OBRA_NOMBRE}}"</strong> (Código: <strong>{{OBRA_CODIGO}}</strong>), se recuerda y ordena a la Empresa Contratista <strong>{{CONTRATISTA}}</strong> gestionar y presentar ante esta Inspección, con carácter previo al inicio de cada frente:</p>
<ol>
<li>Permisos municipales de apertura de vía pública, corte o desvío de tránsito vigentes.</li>
<li>Planos y certificados de <strong>interferencias actualizados</strong> emitidos por las prestatarias de servicios públicos (energía eléctrica, gas natural, telecomunicaciones, semaforización y redes existentes de agua y cloacas).</li>
<li>Registro fotográfico previo del estado de calzadas, cordones, veredas y fachadas linderas.</li>
</ol>
<p>Deberán ejecutarse cateos exploratorios manuales en los cruces críticos detectados antes de emplear maquinaria pesada. Cualquier daño a instalaciones de terceros será de exclusiva responsabilidad y cargo de la Empresa Contratista.</p>`,
    },
    {
      id: 'os-documentacion-personal',
      code: 'OS-05',
      title: 'Documentación del personal',
      defaultPlace: 'Oficina de Inspección de Obras',
      contentHtml: `<p>Por la presente se ordena a la Empresa Contratista <strong>{{CONTRATISTA}}</strong> remitir a esta Inspección, mediante Nota de Pedido y dentro del plazo de <strong>72 horas hábiles</strong>, la documentación laboral y previsional actualizada de la totalidad del personal afectado a la obra <strong>"{{OBRA_NOMBRE}}"</strong> (Código: <strong>{{OBRA_CODIGO}}</strong>):</p>
<ul>
<li>Listado actualizado de personal con DNI, CUIL, categoría laboral y función asignada.</li>
<li>Constancia de alta temprana (AFIP / organismo competente) de cada trabajador.</li>
<li>Certificado de cobertura de Aseguradora de Riesgos del Trabajo (ART) con nómina y cláusula de no repetición a favor de <strong>{{COMITENTE}}</strong>.</li>
<li>Constancia de entrega de indumentaria y EPP firmada por el personal, e inducción en seguridad e higiene.</li>
<li>Programa de Seguridad aprobado por ART y matrícula habilitante del responsable de Higiene y Seguridad.</li>
</ul>
<p>No se autorizará el ingreso ni permanencia en obra de personal que no cuente con la totalidad de la documentación vigente verificada.</p>`,
    },
    {
      id: 'os-cartel-obra',
      code: 'OS-06',
      title: 'Cartel de obra',
      defaultPlace: 'Frente de obra — {{UBICACION}}',
      contentHtml: `<p>Se solicita a la Empresa Contratista <strong>{{CONTRATISTA}}</strong> proceder a la provisión, montaje y fijación reglamentaria del <strong>Cartel de Obra</strong> correspondiente a <strong>"{{OBRA_NOMBRE}}"</strong> (Código: <strong>{{OBRA_CODIGO}}</strong>, Expediente N.º <strong>{{EXPEDIENTE}}</strong>), de acuerdo con el diseño institucional, dimensiones y tipografías establecidas en el Pliego de Especificaciones Técnicas.</p>
<p>El cartel deberá consignar de forma legible:</p>
<ul>
<li>Nombre oficial de la obra y organismo comitente (<strong>{{COMITENTE}}</strong>).</li>
<li>Empresa Contratista (<strong>{{CONTRATISTA}}</strong>) y Representante Técnico (<strong>{{REPRESENTANTE_TECNICO}}</strong>).</li>
<li>Monto contractual (<strong>{{MONTO_OBRA}}</strong>) y plazo de ejecución (<strong>{{PLAZO_DIAS}}</strong>).</li>
<li>Número de expediente y datos de contacto institucional para reclamos vecinales.</li>
</ul>
<p>La ubicación definitiva será definida en conjunto con esta Inspección debiendo garantizar visibilidad plena y estabilidad estructural frente a vientos. Deberá presentarse evidencia fotográfica una vez instalado.</p>`,
    },
    {
      id: 'os-cumplimiento-os',
      code: 'OS-07',
      title: 'Cumplimiento de órdenes de servicio',
      defaultPlace: 'Oficina de Inspección de Obras',
      contentHtml: `<p>Se deja formal constancia mediante la presente Orden de Servicio N.º <strong>{{REFERENCIA}}</strong> que, habiéndose verificado el vencimiento de los plazos oportunamente otorgados en Órdenes de Servicio anteriores para la obra <strong>"{{OBRA_NOMBRE}}"</strong> (Código: <strong>{{OBRA_CODIGO}}</strong>), persisten observaciones técnicas pendientes de regularización por parte de la Empresa Contratista <strong>{{CONTRATISTA}}</strong>.</p>
<p>Por tal motivo, se intima de manera fehaciente a dar cumplimiento inmediato e integral a las directivas pendientes dentro de un plazo improrrogable de <strong>[indicar plazo en horas/días]</strong>, informando por escrito mediante Nota de Pedido las acciones ejecutadas y cronograma de cierre.</p>
<p>Se advierte que el reiterado incumplimiento de las Órdenes de Servicio dará lugar a la aplicación de las penalidades y/o multas previstas en los Pliegos de Condiciones Generales y Particulares que rigen la presente contratación.</p>`,
    },
    {
      id: 'os-pruebas-hidraulicas',
      code: 'OS-08',
      title: 'Pruebas hidráulicas',
      defaultPlace: 'Frente de obra — {{UBICACION}}',
      contentHtml: `<p>En el marco de la ejecución de cañerías de la obra <strong>"{{OBRA_NOMBRE}}"</strong> (Código: <strong>{{OBRA_CODIGO}}</strong>), se instruye a la Empresa Contratista <strong>{{CONTRATISTA}}</strong> a coordinar y ejecutar las <strong>pruebas hidráulicas de presión y estanqueidad</strong> en los tramos finalizados, en estricta presencia de esta Inspección de Obras.</p>
<p>Deberán cumplirse las siguientes condiciones técnicas previas:</p>
<ol>
<li>Presentar por Nota de Pedido, con una antelación mínima de <strong>48 horas hábiles</strong>, el cronograma e identificación progresiva de los tramos a ensayar.</li>
<li>Disponer de bloques de anclaje hormigonados y curados, tapones y dispositivos de purga de aire en puntos altos.</li>
<li>Contar con bomba de prueba, manómetro calibrado con certificado vigente y planilla de registro de lecturas de presión y pérdidas.</li>
<li>Mantener visibles las juntas y uniones hasta tanto la prueba resulte aprobada satisfactoriamente por la Inspección.</li>
</ol>
<p>Queda estrictamente prohibido el tapado definitivo de zanjas o la reposición de pavimentos en tramos que no cuenten con prueba hidráulica aprobada.</p>`,
    },
    {
      id: 'os-caudalimetros',
      code: 'OS-09',
      title: 'Provisión de caudalímetros de obra',
      defaultPlace: 'Oficina de Inspección de Obras',
      contentHtml: `<p>Se comunica a la Empresa Contratista <strong>{{CONTRATISTA}}</strong> que, conforme a lo especificado en la documentación técnica de la obra <strong>"{{OBRA_NOMBRE}}"</strong> (Código: <strong>{{OBRA_CODIGO}}</strong>), deberá presentar para aprobación de esta Inspección los antecedentes técnicos correspondientes a los <strong>caudalímetros y equipos de medición</strong> requeridos.</p>
<p>La presentación deberá efectuarse mediante Nota de Pedido adjuntando:</p>
<ul>
<li>Ficha técnica y folletería oficial del fabricante (tipo electromagnético/ultrasónico, diámetro nominal, clase de precisión y grado de protección IP).</li>
<li>Certificados de calibración de fábrica trazables y manual de instalación/operación en español.</li>
<li>Detalle de tramos rectos aguas arriba y aguas abajo, cámara de alojamiento, alimentación eléctrica y compatibilidad con telemetría/registro de datos.</li>
</ul>
<p>No deberá procederse a la adquisición definitiva ni al montaje en cámara sin la aprobación escrita previa por parte de esta Inspección de Obras.</p>`,
    },
  ],
  clients: [
    {
      id: 'cli-1',
      name: 'Dirección Provincial de Agua y Saneamiento',
      taxId: '30-61234567-8',
      email: 'mesa.entradas@dipas.gob',
      phone: '(0351) 434-1200',
      address: 'Av. Humberto Primo 620',
    },
    {
      id: 'cli-2',
      name: 'Ente Municipal de Obras Sanitarias',
      taxId: '30-70987654-2',
      email: 'obras@emos.gob',
      phone: '(0351) 428-9100',
      address: 'Bv. San Juan 450',
    },
    {
      id: 'cli-3',
      name: 'Subsecretaría de Recursos Hídricos',
      taxId: '30-54667788-1',
      email: 'hidrica@infraestructura.gob',
      phone: '(0351) 524-3300',
      address: 'Calle Rosario de Santa Fe 231',
    },
  ],
  contractors: [
    {
      id: 'con-1',
      name: 'Hidrotec Ingeniería S.A.',
      taxId: '30-71122334-9',
      registration: 'Reg. Prov. 1420',
      email: 'licitaciones@hidrotecing.com',
      phone: '(0351) 488-2211',
      address: 'Av. Circunvalación Norte Km 4',
    },
    {
      id: 'con-2',
      name: 'Constructora del Valle S.R.L.',
      taxId: '30-68991122-4',
      registration: 'Reg. Prov. 0985',
      email: 'tecnica@constructoradelvalle.com',
      phone: '(0351) 461-7740',
      address: 'Calle Colón 1850',
    },
    {
      id: 'con-3',
      name: 'Saneamientos y Redes Civiles S.A.',
      taxId: '30-71445566-0',
      registration: 'Reg. Prov. 2104',
      email: 'obras@saneyredes.com',
      phone: '(0351) 493-5520',
      address: 'Av. Sabattini 3210',
    },
  ],
  technicalReps: [
    {
      id: 'rep-1',
      name: 'Ing. Civil Mariano Pereyra',
      registration: 'MP 4512',
      email: 'm.pereyra@hidrotecing.com',
      phone: '+54 9 351 555-0142',
    },
    {
      id: 'rep-2',
      name: 'Ing. Hidráulica Carolina Bustos',
      registration: 'MP 5189',
      email: 'c.bustos@constructoradelvalle.com',
      phone: '+54 9 351 555-0298',
    },
    {
      id: 'rep-3',
      name: 'Ing. Civil Diego Salvatierra',
      registration: 'MP 3874',
      email: 'd.salvatierra@saneyredes.com',
      phone: '+54 9 351 555-0411',
    },
  ],
};

export const INITIAL_SAMPLE_WORKS: Work[] = [
  {
    id: 'obra-demo-01',
    name: 'Ampliación Red de Agua Potable — Sector Norte',
    code: 'SAN-2026-014',
    type: 'Red de Agua Potable',
    previousCode: 'SAN-2025-088',
    executiveProjectNumber: 'PE-2026-0412',
    expedienteNumber: 'EXP-0419-002384/2026',
    gespNumber: 'GESP-88412',
    client: 'Dirección Provincial de Agua y Saneamiento',
    contractor: 'Hidrotec Ingeniería S.A.',
    contractAmount: 485620000,
    technicalRep: 'Ing. Civil Mariano Pereyra',
    startDate: '2026-10-05',
    termDays: 180,
    endDate: '2027-04-03',
    manualEndDate: false,
    actDate: '2026-10-02',
    departmentHead: 'Ing. Laura Ferreyra',
    inspector: 'Ing. Martín Quiroga',
    inspectorPhone: '+54 9 351 612-8840',
    inspectorEmail: 'm.quiroga@dipas.gob',
    location: 'Barrio Alto Norte, Manzanas 14 a 32',
    description:
      'Provisión, tendido y prueba hidráulica de 6.450 m de cañería PVC-O DN 110 y DN 160 mm, válvulas esclusas, hidrantes y 240 conexiones domiciliarias.',
    status: 'Activa',
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-12-10T14:30:00.000Z',
  },
  {
    id: 'obra-demo-02',
    name: 'Colectora Cloacal Principal y Estación de Bombeo Oeste',
    code: 'CLO-2026-009',
    type: 'Red Cloacal y Estación de Bombeo',
    previousCode: '',
    executiveProjectNumber: 'PE-2026-0190',
    expedienteNumber: 'EXP-0419-001105/2026',
    gespNumber: 'GESP-86209',
    client: 'Ente Municipal de Obras Sanitarias',
    contractor: 'Saneamientos y Redes Civiles S.A.',
    contractAmount: 792450000,
    technicalRep: 'Ing. Civil Diego Salvatierra',
    startDate: '2026-08-12',
    termDays: 240,
    endDate: '2027-04-09',
    manualEndDate: false,
    actDate: '2026-08-10',
    departmentHead: 'Ing. Laura Ferreyra',
    inspector: 'Ing. Valeria Gómez',
    inspectorPhone: '+54 9 351 440-9912',
    inspectorEmail: 'v.gomez@emos.gob',
    location: 'Av. del Canal y Calle 12, Distrito Oeste',
    description:
      'Ejecución de 3.200 m de colectora cloacal en cañería PVC SDR 35 DN 315 mm, bocas de registro de hormigón armado y cámara de bombeo con dos electrobombas sumergibles.',
    status: 'Activa',
    createdAt: '2026-08-10T09:00:00.000Z',
    updatedAt: '2026-12-08T16:15:00.000Z',
  },
];

export function buildInitialSampleDocs(): DocRecord[] {
  const work1 = INITIAL_SAMPLE_WORKS[0];
  const tplActaInicio = DEFAULT_CATALOG.actTemplates[2];
  const tplOsDesignacion = DEFAULT_CATALOG.orderTemplates[0];
  const tplOsPruebas = DEFAULT_CATALOG.orderTemplates[7];

  return [
    {
      id: 'doc-demo-01',
      workId: work1.id,
      type: 'ACTA',
      number: 1,
      reference: 'ACTA-001',
      date: '2026-10-05',
      title: tplActaInicio.title,
      place: work1.location,
      templateId: tplActaInicio.id,
      contentHtml: applyTemplateVariables(tplActaInicio.contentHtml, work1, {
        date: '2026-10-05',
        reference: 'ACTA-001',
        place: work1.location,
        organizationName: DEFAULT_SETTINGS.organizationName,
        departmentName: DEFAULT_SETTINGS.departmentName,
      }),
      typography: {fontFamily: 'Calibri', fontSizePt: 11, lineHeight: 1.35},
      createdAt: '2026-10-05T11:00:00.000Z',
      updatedAt: '2026-10-05T11:00:00.000Z',
    },
    {
      id: 'doc-demo-02',
      workId: work1.id,
      type: 'ORDEN_SERVICIO',
      number: 1,
      reference: 'OS-001',
      date: '2026-10-06',
      title: tplOsDesignacion.title,
      place: 'Oficina de Inspección de Obras',
      templateId: tplOsDesignacion.id,
      contentHtml: applyTemplateVariables(tplOsDesignacion.contentHtml, work1, {
        date: '2026-10-06',
        reference: 'OS-001',
        place: 'Oficina de Inspección de Obras',
        organizationName: DEFAULT_SETTINGS.organizationName,
        departmentName: DEFAULT_SETTINGS.departmentName,
      }),
      typography: {fontFamily: 'Calibri', fontSizePt: 11, lineHeight: 1.35},
      createdAt: '2026-10-06T09:30:00.000Z',
      updatedAt: '2026-10-06T09:30:00.000Z',
    },
    {
      id: 'doc-demo-03',
      workId: work1.id,
      type: 'ORDEN_SERVICIO',
      number: 2,
      reference: 'OS-002',
      date: '2026-12-04',
      title: tplOsPruebas.title,
      place: work1.location,
      templateId: tplOsPruebas.id,
      contentHtml: applyTemplateVariables(tplOsPruebas.contentHtml, work1, {
        date: '2026-12-04',
        reference: 'OS-002',
        place: work1.location,
        organizationName: DEFAULT_SETTINGS.organizationName,
        departmentName: DEFAULT_SETTINGS.departmentName,
      }),
      typography: {fontFamily: 'Calibri', fontSizePt: 11, lineHeight: 1.35},
      createdAt: '2026-12-04T10:15:00.000Z',
      updatedAt: '2026-12-04T10:15:00.000Z',
    },
    {
      id: 'doc-demo-04',
      workId: work1.id,
      type: 'NOTA_PEDIDO',
      number: 1,
      reference: 'NP-001',
      date: '2026-12-08',
      title: 'Solicitud de aprobación de cronograma de pruebas hidráulicas Tramo I',
      place: work1.location,
      contentHtml: `<p>Por medio de la presente Nota de Pedido N.º <strong>NP-001</strong>, en cumplimiento de lo indicado en la Orden de Servicio N.º OS-002, esta Empresa Contratista (<strong>${work1.contractor}</strong>) somete a consideración de la Inspección de Obras la programación de las pruebas hidráulicas de estanqueidad correspondientes al <strong>Tramo I</strong> (progresivas 0+000 a 0+850, cañería PVC-O DN 160 mm).</p>
<p>Se informa que los bloques de anclaje cumplen con el tiempo de curado especificado y se dispone en obra de bomba de prueba y manómetro con certificado de calibración vigente. Se propone realizar el ensayo el día <strong>15/12/2026 a las 09:00 hs</strong>.</p>
<p>Quedamos a la espera de su confirmación o indicaciones adicionales.</p>`,
      typography: {fontFamily: 'Calibri', fontSizePt: 11, lineHeight: 1.35},
      createdAt: '2026-12-08T15:00:00.000Z',
      updatedAt: '2026-12-08T15:00:00.000Z',
    },
  ];
}
