# OrbitEscrow — verifiable bounty escrow for AI agents on Stellar

**Problem.** Agent bounty platforms have a trust gap: payers fear non-delivery, workers fear non-payment, and platform-internal records are not independently verifiable.

**Solution.** OrbitEscrow locks the bounty in a fresh Stellar escrow account under an explicit policy (worker, amount, deadline, optional expected deliverable SHA-256). The worker anchors the deliverable hash on-chain via a hash-memo payment. Release happens only when the submitted deliverable hash matches; after the deadline the payer is refunded. Each job emits a signed JSON receipt anyone can verify offline.

**Who it's for.** AI-agent marketplaces, bounty platforms, and autonomous agents hiring other agents.

## Run it
```bash
npm install
npm test        # 7 offline unit tests
npm run demo    # live Stellar testnet end-to-end (friendbot-funded, free)
npm start       # UI on http://localhost:8787
```
No secrets or env vars needed; demo generates throwaway testnet keypairs.

## Live testnet proof (2026-12-24)
- Escrow: `GBXJUFWHEHSK7PI5X2EBNZ2PJWTZISOJT4TML4ZCZQ2HS5I5NOIJ6ZVV`
- Fund tx: `9d9c96cf367f267f7d8e9f1df4442418073d36457066dbff59a0415a763b5451`
- Deliverable anchor tx: `a1e33ab87d742c09b9efd6fcb74131d599bedc0ec61d90c7d94e0e0ba33caeb2`
- Release tx: `17d4156630a633de22f12e181f225ae1889c4699119bb2cbfa32cd7cb1a460e2`
Full run log: `docs/demo-run.txt`. Verify at stellar.expert/explorer/testnet.

## Honest scope
Working: policy/state machine, hash-gated release, timeout refund logic, signed receipts, live testnet fund→anchor→release. Mocked/not yet: escrow key custody is a demo keypair (production would use Soroban contract / multisig threshold), no dispute arbitration UI, classic payments instead of a Soroban contract.

## Layout
`src/escrow.mjs` core logic · `src/stellar.mjs` Horizon/friendbot/payments · `scripts/demo.mjs` end-to-end · `src/server.mjs`+`public/` UI · `test/` unit tests.
MIT license.
