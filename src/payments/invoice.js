/**
 * Toy invoice payment module. This is where PLAY-42 wants retry handling.
 * Edit freely — it's a playground. Nothing here runs in CI.
 */
export async function chargeInvoice(invoice, gateway) {
  const result = await gateway.charge(invoice.id, invoice.amount);
  if (!result.ok) {
    // PLAY-42: we currently give up immediately. Add retry with backoff!
    throw new Error(`Invoice payment failed: ${result.reason}`);
  }
  return result;
}
// playground test
