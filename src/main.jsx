import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Search, Plus, Pencil, CalendarDays, X } from 'lucide-react'
import '@fontsource-variable/dm-sans'
import { dateKey, stages } from '../application.js'
import Calendar, { format } from './Calendar.jsx'
import Editor from './Editor.jsx'
import './style.css'

async function api(path = '', method = 'GET', data) {
  const response = await fetch('/api/applications' + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })
  if (response.status === 204) return
  const body = await response.json()
  if (!response.ok) throw new Error(body.error)
  return body
}

function Application({ item, edit, today }) {
  const { company, role, action, stage, due } = item
  const closed = stage === 'Closed'
  const late = due < today && !closed
  return (
    <button className="row" aria-label={'Edit ' + company + ' ' + role} onClick={() => edit(item)}>
      <span className="company">
        <b className={'mark tone' + (company.charCodeAt(0) % 6)}>{company[0].toUpperCase()}</b>
        <span>{company}<small>{role}</small></span>
      </span>
      <span className={'badge ' + stage}>{stage}</span>
      <span className="action">{action}</span>
      <time className={late ? 'late' : ''} dateTime={due} title={due}>
        {late && 'Late · '}{due === today ? 'Today' : format(due, {
          month: 'short', day: 'numeric', year: due.slice(0, 4) !== today.slice(0, 4) ? 'numeric' : undefined
        })}
      </time>
      <Pencil size={15} />
    </button>
  )
}

function App() {
  const [items, setItems] = useState([])
  const [demo, setDemo] = useState(false)
  const [status, setStatus] = useState('Loading…')
  const [query, setQuery] = useState('')
  const [stage, setStage] = useState('All')
  const [selected, setSelected] = useState('')
  const [editor, edit] = useState(null)
  const [today, setToday] = useState(dateKey(new Date()))

  useEffect(() => {
    api().then(data => {
      setItems(data.items)
      setDemo(data.demo)
      setStatus('')
    }).catch(() => setStatus('Could not load applications.'))
    const timer = setInterval(() => setToday(dateKey(new Date())), 60000)
    return () => clearInterval(timer)
  }, [])

  function selectDate(date) {
    setQuery('')
    setStage('All')
    setSelected(date)
  }

  async function commit(item, deleting) {
    const path = item._id ? '/' + item._id : ''
    const method = deleting ? 'DELETE' : item._id ? 'PUT' : 'POST'
    const saved = await api(path, method, item)
    const others = items.filter(row => row._id !== item._id)
    if (saved) others.push(saved)
    others.sort((a, b) => a.due.localeCompare(b.due) || a.company.localeCompare(b.company))
    setItems(others)
    edit(null)
    selectDate('')
  }

  const filtered = items.filter(item => {
    if (selected && (item.due !== selected || item.stage === 'Closed')) return false
    return [item.company, item.role, item.action].some(field => field.toLowerCase().includes(query.trim().toLowerCase()))
  })
  const visible = filtered.filter(item => stage === 'All' || stage === item.stage)

  return (
    <>
      <header>
        <div className="container spread">
          <strong><i />Roundnote</strong>
          {demo && <span>Demo · resets on restart</span>}
          <time><CalendarDays size={17} />{format(today, { weekday: 'long', month: 'long', day: 'numeric' })}</time>
        </div>
      </header>
      <main className="container">
        <div className="spread title">
          <h1>Applications</h1>
          <button className="primary" disabled={Boolean(status)} onClick={() => edit({ due: selected || today })}>
            <Plus size={19} />New application
          </button>
        </div>
        {status ? <p>{status} {status !== 'Loading…' && <button onClick={() => location.reload()}>Retry</button>}</p> :
          <section>
            <div className="list">
              <div className="toolbar">
                <label className="search"><Search size={18} />
                  <input type="search" value={query} aria-label="Search applications" placeholder="Search company, role or action"
                    onChange={event => setQuery(event.target.value)} />
                </label>
                {selected && <button className="date" onClick={() => selectDate('')}>{selected} <X size={16} /></button>}
              </div>
              <nav aria-label="Stage">
                {['All', ...stages].map(name =>
                  <button key={name} aria-pressed={stage === name} onClick={() => setStage(name)}>
                    {name} <small>{name === 'All' ? filtered.length : filtered.filter(item => item.stage === name).length}</small>
                  </button>
                )}
              </nav>
              <div className="table">
                <div className="head"><span>Company / Role</span><span>Stage</span><span>Action / Outcome</span><span>Due / Closed</span></div>
                {visible.map(item => <Application key={item._id} item={item} edit={edit} today={today} />)}
                {!visible.length && <div className="empty">{items.length ?
                  <><p>No matching applications.</p><button onClick={() => selectDate('')}>Clear filters</button></> :
                  <p>Add your first application to start tracking deadlines.</p>}</div>}
              </div>
            </div>
            <Calendar items={items} today={today} selected={selected} select={selectDate} edit={edit} />
          </section>
        }
      </main>
      {editor && <Editor item={editor} onClose={() => edit(null)} onCommit={commit} />}
    </>
  )
}

createRoot(document.getElementById('root')).render(<App />)
