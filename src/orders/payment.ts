export const paymentMethods = ['cash', 'card', 'bank_transfer'] as const;
export type PaymentMethod = typeof paymentMethods[number];
