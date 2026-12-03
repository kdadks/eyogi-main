// @vitest-environment jsdom
import React, { act } from 'react'
import { createRoot, Root } from 'react-dom/client'
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { SafeReactQuill } from '../SafeReactQuill'

describe('SafeReactQuill with Quill 2.0.2', () => {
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

  it('renders plain text, paragraphs, and bullet lists into .ql-editor', async () => {
    await act(async () => {
      root.render(
        <div>
          <SafeReactQuill value="Plain short description" />
          <SafeReactQuill value="<p>Detailed paragraph</p>" />
          <SafeReactQuill value="<ul><li>Outcome A</li><li>Outcome B</li></ul>" />
        </div>,
      )
    })

    const editors = Array.from(container.querySelectorAll('.ql-editor'))
    expect(editors).toHaveLength(3)
    expect(editors[0].textContent).toContain('Plain short description')
    expect(editors[1].textContent).toContain('Detailed paragraph')
    expect(editors[2].textContent).toContain('Outcome A')
    expect(editors[2].textContent).toContain('Outcome B')
  })
})
