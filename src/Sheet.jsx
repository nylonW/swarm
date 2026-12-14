import React from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { X } from './GameIcons'

// A shadcn-style Sheet, with pixel-art chrome and Radix focus management.
export function Sheet({ title, icon: Icon, close, demo, children }) {
  return (
    <Dialog.Root
      open
      onOpenChange={(value) => {
        if (!value) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay data-slot="sheet-overlay" className="overlay" />
        <Dialog.Content
          data-slot="sheet-content"
          aria-describedby={undefined}
          className="panel"
          onOpenAutoFocus={(e) => {
            const input = e.target.querySelector('input:not([type=checkbox])')
            if (input) {
              e.preventDefault()
              input.focus()
            }
          }}
        >
          <div className="panelTitle">
            {Icon && <Icon />}
            <Dialog.Title>{title}</Dialog.Title>
            {demo && <small>Demo</small>}
            <div className="push" />
            <Dialog.Close asChild>
              <button aria-label="Close">
                <X />
              </button>
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
