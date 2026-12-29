import { describe, expect, it } from 'vitest'
import {
  acceptWaterJob,
  afterResting,
  BENCH_ENERGY,
  afterRunning,
  BREATH,
  outOfBreath,
  arrive,
  askCaravan,
  buy,
  claimWaterWage,
  confirmAnswer,
  deliverSack,
  fillAtWell,
  fromSaved,
  hear,
  newState,
  pourIntoTrough,
  record,
  refillInk,
  rentRoom,
  restOnBench,
  returnContainer,
  sleep,
  takeContainer,
  takeSack,
  type BabState,
  type Result,
} from '../src/world/madinah/bab1/state'
import { objective, timeline } from '../src/world/madinah/bab1/plan'

/** Apply a step that must succeed. */
function must(r: Result): BabState {
  if (!r.ok) throw new Error('refused: ' + r.why)
  return r.state
}

function why(r: Result) {
  return r.ok ? 'ok' : r.why
}

/** The whole first day: 0 dinar → water job → 12 → rent and sleep → bag, book, pen → a note. */
function firstDay() {
  let s = newState()
  s = must(askCaravan(s))
  s = must(acceptWaterJob(s))
  s = must(takeContainer(s))
  s = must(fillAtWell(s))
  s = must(pourIntoTrough(s))
  s = must(returnContainer(s))
  s = must(claimWaterWage(s))
  return s
}

describe('a new traveller', () => {
  it('starts with nothing: no money, no items, no ink, full energy, day 1', () => {
    const s = newState()
    expect(s).toMatchObject({ dinar: 0, items: [], ink: 0, energy: 100, day: 1, water: 'none', notes: [] })
    expect(objective(s)?.target).toBe('penjaga')
    expect(timeline(s)[0].state).toBe('active')
  })
})

describe('the water job', () => {
  it('pays 12 dinar once the container is back, and never twice', () => {
    const s = firstDay()
    expect(s.dinar).toBe(12)
    expect(s.water).toBe('paid')
    expect(why(claimWaterWage(s))).toBe('alreadyPaid')
  })

  it('refuses to pour an empty container', () => {
    let s = must(acceptWaterJob(newState()))
    s = must(takeContainer(s))
    expect(why(pourIntoTrough(s))).toBe('emptyContainer')
  })

  it('pays nothing before the work is finished', () => {
    let s = must(acceptWaterJob(newState()))
    expect(why(claimWaterWage(s))).toBe('notDone')
    s = must(takeContainer(s))
    s = must(fillAtWell(s))
    expect(why(claimWaterWage(s))).toBe('notDone')
    s = must(pourIntoTrough(s))
    expect(why(claimWaterWage(s))).toBe('notDone')
  })

  it('a refresh mid-job resumes from the saved step, and still pays only once', () => {
    let s = must(takeContainer(must(acceptWaterJob(newState()))))
    s = must(fillAtWell(s))
    // The saved document is read back after a reload.
    const reloaded = fromSaved(JSON.parse(JSON.stringify(s)))
    expect(reloaded.water).toBe('full')
    let r = must(pourIntoTrough(reloaded))
    r = must(returnContainer(r))
    r = must(claimWaterWage(r))
    const again = fromSaved(JSON.parse(JSON.stringify(r)))
    expect(why(claimWaterWage(again))).toBe('alreadyPaid')
    expect(again.dinar).toBe(12)
  })

  it('returning the container early just reopens the job', () => {
    let s = must(takeContainer(must(acceptWaterJob(newState()))))
    s = must(returnContainer(s))
    expect(s.water).toBe('offered')
  })

  it('work uses energy but works even at zero', () => {
    let s = { ...must(takeContainer(must(acceptWaterJob(newState())))), energy: 0 }
    s = must(fillAtWell(s))
    expect(s.energy).toBe(0)
  })
})

describe('room, sleep and energy', () => {
  it('rent costs 3 for one night; sleeping uses the night, restores energy and moves the day on', () => {
    let s = { ...firstDay(), energy: 20 }
    expect(why(sleep(s))).toBe('notRented')
    s = must(rentRoom(s))
    expect(s.dinar).toBe(9)
    expect(why(rentRoom(s))).toBe('alreadyRented')
    s = must(sleep(s))
    expect(s).toMatchObject({ energy: 100, day: 2, spawn: 'rumah' })
    // The night is used: renting is needed again, and nothing owned is lost.
    expect(why(sleep(s))).toBe('notRented')
  })

  it('cannot rent without money', () => {
    expect(why(rentRoom(newState()))).toBe('noMoney')
  })

  it('the caravan bench is free and restores up to 60', () => {
    const s = must(restOnBench({ ...newState(), energy: 10 }))
    expect(s.energy).toBe(60)
    expect(s.dinar).toBe(0)
    expect(why(restOnBench(s))).toBe('rested')
  })

  it('running drains energy, never below zero', () => {
    expect(afterRunning(1, 10)).toBe(0)
    expect(afterRunning(50, 1)).toBeCloseTo(48.8)
  })
  it('walking or standing wins energy back, one point per two seconds, only up to the bench', () => {
    expect(afterResting(10, 2)).toBeCloseTo(11)
    expect(afterResting(59, 10)).toBe(BENCH_ENERGY)
    expect(afterResting(80, 10)).toBe(80)
  })

  it('with no energy left one walks, and does not run again on the first crumb', () => {
    // Lari held down for a minute, sixty frames a second, beginning with nothing.
    const dt = 1 / 60
    let energy = 0
    let tired = false
    const run: boolean[] = []
    for (let i = 0; i < 60 * 60; i++) {
      tired = outOfBreath(tired, energy)
      run.push(!tired)
      energy = tired ? afterResting(energy, dt) : afterRunning(energy, dt)
    }
    expect(run.slice(0, 9.9 * 60)).not.toContain(true)
    // Breath again after ten seconds; then turns of running and walking, never a flutter between the two.
    expect(run[10.1 * 60]).toBe(true)
    expect(run.filter((r, i) => i > 0 && r !== run[i - 1]).length).toBeLessThan(12)
    // Whoever is merely low, and never ran dry, may still run; and rest at the bench ends it at once.
    expect(outOfBreath(false, BREATH - 1)).toBe(false)
    expect(outOfBreath(true, BENCH_ENERGY)).toBe(false)
  })
})

describe('shops', () => {
  it('rent + bag + book + pen = 11 of 12, leaving 1', () => {
    let s = must(rentRoom(firstDay()))
    s = must(buy(s, 'beg'))
    s = must(buy(s, 'kitab'))
    s = must(buy(s, 'pena'))
    expect(s.dinar).toBe(1)
    expect(s.ink).toBe(5)
    expect(timeline(s).map((t) => t.state)).toEqual(['done', 'done', 'done', 'done', 'active'])
  })

  it('a bag can be bought without a bag; nothing is bought twice; never below zero', () => {
    let s = { ...newState(), dinar: 4 }
    s = must(buy(s, 'beg'))
    expect(why(buy(s, 'beg'))).toBe('owned')
    expect(why(buy(s, 'kitab'))).toBe('noMoney')
    expect(s.dinar).toBe(1)
  })

  it('ink refills for 1, only with a pen and when not full', () => {
    let s = { ...newState(), dinar: 5 }
    expect(why(refillInk(s))).toBe('noPen')
    s = must(buy(s, 'pena'))
    expect(why(refillInk(s))).toBe('inkFull')
    s = { ...s, ink: 0 }
    s = must(refillInk(s))
    expect(s).toMatchObject({ ink: 5, dinar: 2 })
  })
})

describe('learning and the kitab', () => {
  it('hearing needs no tools; recording needs book, pen and ink; a note costs one charge once', () => {
    let s = newState()
    s = must(hear(s, 'qalun-1'))
    s = must(confirmAnswer(s, 'guru-1'))
    expect(why(record(s, 'catatan-1'))).toBe('noBook')
    s = { ...s, items: ['kitab'] }
    expect(why(record(s, 'catatan-1'))).toBe('noPen')
    s = { ...s, items: ['kitab', 'pena'], ink: 0 }
    expect(why(record(s, 'catatan-1'))).toBe('noInk')
    s = { ...s, ink: 2 }
    s = must(record(s, 'catatan-1'))
    expect(s).toMatchObject({ ink: 1, notes: ['catatan-1'] })
    // Writing it again, or reloading, costs nothing.
    s = must(record(fromSaved(JSON.parse(JSON.stringify(s))), 'catatan-1'))
    expect(s.ink).toBe(1)
  })

  it('running out of ink keeps every clue and note', () => {
    const s = { ...newState(), heard: ['qalun-1', 'warsy-1'], notes: ['catatan-1'], ink: 0, items: ['kitab' as const, 'pena' as const] }
    expect(why(record(s, 'catatan-2'))).toBe('noInk')
    expect(s.heard).toHaveLength(2)
    expect(s.notes).toHaveLength(1)
  })
})

describe('the job that needs no money', () => {
  it('a sack of dates pays 4 on delivery, once a day, and not with full hands', () => {
    let s = newState()
    s = must(takeSack(s))
    expect(why(takeSack(s))).toBe('handsFull')
    s = must(deliverSack(s))
    expect(s.dinar).toBe(4)
    expect(why(takeSack(s))).toBe('doneToday')
    expect(why(deliverSack(s))).toBe('notCarrying')
    const carrying = must(takeContainer(must(acceptWaterJob(newState()))))
    expect(why(takeSack(carrying))).toBe('handsFull')
  })
})

describe('saved data', () => {
  it('odd or missing fields fall back safely', () => {
    const s = fromSaved({ dinar: -5, energy: 400, items: ['beg', 'pedang'], water: 'curi', ink: 9 })
    expect(s).toMatchObject({ dinar: 0, energy: 100, items: ['beg'], water: 'none', ink: 5 })
  })
})

describe('arriving in the world', () => {
  it('starts with empty hands: a carried container goes back to the store, a sack to the caravan', () => {
    const fresh = newState()
    expect(arrive(fresh)).toBe(fresh)
    const borrowed = must(takeContainer(must(acceptWaterJob(newState()))))
    expect(arrive(borrowed).water).toBe('offered')
    const full = must(fillAtWell(borrowed))
    expect(arrive(full).water).toBe('offered')
    // After pouring the work is done: only the wage is left to collect.
    const poured = must(pourIntoTrough(full))
    expect(arrive(poured).water).toBe('returned')
    expect(must(claimWaterWage(arrive(poured))).dinar).toBe(12)
    const sack = must(takeSack(newState()))
    const back = arrive(sack)
    expect(back.sack).toBe(false)
    // Not delivered, so it can be taken again the same day.
    expect(takeSack(back).ok).toBe(true)
  })

  it('the first goal is finding a room; the job is shown as earning the rent', () => {
    let s = newState()
    expect(objective(s)?.key).toBe('askCaravan')
    s = must(askCaravan(s))
    expect(objective(s)?.key).toBe('meetHost')
    s = must(takeContainer(must(acceptWaterJob(s))))
    expect(objective(s)?.key).toBe('fill')
  })
})
