// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { chartBarProgress, listChartAnimations, pieGradient } from './chart-animation'
import { presentationTemplates } from './presentation-templates'

beforeEach(() => {
  const saved = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
  })
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    disconnect() {}
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('slide scaling', () => {
  it('keeps object coordinates in the 1280 × 720 slide for editor and thumbnail', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const { container } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Şablonlar' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Kurumsal Strateji şablonunu aç' }))
    const slides = container.querySelectorAll<HTMLElement>('.slide-list .slide-item')
    fireEvent.click(slides[1])
    const canvas = container.querySelector<HTMLElement>('.main-area .slide-canvas')
    const thumbnail = slides[1].querySelector<HTMLElement>('.thumbnail-canvas')
    if (!canvas || !thumbnail) throw new Error('Slayt görünümü bulunamadı')
    for (const view of [canvas, thumbnail]) {
      const card = within(view).getByText(/Sürdürülebilir büyüme/).closest<HTMLElement>('.canvas-object')
      if (!card) throw new Error('Şekil bulunamadı')
      expect(card.style.left).toBe('850px')
      expect(card.style.width).toBe('335px')
      expect(card.style.top).toBe('235px')
    }
  })

  describe('chart animations', () => {
    it('offers and restores horizontal bar and donut animations', () => {
      const { container, unmount } = render(<App />)
      fireEvent.click(screen.getByRole('button', { name: /^Grafik$/ }))
      fireEvent.click(screen.getByRole('button', { name: /^Yatay çubuk$/ }))
      fireEvent.click(screen.getByRole('button', { name: 'Animasyon' }))
      expect(screen.getByRole('button', { name: /Çubuklar sırayla uzasın/ }).className).toContain('active')
      fireEvent.click(screen.getByRole('button', { name: /Çubuklar ters sırayla/ }))
      const savedSlides = JSON.parse(localStorage.getItem('sunum-studyo-project') ?? '[]')
      expect(savedSlides[0].objects.find((object: { kind: string }) => object.kind === 'chart').animation).toBe('chart-hbar-reverse')
      fireEvent.click(screen.getByRole('button', { name: 'Tasarım' }))
      fireEvent.click(screen.getByRole('button', { name: /^Halka$/ }))
      fireEvent.click(screen.getByRole('button', { name: 'Animasyon' }))
      expect(screen.getByRole('button', { name: /Dilimler sırayla açılsın/ }).className).toContain('active')
      fireEvent.click(screen.getByRole('button', { name: /Dilimler ters yönde açılsın/ }))
      expect(container.querySelector('.main-area .chart-donut-segments')).toBeTruthy()
      unmount()

      const restored = render(<App />)
      const chart = restored.container.querySelector<HTMLElement>('.main-area .canvas-chart')
      if (!chart) throw new Error('Grafik bulunamadı')
      fireEvent.click(chart)
      fireEvent.click(screen.getByRole('button', { name: 'Animasyon' }))
      expect(screen.getByRole('button', { name: /Dilimler ters yönde açılsın/ }).className).toContain('active')
    })

    it('preserves a chart with animations explicitly disabled', () => {
      const { unmount } = render(<App />)
      fireEvent.click(screen.getByRole('button', { name: /^Grafik$/ }))
      fireEvent.click(screen.getByRole('button', { name: 'Animasyon' }))
      fireEvent.click(screen.getByRole('button', { name: /Animasyon yok/ }))
      unmount()
      const restored = render(<App />)
      const chart = restored.container.querySelector<HTMLElement>('.main-area .canvas-chart')
      if (!chart) throw new Error('Grafik bulunamadı')
      fireEvent.click(chart)
      fireEvent.click(screen.getByRole('button', { name: 'Animasyon' }))
      expect(screen.getByRole('button', { name: /Animasyon yok/ }).className).toContain('active')
    })

    it('animates chart parts in the selected order', () => {
      expect(chartBarProgress('chart-hbar-sequence', 0.3, 0, 3)).toBe(1)
      expect(chartBarProgress('chart-hbar-sequence', 0.3, 2, 3)).toBe(0)
      expect(chartBarProgress('chart-hbar-reverse', 0.3, 0, 3)).toBe(0)
      expect(chartBarProgress('chart-hbar-reverse', 0.3, 2, 3)).toBe(1)
      expect(pieGradient([1, 1], '#123456', 0, 'chart-pie-sweep')).not.toContain('#123456')
      expect(pieGradient([1, 1], '#123456', 0.25, 'chart-pie-sweep')).toContain('#123456 0deg 90deg')
      expect(pieGradient([1, 1], '#123456', 0.25, 'chart-pie-reverse')).toContain('#22b8a7 270deg 360deg')
      expect(pieGradient([1, 1], '#123456', 0.5, 'chart-pie-grow')).toContain('#22b8a7 180deg 270deg')
      expect(pieGradient([0, 0], '#123456', 1, 'chart-pie-sweep')).toBe('conic-gradient(transparent 0deg 360deg)')
    })

    it('assigns a compatible animation to every example chart', () => {
      const charts = presentationTemplates.flatMap((template) => template.presentation.slides.flatMap((slide) => slide.objects.filter((object) => object.kind === 'chart')))
      expect(charts.length).toBeGreaterThan(0)
      for (const chart of charts) {
        expect(listChartAnimations(chart.chartType ?? 'column').map((animation) => animation.id)).toContain(chart.animation)
      }
    })

    it('exports animation frames for horizontal bars and donut charts', async () => {
      const createObjectURL = vi.fn((_blob: Blob) => 'blob:export')
      vi.stubGlobal('URL', class extends URL {
        static createObjectURL = createObjectURL
        static revokeObjectURL = vi.fn()
      })
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
      render(<App />)
      fireEvent.click(screen.getByRole('button', { name: /^Grafik$/ }))
      fireEvent.click(screen.getByRole('button', { name: /^Yatay çubuk$/ }))
      fireEvent.click(screen.getByRole('button', { name: /^Grafik$/ }))
      fireEvent.click(screen.getByRole('button', { name: /^Halka$/ }))
      fireEvent.click(screen.getByRole('button', { name: /^HTML$/ }))
      const blob = createObjectURL.mock.calls[0]?.[0]
      if (!(blob instanceof Blob)) throw new Error('Dışa aktarılan sunum bulunamadı')
      const html = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(reader.error)
        reader.readAsText(blob)
      })
      expect(html).toContain('"id":"chart-hbar-sequence"')
      expect(html).toContain('"barFrames":')
      expect(html).toContain('"id":"chart-pie-sweep"')
      expect(html).toContain('"pieFrames":')
      expect(html).toContain('data-width=')
      expect(html).toContain('data-total=')
    })
  })

  it('rescales the entire slide when its frame changes size', () => {
    const observers: { callback: () => void; target?: Element }[] = []
    vi.stubGlobal('ResizeObserver', class {
      entry: { callback: () => void; target?: Element }
      constructor(callback: () => void) {
        this.entry = { callback }
        observers.push(this.entry)
      }
      observe(target: Element) { this.entry.target = target }
      disconnect() {}
    })
    const { container } = render(<App />)
    const frame = container.querySelector<HTMLElement>('.main-area .slide-canvas-frame')
    const canvas = frame?.querySelector<HTMLElement>('.slide-canvas')
    const observer = observers.find((item) => item.target === frame)
    if (!frame || !canvas || !observer) throw new Error('Slayt boyutlandırıcısı bulunamadı')
    Object.defineProperty(frame, 'clientWidth', { configurable: true, value: 640 })
    Object.defineProperty(frame, 'clientHeight', { configurable: true, value: 360 })
    act(() => observer.callback())
    expect(canvas.style.transform).toContain('scale(0.5)')
    Object.defineProperty(frame, 'clientWidth', { configurable: true, value: 320 })
    Object.defineProperty(frame, 'clientHeight', { configurable: true, value: 240 })
    act(() => observer.callback())
    expect(canvas.style.transform).toContain('scale(0.25)')
  })
})

describe('shapes and icons', () => {
  it('saves and restores shape type, transparency and outline in both views', () => {
    const { container, unmount } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /^Şekil$/ }))
    fireEvent.change(screen.getByLabelText('Şekil türü'), { target: { value: 'triangle' } })
    fireEvent.click(screen.getByLabelText('Şeffaf dolgu'))
    fireEvent.change(screen.getByLabelText(/Şekil kenarlığı/), { target: { value: '4' } })
    fireEvent.change(screen.getByLabelText('Şekil kenarlık rengi'), { target: { value: '#ff0000' } })
    const shape = container.querySelector<SVGPathElement>('.main-area .shape.selected svg path')
    const thumbnailShape = container.querySelector<SVGPathElement>('.slide-item.active .thumbnail-canvas svg.shape-graphic path')
    expect(shape?.getAttribute('d')).toBe('M 50 2 L 98 98 H 2 Z')
    expect(shape?.getAttribute('fill')).toBe('none')
    expect(shape?.getAttribute('stroke')).toBe('#ff0000')
    expect(shape?.getAttribute('stroke-width')).toBe('2.5')
    expect(thumbnailShape?.getAttribute('stroke-width')).toBe('2.5')
    expect(container.querySelector<HTMLElement>('.main-area .shape.selected > span')?.style.zIndex).toBe('1')
    expect(thumbnailShape?.getAttribute('d')).toBe(shape?.getAttribute('d'))
    unmount()
    const restored = render(<App />)
    const savedShape = restored.container.querySelector('.main-area .shape svg path')
    expect(savedShape?.getAttribute('d')).toBe(shape?.getAttribute('d'))
    expect(savedShape?.getAttribute('fill')).toBe('none')
    expect(savedShape?.getAttribute('stroke')).toBe('#ff0000')
  })

  it('inserts a recolorable icon and restores the chosen icon', () => {
    const { container, unmount } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /^İkon$/ }))
    fireEvent.click(within(screen.getByRole('group', { name: 'İkon seçimi' })).getByRole('button', { name: 'Yaprak' }))
    fireEvent.change(screen.getByLabelText('İkon rengi'), { target: { value: '#228844' } })
    const icon = container.querySelector<SVGElement>('.main-area .shape.selected svg')
    const leafPath = icon?.querySelector('path')?.getAttribute('d')
    expect(leafPath).toContain('C10 3.5')
    expect(icon?.getAttribute('stroke')).toBe('#228844')
    expect(container.querySelector('.slide-item.active .thumbnail-canvas .shape svg path')?.getAttribute('d')).toBe(leafPath)
    unmount()
    const restored = render(<App />)
    expect(restored.container.querySelector('.main-area .shape svg path')?.getAttribute('d')).toBe(leafPath)
    expect(restored.container.querySelector('.main-area .shape svg')?.getAttribute('stroke')).toBe('#228844')
  })

  it('exports shape and icon graphics to HTML and PDF', async () => {
    const createObjectURL = vi.fn((_blob: Blob) => 'blob:export')
    vi.stubGlobal('URL', class extends URL {
      static createObjectURL = createObjectURL
      static revokeObjectURL = vi.fn()
    })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const write = vi.spyOn(document, 'write').mockImplementation(() => {})
    vi.spyOn(document, 'close').mockImplementation(() => {})
    vi.spyOn(window, 'open').mockReturnValue(window)
    vi.spyOn(window, 'focus').mockImplementation(() => {})
    vi.spyOn(window, 'print').mockImplementation(() => {})
    const { container } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /^Şekil$/ }))
    fireEvent.change(screen.getByLabelText('Şekil türü'), { target: { value: 'diamond' } })
    const diamond = container.querySelector('.main-area .shape.selected svg path')?.getAttribute('d')
    fireEvent.click(screen.getByRole('button', { name: /^İkon$/ }))
    fireEvent.click(within(screen.getByRole('group', { name: 'İkon seçimi' })).getByRole('button', { name: 'Yaprak' }))
    const leaf = container.querySelector('.main-area .shape.selected svg path')?.getAttribute('d')
    fireEvent.click(screen.getByRole('button', { name: /^HTML$/ }))
    const blob = createObjectURL.mock.calls[0]?.[0]
    if (!(blob instanceof Blob) || !diamond || !leaf) throw new Error('Dışa aktarılan sunum bulunamadı')
    const html = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(reader.error)
      reader.readAsText(blob)
    })
    expect(html).toContain(diamond)
    expect(html).toContain(leaf)
    expect(html).toContain('position:relative;z-index:1')
    fireEvent.click(screen.getByRole('button', { name: /^PDF$/ }))
    const pdf = write.mock.calls[0]?.[0]
    expect(pdf).toContain(diamond)
    expect(pdf).toContain(leaf)
  })
})

describe('table and chart titles', () => {
  it('updates, saves and restores titles in the canvas and thumbnail', () => {
    const { container, unmount } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /^Grafik$/ }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Grafik başlığı' }), { target: { value: 'Satışlar' } })
    fireEvent.click(screen.getByRole('button', { name: /^Tablo$/ }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Tablo başlığı' }), { target: { value: 'Yıllık sonuçlar' } })

    const canvas = container.querySelector<HTMLElement>('.main-area .slide-canvas')
    const thumbnail = container.querySelector<HTMLElement>('.slide-item.active .thumbnail-canvas')
    if (!canvas || !thumbnail) throw new Error('Slayt görünümü bulunamadı')
    expect(within(canvas).getByText('Satışlar')).toBeTruthy()
    expect(within(thumbnail).getByText('Yıllık sonuçlar')).toBeTruthy()

    unmount()
    const restored = render(<App />)
    const restoredCanvas = restored.container.querySelector<HTMLElement>('.main-area')
    if (!restoredCanvas) throw new Error('Slayt görünümü bulunamadı')
    expect(within(restoredCanvas).getByText('Satışlar')).toBeTruthy()
    expect(within(restoredCanvas).getByText('Yıllık sonuçlar')).toBeTruthy()
  })

  describe('grouped objects', () => {
    it('groups, moves, restores and ungroups objects without losing their animations', () => {
      const { container, unmount } = render(<App />)
      fireEvent.click(screen.getByRole('button', { name: /^Grafik$/ }))
      fireEvent.click(screen.getByRole('button', { name: /^Tablo$/ }))
      const chart = container.querySelector<HTMLElement>('.main-area .canvas-chart')
      const table = container.querySelector<HTMLElement>('.main-area .canvas-table')
      if (!chart || !table) throw new Error('Nesneler bulunamadı')
      fireEvent.click(chart, { shiftKey: true })
      expect(container.querySelectorAll('.main-area .canvas-object.selected')).toHaveLength(2)
      fireEvent.click(screen.getByRole('button', { name: 'Grupla' }))
      const group = container.querySelector<HTMLElement>('.main-area .canvas-object.group.selected')
      expect(group?.querySelectorAll('.canvas-object')).toHaveLength(2)
      fireEvent.change(screen.getByLabelText('X'), { target: { value: '180' } })
      fireEvent.click(screen.getByRole('button', { name: 'Animasyon' }))
      fireEvent.click(screen.getByRole('button', { name: /Dönerek belirsin/ }))
      unmount()

      const restored = render(<App />)
      const restoredGroup = restored.container.querySelector<HTMLElement>('.main-area .canvas-object.group')
      if (!restoredGroup) throw new Error('Grup geri yüklenmedi')
      expect(restoredGroup.style.left).toBe('180px')
      fireEvent.click(restoredGroup)
      fireEvent.click(screen.getByRole('button', { name: 'Animasyon' }))
      expect(screen.getByRole('button', { name: /Dönerek belirsin/ }).className).toContain('active')
      fireEvent.click(screen.getByRole('button', { name: 'Grubu çöz' }))
      const savedSlides = JSON.parse(localStorage.getItem('sunum-studyo-project') ?? '[]')
      const objects = savedSlides[0].objects as { kind: string; animation: string; x: number }[]
      expect(objects.find((object) => object.kind === 'chart')).toMatchObject({ animation: 'chart-rise-sequence', x: 180 })
      expect(objects.find((object) => object.kind === 'table')).toMatchObject({ animation: 'table-rows', x: 180 })
      expect(restored.container.querySelector('.main-area .canvas-object.group')).toBeNull()
    })

    it('exports group children inside one animated object and supports undo', async () => {
      const createObjectURL = vi.fn((_blob: Blob) => 'blob:export')
      vi.stubGlobal('URL', class extends URL {
        static createObjectURL = createObjectURL
        static revokeObjectURL = vi.fn()
      })
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
      const { container } = render(<App />)
      const texts = container.querySelectorAll<HTMLElement>('.main-area .canvas-object.text')
      fireEvent.click(texts[0])
      fireEvent.click(texts[1], { ctrlKey: true })
      fireEvent.click(screen.getByRole('button', { name: 'Grupla' }))
      fireEvent.click(screen.getByRole('button', { name: 'HTML' }))
      const blob = createObjectURL.mock.calls[0]?.[0]
      if (!(blob instanceof Blob)) throw new Error('Dışa aktarılan sunum bulunamadı')
      const html = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(reader.error)
        reader.readAsText(blob)
      })
      const exported = new DOMParser().parseFromString(html, 'text/html')
      const group = exported.querySelector('.object-group[data-object-index]')
      expect(group?.querySelectorAll('.object')).toHaveLength(2)
      expect(group?.querySelector('[data-object-index]')).toBeNull()
      expect(html).toContain('"id":"shape-fade-scale"')
      fireEvent.click(screen.getByRole('button', { name: 'Geri al' }))
      expect(container.querySelector('.main-area .canvas-object.group')).toBeNull()
      fireEvent.click(screen.getByRole('button', { name: 'Yinele' }))
      expect(container.querySelector('.main-area .canvas-object.group')).not.toBeNull()
    })

    it('duplicates and imports groups with distinct member identities', async () => {
      const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
      const { container } = render(<App />)
      const texts = container.querySelectorAll<HTMLElement>('.main-area .canvas-object.text')
      fireEvent.click(texts[0])
      fireEvent.click(texts[1], { shiftKey: true })
      fireEvent.click(screen.getByRole('button', { name: 'Grupla' }))
      fireEvent.click(screen.getByRole('button', { name: '1. slaytı çoğalt' }))
      const slides = JSON.parse(localStorage.getItem('sunum-studyo-project') ?? '[]')
      const first = slides[0].objects.find((object: { kind: string }) => object.kind === 'group')
      const second = slides[1].objects.find((object: { kind: string }) => object.kind === 'group')
      const ids = [first.id, second.id, ...first.children.map((child: { id: string }) => child.id), ...second.children.map((child: { id: string }) => child.id)]
      expect(new Set(ids).size).toBe(ids.length)
      const input = container.querySelector<HTMLInputElement>('input[type="file"]')
      if (!input) throw new Error('İçe aktarma alanı bulunamadı')
      const file = new File([''], 'sunum.json', { type: 'application/json' })
      Object.defineProperty(file, 'text', { value: async () => JSON.stringify({ version: 1, name: 'Grup denemesi', slides }) })
      fireEvent.change(input, { target: { files: [file] } })
      await waitFor(() => expect((screen.getByLabelText('Sunum adı') as HTMLInputElement).value).toBe('Grup denemesi'))
      expect(alert).not.toHaveBeenCalled()
      expect(container.querySelector('.main-area .canvas-object.group')).not.toBeNull()
    })

    it('restores a group with fractional positions from pointer movement', () => {
      const text = { kind: 'text', y: 30, height: 50, color: '#000000', background: 'transparent', fontSize: 18, animation: 'none' }
      localStorage.setItem('sunum-studyo-project', JSON.stringify([{
        id: 'slide', title: 'Ondalıklı', background: '#ffffff', notes: '',
        objects: [
          { ...text, id: 'first', text: 'Bir', x: 217.68896462295368, width: 30 },
          { ...text, id: 'second', text: 'İki', x: 319.83563464050525, width: 864.7180450585389 },
        ],
      }]))
      const { container, unmount } = render(<App />)
      const texts = container.querySelectorAll<HTMLElement>('.main-area .canvas-object.text')
      fireEvent.click(texts[1], { shiftKey: true })
      fireEvent.click(screen.getByRole('button', { name: 'Grupla' }))
      unmount()
      const restored = render(<App />)
      expect(restored.container.querySelector('.main-area .canvas-object.group')).not.toBeNull()
      expect((screen.getByRole('textbox', { name: 'Ad' }) as HTMLInputElement).value).toBe('Ondalıklı')
    })
  })

  it('removes a cleared title from both views', () => {
    const { container } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /^Tablo$/ }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Tablo başlığı' }), { target: { value: '' } })
    expect(container.querySelector('.main-area .canvas-table .data-object-title')).toBeNull()
    expect(container.querySelector('.thumbnail-canvas .canvas-table .data-object-title')).toBeNull()
  })
})

describe('table and chart appearance', () => {
  it('persists adjustable rounded corners in editor, thumbnail and exports', async () => {
    const createObjectURL = vi.fn((_blob: Blob) => 'blob:export')
    vi.stubGlobal('URL', class extends URL {
      static createObjectURL = createObjectURL
      static revokeObjectURL = vi.fn()
    })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const write = vi.spyOn(document, 'write').mockImplementation(() => {})
    vi.spyOn(document, 'close').mockImplementation(() => {})
    vi.spyOn(window, 'open').mockReturnValue(window)
    vi.spyOn(window, 'focus').mockImplementation(() => {})
    vi.spyOn(window, 'print').mockImplementation(() => {})
    const { container, unmount } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /^Tablo$/ }))
    fireEvent.change(screen.getByLabelText(/Köşe yuvarlaklığı/), { target: { value: '28' } })
    fireEvent.click(screen.getByRole('button', { name: /^Grafik$/ }))
    fireEvent.change(screen.getByLabelText(/Köşe yuvarlaklığı/), { target: { value: '36' } })
    expect(container.querySelector<HTMLElement>('.main-area .canvas-table')?.style.borderRadius).toBe('28px')
    expect(container.querySelector<HTMLElement>('.thumbnail-canvas .canvas-chart')?.style.borderRadius).toBe('36px')
    expect(container.querySelector('.main-area .canvas-table .data-object-contents')).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /^HTML$/ }))
    const blob = createObjectURL.mock.calls[0]?.[0]
    if (!(blob instanceof Blob)) throw new Error('Dışa aktarılan sunum bulunamadı')
    const html = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(reader.error)
      reader.readAsText(blob)
    })
    expect(html).toContain('border-radius:28px')
    expect(html).toContain('border-radius:36px')
    fireEvent.click(screen.getByRole('button', { name: /^PDF$/ }))
    expect(write.mock.calls[0]?.[0]).toContain('border-radius:28px')
    expect(write.mock.calls[0]?.[0]).toContain('border-radius:36px')
    unmount()
    const restored = render(<App />)
    expect(restored.container.querySelector<HTMLElement>('.main-area .canvas-table')?.style.borderRadius).toBe('28px')
    expect(restored.container.querySelector<HTMLElement>('.main-area .canvas-chart')?.style.borderRadius).toBe('36px')
  })

  it('applies and restores table title, transparency and border settings', () => {
    const { container, unmount } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /^Tablo$/ }))
    fireEvent.change(screen.getByLabelText('Başlık hizalama'), { target: { value: 'center' } })
    fireEvent.change(screen.getByLabelText('Başlık yazı tipi'), { target: { value: 'Georgia' } })
    fireEvent.change(screen.getByLabelText(/Başlık punto/), { target: { value: '24' } })
    fireEvent.click(screen.getByLabelText('Kalın başlık'))
    fireEvent.click(screen.getByLabelText('İtalik başlık'))
    fireEvent.click(screen.getByLabelText('Şeffaf arka plan'))
    fireEvent.change(screen.getByLabelText(/Kenarlık kalınlığı/), { target: { value: '4' } })
    const table = container.querySelector<HTMLElement>('.main-area .canvas-table')
    const title = table?.querySelector<HTMLElement>('.data-object-title')
    expect(title?.style.textAlign).toBe('center')
    expect(title?.style.fontFamily).toBe('Georgia')
    expect(title?.style.fontSize).toBe('24px')
    expect(title?.style.fontWeight).toBe('400')
    expect(title?.style.fontStyle).toBe('italic')
    expect(table?.style.background).toBe('transparent')
    expect(table?.style.outline).toContain('4px')
    expect(table?.classList.contains('transparent-background')).toBe(true)

    unmount()
    const restored = render(<App />)
    const restoredTitle = restored.container.querySelector<HTMLElement>('.main-area .canvas-table .data-object-title')
    expect(restoredTitle?.style.fontSize).toBe('24px')
    expect(restored.container.querySelector('.thumbnail-canvas .canvas-table.transparent-background')).not.toBeNull()
  })

  describe('presentation templates', () => {
    it('previews templates and returns focus on escape', () => {
      render(<App />)
      const trigger = screen.getByRole('button', { name: 'Şablonlar' })
      fireEvent.click(trigger)
      const gallery = screen.getByRole('dialog', { name: 'Örnek sunum şablonları' })
      expect(gallery.querySelectorAll('.template-card')).toHaveLength(presentationTemplates.length)
      expect(gallery.querySelectorAll('.thumbnail-canvas')).toHaveLength(presentationTemplates.length)
      fireEvent.keyDown(window, { key: 'Escape' })
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(document.activeElement).toBe(trigger)
    })

    it('preserves the current presentation when opening is cancelled', () => {
      vi.spyOn(window, 'confirm').mockReturnValue(false)
      render(<App />)
      fireEvent.change(screen.getByLabelText('Sunum adı'), { target: { value: 'Benim sunumum' } })
      const savedSlides = localStorage.getItem('sunum-studyo-project')
      fireEvent.click(screen.getByRole('button', { name: 'Şablonlar' }))
      const gallery = screen.getByRole('dialog')
      fireEvent.click(within(gallery).getByRole('button', { name: 'Kurumsal Strateji şablonunu aç' }))
      expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining('JSON'))
      expect(screen.getByLabelText<HTMLInputElement>('Sunum adı').value).toBe('Benim sunumum')
      expect(localStorage.getItem('sunum-studyo-project')).toBe(savedSlides)
      expect(screen.getByRole('dialog')).toBeTruthy()
    })

    it.each(presentationTemplates)('opens and restores the valid $presentation.name presentation', ({ presentation }) => {
      vi.spyOn(window, 'confirm').mockReturnValue(true)
      const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
      const { container, unmount } = render(<App />)
      fireEvent.click(screen.getByRole('button', { name: 'Şablonlar' }))
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: `${presentation.name} şablonunu aç` }))
      expect(alert).not.toHaveBeenCalled()
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(screen.getByLabelText<HTMLInputElement>('Sunum adı').value).toBe(presentation.name)
      expect(container.querySelectorAll('.slide-list .slide-item')).toHaveLength(presentation.slides.length)
      const saved = JSON.parse(localStorage.getItem('sunum-studyo-project') ?? 'null')
      expect(saved).toHaveLength(presentation.slides.length)
      expect(saved.every((slide: { objects: unknown[] }) => slide.objects.length > 0)).toBe(true)
      unmount()
      const restored = render(<App />)
      expect(screen.getByLabelText<HTMLInputElement>('Sunum adı').value).toBe(presentation.name)
      expect(restored.container.querySelectorAll('.slide-list .slide-item')).toHaveLength(presentation.slides.length)
    })

    it('previews every slide without replacing the current presentation', () => {
      const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
      const { container } = render(<App />)
      const savedSlides = localStorage.getItem('sunum-studyo-project')
      fireEvent.click(screen.getByRole('button', { name: 'Şablonlar' }))
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Yaratıcı Portfolyo tüm slaytları önizle' }))
      const preview = screen.getByRole('dialog', { name: 'Yaratıcı Portfolyo' })
      expect(preview.querySelectorAll('.template-preview-slide')).toHaveLength(4)
      expect(within(preview).getByText('3. Proje incelemesi')).toBeTruthy()
      expect(localStorage.getItem('sunum-studyo-project')).toBe(savedSlides)
      expect(container.querySelectorAll('.slide-list .slide-item')).toHaveLength(2)
      fireEvent.click(within(preview).getByRole('button', { name: 'Şablonu aç' }))
      expect(localStorage.getItem('sunum-studyo-project')).toBe(savedSlides)
      fireEvent.click(within(preview).getByRole('button', { name: 'Tüm şablonlar' }))
      expect(screen.getByRole('dialog', { name: 'Örnek sunum şablonları' })).toBeTruthy()
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Yaratıcı Portfolyo tüm slaytları önizle' }))
      confirm.mockReturnValue(true)
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Şablonu aç' }))
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(screen.getByLabelText<HTMLInputElement>('Sunum adı').value).toBe('Yaratıcı Portfolyo')
      expect(container.querySelectorAll('.slide-list .slide-item')).toHaveLength(4)
    })

    it('edits a template without changing the original example', () => {
      vi.spyOn(window, 'confirm').mockReturnValue(true)
      const { container } = render(<App />)
      const openStrategy = () => {
        fireEvent.click(screen.getByRole('button', { name: 'Şablonlar' }))
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Kurumsal Strateji şablonunu aç' }))
      }
      openStrategy()
      const canvas = container.querySelector<HTMLElement>('.main-area .slide-canvas')
      if (!canvas) throw new Error('Slayt görünümü bulunamadı')
      fireEvent.doubleClick(within(canvas).getByText(/Birlikte daha/))
      const editor = screen.getByRole('dialog', { name: 'Metni düzenle' })
      fireEvent.change(within(editor).getByRole('textbox'), { target: { value: 'Kendi başlığım' } })
      fireEvent.click(within(editor).getByRole('button', { name: 'Değişiklikleri uygula' }))
      expect(canvas.textContent).toContain('Kendi başlığım')
      openStrategy()
      expect(canvas.textContent).toContain('Birlikte daha')
      expect(canvas.textContent).not.toContain('Kendi başlığım')
    })
  })

  it('updates chart measurements independently for each chart type', () => {
    const { container } = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /^Grafik$/ }))
    fireEvent.change(screen.getByLabelText(/Sütun genişliği/), { target: { value: '35' } })
    expect(container.querySelector<HTMLElement>('.main-area .chart-column b')?.style.width).toBe('35%')

    fireEvent.click(screen.getByRole('button', { name: /^Pasta$/ }))
    fireEvent.change(screen.getByLabelText(/Pasta boyutu/), { target: { value: '90' } })
    fireEvent.change(screen.getByLabelText(/Bilgi kutusu genişliği/), { target: { value: '55' } })
    expect(container.querySelector<HTMLElement>('.main-area .chart-pie')?.style.width).toBe('90%')
    expect(container.querySelector<HTMLElement>('.main-area .chart-pie-wrap')?.style.gridTemplateColumns).toContain('55fr')
  })

  it('includes chart type and formatting in the PDF output', () => {
    const write = vi.spyOn(document, 'write').mockImplementation(() => {})
    vi.spyOn(document, 'close').mockImplementation(() => {})
    vi.spyOn(window, 'open').mockReturnValue(window)
    vi.spyOn(window, 'focus').mockImplementation(() => {})
    vi.spyOn(window, 'print').mockImplementation(() => {})
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /^Grafik$/ }))
    fireEvent.change(screen.getByLabelText('Grafik başlığı'), { target: { value: '<Satışlar>' } })
    fireEvent.change(screen.getByLabelText('Başlık yazı tipi'), { target: { value: 'Georgia' } })
    fireEvent.click(screen.getByRole('button', { name: /^Halka$/ }))
    fireEvent.change(screen.getByLabelText(/Bilgi kutusu genişliği/), { target: { value: '55' } })
    fireEvent.click(screen.getByRole('button', { name: /^PDF$/ }))
    const html = write.mock.calls[0]?.[0]
    expect(html).toContain('chart-type-donut')
    expect(html).toContain('&lt;Satışlar&gt;')
    expect(html).toContain('font-family:Georgia')
    expect(html).toContain('55fr')
  })
})
