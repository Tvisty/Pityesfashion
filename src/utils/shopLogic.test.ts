import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRODUCTS,
  generateSizeRange,
  filterProductsByCategory,
  getAdjacentProduct,
  addToCartList,
  updateCartQuantity,
  removeCartItem,
  calculateCartTotals,
  validateCheckoutForm,
  updateProductPrice,
  updateProductSizeStock,
  applyOrderToStock,
  setProductActive,
  setCategoryProductsActive,
  toggleProductColorVisibility,
  getVisibleStorefrontProducts,
  isProductVisibleToCustomers,
  INITIAL_ORDERS,
} from './shopLogic';

test('generateSizeRange produces even step-by-2 sizes accurately without fake stock', () => {
  const sizes38to54 = generateSizeRange(38, 54);
  assert.deepEqual(
    sizes38to54.map((s) => Number(s.code)),
    [38, 40, 42, 44, 46, 48, 50, 52, 54]
  );
  assert.equal(sizes38to54[0].stock, 0);
  assert.equal(sizes38to54[0].inStock, true);

  const sizes46to62 = generateSizeRange(46, 62).map((s) => Number(s.code));
  assert.deepEqual(sizes46to62, [46, 48, 50, 52, 54, 56, 58, 60, 62]);
});

test('filterProductsByCategory returns exact PIT YES models per category', () => {
  const all = filterProductsByCategory(PRODUCTS, 'toate');
  assert.equal(all.length, 16);

  const mensCoats = filterProductsByCategory(PRODUCTS, 'paltoane-barbati');
  assert.equal(mensCoats.length, 4);

  const mensSuits = filterProductsByCategory(PRODUCTS, 'costume-barbati');
  assert.equal(mensSuits.length, 5);

  const womensCoats = filterProductsByCategory(PRODUCTS, 'paltoane-femei');
  assert.equal(womensCoats.length, 7);
});

test('getAdjacentProduct wraps around correctly for next and prev', () => {
  const first = PRODUCTS[0];
  const last = PRODUCTS[PRODUCTS.length - 1];

  const prevFromFirst = getAdjacentProduct(PRODUCTS, first.id, 'prev');
  assert.equal(prevFromFirst?.id, last.id);

  const nextFromLast = getAdjacentProduct(PRODUCTS, last.id, 'next');
  assert.equal(nextFromLast?.id, first.id);
});

test('cart starts clean when empty and calculates addition, quantity updates, and totals accurately', () => {
  const emptyTotals = calculateCartTotals([]);
  assert.equal(emptyTotals.itemCount, 0);
  assert.equal(emptyTotals.totalRon, 0);
  assert.equal(INITIAL_ORDERS.length, 0);

  const product = PRODUCTS[0];
  const color = product.colors[0];
  const size = product.sizes[1];

  let cart = addToCartList([], product, color, size, 1);
  assert.equal(cart.length, 1);
  assert.equal(cart[0].quantity, 1);

  cart = addToCartList(cart, product, color, size, 1);
  assert.equal(cart.length, 1);
  assert.equal(cart[0].quantity, 2);

  const totals = calculateCartTotals(cart);
  assert.equal(totals.itemCount, 2);
  assert.equal(totals.subtotalRon, product.priceRon * 2);

  cart = updateCartQuantity(cart, cart[0].key, -1);
  assert.equal(cart[0].quantity, 1);

  cart = removeCartItem(cart, cart[0].key);
  assert.equal(cart.length, 0);
});

test('validateCheckoutForm rejects invalid inputs and accepts valid Romanian order details', () => {
  const invalidResult = validateCheckoutForm({
    fullName: 'Al',
    phone: '1234',
    email: 'invalid-email',
    city: '',
    address: 'Str.',
    paymentMethod: 'card',
  });
  assert.equal(invalidResult.valid, false);

  const validResult = validateCheckoutForm({
    fullName: 'Alexandru Ionescu',
    phone: '0722345678',
    email: 'alexandru@exemplu.ro',
    city: 'București',
    address: 'Calea Victoriei nr. 120, Sector 1',
    paymentMethod: 'ramburs',
  });
  assert.equal(validResult.valid, true);
});

test('admin price and size stock updates work accurately', () => {
  let list = updateProductPrice(PRODUCTS, 'palton-femei-delia', 1680);
  const delia = list.find((p) => p.id === 'palton-femei-delia')!;
  assert.equal(delia.priceRon, 1680);

  list = updateProductSizeStock(list, 'palton-femei-delia', '38', 0);
  const deliaSize38 = list
    .find((p) => p.id === 'palton-femei-delia')!
    .sizes.find((s) => s.code === '38')!;
  assert.equal(deliaSize38.stock, 0);
  assert.equal(deliaSize38.inStock, false);

  list = updateProductSizeStock(list, 'palton-femei-delia', '38', 4);
  list = applyOrderToStock(list, [
    {
      productId: 'palton-femei-delia',
      name: 'Delia',
      categoryLabel: 'Palton / Jachetă Femei',
      sizeCode: '38',
      sizeLabel: '38',
      quantity: 2,
      priceRon: 1680,
    },
  ]);
  const afterOrderSize38 = list
    .find((p) => p.id === 'palton-femei-delia')!
    .sizes.find((s) => s.code === '38')!;
  assert.equal(afterOrderSize38.stock, 2);
  assert.equal(afterOrderSize38.inStock, true);
});

test('admin model, category, and color visibility hides deactivated items from storefront clients', () => {
  // 1. Deactivating a single model removes it from customer storefront list
  let list = setProductActive(PRODUCTS, 'palton-femei-delia', false);
  let visible = getVisibleStorefrontProducts(list);
  assert.equal(visible.length, PRODUCTS.length - 1);
  assert.equal(visible.some((p) => p.id === 'palton-femei-delia'), false);

  // Reactivating restores it
  list = setProductActive(list, 'palton-femei-delia', true);
  visible = getVisibleStorefrontProducts(list);
  assert.equal(visible.length, PRODUCTS.length);

  // 2. Deactivating an entire category hides all models in that category
  list = setCategoryProductsActive(list, 'costume-barbati', false);
  visible = getVisibleStorefrontProducts(list);
  assert.equal(filterProductsByCategory(visible, 'costume-barbati').length, 0);
  assert.equal(visible.length, PRODUCTS.length - 5);

  // Reactivating category restores all 5 models
  list = setCategoryProductsActive(list, 'costume-barbati', true);
  assert.equal(getVisibleStorefrontProducts(list).length, PRODUCTS.length);

  // 3. Hiding a single color removes only that color from customer view
  list = toggleProductColorVisibility(list, 'palton-femei-vera', 'vera-bordo');
  const visibleVera = getVisibleStorefrontProducts(list).find((p) => p.id === 'palton-femei-vera')!;
  assert.equal(visibleVera.colors.some((c) => c.id === 'vera-bordo'), false);
  assert.equal(visibleVera.colors.length, 4);

  // 4. Hiding all colors of a model also hides the model from storefront customers
  const delia = list.find((p) => p.id === 'palton-femei-delia')!;
  for (const color of delia.colors) {
    list = toggleProductColorVisibility(list, 'palton-femei-delia', color.id);
  }
  const hiddenDelia = list.find((p) => p.id === 'palton-femei-delia')!;
  assert.equal(isProductVisibleToCustomers(hiddenDelia), false);
  assert.equal(
    getVisibleStorefrontProducts(list).some((p) => p.id === 'palton-femei-delia'),
    false
  );
});


