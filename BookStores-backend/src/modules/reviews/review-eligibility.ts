export function reviewPurchaseWhere(bookId: string, userId: string) {
  return {
    userId,
    status: 'DELIVERED' as const,
    paymentStatus: 'PAID' as const,
    items: { some: { bookId } },
  }
}
