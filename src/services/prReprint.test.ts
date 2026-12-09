import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getSubmittedPrsForReprint } from './prpdRepository'

const mocks = vi.hoisted(() => ({ from: vi.fn() }))
vi.mock('../lib/supabase', () => ({ supabase: { from: mocks.from }, settingsSupabase: null }))

function query(data: unknown[]) {
  return {
    select: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(),
    then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data, error: null }).then(resolve),
  }
}

describe('stored PR reprint data', () => {
  beforeEach(() => vi.resetAllMocks())

  it('loads every stored line in original order across short pages', async () => {
    const header = query([{
      id: 'pr-1', pr_number: 'PR-2608-0001', request_kind: 'raw_material',
      request_date: '2026-08-28', vendor_name: 'Vendor A', requester_name: 'Requester A',
    }])
    const first = query([{
      id: 'line-1', purchase_request_id: 'pr-1', raw_material_id: 'rm-1', factory_supply_id: null,
      item_fg: 'FG-1', code_order_rm: 'RM-1', name_part: 'Part 1', material_or_supply_type: 'SS400',
      spec: 'SPEC-1', dwg_no: null, dimension: '10 mm', fg_qty: 3, quantity: 2,
      unit_price: 120, due_date: '2026-08-29', comment: 'Original',
    }])
    const second = query([{
      id: 'line-2', purchase_request_id: 'pr-1', raw_material_id: 'rm-2', factory_supply_id: null,
      item_fg: 'FG-2', code_order_rm: 'RM-2', name_part: 'Part 2', material_or_supply_type: 'SS400',
      spec: 'SPEC-2', dwg_no: null, dimension: '20 mm', fg_qty: 3, quantity: 1,
      unit_price: 150, due_date: '2026-08-29', comment: null,
    }])
    const end = query([])
    mocks.from.mockReturnValueOnce(header).mockReturnValueOnce(first).mockReturnValueOnce(second).mockReturnValueOnce(end)

    const result = await getSubmittedPrsForReprint(['pr-1'])

    expect(result).toHaveLength(1)
    expect(result[0].prNumber).toBe('PR-2608-0001')
    expect(result[0].requestedBy).toBe('Requester A')
    expect(result[0].items.map((item) => item.namePart)).toEqual(['Part 1', 'Part 2'])
    expect(result[0].items[0]).toMatchObject({ dimension: '10 mm', quantity: 2, unitPrice: 120, comment: 'Original' })
    expect(header.eq).toHaveBeenCalledWith('status', 'submitted')
    expect([first, second, end].map((page) => page.range.mock.calls[0])).toEqual([[0, 499], [1, 500], [2, 501]])
    expect(first.order.mock.calls).toEqual([['purchase_request_id'], ['line_no'], ['id']])
    expect(mocks.from.mock.calls.map(([table]) => table)).toEqual([
      'purchase_requests', 'purchase_request_lines', 'purchase_request_lines', 'purchase_request_lines',
    ])
  })
})
