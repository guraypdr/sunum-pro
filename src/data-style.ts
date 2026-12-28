export const titleFonts = ['Varsayılan', 'Arial', 'Georgia', 'Verdana', 'Times New Roman', 'Trebuchet MS'] as const
export type TitleFont = typeof titleFonts[number]
export type TitleAlign = 'left' | 'center' | 'right'

export type DataStyle = {
  titleAlign?: TitleAlign
  titleFont?: TitleFont
  titleFontSize?: number
  titleColor?: string
  titleBold?: boolean
  titleItalic?: boolean
  transparent?: boolean
  borderWidth?: number
  borderColor?: string
  cornerRadius?: number
  barWidth?: number
  barThickness?: number
  pieSize?: number
  legendWidth?: number
  lineWidth?: number
}

export function isDataStyle(value: Record<string, unknown>): boolean {
  const inRange = (key: string, min: number, max: number) =>
    value[key] === undefined || (typeof value[key] === 'number' && Number.isFinite(value[key]) && value[key] >= min && value[key] <= max)
  const color = (key: string) => value[key] === undefined || (typeof value[key] === 'string' && /^#[\da-f]{6}$/i.test(value[key]))
  return (value.titleAlign === undefined || value.titleAlign === 'left' || value.titleAlign === 'center' || value.titleAlign === 'right')
    && (value.titleFont === undefined || (typeof value.titleFont === 'string' && titleFonts.some((font) => font === value.titleFont)))
    && (value.transparent === undefined || typeof value.transparent === 'boolean')
    && (value.titleBold === undefined || typeof value.titleBold === 'boolean')
    && (value.titleItalic === undefined || typeof value.titleItalic === 'boolean')
    && inRange('titleFontSize', 10, 48) && color('titleColor')
    && inRange('borderWidth', 0, 10) && color('borderColor') && inRange('cornerRadius', 0, 80)
    && inRange('barWidth', 10, 100) && inRange('barThickness', 4, 36)
    && inRange('pieSize', 30, 100) && inRange('legendWidth', 15, 60)
    && inRange('lineWidth', 1, 12)
}

export const dataExportCss = `
.export-data{display:flex;flex-direction:column;overflow:hidden;white-space:pre-wrap}
.export-data .data-object-contents{display:flex;flex:1;min-height:0;flex-direction:column;overflow:hidden;border-radius:inherit}
.export-data.canvas-chart{padding:12px 16px}
.export-data .data-object-title{flex:0 0 auto;max-width:100%;padding:6px 10px;overflow:hidden;font-weight:700;line-height:1.2;text-overflow:ellipsis;white-space:nowrap}
.export-data.canvas-chart .data-object-title{padding:0 0 6px}
.export-data table{width:100%;height:0;min-height:0;flex:1;border-collapse:collapse;font-size:13px;background:transparent}
.export-data th,.export-data td{border:1px solid #dde3ef;padding:8px;text-align:left}
.export-data th{background:#eef1ff}
.export-data.table-style-striped tbody tr:nth-child(even) td{background:#f7f8fc}
.export-data.table-style-striped th{background:#e8ecff}
.export-data.table-style-minimal table{border-collapse:separate;border-spacing:0}
.export-data.table-style-minimal th,.export-data.table-style-minimal td{border-width:0 0 1px;border-bottom-color:#e2e7f0}
.export-data.table-style-minimal th{background:transparent;color:#596176;font-weight:750}
.export-data.table-style-bordered table{border:2px solid #cbd3e1}
.export-data.table-style-bordered th,.export-data.table-style-bordered td{border:1px solid #bfc8d8}
.export-data.table-style-bordered th{background:#f0f3ff}
.export-data.transparent-background table,.export-data.transparent-background th,.export-data.transparent-background td{background:transparent}
.export-data .chart-content{width:100%;min-height:0;flex:1}
.export-data .chart-columns{width:100%;height:100%;display:flex;align-items:flex-end;gap:5%}
.export-data .chart-column{flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center}
.export-data .chart-column b{min-height:4px;border-radius:5px 5px 2px 2px}
.export-data .chart-column span{height:20px;padding-top:5px;font-size:10px;color:#64748b}
.export-data .chart-column strong{height:17px;color:#64748b;font-size:10px}
.export-data .chart-horizontal-bars{width:100%;height:100%;display:grid;align-content:center;gap:10px}
.export-data .chart-horizontal-row{display:grid;grid-template-columns:82px 1fr 42px;align-items:center;gap:8px;font-size:11px;color:#64748b}
.export-data .chart-horizontal-row>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.export-data .chart-horizontal-row strong{text-align:right;color:#475569}
.export-data .chart-horizontal-track{overflow:hidden;border-radius:8px;background:#edf1f7}
.export-data .chart-horizontal-track b{display:block;height:100%;min-width:2px;border-radius:8px}
.export-data .chart-line-wrap,.export-data .chart-line-wrap svg{width:100%;height:100%}
.export-data .chart-line-wrap svg{overflow:visible}
.export-data .chart-grid-line{stroke:#e8edf5;stroke-width:1}
.export-data .chart-axis-label{fill:#64748b;font-size:11px}
.export-data .chart-pie-wrap{width:100%;height:100%;container-type:size;display:grid;align-items:center;gap:12px}
.export-data .chart-pie,.export-data .chart-donut{aspect-ratio:1;justify-self:center;border-radius:50%}
.export-data .chart-donut{position:relative;display:grid;place-items:center}
.export-data .chart-donut-segments{position:absolute;inset:0;border-radius:50%;mask:radial-gradient(circle,transparent 0 29%,#000 30%)}
.export-data .chart-donut-center{position:relative;width:58%;aspect-ratio:1;display:grid;place-content:center;text-align:center}
.export-data .chart-donut-center strong{color:#334155;font-size:18px}
.export-data .chart-donut-center span{color:#94a3b8;font-size:9px}
.export-data .chart-legend{display:grid;gap:7px;font-size:10px;color:#64748b}
.export-data .chart-legend span{display:flex;align-items:center;gap:7px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.export-data .chart-legend i{width:8px;height:8px;flex:0 0 8px;border-radius:50%}
`
