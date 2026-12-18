import { useState } from 'react'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { Dropdown, type DropdownItem } from '../components/ui/Dropdown'
import { Modal } from '../components/ui/Modal'
import { Slider } from '../components/ui/Slider'
import { SearchInput } from '../components/ui/SearchInput'
import { scrollClosesMenu } from '../components/ui/menuScroll'
import { SearchInputBar } from '../components/views/SearchInputBar'

// BUG-009: own replacements for the antd Dropdown, Modal, Slider and Input.

describe('Dropdown', () => {
  const setup = (extra: DropdownItem[] = []) => {
    const onA = vi.fn()
    const onB = vi.fn()
    const rowClick = vi.fn()
    const items: DropdownItem[] = [
      { key: 'a', label: 'Alpha', onClick: onA },
      { type: 'divider' },
      { key: 'b', label: 'Beta', onClick: onB, disabled: true },
      ...extra,
    ]
    render(
      <div onClick={rowClick}>
        <Dropdown items={items}>
          <button type="button">Open menu</button>
        </Dropdown>
        <p>outside</p>
      </div>,
    )
    return { onA, onB, rowClick, trigger: screen.getByRole('button', { name: 'Open menu' }) }
  }

  it('opens on click, runs the item and closes; the click does not reach the row', () => {
    const { onA, rowClick, trigger } = setup()
    expect(screen.queryByRole('menu')).toBeNull()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(trigger)
    expect(screen.getByRole('menu')).toBeInTheDocument()
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    rowClick.mockClear()
    fireEvent.click(screen.getByRole('menuitem', { name: 'Alpha' }))
    expect(onA).toHaveBeenCalledTimes(1)
    expect(rowClick).not.toHaveBeenCalled()
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('disabled items do nothing', () => {
    const { onB, trigger } = setup()
    fireEvent.click(trigger)
    const beta = screen.getByRole('menuitem', { name: 'Beta' })
    expect(beta).toBeDisabled()
    fireEvent.click(beta)
    expect(onB).not.toHaveBeenCalled()
  })

  it('closes on outside tap, on Escape and on a second trigger click', () => {
    const { trigger } = setup()
    fireEvent.click(trigger)
    fireEvent.pointerDown(screen.getByText('outside'))
    expect(screen.queryByRole('menu')).toBeNull()

    fireEvent.click(trigger)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(trigger)

    fireEvent.click(trigger)
    fireEvent.click(trigger)
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('synthetic scroll pings keep it open; only a real scroll of a box that holds the trigger closes it', () => {
    const { trigger } = setup()
    fireEvent.click(trigger)
    // useFollowAnchorAnimations sends these every frame while any animation runs (the menu's own fade-in too).
    // A press animation can also leave the trigger a few px off, so the old "trigger moved" check closed the menu.
    act(() => {
      document.documentElement.dispatchEvent(new Event('scroll'))
      document.dispatchEvent(new Event('scroll'))
    })
    expect(screen.getByRole('menu')).toBeInTheDocument()
    // jsdom cannot make a trusted event, so the rule itself is checked here; the CDP checks cover real scrolls.
    const lyrics = document.createElement('div')
    expect(scrollClosesMenu({ isTrusted: true, target: document }, trigger)).toBe(true)
    expect(scrollClosesMenu({ isTrusted: true, target: trigger.parentElement }, trigger)).toBe(true)
    expect(scrollClosesMenu({ isTrusted: true, target: lyrics }, trigger)).toBe(false)
    expect(scrollClosesMenu({ isTrusted: false, target: document }, trigger)).toBe(false)
    expect(scrollClosesMenu({ isTrusted: true, target: document }, null)).toBe(false)
  })

  it('picking an item gives focus back to the trigger before the item runs when opened with keyboard focus-visible, and does not focus trigger on mouse click', () => {
    let focusedDuringClick: Element | null = null
    const { trigger } = setup([{ key: 'm', label: 'Add to playlist', onClick: () => (focusedDuringClick = document.activeElement) }])
    // Mouse click (no :focus-visible on trigger): menu closes, trigger is not focused
    fireEvent.click(trigger)
    fireEvent.click(screen.getByRole('menuitem', { name: 'Add to playlist' }))
    expect(screen.queryByRole('menu')).toBeNull()
    expect(focusedDuringClick).not.toBe(trigger)

    // Keyboard open (:focus-visible on trigger): focus returns to trigger before item runs
    trigger.focus()
    fireEvent.click(trigger)
    fireEvent.click(screen.getByRole('menuitem', { name: 'Add to playlist' }))
    expect(screen.queryByRole('menu')).toBeNull()
    expect(focusedDuringClick).toBe(trigger)
  })

  it('Tab inside the menu closes it and focus goes to the trigger, not to <body>', () => {
    const { trigger } = setup()
    fireEvent.click(trigger, { detail: 0 })
    fireEvent.keyDown(screen.getByRole('menuitem', { name: 'Alpha' }), { key: 'Tab' })
    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  it('Escape gives focus to the button, not to a focusable wrapper around it (press animation)', () => {
    render(
      <Dropdown items={[{ key: 'x', label: 'X' }]}>
        <div tabIndex={0}>
          <button type="button">Timer</button>
        </div>
      </Dropdown>,
    )
    const button = screen.getByRole('button', { name: 'Timer' })
    fireEvent.click(button)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(document.activeElement).toBe(button)
  })

  it('keyboard open focuses the first item; arrows move and wrap over enabled items', () => {
    const { trigger } = setup([{ key: 'c', label: 'Gamma' }])
    fireEvent.click(trigger, { detail: 0 })
    const alpha = screen.getByRole('menuitem', { name: 'Alpha' })
    const gamma = screen.getByRole('menuitem', { name: 'Gamma' })
    expect(document.activeElement).toBe(alpha)
    fireEvent.keyDown(alpha, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(gamma) // Beta is disabled, skipped
    fireEvent.keyDown(gamma, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(alpha)
    fireEvent.keyDown(alpha, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(gamma)
  })

  it('renders group labels with their children', () => {
    const { trigger } = setup([{ type: 'group', key: 'g', label: 'Sleep Timer', children: [{ key: '15', label: '15 Minutes' }] }])
    fireEvent.click(trigger)
    expect(screen.getByRole('group', { name: 'Sleep Timer' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: '15 Minutes' })).toBeInTheDocument()
  })

  it('inside a dialog the menu renders in that dialog, not in <body>', () => {
    render(
      <div role="dialog" data-testid="drawer">
        <Dropdown items={[{ key: 'x', label: 'Inside' }]}>
          <button type="button">In drawer</button>
        </Dropdown>
      </div>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'In drawer' }))
    expect(screen.getByTestId('drawer')).toContainElement(screen.getByRole('menu'))
  })
})

describe('Modal', () => {
  function Harness({ onClose }: { onClose: () => void }) {
    const [open, setOpen] = useState(false)
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Opener
        </button>
        <Modal
          open={open}
          title="Create Playlist"
          onClose={() => {
            onClose()
            setOpen(false)
          }}
        >
          <input aria-label="Name" autoFocus />
        </Modal>
      </>
    )
  }

  it('renders nothing when closed and a labelled dialog when open', () => {
    render(<Harness onClose={() => {}} />)
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Opener' }))
    expect(screen.getByRole('dialog', { name: 'Create Playlist' })).toHaveAttribute('aria-modal', 'true')
    expect(document.activeElement).toBe(screen.getByLabelText('Name'))
    expect(document.body.style.overflow).toBe('hidden')
  })

  it('closes on Escape, close button and backdrop; focus goes back to the opener', () => {
    const onClose = vi.fn()
    render(<Harness onClose={onClose} />)
    const opener = screen.getByRole('button', { name: 'Opener' })

    opener.focus()
    fireEvent.click(opener)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(opener)
    expect(document.body.style.overflow).toBe('')

    fireEvent.click(opener)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(2)

    fireEvent.click(opener)
    const backdrop = screen.getByTestId('modal-backdrop')
    fireEvent.pointerDown(screen.getByRole('dialog'))
    fireEvent.click(backdrop) // press started inside the panel: stays open
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.pointerDown(backdrop)
    fireEvent.click(backdrop)
    expect(onClose).toHaveBeenCalledTimes(3)
  })
})

describe('Modal scroll lock', () => {
  it('with two modals open, the body stays locked until the last one closes, in any order', () => {
    const two = (one: boolean, second: boolean) => (
      <>
        <Modal open={one} title="One" onClose={() => {}}>
          a
        </Modal>
        <Modal open={second} title="Two" onClose={() => {}}>
          b
        </Modal>
      </>
    )
    const { rerender } = render(two(true, true))
    expect(document.body.style.overflow).toBe('hidden')
    rerender(two(false, true))
    expect(document.body.style.overflow).toBe('hidden')
    rerender(two(false, false))
    expect(document.body.style.overflow).toBe('')
  })
})

describe('Slider', () => {
  it('is a native slider: onChange while moving, onChangeComplete on release', () => {
    const onChange = vi.fn()
    const onComplete = vi.fn()
    render(
      <Slider value={0.5} min={0} max={1} step={0.01} ariaLabel="Volume slider" onChange={onChange} onChangeComplete={onComplete} tooltip={{ formatter: (v) => `${Math.round((v ?? 0) * 100)}%` }} />,
    )
    const slider = screen.getByRole('slider', { name: 'Volume slider' })
    expect(slider).toHaveAttribute('aria-valuetext', '50%')
    expect(slider.style.getPropertyValue('--range-fill')).toBe('50%')
    fireEvent.change(slider, { target: { value: '0.7' } })
    expect(onChange).toHaveBeenLastCalledWith(0.7)
    act(() => {
      slider.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(onComplete).toHaveBeenCalled()
  })
})

describe('SearchInput', () => {
  it('types, submits on Enter (not while composing) and clears', () => {
    const onChange = vi.fn()
    const onEnter = vi.fn()
    const { rerender } = render(<SearchInput value="" onChange={onChange} onPressEnter={onEnter} />)
    const input = screen.getByPlaceholderText(/search tracks/i)
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull()
    fireEvent.change(input, { target: { value: 'arijit' } })
    expect(onChange).toHaveBeenLastCalledWith('arijit')

    rerender(<SearchInput value="arijit" onChange={onChange} onPressEnter={onEnter} />)
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
    expect(onEnter).not.toHaveBeenCalled()
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onEnter).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(onChange).toHaveBeenLastCalledWith('')
    expect(document.activeElement).toBe(input)
  })
})

describe('SearchInputBar', () => {
  it('Enter in the box searches once and not while composing; Enter on the Search button adds no second search', () => {
    const onSearch = vi.fn()
    render(<SearchInputBar query="arijit" isLoading={false} suggestions={[]} onChangeQuery={() => {}} onSearch={onSearch} />)
    const input = screen.getByRole('textbox')
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
    expect(onSearch).not.toHaveBeenCalled()
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onSearch).toHaveBeenCalledTimes(1)
    expect(onSearch).toHaveBeenLastCalledWith('arijit')
    fireEvent.keyDown(screen.getByRole('button', { name: 'Search' }), { key: 'Enter' })
    expect(onSearch).toHaveBeenCalledTimes(1)
  })
})
