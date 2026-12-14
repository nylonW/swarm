import React, { useEffect, useState } from 'react'
import { activityAt } from './activity'
import { Sprite, uniforms, traits, skinTones } from './Sprite'
import { mirrored } from './art/office'
import './life.css'

function useActivity(status, seed) {
  const [frame, setFrame] = useState(null)
  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    let timer
    function tick() {
      clearTimeout(timer)
      if (reduce.matches) {
        setFrame(null)
        return
      }
      if (document.hidden) return
      const next = activityAt(status, seed, Date.now())
      setFrame({ ...next, status, seed })
      timer = setTimeout(tick, next.duration - next.elapsed + 5)
    }
    tick()
    reduce.addEventListener('change', tick)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearTimeout(timer)
      reduce.removeEventListener('change', tick)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [status, seed])
  return frame?.status === status && frame.seed === seed ? frame : null
}
function Mug({ sip, skin }) {
  return (
    <g className={sip ? 'mug sip' : 'mug'}>
      <g transform="translate(-8 25)">
        <path fill="#221d35" d="M0 0H9V10H0V8H-2V2H0Z" />
        <path fill="#ffeecc" d="M1 1H8V8H1ZM-1 3H1V4H-1ZM-1 4H0V6H-1ZM-1 6H1V7H-1Z" />
        <path fill="#754241" d="M1 1H8V3H1Z" />
        <path fill="#e39363" d="M1 7H8V9H1Z" />
        <path fill="#ae5655" d="M2 4H4V5H5V4H7V6H6V7H3V6H2Z" />
        <path className="steam" fill="#ffefdb" d="M2 -2V-5H3V-2ZM5 -4V-7H6V-4Z" />
        {sip && (
          <g className="grip">
            <path fill="#201c32" d="M-3 3H2V9H-3Z" />
            <path fill={skin} d="M-2 4H1V8H-2Z" />
          </g>
        )}
      </g>
    </g>
  )
}
function Arm({ right = false, skin, cloth, light, deep }) {
  return (
    <g transform={right ? 'translate(28 0) scale(-1 1)' : undefined}>
      <g className="raised">
        <path fill="#211d35" d="M-2 13H3V16H5V21H3V24H7V31H2V29H-1V21H-3V15H-2Z" />
        <path fill={cloth} d="M0 22H2V25H6V30H3V28H0Z" />
        <path fill={deep} d="M0 26H2V28H4V30H3V28H0Z" />
        <path fill={light} d="M0 22H2V24H0Z" />
        <path fill={skin} d="M-1 14H0V17H1V14H2V18H3V17H4V20H2V21H0V20H-2V16H-1Z" />
      </g>
    </g>
  )
}
function Props({ a, pose }) {
  const { skin: skinIndex } = traits(a.seed)
  const [skin, shade] = skinTones[skinIndex]
  const [cloth, deep, light] = uniforms[a.provider] || uniforms.Other
  const arm = { skin, cloth, deep, light }
  return (
    <>
      {pose === 'coffee' && (
        <g className="reach">
          <path fill="#201c32" d="M-1 23H6V25H8V31H3V29H-1Z" />
          <path fill={cloth} d="M0 24H5V26H7V30H4V28H0Z" />
          <path fill={light} d="M0 24H2V28H0Z" />
        </g>
      )}
      <Mug sip={pose === 'coffee'} skin={skin} />
      {(pose === 'wave' || pose === 'stretch') && <Arm {...arm} />}
      {pose === 'stretch' && <Arm {...arm} right />}
      {pose === 'thinking' && (
        <g className="chin">
          <path fill="#201c32" d="M5 24H8V21H14V26H11V30H5Z" />
          <path fill={cloth} d="M6 25H10V29H6Z" />
          <path fill={skin} d="M9 22H13V25H9Z" />
        </g>
      )}
      {pose === 'notes' && (
        <g className="paper">
          <path fill="#292139" d="M7 22H21V35H7Z" />
          <path fill="#ffedc8" d="M8 23H20V34H8Z" />
          <path fill="#b46b62" d="M10 25H16V26H10ZM10 27H19V28H10ZM10 29H18V30H10Z" />
          <path fill={shade} d="M6 29H10V33H6ZM18 29H22V33H18Z" />
        </g>
      )}
      {pose === 'rest' && (
        <g className="zzz" transform={mirrored(a) ? 'translate(28 0) scale(-1 1)' : undefined}>
          <path fill="#d3d4ff" d="M24 7H29V9H28V10H27V11H29V12H24V11H25V10H26V9H27V8H24Z" />
          <path fill="#fff1ce" d="M29 0H35V2H34V3H33V4H32V5H35V6H29V5H30V4H31V3H32V2H33V1H29Z" />
        </g>
      )}
    </>
  )
}
export const DeskLife = React.memo(function DeskLife({ id, provider, seed, status }) {
  const a = { id, provider, seed, status }
  const action = useActivity(status, seed)
  const pose = action?.pose || 'still'
  const flip = mirrored(a)
  return (
    <span
      className={'worker pose-' + pose + (flip ? ' flipped' : '')}
      data-pose={pose}
      style={{
        left: flip ? '48%' : '18%',
        '--duration': (action?.duration || 1) + 'ms',
        '--delay': -(action?.elapsed || 0) + 'ms',
        '--blink': 3200 + (seed % 2600) + 'ms',
        '--breath': 2400 + (seed % 1600) + 'ms',
        '--offset': -(seed % 4000) + 'ms',
        '--type': 145 + (seed % 100) + 'ms',
      }}
    >
      <Sprite provider={provider} seed={seed} seated moving={pose === 'typing'} flip={flip}>
        <Props a={a} pose={pose} />
      </Sprite>
    </span>
  )
})
