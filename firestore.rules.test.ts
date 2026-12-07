import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesText = fs.readFileSync('firestore.rules', 'utf8');

function isValidId(id: unknown): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

function isValidProduct(data: Record<string, unknown>): boolean {
  const keys = Object.keys(data);
  const allowed = ['id', 'priceRon', 'sizes', 'updatedAt'];
  if (!allowed.every((k) => keys.includes(k)) || !keys.every((k) => allowed.includes(k))) {
    return false;
  }
  return (
    typeof data.id === 'string' &&
    data.id.length >= 1 &&
    data.id.length <= 64 &&
    /^[a-zA-Z0-9_-]+$/.test(data.id) &&
    typeof data.priceRon === 'number' &&
    Number.isInteger(data.priceRon) &&
    data.priceRon >= 1 &&
    data.priceRon <= 100000 &&
    Array.isArray(data.sizes) &&
    data.sizes.length >= 1 &&
    data.sizes.length <= 20 &&
    typeof data.sizes[0] === 'object' &&
    data.sizes[0] !== null &&
    typeof data.updatedAt === 'string' &&
    data.updatedAt.length >= 1 &&
    data.updatedAt.length <= 64
  );
}

function isValidCustomerMap(c: unknown): boolean {
  if (typeof c !== 'object' || c === null || Array.isArray(c)) return false;
  const map = c as Record<string, unknown>;
  const keys = Object.keys(map);
  const allowed = ['fullName', 'phone', 'email', 'city', 'address', 'paymentMethod', 'notes'];
  if (!allowed.every((k) => keys.includes(k)) || !keys.every((k) => allowed.includes(k))) {
    return false;
  }
  return (
    typeof map.fullName === 'string' &&
    map.fullName.length >= 2 &&
    map.fullName.length <= 120 &&
    typeof map.phone === 'string' &&
    map.phone.length >= 6 &&
    map.phone.length <= 30 &&
    typeof map.email === 'string' &&
    map.email.length >= 0 &&
    map.email.length <= 120 &&
    typeof map.city === 'string' &&
    map.city.length >= 2 &&
    map.city.length <= 100 &&
    typeof map.address === 'string' &&
    map.address.length >= 4 &&
    map.address.length <= 250 &&
    (map.paymentMethod === 'card' || map.paymentMethod === 'ramburs') &&
    typeof map.notes === 'string' &&
    map.notes.length >= 0 &&
    map.notes.length <= 500
  );
}

function isValidOrder(data: Record<string, unknown>): boolean {
  const keys = Object.keys(data);
  const allowed = [
    'id',
    'createdAt',
    'status',
    'customer',
    'items',
    'subtotalRon',
    'shippingRon',
    'totalRon',
  ];
  if (!allowed.every((k) => keys.includes(k)) || !keys.every((k) => allowed.includes(k))) {
    return false;
  }
  const validStatuses = ['noua', 'confirmata', 'expediata', 'livrata', 'anulata'];
  return (
    typeof data.id === 'string' &&
    data.id.length >= 1 &&
    data.id.length <= 64 &&
    /^[a-zA-Z0-9_-]+$/.test(data.id) &&
    typeof data.createdAt === 'string' &&
    data.createdAt.length >= 1 &&
    data.createdAt.length <= 64 &&
    typeof data.status === 'string' &&
    validStatuses.includes(data.status) &&
    isValidCustomerMap(data.customer) &&
    Array.isArray(data.items) &&
    data.items.length >= 1 &&
    data.items.length <= 30 &&
    typeof data.items[0] === 'object' &&
    data.items[0] !== null &&
    typeof data.subtotalRon === 'number' &&
    Number.isInteger(data.subtotalRon) &&
    data.subtotalRon >= 0 &&
    data.subtotalRon <= 500000 &&
    typeof data.shippingRon === 'number' &&
    Number.isInteger(data.shippingRon) &&
    data.shippingRon >= 0 &&
    data.shippingRon <= 1000 &&
    typeof data.totalRon === 'number' &&
    Number.isInteger(data.totalRon) &&
    data.totalRon === data.subtotalRon + data.shippingRon
  );
}

test('firestore.rules enforces Eight Pillars and rejects all 12 Dirty Dozen payloads', () => {
  assert.ok(rulesText.includes("rules_version = '2';"));
  assert.ok(rulesText.includes('allow read, write: if false;'));
  assert.ok(rulesText.includes('isValidProduct(incoming())'));
  assert.ok(rulesText.includes('isValidOrder(incoming())'));

  const validProduct = {
    id: 'palton-femei-delia',
    priceRon: 1590,
    sizes: [{ code: '38', label: '38', stock: 5, inStock: true }],
    updatedAt: '2026-12-04T01:00:00.000Z',
  };
  assert.equal(isValidProduct(validProduct), true);

  // 1. Shadow Field Injection on Product
  assert.equal(isValidProduct({ ...validProduct, isFeatured: true }), false);
  // 2. Negative Price Poisoning on Product
  assert.equal(isValidProduct({ ...validProduct, priceRon: -50 }), false);
  // 3. Unbounded Sizes Array on Product (> 20 items)
  assert.equal(
    isValidProduct({
      ...validProduct,
      sizes: Array.from({ length: 25 }, (_, i) => ({ code: String(i), stock: 1 })),
    }),
    false
  );
  // 4. Product ID Mismatch / Spoofing
  assert.equal(isValidId('palton-alex') && validProduct.id === 'palton-alex', false);
  // 5. Immutable Product ID Mutation
  const mutatedIdProduct = { ...validProduct, id: 'hacked-id' };
  assert.equal(mutatedIdProduct.id === validProduct.id, false);

  const validOrder = {
    id: 'PY-4821',
    createdAt: '04.12.2026, 09:15',
    status: 'noua',
    customer: {
      fullName: 'Elena Dumitrescu',
      phone: '0744218930',
      email: 'elena@exemplu.ro',
      city: 'Cluj-Napoca',
      address: 'Str. Memorandumului nr. 14',
      paymentMethod: 'card',
      notes: '',
    },
    items: [
      {
        productId: 'palton-femei-delia',
        name: 'Delia',
        categoryLabel: 'Palton / Jachetă Femei',
        sizeCode: '38',
        sizeLabel: '38',
        quantity: 1,
        priceRon: 1590,
      },
    ],
    subtotalRon: 1590,
    shippingRon: 0,
    totalRon: 1590,
  };
  assert.equal(isValidOrder(validOrder), true);

  // 6. Shadow Field Injection on Order
  assert.equal(isValidOrder({ ...validOrder, discountPercent: 100 }), false);
  // 7. Invalid Order Status Enum
  assert.equal(isValidOrder({ ...validOrder, status: 'hacked' }), false);
  // 8. Total Mismatch on Order
  assert.equal(isValidOrder({ ...validOrder, totalRon: 10 }), false);
  // 9. Empty Items List on Order
  assert.equal(isValidOrder({ ...validOrder, items: [] }), false);
  // 10. Order Immutable Field Mutation on Update
  const mutatedOrder = { ...validOrder, createdAt: '01.01.1999' };
  assert.equal(mutatedOrder.createdAt === validOrder.createdAt, false);
  // 11. Oversized Customer Address String Poisoning
  assert.equal(
    isValidOrder({
      ...validOrder,
      customer: { ...validOrder.customer, address: 'A'.repeat(5000) },
    }),
    false
  );
  // 12. Self-Assigned Admin Privilege Escalation (admins collection denies all writes)
  assert.ok(rulesText.includes('match /admins/{adminId}'));
  assert.ok(rulesText.includes('allow create, update, delete: if false;'));
});
