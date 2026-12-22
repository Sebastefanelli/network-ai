import { expect, test } from 'vitest'
import { record } from '../../src/domain/edit'
import { office } from '../../src/scenarios/office'
import { parseScenario } from '../../src/domain/scenario'
import lan from '../../src/scenarios/lan.json?raw'
import studio from '../../src/scenarios/studio.json?raw'
import { preview } from '../../src/engine/preview'

test('la vista programada respeta dirección, perfiles, eventos y fin de corrida', () => {
  const rising = parseScenario(studio)
  expect(preview(rising, 20, 'ds', 'reverse').crossing).toMatchObject({
    t: 30,
    demand: 202,
    capacity: 200,
  })
  expect(preview(rising, 20, 'ds', 'forward').crossing).toBeUndefined()
  expect(preview(parseScenario(lan), 20, 'rd', 'forward').peak?.demand).toBe(81)
  const cut = record(office, { kind: 'linkState', id: 'ra', up: false, t: 25 })
  expect(preview(cut, 20, 'ra', 'forward')).toMatchObject({ down: 6, crossing: undefined })
  expect(preview(office, 20, 'ra', 'forward').crossing?.t).toBe(25)
  expect(preview(office, 596, 'ra', 'forward').end).toBe(599)
})
