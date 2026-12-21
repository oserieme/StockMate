# StockMate Security Specification

## 1. Data Invariants
1. **Owner-Only User Profiles (`/users/{userId}`)**: A user can only read, create, and update their own profile document (`userId == request.auth.uid`). Listing `/users` is forbidden to prevent PII enumeration.
2. **Strict Multi-Business Isolation (`/businesses/{businessId}`)**: Every business belongs to a single `ownerId` (`request.auth.uid`). `ownerId` and `createdAt` are immutable after creation. Users can only list businesses where `resource.data.ownerId == request.auth.uid`.
3. **Master Gate for Subcollections**: Products, stock movements, and sales live under `/businesses/{businessId}/...` and require BOTH `resource.data.ownerId == request.auth.uid` AND parent verification `get(/databases/$(database)/documents/businesses/$(businessId)).data.ownerId == request.auth.uid`.
4. **Immutable Financial & Stock Audit Trail**: Completed `/sales` receipts and `/movements` ledger entries cannot be updated or deleted by clients (`allow update, delete: if false;`), preserving historical point-in-sale prices and stock movement integrity.
5. **Verified Accounts for Writes**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
6. **Strict Schema & Bounds**: Every string field enforces `.size()` limits synchronized with `firebase-blueprint.json`, every numeric field enforces finite non-negative/bounded ranges, every document ID matches `^[a-zA-Z0-9_\-]+$`, and `sales.items` is bounded to `1..50` items.
7. **Server Timestamps**: `createdAt == request.time` on create; `updatedAt == request.time` on update.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated read on `/businesses/biz1/products`**: Must return `PERMISSION_DENIED`.
2. **Cross-tenant business hijack**: User B creates product under `/businesses/bizOfUserA/products` with `ownerId: userB.uid`. Must return `PERMISSION_DENIED`.
3. **Identity spoofing on business creation**: User A creates `/businesses/biz1` with `ownerId: userB.uid`. Must return `PERMISSION_DENIED`.
4. **Shadow field injection on product create**: Valid product payload plus `isAdmin: true`. Must return `PERMISSION_DENIED`.
5. **Negative stock poisoning**: Update product `quantity: -50`. Must return `PERMISSION_DENIED`.
6. **Immutable owner tampering**: Update business changing `ownerId` to another UID. Must return `PERMISSION_DENIED`.
7. **Sales history tampering**: Update a completed `/sales/sale1` document's `totalAmount`. Must return `PERMISSION_DENIED`.
8. **Movement deletion**: Delete a `/movements/mov1` audit record. Must return `PERMISSION_DENIED`.
9. **Blanket list scraping**: Query `/businesses` without `where('ownerId', '==', uid)`. Must return `PERMISSION_DENIED`.
10. **PII enumeration**: `get` `/users/userB` or `list` `/users` as User A. Must return `PERMISSION_DENIED`.
11. **ID poisoning / oversized payload**: Create product at `/businesses/biz1/products/` with a 1500-char ID or 500-char `name`. Must return `PERMISSION_DENIED`.
12. **Client timestamp forgery**: Create sale with `createdAt: Timestamp(2020, 0, 1)` instead of `serverTimestamp()`. Must return `PERMISSION_DENIED`.
