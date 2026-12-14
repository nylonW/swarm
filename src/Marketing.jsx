import React, { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Download } from './GameIcons'
import { formats } from './campaign'
import { artist, exportKit } from './art/reel'

function readPosts(messages) {
  for (const m of messages || []) {
    if (m.role !== 'assistant') continue
    const json = m.text?.match(/```json\s*([\s\S]*?)```/i)
    if (!json) continue
    try {
      const posts = JSON.parse(json[1])
      if (
        Array.isArray(posts) &&
        posts.length === 3 &&
        posts.every(
          (post) =>
            typeof post.caption === 'string' &&
            post.caption.trim() &&
            Array.isArray(post.slides) &&
            post.slides.length === 5 &&
            post.slides.every((s) => typeof s === 'string' && s.trim() && s.length <= 120),
        )
      )
        return posts
    } catch {
      /* Unfinished messages can still be streaming. */
    }
  }
}
export function Deliverables({ messages, name, fail, tell }) {
  const posts = React.useMemo(() => readPosts(messages), [messages])
  return posts?.map((post, i) => <Post key={i} {...{ post, i, name, fail, tell }} />)
}
function Post({ post, i, name, fail, tell }) {
  const ref = useRef(),
    [slide, goto] = useState(0),
    [progress, render] = useState(null)

  useEffect(() => {
    let current = true
    document.fonts.ready.then(() => {
      if (current) artist(name, i)(ref.current, post.slides, slide)
    })
    return () => {
      current = false
    }
  }, [post, slide, name, i])
  async function kit(video) {
    render(0)
    fail('')
    try {
      await exportKit({ post, variant: i, name, video, update: render })
      tell('Upload package ready')
    } catch (e) {
      fail(e.message)
    } finally {
      render(null)
    }
  }
  return (
    <div className="card stack">
      <div className="flex">
        <h3>{formats[i]}</h3>
      </div>
      <div className="post">
        <div>
          <canvas ref={ref} width={1080} height={1920} />
          <div className="flex" style={{ justifyContent: 'center' }}>
            <button
              aria-label="Previous slide"
              onClick={() => goto((slide + post.slides.length - 1) % post.slides.length)}
            >
              <ChevronLeft />
            </button>
            {slide + 1}/{post.slides.length}
            <button aria-label="Next slide" onClick={() => goto((slide + 1) % post.slides.length)}>
              <ChevronRight />
            </button>
          </div>
        </div>
        <div className="stack">
          <p>{post.caption}</p>
          {progress == null ? (
            <>
              <button className="secondary" onClick={() => kit(false)}>
                <Download />
                Slides + caption
              </button>
              <button className="primary" onClick={() => kit(true)}>
                <Download />
                MP4 + slides
              </button>
            </>
          ) : (
            <progress value={progress} max={100} />
          )}
        </div>
      </div>
    </div>
  )
}
