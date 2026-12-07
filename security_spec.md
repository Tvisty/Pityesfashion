# PIT YES Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Global Default Deny**: Any path not explicitly matched (`/products/{productId}`, `/orders/{orderId}`, `/admins/{adminId}`) is unconditionally denied (`allow read, write: if false;`).
2. **Path Variable Hardening (`isValidId`)**: Document IDs (`{productId}`, `{orderId}`, `{adminId}`) must be 1–128 characters and match `^[a-zA-Z0-9_\-]+$`.
3. **Product Inventory Integrity (`isValidProduct`)**:
   - Must contain strictly `['id', 'priceRon', 'sizes', 'updatedAt']` (`hasAll` + `hasOnly` to block shadow fields).
   - `id` must match the path `{productId}` and is immutable on update.
   - `priceRon` must be an integer between `1` and `100000`.
   - `sizes` must be a non-empty bounded list (`1..20` items) where the first item is a map.
   - `updatedAt` must be a non-empty string (`1..64` chars).
   - Updates may only modify `['priceRon', 'sizes', 'updatedAt']`.
4. **Customer Order Integrity (`isValidOrder`)**:
   - Must contain strictly `['id', 'createdAt', 'status', 'customer', 'items', 'subtotalRon', 'shippingRon', 'totalRon']`.
   - `id` must match `{orderId}` (`1..64` chars, `^[a-zA-Z0-9_\-]+$`) and is immutable on update.
   - `createdAt` must be `1..64` chars and is immutable on update.
   - `status` must be one of `['noua', 'confirmata', 'expediata', 'finalizata', 'anulata']`.
   - `customer` must be a map containing strictly `['fullName', 'phone', 'email', 'city', 'address', 'paymentMethod', 'notes']` with bounded string lengths (`fullName` 2..120, `phone` 6..30, `email` 0..120, `city` 2..100, `address` 4..250, `paymentMethod` in `['card', 'ramburs']`, `notes` 0..500).
   - `items` must be a non-empty bounded list (`1..30` items) where `items[0]` is a map.
   - `subtotalRon`, `shippingRon`, `totalRon` must be non-negative integers within valid bounds (`totalRon == subtotalRon + shippingRon`).
   - Updates to an order may only modify `['status']` via `affectedKeys().hasOnly(['status'])` while satisfying `isValidOrder(incoming())`.

## 2. The "Dirty Dozen" Payloads

1. **Payload 1 (Shadow Field Injection on Product)**: Product write including an unauthorized `isFeatured: true` key -> `PERMISSION_DENIED`.
2. **Payload 2 (Negative Price Poisoning on Product)**: Product write with `priceRon: -50` -> `PERMISSION_DENIED`.
3. **Payload 3 (Unbounded Sizes Array on Product)**: Product write with `sizes` array exceeding 20 elements -> `PERMISSION_DENIED`.
4. **Payload 4 (Product ID Mismatch / Spoofing)**: Creating `/products/palton-alex` with `data.id = "palton-delia"` -> `PERMISSION_DENIED`.
5. **Payload 5 (Immutable Product ID Mutation)**: Updating `/products/palton-alex` to change `id` -> `PERMISSION_DENIED`.
6. **Payload 6 (Shadow Field Injection on Order)**: Order creation with extra field `discountPercent: 100` -> `PERMISSION_DENIED`.
7. **Payload 7 (Invalid Order Status Enum)**: Order creation or update with `status: "hacked"` -> `PERMISSION_DENIED`.
8. **Payload 8 (Total Mismatch on Order)**: Order creation where `totalRon != subtotalRon + shippingRon` -> `PERMISSION_DENIED`.
9. **Payload 9 (Empty Items List on Order)**: Order creation with `items: []` -> `PERMISSION_DENIED`.
10. **Payload 10 (Order Immutable Field Mutation on Update)**: Updating `totalRon` or `createdAt` on an existing order -> `PERMISSION_DENIED`.
11. **Payload 11 (Oversized Customer Address String Poisoning)**: Order creation with a 5,000-character `customer.address` -> `PERMISSION_DENIED`.
12. **Payload 12 (Self-Assigned Admin Privilege Escalation)**: Writing to `/admins/attacker_uid` without verified admin credentials -> `PERMISSION_DENIED`.
