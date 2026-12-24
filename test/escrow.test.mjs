import test from 'node:test';
import assert from 'node:assert/strict';
import { Keypair } from '@stellar/stellar-sdk';
import {
  sha256hex,
  createJob,
  submitDeliverable,
  releaseJob,
  refundJob,
  signReceipt,
  verifyReceipt,
} from '../src/escrow.mjs';

const PAYER = 'GPAYER_TEST_ADDRESS';
const WORKER = 'GWORKER_TEST_ADDRESS';
const DELIVERABLE = 'the quick brown fox';
const FUTURE = '2999-01-01T00:00:00.000Z';
const PAST = '2000-01-01T00:00:00.000Z';

function makeJob(overrides = {}) {
  return createJob({
    payer: PAYER,
    worker: WORKER,
    amountXlm: 25,
    deadlineIso: FUTURE,
    expectedHash: sha256hex(DELIVERABLE),
    ...overrides,
  });
}

test('sha256hex is deterministic and rejects non-strings', () => {
  assert.equal(sha256hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(sha256hex(DELIVERABLE), sha256hex(DELIVERABLE));
  assert.throws(() => sha256hex(123), TypeError);
});

test('happy path: create, submit, release', () => {
  const job = makeJob();
  assert.equal(job.state, 'funded');
  assert.equal(job.expectedHash, sha256hex(DELIVERABLE));

  const submitted = submitDeliverable(job, DELIVERABLE);
  assert.equal(submitted.state, 'submitted');
  assert.equal(submitted.deliverableHash, sha256hex(DELIVERABLE));
  assert.equal(job.state, 'funded', 'original job object is not mutated');

  const released = releaseJob(submitted);
  assert.equal(released.state, 'released');
  assert.ok(released.releasedAt);
  assert.throws(() => releaseJob(released));
});

test('createJob validates inputs', () => {
  assert.throws(() => makeJob({ payer: '' }), TypeError);
  assert.throws(() => makeJob({ amountXlm: 0 }), RangeError);
  assert.throws(() => makeJob({ amountXlm: -5 }), RangeError);
  assert.throws(() => makeJob({ deadlineIso: 'not-a-date' }), RangeError);
  assert.throws(() => makeJob({ expectedHash: 'zz' }), RangeError);
  assert.throws(() => makeJob({ worker: PAYER }), RangeError);
});

test('hash mismatch: release rejects wrong deliverable', () => {
  const job = submitDeliverable(makeJob(), 'tampered text');
  assert.equal(job.state, 'submitted');
  assert.throws(() => releaseJob(job), /hash mismatch/);
});

test('early refund rejection and post-deadline refund', () => {
  const job = makeJob();
  assert.throws(() => refundJob(job, new Date(Date.parse(FUTURE) - 1000)), /before deadline/);
  assert.equal(job.state, 'funded');

  const late = refundJob(job, new Date(Date.parse(FUTURE) + 1000));
  assert.equal(late.state, 'refunded');
  assert.ok(late.refundedAt);

  const expired = makeJob({ deadlineIso: PAST });
  assert.equal(refundJob(expired, new Date()).state, 'refunded');
});

test('receipt verify: valid signature verifies, tampered object fails', () => {
  const keypair = Keypair.random();
  const receipt = { jobId: 'job-1', payer: PAYER, worker: WORKER, amountXlm: 25, state: 'released' };

  const sig = signReceipt(keypair, receipt);
  assert.equal(typeof sig, 'string');
  assert.equal(verifyReceipt(keypair.publicKey(), receipt, sig), true);

  assert.equal(
    verifyReceipt(keypair.publicKey(), { ...receipt, amountXlm: 999 }, sig),
    false,
  );
  assert.equal(verifyReceipt(Keypair.random().publicKey(), receipt, sig), false);
  assert.equal(verifyReceipt(keypair.publicKey(), receipt, 'not-base64!!'), false);
  assert.throws(() => verifyReceipt('', receipt, sig), TypeError);
});

test('receipt signature is independent of key order', () => {
  const keypair = Keypair.random();
  const sig = signReceipt(keypair, { b: 2, a: 1 });
  assert.equal(verifyReceipt(keypair.publicKey(), { a: 1, b: 2 }, sig), true);
});