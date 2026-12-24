import { createHash, timingSafeEqual } from 'node:crypto';
import { Keypair } from '@stellar/stellar-sdk';

const HEX64 = /^[0-9a-f]{64}$/i;

export function sha256hex(text) {
  if (typeof text !== 'string') throw new TypeError('text must be a string');
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function assertNonEmptyString(value, name) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new TypeError(`${name} must be a non-empty string`);
  }
}

export function createJob({ payer, worker, amountXlm, deadlineIso, expectedHash } = {}) {
  assertNonEmptyString(payer, 'payer');
  assertNonEmptyString(worker, 'worker');
  if (payer === worker) throw new RangeError('payer and worker must differ');
  if (typeof amountXlm !== 'number' || !Number.isFinite(amountXlm) || amountXlm <= 0) {
    throw new RangeError('amountXlm must be a positive finite number');
  }
  if (typeof deadlineIso !== 'string' || Number.isNaN(Date.parse(deadlineIso))) {
    throw new RangeError('deadlineIso must be a valid ISO date string');
  }
  if (typeof expectedHash !== 'string' || !HEX64.test(expectedHash)) {
    throw new RangeError('expectedHash must be a 64-char hex sha256 digest');
  }
  return Object.freeze({
    payer,
    worker,
    amountXlm,
    deadlineIso: new Date(deadlineIso).toISOString(),
    expectedHash: expectedHash.toLowerCase(),
    state: 'funded',
    deliverableText: null,
    deliverableHash: null,
    submittedAt: null,
    releasedAt: null,
    refundedAt: null,
  });
}

function requireState(job, allowed, action) {
  if (!job || typeof job !== 'object') throw new TypeError('job must be an object');
  if (!allowed.includes(job.state)) {
    throw new Error(`cannot ${action}: job state is "${job.state}", expected one of ${allowed.join(', ')}`);
  }
}

function transition(job, patch) {
  return Object.freeze({ ...job, ...patch });
}

export function submitDeliverable(job, text) {
  requireState(job, ['funded', 'submitted'], 'submit deliverable');
  assertNonEmptyString(text, 'text');
  return transition(job, {
    state: 'submitted',
    deliverableText: text,
    deliverableHash: sha256hex(text),
    submittedAt: new Date().toISOString(),
  });
}

function hashesMatch(a, b) {
  const left = Buffer.from(a, 'hex');
  const right = Buffer.from(b, 'hex');
  return left.length === right.length && timingSafeEqual(left, right);
}

export function releaseJob(job) {
  requireState(job, ['submitted'], 'release');
  const actual = job.deliverableHash ?? sha256hex(job.deliverableText ?? '');
  if (!hashesMatch(actual, job.expectedHash)) {
    throw new Error(`hash mismatch: expected ${job.expectedHash}, got ${actual}`);
  }
  return transition(job, { state: 'released', releasedAt: new Date().toISOString() });
}

export function refundJob(job, now = new Date()) {
  requireState(job, ['funded', 'submitted'], 'refund');
  const nowMs = now instanceof Date ? now.getTime() : Date.parse(now);
  if (Number.isNaN(nowMs)) throw new TypeError('now must be a valid Date or date string');
  const deadlineMs = Date.parse(job.deadlineIso);
  if (nowMs < deadlineMs) {
    throw new Error(`cannot refund before deadline ${job.deadlineIso}`);
  }
  return transition(job, { state: 'refunded', refundedAt: new Date(nowMs).toISOString() });
}

function canonical(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
}

function receiptBytes(obj) {
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) {
    throw new TypeError('receipt object must be a plain object');
  }
  return Buffer.from(canonical(obj), 'utf8');
}

export function signReceipt(keypair, obj) {
  if (!keypair || typeof keypair.sign !== 'function' || typeof keypair.publicKey !== 'function') {
    throw new TypeError('keypair must be a Stellar Keypair');
  }
  return keypair.sign(receiptBytes(obj)).toString('base64');
}

export function verifyReceipt(pubkey, obj, sigB64) {
  if (typeof pubkey !== 'string' || pubkey.length === 0) {
    throw new TypeError('pubkey must be a non-empty string');
  }
  if (typeof sigB64 !== 'string' || sigB64.length === 0) {
    throw new TypeError('sigB64 must be a non-empty base64 string');
  }
  const verifier = Keypair.fromPublicKey(pubkey);
  const signature = Buffer.from(sigB64, 'base64');
  try {
    return verifier.verify(receiptBytes(obj), signature);
  } catch {
    return false;
  }
}