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
  isSizeOrderable,
  reconcileCartWithProducts,
  validateCartStock,
  formatRon,
  parsePriceInput,
  roundRon,
  getSizesForColor,
  getTotalStockForColor,
  getTotalProductStock,
  INITIAL_ORDERS,
} from './shopLogic';

test('generateSizeRange produces even step-by-2 sizes accurately without fake stock', () => {
  const sizes38to54 = generateSizeRange(38, 54);
  assert.deepEqual(
    sizes38to54.map((s) => Number(s.code)),
    [38, 40, 42, 44, 46, 48, 50, 52, 54]
  );
  assert.equal(sizes38to54[0].stock, 0);
  assert.equal(sizes38to54[0].inStock, false);

  const sizesWithStock = generateSizeRange(38, 42, 3);
  assert.equal(sizesWithStock[0].stock, 3);
  assert.equal(sizesWithStock[0].inStock, true);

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

  const stockedCatalog = updateProductSizeStock(
    PRODUCTS,
    PRODUCTS[0].id,
    PRODUCTS[0].sizes[1].code,
    3
  );
  const product = stockedCatalog[0];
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

  cart = updateCartQuantity(cart, cart[0].key, -1, stockedCatalog);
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

test('zero-stock products cannot be ordered and stock decrements automatically after each order', () => {
  // 1. A size with stock 0 is never orderable (even if inStock flag were stale true)
  assert.equal(isSizeOrderable({ code: '38', label: '38', stock: 0, inStock: true }), false);
  assert.equal(isSizeOrderable({ code: '38', label: '38', stock: 2, inStock: true }), true);

  const zeroStockDelia = PRODUCTS.find((p) => p.id === 'palton-femei-delia')!;
  const zeroCart = addToCartList([], zeroStockDelia, zeroStockDelia.colors[0], zeroStockDelia.sizes[0], 1);
  assert.equal(zeroCart.length, 0);

  // 2. Adding to cart and incrementing quantity cannot exceed live stock
  let catalog = updateProductSizeStock(PRODUCTS, 'palton-femei-delia', '38', 2);
  const delia = catalog.find((p) => p.id === 'palton-femei-delia')!;
  const size38 = delia.sizes.find((s) => s.code === '38')!;

  let cart = addToCartList([], delia, delia.colors[0], size38, 1);
  cart = addToCartList(cart, delia, delia.colors[0], size38, 5); // capped at 2
  assert.equal(cart[0].quantity, 2);

  cart = updateCartQuantity(cart, cart[0].key, 1, catalog); // still capped at 2
  assert.equal(cart[0].quantity, 2);
  assert.equal(validateCartStock(cart, catalog).valid, true);

  // 3. After placing an order for 2 units, stock automatically drops to 0 and marks inStock false
  catalog = applyOrderToStock(catalog, [
    {
      productId: 'palton-femei-delia',
      name: 'Delia',
      categoryLabel: delia.categoryLabel,
      sizeCode: '38',
      sizeLabel: '38',
      quantity: 2,
      priceRon: delia.priceRon,
    },
  ]);
  const updatedSize38 = catalog
    .find((p) => p.id === 'palton-femei-delia')!
    .sizes.find((s) => s.code === '38')!;
  assert.equal(updatedSize38.stock, 0);
  assert.equal(updatedSize38.inStock, false);
  assert.equal(isSizeOrderable(updatedSize38), false);

  // 4. Existing carts holding that item are invalidated and reconciled cleanly
  assert.equal(validateCartStock(cart, catalog).valid, false);
  const reconciled = reconcileCartWithProducts(cart, catalog);
  assert.equal(reconciled.length, 0);
});

test('decimal prices parse comma and dot separators, format cleanly, and calculate exact cart totals', () => {
  assert.equal(parsePriceInput('699,99'), 699.99);
  assert.equal(parsePriceInput('699.5'), 699.5);
  assert.equal(parsePriceInput('1250'), 1250);
  assert.equal(roundRon(19.99 * 3), 59.97);

  // Integer prices omit trailing ,00 while decimal prices show 2 decimal places
  assert.equal(formatRon(700), '700 RON');
  assert.match(formatRon(699.5), /699[,.]50 RON/);
  assert.match(formatRon(1499.99), /1[.,\s]?499[,.]99 RON/);

  let catalog = updateProductPrice(PRODUCTS, 'palton-femei-delia', 199.99);
  catalog = updateProductSizeStock(catalog, 'palton-femei-delia', '38', 5);
  const delia = catalog.find((p) => p.id === 'palton-femei-delia')!;
  assert.equal(delia.priceRon, 199.99);

  const size38 = delia.sizes.find((s) => s.code === '38')!;
  const cart = addToCartList([], delia, delia.colors[0], size38, 2);
  const totals = calculateCartTotals(cart);
  assert.equal(totals.subtotalRon, 399.98);
  assert.equal(totals.shippingRon, 0);
  assert.equal(totals.totalRon, 399.98);
  assert.equal(totals.qualifiesForFreeShipping, true);
  assert.equal(totals.remainingForFreeShippingRon, 0);
});

test('each color maintains independent per-size stocks, cart limits, and order stock decrements', () => {
  const baseDelia = PRODUCTS.find((p) => p.id === 'palton-femei-delia')!;
  const alb = baseDelia.colors[0];
  const crem = baseDelia.colors[1];
  assert.ok(alb && crem && alb.id !== crem.id);

  // 1. Setting stock for Alb size 38 leaves Crem size 38 at 0
  let catalog = updateProductSizeStock(PRODUCTS, baseDelia.id, '38', 3, alb.id);
  let delia = catalog.find((p) => p.id === baseDelia.id)!;
  assert.equal(getTotalStockForColor(delia, alb.id), 3);
  assert.equal(getTotalStockForColor(delia, crem.id), 0);
  assert.equal(getTotalProductStock(delia), 3);

  const albSize38 = getSizesForColor(delia, alb.id).find((s) => s.code === '38')!;
  const cremSize38 = getSizesForColor(delia, crem.id).find((s) => s.code === '38')!;
  assert.equal(albSize38.stock, 3);
  assert.equal(albSize38.inStock, true);
  assert.equal(cremSize38.stock, 0);
  assert.equal(cremSize38.inStock, false);

  // 2. Cart allows Alb size 38 up to 3, and blocks Crem size 38 (0 stock)
  let cart = addToCartList([], delia, crem, cremSize38, 1);
  assert.equal(cart.length, 0);
  cart = addToCartList(cart, delia, alb, albSize38, 5);
  assert.equal(cart.length, 1);
  assert.equal(cart[0].quantity, 3);

  // 3. Setting Crem size 38 to 2 allows Alb (3) + Crem (2) independently in the same cart
  catalog = updateProductSizeStock(catalog, baseDelia.id, '38', 2, crem.id);
  delia = catalog.find((p) => p.id === baseDelia.id)!;
  assert.equal(getTotalProductStock(delia), 5);
  const cremSize38Updated = getSizesForColor(delia, crem.id).find((s) => s.code === '38')!;
  cart = addToCartList(cart, delia, crem, cremSize38Updated, 4);
  assert.equal(cart.length, 2);
  assert.equal(cart[0].quantity, 3);
  assert.equal(cart[1].quantity, 2);
  assert.equal(validateCartStock(cart, catalog).valid, true);

  // 4. Ordering 2 units of Alb size 38 decrements ONLY Alb (3 -> 1) and leaves Crem untouched (2)
  catalog = applyOrderToStock(catalog, [
    {
      productId: delia.id,
      name: delia.name,
      categoryLabel: delia.categoryLabel,
      sizeCode: '38',
      sizeLabel: '38',
      quantity: 2,
      priceRon: delia.priceRon,
      colorId: alb.id,
      colorName: alb.name,
    },
  ]);
  delia = catalog.find((p) => p.id === baseDelia.id)!;
  assert.equal(getSizesForColor(delia, alb.id).find((s) => s.code === '38')!.stock, 1);
  assert.equal(getSizesForColor(delia, crem.id).find((s) => s.code === '38')!.stock, 2);
  assert.equal(getTotalProductStock(delia), 3);
});

