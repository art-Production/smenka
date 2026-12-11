import { connect, exportObsidian, generate, importPlans, initialize, learningLinks, review } from './learning.mjs'

const [action, ...args] = process.argv.slice(2)
let db
try {
  db = connect()
  await initialize(db)
  let result
  switch (action) {
    case 'import': result = await importPlans(db, args[0]); break
    case 'generate': result = await generate(db); break
    case 'list': {
      const status = args[0] || 'pending'
      if (!['pending', 'approved', 'rejected'].includes(status)) throw new Error('Use pending, approved or rejected.')
      result = await learningLinks(db, status)
      break
    }
    case 'review':
      await review(db, args[0], args[1])
      result = { id: args[0], status: args[1] }
      break
    case 'export':
      if (!args[0]) throw new Error('Provide the directory for the Obsidian export.')
      result = await exportObsidian(db, args[0])
      break
    default: throw new Error('Use import, generate, list, review or export.')
  }
  console.log(JSON.stringify(result, null, 2))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally {
  await db?.end()
}
