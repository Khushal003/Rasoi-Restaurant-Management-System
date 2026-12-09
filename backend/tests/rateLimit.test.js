const test = require('node:test');
const assert = require('node:assert/strict');
const { createRateLimiter } = require('../utils/rateLimit');

function run(limiter, ip) {
  let err = null;
  limiter({ ip }, { set() {} }, (e) => { err = e || null; });
  return err;
}

test('rate limiter allows requests up to the max, then blocks with 429', () => {
  const limiter = createRateLimiter({ windowMs: 60000, max: 3, message: 'slow down' });
  assert.equal(run(limiter, '1.1.1.1'), null);
  assert.equal(run(limiter, '1.1.1.1'), null);
  assert.equal(run(limiter, '1.1.1.1'), null);
  const blocked = run(limiter, '1.1.1.1');
  assert.equal(blocked.status, 429);
  assert.equal(run(limiter, '2.2.2.2'), null, 'other clients are not affected');
});
