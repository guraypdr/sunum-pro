import type { DataStyle } from './data-style'
import type { ShapeIcon, ShapeType } from './shape-options'

export type ObjectKind = 'text' | 'shape' | 'table' | 'chart' | 'group'
export type SlideTransition = 'none' | 'fade' | 'slide-left' | 'slide-right' | 'zoom'
export type ChartType = 'column' | 'bar' | 'line' | 'area' | 'pie' | 'donut'
export type TableStyle = 'standard' | 'striped' | 'minimal' | 'bordered'

export type SlideObject = DataStyle & {
  id: string
  kind: ObjectKind
  x: number
  y: number
  width: number
  height: number
  text: string
  color: string
  background: string
  animation: string
  fontSize: number
  chartType?: ChartType
  tableStyle?: TableStyle
  title?: string
  shapeType?: ShapeType
  iconName?: ShapeIcon
  children?: SlideObject[]
  groupWidth?: number
  groupHeight?: number
}

export type Slide = {
  id: string
  title: string
  background: string
  objects: SlideObject[]
  notes: string
  transition?: SlideTransition
  transitionDuration?: number
}

export type PresentationFile = {
  version: 1
  name: string
  slides: Slide[]
}
