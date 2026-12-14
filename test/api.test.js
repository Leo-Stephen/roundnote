import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { MongoMemoryServer } from 'mongodb-memory-server-core'
import { MongoClient, ObjectId } from 'mongodb'
import { createApp } from '../server/app.js'

let db, client, collection, server, url

before(async () => {
  db = await MongoMemoryServer.create()
  client = new MongoClient(db.getUri())
  await client.connect()
  collection = client.db('roundnote_test').collection('applications')
  server = createApp(collection).listen(0, '127.0.0.1')
  await once(server, 'listening')
  url = 'http://127.0.0.1:' + server.address().port + '/api/applications'
})

beforeEach(async () => { await collection.deleteMany({}) })

after(async () => {
  server?.close()
  await client?.close()
  await db?.stop()
})

const job = {
  company: 'Sample',
  role: 'QA Intern',
  action: 'Prepare examples',
  due: '2028-02-29',
  stage: 'Interview'
}

async function request(method, data, id) {
  return fetch(id ? url + '/' + id : url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })
}

test('create, query MongoDB, update, list and remove', async () => {
  const response = await request('POST', { ...job, company: ' Sample ', privateFlag: 7 })
  assert.equal(response.status, 201)
  const created = await response.json()
  const _id = new ObjectId(created._id)
  assert.deepEqual(await collection.findOne({ _id }), { ...job, _id, revision: 1 })

  const edited = await request('PUT', { ...created, stage: 'Offer' }, created._id)
  assert.equal(edited.status, 200)
  const saved = await edited.json()
  assert.deepEqual(saved, { ...created, stage: 'Offer', revision: 2 })
  const data = await (await request('GET')).json()
  assert.deepEqual(data.items, [saved])

  const removal = await request('DELETE', { revision: 2 }, created._id)
  assert.equal(removal.status, 204)
  assert.equal(await collection.countDocuments(), 0)
})

test('return applications in calendar order', async () => {
  await request('POST', job)
  await request('POST', { ...job, due: '2027-12-30' })
  const { items } = await (await request('GET')).json()
  assert.deepEqual(items.map(item => item.due), ['2027-12-30', '2028-02-29'])
})

test('century years are leap years only when divisible by 400', async () => {
  for (const [due, status] of [['2000-02-29', 201], ['2100-02-29', 400], ['2100-03-01', 201]]) {
    const response = await request('POST', { ...job, due })
    assert.equal(response.status, status)
  }
  assert.equal(await collection.countDocuments(), 2)
})

test('an edit and a delete cannot both win on one revision', async () => {
  const created = await (await request('POST', job)).json()
  const [edit, removal] = await Promise.all([
    request('PUT', { ...created, stage: 'Offer' }, created._id),
    request('DELETE', { revision: created.revision }, created._id)
  ])
  const saved = await collection.findOne({})
  if (edit.status === 200) {
    assert.equal(removal.status, 409)
    assert.equal(saved.stage, 'Offer')
    assert.equal(saved.revision, 2)
  } else {
    assert.equal(edit.status, 409)
    assert.equal(removal.status, 204)
    assert.equal(saved, null)
  }
})

test('invalid fields and impossible dates leave the database empty', async () => {
  for (const invalid of [
    { company: '  ' }, { role: 1 }, { action: 'a'.repeat(101) },
    { stage: 'Unknown' }, { due: '2027-02-29' }, { due: '2028-13-01' }, { due: 'tomorrow' }
  ]) {
    const result = await request('POST', { ...job, ...invalid })
    assert.equal(result.status, 400)
    assert.ok((await result.json()).error)
  }
  assert.equal(await collection.countDocuments(), 0)
})

test('invalid IDs and malformed JSON return client errors', async () => {
  assert.equal((await request('DELETE', { revision: 1 }, 'wrong')).status, 400)
  const response = await fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{'
  })
  assert.equal(response.status, 400)
  assert.ok((await response.json()).error)
})

test('only one simultaneous edit wins and a stale delete cannot remove it', async () => {
  const created = await (await request('POST', job)).json()
  const replies = await Promise.all(['Offer', 'Closed'].map(stage =>
    request('PUT', { ...created, stage }, created._id)
  ))
  assert.deepEqual(replies.map(reply => reply.status).sort(), [200, 409])
  assert.equal((await request('DELETE', { revision: 1 }, created._id)).status, 409)
  const latest = await collection.findOne({})
  assert.equal(latest.revision, 2)
  assert.equal(latest.stage, (await replies.find(reply => reply.ok).json()).stage)
})
