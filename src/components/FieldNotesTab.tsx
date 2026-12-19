import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowRight,
  Bold,
  Circle,
  Copy,
  Download,
  Eraser,
  FilePlus2,
  Grid3X3,
  Hand,
  Highlighter,
  Italic,
  Lasso,
  Maximize2,
  Minimize2,
  Minus,
  MousePointer2,
  PanelLeftClose,
  PanelLeftOpen,
  Paperclip,
  PenLine,
  PenTool,
  Pencil,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Ruler,
  Shapes,
  Square,
  Trash2,
  Triangle,
  Type,
  Underline,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  AttachmentRecord,
  FieldNote,
  FieldNotePaperStyle,
  FieldNoteShapeType,
  FieldNoteTextBox,
  FieldNoteTool,
  InkPoint,
  InkStroke,
  Work,
} from '../types/domain';
import {formatDateES, formatLongDateES, generateId, todayISO} from '../utils/format';
import {ConfirmDialog} from './ConfirmDialog';

interface FieldNotesTabProps {
  work: Work;
  notes: FieldNote[];
  onSaveNote: (note: FieldNote) => Promise<void> | void;
  onDeleteNote: (note: FieldNote) => void;
  onSaveToAttachments: (att: AttachmentRecord) => Promise<void> | void;
}

interface RulerState {
  visible: boolean;
  cx: number;
  cy: number;
  angleDeg: number;
  length: number;
}

interface HistorySnapshot {
  strokes: InkStroke[];
  textBoxes: FieldNoteTextBox[];
}

const PEN_COLORS = [
  {hex: '#111827', label: 'Negro'},
  {hex: '#0F3D4C', label: 'Verde azulado'},
  {hex: '#1D4ED8', label: 'Azul tinta'},
  {hex: '#DC2626', label: 'Rojo'},
  {hex: '#047857', label: 'Verde'},
  {hex: '#D97706', label: 'Naranja'},
  {hex: '#6B21A8', label: 'Violeta'},
  {hex: '#475569', label: 'Grafito'},
];

const HIGHLIGHTER_COLORS = [
  {hex: '#FACC15', label: 'Amarillo'},
  {hex: '#38BDF8', label: 'Celeste'},
  {hex: '#4ADE80', label: 'Verde'},
  {hex: '#FB7185', label: 'Rosa'},
  {hex: '#FB923C', label: 'Naranja'},
];

const WIDTH_PRESETS = [
  {value: 1.8, label: 'Fino'},
  {value: 3.2, label: 'Medio'},
  {value: 6, label: 'Grueso'},
  {value: 11, label: 'Extra'},
];

const HIGHLIGHTER_WIDTH_PRESETS = [
  {value: 12, label: 'Fino'},
  {value: 18, label: 'Medio'},
  {value: 26, label: 'Grueso'},
  {value: 36, label: 'Ancho'},
];

const PAPER_STYLES: Array<{id: FieldNotePaperStyle; label: string}> = [
  {id: 'cuadriculado', label: 'Cuadriculado'},
  {id: 'rayado', label: 'Rayado'},
  {id: 'punteado', label: 'Punteado'},
  {id: 'blanco', label: 'En blanco'},
];

const SHAPE_OPTIONS: Array<{
  id: FieldNoteShapeType;
  label: string;
  icon: React.ReactNode;
}> = [
  {id: 'linea', label: 'Línea', icon: <Minus className="h-3.5 w-3.5" />},
  {id: 'flecha', label: 'Flecha', icon: <ArrowRight className="h-3.5 w-3.5" />},
  {id: 'rectangulo', label: 'Rectángulo', icon: <Square className="h-3.5 w-3.5" />},
  {id: 'elipse', label: 'Elipse', icon: <Circle className="h-3.5 w-3.5" />},
  {id: 'triangulo', label: 'Triángulo', icon: <Triangle className="h-3.5 w-3.5" />},
];

function createBlankNote(work: Work, count: number): FieldNote {
  const now = new Date().toISOString();
  return {
    id: generateId(),
    workId: work.id,
    title: `Apunte de obra #${count + 1}`,
    date: todayISO(),
    paperStyle: 'cuadriculado',
    canvasWidth: 1100,
    canvasHeight: 920,
    strokes: [],
    textBoxes: [],
    createdAt: now,
    updatedAt: now,
  };
}

function drawPaperBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  style: FieldNotePaperStyle,
) {
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  if (style === 'rayado') {
    const step = 32;
    ctx.strokeStyle = '#DCE8EF';
    ctx.lineWidth = 1;
    for (let y = step; y < height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(width, y + 0.5);
      ctx.stroke();
    }
    // Classic OneNote/notebook vertical margin line
    ctx.strokeStyle = '#F2C5C5';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(72.5, 0);
    ctx.lineTo(72.5, height);
    ctx.stroke();
  } else if (style === 'cuadriculado') {
    const step = 28;
    for (let x = step, i = 1; x < width; x += step, i++) {
      ctx.strokeStyle = i % 5 === 0 ? '#CBDCE4' : '#E7EFF3';
      ctx.lineWidth = i % 5 === 0 ? 1.1 : 0.8;
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, height);
      ctx.stroke();
    }
    for (let y = step, i = 1; y < height; y += step, i++) {
      ctx.strokeStyle = i % 5 === 0 ? '#CBDCE4' : '#E7EFF3';
      ctx.lineWidth = i % 5 === 0 ? 1.1 : 0.8;
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(width, y + 0.5);
      ctx.stroke();
    }
  } else if (style === 'punteado') {
    const step = 28;
    ctx.fillStyle = '#B8CBD4';
    for (let y = step; y < height; y += step) {
      for (let x = step; x < width; x += step) {
        ctx.beginPath();
        ctx.arc(x, y, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawShape(ctx: CanvasRenderingContext2D, stroke: InkStroke) {
  if (stroke.points.length < 2) return;
  const start = stroke.points[0];
  const end = stroke.points[stroke.points.length - 1];
  const type = stroke.shapeType || 'linea';

  ctx.save();
  ctx.strokeStyle = stroke.color;
  ctx.lineWidth = stroke.width;
  ctx.globalAlpha = stroke.opacity;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  if (type === 'linea') {
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
  } else if (type === 'flecha') {
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
    const angle = Math.atan2(end.y - start.y, end.x - start.x);
    const headLen = Math.max(12, stroke.width * 3.8);
    ctx.beginPath();
    ctx.moveTo(end.x, end.y);
    ctx.lineTo(
      end.x - headLen * Math.cos(angle - Math.PI / 6),
      end.y - headLen * Math.sin(angle - Math.PI / 6),
    );
    ctx.moveTo(end.x, end.y);
    ctx.lineTo(
      end.x - headLen * Math.cos(angle + Math.PI / 6),
      end.y - headLen * Math.sin(angle + Math.PI / 6),
    );
    ctx.stroke();
  } else if (type === 'rectangulo') {
    ctx.strokeRect(start.x, start.y, end.x - start.x, end.y - start.y);
  } else if (type === 'elipse') {
    const cx = (start.x + end.x) / 2;
    const cy = (start.y + end.y) / 2;
    const rx = Math.abs(end.x - start.x) / 2;
    const ry = Math.abs(end.y - start.y) / 2;
    ctx.ellipse(cx, cy, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (type === 'triangulo') {
    const midX = (start.x + end.x) / 2;
    ctx.moveTo(midX, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.lineTo(start.x, end.y);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

function drawInkStroke(ctx: CanvasRenderingContext2D, stroke: InkStroke) {
  if (stroke.tool === 'forma') {
    drawShape(ctx, stroke);
    return;
  }
  const pts = stroke.points;
  if (pts.length === 0) return;

  ctx.save();
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  ctx.globalAlpha = stroke.opacity;

  if (stroke.tool === 'resaltador') {
    ctx.globalCompositeOperation = 'multiply';
    ctx.lineCap = 'square';
    ctx.lineJoin = 'round';
    ctx.lineWidth = stroke.width;
    ctx.beginPath();
    if (pts.length === 1) {
      ctx.fillRect(
        pts[0].x - stroke.width / 2,
        pts[0].y - stroke.width / 2,
        stroke.width,
        stroke.width,
      );
    } else {
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i].x + pts[i + 1].x) / 2;
        const my = (pts[i].y + pts[i + 1].y) / 2;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
      }
      ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Pen & Pencil: smooth pressure-sensitive segments
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (stroke.tool === 'lapiz') {
    ctx.shadowColor = stroke.color;
    ctx.shadowBlur = 0.6;
  }

  if (pts.length === 1) {
    const r = Math.max(0.8, (stroke.width * (0.65 + pts[0].p * 0.7)) / 2);
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // If pressure variation is minimal (mouse), draw one smooth quadratic path
  let minP = pts[0].p;
  let maxP = pts[0].p;
  for (let i = 1; i < pts.length; i++) {
    if (pts[i].p < minP) minP = pts[i].p;
    if (pts[i].p > maxP) maxP = pts[i].p;
  }

  if (maxP - minP < 0.08) {
    ctx.lineWidth = stroke.width;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) / 2;
      const my = (pts[i].y + pts[i + 1].y) / 2;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    ctx.stroke();
  } else {
    // True stylus pressure-sensitive rendering
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const pAvg = (prev.p + curr.p) / 2;
      const factor = stroke.tool === 'lapiz' ? 0.55 + pAvg * 0.85 : 0.45 + pAvg * 1.1;
      ctx.lineWidth = Math.max(0.75, stroke.width * factor);
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function strokeHitTest(stroke: InkStroke, x: number, y: number, radius: number): boolean {
  const threshold = radius + stroke.width / 2;
  const pts = stroke.points;
  if (pts.length === 0) return false;

  if (stroke.tool === 'forma' && pts.length >= 2) {
    const s = pts[0];
    const e = pts[pts.length - 1];
    const minX = Math.min(s.x, e.x) - threshold;
    const maxX = Math.max(s.x, e.x) + threshold;
    const minY = Math.min(s.y, e.y) - threshold;
    const maxY = Math.max(s.y, e.y) + threshold;
    if (x < minX || x > maxX || y < minY || y > maxY) return false;
    if (stroke.shapeType === 'linea' || stroke.shapeType === 'flecha') {
      return distToSegment(x, y, s.x, s.y, e.x, e.y) <= threshold;
    }
    return true;
  }

  if (pts.length === 1) {
    return Math.hypot(x - pts[0].x, y - pts[0].y) <= threshold;
  }
  for (let i = 1; i < pts.length; i++) {
    if (distToSegment(x, y, pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y) <= threshold) {
      return true;
    }
  }
  return false;
}

function pointInPolygon(x: number, y: number, polygon: InkPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function getStrokeBounds(strokes: InkStroke[]): {minX: number; minY: number; maxX: number; maxY: number} | null {
  if (!strokes.length) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of strokes) {
    const pad = s.width / 2 + 4;
    for (const p of s.points) {
      if (p.x - pad < minX) minX = p.x - pad;
      if (p.y - pad < minY) minY = p.y - pad;
      if (p.x + pad > maxX) maxX = p.x + pad;
      if (p.y + pad > maxY) maxY = p.y + pad;
    }
  }
  if (!Number.isFinite(minX)) return null;
  return {minX, minY, maxX, maxY};
}

function projectOntoRuler(pt: InkPoint, ruler: RulerState): InkPoint | null {
  if (!ruler.visible) return null;
  const rad = (ruler.angleDeg * Math.PI) / 180;
  const ux = Math.cos(rad);
  const uy = Math.sin(rad);
  // Normal pointing perpendicular to ruler top edge (offset -32px from center)
  const nx = -uy;
  const ny = ux;
  const edgeOffset = -30;
  const ex = ruler.cx + nx * edgeOffset;
  const ey = ruler.cy + ny * edgeOffset;

  const dx = pt.x - ex;
  const dy = pt.y - ey;
  const along = dx * ux + dy * uy;
  const perp = dx * nx + dy * ny;

  if (Math.abs(along) <= ruler.length / 2 + 24 && Math.abs(perp) <= 28) {
    return {
      x: ex + along * ux,
      y: ey + along * uy,
      p: pt.p,
    };
  }
  return null;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.split(' ');
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    lines.push(line);
  }
  return lines;
}

export function FieldNotesTab({
  work,
  notes,
  onSaveNote,
  onDeleteNote,
  onSaveToAttachments,
}: FieldNotesTabProps) {
  const sortedNotes = useMemo(
    () => [...notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [notes],
  );

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(
    () => sortedNotes[0]?.id ?? null,
  );
  const [draftNote, setDraftNote] = useState<FieldNote | null>(
    () => sortedNotes[0] ?? null,
  );
  const [showPagesList, setShowPagesList] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);

  // OneNote ribbon tool state
  const [tool, setTool] = useState<FieldNoteTool>('pluma');
  const [shapeType, setShapeType] = useState<FieldNoteShapeType>('linea');
  const [showShapesMenu, setShowShapesMenu] = useState(false);
  const [penColor, setPenColor] = useState('#0F3D4C');
  const [pencilColor, setPencilColor] = useState('#334155');
  const [highlighterColor, setHighlighterColor] = useState('#FACC15');
  const [penWidth, setPenWidth] = useState(3.2);
  const [pencilWidth, setPencilWidth] = useState(2.2);
  const [highlighterWidth, setHighlighterWidth] = useState(18);
  const [stylusOnly, setStylusOnly] = useState(false);
  const [zoom, setZoom] = useState(1);

  // Virtual ruler state (OneNote ruler)
  const [ruler, setRuler] = useState<RulerState>({
    visible: false,
    cx: 520,
    cy: 340,
    angleDeg: 0,
    length: 520,
  });

  // Selection state (lasso & text boxes)
  const [selectedStrokeIds, setSelectedStrokeIds] = useState<Set<string>>(new Set());
  const [selectedTextBoxId, setSelectedTextBoxId] = useState<string | null>(null);

  // Undo / Redo stacks
  const [undoStack, setUndoStack] = useState<HistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<HistorySnapshot[]>([]);

  // Saving indicator & confirmation dialogs
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [confirmClearPage, setConfirmClearPage] = useState(false);
  const [exportNotice, setExportNotice] = useState('');

  // Canvas & interaction refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scrollWrapRef = useRef<HTMLDivElement | null>(null);
  const activeStrokeRef = useRef<InkStroke | null>(null);
  const lassoPointsRef = useRef<InkPoint[]>([]);
  const isErasingRef = useRef(false);
  const eraserMutatedRef = useRef(false);
  const dragSelectionRef = useRef<{startX: number; startY: number; origStrokes: Map<string, InkPoint[]>;} | null>(null);
  const rulerDragRef = useRef<{startX: number; startY: number; origCx: number; origCy: number} | null>(null);
  const textDragRef = useRef<{id: string; startClientX: number; startClientY: number; origX: number; origY: number} | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const pendingSaveRef = useRef<FieldNote | null>(null);
  const draftNoteRef = useRef<FieldNote | null>(draftNote);
  draftNoteRef.current = draftNote;

  // Keep selection synced when external notes change (e.g. from Drive sync or deletion)
  useEffect(() => {
    if (sortedNotes.length === 0) {
      setSelectedNoteId(null);
      setDraftNote(null);
      return;
    }
    const stillExists = sortedNotes.find((n) => n.id === selectedNoteId);
    if (!stillExists) {
      setSelectedNoteId(sortedNotes[0].id);
      setDraftNote(sortedNotes[0]);
      setUndoStack([]);
      setRedoStack([]);
      setSelectedStrokeIds(new Set());
      setSelectedTextBoxId(null);
    } else if (
      !pendingSaveRef.current &&
      draftNoteRef.current &&
      draftNoteRef.current.id === stillExists.id &&
      stillExists.updatedAt > draftNoteRef.current.updatedAt
    ) {
      setDraftNote(stillExists);
    }
  }, [sortedNotes, selectedNoteId]);

  const flushPendingSave = useCallback(() => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (pendingSaveRef.current) {
      const toSave = pendingSaveRef.current;
      pendingSaveRef.current = null;
      void onSaveNote(toSave);
      setSaveState('saved');
    }
  }, [onSaveNote]);

  useEffect(() => {
    return () => flushPendingSave();
  }, [flushPendingSave]);

  const scheduleSave = useCallback(
    (next: FieldNote) => {
      pendingSaveRef.current = next;
      setSaveState('saving');
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        if (pendingSaveRef.current) {
          const toSave = pendingSaveRef.current;
          pendingSaveRef.current = null;
          void onSaveNote(toSave);
          setSaveState('saved');
        }
      }, 550);
    },
    [onSaveNote],
  );

  const commitNoteUpdate = useCallback(
    (updater: (prev: FieldNote) => FieldNote, recordUndo = false) => {
      setDraftNote((prev) => {
        if (!prev) return prev;
        if (recordUndo) {
          setUndoStack((st) => [
            ...st.slice(-39),
            {strokes: prev.strokes, textBoxes: prev.textBoxes},
          ]);
          setRedoStack([]);
        }
        const next: FieldNote = {
          ...updater(prev),
          updatedAt: new Date().toISOString(),
        };
        scheduleSave(next);
        return next;
      });
    },
    [scheduleSave],
  );

  const handleSelectPage = (note: FieldNote) => {
    flushPendingSave();
    setSelectedNoteId(note.id);
    setDraftNote(note);
    setUndoStack([]);
    setRedoStack([]);
    setSelectedStrokeIds(new Set());
    setSelectedTextBoxId(null);
  };

  const handleCreatePage = () => {
    flushPendingSave();
    const newNote = createBlankNote(work, sortedNotes.length);
    setSelectedNoteId(newNote.id);
    setDraftNote(newNote);
    setUndoStack([]);
    setRedoStack([]);
    setSelectedStrokeIds(new Set());
    setSelectedTextBoxId(null);
    void onSaveNote(newNote);
  };

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0 || !draftNoteRef.current) return prev;
      const last = prev[prev.length - 1];
      const current = draftNoteRef.current;
      setRedoStack((r) => [
        ...r.slice(-39),
        {strokes: current.strokes, textBoxes: current.textBoxes},
      ]);
      const restored: FieldNote = {
        ...current,
        strokes: last.strokes,
        textBoxes: last.textBoxes,
        updatedAt: new Date().toISOString(),
      };
      setDraftNote(restored);
      setSelectedStrokeIds(new Set());
      scheduleSave(restored);
      return prev.slice(0, -1);
    });
  }, [scheduleSave]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0 || !draftNoteRef.current) return prev;
      const last = prev[prev.length - 1];
      const current = draftNoteRef.current;
      setUndoStack((u) => [
        ...u.slice(-39),
        {strokes: current.strokes, textBoxes: current.textBoxes},
      ]);
      const restored: FieldNote = {
        ...current,
        strokes: last.strokes,
        textBoxes: last.textBoxes,
        updatedAt: new Date().toISOString(),
      };
      setDraftNote(restored);
      setSelectedStrokeIds(new Set());
      scheduleSave(restored);
      return prev.slice(0, -1);
    });
  }, [scheduleSave]);

  const deleteSelectedStrokes = useCallback(() => {
    if (selectedStrokeIds.size === 0) return;
    commitNoteUpdate(
      (prev) => ({
        ...prev,
        strokes: prev.strokes.filter((s) => !selectedStrokeIds.has(s.id)),
      }),
      true,
    );
    setSelectedStrokeIds(new Set());
  }, [selectedStrokeIds, commitNoteUpdate]);

  const duplicateSelectedStrokes = () => {
    if (!draftNote || selectedStrokeIds.size === 0) return;
    const clones: InkStroke[] = draftNote.strokes
      .filter((s) => selectedStrokeIds.has(s.id))
      .map((s) => ({
        ...s,
        id: generateId(),
        points: s.points.map((p) => ({x: p.x + 24, y: p.y + 24, p: p.p})),
      }));
    commitNoteUpdate(
      (prev) => ({...prev, strokes: [...prev.strokes, ...clones]}),
      true,
    );
    setSelectedStrokeIds(new Set(clones.map((c) => c.id)));
  };

  const recolorSelectedStrokes = (hex: string) => {
    if (selectedStrokeIds.size === 0) return;
    commitNoteUpdate(
      (prev) => ({
        ...prev,
        strokes: prev.strokes.map((s) =>
          selectedStrokeIds.has(s.id) ? {...s, color: hex} : s,
        ),
      }),
      true,
    );
  };

  // Keyboard shortcuts (Ctrl+Z, Ctrl+Y, Delete selection, Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !isTyping) {
        e.preventDefault();
        handleUndo();
      } else if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !isTyping) ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z' && !isTyping)
      ) {
        e.preventDefault();
        handleRedo();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && !isTyping && selectedStrokeIds.size > 0) {
        e.preventDefault();
        deleteSelectedStrokes();
      } else if (e.key === 'Escape') {
        setSelectedTextBoxId(null);
        setSelectedStrokeIds(new Set());
        setShowShapesMenu(false);
        if (fullscreen) setFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, deleteSelectedStrokes, selectedStrokeIds, fullscreen]);

  // Active color / width helpers
  const activeColor =
    tool === 'lapiz'
      ? pencilColor
      : tool === 'resaltador'
        ? highlighterColor
        : penColor;

  const setActiveColor = (hex: string) => {
    if (tool === 'lapiz') setPencilColor(hex);
    else if (tool === 'resaltador') setHighlighterColor(hex);
    else setPenColor(hex);
  };

  const activeWidth =
    tool === 'lapiz'
      ? pencilWidth
      : tool === 'resaltador'
        ? highlighterWidth
        : penWidth;

  const setActiveWidth = (w: number) => {
    if (tool === 'lapiz') setPencilWidth(w);
    else if (tool === 'resaltador') setHighlighterWidth(w);
    else setPenWidth(w);
  };

  // Render canvas whenever note, active stroke, selection, or lasso changes
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const note = draftNote;
    if (!canvas || !note) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(note.canvasWidth * dpr);
    const targetH = Math.round(note.canvasHeight * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawPaperBackground(ctx, note.canvasWidth, note.canvasHeight, note.paperStyle);

    // 1. Render highlighters underneath dark ink (OneNote layering)
    for (const s of note.strokes) {
      if (s.tool === 'resaltador') drawInkStroke(ctx, s);
    }
    if (activeStrokeRef.current?.tool === 'resaltador') {
      drawInkStroke(ctx, activeStrokeRef.current);
    }

    // 2. Render pen, pencil, and shapes on top
    for (const s of note.strokes) {
      if (s.tool !== 'resaltador') drawInkStroke(ctx, s);
    }
    if (activeStrokeRef.current && activeStrokeRef.current.tool !== 'resaltador') {
      drawInkStroke(ctx, activeStrokeRef.current);
    }

    // 3. Draw active lasso polygon
    const lassoPts = lassoPointsRef.current;
    if (lassoPts.length > 1) {
      ctx.save();
      ctx.strokeStyle = '#0284C7';
      ctx.fillStyle = 'rgba(14, 165, 233, 0.08)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(lassoPts[0].x, lassoPts[0].y);
      for (let i = 1; i < lassoPts.length; i++) {
        ctx.lineTo(lassoPts[i].x, lassoPts[i].y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 4. Draw lasso selection bounding box
    if (selectedStrokeIds.size > 0) {
      const selected = note.strokes.filter((s) => selectedStrokeIds.has(s.id));
      const bounds = getStrokeBounds(selected);
      if (bounds) {
        ctx.save();
        ctx.strokeStyle = '#0284C7';
        ctx.fillStyle = 'rgba(14, 165, 233, 0.05)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([5, 4]);
        ctx.fillRect(
          bounds.minX,
          bounds.minY,
          bounds.maxX - bounds.minX,
          bounds.maxY - bounds.minY,
        );
        ctx.strokeRect(
          bounds.minX,
          bounds.minY,
          bounds.maxX - bounds.minX,
          bounds.maxY - bounds.minY,
        );
        ctx.restore();
      }
    }
  }, [draftNote, selectedStrokeIds]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  const toCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): InkPoint => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * (draftNote?.canvasWidth || 1100);
    const y = ((e.clientY - rect.top) / rect.height) * (draftNote?.canvasHeight || 920);
    const p = e.pointerType === 'pen' ? (e.pressure > 0 ? e.pressure : 0.5) : 0.5;
    return {x, y, p};
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draftNote) return;
    setShowShapesMenu(false);

    // Palm rejection: when "Solo lápiz" is enabled, let touch scroll naturally
    if (stylusOnly && e.pointerType === 'touch') return;

    const pt = toCanvasPoint(e);

    if (tool === 'texto') {
      // Create a new OneNote floating text container at click location
      const newBox: FieldNoteTextBox = {
        id: generateId(),
        x: Math.max(16, Math.min(draftNote.canvasWidth - 260, pt.x)),
        y: Math.max(16, Math.min(draftNote.canvasHeight - 90, pt.y)),
        width: 280,
        text: '',
        fontSize: 15,
        color: '#142329',
      };
      commitNoteUpdate(
        (prev) => ({...prev, textBoxes: [...prev.textBoxes, newBox]}),
        true,
      );
      setSelectedTextBoxId(newBox.id);
      setSelectedStrokeIds(new Set());
      return;
    }

    if (tool === 'seleccion') {
      setSelectedTextBoxId(null);
      setSelectedStrokeIds(new Set());
      return;
    }

    // Check if dragging an existing lasso selection
    if (selectedStrokeIds.size > 0 && tool === 'lazo') {
      const sel = draftNote.strokes.filter((s) => selectedStrokeIds.has(s.id));
      const bounds = getStrokeBounds(sel);
      if (
        bounds &&
        pt.x >= bounds.minX &&
        pt.x <= bounds.maxX &&
        pt.y >= bounds.minY &&
        pt.y <= bounds.maxY
      ) {
        const origStrokes = new Map<string, InkPoint[]>();
        for (const s of sel) {
          origStrokes.set(s.id, s.points.map((p) => ({...p})));
        }
        dragSelectionRef.current = {startX: pt.x, startY: pt.y, origStrokes};
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
      setSelectedStrokeIds(new Set());
    }

    e.currentTarget.setPointerCapture(e.pointerId);

    if (tool === 'lazo') {
      lassoPointsRef.current = [pt];
      renderCanvas();
      return;
    }

    if (tool === 'borrador') {
      isErasingRef.current = true;
      eraserMutatedRef.current = false;
      const hits = draftNote.strokes.filter((s) => strokeHitTest(s, pt.x, pt.y, 16));
      if (hits.length > 0) {
        const hitIds = new Set(hits.map((h) => h.id));
        eraserMutatedRef.current = true;
        commitNoteUpdate(
          (prev) => ({...prev, strokes: prev.strokes.filter((s) => !hitIds.has(s.id))}),
          true,
        );
      }
      return;
    }

    // Drawing: pen, pencil, highlighter, or shape
    const snapped = tool !== 'formas' ? projectOntoRuler(pt, ruler) : null;
    const startPt = snapped || pt;

    const strokeTool: InkStroke['tool'] =
      tool === 'lapiz'
        ? 'lapiz'
        : tool === 'resaltador'
          ? 'resaltador'
          : tool === 'formas'
            ? 'forma'
            : 'pluma';

    activeStrokeRef.current = {
      id: generateId(),
      tool: strokeTool,
      color: strokeTool === 'resaltador' ? highlighterColor : activeColor,
      width: strokeTool === 'resaltador' ? highlighterWidth : activeWidth,
      opacity: strokeTool === 'resaltador' ? 0.38 : strokeTool === 'lapiz' ? 0.72 : 1,
      points: strokeTool === 'forma' ? [startPt, startPt] : [startPt],
      shapeType: strokeTool === 'forma' ? shapeType : undefined,
    };
    renderCanvas();
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draftNote) return;
    if (stylusOnly && e.pointerType === 'touch') return;
    const pt = toCanvasPoint(e);

    if (dragSelectionRef.current) {
      const {startX, startY, origStrokes} = dragSelectionRef.current;
      const dx = pt.x - startX;
      const dy = pt.y - startY;
      setDraftNote((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          strokes: prev.strokes.map((s) => {
            const orig = origStrokes.get(s.id);
            if (!orig) return s;
            return {...s, points: orig.map((p) => ({x: p.x + dx, y: p.y + dy, p: p.p}))};
          }),
        };
      });
      return;
    }

    if (tool === 'lazo' && lassoPointsRef.current.length > 0) {
      lassoPointsRef.current.push(pt);
      renderCanvas();
      return;
    }

    if (isErasingRef.current) {
      const hits = draftNote.strokes.filter((s) => strokeHitTest(s, pt.x, pt.y, 16));
      if (hits.length > 0) {
        const hitIds = new Set(hits.map((h) => h.id));
        const shouldRecordUndo = !eraserMutatedRef.current;
        eraserMutatedRef.current = true;
        commitNoteUpdate(
          (prev) => ({...prev, strokes: prev.strokes.filter((s) => !hitIds.has(s.id))}),
          shouldRecordUndo,
        );
      }
      return;
    }

    const active = activeStrokeRef.current;
    if (!active) return;

    if (active.tool === 'forma') {
      active.points = [active.points[0], pt];
    } else {
      const snapped = projectOntoRuler(pt, ruler);
      const nextPt = snapped || pt;
      const last = active.points[active.points.length - 1];
      if (!last || Math.hypot(nextPt.x - last.x, nextPt.y - last.y) >= 1.2) {
        active.points.push(nextPt);
      }
    }
    renderCanvas();
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (dragSelectionRef.current) {
      dragSelectionRef.current = null;
      if (draftNoteRef.current) {
        const updated = {...draftNoteRef.current, updatedAt: new Date().toISOString()};
        scheduleSave(updated);
      }
      return;
    }

    if (tool === 'lazo' && lassoPointsRef.current.length > 2) {
      const poly = lassoPointsRef.current;
      lassoPointsRef.current = [];
      if (draftNote) {
        const matched = draftNote.strokes
          .filter((s) => s.points.some((p) => pointInPolygon(p.x, p.y, poly)))
          .map((s) => s.id);
        setSelectedStrokeIds(new Set(matched));
      }
      renderCanvas();
      return;
    }
    lassoPointsRef.current = [];

    if (isErasingRef.current) {
      isErasingRef.current = false;
      eraserMutatedRef.current = false;
      return;
    }

    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    if (finished && finished.points.length > 0) {
      commitNoteUpdate(
        (prev) => ({...prev, strokes: [...prev.strokes, finished]}),
        true,
      );
    }
  };

  // Text box dragging handlers
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = textDragRef.current;
      if (!drag || !draftNoteRef.current) return;
      const dx = (e.clientX - drag.startClientX) / zoom;
      const dy = (e.clientY - drag.startClientY) / zoom;
      setDraftNote((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          textBoxes: prev.textBoxes.map((b) =>
            b.id === drag.id
              ? {
                  ...b,
                  x: Math.max(8, Math.min(prev.canvasWidth - 120, drag.origX + dx)),
                  y: Math.max(8, Math.min(prev.canvasHeight - 40, drag.origY + dy)),
                }
              : b,
          ),
        };
      });
    };
    const onUp = () => {
      if (textDragRef.current && draftNoteRef.current) {
        scheduleSave({...draftNoteRef.current, updatedAt: new Date().toISOString()});
      }
      textDragRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [zoom, scheduleSave]);

  // Ruler dragging handlers
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = rulerDragRef.current;
      if (!d) return;
      const dx = (e.clientX - d.startX) / zoom;
      const dy = (e.clientY - d.startY) / zoom;
      setRuler((prev) => ({...prev, cx: d.origCx + dx, cy: d.origCy + dy}));
    };
    const onUp = () => {
      rulerDragRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [zoom]);

  const buildExportPngBlob = async (note: FieldNote): Promise<Blob | null> => {
    const headerH = 88;
    const scale = 2;
    const out = document.createElement('canvas');
    out.width = note.canvasWidth * scale;
    out.height = (note.canvasHeight + headerH) * scale;
    const ctx = out.getContext('2d');
    if (!ctx) return null;

    ctx.scale(scale, scale);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, note.canvasWidth, note.canvasHeight + headerH);

    // OneNote-style header strip
    ctx.fillStyle = '#0F3D4C';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(note.title || 'Apunte de obra', 36, 38);
    ctx.fillStyle = '#526770';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(
      `${work.code} · ${work.name} — ${formatLongDateES(note.date)}`,
      36,
      62,
    );
    ctx.strokeStyle = '#D8E2E6';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(36, 76);
    ctx.lineTo(note.canvasWidth - 36, 76);
    ctx.stroke();

    // Translate into page body
    ctx.save();
    ctx.translate(0, headerH);
    drawPaperBackground(ctx, note.canvasWidth, note.canvasHeight, note.paperStyle);

    for (const s of note.strokes) {
      if (s.tool === 'resaltador') drawInkStroke(ctx, s);
    }
    for (const s of note.strokes) {
      if (s.tool !== 'resaltador') drawInkStroke(ctx, s);
    }

    // Draw floating text boxes
    for (const box of note.textBoxes) {
      if (!box.text.trim()) continue;
      ctx.save();
      ctx.fillStyle = box.color || '#142329';
      const styleStr = `${box.italic ? 'italic ' : ''}${box.bold ? 'bold ' : ''}${box.fontSize}px system-ui, sans-serif`;
      ctx.font = styleStr;
      ctx.textBaseline = 'top';
      const lines = wrapCanvasText(ctx, box.text, box.width - 12);
      const lineH = box.fontSize * 1.4;
      lines.forEach((line, idx) => {
        const y = box.y + 8 + idx * lineH;
        ctx.fillText(line, box.x + 8, y);
        if (box.underline) {
          const w = ctx.measureText(line).width;
          ctx.strokeStyle = box.color || '#142329';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(box.x + 8, y + box.fontSize + 1);
          ctx.lineTo(box.x + 8 + w, y + box.fontSize + 1);
          ctx.stroke();
        }
      });
      ctx.restore();
    }
    ctx.restore();

    return new Promise((resolve) => out.toBlob((blob) => resolve(blob), 'image/png'));
  };

  const handleDownloadPng = async () => {
    if (!draftNote) return;
    const blob = await buildExportPngBlob(draftNote);
    if (!blob) return;
    const safeTitle = (draftNote.title || 'apunte_obra')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .slice(0, 48);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${work.code}_${safeTitle}_${draftNote.date}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    setExportNotice('Apunte descargado como imagen PNG.');
    setTimeout(() => setExportNotice(''), 2800);
  };

  const handleSavePngToAttachments = async () => {
    if (!draftNote) return;
    const blob = await buildExportPngBlob(draftNote);
    if (!blob) return;
    const safeTitle = (draftNote.title || 'apunte_obra')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .slice(0, 48);
    const fileName = `${work.code}_${safeTitle}_${draftNote.date}.png`;
    const att: AttachmentRecord = {
      id: generateId(),
      workId: work.id,
      fileName,
      mimeType: 'image/png',
      format: 'png',
      sizeBytes: blob.size,
      blob,
      uploadedAt: new Date().toISOString(),
    };
    await onSaveToAttachments(att);
    setExportNotice('Apunte guardado en Adjuntos de la obra.');
    setTimeout(() => setExportNotice(''), 2800);
  };

  const selectedBounds = useMemo(() => {
    if (!draftNote || selectedStrokeIds.size === 0) return null;
    const sel = draftNote.strokes.filter((s) => selectedStrokeIds.has(s.id));
    return getStrokeBounds(sel);
  }, [draftNote, selectedStrokeIds]);

  const activePalette = tool === 'resaltador' ? HIGHLIGHTER_COLORS : PEN_COLORS;
  const activeWidths = tool === 'resaltador' ? HIGHLIGHTER_WIDTH_PRESETS : WIDTH_PRESETS;

  const canvasCursor =
    tool === 'texto'
      ? 'text'
      : tool === 'seleccion'
        ? 'default'
        : tool === 'borrador'
          ? 'cell'
          : 'crosshair';

  const containerClass = fullscreen
    ? 'fixed inset-0 z-50 flex flex-col bg-[#F4F7F8] p-2 sm:p-3'
    : 'space-y-3';

  return (
    <div className={containerClass}>
      {/* Main OneNote-style container */}
      <div
        className={`flex min-h-0 flex-1 overflow-hidden rounded-xl border border-[#D8E2E6] bg-white ${
          fullscreen ? 'h-full' : 'min-h-[680px]'
        }`}
      >
        {/* Left Pages Sidebar (OneNote style) */}
        {showPagesList && (
          <aside className="flex w-60 shrink-0 flex-col border-r border-[#D8E2E6] bg-[#F8FAFB]">
            <div className="flex items-center justify-between border-b border-[#D8E2E6] px-3 py-2.5">
              <span className="text-xs font-semibold text-[#0F3D4C]">
                Páginas ({sortedNotes.length})
              </span>
              <button
                type="button"
                onClick={handleCreatePage}
                className="inline-flex items-center gap-1 rounded-md bg-[#0F3D4C] px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#145B6E]"
                title="Crear nueva página de apuntes"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                <span>Nueva</span>
              </button>
            </div>

            <div className="flex-1 space-y-1 overflow-y-auto p-2">
              {sortedNotes.length === 0 ? (
                <div className="px-2 py-6 text-center text-xs text-[#647982]">
                  Todavía no hay páginas. Crea la primera para escribir con lápiz óptico o teclado.
                </div>
              ) : (
                sortedNotes.map((n) => {
                  const active = n.id === draftNote?.id;
                  return (
                    <div
                      key={n.id}
                      className={`group flex items-start justify-between gap-1 rounded-lg px-2.5 py-2 text-left transition-colors ${
                        active
                          ? 'bg-[#E0F2FE] text-[#0F3D4C]'
                          : 'text-[#334E58] hover:bg-[#EFF4F6]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectPage(n)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="truncate text-xs font-semibold">
                          {n.title || 'Sin título'}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[#647982] tabular-nums">
                          <span>{formatDateES(n.date)}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {n.strokes.length + n.textBoxes.length}{' '}
                            {n.strokes.length + n.textBoxes.length === 1 ? 'elem.' : 'elems.'}
                          </span>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteNote(n)}
                        title="Eliminar página"
                        aria-label={`Eliminar ${n.title}`}
                        className="rounded p-1 text-[#7A8F99] opacity-70 transition-colors hover:bg-red-50 hover:text-red-700 hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        )}

        {/* Right Editor & Canvas Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* OneNote Ribbon Toolbar */}
          <div className="border-b border-[#D8E2E6] bg-[#F8FAFB] px-3 py-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              {/* Toggle Pages & Undo/Redo */}
              <div className="flex items-center gap-1 border-r border-[#D8E2E6] pr-2.5">
                <button
                  type="button"
                  onClick={() => setShowPagesList((v) => !v)}
                  title={showPagesList ? 'Ocultar lista de páginas' : 'Mostrar lista de páginas'}
                  className="rounded-md p-1.5 text-[#334E58] hover:bg-[#E7EFF3]"
                >
                  {showPagesList ? (
                    <PanelLeftClose className="h-4 w-4" />
                  ) : (
                    <PanelLeftOpen className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={undoStack.length === 0}
                  title="Deshacer (Ctrl+Z)"
                  className="rounded-md p-1.5 text-[#334E58] hover:bg-[#E7EFF3] disabled:opacity-35"
                >
                  <Undo2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={redoStack.length === 0}
                  title="Rehacer (Ctrl+Y)"
                  className="rounded-md p-1.5 text-[#334E58] hover:bg-[#E7EFF3] disabled:opacity-35"
                >
                  <Redo2 className="h-4 w-4" />
                </button>
              </div>

              {/* Core OneNote Tools */}
              <div className="flex items-center gap-1 border-r border-[#D8E2E6] pr-2.5">
                <button
                  type="button"
                  onClick={() => setTool('texto')}
                  title="Escribir texto (clic en la hoja)"
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium ${
                    tool === 'texto'
                      ? 'bg-[#0F3D4C] text-white'
                      : 'text-[#334E58] hover:bg-[#E7EFF3]'
                  }`}
                >
                  <Type className="h-3.5 w-3.5" />
                  <span className="hidden xl:inline">Texto</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTool('seleccion')}
                  title="Seleccionar / desplazar"
                  className={`rounded-md p-1.5 ${
                    tool === 'seleccion'
                      ? 'bg-[#0F3D4C] text-white'
                      : 'text-[#334E58] hover:bg-[#E7EFF3]'
                  }`}
                >
                  <MousePointer2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setTool('lazo')}
                  title="Selección con lazo"
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium ${
                    tool === 'lazo'
                      ? 'bg-[#0F3D4C] text-white'
                      : 'text-[#334E58] hover:bg-[#E7EFF3]'
                  }`}
                >
                  <Lasso className="h-3.5 w-3.5" />
                  <span className="hidden xl:inline">Lazo</span>
                </button>
              </div>

              {/* OneNote Pen Gallery */}
              <div className="flex items-center gap-1 border-r border-[#D8E2E6] pr-2.5">
                <button
                  type="button"
                  onClick={() => setTool('pluma')}
                  title="Pluma (sensible a presión)"
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium ${
                    tool === 'pluma'
                      ? 'bg-[#0F3D4C] text-white'
                      : 'text-[#334E58] hover:bg-[#E7EFF3]'
                  }`}
                >
                  <PenTool className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Pluma</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTool('lapiz')}
                  title="Lápiz grafito"
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium ${
                    tool === 'lapiz'
                      ? 'bg-[#0F3D4C] text-white'
                      : 'text-[#334E58] hover:bg-[#E7EFF3]'
                  }`}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Lápiz</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTool('resaltador')}
                  title="Resaltador fluorescente"
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium ${
                    tool === 'resaltador'
                      ? 'bg-[#0F3D4C] text-white'
                      : 'text-[#334E58] hover:bg-[#E7EFF3]'
                  }`}
                >
                  <Highlighter className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Resaltador</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTool('borrador')}
                  title="Borrador de trazo"
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium ${
                    tool === 'borrador'
                      ? 'bg-[#0F3D4C] text-white'
                      : 'text-[#334E58] hover:bg-[#E7EFF3]'
                  }`}
                >
                  <Eraser className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Borrador</span>
                </button>
              </div>

              {/* Ruler & Shapes */}
              <div className="relative flex items-center gap-1 border-r border-[#D8E2E6] pr-2.5">
                <button
                  type="button"
                  onClick={() => setRuler((r) => ({...r, visible: !r.visible}))}
                  title="Mostrar / ocultar regla virtual"
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium ${
                    ruler.visible
                      ? 'bg-[#1D758C] text-white'
                      : 'text-[#334E58] hover:bg-[#E7EFF3]'
                  }`}
                >
                  <Ruler className="h-3.5 w-3.5" />
                  <span className="hidden lg:inline">Regla</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setTool('formas');
                    setShowShapesMenu((v) => !v);
                  }}
                  title="Insertar formas geométricas"
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium ${
                    tool === 'formas'
                      ? 'bg-[#0F3D4C] text-white'
                      : 'text-[#334E58] hover:bg-[#E7EFF3]'
                  }`}
                >
                  <Shapes className="h-3.5 w-3.5" />
                  <span className="hidden lg:inline">Formas</span>
                </button>

                {showShapesMenu && (
                  <div className="absolute left-0 top-9 z-30 w-40 rounded-lg border border-[#D8E2E6] bg-white p-1.5 shadow-lg">
                    {SHAPE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setShapeType(opt.id);
                          setTool('formas');
                          setShowShapesMenu(false);
                        }}
                        className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium ${
                          shapeType === opt.id
                            ? 'bg-[#E0F2FE] text-[#0F3D4C]'
                            : 'text-[#334E58] hover:bg-[#F4F7F8]'
                        }`}
                      >
                        {opt.icon}
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Palm rejection toggle ("Solo lápiz") */}
              <button
                type="button"
                onClick={() => setStylusOnly((v) => !v)}
                title="Rechazo de palma: solo el lápiz óptico dibuja; el dedo desplaza la hoja"
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-1.5 text-xs font-medium transition-colors ${
                  stylusOnly
                    ? 'border-[#145B6E] bg-[#E0F2FE] text-[#0F3D4C]'
                    : 'border-[#CBD6DC] bg-white text-[#526770] hover:text-[#0F3D4C]'
                }`}
              >
                {stylusOnly ? (
                  <PenLine className="h-3.5 w-3.5" />
                ) : (
                  <Hand className="h-3.5 w-3.5" />
                )}
                <span>{stylusOnly ? 'Solo lápiz' : 'Táctil + lápiz'}</span>
              </button>

              {/* Right actions: zoom, fullscreen, export */}
              <div className="ml-auto flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
                  title="Alejar"
                  className="rounded-md p-1.5 text-[#334E58] hover:bg-[#E7EFF3]"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  title="Restablecer zoom"
                  className="w-11 text-center font-mono text-[11px] font-medium text-[#334E58] tabular-nums hover:text-[#0F3D4C]"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
                  title="Acercar"
                  className="rounded-md p-1.5 text-[#334E58] hover:bg-[#E7EFF3]"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setFullscreen((v) => !v)}
                  title={fullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
                  className="rounded-md p-1.5 text-[#334E58] hover:bg-[#E7EFF3]"
                >
                  {fullscreen ? (
                    <Minimize2 className="h-4 w-4" />
                  ) : (
                    <Maximize2 className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Second row: Colors, Thickness, Paper style, Actions */}
            {draftNote && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-[#E6ECEF] pt-2">
                <div className="flex flex-wrap items-center gap-3">
                  {/* Color swatches */}
                  <div className="flex items-center gap-1">
                    {activePalette.map((c) => {
                      const selected = activeColor.toLowerCase() === c.hex.toLowerCase();
                      return (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() => {
                            setActiveColor(c.hex);
                            if (selectedStrokeIds.size > 0) recolorSelectedStrokes(c.hex);
                          }}
                          title={c.label}
                          aria-label={c.label}
                          style={{backgroundColor: c.hex}}
                          className={`h-5 w-5 rounded-full border transition-transform ${
                            selected
                              ? 'scale-110 border-[#0F3D4C] ring-2 ring-[#0EA5E9]/50'
                              : 'border-black/15 hover:scale-105'
                          }`}
                        />
                      );
                    })}
                    <input
                      type="color"
                      value={activeColor}
                      onChange={(e) => {
                        setActiveColor(e.target.value);
                        if (selectedStrokeIds.size > 0) recolorSelectedStrokes(e.target.value);
                      }}
                      title="Otro color"
                      aria-label="Seleccionar otro color"
                      className="ml-0.5 h-5 w-6 cursor-pointer rounded border border-[#CBD6DC] bg-white p-0"
                    />
                  </div>

                  {/* Thickness presets */}
                  <div className="flex items-center gap-1 border-l border-[#D8E2E6] pl-3">
                    {activeWidths.map((wp) => {
                      const active = Math.abs(activeWidth - wp.value) < 0.2;
                      return (
                        <button
                          key={wp.value}
                          type="button"
                          onClick={() => setActiveWidth(wp.value)}
                          title={`Grosor ${wp.label}`}
                          className={`flex h-7 w-7 items-center justify-center rounded-md border ${
                            active
                              ? 'border-[#0F3D4C] bg-[#E0F2FE]'
                              : 'border-transparent hover:bg-[#E7EFF3]'
                          }`}
                        >
                          <span
                            className="block rounded-full bg-[#0F3D4C]"
                            style={{
                              width: Math.min(16, Math.max(3, wp.value * 0.7 + 2)),
                              height: Math.min(16, Math.max(3, wp.value * 0.7 + 2)),
                            }}
                          />
                        </button>
                      );
                    })}
                  </div>

                  {/* Paper style */}
                  <div className="flex items-center gap-1.5 border-l border-[#D8E2E6] pl-3">
                    <Grid3X3 className="h-3.5 w-3.5 text-[#647982]" />
                    <select
                      value={draftNote.paperStyle}
                      onChange={(e) =>
                        commitNoteUpdate((prev) => ({
                          ...prev,
                          paperStyle: e.target.value as FieldNotePaperStyle,
                        }))
                      }
                      aria-label="Estilo de papel"
                      className="rounded-md border border-[#CBD6DC] bg-white px-2 py-1 text-xs text-[#334E58] focus:border-[#0EA5E9] focus:outline-none"
                    >
                      {PAPER_STYLES.map((ps) => (
                        <option key={ps.id} value={ps.id}>
                          {ps.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Page export & clear actions */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[11px] text-[#647982]">
                    {saveState === 'saving' ? 'Guardando...' : 'Guardado'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setConfirmClearPage(true)}
                    disabled={
                      draftNote.strokes.length === 0 && draftNote.textBoxes.length === 0
                    }
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[#CBD6DC] bg-white px-2.5 py-1 text-[11px] font-medium text-[#526770] hover:bg-red-50 hover:text-red-700 disabled:opacity-40"
                    title="Limpiar trazos y textos de esta página"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Limpiar</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSavePngToAttachments}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[#CBD6DC] bg-white px-2.5 py-1 text-[11px] font-medium text-[#0F3D4C] hover:bg-[#EFF5F7]"
                    title="Guardar copia PNG en Adjuntos de la obra"
                  >
                    <Paperclip className="h-3.5 w-3.5 text-[#145B6E]" />
                    <span>A adjuntos</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadPng}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-[#0F3D4C] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#145B6E]"
                    title="Descargar esta página como imagen PNG"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Exportar PNG</span>
                  </button>
                </div>
              </div>
            )}

            {exportNotice && (
              <div className="mt-2 rounded-md border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-900">
                {exportNotice}
              </div>
            )}
          </div>

          {/* Empty state when no page exists */}
          {!draftNote ? (
            <div className="flex flex-1 flex-col items-center justify-center bg-[#F4F7F8] p-8 text-center">
              <PenTool className="h-10 w-10 text-[#145B6E]" />
              <h3 className="mt-3 text-base font-semibold text-[#0F3D4C]">
                Cuaderno de Apuntes de Obra
              </h3>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-[#526770]">
                Toma apuntes manuscritos con lápiz óptico (pluma, lápiz grafito, resaltador, borrador, lazo y regla virtual) o escribe cuadros de texto en cualquier lugar de la hoja. Cada página se guarda automáticamente y se sincroniza con tu Google Drive.
              </p>
              <button
                type="button"
                onClick={handleCreatePage}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#0F3D4C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#145B6E]"
              >
                <FilePlus2 className="h-4 w-4" />
                <span>Crear primera página de apuntes</span>
              </button>
            </div>
          ) : (
            /* Scrollable OneNote Page Workspace */
            <div
              ref={scrollWrapRef}
              className="flex-1 overflow-auto bg-[#EBF0F2] p-3 sm:p-5"
            >
              <div
                className="mx-auto overflow-hidden rounded-lg border border-[#D1DCE1] bg-white shadow-xs"
                style={{width: Math.round(draftNote.canvasWidth * zoom)}}
              >
                {/* OneNote Page Title Header */}
                <div className="border-b border-[#D8E2E6] bg-white px-6 py-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                    <input
                      type="text"
                      value={draftNote.title}
                      onChange={(e) =>
                        commitNoteUpdate((prev) => ({...prev, title: e.target.value}))
                      }
                      placeholder="Título del apunte..."
                      className="w-full border-b border-transparent bg-transparent text-xl font-bold text-[#0F3D4C] placeholder-[#94A8B2] focus:border-[#0EA5E9] focus:outline-none"
                    />
                    <input
                      type="date"
                      value={draftNote.date}
                      onChange={(e) =>
                        commitNoteUpdate((prev) => ({...prev, date: e.target.value}))
                      }
                      aria-label="Fecha del apunte"
                      className="shrink-0 rounded-md border border-[#D8E2E6] bg-[#F8FAFB] px-2.5 py-1 font-mono text-xs text-[#334E58] focus:border-[#0EA5E9] focus:outline-none"
                    />
                  </div>
                  <div className="mt-1 text-[11px] text-[#647982]">
                    {work.code} · {formatLongDateES(draftNote.date)}
                  </div>
                </div>

                {/* Ink Canvas + Overlays */}
                <div
                  className="relative select-none"
                  style={{
                    width: Math.round(draftNote.canvasWidth * zoom),
                    height: Math.round(draftNote.canvasHeight * zoom),
                  }}
                >
                  <canvas
                    ref={canvasRef}
                    onPointerDown={handleCanvasPointerDown}
                    onPointerMove={handleCanvasPointerMove}
                    onPointerUp={handleCanvasPointerUp}
                    onPointerCancel={handleCanvasPointerUp}
                    style={{
                      width: '100%',
                      height: '100%',
                      cursor: canvasCursor,
                      touchAction:
                        tool === 'seleccion' || stylusOnly ? 'pan-x pan-y' : 'none',
                    }}
                    className="block"
                  />

                  {/* Virtual OneNote Ruler Overlay */}
                  {ruler.visible && (
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        rulerDragRef.current = {
                          startX: e.clientX,
                          startY: e.clientY,
                          origCx: ruler.cx,
                          origCy: ruler.cy,
                        };
                      }}
                      style={{
                        left: ruler.cx * zoom,
                        top: ruler.cy * zoom,
                        width: ruler.length * zoom,
                        height: 60 * zoom,
                        transform: `translate(-50%, -50%) rotate(${ruler.angleDeg}deg)`,
                      }}
                      className="absolute z-20 flex cursor-move items-center justify-between rounded border border-[#0F3D4C]/40 bg-white/85 px-2 shadow-md backdrop-blur-[2px]"
                    >
                      {/* Tick marks along top edge */}
                      <div
                        className="pointer-events-none absolute inset-x-0 top-0 h-3"
                        style={{
                          backgroundImage:
                            'repeating-linear-gradient(90deg, #0F3D4C 0, #0F3D4C 1px, transparent 1px, transparent 10px)',
                          opacity: 0.45,
                        }}
                      />
                      <div className="flex items-center gap-1 pt-2">
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={() =>
                            setRuler((r) => ({...r, angleDeg: (r.angleDeg - 15) % 360}))
                          }
                          className="rounded bg-[#EFF5F7] p-1 text-[#0F3D4C] hover:bg-[#DCEBF0]"
                          title="Rotar -15°"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={() =>
                            setRuler((r) => ({...r, angleDeg: (r.angleDeg + 15) % 360}))
                          }
                          className="rounded bg-[#EFF5F7] p-1 text-[#0F3D4C] hover:bg-[#DCEBF0]"
                          title="Rotar +15°"
                        >
                          <RotateCw className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="pt-2 font-mono text-[11px] font-semibold text-[#0F3D4C] tabular-nums">
                        {ruler.angleDeg}°
                      </span>
                      <div className="flex items-center gap-1 pt-2">
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={() => setRuler((r) => ({...r, angleDeg: 0}))}
                          className="rounded bg-[#EFF5F7] px-1.5 py-0.5 text-[10px] font-medium text-[#0F3D4C] hover:bg-[#DCEBF0]"
                        >
                          0°
                        </button>
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={() => setRuler((r) => ({...r, angleDeg: 90}))}
                          className="rounded bg-[#EFF5F7] px-1.5 py-0.5 text-[10px] font-medium text-[#0F3D4C] hover:bg-[#DCEBF0]"
                        >
                          90°
                        </button>
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={() => setRuler((r) => ({...r, visible: false}))}
                          className="ml-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-red-700 hover:bg-red-50"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Lasso selection action bar */}
                  {selectedBounds && selectedStrokeIds.size > 0 && (
                    <div
                      style={{
                        left: Math.max(8, selectedBounds.minX * zoom),
                        top: Math.max(8, (selectedBounds.minY - 40) * zoom),
                      }}
                      className="absolute z-20 flex items-center gap-1 rounded-lg border border-[#CBD6DC] bg-white px-2 py-1 shadow-md"
                    >
                      <span className="mr-1 text-[10px] font-semibold text-[#526770] tabular-nums">
                        {selectedStrokeIds.size} trazo(s)
                      </span>
                      <button
                        type="button"
                        onClick={duplicateSelectedStrokes}
                        title="Duplicar selección"
                        className="rounded p-1 text-[#0F3D4C] hover:bg-[#EFF5F7]"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={deleteSelectedStrokes}
                        title="Eliminar selección"
                        className="rounded p-1 text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Floating OneNote Text Containers */}
                  {draftNote.textBoxes.map((box) => {
                    const isSelected = selectedTextBoxId === box.id;
                    const allowPointer = tool === 'texto' || tool === 'seleccion' || isSelected;
                    return (
                      <div
                        key={box.id}
                        style={{
                          left: box.x * zoom,
                          top: box.y * zoom,
                          width: box.width * zoom,
                          pointerEvents: allowPointer ? 'auto' : 'none',
                        }}
                        className={`absolute z-10 rounded-md transition-shadow ${
                          isSelected
                            ? 'border border-[#0EA5E9] bg-white/95 shadow-sm'
                            : 'border border-transparent hover:border-[#CBD6DC]'
                        }`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTextBoxId(box.id);
                        }}
                      >
                        {isSelected && (
                          <div className="flex items-center justify-between gap-1 border-b border-[#E5ECEF] bg-[#F4F7F8] px-1.5 py-1">
                            <div
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                textDragRef.current = {
                                  id: box.id,
                                  startClientX: e.clientX,
                                  startClientY: e.clientY,
                                  origX: box.x,
                                  origY: box.y,
                                };
                              }}
                              className="cursor-move px-1 text-[10px] font-semibold text-[#526770]"
                              title="Arrastrar cuadro de texto"
                            >
                              ⋮⋮
                            </div>
                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  commitNoteUpdate((prev) => ({
                                    ...prev,
                                    textBoxes: prev.textBoxes.map((b) =>
                                      b.id === box.id ? {...b, bold: !b.bold} : b,
                                    ),
                                  }))
                                }
                                className={`rounded p-1 ${box.bold ? 'bg-[#0F3D4C] text-white' : 'text-[#334E58] hover:bg-[#E7EFF3]'}`}
                                title="Negrita"
                              >
                                <Bold className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  commitNoteUpdate((prev) => ({
                                    ...prev,
                                    textBoxes: prev.textBoxes.map((b) =>
                                      b.id === box.id ? {...b, italic: !b.italic} : b,
                                    ),
                                  }))
                                }
                                className={`rounded p-1 ${box.italic ? 'bg-[#0F3D4C] text-white' : 'text-[#334E58] hover:bg-[#E7EFF3]'}`}
                                title="Cursiva"
                              >
                                <Italic className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  commitNoteUpdate((prev) => ({
                                    ...prev,
                                    textBoxes: prev.textBoxes.map((b) =>
                                      b.id === box.id
                                        ? {...b, underline: !b.underline}
                                        : b,
                                    ),
                                  }))
                                }
                                className={`rounded p-1 ${box.underline ? 'bg-[#0F3D4C] text-white' : 'text-[#334E58] hover:bg-[#E7EFF3]'}`}
                                title="Subrayado"
                              >
                                <Underline className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  commitNoteUpdate((prev) => ({
                                    ...prev,
                                    textBoxes: prev.textBoxes.map((b) =>
                                      b.id === box.id
                                        ? {...b, fontSize: Math.max(11, b.fontSize - 2)}
                                        : b,
                                    ),
                                  }))
                                }
                                className="rounded px-1 text-[10px] font-bold text-[#334E58] hover:bg-[#E7EFF3]"
                                title="Reducir tamaño"
                              >
                                A-
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  commitNoteUpdate((prev) => ({
                                    ...prev,
                                    textBoxes: prev.textBoxes.map((b) =>
                                      b.id === box.id
                                        ? {...b, fontSize: Math.min(34, b.fontSize + 2)}
                                        : b,
                                    ),
                                  }))
                                }
                                className="rounded px-1 text-[10px] font-bold text-[#334E58] hover:bg-[#E7EFF3]"
                                title="Aumentar tamaño"
                              >
                                A+
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  commitNoteUpdate(
                                    (prev) => ({
                                      ...prev,
                                      textBoxes: prev.textBoxes.filter(
                                        (b) => b.id !== box.id,
                                      ),
                                    }),
                                    true,
                                  );
                                  setSelectedTextBoxId(null);
                                }}
                                className="rounded p-1 text-red-700 hover:bg-red-50"
                                title="Eliminar texto"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        )}
                        <textarea
                          autoFocus={isSelected && !box.text}
                          value={box.text}
                          rows={Math.max(1, box.text.split('\n').length)}
                          placeholder="Escribe aquí..."
                          onChange={(e) =>
                            commitNoteUpdate((prev) => ({
                              ...prev,
                              textBoxes: prev.textBoxes.map((b) =>
                                b.id === box.id ? {...b, text: e.target.value} : b,
                              ),
                            }))
                          }
                          style={{
                            fontSize: box.fontSize * zoom,
                            fontWeight: box.bold ? 700 : 400,
                            fontStyle: box.italic ? 'italic' : 'normal',
                            textDecoration: box.underline ? 'underline' : 'none',
                            color: box.color || '#142329',
                          }}
                          className="w-full resize-x bg-transparent px-2 py-1 leading-snug focus:outline-none"
                        />
                      </div>
                    );
                  })}
                </div>

                {/* Expand page vertical space button */}
                <div className="flex items-center justify-center border-t border-[#E5ECEF] bg-[#F8FAFB] py-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      commitNoteUpdate((prev) => ({
                        ...prev,
                        canvasHeight: prev.canvasHeight + 460,
                      }))
                    }
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD6DC] bg-white px-3 py-1.5 text-xs font-medium text-[#0F3D4C] hover:bg-[#EFF5F7]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Agregar más espacio hacia abajo</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmClearPage}
        title="¿Limpiar esta página de apuntes?"
        description="Se borrarán todos los trazos y cuadros de texto de la página actual. Podrás usar Deshacer si cambias de opinión antes de salir."
        confirmLabel="Limpiar página"
        cancelLabel="Cancelar"
        danger
        onCancel={() => setConfirmClearPage(false)}
        onConfirm={() => {
          setConfirmClearPage(false);
          commitNoteUpdate(
            (prev) => ({...prev, strokes: [], textBoxes: []}),
            true,
          );
          setSelectedStrokeIds(new Set());
          setSelectedTextBoxId(null);
        }}
      />
    </div>
  );
}
