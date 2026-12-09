import type { PrLineItem } from './types'
import { bangkokToday } from './dueDate'

export type SavedWorkKind = 'raw_material' | 'factory_supply'

export interface SavedPrWork {
  format: 'prpd-pr-work'
  version: 1
  kind: SavedWorkKind
  savedAt: string
  fields: {
    itemFg: string
    productionQuantity: number
    dueDate: string
    query: string
    vendorFilter: string
  }
  lines: PrLineItem[]
}

export const MAX_SAVED_WORK_BYTES = 5 * 1024 * 1024

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('ไฟล์งานไม่ถูกต้อง กรุณาเลือกไฟล์ที่บันทึกจากระบบ PRPD')
  return value as Record<string, unknown>
}

function text(value: unknown): string {
  if (typeof value !== 'string') throw new Error('ข้อมูลในไฟล์งานไม่ครบหรือรูปแบบไม่ถูกต้อง')
  return value
}

function number(value: unknown, minimum: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum) {
    throw new Error('ตัวเลขในไฟล์งานไม่ถูกต้อง กรุณาเลือกไฟล์งานใหม่')
  }
  return value
}

function optionalText(value: unknown): string | undefined {
  return value === undefined ? undefined : text(value)
}

function optionalNumber(value: unknown, minimum: number): number | undefined {
  return value === undefined ? undefined : number(value, minimum)
}

function date(value: unknown): string {
  const result = text(value)
  const parsed = Date.parse(`${result}T00:00:00Z`)
  if (result && (!/^\d{4}-\d{2}-\d{2}$/.test(result) || Number.isNaN(parsed) || new Date(parsed).toISOString().slice(0, 10) !== result)) {
    throw new Error('Due Date ในไฟล์งานไม่ถูกต้อง กรุณาเลือกไฟล์งานใหม่')
  }
  return result
}

function parseLine(value: unknown): PrLineItem {
  const line = object(value)
  const id = text(line.id)
  const lineId = text(line.lineId)
  if (!id.trim() || !lineId.trim()) throw new Error('รายการในไฟล์งานไม่มีรหัสอ้างอิง กรุณาเลือกไฟล์งานใหม่')
  return {
    id,
    lineId,
    itemFg: text(line.itemFg),
    namePart: text(line.namePart),
    vendor: text(line.vendor),
    quantity: number(line.quantity, 0),
    spec: optionalText(line.spec),
    drawingNo: optionalText(line.drawingNo),
    codeOrder: optionalText(line.codeOrder),
    materialType: optionalText(line.materialType),
    dimension: optionalText(line.dimension),
    unitPrice: optionalNumber(line.unitPrice, 0),
    usage: optionalNumber(line.usage, 0),
    comment: optionalText(line.comment),
    fgQuantity: optionalNumber(line.fgQuantity, 0),
    dueDate: line.dueDate === undefined ? undefined : date(line.dueDate),
  }
}

export function parseSavedPrWork(content: string): SavedPrWork {
  let decoded: unknown
  try {
    decoded = JSON.parse(content)
  } catch {
    throw new Error('อ่านไฟล์งานไม่ได้ กรุณาเลือกไฟล์ .json ที่บันทึกจากระบบ PRPD')
  }
  const work = object(decoded)
  if (work.format !== 'prpd-pr-work' || work.version !== 1 || (work.kind !== 'raw_material' && work.kind !== 'factory_supply')) {
    throw new Error('ไฟล์นี้ไม่ใช่ไฟล์งาน PRPD รุ่นที่รองรับ กรุณาเลือกไฟล์งานใหม่')
  }
  const fields = object(work.fields)
  if (!Array.isArray(work.lines) || work.lines.length > 5000) throw new Error('จำนวนรายการในไฟล์งานไม่ถูกต้อง')
  const lines = work.lines.map(parseLine)
  if (new Set(lines.map((line) => line.lineId)).size !== lines.length) throw new Error('ไฟล์งานมีรายการซ้ำ กรุณาเลือกไฟล์งานใหม่')
  if (work.kind === 'factory_supply' && new Set(lines.map((line) => line.id)).size !== lines.length) {
    throw new Error('ไฟล์งานอุปกรณ์มีรายการซ้ำ กรุณาเลือกไฟล์งานใหม่')
  }
  return {
    format: 'prpd-pr-work',
    version: 1,
    kind: work.kind,
    savedAt: text(work.savedAt),
    fields: {
      itemFg: text(fields.itemFg),
      productionQuantity: number(fields.productionQuantity, 1),
      dueDate: date(fields.dueDate),
      query: text(fields.query),
      vendorFilter: text(fields.vendorFilter),
    },
    lines,
  }
}

export function downloadSavedPrWork(work: SavedPrWork): string {
  const filename = `PRPD-PR-Draft-${work.kind === 'raw_material' ? 'Raw-Material' : 'Equipment'}-${bangkokToday()}.json`
  const blob = new Blob([JSON.stringify(work, null, 2)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  try {
    link.click()
  } finally {
    link.remove()
  }
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  return filename
}
