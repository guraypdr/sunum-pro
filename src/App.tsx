import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server.browser'
import { getAnimation, listAnimations } from './animations/registry'
import { chartBarProgress, chartPalette, listChartAnimations, pieGradient } from './chart-animation'
import { dataExportCss, isDataStyle, titleFonts } from './data-style'
import { presentationTemplates } from './presentation-templates'
import { ShapeGraphic } from './shape-library'
import { iconOptions, isShapeIcon, isShapeType, shapeOptions } from './shape-options'
import type { ShapeType } from './shape-options'
import type { ChartType, ObjectKind, PresentationFile, Slide, SlideObject, SlideTransition, TableStyle } from './presentation-types'
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  constrainGeometry,
  escapeHtml,
  safeCssBackground,
  safeCssColor,
} from './presentation-utils'
import './App.css'

const DEFAULT_TRANSITION_DURATION = 1.2
const MIN_TRANSITION_DURATION = 0.4
const MAX_TRANSITION_DURATION = 3
const GEOMETRY_EPSILON = 1e-7

type ObjectInteraction = {
  slideId: string
  objectId: string
  mode: 'move' | 'resize'
  startX: number
  startY: number
  canvasWidth: number
  canvasHeight: number
  object: Pick<SlideObject, 'x' | 'y' | 'width' | 'height'>
  initialSlides: Slide[]
  moved: boolean
}

const uid = () => Math.random().toString(36).slice(2, 9)
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isObjectKind = (value: unknown): value is ObjectKind =>
  value === 'text' || value === 'shape' || value === 'table' || value === 'chart' || value === 'group'
const isSlideTransition = (value: unknown): value is SlideTransition =>
  value === 'none' || value === 'fade' || value === 'slide-left' || value === 'slide-right' || value === 'zoom'
const getSlideTransitionDuration = (slide: Slide) => slide.transitionDuration ?? DEFAULT_TRANSITION_DURATION

const slideTransitions: { id: SlideTransition; name: string; description: string }[] = [
  { id: 'none', name: 'Yok', description: 'Efekt kullanma' },
  { id: 'fade', name: 'Solma', description: 'Yumuşakça görün' },
  { id: 'slide-left', name: 'Soldan kay', description: 'Soldan içeri gir' },
  { id: 'slide-right', name: 'Sağdan kay', description: 'Sağdan içeri gir' },
  { id: 'zoom', name: 'Yakınlaş', description: 'Yakınlaşarak görün' },
]

const legacyAnimations: Record<ObjectKind, Record<string, string>> = {
  text: { fade: 'text-progressive', 'slide-up': 'text-slide-up', 'slide-left': 'text-slide-left', zoom: 'text-scale', blur: 'text-blur' },
  shape: { fade: 'shape-fade-scale', 'slide-up': 'shape-slide-up', 'slide-left': 'shape-slide', zoom: 'shape-pop', blur: 'shape-fade-scale' },
  table: { fade: 'table-fade', 'slide-up': 'table-rows', 'slide-left': 'table-columns', zoom: 'table-center-expand', blur: 'table-fade' },
  chart: { fade: 'chart-rise-together', 'slide-up': 'chart-rise-bottom', 'slide-left': 'chart-rise-sequence', zoom: 'chart-column-scale', blur: 'chart-count-labels' },
  group: {},
}

function getObjectAnimation(kind: ObjectKind, id: string) {
  if (id === 'none') return undefined
  const definition = getAnimation(id)
  if (definition?.category === (kind === 'group' ? 'shape' : kind)) return definition
  const migratedId = legacyAnimations[kind][id]
  return migratedId ? getAnimation(migratedId) : undefined
}

function normalizeObjectAnimation(object: SlideObject): SlideObject {
  const category = object.kind === 'group' ? 'shape' : object.kind
  return {
    ...object,
    animation: getObjectAnimation(object.kind, object.animation)?.id ?? (object.animation === 'none' ? 'none' : listAnimations(category, object.kind === 'chart' ? 'column' : undefined)[0]?.id ?? 'none'),
    children: object.children?.map(normalizeObjectAnimation),
  }
}

function normalizeAnimationIds(slides: Slide[]): Slide[] {
  return slides.map((slide) => ({
    ...slide,
    objects: slide.objects.map(normalizeObjectAnimation),
  }))
}

function isSlideObject(value: unknown, maxWidth = CANVAS_WIDTH, maxHeight = CANVAS_HEIGHT, allowGroup = true): value is SlideObject {
  if (!isRecord(value)) return false
  if (typeof value.x !== 'number' || !Number.isFinite(value.x)
    || typeof value.y !== 'number' || !Number.isFinite(value.y)
    || typeof value.width !== 'number' || !Number.isFinite(value.width)
    || typeof value.height !== 'number' || !Number.isFinite(value.height)
    || typeof value.fontSize !== 'number' || !Number.isFinite(value.fontSize)) return false
  if (!isObjectKind(value.kind) || typeof value.animation !== 'string') return false
  if (value.chartType !== undefined
    && !['column', 'bar', 'line', 'area', 'pie', 'donut'].includes(String(value.chartType))) return false
  if (value.tableStyle !== undefined
    && !['standard', 'striped', 'minimal', 'bordered'].includes(String(value.tableStyle))) return false
  if (value.title !== undefined && typeof value.title !== 'string') return false
  if (value.shapeType !== undefined && !isShapeType(value.shapeType)) return false
  if (value.iconName !== undefined && !isShapeIcon(value.iconName)) return false
  if (!isDataStyle(value)) return false
  if (value.kind === 'group') {
    if (!allowGroup || typeof value.groupWidth !== 'number' || !Number.isFinite(value.groupWidth) || value.groupWidth <= 0
      || typeof value.groupHeight !== 'number' || !Number.isFinite(value.groupHeight) || value.groupHeight <= 0
      || value.groupWidth > CANVAS_WIDTH || value.groupHeight > CANVAS_HEIGHT
      || value.width !== value.groupWidth || value.height !== value.groupHeight
      || !Array.isArray(value.children) || value.children.length < 2
    ) return false
    const groupWidth = value.groupWidth
    const groupHeight = value.groupHeight
    if (!value.children.every((child) => isSlideObject(child, groupWidth, groupHeight, false))) return false
  } else if (value.children !== undefined || value.groupWidth !== undefined || value.groupHeight !== undefined) return false
  return typeof value.id === 'string'
    && (value.animation === 'none' || getObjectAnimation(value.kind, value.animation) !== undefined)
    && value.x >= -GEOMETRY_EPSILON && value.y >= -GEOMETRY_EPSILON && value.width > 0 && value.height > 0
    && value.x + value.width <= maxWidth + GEOMETRY_EPSILON && value.y + value.height <= maxHeight + GEOMETRY_EPSILON
    && value.fontSize >= 12 && value.fontSize <= 72
    && ['text', 'color', 'background'].every((key) => typeof value[key] === 'string')
}

function isSlide(value: unknown): value is Slide {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.title === 'string'
    && typeof value.background === 'string'
    && typeof value.notes === 'string'
    && (value.transition === undefined || isSlideTransition(value.transition))
    && (value.transitionDuration === undefined
      || (typeof value.transitionDuration === 'number'
        && Number.isFinite(value.transitionDuration)
        && value.transitionDuration >= MIN_TRANSITION_DURATION
        && value.transitionDuration <= MAX_TRANSITION_DURATION))
    && Array.isArray(value.objects)
    && value.objects.every((object) => isSlideObject(object))
}

function parsePresentationFile(value: unknown): PresentationFile {
  let slides: Slide[]
  let name: string
  if (Array.isArray(value)) {
    if (value.length === 0 || !value.every(isSlide)) {
      throw new Error('JSON dosyasında geçerli slayt verisi bulunamadı.')
    }
    slides = value
    name = 'İçe aktarılan sunum'
  } else if (isRecord(value) && value.version === 1 && typeof value.name === 'string'
    && Array.isArray(value.slides) && value.slides.length > 0 && value.slides.every(isSlide)) {
    slides = value.slides
    name = value.name
  } else {
    throw new Error('Dosya biçimi desteklenmiyor veya sunum verisi geçersiz.')
  }

  const ids = new Set<string>()
  for (const slide of slides) {
    const objects = slide.objects.flatMap((object) => [object, ...(object.children ?? [])])
    for (const id of [slide.id, ...objects.map((object) => object.id)]) {
      if (ids.has(id)) throw new Error('Slayt ve nesne kimlikleri benzersiz olmalı.')
      ids.add(id)
    }
  }

  return { version: 1, name, slides: normalizeAnimationIds(slides) }
}

const initialSlides: Slide[] = [
  {
    id: 'slide-1',
    title: 'Giriş',
    background: 'linear-gradient(135deg, #f7f8ff 0%, #edf3ff 100%)',
    notes: 'Sunumu açılış başlığıyla başlat.',
    objects: [
      { id: 'title-1', kind: 'text', x: 170, y: 150, width: 700, height: 100, text: '2026 Ürün Stratejisi', color: '#172033', background: 'transparent', animation: 'text-progressive', fontSize: 58 },
      { id: 'sub-1', kind: 'text', x: 174, y: 260, width: 620, height: 70, text: 'Büyüme, odaklanma ve ölçülebilir sonuçlar', color: '#64748b', background: 'transparent', animation: 'text-slide-up', fontSize: 26 },
      { id: 'shape-1', kind: 'shape', x: 174, y: 350, width: 94, height: 10, text: '', color: '#5b5ce2', background: '#5b5ce2', animation: 'shape-slide', fontSize: 16 },
    ],
  },
  {
    id: 'slide-2',
    title: 'Ana hedefler',
    background: '#ffffff',
    notes: 'Üç ana hedefi sırayla açıklayın.',
    objects: [
      { id: 'title-2', kind: 'text', x: 90, y: 70, width: 700, height: 70, text: 'Bu dönemin 3 ana hedefi', color: '#172033', background: 'transparent', animation: 'text-progressive', fontSize: 42 },
      { id: 'card-1', kind: 'shape', x: 90, y: 210, width: 250, height: 260, text: '01\nDaha hızlı büyüme', color: '#172033', background: '#edf1ff', animation: 'shape-pop', fontSize: 22 },
      { id: 'card-2', kind: 'shape', x: 375, y: 210, width: 250, height: 260, text: '02\nMüşteri odaklılık', color: '#172033', background: '#fff1eb', animation: 'shape-slide-up', fontSize: 22 },
      { id: 'card-3', kind: 'shape', x: 660, y: 210, width: 250, height: 260, text: '03\nVeriyle karar alma', color: '#172033', background: '#eaf8f4', animation: 'shape-slide', fontSize: 22 },
    ],
  },
]

function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.hidden = true
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

type ChartDraftPoint = { label: string; value: string }

function parseChartDraft(value: string): ChartDraftPoint[] {
  return value.split(';').map((item) => {
    const separator = item.lastIndexOf(':')
    return separator < 0
      ? { label: item.trim(), value: '' }
      : { label: item.slice(0, separator).trim(), value: item.slice(separator + 1).trim() }
  })
}

function parseTableDraft(value: string) {
  const lines = value.trimEnd().split('\n')
  const headers = (lines.shift() ?? '').split('|')
  const rows = lines.map((line) => line.split('|'))
  return { headers, rows }
}

const chartTypes: { id: ChartType; name: string }[] = [
  { id: 'column', name: 'Sütun' },
  { id: 'bar', name: 'Yatay çubuk' },
  { id: 'line', name: 'Çizgi' },
  { id: 'area', name: 'Alan' },
  { id: 'pie', name: 'Pasta' },
  { id: 'donut', name: 'Halka' },
]

const tableStyles: { id: TableStyle; name: string }[] = [
  { id: 'standard', name: 'Standart' },
  { id: 'striped', name: 'Şeritli' },
  { id: 'minimal', name: 'Minimal' },
  { id: 'bordered', name: 'Çerçeveli' },
]

function ObjectEditorDialog({ object, onClose, onSave }: {
  object: SlideObject
  onClose: () => void
  onSave: (text: string) => void
}) {
  const [text, setText] = useState(object.text)
  const [error, setError] = useState('')
  const [headers, setHeaders] = useState(() => object.kind === 'table' ? parseTableDraft(object.text).headers : [])
  const [rows, setRows] = useState<string[][]>(() => object.kind === 'table' ? parseTableDraft(object.text).rows : [])
  const [points, setPoints] = useState<ChartDraftPoint[]>(() => object.kind === 'chart' ? parseChartDraft(object.text) : [])
  const textAreaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (object.kind === 'text' || object.kind === 'shape') textAreaRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [object.kind, onClose])

  const save = () => {
    if (object.kind === 'chart') {
      const validPoints = points.map((point) => ({ label: point.label.trim(), value: Number(point.value) }))
      if (validPoints.length < 2 || validPoints.some((point) => !point.label || /[;:]/.test(point.label) || !Number.isFinite(point.value) || point.value < 0)
        || validPoints.every((point) => point.value === 0)) {
        setError('Grafikte en az iki etiketli nokta olmalı; değerler sıfır veya daha büyük sayılar olmalı.')
        return
      }
      onSave(validPoints.map((point) => `${point.label}:${point.value}`).join(';'))
      return
    }

    if (object.kind === 'table') {
      if (headers.length < 2 || headers.length > 8 || rows.length < 1 || rows.length > 12
        || headers.some((header) => header.length > 40 || /[|\n]/.test(header))
        || rows.some((row) => row.length !== headers.length || row.some((cell) => cell.length > 100 || /[|\n]/.test(cell)))) {
        setError('Tabloda 2–8 sütun ve 1–12 veri satırı olmalı. Hücre sayıları eşleşmeli; hücrelerde | veya satır sonu kullanılamaz.')
        return
      }
      onSave([headers.join('|'), ...rows.map((row) => row.join('|'))].join('\n'))
      return
    }

    onSave(text)
  }

  const updateTableCell = (rowIndex: number, columnIndex: number, value: string) => {
    if (rowIndex < 0) {
      setHeaders((current) => current.map((header, index) => index === columnIndex ? value : header))
      return
    }
    setRows((current) => current.map((row, index) => index === rowIndex
      ? row.map((cell, cellIndex) => cellIndex === columnIndex ? value : cell)
      : row))
  }

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="object-editor-dialog" role="dialog" aria-modal="true" aria-labelledby="object-editor-title">
        <header>
          <div>
            <h2 id="object-editor-title">{object.kind === 'text' ? 'Metni düzenle' : object.kind === 'shape' ? 'Şekil metnini düzenle' : object.kind === 'table' ? 'Tabloyu düzenle' : 'Grafik verilerini düzenle'}</h2>
            <p>{object.kind === 'chart' ? 'Etiketleri ve sayısal değerleri düzenleyin.' : object.kind === 'table' ? 'Hücreleri düzenleyin; yeni satır ekleyebilirsiniz.' : 'İçeriği güncelleyin ve kaydedin.'}</p>
          </div>
          <button className="dialog-close" onClick={onClose} aria-label="Düzenleyiciyi kapat">×</button>
        </header>

        {object.kind === 'text' || object.kind === 'shape' ? (
          <textarea ref={textAreaRef} className="object-text-editor" rows={6} value={text} onChange={(event) => setText(event.target.value)} />
        ) : object.kind === 'chart' ? (
          <div className="chart-data-editor">
            {points.map((point, index) => (
              <div className="chart-data-row" key={index}>
                <label>Etiket<input value={point.label} onChange={(event) => setPoints((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, label: event.target.value } : item))} /></label>
                <label>Değer<input type="number" min="0" step="any" value={point.value} onChange={(event) => setPoints((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, value: event.target.value } : item))} /></label>
                <button className="row-remove" onClick={() => setPoints((current) => current.filter((_, itemIndex) => itemIndex !== index))} aria-label={`${index + 1}. veri noktasını sil`}>×</button>
              </div>
            ))}
            <button className="add-data-button" onClick={() => setPoints((current) => [...current, { label: '', value: '' }])}>+ Veri noktası ekle</button>
          </div>
        ) : (
          <div className="table-data-editor">
            <div className="table-edit-grid" style={{ gridTemplateColumns: `repeat(${Math.max(headers.length, 1)}, minmax(90px, 1fr))` }}>
              {headers.map((header, columnIndex) => (
                <label className="table-edit-header" key={`header-${columnIndex}`}>Sütun {columnIndex + 1}<input value={header} onChange={(event) => updateTableCell(-1, columnIndex, event.target.value)} /></label>
              ))}
              {rows.map((row, rowIndex) => row.map((cell, columnIndex) => (
                <input key={`${rowIndex}-${columnIndex}`} aria-label={`Satır ${rowIndex + 1}, sütun ${columnIndex + 1}`} value={cell} onChange={(event) => updateTableCell(rowIndex, columnIndex, event.target.value)} />
              )))}
            </div>
            <button className="add-data-button" onClick={() => setRows((current) => [...current, headers.map(() => '')])}>+ Satır ekle</button>
            {rows.length > 1 && <button className="add-data-button secondary" onClick={() => setRows((current) => current.slice(0, -1))}>Son satırı kaldır</button>}
            {headers.length < 8 && <button className="add-data-button" onClick={() => { setHeaders((current) => [...current, 'Yeni sütun']); setRows((current) => current.map((row) => [...row, ''])) }}>+ Sütun ekle</button>}
            {headers.length > 2 && <button className="add-data-button secondary" onClick={() => { setHeaders((current) => current.slice(0, -1)); setRows((current) => current.map((row) => row.slice(0, -1))) }}>Son sütunu kaldır</button>}
          </div>
        )}

        {error && <p className="dialog-error" role="alert">{error}</p>}
        <footer>
          <button className="text-button" onClick={onClose}>İptal</button>
          <button className="present-button" onClick={save}>Değişiklikleri uygula</button>
        </footer>
      </section>
    </div>
  )
}

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    plus: <path d="M12 5v14M5 12h14" />,
    duplicate: <><rect x="8" y="8" width="11" height="11" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>,
    trash: <><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5" /></>,
    text: <><path d="M5 5h14M12 5v14M8 19h8" /></>,
    shape: <rect x="5" y="5" width="14" height="14" rx="3" />,
    star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9L12 3Z" />,
    table: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M9 4v16M15 4v16" /></>,
    chart: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
    play: <path d="m8 5 11 7-11 7Z" />,
    download: <><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></>,
    undo: <path d="M9 7 5 11l4 4M5 11h8a6 6 0 0 1 6 6v1" />,
    redo: <path d="m15 7 4 4-4 4M19 11h-8a6 6 0 0 0-6 6v1" />,
    left: <path d="m14 7-5 5 5 5" />,
    right: <path d="m10 7 5 5-5 5" />,
    more: <><circle cx="5" cy="12" r="1" fill="currentColor" /><circle cx="12" cy="12" r="1" fill="currentColor" /><circle cx="19" cy="12" r="1" fill="currentColor" /></>,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function App() {
  const [slides, setSlides] = useState<Slide[]>(() => {
    try {
      const saved = localStorage.getItem('sunum-studyo-project')
      if (!saved) return initialSlides
      const parsed: unknown = JSON.parse(saved)
      return Array.isArray(parsed) && parsed.length > 0 && parsed.every(isSlide)
        ? normalizeAnimationIds(parsed)
        : initialSlides
    } catch {
      return initialSlides
    }
  })
  const [activeSlideId, setActiveSlideId] = useState(slides[0].id)
  const [selectedId, setCurrentSelectedId] = useState<string | null>(slides[0].objects[0]?.id ?? null)
  const [extraSelectedIds, setExtraSelectedIds] = useState<string[]>([])
  const setSelectedId = (id: string | null) => {
    setCurrentSelectedId(id)
    setExtraSelectedIds([])
  }
  const [editingObjectId, setEditingObjectId] = useState<string | null>(null)
  const [templatesOpen, setTemplatesOpen] = useState(false)
  const [presenting, setPresenting] = useState(false)
  const [presentIndex, setPresentIndex] = useState(0)
  const [animationElapsed, setAnimationElapsed] = useState(0)
  const [rightTab, setRightTab] = useState<'design' | 'animate' | 'transition'>('design')
  const [savedMessage, setSavedMessage] = useState('')
  const [projectName, setProjectName] = useState(() => localStorage.getItem('sunum-studyo-name') ?? '2026 Ürün Sunumu')
  const [, setHistoryRevision] = useState(0)
  const dragId = useRef<string | null>(null)
  const importFileRef = useRef<HTMLInputElement>(null)
  const templatesButtonRef = useRef<HTMLButtonElement>(null)
  const slidesRef = useRef(slides)
  const history = useRef({ past: [] as Slide[][], future: [] as Slide[][] })
  const interaction = useRef<ObjectInteraction | null>(null)
  slidesRef.current = slides

  const activeSlide = slides.find((slide) => slide.id === activeSlideId) ?? slides[0]
  const selected = activeSlide.objects.find((object) => object.id === selectedId) ?? null
  const selectedIds = selected ? [selected.id, ...extraSelectedIds.filter((id) => activeSlide.objects.some((object) => object.id === id && id !== selected.id))] : []
  const selectedObjects = activeSlide.objects.filter((object) => selectedIds.includes(object.id))
  const editingObject = activeSlide.objects.find((object) => object.id === editingObjectId) ?? null
  const availableAnimations = selected
    ? selected.kind === 'chart' ? listChartAnimations(selected.chartType ?? 'column') : listAnimations(selected.kind === 'group' ? 'shape' : selected.kind)
    : []

  const applySlides = (update: (current: Slide[]) => Slide[]) => {
    const current = slidesRef.current
    const next = update(current)
    if (next === current) return
    history.current.past.push(current)
    if (history.current.past.length > 100) history.current.past.shift()
    history.current.future = []
    slidesRef.current = next
    setSlides(next)
    setHistoryRevision((revision) => revision + 1)
  }

  const undo = () => {
    const previous = history.current.past.pop()
    if (!previous) return
    history.current.future.push(slidesRef.current)
    slidesRef.current = previous
    setSlides(previous)
    setHistoryRevision((revision) => revision + 1)
  }

  const redo = () => {
    const next = history.current.future.pop()
    if (!next) return
    history.current.past.push(slidesRef.current)
    slidesRef.current = next
    setSlides(next)
    setHistoryRevision((revision) => revision + 1)
  }

  const updateInteraction = (event: PointerEvent) => {
    const current = interaction.current
    if (!current) return
    const deltaX = (event.clientX - current.startX) * 1280 / current.canvasWidth
    const deltaY = (event.clientY - current.startY) * 720 / current.canvasHeight
    if (Math.abs(deltaX) > 0.1 || Math.abs(deltaY) > 0.1) current.moved = true
    const width = current.mode === 'resize'
      ? clamp(current.object.width + deltaX, 40, 1280 - current.object.x)
      : current.object.width
    const height = current.mode === 'resize'
      ? clamp(current.object.height + deltaY, 32, 720 - current.object.y)
      : current.object.height
    const x = current.mode === 'move'
      ? clamp(current.object.x + deltaX, 0, 1280 - width)
      : current.object.x
    const y = current.mode === 'move'
      ? clamp(current.object.y + deltaY, 0, 720 - height)
      : current.object.y
    const next = slidesRef.current.map((slide) => slide.id === current.slideId
      ? { ...slide, objects: slide.objects.map((object) => object.id === current.objectId ? { ...object, x, y, width, height } : object) }
      : slide)
    slidesRef.current = next
    setSlides(next)
  }

  const finishInteraction = () => {
    const current = interaction.current
    if (!current) return
    if (current.moved) {
      history.current.past.push(current.initialSlides)
      if (history.current.past.length > 100) history.current.past.shift()
      history.current.future = []
      setHistoryRevision((revision) => revision + 1)
    }
    interaction.current = null
  }

  useEffect(() => {
    window.addEventListener('pointermove', updateInteraction)
    window.addEventListener('pointerup', finishInteraction)
    window.addEventListener('pointercancel', finishInteraction)
    return () => {
      window.removeEventListener('pointermove', updateInteraction)
      window.removeEventListener('pointerup', finishInteraction)
      window.removeEventListener('pointercancel', finishInteraction)
    }
  }, [])

  useEffect(() => {
    localStorage.setItem('sunum-studyo-project', JSON.stringify(slides))
  }, [slides])

  useEffect(() => {
    localStorage.setItem('sunum-studyo-name', projectName)
  }, [projectName])

  const updateSlide = (patch: Partial<Slide>) => {
    applySlides((current) => current.map((slide) => slide.id === activeSlide.id ? { ...slide, ...patch } : slide))
  }

  const updateObject = (patch: Partial<SlideObject>) => {
    if (!selected) return
    const geometryPatch: Partial<SlideObject> = {}
    if (patch.x !== undefined) geometryPatch.x = patch.x
    if (patch.y !== undefined) geometryPatch.y = patch.y
    if (patch.width !== undefined) geometryPatch.width = patch.width
    if (patch.height !== undefined) geometryPatch.height = patch.height
    const hasGeometryPatch = Object.keys(geometryPatch).length > 0
    const geometry = hasGeometryPatch ? constrainGeometry(selected, geometryPatch) : {}
    applySlides((current) => current.map((slide) => slide.id === activeSlide.id
      ? { ...slide, objects: slide.objects.map((object) => object.id === selected.id
        ? { ...object, ...patch, ...geometry }
        : object) }
      : slide))
  }

  const updateObjectText = (objectId: string, text: string) => {
    applySlides((current) => current.map((slide) => slide.id === activeSlide.id
      ? { ...slide, objects: slide.objects.map((object) => object.id === objectId ? { ...object, text } : object) }
      : slide))
  }

  const deleteSelectedObject = () => {
    if (!selected) return
    const selectedIndex = activeSlide.objects.findIndex((object) => object.id === selected.id)
    const remaining = activeSlide.objects.filter((object) => !selectedIds.includes(object.id))
    applySlides((current) => current.map((slide) => slide.id === activeSlide.id
      ? { ...slide, objects: slide.objects.filter((object) => !selectedIds.includes(object.id)) }
      : slide))
    setSelectedId(remaining[Math.min(selectedIndex, remaining.length - 1)]?.id ?? null)
  }

  const selectObject = (id: string, event: React.MouseEvent<HTMLElement>) => {
    if (!event.shiftKey && !event.ctrlKey && !event.metaKey) {
      setSelectedId(id)
      return
    }
    const next = selectedIds.includes(id) ? selectedIds.filter((item) => item !== id) : [...selectedIds, id]
    setCurrentSelectedId(next[0] ?? null)
    setExtraSelectedIds(next.slice(1))
  }

  const groupSelectedObjects = () => {
    if (selectedObjects.length < 2 || selectedObjects.some((object) => object.kind === 'group')) return
    const x = Math.min(...selectedObjects.map((object) => object.x))
    const y = Math.min(...selectedObjects.map((object) => object.y))
    const width = Math.max(...selectedObjects.map((object) => object.x + object.width)) - x
    const height = Math.max(...selectedObjects.map((object) => object.y + object.height)) - y
    const group: SlideObject = {
      id: uid(), kind: 'group', x, y, width, height, groupWidth: width, groupHeight: height,
      text: '', color: '#172033', background: 'transparent', fontSize: 18, animation: 'shape-fade-scale',
      children: selectedObjects.map((object) => ({ ...object, x: object.x - x, y: object.y - y })),
    }
    const lastIndex = activeSlide.objects.findLastIndex((object) => selectedIds.includes(object.id))
    applySlides((current) => current.map((slide) => slide.id === activeSlide.id
      ? { ...slide, objects: slide.objects.flatMap((object, index) => index === lastIndex ? [group] : selectedIds.includes(object.id) ? [] : [object]) }
      : slide))
    setSelectedId(group.id)
  }

  const ungroupSelectedObject = () => {
    if (!selected || selected.kind !== 'group' || !selected.children) return
    const children = selected.children.map((child) => ({ ...child, x: child.x + selected.x, y: child.y + selected.y }))
    applySlides((current) => current.map((slide) => slide.id === activeSlide.id
      ? { ...slide, objects: slide.objects.flatMap((object) => object.id === selected.id ? children : [object]) }
      : slide))
    setCurrentSelectedId(children[0].id)
    setExtraSelectedIds(children.slice(1).map((child) => child.id))
  }

  const closeObjectEditor = useCallback(() => setEditingObjectId(null), [])

  useEffect(() => {
    setEditingObjectId(null)
  }, [activeSlideId])

  const addSlide = () => {
    const slide: Slide = {
      id: uid(),
      title: `Slayt ${slides.length + 1}`,
      background: '#ffffff',
      notes: '',
      objects: [{ id: uid(), kind: 'text', x: 120, y: 110, width: 780, height: 90, text: 'Yeni başlık', color: '#172033', background: 'transparent', animation: 'fade', fontSize: 48 }],
    }
    applySlides((current) => [...current, slide])
    setActiveSlideId(slide.id)
    setSelectedId(slide.objects[0].id)
  }

  const duplicateSlide = (slide: Slide) => {
    const copy: Slide = {
      ...slide,
      id: uid(),
      title: `${slide.title} kopyası`,
      objects: slide.objects.map((object) => ({ ...object, id: uid(), children: object.children?.map((child) => ({ ...child, id: uid() })) })),
    }
    const index = slides.findIndex((item) => item.id === slide.id)
    const next = [...slides]
    next.splice(index + 1, 0, copy)
    applySlides(() => next)
    setActiveSlideId(copy.id)
  }

  const deleteSlide = (slide: Slide) => {
    if (slides.length === 1) return
    const index = slides.findIndex((item) => item.id === slide.id)
    const next = slides.filter((item) => item.id !== slide.id)
    applySlides(() => next)
    if (slide.id !== activeSlide.id) return
    const nextIndex = Math.max(0, index - 1)
    setActiveSlideId(next[nextIndex].id)
    setSelectedId(next[nextIndex].objects[0]?.id ?? null)
  }

  const addObject = (kind: Exclude<ObjectKind, 'group'>, shapeType?: ShapeType) => {
    const templates: Record<Exclude<ObjectKind, 'group'>, SlideObject> = {
      text: { id: uid(), kind, x: 180, y: 180, width: 600, height: 80, text: 'Metin ekleyin', color: '#172033', background: 'transparent', animation: 'text-progressive', fontSize: 34 },
      shape: { id: uid(), kind, x: 250, y: 180, width: 260, height: 160, text: 'Yeni kutu', color: '#172033', background: '#edf1ff', animation: 'shape-pop', fontSize: 22 },
      table: { id: uid(), kind, x: 140, y: 160, width: 680, height: 260, text: 'Ürün|Hedef|Durum\nİlk sürüm|100|Hazır\nYeni özellik|80|Devam ediyor', color: '#172033', background: '#ffffff', animation: 'table-rows', fontSize: 18, tableStyle: 'striped', title: 'Tablo başlığı' },
      chart: { id: uid(), kind, x: 140, y: 160, width: 680, height: 280, text: 'Ocak:30;Şubat:48;Mart:62;Nisan:76', color: '#5b5ce2', background: '#ffffff', animation: 'chart-rise-sequence', fontSize: 18, chartType: 'column', title: 'Grafik başlığı' },
    }
    const object = kind === 'shape' && shapeType === 'icon'
      ? { ...templates.shape, shapeType, iconName: 'star' as const, text: '', background: 'transparent', width: 140, height: 140 }
      : templates[kind]
    applySlides((current) => current.map((slide) => slide.id === activeSlide.id ? { ...slide, objects: [...slide.objects, object] } : slide))
    setSelectedId(object.id)
  }

  const moveSlide = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= slides.length) return
    const next = [...slides]
    const [moved] = next.splice(fromIndex, 1)
    next.splice(toIndex, 0, moved)
    applySlides(() => next)
  }

  const startPresentation = () => {
    const index = slides.findIndex((slide) => slide.id === activeSlide.id)
    setPresentIndex(index >= 0 ? index : 0)
    setPresenting(true)
  }

  const startObjectInteraction = (object: SlideObject, mode: ObjectInteraction['mode'], event: React.PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return
    if (event.shiftKey || event.ctrlKey || event.metaKey) {
      event.stopPropagation()
      return
    }
    const canvas = event.currentTarget.closest('.slide-canvas')
    if (!(canvas instanceof HTMLElement)) return
    event.preventDefault()
    event.stopPropagation()
    setSelectedId(object.id)
    interaction.current = {
      slideId: activeSlide.id,
      objectId: object.id,
      mode,
      startX: event.clientX,
      startY: event.clientY,
      canvasWidth: canvas.getBoundingClientRect().width,
      canvasHeight: canvas.getBoundingClientRect().height,
      object: { x: object.x, y: object.y, width: object.width, height: object.height },
      initialSlides: slidesRef.current,
      moved: false,
    }
  }

  const startObjectEditor = (object: SlideObject, event: React.MouseEvent<HTMLElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setSelectedId(object.id)
    setEditingObjectId(object.id)
  }

  useEffect(() => {
    if (!presenting) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPresenting(false)
      if (event.key === 'ArrowRight' || event.key === 'PageDown' || event.key === ' ') setPresentIndex((value) => Math.min(slides.length - 1, value + 1))
      if (event.key === 'ArrowLeft' || event.key === 'PageUp') setPresentIndex((value) => Math.max(0, value - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [presenting, slides.length])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Delete' && event.key !== 'Backspace') return
      if (presenting || editingObjectId || templatesOpen || !selected) return
      const target = event.target
      if (target instanceof HTMLElement && (
        target.isContentEditable
        || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
        || target.closest('[role="dialog"]')
      )) return
      event.preventDefault()
      deleteSelectedObject()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [presenting, editingObjectId, templatesOpen, selected, extraSelectedIds])

  useEffect(() => {
    if (!presenting) return
    const slide = slides[presentIndex]
    if (!slide) return
    const animations = slide.objects
      .map((object) => getObjectAnimation(object.kind, object.animation))
      .filter((animation) => animation !== undefined)
    const longestDuration = Math.max(0.3, ...animations.map((animation) => animation.duration.default))
    const staggerDelay = Math.min(0.3, longestDuration * 0.18)
    const totalDuration = longestDuration + staggerDelay * Math.max(0, slide.objects.length - 1)
    let startTime: number | null = null
    let frame = 0
    setAnimationElapsed(0)
    const step = (time: number) => {
      startTime ??= time
      const elapsed = Math.min(totalDuration, (time - startTime) / 1000)
      setAnimationElapsed(elapsed)
      if (elapsed < totalDuration) frame = window.requestAnimationFrame(step)
    }
    frame = window.requestAnimationFrame(step)
    return () => window.cancelAnimationFrame(frame)
  }, [presenting, presentIndex, slides])

  const exportHtml = () => {
    const playbackData = slides.map((slide) => slide.objects.map((object) => {
      const animation = getObjectAnimation(object.kind, object.animation)
      const values = object.kind === 'chart'
        ? parseChartDraft(object.text).map((point) => {
            const value = Number(point.value)
            return Number.isFinite(value) && value >= 0 ? value : 0
          })
        : []
      return animation
        ? {
            id: animation.id,
            duration: animation.duration.default,
            frames: Array.from({ length: 31 }, (_, index) => animation.evaluate(index / 30)),
            barFrames: object.kind === 'chart' && object.chartType === 'bar' && animation.id.startsWith('chart-hbar-')
              ? values.map((_, barIndex) => Array.from({ length: 31 }, (_, frame) => chartBarProgress(animation.id, frame / 30, barIndex, values.length)))
              : undefined,
            pieFrames: object.kind === 'chart' && (object.chartType === 'pie' || object.chartType === 'donut') && animation.id.startsWith('chart-pie-')
              ? Array.from({ length: 31 }, (_, frame) => pieGradient(values, object.color, frame / 30, animation.id))
              : undefined,
          }
        : null
    }))
    const playbackJson = JSON.stringify(playbackData).replace(/</g, '\\u003c')
    const transitionStyles = `<style>
      ${dataExportCss}
      @keyframes exportedFade{from{opacity:0}to{opacity:1}}
      @keyframes exportedFromLeft{from{opacity:0;clip-path:inset(0 0 0 100%)}to{opacity:1;clip-path:inset(0)}}
      @keyframes exportedFromRight{from{opacity:0;clip-path:inset(0 100% 0 0)}to{opacity:1;clip-path:inset(0)}}
      @keyframes exportedZoom{from{opacity:0;clip-path:inset(8% 8% 8% 8%)}to{opacity:1;clip-path:inset(0)}}
      @keyframes exportedFromLeftReduced{from{opacity:0;clip-path:inset(0 0 0 18%)}to{opacity:1;clip-path:inset(0)}}
      @keyframes exportedFromRightReduced{from{opacity:0;clip-path:inset(0 18% 0 0)}to{opacity:1;clip-path:inset(0)}}
      @keyframes exportedZoomReduced{from{opacity:0;clip-path:inset(2% 2% 2% 2%)}to{opacity:1;clip-path:inset(0)}}
      .slide.active[data-transition="fade"]{animation:exportedFade var(--slide-transition-duration,1.2s) ease both}
      .slide.active[data-transition="slide-left"]{animation:exportedFromLeft var(--slide-transition-duration,1.2s) ease both}
      .slide.active[data-transition="slide-right"]{animation:exportedFromRight var(--slide-transition-duration,1.2s) ease both}
      .slide.active[data-transition="zoom"]{animation:exportedZoom var(--slide-transition-duration,1.2s) ease both}
      @media(prefers-reduced-motion:reduce){
        .slide.active[data-transition="slide-left"]{animation:exportedFromLeftReduced var(--slide-transition-duration,1.2s) ease both}
        .slide.active[data-transition="slide-right"]{animation:exportedFromRightReduced var(--slide-transition-duration,1.2s) ease both}
        .slide.active[data-transition="zoom"]{animation:exportedZoomReduced var(--slide-transition-duration,1.2s) ease both}
      }
    </style>`
    const slideMarkup = transitionStyles + slides.map((slide) => {
      const objects = slide.objects.map((object, objectIndex) => renderExportObject(object, objectIndex)).join('')
      const transitionDuration = getSlideTransitionDuration(slide)
      return `<section class="slide" data-transition="${slide.transition ?? 'none'}" style="--slide-transition-duration:${transitionDuration}s;background:${safeCssBackground(slide.background)}">${objects}</section>`
    }).join('')

    const html = `<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(projectName)}</title><style>*{box-sizing:border-box}body{margin:0;background:#111827;font-family:Inter,Segoe UI,sans-serif;overflow:hidden}.slide{display:none;width:1280px;height:720px;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);overflow:hidden}.slide.active{display:block}.object{position:absolute;transform-origin:center}.text{white-space:pre-wrap}.shape{display:flex;align-items:center;justify-content:center;border-radius:16px;text-align:center;white-space:pre-line}.table table{width:100%;height:100%;border-collapse:collapse;background:white}.table th,.table td{border:1px solid #dde3ef;padding:14px;text-align:left}.table th{background:#eef1ff}.chart{padding:28px}.bars{height:100%;display:flex;align-items:flex-end;gap:22px}.bar-wrap{flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center}.bar-wrap b{width:65%;background:linear-gradient(180deg,#7274f4,#4d50d8);border-radius:8px 8px 2px 2px}.bar-wrap span{height:25px;margin-top:8px;color:#64748b;font-size:14px}#nav{position:fixed;z-index:20;right:20px;bottom:20px;color:white;background:#0008;padding:8px 12px;border-radius:20px}</style><div id="slides">${slideMarkup}</div><div id="nav"></div><script>
      const playback=${playbackJson};let i=0,frame=0;
      const s=[...document.querySelectorAll('.slide')],clamp=v=>Math.max(0,Math.min(1,v));
      function visualAt(record,p){
        const n=p*(record.frames.length-1),a=Math.floor(n),b=Math.min(record.frames.length-1,a+1),t=n-a,x=record.frames[a],y=record.frames[b],out={};
        for(const k of new Set([...Object.keys(x),...Object.keys(y)]))out[k]=typeof x[k]==='number'&&typeof y[k]==='number'?x[k]+(y[k]-x[k])*t:(t<.5?x[k]:y[k]);
        return out
      }
      function apply(node,v,chartParts){
        const tr=[];
        if(v.translateX!==undefined)tr.push('translateX('+v.translateX+'px)');
        if(v.translateY!==undefined)tr.push('translateY('+v.translateY+'px)');
        if(v.scale!==undefined)tr.push('scale('+v.scale+')');
        if(v.scaleX!==undefined)tr.push('scaleX('+v.scaleX+')');
        if(v.scaleY!==undefined)tr.push('scaleY('+v.scaleY+')');
        if(v.rotation!==undefined)tr.push('rotate('+v.rotation+'deg)');
        if(v.rotationX!==undefined)tr.push('rotateX('+v.rotationX+'deg)');
        if(v.rotationY!==undefined)tr.push('rotateY('+v.rotationY+'deg)');
        node.style.transform=tr.join(' ')||'';node.style.opacity=v.opacity===undefined?'1':v.opacity;
        const filters=[];
        if(v.blur!==undefined)filters.push('blur('+v.blur+'px)');
        if(v.brightness!==undefined)filters.push('brightness('+v.brightness+')');
        if(v.contrast!==undefined)filters.push('contrast('+v.contrast+')');
        node.style.filter=filters.join(' ');
        node.style.clipPath=v.clip||(!chartParts&&v.revealed!==undefined?'inset(0 '+(100-v.revealed*100)+'% 0 0)':'')
      }
      function sample(frames,p){const n=p*(frames.length-1),a=Math.floor(n),b=Math.min(frames.length-1,a+1);return frames[a]+(frames[b]-frames[a])*(n-a)}
      function play(){
        cancelAnimationFrame(frame);
        const nodes=[...s[i].querySelectorAll('[data-object-index]')],records=playback[i]||[],longest=Math.max(.3,...records.filter(Boolean).map(x=>x.duration)),stagger=Math.min(.3,longest*.18),total=longest+stagger*Math.max(0,nodes.length-1);
        let start=null;
        nodes.forEach((node,index)=>{if(records[index])node.style.opacity='0'});
        function tick(now){
          start=start===null?now:start;const elapsed=Math.min(total,(now-start)/1000);
          nodes.forEach((node,index)=>{
            const record=records[index];if(!record)return;
            const p=clamp((elapsed-index*stagger)/record.duration),v=visualAt(record,p);
            apply(node,v,record.barFrames||record.pieFrames);
            if(record.barFrames)node.querySelectorAll('.chart-horizontal-row').forEach((row,barIndex)=>{
              const bar=row.querySelector('b'),value=row.querySelector('strong'),part=sample(record.barFrames[barIndex],p);
              bar.style.width=(Number(bar.dataset.width)*part)+'%';value.textContent=Math.round(Number(value.dataset.value)*part)
            });
            if(record.pieFrames){
              const pie=node.querySelector('.chart-pie'),segments=node.querySelector('.chart-donut-segments'),value=node.querySelector('.chart-donut-center strong');
              (segments||pie).style.background=record.pieFrames[Math.round(p*(record.pieFrames.length-1))];
              if(value)value.textContent=Math.round(Number(value.dataset.total)*p)
            }
            if(record.id.startsWith('chart-'))node.querySelectorAll('.bar-wrap b').forEach((bar,barIndex)=>{
              let part=p;
              if(record.id==='chart-rise-sequence'||record.id==='chart-column-wave'||record.id==='chart-column-reverse'){
                const count=node.querySelectorAll('.bar-wrap').length,order=record.id==='chart-column-reverse'?count-1-barIndex:barIndex;
                part=clamp(p*(count+1)-order*(record.id==='chart-column-wave'?.55:1))
              }
              bar.style.height=(parseFloat(bar.dataset.height)*part)+'%'
            })
          });
          if(elapsed<total)frame=requestAnimationFrame(tick)
        }
        frame=requestAnimationFrame(tick)
      }
      function resize(){const scale=Math.min(innerWidth/1280,innerHeight/720);s.forEach(x=>x.style.transform='translate(-50%,-50%) scale('+scale+')')}
      function show(n){i=(n+s.length)%s.length;s.forEach((x,j)=>x.classList.toggle('active',j===i));nav.textContent=(i+1)+' / '+s.length;play()}
      addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='PageDown'||e.key===' ')show(i+1);if(e.key==='ArrowLeft'||e.key==='PageUp')show(i-1)});
      addEventListener('resize',resize);resize();show(0)
    </script></html>`
    downloadBlob('sunum.html', new Blob([html], { type: 'text/html;charset=utf-8' }))
  }

  const exportPdf = () => {
    const win = window.open('', '_blank')
    if (!win) return
    const slideMarkup = `<style>${dataExportCss}</style>` + slides.map((slide) => `<section class="slide" style="background:${safeCssBackground(slide.background)}">${slide.objects.map((object) => renderExportObject(object)).join('')}</section>`).join('')
    win.document.write(`<!doctype html><html><head><style>@page{size:16in 9in;margin:0}*{box-sizing:border-box}body{margin:0;font-family:Segoe UI,sans-serif}.slide{width:16in;height:9in;position:relative;page-break-after:always;overflow:hidden}.object{position:absolute}.shape{display:flex;align-items:center;justify-content:center;text-align:center;border-radius:16px}.text{white-space:pre-wrap}.table table{width:100%;height:100%;border-collapse:collapse;background:white}.table th,.table td{border:1px solid #ddd;padding:10px}.table th{background:#eef1ff}.chart-bars{height:100%;display:flex;align-items:flex-end;gap:18px;padding:30px}.chart-bars div{flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end}.chart-bars b{background:#5b5ce2}.chart-bars span{text-align:center;margin-top:5px}</style></head><body>${slideMarkup}</body></html>`)
    win.document.close()
    win.focus()
    win.print()
  }

  const exportProject = () => {
    const presentation: PresentationFile = { version: 1, name: projectName, slides }
    const filename = `${projectName.trim().replace(/[<>:"/\\|?*]+/g, '-').slice(0, 80) || 'sunum'}.json`
    downloadBlob(filename, new Blob([JSON.stringify(presentation, null, 2)], { type: 'application/json' }))
  }

  const importProject = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    try {
      const parsed = parsePresentationFile(JSON.parse(await file.text()))
      applySlides(() => parsed.slides)
      setProjectName(parsed.name)
      setActiveSlideId(parsed.slides[0].id)
      setSelectedId(parsed.slides[0].objects[0]?.id ?? null)
      setSavedMessage('Sunum içe aktarıldı')
      window.setTimeout(() => setSavedMessage(''), 2200)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Sunum dosyası okunamadı.')
    } finally {
      input.value = ''
    }
  }

  const saveProject = () => {
    localStorage.setItem('sunum-studyo-project', JSON.stringify(slides))
    localStorage.setItem('sunum-studyo-name', projectName)
    setSavedMessage('Kaydedildi')
    window.setTimeout(() => setSavedMessage(''), 1800)
  }

  const closeTemplates = useCallback(() => {
    setTemplatesOpen(false)
    templatesButtonRef.current?.focus()
  }, [])

  const openTemplate = (presentation: PresentationFile) => {
    if (!window.confirm('Şablonu açmak mevcut sunumunuzun yerini alır ve geri alınamaz. Saklamak istiyorsanız önce JSON olarak indirin. Devam edilsin mi?')) return
    try {
      const parsed = parsePresentationFile(presentation)
      slidesRef.current = parsed.slides
      history.current = { past: [], future: [] }
      setSlides(parsed.slides)
      setHistoryRevision((revision) => revision + 1)
      setProjectName(parsed.name)
      setActiveSlideId(parsed.slides[0].id)
      setSelectedId(parsed.slides[0].objects[0]?.id ?? null)
      setEditingObjectId(null)
      setRightTab('design')
      closeTemplates()
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Şablon açılamadı.')
    }
  }

  if (presenting) {
    const slide = slides[presentIndex]
    return (
      <div className="presenter" onClick={() => setPresentIndex((value) => Math.min(slides.length - 1, value + 1))}>
        <button className="presenter-close" onClick={(event) => { event.stopPropagation(); setPresenting(false) }}>×</button>
        <div
          key={slide.id}
          className={`presenter-slide transition-${slide.transition ?? 'none'}`}
          style={{ '--slide-transition-duration': `${getSlideTransitionDuration(slide)}s` } as React.CSSProperties}
        >
          <SlideCanvas slide={slide} animate animationElapsed={animationElapsed} />
        </div>
        <div className="presenter-counter">{presentIndex + 1} / {slides.length}</div>
      </div>
    )
  }

  return (
    <div className="studio">
      <header className="topbar">
        <div className="brand"><span className="brand-mark">S</span><span>Sunum Stüdyo</span></div>
        <div className="document-name"><input aria-label="Sunum adı" value={projectName} onChange={(event) => setProjectName(event.target.value)} /><span className="save-dot" /></div>
        <div className="top-actions">
          <button className="icon-button" title="Geri al" disabled={history.current.past.length === 0} onClick={undo}><Icon name="undo" /></button>
          <button className="icon-button" title="Yinele" disabled={history.current.future.length === 0} onClick={redo}><Icon name="redo" /></button>
          <button className="text-button" onClick={saveProject}>Kaydet</button>
          {savedMessage && <span className="saved-message">{savedMessage}</span>}
          <input ref={importFileRef} className="visually-hidden" type="file" accept=".json,application/json" onChange={importProject} />
          <button className="text-button" onClick={() => importFileRef.current?.click()}>JSON Aç</button>
          <button className="text-button" onClick={exportProject}>JSON İndir</button>
          <button className="export-button" onClick={exportPdf}><Icon name="download" /> PDF</button>
          <button className="export-button primary" onClick={exportHtml}><Icon name="download" /> HTML</button>
          <button className="present-button" onClick={startPresentation}><Icon name="play" /> Sunumu Başlat</button>
        </div>
      </header>

      <div className="workspace">
        <aside className="left-panel">
          <div className="panel-heading">
            <span>Slaytlar</span>
            <div className="panel-heading-actions">
              <button ref={templatesButtonRef} className="template-gallery-button" onClick={() => setTemplatesOpen(true)}>Şablonlar</button>
              <button className="icon-button small" onClick={addSlide} title="Slayt ekle"><Icon name="plus" /></button>
            </div>
          </div>
          <div className="slide-list">
            {slides.map((slide, index) => (
              <div
                key={slide.id}
                className={`slide-item ${slide.id === activeSlide.id ? 'active' : ''}`}
                draggable
                onDragStart={() => { dragId.current = slide.id }}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => {
                  if (!dragId.current) return
                  const from = slides.findIndex((item) => item.id === dragId.current)
                  moveSlide(from, index)
                  dragId.current = null
                }}
                onClick={() => { setActiveSlideId(slide.id); setSelectedId(slide.objects[0]?.id ?? null) }}
              >
                <span className="slide-number">{index + 1}</span>
                <SlideThumbnail slide={slide} />
                <div className="slide-actions">
                  <button
                    className="slide-action-button"
                    onClick={(event) => { event.stopPropagation(); duplicateSlide(slide) }}
                    title="Slaytı çoğalt"
                    aria-label={`${index + 1}. slaytı çoğalt`}
                  >
                    <Icon name="duplicate" size={15} />
                  </button>
                  <button
                    className="slide-action-button delete"
                    onClick={(event) => { event.stopPropagation(); deleteSlide(slide) }}
                    title="Slaytı sil"
                    aria-label={`${index + 1}. slaytı sil`}
                    disabled={slides.length === 1}
                  >
                    <Icon name="trash" size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </aside>

        <main className="main-area">
          <div className="insert-toolbar">
            <button onClick={() => addObject('text')}><Icon name="text" /><span>Metin</span></button>
            <button onClick={() => addObject('shape')}><Icon name="shape" /><span>Şekil</span></button>
            <button onClick={() => addObject('shape', 'icon')}><Icon name="star" /><span>İkon</span></button>
            <button onClick={() => addObject('table')}><Icon name="table" /><span>Tablo</span></button>
            <button onClick={() => addObject('chart')}><Icon name="chart" /><span>Grafik</span></button>
            <span className="toolbar-divider" />
            <button onClick={groupSelectedObjects} disabled={selectedObjects.length < 2 || selectedObjects.some((object) => object.kind === 'group')} title="Birden fazla nesneyi Shift veya Ctrl ile seçin">Grupla</button>
            <button onClick={ungroupSelectedObject} disabled={selectedObjects.length !== 1 || selected?.kind !== 'group'}>Grubu çöz</button>
          </div>
          <div className="canvas-wrap">
            <div className="canvas-shell">
              <SlideCanvas
                slide={activeSlide}
                selectedIds={selectedIds}
                onSelect={selectObject}
                onObjectPointerDown={startObjectInteraction}
                onObjectDoubleClick={startObjectEditor}
              />
            </div>
          </div>
          <div className="bottom-status">
            <span>{slides.findIndex((slide) => slide.id === activeSlide.id) + 1} / {slides.length}</span>
            <div className="slide-controls">
              <button onClick={() => { const i = slides.findIndex((slide) => slide.id === activeSlide.id); if (i > 0) { setActiveSlideId(slides[i - 1].id); setSelectedId(slides[i - 1].objects[0]?.id ?? null) } }}><Icon name="left" /></button>
              <button onClick={() => { const i = slides.findIndex((slide) => slide.id === activeSlide.id); if (i < slides.length - 1) { setActiveSlideId(slides[i + 1].id); setSelectedId(slides[i + 1].objects[0]?.id ?? null) } }}><Icon name="right" /></button>
            </div>
            <button className="notes-button">Sunucu notları</button>
          </div>
        </main>

        <aside className="right-panel">
          <div className="right-tabs">
            <button className={rightTab === 'design' ? 'active' : ''} onClick={() => setRightTab('design')}>Tasarım</button>
            <button className={rightTab === 'animate' ? 'active' : ''} onClick={() => setRightTab('animate')}>Animasyon</button>
            <button className={rightTab === 'transition' ? 'active' : ''} onClick={() => setRightTab('transition')}>Geçiş</button>
          </div>
          {rightTab === 'design' ? (
            <div className="properties">
              <section>
                <h3>Slayt</h3>
                <label>Ad<input value={activeSlide.title} onChange={(event) => updateSlide({ title: event.target.value })} /></label>
                <label>Arka plan
                  <div className="color-row"><input type="color" value={activeSlide.background.startsWith('#') ? activeSlide.background : '#edf3ff'} onChange={(event) => updateSlide({ background: event.target.value })} /><span>{activeSlide.background.startsWith('#') ? activeSlide.background : 'Gradyan'}</span></div>
                </label>
              </section>
              {selectedObjects.length > 1 ? (
                <section><h3>{selectedObjects.length} nesne seçildi</h3><p>Nesneleri gruplamak için araç çubuğundaki Grupla düğmesini kullanın.</p></section>
              ) : selected ? (
                <section>
                  <div className="object-section-heading">
                    <h3>Nesne</h3>
                    <button className="delete-object-button" onClick={deleteSelectedObject}><Icon name="trash" size={14} /> Nesneyi sil</button>
                  </div>
                  {selected.kind === 'shape' && (
                    <>
                      <label>Şekil türü
                        <select value={selected.shapeType ?? 'rounded'} onChange={(event) => {
                          if (isShapeType(event.target.value)) updateObject({ shapeType: event.target.value })
                        }}>
                          {shapeOptions.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
                        </select>
                      </label>
                      {selected.shapeType === 'icon' && (
                        <div className="shape-icon-picker" role="group" aria-label="İkon seçimi">
                          {iconOptions.map((icon) => (
                            <button key={icon.id} type="button" className={(selected.iconName ?? 'star') === icon.id ? 'active' : ''} aria-label={icon.name} aria-pressed={(selected.iconName ?? 'star') === icon.id} title={icon.name} onClick={() => updateObject({ iconName: icon.id })}>
                              <span className="shape-icon-preview"><ShapeGraphic type="icon" icon={icon.id} fill="transparent" color="#4c50ce" /></span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                  {(selected.kind === 'text' || (selected.kind === 'shape' && selected.shapeType !== 'icon')) && (
                    <label>{selected.kind === 'text' ? 'Metin' : 'İçerik'}<textarea rows={4} value={selected.text} onChange={(event) => updateObject({ text: event.target.value })} /></label>
                  )}
                  {(selected.kind === 'table' || selected.kind === 'chart') && (
                    <>
                      <label>{selected.kind === 'table' ? 'Tablo başlığı' : 'Grafik başlığı'}
                        <input value={selected.title ?? ''} onChange={(event) => updateObject({ title: event.target.value })} />
                      </label>
                      <div className="data-editor-shortcut">
                        <span>{selected.kind === 'table'
                          ? `${parseTableDraft(selected.text).rows.length} veri satırı · ${parseTableDraft(selected.text).headers.length} sütun`
                          : `${parseChartDraft(selected.text).length} veri noktası`}</span>
                        <button onClick={() => setEditingObjectId(selected.id)}>Verileri düzenle</button>
                      </div>
                    </>
                  )}
                  {selected.kind === 'chart' && (
                    <label>Grafik türü
                      <div className="chart-type-grid">
                        {chartTypes.map((type) => (
                          <button
                            key={type.id}
                            type="button"
                            className={(selected.chartType ?? 'column') === type.id ? 'active' : ''}
                            onClick={() => {
                              const firstAnimation = listChartAnimations(type.id)[0]?.id ?? 'none'
                              updateObject({ chartType: type.id, animation: firstAnimation })
                            }}
                          >{type.name}</button>
                        ))}
                      </div>
                    </label>
                  )}
                  {selected.kind === 'table' && (
                    <label>Tablo görünümü
                      <div className="table-style-grid">
                        {tableStyles.map((style) => (
                          <button
                            key={style.id}
                            type="button"
                            className={(selected.tableStyle ?? 'standard') === style.id ? 'active' : ''}
                            onClick={() => updateObject({ tableStyle: style.id })}
                          >{style.name}</button>
                        ))}
                      </div>
                    </label>
                  )}
                  {(selected.kind === 'table' || selected.kind === 'chart') && (
                    <>
                      <h3>Başlık biçimi</h3>
                      <label>Başlık hizalama
                        <select value={selected.titleAlign ?? 'left'} onChange={(event) => {
                          const value = event.target.value
                          if (value === 'left' || value === 'center' || value === 'right') updateObject({ titleAlign: value })
                        }}>
                          <option value="left">Sol</option>
                          <option value="center">Orta</option>
                          <option value="right">Sağ</option>
                        </select>
                      </label>
                      <label>Başlık yazı tipi
                        <select value={selected.titleFont ?? 'Varsayılan'} onChange={(event) => {
                          const font = titleFonts.find((item) => item === event.target.value)
                          if (font) updateObject({ titleFont: font })
                        }}>
                          {titleFonts.map((font) => <option key={font} value={font}>{font}</option>)}
                        </select>
                      </label>
                      <label>Başlık punto
                        <input type="range" min="10" max="48" value={selected.titleFontSize ?? 16} onChange={(event) => updateObject({ titleFontSize: Number(event.target.value) })} />
                        <span className="range-value">{selected.titleFontSize ?? 16} px</span>
                      </label>
                      <label className="checkbox-row"><input type="checkbox" checked={selected.titleBold ?? true} onChange={(event) => updateObject({ titleBold: event.target.checked })} />Kalın başlık</label>
                      <label className="checkbox-row"><input type="checkbox" checked={selected.titleItalic ?? false} onChange={(event) => updateObject({ titleItalic: event.target.checked })} />İtalik başlık</label>
                      <label>Başlık rengi
                        <div className="color-row"><input type="color" value={selected.titleColor ?? '#172033'} onChange={(event) => updateObject({ titleColor: event.target.value })} /><span>{selected.titleColor ?? '#172033'}</span></div>
                      </label>
                      <h3>Görünüm</h3>
                      <label className="checkbox-row"><input type="checkbox" checked={selected.transparent ?? false} onChange={(event) => updateObject({ transparent: event.target.checked })} />Şeffaf arka plan</label>
                      {!selected.transparent && <label>Nesne arka plan rengi
                        <div className="color-row"><input type="color" value={/^#[0-9a-f]{6}$/i.test(selected.background) ? selected.background : '#ffffff'} onChange={(event) => updateObject({ background: event.target.value })} /><span>{selected.background}</span></div>
                      </label>}
                      <label>Kenarlık kalınlığı
                        <input type="range" min="0" max="10" value={selected.borderWidth ?? 0} onChange={(event) => updateObject({ borderWidth: Number(event.target.value) })} />
                        <span className="range-value">{selected.borderWidth ?? 0} px</span>
                      </label>
                      {(selected.borderWidth ?? 0) > 0 && <label>Kenarlık rengi
                        <div className="color-row"><input type="color" value={selected.borderColor ?? '#64748b'} onChange={(event) => updateObject({ borderColor: event.target.value })} /><span>{selected.borderColor ?? '#64748b'}</span></div>
                      </label>}
                      <label>Köşe yuvarlaklığı
                        <input type="range" min="0" max="80" value={selected.cornerRadius ?? 0} onChange={(event) => updateObject({ cornerRadius: Number(event.target.value) })} />
                        <span className="range-value">{selected.cornerRadius ?? 0} px</span>
                      </label>
                    </>
                  )}
                  {selected.kind === 'chart' && (
                    <>
                      <h3>Grafik ölçüleri</h3>
                      {(selected.chartType ?? 'column') === 'column' && <label>Sütun genişliği
                        <input type="range" min="10" max="100" value={selected.barWidth ?? 70} onChange={(event) => updateObject({ barWidth: Number(event.target.value) })} />
                        <span className="range-value">%{selected.barWidth ?? 70}</span>
                      </label>}
                      {selected.chartType === 'bar' && <label>Çubuk kalınlığı
                        <input type="range" min="4" max="36" value={selected.barThickness ?? 16} onChange={(event) => updateObject({ barThickness: Number(event.target.value) })} />
                        <span className="range-value">{selected.barThickness ?? 16} px</span>
                      </label>}
                      {(selected.chartType === 'line' || selected.chartType === 'area') && <label>Çizgi kalınlığı
                        <input type="range" min="1" max="12" value={selected.lineWidth ?? 5} onChange={(event) => updateObject({ lineWidth: Number(event.target.value) })} />
                        <span className="range-value">{selected.lineWidth ?? 5} px</span>
                      </label>}
                      {(selected.chartType === 'pie' || selected.chartType === 'donut') && <>
                        <label>Pasta boyutu
                          <input type="range" min="30" max="100" value={selected.pieSize ?? 72} onChange={(event) => updateObject({ pieSize: Number(event.target.value) })} />
                          <span className="range-value">%{selected.pieSize ?? 72}</span>
                        </label>
                        <label>Bilgi kutusu genişliği
                          <input type="range" min="15" max="60" value={selected.legendWidth ?? 40} onChange={(event) => updateObject({ legendWidth: Number(event.target.value) })} />
                          <span className="range-value">%{selected.legendWidth ?? 40}</span>
                        </label>
                      </>}
                    </>
                  )}
                  {(selected.kind === 'text' || selected.kind === 'shape') && (
                    <>
                      {selected.shapeType !== 'icon' && <label>Yazı boyutu<input type="range" min="12" max="72" value={selected.fontSize} onChange={(event) => updateObject({ fontSize: Number(event.target.value) })} /><span className="range-value">{selected.fontSize} px</span></label>}
                      <label>{selected.kind === 'shape' && selected.shapeType === 'icon' ? 'İkon rengi' : 'Metin rengi'}<div className="color-row"><input type="color" aria-label={selected.kind === 'shape' && selected.shapeType === 'icon' ? 'İkon rengi' : 'Metin rengi'} value={/^#[0-9a-f]{6}$/i.test(selected.color) ? selected.color : '#172033'} onChange={(event) => updateObject({ color: event.target.value })} /><span>{selected.color}</span></div></label>
                    </>
                  )}
                  {selected.kind === 'shape' && selected.shapeType !== 'icon' && (
                    <>
                      <label className="checkbox-row"><input type="checkbox" checked={selected.transparent ?? false} onChange={(event) => updateObject({ transparent: event.target.checked })} />Şeffaf dolgu</label>
                      {!selected.transparent && <label>Dolu renk<div className="color-row"><input type="color" value={/^#[0-9a-f]{6}$/i.test(selected.background) ? selected.background : '#edf1ff'} onChange={(event) => updateObject({ background: event.target.value })} /><span>{selected.background}</span></div></label>}
                      <label>Şekil kenarlığı<input type="range" min="0" max="10" value={selected.borderWidth ?? 0} onChange={(event) => updateObject({ borderWidth: Number(event.target.value) })} /><span className="range-value">{selected.borderWidth ?? 0} px</span></label>
                      {(selected.borderWidth ?? 0) > 0 && <label>Şekil kenarlık rengi<div className="color-row"><input type="color" aria-label="Şekil kenarlık rengi" value={selected.borderColor ?? '#64748b'} onChange={(event) => updateObject({ borderColor: event.target.value })} /><span>{selected.borderColor ?? '#64748b'}</span></div></label>}
                    </>
                  )}
                  <div className="position-grid">
                    <label>X<input type="number" value={selected.x} onChange={(event) => updateObject({ x: Number(event.target.value) })} /></label>
                    <label>Y<input type="number" value={selected.y} onChange={(event) => updateObject({ y: Number(event.target.value) })} /></label>
                    <label>G<input type="number" disabled={selected.kind === 'group'} value={selected.width} onChange={(event) => updateObject({ width: Number(event.target.value) })} /></label>
                    <label>Yük<input type="number" disabled={selected.kind === 'group'} value={selected.height} onChange={(event) => updateObject({ height: Number(event.target.value) })} /></label>
                  </div>
                </section>
              ) : <div className="empty-selection">Bir nesne seçin</div>}
              <section>
                <h3>Sunucu notları</h3>
                <textarea className="notes-area" value={activeSlide.notes} onChange={(event) => updateSlide({ notes: event.target.value })} placeholder="Bu slayt için notlar..." />
              </section>
            </div>
          ) : rightTab === 'animate' ? (
            <div className="properties">
              <section>
                <h3>Giriş animasyonu</h3>
                {selected && selectedObjects.length === 1 ? (
                  <div className="animation-grid">
                    <button className={selected.animation === 'none' ? 'active' : ''} onClick={() => updateObject({ animation: 'none' })}>
                      <span className="motion-preview"><span>—</span></span>
                      <span>Animasyon yok</span>
                    </button>
                    {availableAnimations.map((animation) => (
                      <button key={animation.id} title={animation.description} className={selected.animation === animation.id ? 'active' : ''} onClick={() => updateObject({ animation: animation.id })}>
                        <span className="motion-preview"><span>{animation.preview}</span></span>
                        <span>{animation.name}</span>
                      </button>
                    ))}
                  </div>
                ) : <div className="empty-selection">Animasyon eklemek için bir nesne seçin</div>}
              </section>
            </div>
          ) : (
            <div className="properties">
              <section>
                <h3>Slayt geçişi</h3>
                <p className="transition-help">Bu slayt açılırken kullanılacak efekti seçin. Süreyi artırdıkça geçiş yavaşlar.</p>
                <div className="transition-grid">
                  {slideTransitions.map((transition) => (
                    <button
                      key={transition.id}
                      title={transition.description}
                      aria-pressed={(activeSlide.transition ?? 'none') === transition.id}
                      className={(activeSlide.transition ?? 'none') === transition.id ? 'active' : ''}
                      onClick={() => updateSlide({ transition: transition.id })}
                    >
                      <span className={`transition-preview transition-preview-${transition.id}`}><span /></span>
                      <span>{transition.name}</span>
                    </button>
                  ))}
                </div>
                <label className="transition-speed">
                  Geçiş süresi
                  <div>
                    <input
                      type="range"
                      min={MIN_TRANSITION_DURATION}
                      max={MAX_TRANSITION_DURATION}
                      step="0.1"
                      value={getSlideTransitionDuration(activeSlide)}
                      onChange={(event) => updateSlide({ transitionDuration: Number(event.target.value) })}
                      aria-label="Geçiş süresi"
                    />
                    <span>{getSlideTransitionDuration(activeSlide).toFixed(1)} sn</span>
                  </div>
                </label>
              </section>
            </div>
          )}
        </aside>
      </div>
      {editingObject && <ObjectEditorDialog object={editingObject} onClose={closeObjectEditor} onSave={(text) => { updateObjectText(editingObject.id, text); closeObjectEditor() }} />}
      {templatesOpen && <TemplateGallery onClose={closeTemplates} onOpen={openTemplate} />}
    </div>
  )
}

function TemplateGallery({ onClose, onOpen }: {
  onClose: () => void
  onOpen: (presentation: PresentationFile) => void
}) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const backRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLElement>(null)
  const [previewId, setPreviewId] = useState<string | null>(null)
  const preview = presentationTemplates.find((template) => template.id === previewId)
  useEffect(() => {
    if (previewId) backRef.current?.focus()
  }, [previewId])
  useEffect(() => {
    closeRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
      if (event.key !== 'Tab') return
      const buttons = dialogRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
      if (!buttons?.length) return
      const first = buttons[0]
      const last = buttons[buttons.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section ref={dialogRef} className="object-editor-dialog template-gallery" role="dialog" aria-modal="true" aria-labelledby="template-gallery-title" aria-describedby="template-gallery-description">
        <header>
          <div>
            <h2 id="template-gallery-title">{preview ? preview.presentation.name : 'Örnek sunum şablonları'}</h2>
            <p id="template-gallery-description">{preview ? preview.description : 'Şablonları ve tüm slaytlarını önizleyin. Açmadan önce mevcut sunumunuzu korumak için JSON olarak indirin.'}</p>
          </div>
          <button ref={closeRef} className="dialog-close" onClick={onClose} aria-label="Şablonları kapat">×</button>
        </header>
        {preview ? (
          <>
            <div className="template-preview-grid">
              {preview.presentation.slides.map((slide, index) => (
                <div className="template-preview-slide" key={slide.id}>
                  <div aria-hidden="true"><SlideThumbnail slide={slide} /></div>
                  <span>{index + 1}. {slide.title}</span>
                </div>
              ))}
            </div>
            <footer>
              <button ref={backRef} className="text-button" onClick={() => { setPreviewId(null); closeRef.current?.focus() }}>Tüm şablonlar</button>
              <button className="present-button" onClick={() => onOpen(preview.presentation)}>Şablonu aç</button>
            </footer>
          </>
        ) : (
          <div className="template-grid">
            {presentationTemplates.map((template) => (
              <div className="template-card-wrap" key={template.id}>
                <button className="template-card" aria-label={`${template.presentation.name} şablonunu aç`} onClick={() => onOpen(template.presentation)}>
                  <div aria-hidden="true"><SlideThumbnail slide={template.presentation.slides[0]} /></div>
                  <strong>{template.presentation.name}</strong>
                  <span>{template.description}</span>
                  <span className="template-card-action">{template.presentation.slides.length} slayt · Şablonu aç</span>
                </button>
                <button className="template-preview-button" aria-label={`${template.presentation.name} tüm slaytları önizle`} onClick={() => setPreviewId(template.id)}>Tüm slaytları önizle</button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

function SlideThumbnail({ slide }: { slide: Slide }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)

  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container) return
    const updateWidth = () => setWidth(container.clientWidth)
    updateWidth()
    const observer = new ResizeObserver(updateWidth)
    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  return (
    <div className="thumbnail" ref={containerRef}>
      <div className="thumbnail-render" style={{ transform: `scale(${width / 960})` }}>
        <SlideCanvas slide={slide} thumbnail />
      </div>
    </div>
  )
}

function SlideCanvas({ slide, selectedIds = [], onSelect, onObjectPointerDown, onObjectDoubleClick, thumbnail = false, animate = false, animationElapsed = 0 }: {
  slide: Slide
  selectedIds?: string[]
  onSelect?: (id: string, event: React.MouseEvent<HTMLElement>) => void
  onObjectPointerDown?: (object: SlideObject, mode: ObjectInteraction['mode'], event: React.PointerEvent<HTMLElement>) => void
  onObjectDoubleClick?: (object: SlideObject, event: React.MouseEvent<HTMLElement>) => void
  thumbnail?: boolean
  animate?: boolean
  animationElapsed?: number
}) {
  const frameRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  useLayoutEffect(() => {
    const frame = frameRef.current
    if (!frame) return
    const updateScale = () => {
      if (frame.clientWidth > 0 && frame.clientHeight > 0) {
        setScale(Math.min(frame.clientWidth / CANVAS_WIDTH, frame.clientHeight / CANVAS_HEIGHT))
      }
    }
    updateScale()
    const observer = new ResizeObserver(updateScale)
    observer.observe(frame)
    return () => observer.disconnect()
  }, [])

  const animatedObjects = slide.objects.filter((object) => getObjectAnimation(object.kind, object.animation))
  const longestDuration = Math.max(0.3, ...animatedObjects.map((object) => getObjectAnimation(object.kind, object.animation)?.duration.default ?? 0))
  const staggerDelay = Math.min(0.3, longestDuration * 0.18)

  const renderObject = (object: SlideObject, objectIndex: number, grouped = false): React.ReactNode => {
        const animation = getObjectAnimation(object.kind, object.animation)
        const progress = animate && animation && !grouped
          ? clamp((animationElapsed - objectIndex * staggerDelay) / animation.duration.default, 0, 1)
          : 1
        const visual = animation && animate && !grouped ? animation.evaluate(progress) : {}
        const isSelected = !grouped && selectedIds.includes(object.id)
        const hasPerPartReveal = object.kind === 'table' || object.kind === 'chart'
          || (object.kind === 'text' && ['text-typewriter', 'text-typewriter-caret', 'text-letters', 'text-letters-random', 'text-letters-draw-thicken', 'text-words', 'text-words-wave', 'text-words-blur', 'text-words-slide', 'text-words-slide-reverse'].includes(object.animation))
        const animatedStyle = getAnimatedStyle(visual, !hasPerPartReveal)
        const objectStyle: React.CSSProperties = {
          left: object.x,
          top: object.y,
          width: object.width,
          height: object.height,
          ...animatedStyle,
        }
        const dataStyle: React.CSSProperties = { ...objectStyle, ...getDataObjectStyle(object) }
        const titleStyle = getDataTitleStyle(object)

        if (object.kind === 'group') {
          return (
            <div key={object.id} className={`canvas-object group ${isSelected ? 'selected' : ''}`} style={objectStyle} onPointerDown={(event) => onObjectPointerDown?.(object, 'move', event)} onClick={(event) => { event.stopPropagation(); onSelect?.(object.id, event) }}>
              <div className="group-contents">{object.children?.map((child, index) => renderObject(child, index, true))}</div>
            </div>
          )
        }
        if (object.kind === 'table') {
          const [header, ...rows] = object.text.split('\n')
          return (
            <div key={object.id} className={`canvas-object canvas-table table-style-${object.tableStyle ?? 'standard'} ${object.transparent ? 'transparent-background' : ''} ${isSelected ? 'selected' : ''}`} style={dataStyle} onPointerDown={(event) => onObjectPointerDown?.(object, 'move', event)} onClick={(event) => { event.stopPropagation(); onSelect?.(object.id, event) }} onDoubleClick={(event) => onObjectDoubleClick?.(object, event)}>
              <div className="data-object-contents">
              {object.title && <div className="data-object-title" style={titleStyle}>{object.title}</div>}
              <table><thead><tr>{header.split('|').map((cell, index) => <th key={index} style={getTableCellStyle(object.animation, progress, -1, index, rows.length, header.split('|').length)}>{cell}</th>)}</tr></thead><tbody>{rows.map((row, rowIndex) => <tr key={rowIndex}>{row.split('|').map((cell, cellIndex) => <td key={cellIndex} style={getTableCellStyle(object.animation, progress, rowIndex, cellIndex, rows.length, header.split('|').length)}>{cell}</td>)}</tr>)}</tbody></table>
              </div>
              {isSelected && selectedIds.length === 1 && !thumbnail && !animate && <button className="resize-handle" title="Yeniden boyutlandır" onPointerDown={(event) => onObjectPointerDown?.(object, 'resize', event)} />}
            </div>
          )
        }
        if (object.kind === 'chart') {
          const values = object.text.split(';').map((item) => item.split(':')).filter((item) => item.length === 2)
          const max = Math.max(...values.map((item) => Number(item[1]) || 0), 1)
          const chartType = object.chartType ?? 'column'
          return (
            <div key={object.id} className={`canvas-object canvas-chart chart-type-${chartType} ${isSelected ? 'selected' : ''}`} style={{ ...dataStyle, color: object.color }} onPointerDown={(event) => onObjectPointerDown?.(object, 'move', event)} onClick={(event) => { event.stopPropagation(); onSelect?.(object.id, event) }} onDoubleClick={(event) => onObjectDoubleClick?.(object, event)}>
              <div className="data-object-contents">
              {object.title && <div className="data-object-title" style={titleStyle}>{object.title}</div>}
              <div className="chart-content">
                <ChartRenderer
                  type={chartType}
                  values={values.map(([label, value]) => ({ label, value: Number(value) || 0 }))}
                  max={max}
                  color={object.color}
                  progress={progress}
                  animation={object.animation}
                  barWidth={object.barWidth ?? 70}
                  barThickness={object.barThickness ?? 16}
                  lineWidth={object.lineWidth ?? 5}
                  pieSize={object.pieSize ?? 72}
                  legendWidth={object.legendWidth ?? 40}
                />
              </div>
              </div>
              {isSelected && selectedIds.length === 1 && !thumbnail && !animate && <button className="resize-handle" title="Yeniden boyutlandır" onPointerDown={(event) => onObjectPointerDown?.(object, 'resize', event)} />}
            </div>
          )
        }

        if (object.kind === 'shape') {
          const shapeType = object.shapeType ?? 'rounded'
          return (
            <div key={object.id} className={`canvas-object shape ${isSelected ? 'selected' : ''}`} style={{ ...objectStyle, color: object.color, background: shapeType === 'rounded' && !object.transparent ? object.background : 'transparent', outline: shapeType === 'rounded' && object.borderWidth ? `${object.borderWidth}px solid ${object.borderColor ?? '#64748b'}` : undefined, outlineOffset: shapeType === 'rounded' && object.borderWidth ? `-${object.borderWidth}px` : undefined, fontSize: `${object.fontSize}px` }} onPointerDown={(event) => onObjectPointerDown?.(object, 'move', event)} onClick={(event) => { event.stopPropagation(); onSelect?.(object.id, event) }} onDoubleClick={(event) => { if (shapeType !== 'icon') onObjectDoubleClick?.(object, event) }}>
              <ShapeGraphic type={shapeType} icon={object.iconName} fill={object.background} color={object.color} transparent={object.transparent} borderWidth={object.borderWidth} borderColor={object.borderColor} width={object.width} height={object.height} />
              {shapeType !== 'icon' && <span style={{ position: 'relative', zIndex: 1 }}>{object.text}</span>}
              {isSelected && selectedIds.length === 1 && !thumbnail && !animate && <button className="resize-handle" title="Yeniden boyutlandır" onPointerDown={(event) => onObjectPointerDown?.(object, 'resize', event)} />}
            </div>
          )
        }

        return (
          <div
            key={object.id}
            className={`canvas-object text ${isSelected ? 'selected' : ''}`}
            style={{
              ...objectStyle,
              color: object.color,
              fontSize: `${object.fontSize}px`,
            }}
            onPointerDown={(event) => onObjectPointerDown?.(object, 'move', event)}
            onClick={(event) => { event.stopPropagation(); onSelect?.(object.id, event) }}
            onDoubleClick={(event) => onObjectDoubleClick?.(object, event)}
          >
            {renderAnimatedText(object, progress, visual)}
            {isSelected && selectedIds.length === 1 && !thumbnail && !animate && <button className="resize-handle" title="Yeniden boyutlandır" onPointerDown={(event) => onObjectPointerDown?.(object, 'resize', event)} />}
          </div>
        )
  }
  return (
    <div className="slide-canvas-frame" ref={frameRef}>
    <div className={`slide-canvas ${thumbnail ? 'thumbnail-canvas' : ''} ${animate ? 'animate-canvas' : ''}`} style={{ background: slide.background, transform: `translate(-50%, -50%) scale(${scale})`, '--canvas-scale': scale } as React.CSSProperties}>
      {slide.objects.map((object, index) => renderObject(object, index))}
    </div>
    </div>
  )
}

type ChartRendererProps = {
  type: ChartType
  values: { label: string; value: number }[]
  max: number
  color: string
  progress: number
  animation: string
  barWidth: number
  barThickness: number
  lineWidth: number
  pieSize: number
  legendWidth: number
}

function ChartRenderer({ type, values, max, color, progress, animation, barWidth, barThickness, lineWidth, pieSize, legendWidth }: ChartRendererProps) {
  const palette = chartPalette(color)

  if (type === 'bar') {
    return (
      <div className="chart-horizontal-bars">
        {values.map((item, index) => {
          const part = chartBarProgress(animation, progress, index, values.length)
          return <div className="chart-horizontal-row" key={`${item.label}-${index}`}>
            <span>{item.label}</span>
            <div className="chart-horizontal-track" style={{ height: barThickness }}>
              <b data-width={(item.value / max) * 100} style={{ width: `${(item.value / max) * 100 * part}%`, background: palette[index % palette.length] }} />
            </div>
            <strong data-value={item.value}>{Math.round(item.value * part)}</strong>
          </div>
        })}
      </div>
    )
  }

  if (type === 'line' || type === 'area') {
    const chartWidth = 600
    const left = 20
    const bottom = 190
    const points = values.map((item, index) => {
      const x = left + (values.length === 1 ? chartWidth / 2 : index * chartWidth / (values.length - 1))
      const y = bottom - (item.value / max) * 150 * progress
      return { x, y, item }
    })
    const linePath = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ')
    const areaPath = `${linePath} L ${points.at(-1)?.x ?? left} ${bottom} L ${points[0]?.x ?? left} ${bottom} Z`
    return (
      <div className="chart-line-wrap">
        <svg viewBox="0 0 640 230" role="img" aria-label="Çizgi grafik">
          {[0, 1, 2, 3].map((line) => <line key={line} x1="20" x2="620" y1={40 + line * 50} y2={40 + line * 50} className="chart-grid-line" />)}
          {type === 'area' && <path d={areaPath} fill={safeCssColor(color, '#5b5ce2')} fillOpacity=".18" />}
          <path d={linePath} fill="none" stroke={safeCssColor(color, '#5b5ce2')} strokeWidth={lineWidth} strokeLinecap="round" strokeLinejoin="round" />
          {points.map((point, index) => (
            <g key={`${point.item.label}-${index}`}>
              <circle cx={point.x} cy={point.y} r="7" fill="white" stroke={palette[index % palette.length]} strokeWidth="4" />
              <text x={point.x} y="218" textAnchor="middle" className="chart-axis-label">{point.item.label}</text>
            </g>
          ))}
        </svg>
      </div>
    )
  }

  if (type === 'pie' || type === 'donut') {
    const total = values.reduce((sum, item) => sum + item.value, 0)
    const gradient = pieGradient(values.map((item) => item.value), color, progress, animation)
    return (
      <div className="chart-pie-wrap" style={{ gridTemplateColumns: `minmax(0, ${100 - legendWidth}fr) minmax(0, ${legendWidth}fr)` }}>
        <div
          className={type === 'donut' ? 'chart-donut' : 'chart-pie'}
          style={{ width: `${pieSize}%`, maxWidth: `${pieSize}cqh`, background: type === 'pie' ? gradient : undefined }}
        >
          {type === 'donut' && <div className="chart-donut-segments" style={{ background: gradient }} />}
          {type === 'donut' && <div className="chart-donut-center"><strong data-total={total}>{Math.round(total * progress)}</strong><span>Toplam</span></div>}
        </div>
        <div className="chart-legend">
          {values.map((item, index) => (
            <span key={`${item.label}-${index}`}><i style={{ background: palette[index % palette.length] }} />{item.label}</span>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="chart-columns">
      {values.map((item, index) => {
        const barProgress = chartBarProgress(animation, progress, index, values.length)
        return (
          <div className="chart-column bar-wrap" key={`${item.label}-${index}`}>
            <b data-height={`${(item.value / max) * 75}%`} style={{ width: `${barWidth}%`, height: `${(item.value / max) * 75 * barProgress}%`, background: palette[index % palette.length] }} />
            <strong style={{ opacity: animation === 'chart-count-labels' ? barProgress : 1 }}>{Math.round(item.value * barProgress)}</strong>
            <span>{item.label}</span>
          </div>
        )
      })}
    </div>
  )
}

function getDataObjectStyle(object: SlideObject): React.CSSProperties {
  return {
    background: object.transparent ? 'transparent' : safeCssBackground(object.background),
    borderRadius: object.cornerRadius ?? 0,
    outline: object.borderWidth ? `${object.borderWidth}px solid ${object.borderColor ?? '#64748b'}` : undefined,
    outlineOffset: object.borderWidth ? `-${object.borderWidth}px` : undefined,
  }
}

function getDataTitleStyle(object: SlideObject): React.CSSProperties {
  return {
    textAlign: object.titleAlign ?? 'left',
    fontFamily: !object.titleFont || object.titleFont === 'Varsayılan' ? 'inherit' : object.titleFont,
    fontSize: object.titleFontSize ?? 16,
    color: object.titleColor ?? '#172033',
    fontWeight: (object.titleBold ?? true) ? 700 : 400,
    fontStyle: object.titleItalic ? 'italic' : 'normal',
  }
}

function renderExportObject(object: SlideObject, objectIndex?: number): string {
  if (object.kind === 'group') {
    const index = objectIndex === undefined ? '' : ` data-object-index="${objectIndex}"`
    return `<div class="object object-group"${index} style="left:${object.x}px;top:${object.y}px;width:${object.width}px;height:${object.height}px">${object.children?.map((child) => renderExportObject(child)).join('') ?? ''}</div>`
  }
  if (object.kind === 'table' || object.kind === 'chart') return renderExportDataObject(object, objectIndex)
  if (object.kind === 'shape') return renderExportShapeObject(object, objectIndex)
  const index = objectIndex === undefined ? '' : ` data-object-index="${objectIndex}"`
  return `<div class="object text"${index} style="left:${object.x}px;top:${object.y}px;width:${object.width}px;height:${object.height}px;color:${safeCssColor(object.color, '#172033')};font-size:${object.fontSize}px">${escapeHtml(object.text)}</div>`
}

function renderExportShapeObject(object: SlideObject, objectIndex?: number): string {
  const type = object.shapeType ?? 'rounded'
  const style: React.CSSProperties = {
    left: object.x,
    top: object.y,
    width: object.width,
    height: object.height,
    color: safeCssColor(object.color, '#172033'),
    background: type === 'rounded' && !object.transparent ? safeCssBackground(object.background, 'transparent') : 'transparent',
    outline: type === 'rounded' && object.borderWidth ? `${object.borderWidth}px solid ${safeCssColor(object.borderColor ?? '#64748b', '#64748b')}` : undefined,
    outlineOffset: type === 'rounded' && object.borderWidth ? `-${object.borderWidth}px` : undefined,
    fontSize: object.fontSize,
    whiteSpace: 'pre-line',
  }
  return renderToStaticMarkup(
    <div className="object shape" data-object-index={objectIndex} style={style}>
      <ShapeGraphic type={type} icon={object.iconName} fill={object.background} color={object.color} transparent={object.transparent} borderWidth={object.borderWidth} borderColor={object.borderColor} width={object.width} height={object.height} />
      {type !== 'icon' && <span style={{ position: 'relative', zIndex: 1 }}>{object.text}</span>}
    </div>,
  )
}

function renderExportDataObject(object: SlideObject, objectIndex?: number): string {
  const isTable = object.kind === 'table'
  const classes = [
    'object', 'export-data', isTable ? 'canvas-table' : 'canvas-chart',
    isTable ? `table-style-${object.tableStyle ?? 'standard'}` : `chart-type-${object.chartType ?? 'column'}`,
    object.transparent ? 'transparent-background' : '',
  ].filter(Boolean).join(' ')
  const style: React.CSSProperties = {
    left: object.x, top: object.y, width: object.width, height: object.height,
    ...getDataObjectStyle(object),
  }
  const values = parseChartDraft(object.text).map((point) => {
    const value = Number(point.value)
    return { label: point.label, value: Number.isFinite(value) && value >= 0 ? value : 0 }
  })
  const { headers, rows } = parseTableDraft(object.text)
  return renderToStaticMarkup(
    <div className={classes} style={style} data-object-index={objectIndex}>
      <div className="data-object-contents">
      {object.title && <div className="data-object-title" style={getDataTitleStyle(object)}>{object.title}</div>}
      {isTable ? (
        <table>
          <thead><tr>{headers.map((cell, index) => <th key={index}>{cell}</th>)}</tr></thead>
          <tbody>{rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, index) => <td key={index}>{cell}</td>)}</tr>)}</tbody>
        </table>
      ) : (
        <div className="chart-content"><ChartRenderer
          type={object.chartType ?? 'column'}
          values={values}
          max={Math.max(1, ...values.map((point) => point.value))}
          color={safeCssColor(object.color, '#5b5ce2')}
          progress={1}
          animation={object.animation}
          barWidth={object.barWidth ?? 70}
          barThickness={object.barThickness ?? 16}
          lineWidth={object.lineWidth ?? 5}
          pieSize={object.pieSize ?? 72}
          legendWidth={object.legendWidth ?? 40}
        /></div>
      )}
      </div>
    </div>,
  )
}

function getAnimatedStyle(visual: ReturnType<NonNullable<ReturnType<typeof getAnimation>>['evaluate']>, revealAsClip: boolean): React.CSSProperties {
  const transforms = [
    visual.translateX !== undefined ? `translateX(${visual.translateX}px)` : '',
    visual.translateY !== undefined ? `translateY(${visual.translateY}px)` : '',
    visual.scale !== undefined ? `scale(${visual.scale})` : '',
    visual.scaleX !== undefined ? `scaleX(${visual.scaleX})` : '',
    visual.scaleY !== undefined ? `scaleY(${visual.scaleY})` : '',
    visual.rotation !== undefined ? `rotate(${visual.rotation}deg)` : '',
    visual.rotationX !== undefined ? `rotateX(${visual.rotationX}deg)` : '',
    visual.rotationY !== undefined ? `rotateY(${visual.rotationY}deg)` : '',
  ].filter(Boolean)
  const filters = [
    visual.blur !== undefined ? `blur(${visual.blur}px)` : '',
    visual.brightness !== undefined ? `brightness(${visual.brightness})` : '',
    visual.contrast !== undefined ? `contrast(${visual.contrast})` : '',
  ].filter(Boolean)
  return {
    opacity: visual.opacity,
    transform: transforms.length > 0 ? transforms.join(' ') : undefined,
    transformOrigin: visual.scaleY !== undefined ? 'center bottom' : undefined,
    filter: filters.length > 0 ? filters.join(' ') : undefined,
    clipPath: visual.clip ?? (revealAsClip && visual.revealed !== undefined ? `inset(0 ${100 - visual.revealed * 100}% 0 0)` : undefined),
  }
}

function renderAnimatedText(object: SlideObject, progress: number, visual: ReturnType<NonNullable<ReturnType<typeof getAnimation>>['evaluate']>): React.ReactNode {
  const animationId = object.animation
  const characters = Array.from(object.text)
  const words = object.text.trim().split(/\s+/).filter(Boolean)
  if (['text-typewriter', 'text-typewriter-caret', 'text-letters', 'text-letters-random', 'text-letters-draw-thicken'].includes(animationId)) {
    const visible = Math.ceil(progress * characters.length)
    const drawThicken = animationId === 'text-letters-draw-thicken'
    return <>
      {characters.slice(0, visible).map((character, index) => {
        const weight = drawThicken ? 300 + Math.round(600 * progress) : undefined
        const strokeWidth = drawThicken ? Math.max(0, (1 - progress) * 1.2) : 0
        return <span key={`${index}-${character}`} style={{ fontWeight: weight, WebkitTextStroke: strokeWidth > 0 ? `${strokeWidth}px currentColor` : undefined }}>{character === ' ' ? '\u00a0' : character}</span>
      })}
      {animationId === 'text-typewriter-caret' && progress < 1 && <span className="typewriter-caret" />}
    </>
  }
  if (animationId === 'text-words' || animationId === 'text-words-wave' || animationId === 'text-words-blur'
    || animationId === 'text-words-slide' || animationId === 'text-words-slide-reverse') {
    const reverse = animationId === 'text-words-slide-reverse'
    return <>{words.map((word, index) => {
      const wordProgress = clamp(progress * (words.length + 1) - index, 0, 1)
      return <span key={`${index}-${word}`} className="animated-word" style={{
        opacity: wordProgress,
        filter: animationId === 'text-words-blur' ? `blur(${12 * (1 - wordProgress)}px)` : undefined,
        transform: animationId === 'text-words-wave'
          ? `translateY(${(1 - wordProgress) * -8}px)`
          : ['text-words-slide', 'text-words-slide-reverse'].includes(animationId)
            ? `translateX(${(1 - wordProgress) * (reverse ? -40 : 40)}px)`
            : undefined,
      }}>{word}</span>
    })}</>
  }
  if (animationId === 'text-mask' || animationId === 'text-mask-right') {
    return <span style={{ clipPath: visual.clip }}>{object.text}</span>
  }
  if (animationId === 'text-underline') {
    return <span className="text-underline-animation">{object.text}<span style={{ width: `${(visual.underline ?? 0) * 100}%` }} /></span>
  }
  return object.text
}

function getTableCellStyle(animationId: string, progress: number, rowIndex: number, columnIndex: number, rowCount: number, columnCount: number): React.CSSProperties {
  let reveal = 1
  if (rowIndex < 0 && animationId === 'table-header-first') reveal = clamp(progress / 0.28, 0, 1)
  else if (animationId === 'table-rows' && rowIndex >= 0) reveal = clamp(progress * rowCount - rowIndex, 0, 1)
  else if (animationId === 'table-header-first' && rowIndex >= 0) reveal = clamp((progress - 0.28) / 0.72 * rowCount - rowIndex, 0, 1)
  else if (animationId === 'table-columns' || animationId === 'table-columns-vertical-down' || animationId === 'table-columns-vertical-up') {
    const order = animationId === 'table-columns-vertical-up' ? columnCount - 1 - columnIndex : columnIndex
    reveal = clamp(progress * (columnCount + 1) - order, 0, 1)
  } else if (animationId === 'table-columns-wave') reveal = clamp(progress * (columnCount + 1) - columnIndex * 0.55, 0, 1)
  else if (animationId === 'table-cells') {
    const itemIndex = rowIndex < 0 ? columnIndex : columnCount + rowIndex * columnCount + columnIndex
    reveal = clamp(progress * (rowCount * columnCount + columnCount + 1) - itemIndex, 0, 1)
  } else if (animationId === 'table-row-center-expand' || animationId === 'table-row-slide-right' || animationId === 'table-row-slide-left') {
    reveal = rowIndex < 0 ? 1 : clamp(progress * (rowCount + 1) - rowIndex, 0, 1)
  }
  const transform = animationId === 'table-row-center-expand' && rowIndex >= 0
    ? `scaleX(${0.04 + 0.96 * reveal})`
    : animationId === 'table-row-slide-right' && rowIndex >= 0
      ? `translateX(${(1 - reveal) * 160}px)`
      : animationId === 'table-row-slide-left' && rowIndex >= 0
        ? `translateX(${(1 - reveal) * -160}px)`
        : animationId === 'table-columns-vertical-down'
          ? `translateY(${(1 - reveal) * -80}px)`
          : animationId === 'table-columns-vertical-up'
            ? `translateY(${(1 - reveal) * 80}px)`
            : undefined
  return { opacity: reveal, transform }
}

export default App
