import { Keypair, friendbot, pay, balance } from '../src/stellar.mjs';
import { createJob, submitDeliverable, releaseJob, signReceipt, verifyReceipt, sha256hex } from '../src/escrow.mjs';
const payer=Keypair.random(), worker=Keypair.random(), escrow=Keypair.random();
console.log('payer',payer.publicKey()); console.log('worker',worker.publicKey()); console.log('escrow',escrow.publicKey());
await friendbot(payer.publicKey()); await friendbot(worker.publicKey());
const deliverable='OrbitEscrow demo deliverable: agent completed the research task.';
let job=createJob({payer:payer.publicKey(),worker:worker.publicKey(),amountXlm:5,deadlineIso:new Date(Date.now()+3600e3).toISOString(),expectedHash:sha256hex(deliverable)});
// fund escrow: create account via payment needs createAccount op; use friendbot then payer tops up is simpler but less real.
// Use payer->escrow payment after friendbot activation, amount is the locked bounty.
await friendbot(escrow.publicKey());
const fundTx=await pay({fromKp:payer,to:escrow.publicKey(),amount:5,memoHash:sha256hex('fund:'+job.id||'fund')});
console.log('fund tx',fundTx);
job=submitDeliverable(job,deliverable);
const anchorTx=await pay({fromKp:worker,to:worker.publicKey(),amount:'0.0000001',memoHash:job.deliverableHash});
console.log('deliverable anchor tx',anchorTx,'hash',job.deliverableHash);
job=releaseJob(job);
const releaseTx=await pay({fromKp:escrow,to:worker.publicKey(),amount:5,memoHash:job.deliverableHash});
console.log('release tx',releaseTx);
const receipt={job:job.id||'demo',state:job.state,fundTx,anchorTx,releaseTx,deliverableHash:job.deliverableHash,amountXlm:5};
receipt.signature=signReceipt(escrow,receipt);
console.log('receipt',JSON.stringify(receipt,null,2));
const {signature,...unsigned}=receipt; console.log('receipt verifies',verifyReceipt(escrow.publicKey(),unsigned,signature));
console.log('worker balance',await balance(worker.publicKey()));
