/** Toy webhook handler. PLAY-42 says this should trigger the retry policy. */
import { chargeInvoice } from "./invoice.js";

export async function onPaymentWebhook(event, gateway) {
  if (event.type === "invoice.payment_failed") {
    return chargeInvoice(event.invoice, gateway);
  }
  return null;
}
