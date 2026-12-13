import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import {
  AlignCenter,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignCenterHorizontal,
  AlignCenterVertical,
  ArrowDownToLine,
  ArrowUpToLine,
  ChevronUp,
  Copy,
  Plus,
  EyeOff,
  FlipHorizontal2,
  Star as StarIcon,
  Triangle as TriangleIcon,
  Underline,
  CaseUpper,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  Bold,
  Check,
  ChevronDown,
  Circle,
  Download,
  Eraser,
  Eye,
  ArrowRight,
  BadgeCheck,
  Bookmark,
  Keyboard,
  MessageSquare,
  CircleDot,
  Heart,
  RectangleHorizontal,
  Frame,
  Settings2,
  Shapes,
  LayoutTemplate,
  Sparkles,
  Type,
  ImagePlus,
  Italic,
  Layers3,
  Minus,
  Palette,
  PenTool,
  Redo2,
  RotateCcw,
  Save,
  Send,
  Square,
  Trash2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  Canvas,
  Circle as FabricCircle,
  FabricImage,
  FabricText,
  ActiveSelection,
  Gradient,
  Group,
  Path,
  Polygon,
  Rect,
  Shadow,
  StaticCanvas,
  Triangle,
  filters as fabricFilters,
  util as fabricUtil,
  Textbox,
  type FabricObject,
} from 'fabric';
import { GRAPHICS, graphicDataUrl } from '@/data/graphics';
import { DESIGN_LIBRARY, LIBRARY_CATEGORIES, type LibraryCategory } from '@/data/designLibrary';
import { buildPdf, dataUrlToBytes } from '@/lib/pdf';
import { clearDraft, loadDraft, saveDraft, type DesignDraft } from '@/lib/draftStore';
import { BACKDROPS, PALETTES, backdropDataUrl } from '@/data/backgrounds';
import { TemplateThumb } from '@/components/TemplateThumb';
import { useRouter } from '@/lib/router';
import { createShareToken, randomId, useCatalog } from '@/lib/store';
import type { DesignProject, DesignTemplate, Product, TemplateElement, TemplateElementKind } from '@/lib/types';

/**
 * Template-driven design editor.
 *
 * Every element in the master template is drawn onto the canvas. Locked elements are marked
 * non-selectable so a customer can never damage the designer's composition; only the elements the
 * designer flagged as editable — plus anything the customer adds themselves — can be changed.
 *
 * Note on imagery: the studio's sample imagery is served from a CDN that does not permit the
 * cross-origin canvas read that a high-resolution export requires. Template image slots are
 * therefore drawn as clearly-labelled placeholder frames, and the customer uploads their own photo
 * (read locally as a data URL, which never taints the canvas). This keeps export reliable and is
 * honest about what is still a placeholder.
 */

type EditorObjectData = {
  id: string;
  label: string;
  kind: TemplateElementKind;
  editable: boolean;
  uploaded?: boolean;
  crop?: { l: number; t: number; r: number; b: number };
  curve?: { text: string; amount: number; size: number; fill: string; font: string; weight: string };
};

type EditorObject = FabricObject & { data?: EditorObjectData };

type HistoryEntry = { json: string };

const SAFE_MARGIN_MM = 5;
const PALETTE = ['#e42b52', '#ffaf70', '#1e2024', '#ffffff', '#f5f1eb', '#7a5c2e', '#e6c27a', '#16243f', '#2fb8ff', '#1f8a52', '#7c3aed', '#ff3b30'];
const GRADIENTS: [string, string][] = [['#e42b52', '#ffaf70'], ['#1e2024', '#4a3a52'], ['#fbfaf8', '#ecd9bf'], ['#16243f', '#2fb8ff'], ['#7c3aed', '#ffaf70'], ['#1f8a52', '#e6f7ee']];
function Swatches({ colours, onPick, label }: { colours: string[]; onPick: (colour: string) => void; label: string }) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {colours.map((colour) => <button key={colour} type="button" aria-label={`${label} ${colour}`} onClick={() => onPick(colour)} className="h-6 w-6 rounded-full border border-[#1e2024]/15 transition hover:scale-110" style={{ background: colour }} />)}
    </div>
  );
}
const MIN_ZOOM = 0.4;
const MAX_ZOOM = 1.8;

const fontsFallback = ['DM Sans', 'DM Serif Display', 'Georgia', 'Arial', 'Courier New'];

function isEditable(object: FabricObject | null): boolean {
  return Boolean((object as EditorObject | null)?.data?.editable);
}

function objectData(object: FabricObject | null): EditorObjectData | undefined {
  return (object as EditorObject | null)?.data;
}

function buildCurvedText(spec: NonNullable<EditorObjectData['curve']>): Group {
  const chars = Array.from(spec.text || ' ').map((ch) => new FabricText(ch, { fontFamily: spec.font, fontSize: spec.size, fontWeight: spec.weight, fill: spec.fill, originX: 'center', originY: 'center' }));
  const widths = chars.map((c) => Math.max(c.width ?? 0, spec.size * 0.3));
  const total = widths.reduce((a, b) => a + b, 0);
  const theta = (Math.abs(spec.amount) / 100) * Math.PI * 1.6;
  if (theta < 0.02) {
    let x = -total / 2;
    chars.forEach((c, i) => { c.set({ left: x + widths[i] / 2, top: 0 }); x += widths[i]; });
  } else {
    const radius = total / theta;
    const dir = spec.amount > 0 ? 1 : -1;
    let run = 0;
    chars.forEach((c, i) => {
      const phi = (run + widths[i] / 2) / radius - theta / 2;
      run += widths[i];
      c.set({ left: radius * Math.sin(phi), top: dir * (-radius * Math.cos(phi) + radius), angle: (dir * phi * 180) / Math.PI });
    });
  }
  return new Group(chars, { originX: 'center', originY: 'center' });
}

function isTextObject(object: FabricObject | null): object is FabricText {
  return Boolean(object && ['Text', 'IText', 'Textbox'].includes(object.type ?? ''));
}

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'design';
}

/** Renders one template element to a Fabric object. Remote image sources become placeholder frames. */
async function elementToObject(element: TemplateElement): Promise<FabricObject | null> {
  const obj = await elementToObjectBase(element);
  if (obj) {
    if (element.opacity !== undefined) obj.set({ opacity: element.opacity });
    if (element.angle) obj.set({ angle: element.angle });
  }
  return obj;
}

async function elementToObjectBase(element: TemplateElement): Promise<FabricObject | null> {
  const data: EditorObjectData = {
    id: element.id,
    label: element.label,
    kind: element.kind,
    editable: element.editable,
  };

  if (element.kind === 'text') {
    const shared = {
      left: element.left,
      top: element.top,
      fontFamily: element.fontFamily ?? 'DM Sans',
      fontSize: element.fontSize ?? 18,
      fontWeight: element.fontWeight ?? 'normal',
      fontStyle: element.fontStyle ?? 'normal',
      fill: element.fill ?? '#1e2024',
      lineHeight: element.lineHeight ?? 1.16,
      charSpacing: element.charSpacing ?? 0,
      textAlign: element.textAlign ?? 'left',
      originX: 'left' as const,
      originY: 'top' as const,
      lockScalingFlip: true,
      data,
    };
    if (element.width) {
      return new Textbox(element.text ?? '', { ...shared, width: element.width });
    }
    return new FabricText(element.text ?? '', shared);
  }

  if (element.graphic) {
    try {
      const image = await FabricImage.fromURL(graphicDataUrl(element.graphic, element.fill ?? '#1e2024'));
      image.set({ left: element.left, top: element.top, originX: 'left', originY: 'top', data: { ...data, graphic: element.graphic } as never });
      image.scaleToWidth(element.width ?? 100);
      return image;
    } catch {
      return null;
    }
  }

  if (element.kind === 'shape') {
    if (element.radius) {
      return new FabricCircle({
        left: element.left,
        top: element.top,
        radius: element.radius,
        fill: element.fill ?? '#1e2024',
        stroke: element.stroke,
        strokeWidth: element.strokeWidth ?? 0,
        originX: 'left',
        originY: 'top',
        data,
      });
    }
    const rectWidth = element.width ?? 10;
    const rectHeight = element.height ?? 10;
    return new Rect({
      left: element.left,
      top: element.top,
      width: rectWidth,
      height: rectHeight,
      rx: element.rx ?? 0,
      ry: element.rx ?? 0,
      fill: element.fillTo
        ? new Gradient({ type: 'linear', gradientUnits: 'pixels', coords: { x1: 0, y1: 0, x2: rectWidth, y2: rectHeight }, colorStops: [{ offset: 0, color: element.fill ?? '#fff' }, { offset: 1, color: element.fillTo }] })
        : element.fill ?? '#1e2024',
      stroke: element.stroke,
      strokeWidth: element.strokeWidth ?? 0,
      originX: 'left',
      originY: 'top',
      data,
    });
  }

  // Image element.
  const width = element.width ?? 120;
  const height = element.height ?? width;
  if (element.src && element.src.startsWith('data:')) {
    try {
      const image = await FabricImage.fromURL(element.src);
      image.set({ left: element.left, top: element.top, originX: 'left', originY: 'top', data });
      image.scaleToWidth(width);
      return image;
    } catch {
      // Fall through to the placeholder frame below.
    }
  }
  return createImagePlaceholder(element.left, element.top, width, height, data, element.label, element.fill, element.rx);
}

/** A dashed frame standing in for a photo or logo slot the customer should replace. */
function createImagePlaceholder(left: number, top: number, width: number, height: number, data: EditorObjectData, label: string, tint?: string, radius = 6): Rect {
  const frame = new Rect({
    left,
    top,
    width,
    height,
    fill: tint ?? 'rgba(30,32,36,0.06)',
    stroke: '#b9b4ad',
    strokeWidth: 1,
    strokeDashArray: [6, 5],
    rx: radius,
    ry: radius,
    originX: 'left',
    originY: 'top',
    data: { ...data, kind: 'image' },
  });
  frame.set('placeholderLabel', label);
  return frame;
}

type DesignEditorProps = {
  template: DesignTemplate;
  product?: Product;
  onClose: () => void;
  onContinue: (payload: { project: DesignProject; previewDataUrl: string }) => void;
};

export default function DesignEditor({ template, product, onClose, onContinue }: DesignEditorProps) {
  const { database, saveCustomerDesign } = useCatalog();
  const canvasElementRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<Canvas | null>(null);
  const historyRef = useRef<HistoryEntry[]>([]);
  const historyIndexRef = useRef(-1);
  const restoringRef = useRef(false);
  const guideObjectsRef = useRef<FabricObject[]>([]);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const backgroundInputRef = useRef<HTMLInputElement | null>(null);
  const replacingRef = useRef<FabricObject | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const [ready, setReady] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [previewMode, setPreviewMode] = useState(false);
  const [showGuides, setShowGuides] = useState(false);
  const [active, setActive] = useState<FabricObject | null>(null);
  const [notice, setNotice] = useState('');
  const [projectId, setProjectId] = useState<string | null>(null);
  const [selection, setSelection] = useState<string>(''); // read-only mirror of the selected element
  const [, setTick] = useState(0); // re-renders the layers list after canvas changes
  const [showKeys, setShowKeys] = useState(false);
  const [leftTab, setLeftTab] = useState<'templates' | 'backdrops' | 'elements' | 'graphics' | 'text' | 'uploads' | 'layers' | 'page'>('elements');
  const [libCategory, setLibCategory] = useState<LibraryCategory | 'All'>('All');
  const [bdPalette, setBdPalette] = useState('royal');
  const [snap, setSnap] = useState(false);
  const snapRef = useRef(false);
  snapRef.current = snap;
  const clipboardRef = useRef<FabricObject | null>(null);
  const [gfxCat, setGfxCat] = useState<string>('All');
  const [gfxTerm, setGfxTerm] = useState('');
  const { navigate } = useRouter();
  const pagesRef = useRef<string[]>([]);
  const pageIndexRef = useRef(0);
  const syncTimerRef = useRef<number | null>(null);
  const syncPageRef = useRef<() => void>(() => undefined);
  const [pageIndex, setPageIndex] = useState(0);
  const [pageThumbs, setPageThumbs] = useState<string[]>([]);
  const [draft, setDraft] = useState<DesignDraft | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [exporting, setExporting] = useState('');
  const draftKey = `design:${template.id}`;
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false); // guards against duplicate submissions from repeated clicks

  const fonts = template.fonts.length ? template.fonts : fontsFallback;
  const pxPerMm = template.canvasWidth / template.printWidthMm;
  const bleedPx = Math.max(0, Math.round(template.bleedMm * pxPerMm));
  const safePx = Math.round(SAFE_MARGIN_MM * pxPerMm);

  const myDesigns = useMemo(
    () =>
      database.projects
        .filter((project) => project.templateId === template.id)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [database.projects, template.id],
  );

  /* ---------------------------------------------------------- guides */

  const applyGuides = useCallback(
    (canvas: Canvas, enabled: boolean) => {
      guideObjectsRef.current.forEach((object) => canvas.remove(object));
      guideObjectsRef.current = [];
      if (!enabled) {
        canvas.requestRenderAll();
        return;
      }
      const guideStyle = {
        fill: 'transparent',
        strokeWidth: 1,
        strokeDashArray: [6, 4],
        selectable: false,
        evented: false,
        excludeFromExport: true,
        strokeUniform: true,
        originX: 'left' as const,
        originY: 'top' as const,
      };
      const objects: FabricObject[] = [];
      if (bleedPx > 0) {
        objects.push(new Rect({ ...guideStyle, left: -bleedPx, top: -bleedPx, width: template.canvasWidth + bleedPx * 2, height: template.canvasHeight + bleedPx * 2, stroke: '#7c3aed' }));
      }
      objects.push(new Rect({ ...guideStyle, left: 0, top: 0, width: template.canvasWidth, height: template.canvasHeight, stroke: '#e42b52' }));
      objects.push(new Rect({ ...guideStyle, left: safePx, top: safePx, width: template.canvasWidth - safePx * 2, height: template.canvasHeight - safePx * 2, stroke: '#0ea5e9' }));
      objects.forEach((object) => canvas.add(object));
      objects.forEach((object) => canvas.bringObjectToFront(object));
      guideObjectsRef.current = objects;
      canvas.requestRenderAll();
    },
    [bleedPx, safePx, template.canvasHeight, template.canvasWidth],
  );

  /* ---------------------------------------------------------- history */

  const recordHistory = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || restoringRef.current) return;
    const json = JSON.stringify(canvas.toObject(['data']));
    if (historyRef.current[historyIndexRef.current]?.json === json) return;
    historyRef.current = historyRef.current.slice(0, historyIndexRef.current + 1);
    historyRef.current.push({ json });
    if (historyRef.current.length > 40) historyRef.current.shift();
    historyIndexRef.current = historyRef.current.length - 1;
    setTick((value) => value + 1);
    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(() => syncPageRef.current(), 700);
  }, []);

  const restoreHistory = useCallback(
    async (index: number) => {
      const canvas = canvasRef.current;
      const entry = historyRef.current[index];
      if (!canvas || !entry) return;
      restoringRef.current = true;
      await canvas.loadFromJSON(JSON.parse(entry.json));
      canvas.backgroundColor = canvas.backgroundColor ?? template.backgroundColor;
      applyGuides(canvas, showGuides);
      restoringRef.current = false;
      historyIndexRef.current = index;
      canvas.discardActiveObject();
      setActive(null);
      canvas.requestRenderAll();
    },
    [applyGuides, showGuides, template.backgroundColor],
  );

  /* ---------------------------------------------------------- canvas setup */

  useEffect(() => {
    if (!canvasElementRef.current) return;
    let disposed = false;

    const canvas = new Canvas(canvasElementRef.current, {
      width: template.canvasWidth,
      height: template.canvasHeight,
      backgroundColor: template.backgroundColor,
      preserveObjectStacking: true,
      selection: true,
    });
    canvasRef.current = canvas;

    const syncSelection = () => {
      const object = canvas.getActiveObject() ?? null;
      setActive(object);
      setSelection(object ? objectData(object)?.label ?? '' : '');
    };

    const handleModified = () => {
      recordHistory();
      syncSelection();
    };

    canvas.on('selection:created', syncSelection);
    canvas.on('selection:updated', syncSelection);
    canvas.on('selection:cleared', () => {
      setActive(null);
      setSelection('');
    });
    canvas.on('object:modified', handleModified);
    canvas.on('object:moving', (event) => {
      if (!snapRef.current || !event.target) return;
      const grid = 10;
      event.target.set({ left: Math.round((event.target.left ?? 0) / grid) * grid, top: Math.round((event.target.top ?? 0) / grid) * grid });
    });
    canvas.on('object:added', recordHistory);
    canvas.on('object:removed', recordHistory);
    canvas.on('mouse:dblclick', (event) => {
      const target = event.target as EditorObject | undefined;
      if (target && isEditable(target) && isTextObject(target)) {
        canvas.setActiveObject(target);
        (target as unknown as { enterEditing: () => void; selectAll: () => void }).enterEditing();
        (target as unknown as { enterEditing: () => void; selectAll: () => void }).selectAll();
        canvas.requestRenderAll();
      }
    });

    const build = async () => {
      const objects = await Promise.all(template.elements.map((element) => elementToObject(element)));
      if (disposed) return;
      const valid = objects.filter((object): object is FabricObject => Boolean(object));
      valid.forEach((object) => {
        if (!isEditable(object)) {
          object.selectable = false;
          object.evented = false;
        }
        canvas.add(object);
      });
      applyGuides(canvas, false);
      recordHistory();
      pagesRef.current = [JSON.stringify(canvas.toObject(['data']))];
      pageIndexRef.current = 0;
      setPageIndex(0);
      setPageThumbs([canvas.toDataURL({ format: 'jpeg', quality: 0.5, multiplier: 0.25 })]);
      void loadDraft(`design:${template.id}`).then((found) => {
        if (!disposed && found && found.pages.length && found.pages.join() !== pagesRef.current.join()) setDraft(found);
      }).catch(() => undefined);
      setReady(true);
      canvas.requestRenderAll();
    };

    void build();

    return () => {
      disposed = true;
      canvas.dispose();
      canvasRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template.id]);

  /* ---------------------------------------------------------- zoom fit */

  useEffect(() => {
    if (!ready) return;
    const fit = () => {
      const wrap = wrapRef.current;
      if (!wrap) return;
      const availableWidth = wrap.clientWidth - 48;
      const availableHeight = wrap.clientHeight - 48;
      const next = Math.min(1, availableWidth / template.canvasWidth, availableHeight / template.canvasHeight);
      setZoom(Math.max(MIN_ZOOM, Number(next.toFixed(3))));
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [ready, template.canvasHeight, template.canvasWidth]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setZoom(zoom);
    canvas.setDimensions({ width: template.canvasWidth * zoom, height: template.canvasHeight * zoom });
    canvas.requestRenderAll();
  }, [zoom, template.canvasHeight, template.canvasWidth]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !ready) return;
    canvas.selection = !previewMode;
    canvas.getObjects().forEach((object) => {
      const editable = isEditable(object);
      object.selectable = !previewMode && editable;
      object.evented = !previewMode && editable;
    });
    if (previewMode) canvas.discardActiveObject();
    canvas.requestRenderAll();
  }, [previewMode, ready]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !ready) return;
    applyGuides(canvas, showGuides && !previewMode);
  }, [showGuides, previewMode, ready, applyGuides]);

  /* ---------------------------------------------------------- mutations */

  const flash = (message: string) => {
    setNotice(message);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(''), 2600);
  };

  const updateActive = (property: string, value: unknown) => {
    const canvas = canvasRef.current;
    if (!canvas || !active || !isEditable(active)) return;
    const graphicId = (active as unknown as { data?: { graphic?: string } }).data?.graphic;
    if (property === 'fill' && graphicId && typeof value === 'string' && active instanceof FabricImage) {
      void active.setSrc(graphicDataUrl(graphicId, value)).then(() => {
        canvas.requestRenderAll();
        recordHistory();
      });
      return;
    }
    active.set(property as keyof FabricObject, value as never);
    active.setCoords();
    canvas.requestRenderAll();
    recordHistory();
    setActive(canvas.getActiveObject() ?? null);
  };

  const addText = (preset: 'heading' | 'subheading' | 'body' = 'subheading') => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const look = { heading: { label: 'Add a heading', size: 56, weight: '800' }, subheading: { label: 'Your text here', size: 32, weight: '600' }, body: { label: 'Add a little body text', size: 20, weight: 'normal' } }[preset];
    const boxWidth = Math.round(template.canvasWidth * 0.8);
    const text = new Textbox(look.label, {
      width: boxWidth,
      textAlign: 'center',
      left: (template.canvasWidth - boxWidth) / 2,
      top: template.canvasHeight / 2 - 30,
      fontFamily: fonts[0],
      fontSize: look.size,
      fontWeight: look.weight,
      fill: preset === 'body' ? '#1e2024' : '#e42b52',
      originX: 'left',
      originY: 'top',
      data: { id: `custom-${randomId()}`, label: 'Added text', kind: 'text', editable: true },
    });
    canvas.add(text);
    canvas.setActiveObject(text);
    canvas.requestRenderAll();
    recordHistory();
  };

  const addStyledText = (style: 'elegant' | 'poster' | 'caption' | 'tag') => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const serif = fonts.find((f) => /serif|georgia|playfair|display/i.test(f)) ?? fonts[0];
    const look = {
      elegant: { text: 'Elegant Title', fontFamily: serif, fontSize: 46, fontWeight: 'normal', fill: '#7a5c2e', charSpacing: 40 },
      poster: { text: 'BIG BOLD POSTER', fontFamily: fonts[0], fontSize: 44, fontWeight: '800', fill: '#1e2024', charSpacing: 20 },
      caption: { text: 'a soft little caption', fontFamily: fonts[0], fontSize: 20, fontWeight: 'normal', fill: '#62646b', charSpacing: 0 },
      tag: { text: '  SPECIAL OFFER  ', fontFamily: fonts[0], fontSize: 26, fontWeight: '800', fill: '#ffffff', charSpacing: 80, backgroundColor: '#e42b52' },
    }[style];
    const boxWidth = Math.round(template.canvasWidth * 0.8);
    const text = new Textbox(look.text, {
      ...look,
      width: boxWidth,
      textAlign: 'center',
      left: (template.canvasWidth - boxWidth) / 2,
      top: template.canvasHeight / 2 - 30,
      originX: 'left',
      originY: 'top',
      data: { id: `custom-${randomId()}`, label: 'Styled text', kind: 'text', editable: true },
    } as never);
    canvas.add(text);
    canvas.setActiveObject(text);
    canvas.requestRenderAll();
    recordHistory();
  };

  const addShape = (kind: 'circle' | 'square' | 'line' | 'triangle' | 'star' | 'heart' | 'arrow' | 'ring' | 'pill' | 'frame' | 'badge' | 'ribbon' | 'divider' | 'bubble') => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const data = { id: `custom-${randomId()}`, label: `Added ${kind}`, kind: 'shape' as const, editable: true };
    const cx = template.canvasWidth / 2;
    const cy = template.canvasHeight / 2;
    const starPoints = Array.from({ length: 10 }, (_, i) => {
      const angle = (Math.PI / 5) * i - Math.PI / 2;
      const r = i % 2 === 0 ? 54 : 22;
      return { x: Math.cos(angle) * r, y: Math.sin(angle) * r };
    });
    const burst = Array.from({ length: 32 }, (_, i) => {
      const angle = (Math.PI / 16) * i - Math.PI / 2;
      const r = i % 2 === 0 ? 56 : 46;
      return { x: Math.cos(angle) * r, y: Math.sin(angle) * r };
    });
    const object =
      kind === 'frame'
        ? new Rect({ left: 24, top: 24, width: template.canvasWidth - 48, height: template.canvasHeight - 48, fill: 'rgba(0,0,0,0)', stroke: '#b98a3e', strokeWidth: 3, originX: 'left', originY: 'top', data })
        : kind === 'badge'
          ? new Polygon(burst, { left: cx - 56, top: cy - 56, fill: '#e42b52', originX: 'left', originY: 'top', data } as never)
          : kind === 'ribbon'
            ? new Path('M 0 0 H 180 L 160 20 L 180 40 H 0 L 20 20 Z', { left: cx - 90, top: cy - 20, fill: '#e42b52', originX: 'left', originY: 'top', data } as never)
            : kind === 'divider'
              ? new Path('M 0 10 H 70 M 90 10 L 100 0 L 110 10 L 100 20 Z M 130 10 H 200', { left: cx - 100, top: cy - 10, fill: '#b98a3e', stroke: '#b98a3e', strokeWidth: 2, originX: 'left', originY: 'top', data } as never)
              : kind === 'bubble'
                ? new Path('M 10 0 H 170 Q 180 0 180 10 V 60 Q 180 70 170 70 H 60 L 30 95 L 40 70 H 10 Q 0 70 0 60 V 10 Q 0 0 10 0 Z', { left: cx - 90, top: cy - 48, fill: '#ffffff', stroke: '#1e2024', strokeWidth: 3, originX: 'left', originY: 'top', data } as never)
      : kind === 'heart'
        ? new Path('M 50 90 C -25 40 15 -10 50 30 C 85 -10 125 40 50 90 Z', { left: cx - 50, top: cy - 45, fill: '#e42b52', originX: 'left', originY: 'top', data } as never)
        : kind === 'arrow'
          ? new Path('M 0 20 H 70 V 0 L 110 30 L 70 60 V 40 H 0 Z', { left: cx - 55, top: cy - 30, fill: '#1e2024', originX: 'left', originY: 'top', data } as never)
          : kind === 'ring'
            ? new FabricCircle({ left: cx - 48, top: cy - 48, radius: 48, fill: 'rgba(0,0,0,0)', stroke: '#e42b52', strokeWidth: 8, originX: 'left', originY: 'top', data })
            : kind === 'pill'
              ? new Rect({ left: cx - 80, top: cy - 22, width: 160, height: 44, rx: 22, ry: 22, fill: '#ffaf70', originX: 'left', originY: 'top', data })
      : kind === 'triangle'
        ? new Triangle({ left: cx - 48, top: cy - 42, width: 96, height: 84, fill: '#ffaf70', originX: 'left', originY: 'top', data } as never)
        : kind === 'star'
          ? new Polygon(starPoints, { left: cx - 54, top: cy - 54, fill: '#e42b52', originX: 'left', originY: 'top', data } as never)
          : kind === 'circle'
        ? new FabricCircle({ left: template.canvasWidth / 2 - 42, top: template.canvasHeight / 2 - 42, radius: 42, fill: '#ffaf70', originX: 'left', originY: 'top', data })
        : kind === 'square'
          ? new Rect({ left: template.canvasWidth / 2 - 45, top: template.canvasHeight / 2 - 45, width: 90, height: 90, rx: 14, ry: 14, fill: '#e42b52', originX: 'left', originY: 'top', data })
          : new Rect({ left: template.canvasWidth / 2 - 90, top: template.canvasHeight / 2 - 4, width: 180, height: 8, rx: 4, ry: 4, fill: '#1e2024', originX: 'left', originY: 'top', data });
    canvas.add(object);
    canvas.setActiveObject(object);
    canvas.requestRenderAll();
    recordHistory();
  };

  const readFileAsDataUrl = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('That file could not be read.'));
      reader.readAsDataURL(file);
    });

  const addImage = async (file: File) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = await readFileAsDataUrl(file);
    const image = await FabricImage.fromURL(dataUrl);
    image.scaleToWidth(Math.min(280, image.width ?? 280));
    image.set({
      left: template.canvasWidth / 2 - 120,
      top: template.canvasHeight / 2 - 90,
      originX: 'left',
      originY: 'top',
      data: { id: `custom-${randomId()}`, label: 'Added image', kind: 'image', editable: true, uploaded: true },
    });
    canvas.add(image);
    canvas.setActiveObject(image);
    canvas.requestRenderAll();
    recordHistory();
  };

  const replaceImage = async (file: File) => {
    const canvas = canvasRef.current;
    const target = replacingRef.current;
    if (!canvas || !target) return;
    const dataUrl = await readFileAsDataUrl(file);
    const previousWidth = target.getScaledWidth();
    if (target instanceof FabricImage) {
      await target.setSrc(dataUrl);
      const ratio = previousWidth / (target.width ?? previousWidth);
      target.set({ scaleX: ratio, scaleY: ratio });
    } else {
      // Replacing a placeholder frame with a real image: fill ("cover") the frame and keep its rounded shape.
      const image = await FabricImage.fromURL(dataUrl);
      const frameW = target.getScaledWidth();
      const frameH = target.getScaledHeight();
      const scale = Math.max(frameW / (image.width ?? 1), frameH / (image.height ?? 1));
      const radius = (target as unknown as { rx?: number }).rx ?? 0;
      const index = canvas.getObjects().indexOf(target);
      image.set({
        left: target.getCenterPoint().x,
        top: target.getCenterPoint().y,
        originX: 'center',
        originY: 'center',
        scaleX: scale,
        scaleY: scale,
        angle: target.angle ?? 0,
        data: { ...(objectData(target) ?? { id: randomId(), label: 'Image', kind: 'image', editable: true }), uploaded: true },
      });
      image.clipPath = new Rect({ width: frameW / scale, height: frameH / scale, rx: radius / scale, ry: radius / scale, originX: 'center', originY: 'center', left: 0, top: 0 });
      canvas.remove(target);
      canvas.insertAt(index, image);
      canvas.setActiveObject(image);
      setActive(image);
    }
    canvas.requestRenderAll();
    recordHistory();
    flash('Image updated');
  };

  const setBackgroundImage = async (file: File) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = await readFileAsDataUrl(file);
    const image = await FabricImage.fromURL(dataUrl);
    const scale = Math.max(template.canvasWidth / (image.width ?? 1), template.canvasHeight / (image.height ?? 1));
    image.set({ left: template.canvasWidth / 2, top: template.canvasHeight / 2, originX: 'center', originY: 'center', scaleX: scale, scaleY: scale, selectable: false, evented: false });
    canvas.backgroundImage = image;
    canvas.requestRenderAll();
    recordHistory();
    flash('Background image applied');
  };

  const deleteSelected = () => {
    const canvas = canvasRef.current;
    if (!canvas || !active || !isEditable(active)) return;
    canvas.remove(active);
    canvas.discardActiveObject();
    setActive(null);
    canvas.requestRenderAll();
    recordHistory();
  };

  const duplicateSelected = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !active || !isEditable(active)) return;
    const copy = await active.clone(['data']);
    const base = objectData(active);
    copy.set({ left: (active.left ?? 0) + 24, top: (active.top ?? 0) + 24 });
    copy.set('data', { ...(base ?? { label: 'Copy', kind: 'shape', editable: true }), id: `custom-${randomId()}`, editable: true } as never);
    canvas.add(copy);
    canvas.setActiveObject(copy);
    setActive(copy);
    canvas.requestRenderAll();
    recordHistory();
    flash('Duplicated');
  };

  const arrange = (move: 'forward' | 'backward' | 'front' | 'back') => {
    const canvas = canvasRef.current;
    if (!canvas || !active || !isEditable(active)) return;
    if (move === 'forward') canvas.bringObjectForward(active);
    if (move === 'backward') canvas.sendObjectBackwards(active);
    if (move === 'front') canvas.bringObjectToFront(active);
    if (move === 'back') canvas.sendObjectToBack(active);
    canvas.requestRenderAll();
    recordHistory();
  };

  const alignToPage = (edge: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => {
    const canvas = canvasRef.current;
    if (!canvas || !active || !isEditable(active)) return;
    const width = active.getScaledWidth();
    const height = active.getScaledHeight();
    if (edge === 'left') active.set({ left: 0 });
    if (edge === 'center') active.set({ left: (template.canvasWidth - width) / 2 });
    if (edge === 'right') active.set({ left: template.canvasWidth - width });
    if (edge === 'top') active.set({ top: 0 });
    if (edge === 'middle') active.set({ top: (template.canvasHeight - height) / 2 });
    if (edge === 'bottom') active.set({ top: template.canvasHeight - height });
    active.setCoords();
    canvas.requestRenderAll();
    recordHistory();
  };

  const toggleVisible = (object: FabricObject) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    object.set({ visible: object.visible === false });
    if (object.visible === false) canvas.discardActiveObject();
    canvas.requestRenderAll();
    recordHistory();
  };

  const toggleShadow = () => {
    if (!active) return;
    updateActive('shadow', active.shadow ? null : new Shadow({ color: 'rgba(0,0,0,0.35)', blur: 14, offsetX: 0, offsetY: 6 }));
  };

  const setPageGradient = (from: string, to: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.backgroundColor = new Gradient({ type: 'linear', coords: { x1: 0, y1: 0, x2: template.canvasWidth, y2: template.canvasHeight }, colorStops: [{ offset: 0, color: from }, { offset: 1, color: to }] });
    canvas.requestRenderAll();
    recordHistory();
  };

  const addGraphic = async (id: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const size = Math.round(Math.min(template.canvasWidth, template.canvasHeight) * 0.38);
    const image = await FabricImage.fromURL(graphicDataUrl(id, '#e42b52'));
    image.set({ left: (template.canvasWidth - size) / 2, top: (template.canvasHeight - size) / 2, originX: 'left', originY: 'top', data: { id: `custom-${randomId()}`, label: 'Graphic', kind: 'shape', editable: true, graphic: id } as never });
    image.scaleToWidth(size);
    canvas.add(image);
    canvas.setActiveObject(image);
    canvas.requestRenderAll();
    recordHistory();
  };

  const applyLibraryTemplate = async (target: DesignTemplate) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (target.canvasWidth !== template.canvasWidth || target.canvasHeight !== template.canvasHeight) {
      navigate(`/editor/${target.id}`);
      return;
    }
    const objects = await Promise.all(target.elements.map((element) => elementToObject(element)));
    canvas.discardActiveObject();
    canvas.getObjects().slice().forEach((object) => canvas.remove(object));
    canvas.backgroundColor = target.backgroundColor;
    objects.filter((o): o is FabricObject => Boolean(o)).forEach((object) => {
      if (!isEditable(object)) {
        object.selectable = false;
        object.evented = false;
      }
      canvas.add(object);
    });
    canvas.requestRenderAll();
    recordHistory();
  };

  const setPageColour = (colour: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.backgroundColor = colour;
    canvas.requestRenderAll();
    recordHistory();
  };

  const layerList = () => {
    const canvas = canvasRef.current;
    if (!canvas) return [];
    return canvas
      .getObjects()
      .filter((object) => isEditable(object))
      .reverse();
  };

  const layerName = (object: FabricObject) => {
    const label = objectData(object)?.label ?? 'Element';
    return isTextObject(object) && object.text ? `“${object.text.slice(0, 22)}”` : label;
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>, mode: 'add' | 'replace' | 'background') => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      flash('Please choose a PNG, JPG or WEBP image.');
      return;
    }
    try {
      if (mode === 'add') await addImage(file);
      if (mode === 'replace') await replaceImage(file);
      if (mode === 'background') await setBackgroundImage(file);
    } catch {
      flash('That image could not be added.');
    }
  };

  /* ---------------------------------------------------------- export & save */

  const triggerDownload = (dataUrl: string, filename: string) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    link.click();
  };

  /* ---------------------------------------------------------- pages */

  const thumbOf = (canvas: Canvas) => canvas.toDataURL({ format: 'jpeg', quality: 0.5, multiplier: 0.25 });

  const syncPage = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || restoringRef.current) return;
    pagesRef.current[pageIndexRef.current] = JSON.stringify(canvas.toObject(['data']));
    const thumb = thumbOf(canvas);
    setPageThumbs((list) => list.map((t, i) => (i === pageIndexRef.current ? thumb : t)));
    const next: DesignDraft = { savedAt: Date.now(), pageIndex: pageIndexRef.current, pages: [...pagesRef.current] };
    saveDraft(draftKey, next).then(() => setSavedAt(next.savedAt)).catch(() => setSavedAt(null));
  }, [draftKey]);
  syncPageRef.current = syncPage;

  const loadPageJson = async (json: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    restoringRef.current = true;
    await canvas.loadFromJSON(JSON.parse(json));
    applyGuides(canvas, showGuides);
    restoringRef.current = false;
    historyRef.current = [{ json: JSON.stringify(canvas.toObject(['data'])) }];
    historyIndexRef.current = 0;
    canvas.discardActiveObject();
    setActive(null);
    canvas.requestRenderAll();
    setTick((v) => v + 1);
  };

  const gotoPage = async (index: number) => {
    const canvas = canvasRef.current;
    if (!canvas || index === pageIndexRef.current || index < 0 || index >= pagesRef.current.length) return;
    syncPage();
    pageIndexRef.current = index;
    setPageIndex(index);
    await loadPageJson(pagesRef.current[index]);
  };

  const addPage = async (duplicate: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    syncPage();
    const current = pagesRef.current[pageIndexRef.current];
    const blank = JSON.stringify({ ...JSON.parse(current), objects: [] });
    const at = pageIndexRef.current + 1;
    pagesRef.current.splice(at, 0, duplicate ? current : blank);
    setPageThumbs((list) => { const copy = [...list]; copy.splice(at, 0, duplicate ? list[pageIndexRef.current] : ''); return copy; });
    pageIndexRef.current = at;
    setPageIndex(at);
    await loadPageJson(pagesRef.current[at]);
    syncPage();
    flash(duplicate ? 'Page duplicated' : 'Blank page added');
  };

  const deletePage = async () => {
    if (pagesRef.current.length <= 1) return flash('A design needs at least one page.');
    const at = pageIndexRef.current;
    pagesRef.current.splice(at, 1);
    setPageThumbs((list) => list.filter((_, i) => i !== at));
    const next = Math.min(at, pagesRef.current.length - 1);
    pageIndexRef.current = next;
    setPageIndex(next);
    await loadPageJson(pagesRef.current[next]);
    syncPage();
    flash('Page deleted');
  };

  const movePage = (direction: -1 | 1) => {
    syncPage();
    const from = pageIndexRef.current;
    const to = from + direction;
    if (to < 0 || to >= pagesRef.current.length) return;
    const pages = pagesRef.current;
    [pages[from], pages[to]] = [pages[to], pages[from]];
    setPageThumbs((list) => { const copy = [...list]; [copy[from], copy[to]] = [copy[to], copy[from]]; return copy; });
    pageIndexRef.current = to;
    setPageIndex(to);
    syncPage();
  };

  const restoreDraft = async () => {
    if (!draft) return;
    pagesRef.current = [...draft.pages];
    const idx = Math.min(draft.pageIndex, draft.pages.length - 1);
    pageIndexRef.current = idx;
    setPageIndex(idx);
    await loadPageJson(draft.pages[idx]);
    const thumbs: string[] = [];
    for (const json of draft.pages) thumbs.push(await renderPage(json, 0.25, 'jpeg', 0.5));
    setPageThumbs(thumbs);
    setDraft(null);
    flash('Your unsaved draft was restored');
  };

  const discardDraft = () => {
    setDraft(null);
    void clearDraft(draftKey);
  };

  /** Renders one page's saved JSON to an image data URL (used for thumbnails and exports). */
  const renderPage = async (json: string, multiplier: number, format: 'png' | 'jpeg', quality = 0.92) => {
    const statics = new StaticCanvas(undefined, { width: template.canvasWidth, height: template.canvasHeight, backgroundColor: template.backgroundColor, enableRetinaScaling: false });
    await statics.loadFromJSON(JSON.parse(json));
    statics.renderAll();
    const url = statics.toDataURL({ format, quality, multiplier, enableRetinaScaling: false });
    statics.dispose();
    return url;
  };

  const exportPdf = async () => {
    if (exporting) return;
    syncPage();
    setExporting('Building PDF…');
    try {
      const pages = [];
      const maxPx = 3600; // keeps memory use sensible on phones and laptops
      const multiplier = Math.min(maxPx / template.canvasWidth, Math.max(1, (template.printWidthMm / 25.4) * 300 / template.canvasWidth));
      for (let i = 0; i < pagesRef.current.length; i += 1) {
        setExporting(`Rendering page ${i + 1} of ${pagesRef.current.length}…`);
        const url = await renderPage(pagesRef.current[i], multiplier, 'jpeg', 0.92);
        pages.push({ jpeg: dataUrlToBytes(url), pxWidth: Math.round(template.canvasWidth * multiplier), pxHeight: Math.round(template.canvasHeight * multiplier), widthMm: template.printWidthMm, heightMm: template.printHeightMm });
      }
      const blob = buildPdf(pages);
      const url = URL.createObjectURL(blob);
      triggerDownload(url, `${slugify(template.name)}.pdf`);
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
      flash(`PDF exported: ${pages.length} page${pages.length > 1 ? 's' : ''}, ${(blob.size / 1024).toFixed(0)} KB (RGB, trim size, no bleed)`);
    } catch (error) {
      flash(`PDF export failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    } finally {
      setExporting('');
    }
  };

  const exportAllPng = async () => {
    if (exporting) return;
    syncPage();
    setExporting('Rendering PNG…');
    try {
      for (let i = 0; i < pagesRef.current.length; i += 1) {
        const url = await renderPage(pagesRef.current[i], 2, 'png');
        triggerDownload(url, `${slugify(template.name)}${pagesRef.current.length > 1 ? `-page-${i + 1}` : ''}.png`);
      }
      flash('PNG exported');
    } finally {
      setExporting('');
    }
  };

  /* ---------------------------------------------------------- pro tools */

  const applyBackdrop = async (id: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const image = await FabricImage.fromURL(backdropDataUrl(id, bdPalette, template.canvasWidth, template.canvasHeight));
    image.set({ left: 0, top: 0, originX: 'left', originY: 'top', selectable: false, evented: false });
    // Template pages often carry a full-bleed colour rectangle that would hide the backdrop; remove it.
    canvas.getObjects().slice().forEach((object) => {
      if (object instanceof FabricImage || object.type !== 'rect') return;
      const covers = object.getScaledWidth() >= template.canvasWidth * 0.97 && object.getScaledHeight() >= template.canvasHeight * 0.97;
      if (covers) canvas.remove(object);
    });
    canvas.backgroundImage = image;
    canvas.requestRenderAll();
    recordHistory();
    flash('Backdrop applied. Pick another palette and click it again to recolour.');
  };

  const clearBackdrop = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.backgroundImage = undefined;
    canvas.requestRenderAll();
    recordHistory();
  };

  const isMulti = active?.type === 'activeselection';

  const groupSelected = () => {
    const canvas = canvasRef.current;
    if (!canvas || !active || active.type !== 'activeselection') return;
    const members = (active as ActiveSelection).getObjects().slice();
    if (members.length < 2) return;
    canvas.discardActiveObject();
    members.forEach((member) => canvas.remove(member));
    const group = new Group(members);
    group.set('data', { id: `custom-${randomId()}`, label: 'Group', kind: 'shape', editable: true } as never);
    canvas.add(group);
    canvas.setActiveObject(group);
    setActive(group);
    canvas.requestRenderAll();
    recordHistory();
    flash('Grouped. Ctrl+Shift+G ungroups.');
  };

  const ungroupSelected = () => {
    const canvas = canvasRef.current;
    if (!canvas || !active || active.type !== 'group') return;
    const group = active as Group;
    const matrix = group.calcTransformMatrix();
    const members = group.removeAll();
    canvas.remove(group);
    members.forEach((member) => {
      fabricUtil.addTransformToObject(member, matrix);
      member.setCoords();
      canvas.add(member);
    });
    canvas.discardActiveObject();
    canvas.requestRenderAll();
    recordHistory();
    flash('Ungrouped');
  };

  const toggleLock = () => {
    const canvas = canvasRef.current;
    if (!canvas || !active) return;
    const locked = !((active as unknown as { lockMovementX?: boolean }).lockMovementX);
    active.set({ lockMovementX: locked, lockMovementY: locked, lockScalingX: locked, lockScalingY: locked, lockRotation: locked, hasControls: !locked } as never);
    canvas.requestRenderAll();
    recordHistory();
    setActive(canvas.getActiveObject() ?? null);
    flash(locked ? 'Locked in place: select it and press Unlock to move again.' : 'Unlocked');
  };

  const copySelected = async () => {
    if (!active) return;
    clipboardRef.current = await active.clone(['data']);
    flash('Copied');
  };

  const pasteClipboard = async () => {
    const canvas = canvasRef.current;
    const source = clipboardRef.current;
    if (!canvas || !source) return;
    const copy = await source.clone(['data']);
    copy.set({ left: (source.left ?? 0) + 20, top: (source.top ?? 0) + 20 });
    source.set({ left: (source.left ?? 0) + 20, top: (source.top ?? 0) + 20 });
    const base = objectData(source);
    copy.set('data', { ...(base ?? { label: 'Copy', kind: 'shape' }), id: `custom-${randomId()}`, editable: true } as never);
    canvas.add(copy);
    canvas.setActiveObject(copy);
    setActive(copy);
    canvas.requestRenderAll();
    recordHistory();
  };

  const distribute = (axis: 'x' | 'y') => {
    const canvas = canvasRef.current;
    if (!canvas || !active || active.type !== 'activeselection') return;
    const members = (active as ActiveSelection).getObjects().slice();
    if (members.length < 3) return flash('Select three or more elements to distribute.');
    canvas.discardActiveObject();
    const sorted = members.sort((a, b) => (axis === 'x' ? (a.left ?? 0) - (b.left ?? 0) : (a.top ?? 0) - (b.top ?? 0)));
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const start = axis === 'x' ? (first.left ?? 0) : (first.top ?? 0);
    const end = axis === 'x' ? (last.left ?? 0) : (last.top ?? 0);
    sorted.forEach((member, i) => {
      const pos = start + ((end - start) * i) / (sorted.length - 1);
      member.set(axis === 'x' ? { left: pos } : { top: pos });
      member.setCoords();
    });
    const selection = new ActiveSelection(sorted, { canvas });
    canvas.setActiveObject(selection);
    setActive(selection);
    canvas.requestRenderAll();
    recordHistory();
  };

  const deleteMulti = () => {
    const canvas = canvasRef.current;
    if (!canvas || !active || active.type !== 'activeselection') return;
    const members = (active as ActiveSelection).getObjects().slice();
    canvas.discardActiveObject();
    members.forEach((member) => canvas.remove(member));
    canvas.requestRenderAll();
  };

  const addCurvedText = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const spec = { text: 'Curved text', amount: 60, size: 44, fill: '#e42b52', font: fonts[0], weight: '800' };
    const group = buildCurvedText(spec);
    group.set({ left: template.canvasWidth / 2, top: template.canvasHeight / 2 });
    group.set('data', { id: `custom-${randomId()}`, label: 'Curved text', kind: 'text', editable: true, curve: spec } as never);
    canvas.add(group);
    canvas.setActiveObject(group);
    setActive(group);
    canvas.requestRenderAll();
    recordHistory();
  };

  const updateCurve = (patch: Partial<NonNullable<EditorObjectData['curve']>>, commit = true) => {
    const canvas = canvasRef.current;
    const old = active as EditorObject | null;
    if (!canvas || !old?.data?.curve) return;
    const spec = { ...old.data.curve, ...patch };
    const centre = old.getCenterPoint();
    const next = buildCurvedText(spec);
    next.set({ left: centre.x, top: centre.y, angle: old.angle ?? 0 });
    next.set('data', { ...old.data, curve: spec } as never);
    canvas.remove(old);
    canvas.add(next);
    canvas.setActiveObject(next);
    setActive(next);
    canvas.requestRenderAll();
    if (commit) recordHistory();
  };

  const setCrop = (side: 'l' | 't' | 'r' | 'b', value: number, commit = false) => {
    const canvas = canvasRef.current;
    if (!canvas || !active || !(active instanceof FabricImage)) return;
    const holder = active as unknown as { data: EditorObjectData };
    const next = { l: 0, t: 0, r: 0, b: 0, ...(holder.data.crop ?? {}), [side]: value };
    if (next.l + next.r > 90) return;
    if (next.t + next.b > 90) return;
    const el = active.getElement() as HTMLImageElement;
    const natW = el.naturalWidth || el.width;
    const natH = el.naturalHeight || el.height;
    holder.data = { ...holder.data, crop: next };
    active.set({ cropX: (next.l / 100) * natW, cropY: (next.t / 100) * natH, width: natW * (1 - (next.l + next.r) / 100), height: natH * (1 - (next.t + next.b) / 100) });
    active.setCoords();
    canvas.requestRenderAll();
    if (commit) recordHistory();
    setActive(canvas.getActiveObject() ?? null);
  };

  const adjustOf = (object: FabricObject | null) => ((object as unknown as { data?: { adjust?: Record<string, number> } })?.data?.adjust ?? {}) as Record<string, number>;

  const setAdjust = (key: 'brightness' | 'contrast' | 'saturation' | 'blur', value: number) => {
    const canvas = canvasRef.current;
    if (!canvas || !active || !(active instanceof FabricImage)) return;
    const next = { ...adjustOf(active), [key]: value };
    const holder = active as unknown as { data: Record<string, unknown> };
    holder.data = { ...holder.data, adjust: next };
    const list: unknown[] = [];
    if (next.brightness) list.push(new fabricFilters.Brightness({ brightness: next.brightness / 200 }));
    if (next.contrast) list.push(new fabricFilters.Contrast({ contrast: next.contrast / 100 }));
    if (next.saturation) list.push(new fabricFilters.Saturation({ saturation: next.saturation / 100 }));
    if (next.blur) list.push(new fabricFilters.Blur({ blur: next.blur / 100 }));
    active.filters = list as never;
    active.applyFilters();
    canvas.requestRenderAll();
    recordHistory();
    setActive(canvas.getActiveObject() ?? null);
  };

  const downloadPreview = (format: 'png' | 'jpeg' = 'png') => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    triggerDownload(canvas.toDataURL({ format, quality: 0.92, multiplier: 2 }), `${slugify(template.name)}-preview.${format === 'jpeg' ? 'jpg' : 'png'}`);
  };

  /** Exports at ~300 DPI with the template's bleed added around the trim. */
  const downloadPrintReady = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const targetPx = Math.round((template.printWidthMm / 25.4) * 300);
    const multiplier = Math.min(8, Math.max(1, targetPx / template.canvasWidth));
    const json = canvas.toObject(['data']);
    const statics = new StaticCanvas(undefined, {
      width: template.canvasWidth + bleedPx * 2,
      height: template.canvasHeight + bleedPx * 2,
      backgroundColor: (canvas.backgroundColor as string) || template.backgroundColor,
      enableRetinaScaling: false,
    });
    await statics.loadFromJSON(json);
    statics.getObjects().forEach((object) => {
      object.set({ left: (object.left ?? 0) + bleedPx, top: (object.top ?? 0) + bleedPx });
      object.setCoords();
    });
    statics.renderAll();
    const dataUrl = statics.toDataURL({ format: 'png', multiplier, enableRetinaScaling: false });
    statics.dispose();
    triggerDownload(dataUrl, `${slugify(template.name)}-print-ready.png`);
    flash('Print-ready file exported');
  };

  /** Builds the customer's own design project. Never touches the master template row. */
  const buildProject = useCallback((): DesignProject | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const now = new Date().toISOString();
    const existing = projectId ? database.projects.find((item) => item.id === projectId) : undefined;
    return {
      id: existing?.id ?? randomId(),
      shareToken: existing?.shareToken ?? createShareToken(),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      customerName: existing?.customerName ?? '',
      productId: template.productId,
      templateId: template.id,
      // High-quality PNG of the canvas, plus the complete Fabric.js document.
      previewDataUrl: canvas.toDataURL({ format: 'png', multiplier: 2 }),
      document: { ...canvas.toObject(['data']), shrishtiPages: pagesRef.current.map((json, i) => (i === pageIndexRef.current ? JSON.stringify(canvas.toObject(['data'])) : json)), shrishtiPageIndex: pageIndexRef.current },
      printSelection: existing?.printSelection ?? {},
      notes: existing?.notes ?? '',
      status: 'draft',
    };
  }, [database.projects, projectId, template.id, template.productId]);

  const persist = useCallback(async (): Promise<{ project: DesignProject; previewDataUrl: string } | null> => {
    const project = buildProject();
    if (!project) return null;
    // Same saving path as the "Save design" button: project row through the token-checked function,
    // then the preview image through the `design-preview` Edge Function. A failure is logged but does
    // not stop the customer from continuing: the design stays available in this tab.
    try {
      await saveCustomerDesign({ project, assetLabel: template.name });
    } catch (error) {
      console.error('[DesignEditor] could not save the design before continuing:', error);
    }
    setProjectId(project.id);
    return { project, previewDataUrl: project.previewDataUrl };
  }, [buildProject, saveCustomerDesign, template.name]);

  const saveDesign = async () => {
    if (savingRef.current) return; // ignore repeated clicks while a save is in flight
    const project = buildProject();
    if (!project) return;
    savingRef.current = true;
    setSaving(true);
    flash('Saving your design…');
    try {
      // Uploads the PNG to Supabase Storage and stores the project + asset rows.
      const result = await saveCustomerDesign({ project, assetLabel: template.name });
      setProjectId(result.project.id);
      void clearDraft(draftKey);
      flash(result.warning ?? 'Design saved — you can reopen it any time.');
    } catch (error) {
      flash(`Could not save your design: ${error instanceof Error ? error.message : 'unknown error'}`);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const continueToEnquiry = async () => {
    const result = await persist();
    if (result) onContinue(result);
  };

  const reopenProject = async (project: DesignProject) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // A design opened from a share link carries no document (the link lookup never returns it).
    if (!project.document) {
      flash('This design can only be reopened on the device where it was created.');
      return;
    }
    const stored = project.document as { shrishtiPages?: string[]; shrishtiPageIndex?: number };
    if (Array.isArray(stored.shrishtiPages) && stored.shrishtiPages.length) {
      pagesRef.current = [...stored.shrishtiPages];
      pageIndexRef.current = Math.min(stored.shrishtiPageIndex ?? 0, pagesRef.current.length - 1);
      setPageIndex(pageIndexRef.current);
      const thumbs: string[] = [];
      for (const json of pagesRef.current) thumbs.push(await renderPage(json, 0.25, 'jpeg', 0.5));
      setPageThumbs(thumbs);
      await loadPageJson(pagesRef.current[pageIndexRef.current]);
      setProjectId(project.id);
      flash(`Reopened design with ${pagesRef.current.length} page${pagesRef.current.length > 1 ? 's' : ''}`);
      return;
    }
    restoringRef.current = true;
    await canvas.loadFromJSON(project.document as object);
    applyGuides(canvas, showGuides);
    restoringRef.current = false;
    historyRef.current = [{ json: JSON.stringify(canvas.toObject(['data'])) }];
    historyIndexRef.current = 0;
    setProjectId(project.id);
    canvas.discardActiveObject();
    setActive(null);
    canvas.requestRenderAll();
    flash(`Reopened “${project.shareToken}” design`);
  };

  const undo = () => {
    if (historyIndexRef.current > 0) void restoreHistory(historyIndexRef.current - 1);
  };
  const redo = () => {
    if (historyIndexRef.current < historyRef.current.length - 1) void restoreHistory(historyIndexRef.current + 1);
  };

  /* ---------------------------------------------------------- render */

  const data = objectData(active);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
      const canvas = canvasRef.current;
      const current = canvas?.getActiveObject() as (FabricObject & { isEditing?: boolean }) | undefined;
      const modKey = event.metaKey || event.ctrlKey;
      if (canvas && modKey && !current?.isEditing) {
        const k = event.key.toLowerCase();
        if (k === 'g' && current) { event.preventDefault(); if (event.shiftKey) ungroupSelected(); else groupSelected(); return; }
        if (k === 'c' && current && (isEditable(current) || current.type === 'activeselection')) { event.preventDefault(); void copySelected(); return; }
        if (k === 'v' && clipboardRef.current) { event.preventDefault(); void pasteClipboard(); return; }
      }
      if (canvas && current && current.type === 'activeselection' && !current.isEditing && (event.key === 'Delete' || event.key === 'Backspace')) { event.preventDefault(); deleteMulti(); return; }
      if (!canvas || !current || current.isEditing || !isEditable(current)) {
        if ((event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === 'z') { event.preventDefault(); undo(); }
        return;
      }
      const mod = event.metaKey || event.ctrlKey;
      if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); deleteSelected(); return; }
      if (mod && event.key.toLowerCase() === 'd') { event.preventDefault(); void duplicateSelected(); return; }
      if (mod && event.key.toLowerCase() === 'z') { event.preventDefault(); if (event.shiftKey) redo(); else undo(); return; }
      if (mod && event.key.toLowerCase() === 'y') { event.preventDefault(); redo(); return; }
      const step = event.shiftKey ? 10 : 1;
      const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      const move = moves[event.key];
      if (move) {
        event.preventDefault();
        current.set({ left: (current.left ?? 0) + move[0], top: (current.top ?? 0) + move[1] });
        current.setCoords();
        canvas.requestRenderAll();
        recordHistory();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const activeFill = typeof active?.fill === 'string' ? active.fill : '#e42b52';
  const activeStroke = typeof active?.stroke === 'string' ? active.stroke : '';

  return (
    <div className="editor-shell" role="dialog" aria-modal="true" aria-label="Custom design editor">
      <header className="editor-header">
        <div className="flex min-w-0 items-center gap-3">
          <button type="button" onClick={onClose} className="editor-back-button">
            <ArrowLeft size={17} />
            <span>Back</span>
          </button>
          <div className="hidden h-7 w-px bg-[#1e2024]/15 sm:block" />
          <div className="min-w-0">
            <p className="editor-kicker"><PenTool size={11} className="mr-1 inline" />Design studio · print & graphics</p>
            <h1 className="truncate font-display text-lg font-semibold tracking-[-0.02em] text-[#1e2024] sm:text-xl">
              {template.name}
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <span className="hidden items-center gap-2 text-[10px] font-semibold text-[#1e2024]/45 md:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[#63d39b]" /> {product?.name ?? 'Custom design'}
          </span>
          <button type="button" onClick={() => setShowKeys((value) => !value)} className="editor-header-button" aria-label="Keyboard shortcuts"><Keyboard size={14} /> Shortcuts</button>
          <button type="button" onClick={() => setShowGuides((value) => !value)} className={`editor-header-button ${showGuides ? 'border-[#7c3aed] text-[#c4b5fd]' : ''}`}>
            <Frame size={14} /> Guides
          </button>
          <button type="button" onClick={() => setPreviewMode((value) => !value)} className="editor-header-button">
            <Eye size={14} /> {previewMode ? 'Edit' : 'Preview'}
          </button>
          <button type="button" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full text-[#1e2024]/60 hover:bg-[#1e2024]/10 hover:text-[#1e2024]" aria-label="Close editor">
            <X size={18} />
          </button>
        </div>
      </header>

      <div className="editor-layout">
        {/* -------------------------------------------------- tools */}
        <aside className="editor-tools" data-testid="design-tools">
          <nav className="design-rail" aria-label="Design tools">
            {([['templates', 'Designs', LayoutTemplate], ['backdrops', 'Backdrops', Palette], ['elements', 'Shapes', Shapes], ['graphics', 'Graphics', Sparkles], ['text', 'Text', Type], ['uploads', 'Uploads', ImagePlus], ['layers', 'Layers', Layers3], ['page', 'Page', Settings2]] as const).map(([id, label, Icon]) => (
              <button key={id} type="button" onClick={() => setLeftTab(id)} className={`design-rail-button ${leftTab === id ? 'is-active' : ''}`} aria-pressed={leftTab === id}><Icon size={18} /><span>{label}</span></button>
            ))}
          </nav>
          <div className="design-panel">
          {leftTab === 'templates' ? (<><div className="editor-panel-heading"><span>Ready-made designs</span></div>
            <div className="mb-2 flex flex-wrap gap-1">{(['All', ...LIBRARY_CATEGORIES] as const).map((c) => <button key={c} type="button" onClick={() => setLibCategory(c)} className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${libCategory === c ? 'bg-[#e42b52] text-white' : 'bg-[#1e2024]/5 text-[#1e2024]/70'}`}>{c}</button>)}</div>
            <div className="grid grid-cols-2 gap-2" data-testid="design-library">{DESIGN_LIBRARY.filter((t) => libCategory === 'All' || t.category === libCategory).map((t) => (
              <button key={t.id} type="button" onClick={() => void applyLibraryTemplate(t)} className="flex min-w-0 shrink-0 flex-col items-center gap-1 overflow-hidden rounded-lg border border-[#1e2024]/10 bg-white p-1.5 text-center transition hover:border-[#e42b52] hover:shadow-md" title={`${t.name} (${t.canvasWidth}×${t.canvasHeight})`}>
                <TemplateThumb template={t} width={80} /><span className="w-full truncate text-[10px] font-semibold text-[#1e2024]/75">{t.name}</span>
              </button>))}</div>
            <p className="mt-3 text-[10px] leading-4 text-[#1e2024]/45">Same size as your page: replaces it here (Undo brings it back). Other size: opens in a new canvas. Everything is editable — nothing to upload.</p></>) : null}
          {leftTab === 'backdrops' ? (<><div className="editor-panel-heading"><span>Backdrops &amp; frames</span></div>
            <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label="Backdrop palette">{PALETTES.map((p) => <button key={p.id} type="button" title={p.name} aria-label={p.name} aria-pressed={bdPalette === p.id} onClick={() => setBdPalette(p.id)} className={`h-6 w-6 rounded-full border-2 ${bdPalette === p.id ? 'border-[#1e2024]' : 'border-white'} shadow`} style={{ background: `linear-gradient(135deg, ${p.bg1} 50%, ${p.ink} 50%)` }} />)}</div>
            <div className="grid grid-cols-2 gap-2" data-testid="backdrop-grid">{BACKDROPS.map((b) => (
              <button key={b.id} type="button" onClick={() => void applyBackdrop(b.id)} className="flex min-w-0 shrink-0 flex-col items-center gap-1 overflow-hidden rounded-lg border border-[#1e2024]/10 bg-white p-1.5 transition hover:border-[#e42b52]" title={b.label}>
                <img src={backdropDataUrl(b.id, bdPalette, 200, 260)} alt="" className="w-full rounded" loading="lazy" /><span className="w-full truncate text-[10px] font-semibold text-[#1e2024]/75">{b.label}</span>
              </button>))}</div>
            <button type="button" onClick={clearBackdrop} className="editor-footer-button mt-3 w-full justify-center">Remove backdrop</button>
            <p className="mt-3 text-[10px] leading-4 text-[#1e2024]/45">Original Indian-style patterns, arches and frames drawn in code. Pick a palette first, then a backdrop.</p></>) : null}
          {leftTab === 'graphics' ? (<><div className="editor-panel-heading"><span>Graphics</span></div>
            <input value={gfxTerm} onChange={(e) => setGfxTerm(e.target.value)} placeholder="Search: kalash, peacock, heart…" aria-label="Search graphics" className="mb-2 w-full rounded-lg border border-[#1e2024]/10 bg-white px-3 py-2 text-xs outline-none focus:border-[#e42b52]" />
            <div className="mb-2 flex flex-wrap gap-1">{['All', ...Array.from(new Set(GRAPHICS.map((g) => g.category)))].map((c) => <button key={c} type="button" onClick={() => setGfxCat(c)} className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${gfxCat === c ? 'bg-[#e42b52] text-white' : 'bg-[#1e2024]/5 text-[#1e2024]/70'}`}>{c}</button>)}</div>
            <div className="grid grid-cols-4 gap-1.5" data-testid="graphics-grid">{GRAPHICS.filter((g) => (gfxCat === 'All' || g.category === gfxCat) && (!gfxTerm || `${g.label} ${g.category}`.toLowerCase().includes(gfxTerm.toLowerCase()))).map((g) => (
              <button key={g.id} type="button" onClick={() => void addGraphic(g.id)} title={g.label} aria-label={`Add ${g.label}`} className="flex aspect-square shrink-0 items-center justify-center rounded-lg border border-[#1e2024]/10 bg-white p-1.5 transition hover:border-[#e42b52]"><img src={graphicDataUrl(g.id, '#e42b52')} alt="" className="h-full w-full" /></button>))}</div>
            <p className="mt-3 text-[10px] leading-4 text-[#1e2024]/45">Click to add, then recolour from the properties panel.</p></>) : null}
          {leftTab === 'elements' ? (<><div className="editor-panel-heading"><span>Shapes</span></div><div className="editor-tool-grid">
            <button type="button" onClick={() => addShape('circle')} className="editor-tool-button"><span className="editor-tool-icon"><Circle size={17} /></span><span>Circle</span></button>
            <button type="button" onClick={() => addShape('square')} className="editor-tool-button"><span className="editor-tool-icon"><Square size={17} /></span><span>Square</span></button>
            <button type="button" onClick={() => addShape('line')} className="editor-tool-button"><span className="editor-tool-icon"><Minus size={17} /></span><span>Line</span></button>
            <button type="button" onClick={() => addShape('triangle')} className="editor-tool-button"><span className="editor-tool-icon"><TriangleIcon size={17} /></span><span>Triangle</span></button>
            <button type="button" onClick={() => addShape('star')} className="editor-tool-button"><span className="editor-tool-icon"><StarIcon size={17} /></span><span>Star</span></button>
            <button type="button" onClick={() => addShape('heart')} className="editor-tool-button"><span className="editor-tool-icon"><Heart size={17} /></span><span>Heart</span></button>
            <button type="button" onClick={() => addShape('arrow')} className="editor-tool-button"><span className="editor-tool-icon"><ArrowRight size={17} /></span><span>Arrow</span></button>
            <button type="button" onClick={() => addShape('ring')} className="editor-tool-button"><span className="editor-tool-icon"><CircleDot size={17} /></span><span>Ring</span></button>
            <button type="button" onClick={() => addShape('frame')} className="editor-tool-button"><span className="editor-tool-icon"><Frame size={17} /></span><span>Border</span></button>
            <button type="button" onClick={() => addShape('badge')} className="editor-tool-button"><span className="editor-tool-icon"><BadgeCheck size={17} /></span><span>Badge</span></button>
            <button type="button" onClick={() => addShape('ribbon')} className="editor-tool-button"><span className="editor-tool-icon"><Bookmark size={17} /></span><span>Ribbon</span></button>
            <button type="button" onClick={() => addShape('divider')} className="editor-tool-button"><span className="editor-tool-icon"><Minus size={17} /></span><span>Divider</span></button>
            <button type="button" onClick={() => addShape('bubble')} className="editor-tool-button"><span className="editor-tool-icon"><MessageSquare size={17} /></span><span>Speech</span></button>
            <button type="button" onClick={() => addShape('pill')} className="editor-tool-button"><span className="editor-tool-icon"><RectangleHorizontal size={17} /></span><span>Pill</span></button>
          </div></>) : null}
          {leftTab === 'text' ? (<><div className="editor-panel-heading"><span>Add text</span></div><div className="editor-tool-grid">
            <button type="button" onClick={() => addText('heading')} className="editor-tool-button"><span className="editor-tool-icon"><span className="font-display text-base font-black leading-none">H</span></span><span>Heading</span></button>
            <button type="button" onClick={() => addText('subheading')} className="editor-tool-button"><span className="editor-tool-icon"><span className="font-display text-base font-black leading-none">T</span></span><span>Text</span></button>
            <button type="button" onClick={() => addText('body')} className="editor-tool-button"><span className="editor-tool-icon"><span className="font-display text-xs font-bold leading-none">Aa</span></span><span>Body</span></button>
            <button type="button" onClick={addCurvedText} className="editor-tool-button" data-testid="add-curved"><span className="editor-tool-icon"><span className="font-display text-base font-black leading-none">⌒</span></span><span>Curved</span></button>
          </div><div className="editor-divider" /><div className="editor-panel-heading"><span>Styles</span></div>
          <div className="space-y-2">
            <button type="button" onClick={() => addStyledText('elegant')} className="design-style-card" style={{ fontFamily: 'Georgia, serif', color: '#7a5c2e', letterSpacing: '.08em' }}>Elegant Title</button>
            <button type="button" onClick={() => addStyledText('poster')} className="design-style-card" style={{ fontWeight: 800 }}>BIG BOLD POSTER</button>
            <button type="button" onClick={() => addStyledText('caption')} className="design-style-card" style={{ color: '#62646b', fontSize: 12 }}>a soft little caption</button>
            <button type="button" onClick={() => addStyledText('tag')} className="design-style-card" style={{ background: '#e42b52', color: '#fff', fontWeight: 800, letterSpacing: '.12em', fontSize: 11 }}>SPECIAL OFFER</button>
          </div>
          <p className="mt-3 text-[10px] leading-4 text-[#1e2024]/45">Double-click any text on the page to type directly.</p></>) : null}
          {leftTab === 'uploads' ? (<><div className="editor-panel-heading"><span>Your images</span></div><div className="editor-tool-grid">
            <button type="button" onClick={() => imageInputRef.current?.click()} className="editor-tool-button"><span className="editor-tool-icon"><ImagePlus size={17} /></span><span>Image</span></button>
            <button type="button" onClick={() => backgroundInputRef.current?.click()} className="editor-tool-button"><span className="editor-tool-icon"><Layers3 size={17} /></span><span>Background</span></button>
          </div><p className="mt-3 text-[10px] leading-4 text-[#1e2024]/45">Photos stay on your device until you save.</p></>) : null}
          {leftTab === 'layers' ? (<>
          <div className="editor-panel-heading"><span>Layers</span><span className="text-[10px] font-semibold text-[#1e2024]/30">{layerList().length}</span></div>
          <div className="space-y-1.5" data-testid="layers">
            {layerList().map((layer, index) => (
              <div key={objectData(layer)?.id ?? index} className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[10px] font-semibold ${active === layer ? 'border-[#ffaf70] text-[#ffaf70]' : 'border-[#1e2024]/10 text-[#1e2024]/60'}`}>
                <button type="button" onClick={() => { canvasRef.current?.setActiveObject(layer); setActive(layer); canvasRef.current?.requestRenderAll(); }} className="min-w-0 flex-1 truncate text-left">{layerName(layer)}</button>
                <button type="button" aria-label={layer.visible === false ? 'Show layer' : 'Hide layer'} onClick={() => toggleVisible(layer)} className="shrink-0 text-[#1e2024]/45 hover:text-[#1e2024]">{layer.visible === false ? <EyeOff size={13} /> : <Eye size={13} />}</button>
              </div>
            ))}
            {layerList().length === 0 ? <p className="text-[10px] text-[#1e2024]/35">Nothing to edit yet.</p> : null}
          </div>

          
          </>) : null}
          {leftTab === 'page' ? (<>
          <div className="editor-panel-heading"><span>Page colour</span></div>
          <div className="editor-colour-input"><input aria-label="Page colour" type="color" defaultValue={template.backgroundColor.startsWith('#') ? template.backgroundColor : '#ffffff'} onChange={(event) => setPageColour(event.target.value)} /><span>Background</span></div>
          <Swatches colours={PALETTE} onPick={setPageColour} label="Page colour" />
          <div className="editor-panel-heading mt-4"><span>Gradients</span></div>
          <div className="grid grid-cols-3 gap-2">{GRADIENTS.map(([from, to]) => <button key={from + to} type="button" aria-label={`Gradient ${from} to ${to}`} onClick={() => setPageGradient(from, to)} className="h-9 rounded-lg border border-[#1e2024]/10 transition hover:scale-105" style={{ background: `linear-gradient(135deg, ${from}, ${to})` }} />)}</div>
          <div className="editor-panel-heading mt-4"><span>Export</span></div>
          <button type="button" onClick={() => void exportAllPng()} className="editor-footer-button mt-1 w-full justify-center"><Download size={14} /> PNG (all pages)</button>
          <button type="button" onClick={() => downloadPreview('jpeg')} className="editor-footer-button mt-2 w-full justify-center"><Download size={14} /> JPG (this page)</button>
          <button type="button" onClick={() => void exportPdf()} data-testid="export-pdf" className="editor-footer-button mt-2 w-full justify-center"><Download size={14} /> PDF ({pageThumbs.length} page{pageThumbs.length > 1 ? 's' : ''})</button>
          <p className="mt-2 text-[10px] leading-4 text-[#1e2024]/45">Exports are RGB. True CMYK / PDF-X output is not supported yet; ask your printer to convert.</p>

          
          <div className="editor-divider" />
          <div className="editor-panel-heading"><span>Undo / Redo</span></div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={undo}
              disabled={historyIndexRef.current <= 0}
              title="Undo last change"
              aria-label="Undo last change"
              className="editor-footer-button flex-1 justify-center disabled:cursor-not-allowed disabled:opacity-30"
            >
              <Undo2 size={15} /> Undo
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={historyIndexRef.current >= historyRef.current.length - 1}
              title="Redo change"
              aria-label="Redo change"
              className="editor-footer-button flex-1 justify-center disabled:cursor-not-allowed disabled:opacity-30"
            >
              <Redo2 size={15} /> Redo
            </button>
          </div>

          
          <div className="editor-divider" />
          <div className="editor-panel-heading"><span>Zoom</span><span className="text-[10px] font-semibold text-[#1e2024]/30">{Math.round(zoom * 100)}%</span></div>
          <div className="flex items-center gap-2">
            <IconButton label="Zoom out" onClick={() => setZoom((value) => Math.max(MIN_ZOOM, Number((value - 0.1).toFixed(2))))}><ZoomOut size={16} /></IconButton>
            <button type="button" onClick={() => setZoom(1)} className="editor-icon-button flex-1 text-[10px]"><RotateCcw size={13} /> 100%</button>
            <IconButton label="Zoom in" onClick={() => setZoom((value) => Math.min(MAX_ZOOM, Number((value + 0.1).toFixed(2))))}><ZoomIn size={16} /></IconButton>
          </div>

          
          {myDesigns.length > 0 ? (
            <>
              <div className="editor-divider" />
              <div className="editor-panel-heading"><span>My designs</span><span className="text-[10px] font-semibold text-[#1e2024]/30">{myDesigns.length}</span></div>
              <div className="space-y-2">
                {myDesigns.slice(0, 5).map((project) => (
                  <button key={project.id} type="button" onClick={() => void reopenProject(project)} className={`w-full rounded-lg border px-3 py-2 text-left text-[10px] font-semibold transition ${project.id === projectId ? 'border-[#ffaf70] text-[#ffaf70]' : 'border-[#1e2024]/10 text-[#1e2024]/55 hover:border-[#ffaf70] hover:text-white'}`}>
                    {new Date(project.updatedAt).toLocaleString()}
                    <span className="mt-0.5 block text-[9px] font-normal text-[#1e2024]/35">Tap to reopen</span>
                  </button>
                ))}
              </div>
            </>
          ) : null}
        
          </>) : null}
          </div>
        </aside>

        {/* -------------------------------------------------- stage */}
        <section className="editor-stage">
          <div className="editor-stage-top" data-testid="design-toolbar">
            <div className="design-toolbar">
              <button type="button" onClick={undo} disabled={historyIndexRef.current <= 0} aria-label="Undo" title="Undo (Ctrl+Z)"><Undo2 size={15} /></button>
              <button type="button" onClick={redo} disabled={historyIndexRef.current >= historyRef.current.length - 1} aria-label="Redo" title="Redo (Ctrl+Y)"><Redo2 size={15} /></button>
              <span className="design-toolbar-sep" />
              <button type="button" onClick={() => setZoom((value) => Math.max(MIN_ZOOM, Number((value - 0.1).toFixed(2))))} aria-label="Zoom out"><ZoomOut size={15} /></button>
              <button type="button" onClick={() => setZoom(1)} className="design-toolbar-zoom" aria-label="Reset zoom">{Math.round(zoom * 100)}%</button>
              <button type="button" onClick={() => setZoom((value) => Math.min(MAX_ZOOM, Number((value + 0.1).toFixed(2))))} aria-label="Zoom in"><ZoomIn size={15} /></button>
              <span className="design-toolbar-sep" />
              <button type="button" onClick={() => setSnap(!snap)} aria-pressed={snap} title="Snap to a 10 px grid while moving" className={snap ? 'font-bold text-[#e42b52]' : ''}>Snap</button>
              <span className="design-toolbar-sep" />
              <button type="button" onClick={() => void downloadPrintReady()} title="Download a print-quality PNG file" className="design-toolbar-wide"><Download size={14} /> Print file</button>
            </div>
          </div>

          {draft ? (
            <div className="flex shrink-0 items-center gap-3 bg-[#fff4cc] px-4 py-2 text-xs text-[#5a4300]" data-testid="draft-banner">
              <span className="font-semibold">Unsaved draft found from {new Date(draft.savedAt).toLocaleString()} ({draft.pages.length} page{draft.pages.length > 1 ? 's' : ''}).</span>
              <button type="button" onClick={() => void restoreDraft()} className="rounded-full bg-[#1e2024] px-3 py-1 font-bold text-white">Restore</button>
              <button type="button" onClick={discardDraft} className="rounded-full border border-[#1e2024]/20 px-3 py-1 font-bold">Discard</button>
            </div>
          ) : null}
          <div ref={wrapRef} className={`editor-canvas-wrap ${previewMode ? 'is-preview' : ''}`}>
            <canvas ref={canvasElementRef} />
          </div>
          <div className="flex shrink-0 items-center gap-2 overflow-x-auto border-t border-[#1e2024]/10 bg-white px-3 py-2" data-testid="design-pages">
            {pageThumbs.map((thumb, i) => (
              <button key={i} type="button" onClick={() => void gotoPage(i)} aria-label={`Page ${i + 1}`} aria-current={i === pageIndex} className={`relative h-14 shrink-0 overflow-hidden rounded-md border-2 bg-[#f5f1eb] ${i === pageIndex ? 'border-[#e42b52]' : 'border-transparent hover:border-[#1e2024]/25'}`}>
                {thumb ? <img src={thumb} alt="" className="h-full w-auto" /> : <span className="block h-full w-10" />}
                <span className="absolute bottom-0 left-0 rounded-tr bg-[#1e2024]/75 px-1 text-[9px] font-bold text-white">{i + 1}</span>
              </button>
            ))}
            <button type="button" onClick={() => void addPage(false)} className="editor-footer-button shrink-0" title="Add a blank page"><Plus size={14} /> Page</button>
            <button type="button" onClick={() => void addPage(true)} className="editor-footer-button shrink-0" title="Duplicate this page"><Copy size={14} /> Duplicate</button>
            <button type="button" onClick={() => movePage(-1)} disabled={pageIndex === 0} className="editor-footer-button shrink-0 disabled:opacity-30" aria-label="Move page earlier"><ArrowLeft size={14} /></button>
            <button type="button" onClick={() => movePage(1)} disabled={pageIndex >= pageThumbs.length - 1} className="editor-footer-button shrink-0 disabled:opacity-30" aria-label="Move page later"><ArrowRight size={14} /></button>
            <button type="button" onClick={() => void deletePage()} disabled={pageThumbs.length <= 1} className="editor-footer-button shrink-0 disabled:opacity-30" title="Delete this page"><Trash2 size={14} /></button>
            <span className="ml-auto shrink-0 text-[10px] text-[#1e2024]/45">{exporting || (savedAt ? `Draft autosaved ${new Date(savedAt).toLocaleTimeString()}` : 'Draft autosave on')}</span>
          </div>

          
        </section>

        {/* -------------------------------------------------- properties */}
        <aside className="editor-properties">
          <div className="editor-panel-heading"><span>Properties</span><span className="text-[10px] font-semibold text-[#1e2024]/30">02</span></div>

          {!active ? (
            <div className="editor-empty-state">
              <div className="editor-empty-icon"><Palette size={20} /></div>
              <p className="mt-4 text-sm font-semibold text-[#1e2024]/80">Select an element</p>
              <p className="mt-2 text-xs leading-5 text-[#1e2024]/35">Choose a highlighted text, image slot or shape on the canvas to edit it.</p>
            </div>
          ) : null}

          {active && isMulti ? (
            <div className="space-y-3" data-testid="multi-panel">
              <div className="rounded-xl border border-[#1e2024]/10 bg-[#1e2024]/[0.04] p-3"><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#ffaf70]">Selected</p><p className="mt-2 text-sm font-semibold">{(active as ActiveSelection).getObjects().length} elements</p></div>
              <button type="button" onClick={groupSelected} className="editor-footer-button w-full justify-center"><Layers3 size={14} /> Group (Ctrl+G)</button>
              <div className="flex gap-2"><button type="button" onClick={() => distribute('x')} className="editor-footer-button flex-1 justify-center">Spread across</button><button type="button" onClick={() => distribute('y')} className="editor-footer-button flex-1 justify-center">Spread down</button></div>
              <button type="button" onClick={deleteMulti} className="editor-delete-button"><Trash2 size={15} /> Remove selected</button>
            </div>
          ) : null}

          {active && !isMulti && !isEditable(active) ? (
            <div className="editor-empty-state">
              <div className="editor-empty-icon"><Eraser size={20} /></div>
              <p className="mt-4 text-sm font-semibold text-[#1e2024]/80">Master artwork</p>
              <p className="mt-2 text-xs leading-5 text-[#1e2024]/35">{data?.label ?? 'This element'} is locked by the designer. Select a highlighted element to customise the template.</p>
            </div>
          ) : null}

          {active && isEditable(active) ? (
            <div className="space-y-5">
              <div className="rounded-xl border border-[#1e2024]/10 bg-[#1e2024]/[0.04] p-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#ffaf70]">Selected</p>
                <p className="mt-2 text-sm font-semibold text-[#1e2024]">{data?.label ?? 'Editable element'}</p>
                <p className="mt-1 text-[10px] text-[#1e2024]/35">{active.type === 'image' ? 'Upload to replace this slot' : 'Drag the handles on canvas'}</p>
              </div>

              {isTextObject(active) ? (
                <>
                  <div>
                    <label className="editor-field-label" htmlFor="editor-font">Font</label>
                    <div className="editor-select-wrap">
                      <select id="editor-font" value={typeof active.fontFamily === 'string' ? active.fontFamily : fonts[0]} onChange={(event) => updateActive('fontFamily', event.target.value)} className="editor-select">
                        {fonts.map((font) => <option key={font}>{font}</option>)}
                      </select>
                      <ChevronDown size={14} />
                    </div>
                  </div>
                  <div>
                    <label className="editor-field-label" htmlFor="editor-size">Size <span>{Math.round(Number(active.fontSize) || 18)}px</span></label>
                    <input id="editor-size" type="range" min={10} max={96} value={Number(active.fontSize) || 18} onChange={(event) => updateActive('fontSize', Number(event.target.value))} className="editor-range" />
                  </div>
                  <div className="flex gap-2">
                    <IconButton label="Bold" onClick={() => updateActive('fontWeight', active.fontWeight === 'bold' ? 'normal' : 'bold')}><Bold size={15} /></IconButton>
                    <IconButton label="Italic" onClick={() => updateActive('fontStyle', active.fontStyle === 'italic' ? 'normal' : 'italic')}><Italic size={15} /></IconButton>
                    <IconButton label="Align left" onClick={() => updateActive('textAlign', 'left')}><AlignLeft size={15} /></IconButton>
                    <IconButton label="Align center" onClick={() => updateActive('textAlign', 'center')}><AlignCenter size={15} /></IconButton>
                    <IconButton label="Align right" onClick={() => updateActive('textAlign', 'right')}><AlignRight size={15} /></IconButton>
                  </div>
                  <div className="flex gap-2">
                    <IconButton label="Underline" onClick={() => updateActive('underline', !active.underline)}><Underline size={15} /></IconButton>
                    <IconButton label="Uppercase" onClick={() => { const t = active as unknown as { text: string }; updateActive('text', t.text === t.text.toUpperCase() ? t.text.toLowerCase() : t.text.toUpperCase()); }}><CaseUpper size={15} /></IconButton>
                  </div>
                  <div>
                    <label className="editor-field-label" htmlFor="editor-spacing">Letter spacing <span>{Number(active.charSpacing) || 0}</span></label>
                    <input id="editor-spacing" type="range" min={-50} max={600} value={Number(active.charSpacing) || 0} onChange={(event) => updateActive('charSpacing', Number(event.target.value))} className="editor-range" />
                  </div>
                  <div>
                    <label className="editor-field-label" htmlFor="editor-leading">Line height <span>{Number(active.lineHeight || 1.16).toFixed(2)}</span></label>
                    <input id="editor-leading" type="range" min={0.8} max={2.4} step={0.05} value={Number(active.lineHeight) || 1.16} onChange={(event) => updateActive('lineHeight', Number(event.target.value))} className="editor-range" />
                  </div>
                </>
              ) : null}

              {objectData(active)?.kind === 'image' && !(active instanceof FabricImage) ? (
                <button type="button" onClick={() => { replacingRef.current = active; imageInputRef.current?.click(); }} className="editor-footer-button w-full justify-center">
                  <ImagePlus size={15} /> Upload your photo
                </button>
              ) : null}

              {objectData(active)?.curve ? (
                <div className="space-y-3 rounded-xl border border-[#1e2024]/10 p-3" data-testid="curve-panel">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#1e2024]/50">Curved text</p>
                  <input aria-label="Curved text content" value={objectData(active)!.curve!.text} onChange={(event) => updateCurve({ text: event.target.value }, false)} onBlur={() => recordHistory()} className="w-full rounded-lg border border-[#1e2024]/15 px-2 py-1.5 text-sm" />
                  <div>
                    <label className="editor-field-label" htmlFor="curve-amount">Curve <span>{objectData(active)!.curve!.amount}</span></label>
                    <input id="curve-amount" type="range" min={-100} max={100} value={objectData(active)!.curve!.amount} onChange={(event) => updateCurve({ amount: Number(event.target.value) }, false)} onPointerUp={() => recordHistory()} className="editor-range" />
                  </div>
                  <div>
                    <label className="editor-field-label" htmlFor="curve-size">Size <span>{objectData(active)!.curve!.size}</span></label>
                    <input id="curve-size" type="range" min={16} max={120} value={objectData(active)!.curve!.size} onChange={(event) => updateCurve({ size: Number(event.target.value) }, false)} onPointerUp={() => recordHistory()} className="editor-range" />
                  </div>
                  <Swatches colours={PALETTE} onPick={(colour) => updateCurve({ fill: colour })} label="Curved text colour" />
                </div>
              ) : null}

              {active instanceof FabricImage && !active.clipPath ? (
                <div className="space-y-3 rounded-xl border border-[#1e2024]/10 p-3" data-testid="crop-panel">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#1e2024]/50">Crop photo</p>
                  {([['l', 'Trim left'], ['r', 'Trim right'], ['t', 'Trim top'], ['b', 'Trim bottom']] as const).map(([side, label]) => (
                    <div key={side}>
                      <label className="editor-field-label" htmlFor={`crop-${side}`}>{label} <span>{objectData(active)?.crop?.[side] ?? 0}%</span></label>
                      <input id={`crop-${side}`} type="range" min={0} max={80} value={objectData(active)?.crop?.[side] ?? 0} onChange={(event) => setCrop(side, Number(event.target.value))} onPointerUp={() => recordHistory()} className="editor-range" />
                    </div>
                  ))}
                </div>
              ) : null}

              {active instanceof FabricImage ? (
                <button type="button" onClick={() => { replacingRef.current = active; imageInputRef.current?.click(); }} className="editor-footer-button w-full justify-center">
                  <ImagePlus size={15} /> Replace image
                </button>
              ) : null}

              {active instanceof FabricImage ? (
                <div className="space-y-3 rounded-xl border border-[#1e2024]/10 p-3" data-testid="image-adjust">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#1e2024]/50">Photo adjustments</p>
                  {([['brightness', 'Brightness', -100, 100], ['contrast', 'Contrast', -100, 100], ['saturation', 'Saturation', -100, 100], ['blur', 'Blur', 0, 100]] as const).map(([key, label, min, max]) => (
                    <div key={key}>
                      <label className="editor-field-label" htmlFor={`adj-${key}`}>{label} <span>{adjustOf(active)[key] ?? 0}</span></label>
                      <input id={`adj-${key}`} type="range" min={min} max={max} value={adjustOf(active)[key] ?? 0} onChange={(event) => setAdjust(key, Number(event.target.value))} className="editor-range" />
                    </div>
                  ))}
                  <button type="button" onClick={() => { (['brightness', 'contrast', 'saturation', 'blur'] as const).forEach((k) => setAdjust(k, 0)); }} className="text-[11px] font-semibold text-[#e42b52]">Reset adjustments</button>
                </div>
              ) : null}

              {isTextObject(active) ? (
                <div className="space-y-3 rounded-xl border border-[#1e2024]/10 p-3" data-testid="text-effects">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#1e2024]/50">Text effects</p>
                  <div>
                    <label className="editor-field-label" htmlFor="fx-outline">Outline <span>{Number(active.strokeWidth) || 0}</span></label>
                    <input id="fx-outline" type="range" min={0} max={12} value={Number(active.strokeWidth) || 0} onChange={(event) => { const w = Number(event.target.value); active.set({ stroke: active.stroke || '#1e2024', strokeWidth: w, paintFirst: 'stroke' } as never); canvasRef.current?.requestRenderAll(); recordHistory(); setActive(canvasRef.current?.getActiveObject() ?? null); }} className="editor-range" />
                    <Swatches colours={PALETTE} onPick={(colour) => { active.set({ stroke: colour, strokeWidth: Number(active.strokeWidth) || 2, paintFirst: 'stroke' } as never); canvasRef.current?.requestRenderAll(); recordHistory(); setActive(canvasRef.current?.getActiveObject() ?? null); }} label="Outline colour" />
                  </div>
                  <div>
                    <p className="editor-field-label">Highlight behind text</p>
                    <Swatches colours={PALETTE} onPick={(colour) => updateActive('textBackgroundColor', colour)} label="Text highlight" />
                    <button type="button" onClick={() => updateActive('textBackgroundColor', '')} className="mt-1 text-[11px] font-semibold text-[#e42b52]">No highlight</button>
                  </div>
                </div>
              ) : null}

              <div>
                <label className="editor-field-label" htmlFor="editor-fill">Colour</label>
                <div className="editor-colour-input">
                  <input id="editor-fill" type="color" value={activeFill.startsWith('#') ? activeFill : '#e42b52'} onChange={(event) => updateActive('fill', event.target.value)} />
                  <span>{activeFill.slice(0, 16).toUpperCase()}</span>
                </div>
                <Swatches colours={PALETTE} onPick={(colour) => updateActive('fill', colour)} label="Fill colour" />
              </div>

              {active.type === 'rect' || active.type === 'circle' ? (
                <div>
                  <label className="editor-field-label" htmlFor="editor-stroke">Border colour</label>
                  <div className="editor-colour-input">
                    <input id="editor-stroke" type="color" value={activeStroke.startsWith('#') ? activeStroke : '#1e2024'} onChange={(event) => { updateActive('stroke', event.target.value); updateActive('strokeWidth', Math.max(1, Number(active.strokeWidth) || 1)); }} />
                    <span>{activeStroke.startsWith('#') ? activeStroke.toUpperCase() : 'NONE'}</span>
                  </div>
                </div>
              ) : null}

              {active.type === 'rect' ? (
                <div>
                  <label className="editor-field-label" htmlFor="editor-radius">Corner radius <span>{Math.round(Number(active.get('rx')) || 0)}</span></label>
                  <input id="editor-radius" type="range" min={0} max={80} value={Number(active.get('rx')) || 0} onChange={(event) => { updateActive('rx', Number(event.target.value)); updateActive('ry', Number(event.target.value)); }} className="editor-range" />
                </div>
              ) : null}

              <div>
                <label className="editor-field-label" htmlFor="editor-rotate">Rotate <span>{Math.round(active.angle ?? 0)}°</span></label>
                <input id="editor-rotate" type="range" min={-180} max={180} value={Math.round(active.angle ?? 0)} onChange={(event) => updateActive('angle', Number(event.target.value))} className="editor-range" />
              </div>

              <div>
                <label className="editor-field-label" htmlFor="editor-opacity">Opacity <span>{Math.round((active.opacity ?? 1) * 100)}%</span></label>
                <input id="editor-opacity" type="range" min={5} max={100} value={Math.round((active.opacity ?? 1) * 100)} onChange={(event) => updateActive('opacity', Number(event.target.value) / 100)} className="editor-range" />
              </div>

              <div>
                <p className="editor-field-label">Arrange</p>
                <div className="flex gap-2">
                  <IconButton label="Bring to front" onClick={() => arrange('front')}><ArrowUpToLine size={15} /></IconButton>
                  <IconButton label="Bring forward" onClick={() => arrange('forward')}><ChevronUp size={15} /></IconButton>
                  <IconButton label="Send backward" onClick={() => arrange('backward')}><ChevronDown size={15} /></IconButton>
                  <IconButton label="Send to back" onClick={() => arrange('back')}><ArrowDownToLine size={15} /></IconButton>
                </div>
              </div>

              <div>
                <p className="editor-field-label">Align to page</p>
                <div className="grid grid-cols-6 gap-1.5">
                  <IconButton label="Align left edge" onClick={() => alignToPage('left')}><AlignStartVertical size={14} /></IconButton>
                  <IconButton label="Centre horizontally" onClick={() => alignToPage('center')}><AlignCenterVertical size={14} /></IconButton>
                  <IconButton label="Align right edge" onClick={() => alignToPage('right')}><AlignEndVertical size={14} /></IconButton>
                  <IconButton label="Align top edge" onClick={() => alignToPage('top')}><AlignStartHorizontal size={14} /></IconButton>
                  <IconButton label="Centre vertically" onClick={() => alignToPage('middle')}><AlignCenterHorizontal size={14} /></IconButton>
                  <IconButton label="Align bottom edge" onClick={() => alignToPage('bottom')}><AlignEndHorizontal size={14} /></IconButton>
                </div>
              </div>

              <div className="flex gap-2">
                <button type="button" onClick={() => void duplicateSelected()} className="editor-footer-button flex-1 justify-center"><Copy size={14} /> Duplicate</button>
                <IconButton label="Flip horizontally" onClick={() => updateActive('flipX', !active.flipX)}><FlipHorizontal2 size={15} /></IconButton>
                <button type="button" onClick={toggleShadow} className="editor-footer-button justify-center">Shadow</button>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={toggleLock} className="editor-footer-button flex-1 justify-center" data-testid="lock-btn">{(active as unknown as { lockMovementX?: boolean }).lockMovementX ? 'Unlock' : 'Lock'}</button>
                <button type="button" onClick={() => void copySelected()} className="editor-footer-button flex-1 justify-center">Copy</button>
                {active.type === 'group' ? <button type="button" onClick={ungroupSelected} className="editor-footer-button flex-1 justify-center">Ungroup</button> : null}
                <IconButton label="Flip vertically" onClick={() => updateActive('flipY', !active.flipY)}><FlipHorizontal2 size={15} className="rotate-90" /></IconButton>
              </div>

              <button type="button" onClick={deleteSelected} className="editor-delete-button">
                <Trash2 size={15} /> Remove selected element
              </button>
            </div>
          ) : null}

          <div className="mt-auto border-t border-[#1e2024]/10 pt-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#1e2024]/35">Guides key</p>
            <ul className="mt-3 space-y-1.5 text-[10px] text-[#1e2024]/40">
              <li className="flex items-center gap-2"><span className="h-0.5 w-4 bg-[#7c3aed]" /> Bleed edge ({template.bleedMm} mm)</li>
              <li className="flex items-center gap-2"><span className="h-0.5 w-4 bg-[#e42b52]" /> Trim (final size)</li>
              <li className="flex items-center gap-2"><span className="h-0.5 w-4 bg-[#0ea5e9]" /> Safe area ({SAFE_MARGIN_MM} mm)</li>
            </ul>
          </div>
        </aside>
      </div>

      {showKeys ? (
        <div className="absolute right-5 top-[76px] z-20 w-72 rounded-2xl border border-[#1e2024]/10 bg-white p-4 text-xs shadow-[0_24px_60px_rgba(30,32,36,0.18)]" role="dialog" aria-label="Keyboard shortcuts">
          <div className="mb-2 flex items-center justify-between"><p className="font-bold">Keyboard shortcuts</p><button type="button" onClick={() => setShowKeys(false)} aria-label="Close shortcuts"><X size={14} /></button></div>
          {[['Delete', 'Remove element'], ['Ctrl/Cmd + D', 'Duplicate'], ['Ctrl/Cmd + C / V', 'Copy and paste'], ['Ctrl/Cmd + G', 'Group (Shift: ungroup)'], ['Ctrl/Cmd + Z', 'Undo'], ['Ctrl/Cmd + Y', 'Redo'], ['Arrow keys', 'Nudge 1 px (Shift: 10 px)'], ['Double-click text', 'Edit text']].map(([k, d]) => <p key={k} className="flex justify-between border-t border-[#1e2024]/5 py-1.5"><span className="font-mono text-[11px] text-[#e42b52]">{k}</span><span className="text-[#1e2024]/60">{d}</span></p>)}
        </div>
      ) : null}

      <footer className="editor-footer">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#ffaf70] text-[#1e2024]"><Check size={15} /></div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-[#1e2024]">{notice || 'Your edits are saved as your own copy — the studio template is never changed.'}</p>
            <p className="mt-1 hidden text-[10px] text-[#1e2024]/35 sm:block">{selection ? `Selected: ${selection}` : 'Select an element to see what you can change.'}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => downloadPreview()} title="Download a preview image" aria-label="Download a preview image" className="editor-footer-button"><Download size={15} /> <span className="hidden sm:inline">Preview</span></button>
          <button type="button" onClick={() => void saveDesign()} disabled={saving} title="Save your design" aria-label="Save your design" className="editor-footer-button disabled:cursor-not-allowed disabled:opacity-60"><Save size={15} /> <span className="hidden sm:inline">{saving ? 'Saving…' : 'Save Design'}</span><span className="sm:hidden">Save</span></button>
          <button type="button" onClick={() => void continueToEnquiry()} title="Continue to your WhatsApp enquiry" aria-label="Continue to your WhatsApp enquiry" className="editor-send-button"><Send size={15} /> <span className="hidden sm:inline">Continue to enquiry</span><span className="sm:hidden">Next</span></button>
        </div>
      </footer>

      <input ref={imageInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => void handleFileChange(event, replacingRef.current ? 'replace' : 'add')} className="hidden" />
      <input ref={backgroundInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => void handleFileChange(event, 'background')} className="hidden" />
    </div>
  );
}

function IconButton({ label, onClick, children, disabled = false }: { label: string; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} title={label} aria-label={label} className="editor-icon-button">
      <span>{children}</span>
    </button>
  );
}
