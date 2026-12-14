import React from 'react'
import Markdown from 'react-markdown'
import { Sprite } from './Sprite'
import { Crown, ChevronRight } from './GameIcons'

export function Text({ children }) {
  return (
    <div className="md">
      <Markdown
        skipHtml
        disallowedElements={['img']}
        components={{
          a: ({ href, children }) =>
            /^https?:\/\//i.test(href) ? (
              <a href={href} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            ) : (
              <span>{children}</span>
            ),
        }}
      >
        {children}
      </Markdown>
    </div>
  )
}

export function Portrait({ a }) {
  return (
    <div className="portrait">
      <Sprite {...a} portrait />
    </div>
  )
}
export function Person({ a, open, caption }) {
  return (
    <button className="row" onClick={() => open('Agent', a)}>
      <Portrait a={a} />
      <div className="entry">
        <b>{a.name}</b>
        <p>{caption || a.handle || a.role}</p>
        <p>
          {a.provider} · {a.status}
        </p>
      </div>
      {a.manager ? <Crown /> : <ChevronRight />}
    </button>
  )
}
