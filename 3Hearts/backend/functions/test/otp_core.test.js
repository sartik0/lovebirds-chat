'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const c=require('../otp_core');
const secret='server-only-test-secret';
test('email normalization',()=>{
 assert.equal(c.normalizeEmail('  TEST@Example.COM '),'test@example.com');
 assert.throws(()=>c.normalizeEmail('invalid email'));
});
test('constant-time digest comparison and address binding',()=>{
 const a=c.codeDigest(secret,'a@example.com','018872');
 assert.ok(c.safeCodeEqual(a,c.codeDigest(secret,'a@example.com','018872')));
 assert.ok(!c.safeCodeEqual(a,c.codeDigest(secret,'b@example.com','018872')));
 assert.ok(!c.safeCodeEqual(a,c.codeDigest(secret,'a@example.com','018873')));
});
test('rate limits and cooldown',()=>{
 const now=Date.now();
 assert.equal(c.nextHourlyCount({},now).hourCount,1);
 assert.equal(c.nextHourlyCount({hourWindow:now-10000,hourCount:4},now).hourCount,5);
 assert.equal(c.canIssue({lastSent:now-10000},{hourCount:1},{hourCount:1},now),false);
 assert.equal(c.canIssue({lastSent:now-61000},{hourCount:5},{hourCount:12},now),true);
 assert.equal(c.canIssue({}, {hourCount:6},{hourCount:1},now),false);
 assert.equal(c.canIssue({}, {hourCount:1},{hourCount:13},now),false);
});
