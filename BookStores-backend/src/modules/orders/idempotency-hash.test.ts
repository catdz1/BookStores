import assert from 'node:assert/strict'
import test from 'node:test'
import { hashCheckoutPayload } from './idempotency-hash.js'

const payload = {
  paymentMethod: 'COD', shippingProvider: 'GHN', recipient: 'Nguyen Van A', phone: '0900000000', province: 'Ha Noi', provinceId: 201,
  district: 'Cau Giay', districtId: 1485, ward: 'Dich Vong', wardCode: '00123', street: '12 Nguyen Trai', promotionCode: ' book 10 ',
}

test('checkout payload hash is stable for reordered lines and normalized text/coupon codes', () => {
  const first = hashCheckoutPayload(payload, [{ bookId: 'b-2', quantity: 2 }, { bookId: 'b-1', quantity: 1 }])
  const reordered = hashCheckoutPayload({ ...payload, recipient: ' Nguyen   Van A ', promotionCode: 'BOOK10' }, [{ bookId: 'b-1', quantity: 1 }, { bookId: 'b-2', quantity: 2 }])
  assert.equal(first, reordered)
})

test('checkout payload hash changes when an item, payment method, carrier, address, or coupon changes', () => {
  const original = hashCheckoutPayload(payload, [{ bookId: 'b-1', quantity: 1 }])
  assert.notEqual(hashCheckoutPayload(payload, [{ bookId: 'b-1', quantity: 2 }]), original)
  assert.notEqual(hashCheckoutPayload({ ...payload, paymentMethod: 'VNPAY' }, [{ bookId: 'b-1', quantity: 1 }]), original)
  assert.notEqual(hashCheckoutPayload({ ...payload, shippingProvider: 'LALAMOVE' }, [{ bookId: 'b-1', quantity: 1 }]), original)
  assert.notEqual(hashCheckoutPayload({ ...payload, street: '13 Nguyen Trai' }, [{ bookId: 'b-1', quantity: 1 }]), original)
  assert.notEqual(hashCheckoutPayload({ ...payload, promotionCode: 'BOOK20' }, [{ bookId: 'b-1', quantity: 1 }]), original)
})
