import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { MaterialItem } from '../types/domain'
import { PrBuilder } from './PrBuilder'

const rawMaterial: MaterialItem = {
  id: 'raw-1',
  itemFg: 'TM4207A',
  partName: 'PRESS PLATE',
  spec: 'AG600L',
  drawingNo: 'DWG-001',
  orderCode: '421143',
  vendor: 'พีเจเอส 149',
  materialType: 'Brass',
  dimension: '12mm. X 105mm. X 240mm.',
  unitPrice: 1340,
  usage: 1,
}

describe('Raw Material PR search clearing', () => {
  afterEach(cleanup)

  it('clears only the search inputs and keeps the selected raw-material lines', () => {
    render(<PrBuilder category="Raw Material" items={[rawMaterial]} />)

    const actionLabels = Array.from(document.querySelectorAll('.legacy-pr-input-actions button'))
      .map((button) => button.textContent?.trim())
    expect(actionLabels).toEqual(['ล้างข้อมูล', 'ดึงข้อมูล'])

    fireEvent.change(screen.getByLabelText('Item FG *'), { target: { value: 'TM4207A' } })
    fireEvent.change(screen.getByLabelText('จำนวนที่ต้องการผลิต (ชิ้น) *'), { target: { value: '2' } })
    fireEvent.change(screen.getByLabelText('Due Date *'), { target: { value: '2027-01-02' } })
    fireEvent.click(screen.getByRole('button', { name: 'ดึงข้อมูล' }))

    expect(screen.getByText('PRESS PLATE')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Dimension' })).toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Spec' })).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Due Date' })).not.toBeInTheDocument()
    expect(screen.getByText('12mm. X 105mm. X 240mm.')).toBeInTheDocument()
    expect(document.querySelectorAll('.raw-material-table input[type="date"]')).toHaveLength(0)

    const dataRow = screen.getByText('PRESS PLATE').closest('tr')
    expect(dataRow).not.toBeNull()
    const cells = within(dataRow as HTMLTableRowElement).getAllByRole('cell')
    expect([0, 2, 3, 5, 7, 8, 9, 11].every((index) => cells[index].classList.contains('raw-material-cell-center'))).toBe(true)
    expect([1, 4, 6, 10].every((index) => !cells[index].classList.contains('raw-material-cell-center'))).toBe(true)
    expect(cells.map((cell) => cell.getAttribute('data-label'))).toEqual(['No.', 'Vendor', 'Item FG', 'Code RM', 'Name Part', 'Type', 'Dimension', 'จำนวนผลิต', 'Q’ty', 'Price', 'Comment', 'จัดการ'])

    fireEvent.change(screen.getByLabelText('Item FG *'), { target: { value: 'TM4207A' } })
    fireEvent.change(screen.getByLabelText('จำนวนที่ต้องการผลิต (ชิ้น) *'), { target: { value: '3' } })
    fireEvent.click(screen.getByRole('button', { name: 'ล้างข้อมูล' }))

    expect(screen.getByLabelText('Item FG *')).toHaveValue('')
    expect(screen.getByLabelText('จำนวนที่ต้องการผลิต (ชิ้น) *')).toHaveValue(1)
    expect(screen.getByLabelText('Due Date *')).toHaveValue('')
    expect(screen.getByText('PRESS PLATE')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'ล้างข้อมูล' })).toHaveLength(1)
  })

  it('shows only the Dimension value in the raw-material print column', () => {
    render(<PrBuilder category="Raw Material" items={[rawMaterial]} />)

    fireEvent.change(screen.getByLabelText('Item FG *'), { target: { value: 'TM4207A' } })
    fireEvent.change(screen.getByLabelText('Due Date *'), { target: { value: '2027-01-02' } })
    fireEvent.click(screen.getByRole('button', { name: 'ดึงข้อมูล' }))
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }))

    const preview = screen.getByRole('dialog', { name: 'PR Preview' })
    expect(within(preview).getByRole('columnheader', { name: 'Dimension' })).toBeInTheDocument()
    expect(within(preview).queryByRole('columnheader', { name: 'Spec' })).not.toBeInTheDocument()
    expect(within(preview).getByText('12mm. X 105mm. X 240mm.')).toBeInTheDocument()
    expect(within(preview).queryByText(/AG600L/)).not.toBeInTheDocument()
  })
})

describe('Equipment PR responsive rows', () => {
  afterEach(cleanup)

  it('keeps labeled selection and editable values in the card-ready row', () => {
    render(<PrBuilder category="Equipment" items={[rawMaterial]} />)
    fireEvent.change(screen.getByLabelText('Due Date *'), { target: { value: '2027-01-02' } })

    const checkbox = screen.getByRole('checkbox', { name: 'เลือก PRESS PLATE' })
    fireEvent.click(checkbox)
    expect(checkbox).toBeChecked()
    expect(screen.getByRole('spinbutton', { name: 'Price PRESS PLATE' })).toHaveValue(1340)
    expect(screen.getByRole('spinbutton', { name: 'Q’ty PRESS PLATE' })).toHaveValue(1)

    const row = checkbox.closest('tr') as HTMLTableRowElement
    expect(within(row).getAllByRole('cell').map((cell) => cell.getAttribute('data-label'))).toEqual(['เลือก', 'Code RM', 'Name Part', 'Spec', 'Dimension', 'Type', 'Vendor', 'Price', 'Q’ty'])
  })
})
