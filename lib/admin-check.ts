import assert from 'node:assert/strict'
import { parseMemberImport } from './admin-import'
import { canServeVoters, validBounds } from './admin-rules'

// Run with npx tsx lib/admin-check.ts.
const csv = parseMemberImport('nim,name\n00123,"Nama, Awal"\n00123,Duplikat\n123,Invalid\n', 'csv')
assert.deepEqual(csv.rows.map(({ nim, name }) => ({ nim, name })), [{ nim: '00123', name: 'Nama, Awal' }])
assert.equal(csv.errors.length, 2)
assert.equal(parseMemberImport('[{"nim":12345,"name":"Invalid"}]', 'json').rows.length, 0)
assert.equal(parseMemberImport('[{"nim":"01234","name":"Valid","isActive":false}]', 'json').rows[0]?.isActive, false)
assert.equal(validBounds('PAIR', 1, 2), false)
assert.equal(validBounds('PAIR', 2, 2), true)
assert.equal(validBounds('MULTIPLE', 1, 1), false)
assert.equal(canServeVoters(['a', 'b'], ['a', 'b'], 2, false), false)
assert.equal(canServeVoters(['a', 'b'], ['a', 'b', 'c'], 2, false), true)
assert.equal(canServeVoters(['a'], ['a', 'a'], 2, true), false)
