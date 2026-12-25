import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('review external leads without publishing or assigning OSM identities', () => {
  const dir = mkdtempSync(join(tmpdir(), 'leads-'))
  try {
    const file = join(dir, 'input.json')
    const base = { source: 'fixture', city: 'Clarkston', state: 'GA', lat: 33.8, lon: -84.2 }
    const tags = { name: 'Example Jollof', amenity: 'restaurant', phone: '4045550100' }
    const row = { ...base, tags }
    writeFileSync(file, JSON.stringify([
      row, row, { ...row, state: 'TX' }, { ...base, tags: { ...tags, phone: '' } },
      { ...base, tags: { ...tags, name: 'Example Pizza' } },
      { ...base, tags: { ...tags, name: 'Cafe', cuisine: 'Rwandan' } },
      { ...base, tags: { name: 'West African Market', shop: 'food', phone: tags.phone } },
    ]))
    const args = ['scripts/import-osm-businesses.mts', '--cities', 'scripts/osm-cities.json', '--review-leads', file]
    execFileSync(process.execPath, args)
    const results = JSON.parse(readFileSync(file + '.review.json', 'utf8'))
    assert.deepEqual(results.map((item: { name: string }) => item.name), ['Example Jollof', 'Cafe', 'West African Market'])
    assert.equal(results[0].source_id, undefined)
    assert.throws(() => execFileSync(process.execPath, [...args, '--publish'], { stdio: 'pipe' }), /manual review/)
  } finally {
    rmSync(dir, { recursive: true })
  }
})
