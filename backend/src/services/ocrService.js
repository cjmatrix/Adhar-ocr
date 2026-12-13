import { createScheduler, createWorker } from 'tesseract.js'

let schedulerPromise = null

async function initializeScheduler() {
  const scheduler = createScheduler()
  const workerOne = await createWorker('eng')
  const workerTwo = await createWorker('eng')
  await Promise.all([
    workerOne.setParameters({ preserve_interword_spaces: '1' }),
    workerTwo.setParameters({ preserve_interword_spaces: '1' }),
  ])
  scheduler.addWorker(workerOne)
  scheduler.addWorker(workerTwo)
  return scheduler
}

async function getScheduler() {
  if (!schedulerPromise) {
    schedulerPromise = initializeScheduler().catch((err) => {
      schedulerPromise = null
      throw err
    })
  }
  return schedulerPromise
}

export async function extractTextFromPair(frontBuffer, backBuffer) {
  const scheduler = await getScheduler()
  const [frontResult, backResult] = await Promise.all([
    scheduler.addJob('recognize', frontBuffer),
    scheduler.addJob('recognize', backBuffer),
  ])

  return {
    frontText: frontResult.data.text ?? '',
    frontConfidence: frontResult.data.confidence ?? 0,
    backText: backResult.data.text ?? '',
    backConfidence: backResult.data.confidence ?? 0,
  }
}

export async function terminateOcrWorkers() {
  if (!schedulerPromise) {
    return
  }
  const current = schedulerPromise
  schedulerPromise = null
  const scheduler = await current
  await scheduler.terminate()
}
