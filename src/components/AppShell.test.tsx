import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppShell } from './AppShell'

vi.mock('../services/appSession', () => ({ ensureAppSession: async () => 'demo' }))

describe('AppShell auto-hide menu', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: true }))
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  function showApp() {
    render(<MemoryRouter initialEntries={['/raw-material-pr']}><AppShell><div>พื้นที่ทำงาน</div></AppShell></MemoryRouter>)
    return {
      trigger: screen.getByRole('button', { name: 'เปิดเมนูหลัก' }),
      sidebar: document.getElementById('app-sidebar') as HTMLElement,
    }
  }

  it('keeps navigation hidden until the menu button is clicked, then closes with Escape', () => {
    const { trigger, sidebar } = showApp()
    expect(sidebar).toHaveAttribute('aria-hidden', 'true')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')

    fireEvent.click(trigger)
    expect(sidebar).toHaveAttribute('aria-hidden', 'false')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(sidebar).toHaveAttribute('aria-hidden', 'true')
    expect(trigger).toHaveFocus()
  })

  it('opens on desktop hover and closes after leaving the menu', () => {
    vi.useFakeTimers()
    const { trigger, sidebar } = showApp()
    fireEvent.mouseEnter(trigger)
    expect(sidebar).toHaveAttribute('aria-hidden', 'false')
    fireEvent.mouseLeave(trigger)
    fireEvent.mouseEnter(sidebar)
    vi.advanceTimersByTime(200)
    expect(sidebar).toHaveAttribute('aria-hidden', 'false')
    fireEvent.mouseLeave(sidebar)
    expect(sidebar).toHaveAttribute('aria-hidden', 'true')
  })

  it('closes a clicked desktop menu when the pointer leaves or the backdrop is clicked', () => {
    const { trigger, sidebar } = showApp()
    fireEvent.click(trigger)
    fireEvent.mouseLeave(sidebar)
    expect(sidebar).toHaveAttribute('aria-hidden', 'true')

    fireEvent.click(trigger)
    fireEvent.click(document.querySelector('.sidebar-backdrop') as HTMLButtonElement)
    expect(sidebar).toHaveAttribute('aria-hidden', 'true')
  })

  it('supports button-only opening on touch devices and closes after navigation', () => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: false }))
    const { trigger, sidebar } = showApp()
    fireEvent.mouseEnter(trigger)
    expect(sidebar).toHaveAttribute('aria-hidden', 'true')
    fireEvent.click(trigger)
    expect(sidebar).toHaveAttribute('aria-hidden', 'false')
    fireEvent.click(screen.getByRole('link', { name: /Equipment PR/ }))
    expect(sidebar).toHaveAttribute('aria-hidden', 'true')
  })
})
