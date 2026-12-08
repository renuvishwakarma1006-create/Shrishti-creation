import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  Bold,
  Check,
  ChevronDown,
  Circle,
  Download,
  Eraser,
  ImagePlus,
  Italic,
  Layers3,
  Minus,
  MousePointer2,
  Move,
  Palette,
  Redo2,
  Save,
  Send,
  Square,
  Trash2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Canvas, Circle as FabricCircle, FabricImage, FabricText, Rect, type FabricObject } from 'fabric';
import type { DesignTemplate, Product } from '@/data/catalog';

type DesignEditorProps = {
  template: DesignTemplate;
  product?: Product;
  onClose: () => void;
};

type EditableObjectData = {
  editable?: boolean;
  label?: string;
  kind?: 'text' | 'image' | 'shape';
};

type EditorCanvas = Canvas & {
  backgroundImage?: FabricImage;
};

type HistoryState = {
  json: string;
  index: number;
};

const canvasWidth = 760;
const canvasHeight = 560;
const fonts = ['DM Sans', 'Georgia', 'Arial', 'Courier New'];
const defaultColor = '#e42b52';

type EditableFabricObject = FabricObject & { data?: EditableObjectData };

function isEditable(object: FabricObject | null): boolean {
  const editableObject = object as EditableFabricObject | null;
  return Boolean(editableObject?.data?.editable);
}

function isTextObject(object: FabricObject | null): object is FabricText {
  return Boolean(object && ['Text', 'IText', 'Textbox'].includes(object.type));
}

function getObjectData(object: FabricObject | null): EditableObjectData {
  return (object as EditableFabricObject | null)?.data ?? {};
}

function EditorIconButton({ label, onClick, children, disabled = false }: { label: string; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return <button type="button" onClick={onClick} disabled={disabled} title={label} aria-label={label} className="editor-icon-button"><span>{children}</span></button>;
}

export default function DesignEditor({ template, product, onClose }: DesignEditorProps) {
  const canvasElementRef = useRef<HTMLCanvasElement | null>(null);
  const canvasRef = useRef<EditorCanvas | null>(null);
  const historyRef = useRef<HistoryState[]>([]);
  const historyIndexRef = useRef(-1);
  const isRestoringRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const backgroundInputRef = useRef<HTMLInputElement | null>(null);
  const [activeObject, setActiveObject] = useState<FabricObject | null>(null);
  const [zoom, setZoom] = useState(1);
  const [previewMode, setPreviewMode] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [backgroundColor, setBackgroundColor] = useState('#f8f2e9');
  const [selectedFont, setSelectedFont] = useState('DM Sans');
  const [canvasReady, setCanvasReady] = useState(false);
  const initialBackgroundColorRef = useRef(backgroundColor);

  const storageKey = `shrishti-editor-draft-${template.id}`;

  useEffect(() => {
    if (!canvasElementRef.current) return;

    const canvas = new Canvas(canvasElementRef.current, {
      width: canvasWidth,
      height: canvasHeight,
      backgroundColor: initialBackgroundColorRef.current,
      preserveObjectStacking: true,
      selection: true,
    }) as EditorCanvas;
    canvasRef.current = canvas;

    const setSelected = () => setActiveObject(canvas.getActiveObject() ?? null);
    const captureHistory = () => {
      if (!isRestoringRef.current) recordHistory();
      setSelected();
    };
    canvas.on('selection:created', setSelected);
    canvas.on('selection:updated', setSelected);
    canvas.on('selection:cleared', () => setActiveObject(null));
    canvas.on('object:modified', captureHistory);
    canvas.on('object:added', captureHistory);
    canvas.on('object:removed', captureHistory);

    const savedDraft = window.localStorage.getItem(storageKey);
    if (savedDraft) {
      isRestoringRef.current = true;
      canvas.loadFromJSON(JSON.parse(savedDraft)).then(() => {
        canvas.requestRenderAll();
        isRestoringRef.current = false;
        recordHistory();
        setCanvasReady(true);
      });
    } else {
      addTemplateArtwork(canvas);
      recordHistory();
      setCanvasReady(true);
    }

    return () => {
      canvas.dispose();
      canvasRef.current = null;
    };

    function recordHistory() {
      if (isRestoringRef.current) return;
      const json = JSON.stringify(canvas.toObject(['data']));
      const nextHistory = historyRef.current.slice(0, historyIndexRef.current + 1);
      if (nextHistory[nextHistory.length - 1]?.json === json) return;
      nextHistory.push({ json, index: nextHistory.length });
      historyRef.current = nextHistory.slice(-30);
      historyIndexRef.current = historyRef.current.length - 1;
    }
  }, [storageKey, template]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !canvasReady) return;
    canvas.backgroundColor = backgroundColor;
    canvas.requestRenderAll();
  }, [backgroundColor, canvasReady]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setZoom(zoom);
    canvas.setDimensions({ width: canvasWidth * zoom, height: canvasHeight * zoom });
    canvas.requestRenderAll();
  }, [zoom]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.selection = !previewMode;
    canvas.getObjects().forEach((object) => {
      object.selectable = !previewMode && isEditable(object);
      object.evented = !previewMode && isEditable(object);
    });
    if (previewMode) canvas.discardActiveObject();
    canvas.requestRenderAll();
  }, [previewMode]);

  const recordCurrentState = () => {
    const canvas = canvasRef.current;
    if (!canvas || isRestoringRef.current) return;
    const json = JSON.stringify(canvas.toObject(['data']));
    const nextHistory = historyRef.current.slice(0, historyIndexRef.current + 1);
    if (nextHistory[nextHistory.length - 1]?.json === json) return;
    nextHistory.push({ json, index: nextHistory.length });
    historyRef.current = nextHistory.slice(-30);
    historyIndexRef.current = historyRef.current.length - 1;
  };

  const restoreHistory = async (index: number) => {
    const canvas = canvasRef.current;
    const historyState = historyRef.current[index];
    if (!canvas || !historyState) return;
    isRestoringRef.current = true;
    await canvas.loadFromJSON(JSON.parse(historyState.json));
    canvas.requestRenderAll();
    isRestoringRef.current = false;
    historyIndexRef.current = index;
    setActiveObject(null);
  };

  const undo = () => {
    if (historyIndexRef.current > 0) restoreHistory(historyIndexRef.current - 1);
  };

  const redo = () => {
    if (historyIndexRef.current < historyRef.current.length - 1) restoreHistory(historyIndexRef.current + 1);
  };

  const addText = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const text = new FabricText('Double-click to edit', {
      left: canvasWidth / 2 - 150,
      top: canvasHeight / 2 - 25,
      fontFamily: selectedFont,
      fontSize: 32,
      fill: defaultColor,
      fontWeight: '600',
      data: { editable: true, kind: 'text', label: 'Custom text' },
    });
    canvas.add(text);
    canvas.setActiveObject(text);
    canvas.requestRenderAll();
    recordCurrentState();
  };

  const addShape = (shape: 'circle' | 'square' | 'line') => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const object = shape === 'circle'
      ? new FabricCircle({ left: canvasWidth / 2 - 42, top: canvasHeight / 2 - 42, radius: 42, fill: '#ffaf70', data: { editable: true, kind: 'shape', label: 'Circle shape' } })
      : shape === 'square'
        ? new Rect({ left: canvasWidth / 2 - 45, top: canvasHeight / 2 - 45, width: 90, height: 90, rx: 14, ry: 14, fill: '#e42b52', data: { editable: true, kind: 'shape', label: 'Rounded square' } })
        : new Rect({ left: canvasWidth / 2 - 90, top: canvasHeight / 2 - 4, width: 180, height: 8, rx: 4, ry: 4, fill: '#1e2024', data: { editable: true, kind: 'shape', label: 'Line shape' } });
    canvas.add(object);
    canvas.setActiveObject(object);
    canvas.requestRenderAll();
    recordCurrentState();
  };

  const addImage = async (file: File, asBackground = false) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const imageUrl = URL.createObjectURL(file);
    const image = await FabricImage.fromURL(imageUrl, { crossOrigin: 'anonymous' });
    URL.revokeObjectURL(imageUrl);
    if (asBackground) {
      image.scaleToWidth(canvasWidth);
      image.scaleToHeight(canvasHeight);
      image.set({ left: 0, top: 0, selectable: false, evented: false });
      canvas.backgroundImage = image;
    } else {
      image.scaleToWidth(Math.min(280, image.width ?? 280));
      image.set({ left: canvasWidth / 2 - 120, top: canvasHeight / 2 - 90, data: { editable: true, kind: 'image', label: 'Uploaded image' } });
      canvas.add(image);
      canvas.setActiveObject(image);
    }
    canvas.requestRenderAll();
    recordCurrentState();
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>, asBackground = false) => {
    const file = event.target.files?.[0];
    if (file && file.type.startsWith('image/')) addImage(file, asBackground);
    event.target.value = '';
  };

  const updateActiveObject = (property: string, value: string | number) => {
    const canvas = canvasRef.current;
    if (!canvas || !activeObject || !isEditable(activeObject)) return;
    activeObject.set(property, value);
    activeObject.setCoords();
    canvas.requestRenderAll();
    recordCurrentState();
  };

  const deleteSelected = () => {
    const canvas = canvasRef.current;
    if (!canvas || !activeObject || !isEditable(activeObject)) return;
    canvas.remove(activeObject);
    canvas.discardActiveObject();
    setActiveObject(null);
    canvas.requestRenderAll();
    recordCurrentState();
  };

  const saveDraft = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    window.localStorage.setItem(storageKey, JSON.stringify(canvas.toObject(['data'])));
    setSavedNotice('Draft saved in this browser');
    window.setTimeout(() => setSavedNotice(''), 2500);
  };

  const downloadPreview = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL({ format: 'png', multiplier: 2 });
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${template.name.toLowerCase().replace(/\s+/g, '-')}-preview.png`;
    link.click();
  };

  const openWhatsApp = () => {
    const message = `Hello Shrishti Creation Point, I edited the ${template.name} template for ${product?.name ?? 'my project'}. Please review my design and share the quotation. I understand the WhatsApp window opens the message for me to send.`;
    window.open(`https://wa.me/918435307499?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
  };

  const objectData = getObjectData(activeObject);
  const isText = isTextObject(activeObject);
  const activeFill = typeof activeObject?.fill === 'string' ? activeObject.fill : defaultColor;

  return <div className="editor-shell" role="dialog" aria-modal="true" aria-label="Custom design editor">
    <header className="editor-header">
      <div className="flex min-w-0 items-center gap-3">
        <button type="button" onClick={onClose} className="editor-back-button"><ArrowLeft size={17} /><span>Back to product</span></button>
        <div className="hidden h-7 w-px bg-white/15 sm:block" />
        <div className="min-w-0"><p className="editor-kicker">Custom design editor</p><h1 className="truncate font-display text-lg font-semibold tracking-[-0.04em] text-white sm:text-xl">{template.name}</h1></div>
      </div>
      <div className="flex items-center gap-2 sm:gap-3"><span className="hidden items-center gap-2 text-[10px] font-semibold text-white/45 sm:flex"><span className="h-1.5 w-1.5 rounded-full bg-[#63d39b]" />Auto preview ready</span><button type="button" onClick={() => setPreviewMode(!previewMode)} className="editor-header-button"><EyeIcon />{previewMode ? 'Edit' : 'Preview'}</button><button type="button" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white" aria-label="Close editor"><X size={18} /></button></div>
    </header>

    <div className="editor-layout">
      <aside className="editor-tools">
        <div className="editor-panel-heading"><span>Tools</span><span className="text-[10px] font-semibold text-white/30">01</span></div>
        <div className="editor-tool-grid">
          <button type="button" onClick={addText} className="editor-tool-button"><span className="editor-tool-icon"><TypeIcon /></span><span>Add text</span></button>
          <button type="button" onClick={() => fileInputRef.current?.click()} className="editor-tool-button"><span className="editor-tool-icon"><ImagePlus size={17} /></span><span>Image</span></button>
          <button type="button" onClick={() => addShape('circle')} className="editor-tool-button"><span className="editor-tool-icon"><Circle size={17} /></span><span>Circle</span></button>
          <button type="button" onClick={() => addShape('square')} className="editor-tool-button"><span className="editor-tool-icon"><Square size={17} /></span><span>Shape</span></button>
          <button type="button" onClick={() => addShape('line')} className="editor-tool-button"><span className="editor-tool-icon"><Minus size={17} /></span><span>Line</span></button>
          <button type="button" onClick={() => backgroundInputRef.current?.click()} className="editor-tool-button"><span className="editor-tool-icon"><Layers3 size={17} /></span><span>Backdrop</span></button>
        </div>
        <div className="editor-divider" />
        <div className="editor-panel-heading"><span>History</span></div>
        <div className="flex gap-2"><EditorIconButton label="Undo" onClick={undo} disabled={historyIndexRef.current <= 0}><Undo2 size={16} /></EditorIconButton><EditorIconButton label="Redo" onClick={redo} disabled={historyIndexRef.current >= historyRef.current.length - 1}><Redo2 size={16} /></EditorIconButton></div>
        <div className="editor-divider" />
        <div className="editor-panel-heading"><span>Canvas</span></div>
        <label className="editor-field-label" htmlFor="editor-background">Background colour</label>
        <div className="editor-colour-input"><input id="editor-background" type="color" value={backgroundColor} onChange={(event) => setBackgroundColor(event.target.value)} /><span>{backgroundColor.toUpperCase()}</span></div>
        <div className="editor-panel-heading mt-6"><span>Zoom</span><span className="text-[10px] font-semibold text-white/30">{Math.round(zoom * 100)}%</span></div>
        <div className="flex items-center gap-2"><EditorIconButton label="Zoom out" onClick={() => setZoom(Math.max(0.65, Number((zoom - 0.1).toFixed(2))))}><ZoomOut size={16} /></EditorIconButton><div className="h-1 flex-1 rounded-full bg-white/10"><div className="h-1 rounded-full bg-[#ffaf70]" style={{ width: `${((zoom - 0.65) / 0.85) * 100}%` }} /></div><EditorIconButton label="Zoom in" onClick={() => setZoom(Math.min(1.5, Number((zoom + 0.1).toFixed(2))))}><ZoomIn size={16} /></EditorIconButton></div>
      </aside>

      <section className="editor-stage">
        <div className="editor-stage-top"><div><p className="editor-stage-label">Working area</p><p className="text-xs text-white/40">{canvasWidth} × {canvasHeight} px · {product?.name ?? 'Custom design'}</p></div><div className="flex items-center gap-2"><span className="hidden items-center gap-2 text-[10px] text-white/35 md:flex"><Move size={13} /> Drag, resize or rotate highlighted elements</span><button type="button" onClick={downloadPreview} className="editor-quiet-button"><Download size={14} /> Export preview</button></div></div>
        <div className={`editor-canvas-wrap ${previewMode ? 'is-preview' : ''}`}><canvas ref={canvasElementRef} /></div>
        {!previewMode && <div className="editor-stage-tip"><MousePointer2 size={14} className="text-[#ffaf70]" /><span>Double-click text to edit it directly. Only highlighted template fields can be changed.</span></div>}
      </section>

      <aside className="editor-properties">
        <div className="editor-panel-heading"><span>Properties</span><span className="text-[10px] font-semibold text-white/30">02</span></div>
        {!activeObject && <div className="editor-empty-state"><div className="editor-empty-icon"><Palette size={20} /></div><p className="mt-4 text-sm font-semibold text-white/80">Select an element</p><p className="mt-2 text-xs leading-5 text-white/35">Choose highlighted text, an image or a shape on the canvas to edit its properties.</p></div>}
        {activeObject && !isEditable(activeObject) && <div className="editor-empty-state"><div className="editor-empty-icon"><Eraser size={20} /></div><p className="mt-4 text-sm font-semibold text-white/80">Master artwork</p><p className="mt-2 text-xs leading-5 text-white/35">This part is locked by the designer. Select a highlighted element to customise the template.</p></div>}
        {activeObject && isEditable(activeObject) && <div className="space-y-5">
          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3"><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#ffaf70]">Selected element</p><p className="mt-2 text-sm font-semibold text-white">{objectData.label ?? 'Editable element'}</p><p className="mt-1 text-[10px] text-white/35">Drag controls on canvas to position</p></div>
          {isText && <><label className="editor-field-label" htmlFor="editor-font">Font</label><div className="editor-select-wrap"><select id="editor-font" value={typeof activeObject.fontFamily === 'string' ? activeObject.fontFamily : selectedFont} onChange={(event) => { setSelectedFont(event.target.value); updateActiveObject('fontFamily', event.target.value); }} className="editor-select">{fonts.map((font) => <option key={font}>{font}</option>)}</select><ChevronDown size={14} /></div><label className="editor-field-label" htmlFor="editor-size">Font size <span>{activeObject.fontSize ?? 32}px</span></label><input id="editor-size" type="range" min="12" max="96" value={activeObject.fontSize ?? 32} onChange={(event) => updateActiveObject('fontSize', Number(event.target.value))} className="editor-range" /><div className="flex gap-2"><EditorIconButton label="Bold" onClick={() => updateActiveObject('fontWeight', activeObject.fontWeight === 'bold' ? '600' : 'bold')}><Bold size={15} /></EditorIconButton><EditorIconButton label="Italic" onClick={() => updateActiveObject('fontStyle', activeObject.fontStyle === 'italic' ? 'normal' : 'italic')}><Italic size={15} /></EditorIconButton><EditorIconButton label="Align left" onClick={() => updateActiveObject('textAlign', 'left')}><AlignLeft size={15} /></EditorIconButton><EditorIconButton label="Align center" onClick={() => updateActiveObject('textAlign', 'center')}><AlignCenter size={15} /></EditorIconButton><EditorIconButton label="Align right" onClick={() => updateActiveObject('textAlign', 'right')}><AlignRight size={15} /></EditorIconButton></div></>}
          <label className="editor-field-label" htmlFor="editor-fill">Colour</label><div className="editor-colour-input"><input id="editor-fill" type="color" value={activeFill} onChange={(event) => updateActiveObject('fill', event.target.value)} /><span>{activeFill.toUpperCase()}</span></div>
          <button type="button" onClick={deleteSelected} className="editor-delete-button"><Trash2 size={15} /> Remove selected element</button>
        </div>}
        <div className="mt-auto border-t border-white/10 pt-5"><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/35">Need a different direction?</p><button type="button" onClick={onClose} className="mt-3 flex items-center gap-2 text-xs font-bold text-[#ffaf70]">Browse other templates <ArrowLeft size={14} /></button></div>
      </aside>
    </div>

    <footer className="editor-footer"><div className="flex min-w-0 items-center gap-3"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#ffaf70] text-[#1e2024]"><Check size={15} /></div><div className="min-w-0"><p className="truncate text-xs font-semibold text-white">{savedNotice || 'Your template stays editable until you are ready.'}</p><p className="mt-1 hidden text-[10px] text-white/35 sm:block">Save a browser draft, then share your requirement on WhatsApp.</p></div></div><div className="flex items-center gap-2"><button type="button" onClick={saveDraft} className="editor-footer-button"><Save size={15} /> <span className="hidden sm:inline">Save draft</span></button><button type="button" onClick={openWhatsApp} className="editor-send-button"><Send size={15} /> Continue on WhatsApp</button></div></footer>
    <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => handleFileChange(event)} className="hidden" />
    <input ref={backgroundInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => handleFileChange(event, true)} className="hidden" />
  </div>;
}

function addTemplateArtwork(canvas: EditorCanvas) {
  const background = new Rect({ left: 0, top: 0, width: canvasWidth, height: canvasHeight, fill: '#fbf4ec', selectable: false, evented: false, data: { editable: false, kind: 'shape', label: 'Master background' } });
  const topBand = new Rect({ left: 0, top: 0, width: canvasWidth, height: 90, fill: '#1e2024', selectable: false, evented: false, data: { editable: false, kind: 'shape', label: 'Master header' } });
  const accent = new FabricCircle({ left: canvasWidth - 150, top: -70, radius: 130, fill: '#e42b52', selectable: false, evented: false, data: { editable: false, kind: 'shape', label: 'Master accent' } });
  const title = new FabricText('YOUR STORY,\nBEAUTIFULLY TOLD', { left: 72, top: 150, fontFamily: 'DM Sans', fontSize: 44, lineHeight: 1.05, fontWeight: 'bold', fill: '#1e2024', selectable: false, evented: false, data: { editable: false, kind: 'text', label: 'Master headline' } });
  const editName = new FabricText('Your names here', { left: 72, top: 315, fontFamily: 'DM Serif Display', fontSize: 38, fontStyle: 'italic', fill: '#e42b52', data: { editable: true, kind: 'text', label: 'Names' } });
  const editDate = new FabricText('12 · 12 · 2026', { left: 75, top: 380, fontFamily: 'DM Sans', fontSize: 17, fontWeight: '600', fill: '#1e2024', data: { editable: true, kind: 'text', label: 'Date' } });
  const editVenue = new FabricText('Your venue · Your city', { left: 75, top: 420, fontFamily: 'DM Sans', fontSize: 15, fill: '#686a70', data: { editable: true, kind: 'text', label: 'Venue' } });
  const footer = new FabricText('SHRISHTI CREATION POINT  ·  DESIGN + PRINT', { left: 75, top: 500, fontFamily: 'DM Sans', fontSize: 11, fontWeight: 'bold', charSpacing: 90, fill: '#686a70', selectable: false, evented: false, data: { editable: false, kind: 'text', label: 'Master footer' } });
  canvas.add(background, topBand, accent, title, editName, editDate, editVenue, footer);
  canvas.sendObjectToBack(background);
  canvas.requestRenderAll();
}

function TypeIcon() {
  return <span className="font-display text-lg font-black leading-none">T</span>;
}

function EyeIcon() {
  return <span className="mr-1 inline-flex h-3.5 w-3.5 items-center justify-center rounded-full border border-current"><span className="h-1 w-1 rounded-full bg-current" /></span>;
}
