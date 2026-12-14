import { attentionCount } from './project'
import React from 'react'
import { UsersRound } from './GameIcons'
const symbols = [
  'M1 13V11H2V9H3V7H4V5H5V3H6V1H9V3H10V5H11V7H12V9H13V11H14V13H10V11H9V9H8V7H7V9H6V11H5V13Z',
  'M1 3H3V5H5V6H6V4H7V2H9V4H10V6H11V5H13V3H15V8H14V12H2V8H1ZM3 13H13V15H3Z',
  'M6 1H10V2H11V5H14V6H15V10H14V11H11V14H10V15H6V14H5V11H2V10H1V6H2V5H5V2H6ZM7 6V7H6V9H7V10H9V9H10V7H9V6Z',
  'M3 14V12H2V7H4V9H5V6H6V4H8V1H10V4H11V7H12V5H13V8H14V12H13V14H11V15H9V12H8V10H7V12H6V15H5V14Z',
  'M1 14V8H2V6H4V4H7V3H11V2H15V8H14V11H12V13H9V14H5V13H6V12H7V11H8V10H9V9H10V8H8V9H6V10H5V11H4V12H3V14Z',
  'M0 10H2V8H3V5H4V4H6V3H10V4H12V5H14V4H16V6H15V7H13V11H12V12H10V13H6V12H4V11H3V12H0ZM6 10V11H10V10H11V8H10V9H8V10Z',
]
export const hues = ['#57ceff', '#ffd058', '#ff87cc', '#ff8651', '#54ebaf', '#bd9bff']
export function Mark({ i }) {
  return (
    <span className="mark" style={{ '--tone': hues[i] }}>
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges">
        <path fill="currentColor" fillRule="evenodd" d={symbols[i]} />
      </svg>
    </span>
  )
}
export function Sign({ p, i }) {
  const waiting = attentionCount(p) > 0
  return (
    <span className="sign">
      <Mark i={i} />
      <span className="title">{p.name}</span>
      <span className="census">
        <UsersRound />
        {p.agents.length}
      </span>
      {waiting && (
        <span className="pending" title="Needs review">
          !
        </span>
      )}
    </span>
  )
}
