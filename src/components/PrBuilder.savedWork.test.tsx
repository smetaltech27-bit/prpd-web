import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SavedPrWork } from '../features/pr/savedWork'
import { downloadSavedPrWork } from '../features/pr/savedWork'
import type { MaterialItem } from '../types/domain'
import { PrBuilder } from './PrBuilder'

vi.mock('../features/pr/savedWork', async (importOriginal) => ({
  ...await importOriginal<typeof import('../features/pr/savedWork')>(),
  downloadSavedPrWork: vi.fn(() => 'PRPD-test.json'),
}))

const material: MaterialItem = {
  id: 'raw-1', itemFg: 'TM4207A', partName: 'PRESS PLATE', spec: 'AG600L', drawingNo: '',
  orderCode: '421143', vendor: 'Vendor A', materialType: 'Brass', dimension: '12mm', unitPrice: 1340, usage: 1,
}

const rawWork: SavedPrWork = {
  format: 'prpd-pr-work', version: 1, kind: 'raw_material', savedAt: '2026-12-09T08:00:00.000Z',
  fields: { itemFg: 'TM4207A', productionQuantity: 2, dueDate: '2027-01-02', query: '', vendorFilter: '' },
  lines: [{ id: 'raw-1', lineId: 'raw-1-1-0', itemFg: 'TM4207A', namePart: 'PRESS PLATE', vendor: 'Vendor A', quantity: 4, unitPrice: 1500, dueDate: '2027-01-02' }],
}

function upload(work: SavedPrWork) {
  const file = new File([JSON.stringify(work)], 'saved-work.json', { type: 'application/json' })
  Object.defineProperty(file, 'text', { value: () => Promise.resolve(JSON.stringify(work)) })
  fireEvent.change(screen.getByLabelText('เลือกไฟล์งาน PRPD'), { target: { files: [file] } })
}

describe('PR work save and open', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
    vi.restoreAllMocks()
  })

  it('downloads the current raw-material work before reserving a PR number', () => {
    render(<PrBuilder category="Raw Material" items={[material]} />)
    fireEvent.change(screen.getByLabelText('Item FG *'), { target: { value: 'TM4207A' } })
    fireEvent.change(screen.getByLabelText('Due Date *'), { target: { value: '2027-01-02' } })
    fireEvent.click(screen.getByRole('button', { name: 'ดึงข้อมูล' }))
    const row = screen.getByText('PRESS PLATE').closest('tr') as HTMLTableRowElement
    fireEvent.change(within(row).getAllByRole('spinbutton')[1], { target: { value: '1500' } })
    fireEvent.click(screen.getByRole('button', { name: 'บันทึกงาน' }))

    expect(downloadSavedPrWork).toHaveBeenCalledOnce()
    const work = vi.mocked(downloadSavedPrWork).mock.calls[0][0]
    expect(work.kind).toBe('raw_material')
    expect(work.lines[0].unitPrice).toBe(1500)
    expect(work.lines[0].dueDate).toBe('2027-01-02')
    expect(JSON.stringify(work)).not.toContain('pr_number')
  })

  it('opens a saved file and preserves the selected line, price, and date', async () => {
    render(<PrBuilder category="Raw Material" items={[material]} />)
    upload(rawWork)
    await waitFor(() => expect(screen.getByText('เปิดไฟล์ saved-work.json แล้ว ตรวจ Due Date และข้อมูลรายการก่อนพิมพ์')).toBeInTheDocument())
    expect(screen.getByLabelText('Item FG *')).toHaveValue('TM4207A')
    expect(screen.getByLabelText('Due Date *')).toHaveValue('2027-01-02')
    const row = screen.getByText('PRESS PLATE').closest('tr') as HTMLTableRowElement
    expect(within(row).getAllByRole('spinbutton')[0]).toHaveValue(4)
    expect(within(row).getAllByRole('spinbutton')[1]).toHaveValue(1500)
  })

  it('allows an expired saved due date to be corrected before preview', async () => {
    render(<PrBuilder category="Raw Material" items={[material]} />)
    upload({
      ...rawWork,
      fields: { ...rawWork.fields, dueDate: '2026-01-02' },
      lines: rawWork.lines.map((line) => ({ ...line, dueDate: '2026-01-02' })),
    })
    await waitFor(() => expect(screen.getByText('PRESS PLATE')).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }))
    expect(screen.getByText(/Due Date ต้องไม่ย้อนหลัง/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Due Date *'), { target: { value: '2027-01-02' } })
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }))
    expect(screen.getByRole('dialog', { name: 'PR Preview' })).toBeInTheDocument()
  })

  it('keeps current work when the user declines replacement', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<PrBuilder category="Raw Material" items={[material]} />)
    fireEvent.change(screen.getByLabelText('Item FG *'), { target: { value: 'CURRENT' } })
    upload(rawWork)
    await waitFor(() => expect(window.confirm).toHaveBeenCalledOnce())
    expect(screen.getByLabelText('Item FG *')).toHaveValue('CURRENT')
    expect(screen.queryByText('PRESS PLATE')).not.toBeInTheDocument()
  })

  it('shows saved equipment even if its master item is no longer loaded', async () => {
    render(<PrBuilder category="Equipment" items={[]} />)
    upload({ ...rawWork, kind: 'factory_supply', lines: [{ ...rawWork.lines[0], id: 'equipment-1', lineId: 'equipment-1' }] })
    await waitFor(() => expect(screen.getByText('PRESS PLATE')).toBeInTheDocument())
    const row = screen.getByText('PRESS PLATE').closest('tr') as HTMLTableRowElement
    expect(within(row).getByRole('checkbox')).toBeChecked()
    expect(within(row).getAllByRole('spinbutton')[0]).toHaveValue(1500)
  })

  it('rejects a file for the other PR category without replacing the current form', async () => {
    render(<PrBuilder category="Equipment" items={[]} />)
    upload(rawWork)
    await waitFor(() => expect(screen.getByText(/ไฟล์นี้เป็นงาน Raw Material/)).toBeInTheDocument())
    expect(screen.queryByText('PRESS PLATE')).not.toBeInTheDocument()
  })
})
