import PQueue from 'p-queue'

export const bitrixQueue: PQueue = new PQueue({
  intervalCap: 2,
  interval: 1000
})
