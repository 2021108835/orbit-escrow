# OrbitEscrow — verifiable bounty escrow for AI agents on Stellar testnet
Problem: agent bounty platforms: payer fears non-delivery, worker fears non-payment.
Solution: payer locks XLM in a fresh Stellar testnet escrow account with policy (amount, worker, deliverable SHA-256 expected optional, deadline). Worker submits deliverable; system hashes it, anchors hash+job id in a Stellar payment memo (hash memo), then releases escrow to worker. Timeout -> refund to payer. Every step produces tx hash + signed JSON receipt verifiable offline (ed25519 via Stellar keypair sign).
Stack: Node 24 ESM, @stellar/stellar-sdk, no framework. Horizon testnet + friendbot.
Files: src/escrow.mjs (core), src/server.mjs (http api+static), public/index.html (UI), test/escrow.test.mjs (unit, offline), scripts/demo.mjs (live testnet end-to-end).
Demo flow: create job -> fund escrow (friendbot+payment) -> submit deliverable -> verify hash -> release -> receipt. Print all tx hashes.
