import { afterEach, describe, expect, it, vi } from 'vitest'
import { downloadSavedPrWork, parseSavedPrWork, type SavedPrWork } from './savedWork'

const savedWork: SavedPrWork = {
  format: 'prpd-pr-work',
  version: 1,
  kind: 'raw_material',
  savedAt: '2026-12-09T08:00:00.000Z',
  fields: { itemFg: 'TM4207A', productionQuantity: 2, dueDate: '2027-01-02', query: '', vendorFilter: '' },
  lines: [{ id: 'raw-1', lineId: 'raw-1-1-0', itemFg: 'TM4207A', namePart: 'PRESS PLATE', vendor: 'Vendor A', quantity: 3, unitPrice: 1340, dueDate: '2027-01-02' }],
}

describe('saved PR work file', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('restores form fields and line edits from a JSON round trip', () => {
    expect(parseSavedPrWork(JSON.stringify(savedWork))).toEqual(savedWork)
  })

  it('rejects unrelated files, duplicate lines, and invalid dates', () => {
    expect(() => parseSavedPrWork(JSON.stringify({ ...savedWork, format: 'other' }))).toThrow('ไฟล์นี้ไม่ใช่ไฟล์งาน PRPD')
    expect(() => parseSavedPrWork(JSON.stringify({ ...savedWork, lines: [...savedWork.lines, savedWork.lines[0]] }))).toThrow('ไฟล์งานมีรายการซ้ำ')
    expect(() => parseSavedPrWork(JSON.stringify({ ...savedWork, fields: { ...savedWork.fields, dueDate: '2027-02-31' } }))).toThrow('Due Date ในไฟล์งานไม่ถูกต้อง')
  })

  it('starts a local JSON download with a clear filename', () => {
    vi.useFakeTimers()
    const createObjectURL = vi.fn(() => 'blob:prpd-test')
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL: vi.fn() })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.href).toBe('blob:prpd-test')
      expect(this.download).toMatch(/^PRPD-PR-Draft-Raw-Material-\d{4}-\d{2}-\d{2}\.json$/)
    })
    const filename = downloadSavedPrWork(savedWork)
    expect(filename).toMatch(/^PRPD-PR-Draft-Raw-Material-\d{4}-\d{2}-\d{2}\.json$/)
    expect(createObjectURL).toHaveBeenCalledWith(expect.objectContaining({ type: 'application/json;charset=utf-8' }))
    expect(click).toHaveBeenCalledOnce()
    vi.runAllTimers()
  })
})
