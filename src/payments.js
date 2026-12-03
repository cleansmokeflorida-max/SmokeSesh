// Mock payment provider. It never contacts a processor and never charges anyone.
// Swap in a real provider (e.g. Stripe) only after the owner authorizes live billing.
export class MockPaymentProvider {
  constructor() { this.charges = []; this.live = false; }
  charge({ customerId, amountCents, description }) {
    if (!Number.isInteger(amountCents) || amountCents < 0) throw new Error('Invalid amount');
    const record = { id: `mock_ch_${this.charges.length + 1}`, customerId, amountCents, description, live: false, status: 'simulated' };
    this.charges.push(record);
    return record;
  }
}
