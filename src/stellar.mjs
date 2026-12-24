import { Horizon, Keypair, Networks, TransactionBuilder, Operation, Asset, Memo, BASE_FEE } from '@stellar/stellar-sdk';
export const server = new Horizon.Server('https://horizon-testnet.stellar.org');
export async function friendbot(pub){ const r=await fetch(`https://friendbot.stellar.org/?addr=${pub}`); if(!r.ok) throw new Error('friendbot '+r.status); return r.json(); }
export async function pay({fromKp,to,amount,memoHash}){
  const acct = await server.loadAccount(fromKp.publicKey());
  let b = new TransactionBuilder(acct,{fee:BASE_FEE,networkPassphrase:Networks.TESTNET})
    .addOperation(Operation.payment({destination:to,asset:Asset.native(),amount:String(amount)}));
  if(memoHash) b = b.addMemo(Memo.hash(Buffer.from(memoHash,'hex')));
  const tx=b.setTimeout(60).build(); tx.sign(fromKp);
  const res=await server.submitTransaction(tx); return res.hash;
}
export async function balance(pub){ const a=await server.loadAccount(pub); return a.balances.find(x=>x.asset_type==='native')?.balance; }
export { Keypair };
