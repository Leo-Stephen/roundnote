import React, { useState } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { dateKey } from '../application.js'

export function format(key, options = { month: 'short', day: 'numeric' }) {
  return new Date(key + 'T12:00:00').toLocaleDateString('en-US', options)
}

export default function Calendar({ items, today, selected, select, edit }) {
  const [cursor, setCursor] = useState(new Date())
  const year = cursor.getFullYear()
  const month = cursor.getMonth()
  const first = new Date(year, month, 1)
  const length = new Date(year, month + 1, 0).getDate()
  const open = items.filter(item => item.stage !== 'Closed')
  const dates = new Set(open.map(item => item.due))
  const upcoming = open.filter(item => item.due >= today).slice(0, 3)

  function shift(delta) {
    select('')
    setCursor(new Date(year, month + delta, 1))
  }

  return (
    <aside>
      <div className="spread">
        <h2>{first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h2>
        <div className="controls">
          <button aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeft size={18} /></button>
          <button aria-label="Next month" onClick={() => shift(1)}><ChevronRight size={18} /></button>
        </div>
      </div>
      <div className="calendar">
        {['M','T','W','T','F','S','S'].map((day, i) => <span key={i}>{day}</span>)}
        {Array.from({ length }, (_, i) => {
          const key = dateKey(new Date(year, month, i + 1))
          return <button key={key} className={today === key ? 'today' : ''}
            style={i === 0 ? { gridColumnStart: (first.getDay() + 6) % 7 + 1 } : {}}
            aria-label={'Filter by ' + key} aria-pressed={selected === key}
            disabled={!dates.has(key)} onClick={() => select(selected === key ? '' : key)}>
            {i + 1}
          </button>
        })}
      </div>
      <div className="spread agenda">
        <h2>Up next</h2>
        <button onClick={() => { setCursor(new Date()); select('') }}>Today</button>
      </div>
      {!upcoming.length && <p>No upcoming deadlines</p>}
      {upcoming.map(item => <button className="event" key={item._id} onClick={() => edit(item)}>
        <time>{format(item.due, { day: '2-digit' })}<small>{format(item.due, { month: 'short' })}</small></time>
        <span>{item.company}<small>{item.action}</small></span>
        <ArrowUpRight size={17} />
      </button>)}
    </aside>
  )
}
