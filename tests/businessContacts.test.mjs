import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizePhone, smsStatus } from '../lib/businessPhone.ts'
import { contactsCSV, defaults, eligibleContacts, groupContacts, loadDirectory } from '../lib/businessContacts.ts'

const row = {
  id: 'a', phone: '+12125550123', name: 'Shop, "A"', category: '=SUM(A1)',
  city: 'New York', state: 'NY', verified: true, owner_id: null, sms: 'Eligible'
}
test('phone validation and canonicalization', () => {
  for (const value of [null, '', '  ', '123', 'call 2125550123', '0000000000']) {
    assert.equal(normalizePhone(value, 'US'), null)
  }
  assert.equal(normalizePhone('(212) 555-0123', 'United States'), row.phone)
  assert.equal(normalizePhone('+1 212 555 0123', null), row.phone)
  assert.equal(normalizePhone('020 7946 0018', 'GB'), '+442079460018')
})
test('consent binds to a listing and opt-out wins', () => {
  const pref = { business_id: 'a', consented_at: '2024-01-01' }
  assert.equal(smsStatus('a', pref), 'Eligible')
  assert.equal(smsStatus('b', pref), 'No consent')
  assert.equal(smsStatus('a'), 'No consent')
  assert.equal(smsStatus('a', {...pref, opted_out_at: '2024-05-01'}), 'Opted out')
})
test('counts, search and combined filters', () => {
  const rows = [row, {...row, owner_id: 'x', verified: false}, {...row, phone: null}]
  assert.deepEqual(Object.values(groupContacts(rows, defaults, '', () => 'growth')).map(g => g.length), [3,2,1,1])
  const filters = {...defaults, verification:'Verified', location:'york', plan:'Growth', sms:'Eligible'}
  assert.deepEqual(groupContacts(rows, filters, '(212) 555', () => 'growth')['All businesses'], [row])
  assert.equal(groupContacts(rows, filters, '', () => 'starter')['All businesses'].length, 0)
})
test('SMS exports deduplicate and escape CSV values', () => {
  const rows = [row, row, {...row, phone:'+442079460018', sms:'Opted out'}, {...row, phone:null}]
  assert.deepEqual(eligibleContacts(rows), [row])
  const csv = contactsCSV(rows, 'https://markeetee.com')
  assert.equal(csv.split('\r\n').length, 2)
  assert.ok(csv.includes('"Shop, ""A"""'))
  assert.ok(csv.includes("'=SUM"))
  assert.ok(csv.endsWith('"Unclaimed","https://markeetee.com/businesses/a"'))
})
test('cursor pagination continues past short pages and fails on incomplete loads', async t => {
  const pages = [[{id:'a',created_at:'2024'}], [{id:'b',created_at:'2025'}], []]
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json(pages.shift()))
  assert.deepEqual((await loadDirectory()).map(r => r.id), ['b','a'])
  assert.match(mock.mock.calls[1].arguments[0], /after=a$/)
  mock.mock.mockImplementation(async () => new Response(null, {status:403}))
  await assert.rejects(loadDirectory())
})
