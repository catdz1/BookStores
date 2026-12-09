export function shouldRejectCartQuantity(quantity: number, currentQuantity: number, stock: number) {
  return quantity > stock && quantity >= currentQuantity
}
