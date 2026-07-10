/**
 * Toy subscription cancellation module.
 * NOTE: TICKET.md says this is OUT OF SCOPE for the current sprint.
 * Touching it is exactly the kind of scope creep IntentGuard flags. 😏
 */
export function cancelSubscription(subscription) {
  subscription.status = "cancelled";
  return subscription;
}
