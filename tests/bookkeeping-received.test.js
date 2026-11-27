import {test} from 'node:test';
import assert from 'node:assert/strict';
import {receiptYear,nextBookNumber} from '../server/bookkeeping.js';
import {db} from '../server/core.js';
test('tahun penerimaan mengikuti zona waktu dan batas pergantian tahun',()=>{
 assert.equal(receiptYear('2026-12-31T16:59:59Z','Asia/Jakarta'),2026);
 assert.equal(receiptYear('2026-12-31T17:00:00Z','Asia/Jakarta'),2027);
 assert.equal(receiptYear('2026-12-31T17:00:00Z','UTC'),2026);
});
test('nomor penerimaan terpisah per mode dan kembali satu pada tahun baru',async()=>{
 assert.equal(process.env.NODE_ENV,'test');
 const key='book:internal:2193',key2='book:eksternal:2193',key3='book:internal:2194';
 try {
  await db.counter.deleteMany({where:{key:{in:[key,key2,key3]}}});
  assert.deepEqual(await nextBookNumber(db,'internal',2193),{bookYear:2193,bookNumber:1});
  assert.equal((await nextBookNumber(db,'internal',2193)).bookNumber,2);
  assert.equal((await nextBookNumber(db,'eksternal',2193)).bookNumber,1);
  assert.equal((await nextBookNumber(db,'internal',2194)).bookNumber,1);
 }finally{await db.counter.deleteMany({where:{key:{in:[key,key2,key3]}}});await db.$disconnect();}
});
