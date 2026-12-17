// @vitest-environment jsdom
import React, { act } from 'react'
import { createRoot, Root } from 'react-dom/client'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { PortalPillNav, PortalPillNavItem } from '../PortalPillNav'

const DummyIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg data-testid="dummy-icon" className={className} />
)

const buildItems = (count: number): PortalPillNavItem[] =>
  Array.from({ length: count }, (_, idx) => ({
    id: `tab-${idx + 1}`,
    name: `Tab ${idx + 1}`,
    icon: DummyIcon,
    badge: idx === 1 ? 3 : null,
  }))

describe('PortalPillNav', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
  })

  it('renders all items without More dropdown when items <= maxSlots', () => {
    const onSelect = vi.fn()
    act(() => {
      root.render(
        <PortalPillNav items={buildItems(5)} activeId="tab-1" onSelect={onSelect} />,
      )
    })

    const buttons = Array.from(container.querySelectorAll('button'))
    expect(buttons).toHaveLength(5)
    expect(buttons[0].getAttribute('aria-current')).toBe('page')
    expect(buttons.some((b) => b.textContent?.includes('More'))).toBe(false)
    expect(container.textContent).toContain('3')
  })

  it('caps visible items at 6 plus More dropdown when items > 7 and supports overflow selection', () => {
    const onSelect = vi.fn()
    act(() => {
      root.render(
        <PortalPillNav items={buildItems(9)} activeId="tab-8" onSelect={onSelect} />,
      )
    })

    const topButtons = Array.from(container.querySelectorAll('button'))
    // 6 visible tabs + 1 More button
    expect(topButtons).toHaveLength(7)
    const moreButton = topButtons[6]
    expect(moreButton.textContent).toContain('More')
    expect(moreButton.className).toContain('from-orange-500')

    act(() => {
      moreButton.click()
    })

    const menuItems = Array.from(container.querySelectorAll('[role="menuitem"]'))
    expect(menuItems).toHaveLength(3)
    expect(menuItems.map((m) => m.textContent)).toEqual(['Tab 7', 'Tab 8', 'Tab 9'])

    act(() => {
      ;(menuItems[2] as HTMLButtonElement).click()
    })

    expect(onSelect).toHaveBeenCalledWith('tab-9')
    expect(container.querySelector('[role="menu"]')).toBeNull()
  })

  it('calls onSelect when a visible pill is clicked', () => {
    const onSelect = vi.fn()
    act(() => {
      root.render(
        <PortalPillNav items={buildItems(4)} activeId="tab-1" onSelect={onSelect} />,
      )
    })

    const buttons = Array.from(container.querySelectorAll('button'))
    act(() => {
      buttons[2].click()
    })

    expect(onSelect).toHaveBeenCalledWith('tab-3')
  })

  it('aligns expanded More dropdown to left-0 when button is near left viewport edge so left side never cuts', () => {
    const onSelect = vi.fn()
    act(() => {
      root.render(
        <PortalPillNav items={buildItems(9)} activeId="tab-1" onSelect={onSelect} />,
      )
    })

    const moreButton = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('More'),
    ) as HTMLButtonElement
    const wrapper = moreButton.parentElement as HTMLDivElement
    vi.spyOn(wrapper, 'getBoundingClientRect').mockReturnValue({
      left: 110,
      right: 175,
      top: 60,
      bottom: 92,
      width: 65,
      height: 32,
      x: 110,
      y: 60,
      toJSON: () => ({}),
    })

    act(() => {
      moreButton.click()
    })

    const menu = container.querySelector('[role="menu"]') as HTMLElement
    expect(menu).not.toBeNull()
    expect(menu.className).toContain('left-0')
    expect(menu.className).not.toContain('right-0')
  })
})
