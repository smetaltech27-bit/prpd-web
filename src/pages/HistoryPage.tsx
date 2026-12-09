import { FileSpreadsheet, Filter, LoaderCircle, Printer, Search, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { PageHeader } from '../components/AppShell'
import { PasswordModal } from '../components/PasswordModal'
import { downloadHistoryWorkbook } from '../features/pr/historyExport'
import { paginateVendorItems, PrPrintDocument } from '../features/pr'
import { lockSettings, unlockSettings, type SettingsUnlockResult } from '../services/settingsAccess'
import { deletePurchaseRequestHistory, getSubmittedPrsForReprint, searchPrHistory, type PrHistoryLine, type PrReprintRequest } from '../services/prpdRepository'

type HistoryTab = 'raw_material' | 'factory_supply'

function displayDate(value: string): string {
  if (!value) return '-'
  const [year, month, day] = value.split('-')
  return year && month && day ? `${day}/${month}/${year}` : value
}

export function HistoryPage() {
  const [tab, setTab] = useState<HistoryTab>('raw_material')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [prNumber, setPrNumber] = useState('')
  const [vendor, setVendor] = useState('')
  const [itemFg, setItemFg] = useState('')
  const [codeOrderRm, setCodeOrderRm] = useState('')
  const [rows, setRows] = useState<PrHistoryLine[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [selectedPrIds, setSelectedPrIds] = useState<Set<string>>(new Set())
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [reprintLoading, setReprintLoading] = useState(false)
  const [reprintRequests, setReprintRequests] = useState<PrReprintRequest[] | null>(null)
  const reprintButtonRef = useRef<HTMLButtonElement>(null)
  const reprintCloseRef = useRef<HTMLButtonElement>(null)
  const reprintPrintRef = useRef<HTMLButtonElement>(null)
  const selectAllRef = useRef<HTMLInputElement>(null)
  const visiblePrIds = [...new Set(rows.map((row) => row.prId))]
  const allSelected = visiblePrIds.length > 0 && visiblePrIds.every((id) => selectedPrIds.has(id))
  const someSelected = visiblePrIds.some((id) => selectedPrIds.has(id))

  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = someSelected && !allSelected
  }, [allSelected, someSelected])

  useEffect(() => {
    if (!reprintRequests) return
    reprintCloseRef.current?.focus()
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeReprintPreview()
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [reprintRequests])

  function closeReprintPreview() {
    setReprintRequests(null)
    reprintButtonRef.current?.focus()
  }

  async function load() {
    if (dateFrom && dateTo && dateFrom > dateTo) {
      setRows([])
      setSelectedPrIds(new Set())
      setError('วันที่เริ่มต้นต้องไม่อยู่หลังวันที่สิ้นสุด กรุณาเลือกช่วงวันที่ใหม่')
      return
    }
    setLoading(true)
    setError('')
    setSelectedPrIds(new Set())
    try {
      setRows(await searchPrHistory({ kind: tab, dateFrom, dateTo, prNumber, vendor, itemFg, codeOrderRm }))
    } catch (reason) {
      setRows([])
      setError(reason instanceof Error ? reason.message : 'ค้นหาประวัติไม่สำเร็จ')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [tab])

  function submit(event: FormEvent) {
    event.preventDefault()
    void load()
  }

  function togglePr(prId: string) {
    setSelectedPrIds((current) => {
      const next = new Set(current)
      if (next.has(prId)) next.delete(prId)
      else next.add(prId)
      return next
    })
  }

  function toggleAll() {
    setSelectedPrIds(allSelected ? new Set() : new Set(visiblePrIds))
  }

  async function openReprintPreview() {
    const ids = visiblePrIds.filter((id) => selectedPrIds.has(id))
    if (!ids.length) return
    setReprintLoading(true)
    setError('')
    setNotice('')
    try {
      setReprintRequests(await getSubmittedPrsForReprint(ids))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'โหลดเอกสาร PR ไม่สำเร็จ กรุณาลองอีกครั้ง')
    } finally {
      setReprintLoading(false)
    }
  }

  async function confirmDelete(password: string): Promise<SettingsUnlockResult> {
    const access = await unlockSettings(password)
    if (!access.ok) return access
    try {
      const result = await deletePurchaseRequestHistory([...selectedPrIds])
      setDeleteOpen(false)
      setNotice(`ลบประวัติ ${result.deletedRequests} เลข PR รวม ${result.deletedLines} รายการแล้ว เลข PR ถัดไปยังรันต่อเนื่องตามเดิม`)
      await load()
    } catch (reason) {
      setDeleteOpen(false)
      setError(reason instanceof Error ? reason.message : 'ลบประวัติ PR ไม่สำเร็จ')
    } finally {
      await lockSettings()
      window.dispatchEvent(new Event('prpd-settings-lock'))
    }
    return { ok: true }
  }

  return <div className="page">
    <PageHeader eyebrow="MANAGEMENT" title="PR History" description="ประวัติแบบรายบรรทัดตามเอกสารเดิม แยก Raw Material และวัสดุอุปกรณ์" />
    <section className="card history-card">
      <div className="tab-bar" role="tablist">
        <button className={tab === 'raw_material' ? 'active' : ''} disabled={reprintLoading} onClick={() => setTab('raw_material')}>ประวัติ Raw Material</button>
        <button className={tab === 'factory_supply' ? 'active' : ''} disabled={reprintLoading} onClick={() => setTab('factory_supply')}>ประวัติวัสดุอุปกรณ์</button>
      </div>
      <form className="history-filters" onSubmit={submit}>
        <label><span>จากวันที่</span><input name="dateFrom" type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} /></label>
        <label><span>ถึงวันที่</span><input name="dateTo" type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} /></label>
        <label><span>เลข PR</span><input value={prNumber} onChange={(event) => setPrNumber(event.target.value)} placeholder="PR-2608-…" /></label>
        <label><span>Vendor</span><input value={vendor} onChange={(event) => setVendor(event.target.value)} /></label>
        {tab === 'raw_material' && <label><span>Item FG</span><input value={itemFg} onChange={(event) => setItemFg(event.target.value)} /></label>}
        <label><span>Code RM</span><input value={codeOrderRm} onChange={(event) => setCodeOrderRm(event.target.value)} /></label>
        <button className="button button-primary" disabled={loading || reprintLoading}>{loading ? <LoaderCircle className="spin" /> : <Search size={17} />}{loading ? 'กำลังค้นหา…' : 'ค้นหา'}</button>
        <button className="button button-secondary" type="button" onClick={() => { setDateFrom(''); setDateTo(''); setPrNumber(''); setVendor(''); setItemFg(''); setCodeOrderRm(''); setError('') }}><Filter size={17} /> ล้างตัวกรอง</button>
        <button className="button button-secondary" type="button" disabled={loading || !rows.length} onClick={() => downloadHistoryWorkbook(rows, tab)}><FileSpreadsheet size={17} /> Export Excel</button>
      </form>
      <div className="history-selection-toolbar">
        <label><input ref={selectAllRef} type="checkbox" checked={allSelected} disabled={!visiblePrIds.length || loading || reprintLoading} onChange={toggleAll} /> เลือกทั้งหมด</label>
        <span aria-live="polite">เลือกแล้ว {selectedPrIds.size} เลข PR</span>
        <button ref={reprintButtonRef} className="button button-primary" type="button" disabled={!selectedPrIds.size || loading || reprintLoading} onClick={() => void openReprintPreview()}>{reprintLoading ? <LoaderCircle aria-hidden="true" className="spin" size={17} /> : <Printer aria-hidden="true" size={17} />}{reprintLoading ? 'กำลังโหลดเอกสาร…' : 'พิมพ์ PR ที่เลือก'}</button>
        <button className="button button-danger" type="button" disabled={!selectedPrIds.size || loading || reprintLoading} onClick={() => setDeleteOpen(true)}><Trash2 size={17} /> ลบประวัติที่เลือก</button>
      </div>
      {notice && <div className="flow-notice success">{notice}</div>}
      {error && <div className="flow-notice error" role="alert">{error}</div>}
      <div className="table-wrap history-lines-wrap"><table className="data-table history-lines-table"><thead><tr>
        <th className="history-select-column"><input type="checkbox" aria-label="เลือกทั้งหมดในตาราง" checked={allSelected} disabled={!visiblePrIds.length || loading || reprintLoading} onChange={toggleAll} /></th><th>No.</th><th>Date</th><th>PR Number</th><th>Vendor</th>{tab === 'raw_material' && <th>Item FG</th>}<th>Code RM</th><th>Name Part</th><th>Type</th><th>Spec</th>{tab === 'raw_material' && <th>จำนวนผลิต</th>}<th>Q’ty</th><th>Price</th><th>Due Date</th><th>Comment</th>
      </tr></thead><tbody>
        {rows.map((row, index) => <tr key={row.lineId} className={selectedPrIds.has(row.prId) ? 'selected-row' : ''}><td className="history-select-column"><input type="checkbox" aria-label={`เลือก ${row.prNumber} รายการ ${index + 1}`} checked={selectedPrIds.has(row.prId)} disabled={reprintLoading} onChange={() => togglePr(row.prId)} /></td><td>{index + 1}</td><td>{displayDate(row.requestDate)}</td><td><strong className="link-text">{row.prNumber}</strong></td><td>{row.vendorName}</td>{tab === 'raw_material' && <td>{row.itemFg || '-'}</td>}<td>{row.codeOrderRm || '-'}</td><td>{row.namePart}</td><td>{row.materialType || '-'}</td><td>{row.spec || '-'}</td>{tab === 'raw_material' && <td>{row.fgQty ?? '-'}</td>}<td>{row.quantity}</td><td>{row.unitPrice.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td><td>{displayDate(row.dueDate)}</td><td>{row.comment || '-'}</td></tr>)}
      </tbody></table></div>
      {!loading && !rows.length && !error && <p className="no-results">ไม่พบประวัติ PR ตามเงื่อนไขที่ระบุ</p>}
    </section>
    <PasswordModal
      open={deleteOpen}
      onClose={() => setDeleteOpen(false)}
      onUnlock={confirmDelete}
      eyebrow="Danger zone"
      title="ยืนยันการลบประวัติ PR"
      description={`กำลังลบ ${selectedPrIds.size} เลข PR พร้อมรายการทั้งหมด การลบนี้ย้อนกลับไม่ได้ กรุณากรอกรหัสผ่าน Settings Admin เพื่อยืนยัน`}
      submitLabel="ยืนยันและลบ"
      danger
    />
    {reprintRequests && createPortal(
      <div className="pr-preview-overlay pr-history-preview-overlay" role="dialog" aria-modal="true" aria-labelledby="history-reprint-title" onKeyDown={(event) => {
        if (event.key !== 'Tab') return
        if (event.shiftKey && document.activeElement === reprintCloseRef.current) {
          event.preventDefault()
          reprintPrintRef.current?.focus()
        } else if (!event.shiftKey && document.activeElement === reprintPrintRef.current) {
          event.preventDefault()
          reprintCloseRef.current?.focus()
        }
      }}>
        <div className="pr-preview-panel">
          <header className="pr-preview-toolbar no-print">
            <button ref={reprintCloseRef} className="button button-secondary" type="button" onClick={closeReprintPreview}><X aria-hidden="true" size={17} /> กลับไปประวัติ</button>
            <div><strong id="history-reprint-title">ตัวอย่างพิมพ์ PR เดิม</strong><span>{reprintRequests.length} เลข PR • ใช้ข้อมูลและเลขที่บันทึกไว้</span></div>
            <button ref={reprintPrintRef} className="button button-primary" type="button" onClick={() => window.print()}><Printer aria-hidden="true" size={17} /> พิมพ์เอกสาร</button>
          </header>
          <div className="pr-preview-body">
            <div className="pr-preview-pages pr-history-print-pages">
              {reprintRequests.map((request) => <PrPrintDocument
                key={request.id}
                draft={{
                  kind: request.kind === 'raw_material' ? 'raw-material' : 'equipment',
                  prNumber: request.prNumber,
                  requestDate: request.requestDate,
                  requestedBy: request.requestedBy,
                  items: request.items,
                }}
                pages={paginateVendorItems(request.vendorName, request.items)}
                logoUrl={`${import.meta.env.BASE_URL}logo-smt.jpg`}
              />)}
            </div>
          </div>
        </div>
      </div>,
      document.body,
    )}
  </div>
}
