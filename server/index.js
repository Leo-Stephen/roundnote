import { MongoClient } from 'mongodb'
import { dateKey } from '../application.js'
import { createApp } from './app.js'

function samples() {
  return [
    ['Halcyon', 'Frontend Intern', 'Interview', 'Practice component design', 0],
    ['Orbit', 'Product Intern', 'Applied', 'Send portfolio link', 1],
    ['Mosaic', 'QA Intern', 'Saved', 'Tailor cover letter', 2],
    ['Pebble', 'Software Intern', 'Interview', 'Submit take-home', 4],
    ['Atlas', 'Design Intern', 'Offer', 'Review offer details', 6],
    ['Forma', 'Data Intern', 'Applied', 'Follow up with recruiter', 8],
    ['Tandem', 'Backend Intern', 'Saved', 'Update résumé', 12],
  ].map(([company, role, stage, action, offset]) => {
    const date = new Date()
    date.setDate(date.getDate() + offset)
    return { company, role, stage, action, due: dateKey(date), revision: 1 }
  })
}

const demo = process.argv.includes('--demo')
let temporary
if (demo) {
  const { MongoMemoryServer } = await import('mongodb-memory-server-core')
  temporary = await MongoMemoryServer.create()
}

const uri = temporary?.getUri() ?? process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/roundnote'
const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 })
const port = Number(process.env.PORT || 4173)

try {
  await client.connect()
  const applications = client.db().collection('applications')
  if (demo) await applications.insertMany(samples())
  const app = createApp(applications, demo)
  const server = app.listen(port, '127.0.0.1', () => {
    console.log(`Roundnote on http://127.0.0.1:${port}`)
  })
  async function shutdown() {
    server.close()
    await client.close()
    await temporary?.stop()
  }
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
  server.on('error', async () => {
    console.error('Could not start HTTP server. Check PORT.')
    await shutdown()
    process.exitCode = 1
  })
} catch {
  console.error('Could not open MongoDB. Check MONGODB_URI or use npm run demo.')
  await client.close()
  await temporary?.stop()
  process.exitCode = 1
}
