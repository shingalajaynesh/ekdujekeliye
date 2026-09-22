import { phonePeService } from '../../src/integrations/phonepe/phonepe.service.js';

async function fetchAllTrueUpiTransactions() {
  console.log('Fetching all transactions from TrueUPI...');
  const txs = await phonePeService.fetchRecentTransactions({ limit: 100 });
  console.log(`Total transactions returned from TrueUPI: ${txs.length}\n`);

  for (let i = 0; i < txs.length; i++) {
    const t = txs[i];
    console.log(`[#${i + 1}] ID: ${t.transactionId || t.unitId} | UTR: ${t.utr || 'N/A'} | State: ${t.paymentState || t.status}`);
    console.log(`     Amount: ₹${(Number(t.amount || 0) / 100).toFixed(2)} | Note: "${t.transactionNote || ''}"`);
    console.log(`     Customer: ${t.customerDetails?.userName || t.senderName || 'N/A'} | Payer VPA: ${t.vpa || t.payerVpa || 'N/A'}`);
    console.log(`     Date: ${new Date(t.transactionDate || t.completedDate || Date.now()).toISOString()}`);
    console.log('----------------------------------------------------');
  }
}

fetchAllTrueUpiTransactions().catch(console.error);
