import {
  Boxes, ClipboardList, FileCheck2, FileClock, FileImage, FileText, History,
  Menu, PackageSearch, Settings, ShieldCheck, Wrench, X,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { startSettingsIdleLock, unlockSettings } from '../services/settingsAccess'
import { ensureAppSession, type AppSessionState } from '../services/appSession'
import { isSupabaseConfigured } from '../lib/supabase'
import { PasswordModal } from './PasswordModal'

interface AppShellProps { children: ReactNode }

const mainMenu = [
  { path: '/raw-material-pr', label: 'ออกใบสั่งขอซื้อวัตถุดิบ', english: 'Raw Material PR', icon: PackageSearch },
  { path: '/equipment-pr', label: 'ออกใบขอซื้อวัสดุอุปกรณ์', english: 'Equipment PR', icon: Boxes },
  { path: '/work-order', label: 'ออกใบสั่งงาน', english: 'Work Order', icon: Wrench },
]

const documentMenu = [
  { path: '/print/drawing', label: 'พิมพ์แบบงาน', english: 'Print Drawing', icon: FileImage },
  { path: '/print/inprocess', label: 'พิมพ์ใบตรวจระหว่างผลิต', english: 'Print Inprocess Check Sheet', icon: FileClock },
  { path: '/print/qc', label: 'พิมพ์ใบตรวจคุณภาพ', english: 'Print QC Check Sheet', icon: FileCheck2 },
]

function SidebarLabel({ label, english }: { label: string; english: string }) {
  return <span className="nav-label"><span>{label}</span><small>({english})</small></span>
}

export function AppShell({ children }: AppShellProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [hoverOpen, setHoverOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const hoverCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [passwordOpen, setPasswordOpen] = useState(false)
  const [settingsUnlocked, setSettingsUnlocked] = useState(false)
  const [appSession, setAppSession] = useState<AppSessionState>(isSupabaseConfigured ? 'error' : 'demo')
  const navigate = useNavigate()
  const location = useLocation()

  const menuVisible = menuOpen || hoverOpen

  function clearHoverCloseTimer() {
    if (hoverCloseTimer.current) clearTimeout(hoverCloseTimer.current)
    hoverCloseTimer.current = null
  }

  function closeMenu(restoreFocus = false) {
    clearHoverCloseTimer()
    setMenuOpen(false)
    setHoverOpen(false)
    if (restoreFocus) menuButtonRef.current?.focus()
  }

  function openMenuOnHover() {
    if (window.matchMedia('(min-width: 781px) and (hover: hover) and (pointer: fine)').matches) {
      clearHoverCloseTimer()
      setHoverOpen(true)
    }
  }

  function scheduleHoverClose() {
    clearHoverCloseTimer()
    hoverCloseTimer.current = setTimeout(() => setHoverOpen(false), 160)
  }

  useEffect(() => {
    if (!menuVisible) return
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMenu(true)
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [menuVisible])

  useEffect(() => {
    closeMenu()
  }, [location.pathname])

  useEffect(() => () => clearHoverCloseTimer(), [])

  useEffect(() => {
    void ensureAppSession().then(setAppSession)
  }, [])

  useEffect(() => {
    if (!settingsUnlocked) return
    return startSettingsIdleLock(() => {
      setSettingsUnlocked(false)
      if (location.pathname === '/settings') navigate('/raw-material-pr', { replace: true })
    })
  }, [settingsUnlocked, location.pathname, navigate])

  useEffect(() => {
    const handleLock = () => {
      setSettingsUnlocked(false)
      if (location.pathname === '/settings') navigate('/raw-material-pr', { replace: true })
    }
    window.addEventListener('prpd-settings-lock', handleLock)
    return () => window.removeEventListener('prpd-settings-lock', handleLock)
  }, [location.pathname, navigate])

  useEffect(() => {
    if (location.pathname === '/settings' && !settingsUnlocked && !passwordOpen) setPasswordOpen(true)
  }, [location.pathname, passwordOpen, settingsUnlocked])

  function handleSettingsClick() {
    closeMenu()
    if (settingsUnlocked) navigate('/settings')
    else setPasswordOpen(true)
  }

  async function handleUnlock(password: string) {
    const result = await unlockSettings(password)
    if (result.ok) {
      setSettingsUnlocked(true)
      setPasswordOpen(false)
      navigate('/settings')
    }
    return result
  }

  const navItem = ({ path, label, english, icon: Icon }: typeof mainMenu[number]) => (
    <NavLink key={path} to={path} onClick={() => closeMenu()} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
      <Icon size={19} strokeWidth={1.9} /><SidebarLabel label={label} english={english} />
    </NavLink>
  )

  const statusCopy = appSession === 'ready'
    ? { title: 'ระบบออนไลน์', titleEnglish: 'System online', detail: 'Supabase พร้อมใช้งาน', detailEnglish: 'Supabase ready' }
    : appSession === 'demo'
      ? { title: 'ข้อมูลตัวอย่าง', titleEnglish: 'Demo data', detail: 'ต้องตั้งค่าระบบ', detailEnglish: 'Setup required' }
      : { title: 'การเชื่อมต่อมีปัญหา', titleEnglish: 'Connection issue', detail: 'ตรวจสอบ Supabase Auth', detailEnglish: 'Check Supabase Auth' }

  return (
    <div className="app-shell">
      <header className="mobile-header">
        <button ref={menuButtonRef} className="icon-button menu-trigger" type="button" onMouseEnter={openMenuOnHover} onMouseLeave={scheduleHoverClose} onClick={() => { clearHoverCloseTimer(); setHoverOpen(false); setMenuOpen((open) => !open) }} aria-label="เปิดเมนูหลัก" aria-controls="app-sidebar" aria-expanded={menuVisible}><Menu /></button>
        <div className="mobile-brand"><FileText size={20} /><strong>PRPD</strong><span>เอกสารขอซื้อและเอกสารการผลิต</span></div>
        <div className="status-dot" aria-hidden="true" />
      </header>
      {menuVisible && <button className="sidebar-backdrop" type="button" tabIndex={-1} aria-label="ปิดเมนู" onClick={() => closeMenu()} />}
      <aside id="app-sidebar" className={`sidebar ${menuVisible ? 'open' : ''}`} aria-label="เมนูระบบ" aria-hidden={!menuVisible} inert={!menuVisible} onMouseEnter={clearHoverCloseTimer} onMouseLeave={() => { if (window.matchMedia('(min-width: 781px) and (pointer: fine)').matches) closeMenu() }} onBlur={(event) => { if (event.relatedTarget && !(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) closeMenu() }}>
        <div className="brand">
          <div className="brand-logo"><img src={`${import.meta.env.BASE_URL}logo-smt.jpg`} alt="S Metal Tech" /></div>
          <div className="brand-copy"><strong>เอกสารขอซื้อและเอกสารการผลิต</strong><span>(Purchase Request And Production Document)</span><small>PRPD</small></div>
          <button className="sidebar-close" onClick={() => closeMenu(true)} aria-label="ปิดเมนู"><X size={20} /></button>
        </div>
        <nav className="sidebar-nav" aria-label="เมนูหลัก">
          <p className="nav-heading"><span>คำขอซื้อ</span><small>(PURCHASE REQUEST)</small></p>
          {mainMenu.map(navItem)}
          <p className="nav-heading"><span>เอกสารการผลิต</span><small>(PRODUCTION DOCUMENTS)</small></p>
          {documentMenu.map(navItem)}
          <p className="nav-heading"><span>การจัดการ</span><small>(MANAGEMENT)</small></p>
          <NavLink to="/pr-history" onClick={() => closeMenu()} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <History size={19} /><SidebarLabel label="ประวัติ PR" english="PR History" />
          </NavLink>
        </nav>
        <div className="sidebar-footer">
          <button className={`nav-item settings-link ${location.pathname === '/settings' ? 'active' : ''}`} onClick={handleSettingsClick}>
            <Settings size={19} /><SidebarLabel label="การตั้งค่า" english="Settings" /><ShieldCheck size={15} className="nav-trailing" />
          </button>
          <div className={`system-status ${appSession === 'ready' ? '' : 'setup-required'}`}><span /><div><strong>{statusCopy.title}</strong><small>({statusCopy.titleEnglish})</small><span>{statusCopy.detail}</span><small>({statusCopy.detailEnglish})</small></div></div>
        </div>
      </aside>
      <main className="main-area">
        {location.pathname === '/settings' && !settingsUnlocked ? (
          <div className="page"><EmptyState icon={ShieldCheck} title="Settings is locked" description="กรอกรหัสผ่านผู้ดูแลระบบเพื่อเข้าถึง Master Data และไฟล์เอกสาร" /></div>
        ) : children}
      </main>
      <PasswordModal open={passwordOpen} onClose={() => { setPasswordOpen(false); if (location.pathname === '/settings' && !settingsUnlocked) navigate('/raw-material-pr', { replace: true }) }} onUnlock={handleUnlock} />
    </div>
  )
}

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow: string; title: string; description: string; actions?: ReactNode }) {
  return (
    <header className="page-header">
      <div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{description}</p></div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  )
}

export function EmptyState({ icon: Icon = ClipboardList, title, description }: { icon?: typeof ClipboardList; title: string; description: string }) {
  return <div className="empty-state"><span><Icon size={24} /></span><h3>{title}</h3><p>{description}</p></div>
}
