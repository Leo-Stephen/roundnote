import express from 'express'
import { ObjectId } from 'mongodb'
import { fileURLToPath } from 'node:url'
import { validate } from '../application.js'

export function createApp(applications, demo = false) {
  const app = express()
  app.use(express.static(fileURLToPath(new URL('../dist/', import.meta.url))))
  app.use('/api', express.json({ limit: '8kb' }))
  const path = '/api/applications'

  app.get(path, async (req, res) => {
    const items = await applications.find().sort({ due: 1, company: 1, _id: 1 }).toArray()
    res.set('Cache-Control', 'no-store').json({ items, demo })
  })

  app.param('id', (req, res, next, id) => {
    if (!/^[0-9a-f]{24}$/.test(id) || !Number.isSafeInteger(req.body?.revision)) {
      return res.status(400).json({ error: 'Invalid application ID or revision.' })
    }
    req.match = { _id: new ObjectId(id), revision: req.body.revision }
    next()
  })

  function checkFields(req, res, next) {
    const error = validate(req.body ?? {})
    if (error) return res.status(400).json({ error })
    const { company, role, stage, due, action } = req.body
    req.fields = { company: company.trim(), role: role.trim(), stage, due, action: action.trim() }
    next()
  }

  function stale(res) {
    return res.status(409).json({ error: 'This application changed or was removed. Reload to see the latest version.' })
  }

  app.post(path, checkFields, async (req, res) => {
    const item = { ...req.fields, revision: 1 }
    const { insertedId } = await applications.insertOne(item)
    res.status(201).json({ ...item, _id: insertedId })
  })

  app.put(path + '/:id', checkFields, async (req, res) => {
    const updated = await applications.findOneAndUpdate(
      req.match, { $set: req.fields, $inc: { revision: 1 } }, { returnDocument: 'after' }
    )
    if (!updated) return stale(res)
    res.json(updated)
  })

  app.delete(path + '/:id', async (req, res) => {
    const result = await applications.deleteOne(req.match)
    if (!result.deletedCount) return stale(res)
    res.sendStatus(204)
  })

  app.use('/api', (req, res) => res.status(404).json({ error: 'Unknown API endpoint.' }))
  app.use((error, req, res, next) => {
    if (error.status >= 400 && error.status < 500) {
      return res.status(error.status).json({ error: 'Invalid request body.' })
    }
    res.status(503).json({ error: 'Database unavailable. Please retry shortly.' })
  })
  return app
}
