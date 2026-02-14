/**
 * Payment verification: adapter pattern.
 * Implement verify(reference) for your provider (Stripe/Paystack/etc).
 * For now, we support "manual" verification (admin marks as verified) and a webhook route.
 */

export const paymentProviders = {
  manual: {
    async verify({ reference }) {
      // In manual mode, backend can't check a provider.
      return { ok: false, status: "pending", amount: null, raw: { reference } };
    },
  },
};
