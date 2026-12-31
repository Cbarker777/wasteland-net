import { expect, it } from 'vitest'
import { BADGES } from './badges'
import { countDays } from './text'

it('counts one day as a day', () => {
  expect([0, 1, 2].map(countDays)).toEqual(['0 days', '1 day', '2 days'])
})

it('uses the right article in boss badges', () => {
  const text = (id: string) => BADGES.find((b) => b.id === id)!.description
  expect(text('boss-pass')).toMatch(/^Pass an Extra boss battle/)
  expect(text('technician-boss-pass')).toMatch(/^Pass a Technician boss battle/)
})
