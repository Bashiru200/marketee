// Run with node --experimental-test-module-mocks --test tests/adminBusinesses.test.mjs
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('@/')) {
      return next(new URL('../' + specifier.slice(2) + '.ts', import.meta.url).href, context)
    }
    return next(specifier, context)
  }
})
let permission = false
let unavailable = false
const db = {
  from(table) {
    const query = {
      select: () => query, eq: () => query, order: () => query,
      single: () => ({data:{admin_permissions: permission ? ['manage_businesses'] : []}}),
      limit: () => ({data:[{id:'x',phone:'2125550123',country:'US'}]}),
      in: () => unavailable ? {error:true} : {data:[{business_id:'x',phone:'+12125550123',consented_at:'2020-01-01'}]}
    }
    assert.ok(['profiles','businesses','business_sms_preferences'].includes(table))
    return query
  }
}
mock.module('../lib/adminAuth.ts', { namedExports: {
  requireAdminAccess: async () => ({id:'user',isSuperAdmin:false}),
  createAdminClient: () => db,
  authErrorResponse(error) {
    assert.equal(error.message,'FORBIDDEN')
    return new Response(null, {status:403})
  }
}})
const { GET } = await import('../app/api/admin/businesses/route.ts')
const request = new Request('https://example.com/api/admin/businesses')
test('business permission required', async () => {
  assert.equal((await GET(request)).status,403)
})
test('authorized directory returns normalized numbers and no private evidence', async () => {
  permission = true
  const response = await GET(request)
  assert.equal(response.headers.get('cache-control'),'private, no-store')
  assert.deepEqual(await response.json(), [{id:'x',phone:'+12125550123',country:'US',sms:'Eligible'}])
})
test('unavailable preferences disable eligibility', async () => {
  permission = true
  unavailable = true
  assert.equal((await (await GET(request)).json())[0].sms,'Unavailable')
})
