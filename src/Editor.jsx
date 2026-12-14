import React, { useEffect, useRef, useState } from 'react'
import { X, Trash2 } from 'lucide-react'
import { limits, stages, validate } from '../application.js'

export default function Editor({ item, onClose, onCommit }) {
  const ref = useRef(null)
  const [deleting, setDeleting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const editing = Boolean(item._id)

  useEffect(() => {
    ref.current.showModal()
  }, [])

  async function submit(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    const problem = validate(fields)
    if (!deleting && problem) return setError(problem)

    setError('')
    setSaving(true)
    try {
      await onCommit({ ...item, ...fields }, deleting)
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <dialog ref={ref} aria-labelledby="heading" onCancel={event => saving ? event.preventDefault() : onClose()}>
      <form onSubmit={submit}>
        <fieldset disabled={saving}>
          <div className="spread">
            <h2 id="heading">{editing ? 'Edit application' : 'New application'}</h2>
            <button className="icon" type="button" aria-label="Close" onClick={onClose}><X /></button>
          </div>
          <label>Company<input required name="company" maxLength={limits.company} defaultValue={item.company} /></label>
          <label>Role<input required name="role" maxLength={limits.role} defaultValue={item.role} /></label>
          <label>Stage<select name="stage" defaultValue={item.stage}>
            {stages.map(stage => <option key={stage}>{stage}</option>)}
          </select></label>
          <label>Next action or outcome<input required name="action" maxLength={limits.action} defaultValue={item.action} /></label>
          <label>Due or closing date<input required type="date" name="due" min="1000-01-01" max="9999-12-31" defaultValue={item.due} /></label>
          {error && <p role="alert">{error}</p>}
          {deleting && <p role="alert">Permanently delete the application for {item.company}?</p>}
          <div className="spread buttons">
            {editing && <button type="button" className="danger" onClick={() => setDeleting(!deleting)}>
              {deleting ? 'Cancel' : <><Trash2 size={16} /> Delete</>}
            </button>}
            <button className={deleting ? 'primary remove' : 'primary'} formNoValidate={deleting}>
              {saving ? 'Saving…' : deleting ? 'Confirm deletion' : editing ? 'Save changes' : 'Add application'}
            </button>
          </div>
        </fieldset>
      </form>
    </dialog>
  )
}
