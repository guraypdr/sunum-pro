export const shapeOptions = [
  { id: 'rounded', name: 'Yuvarlatılmış dikdörtgen' },
  { id: 'rectangle', name: 'Dikdörtgen' },
  { id: 'ellipse', name: 'Daire / oval' },
  { id: 'triangle', name: 'Üçgen' },
  { id: 'diamond', name: 'Baklava' },
  { id: 'arrow', name: 'Ok' },
  { id: 'star', name: 'Yıldız' },
  { id: 'heart', name: 'Kalp' },
  { id: 'icon', name: 'İkon' },
] as const

export const iconOptions = [
  { id: 'star', name: 'Yıldız' },
  { id: 'heart', name: 'Kalp' },
  { id: 'leaf', name: 'Yaprak' },
  { id: 'lightbulb', name: 'Fikir' },
  { id: 'chart', name: 'Grafik' },
  { id: 'target', name: 'Hedef' },
  { id: 'users', name: 'Ekip' },
  { id: 'calendar', name: 'Takvim' },
  { id: 'book', name: 'Kitap' },
  { id: 'check', name: 'Onay' },
  { id: 'rocket', name: 'Roket' },
  { id: 'globe', name: 'Dünya' },
] as const

export type ShapeType = typeof shapeOptions[number]['id']
export type ShapeIcon = typeof iconOptions[number]['id']

export const isShapeType = (value: unknown): value is ShapeType => shapeOptions.some((item) => item.id === value)
export const isShapeIcon = (value: unknown): value is ShapeIcon => iconOptions.some((item) => item.id === value)
