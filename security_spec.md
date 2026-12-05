# Order-to-Audit ERP Security Specification

## 1. Data Invariants
1. Every business record (`products`, `materials`, `boms`, `customers`, `purchases`, `productionRuns`, `salesOrders`, `invoices`, `payments`, `stockMovements`, `workspaces`) belongs to an authenticated workspace owner (`ownerId == request.auth.uid`) or verified admin (`tamilarasan88131@gmail.com` with `email_verified == true`).
2. User profiles (`users/{userId}`) cannot self-assign `role: 'admin'`; only `role: 'operator'` is permitted on client writes.
3. No Purchase, ProductionRun, SalesOrder, Invoice, or Payment can exist without its referenced parent entity (`materialId`, `productId`, `bomId`, `customerId`, `orderId`, `invoiceId`) existing in the committed transaction state (`existsAfter`).
4. Immutable ledger records (`purchases`, `productionRuns`, `payments`, `stockMovements`) cannot be overwritten or tampered with by standard operators after creation; only verified admins can adjust or clean them up.
5. `createdAt` and `ownerId` are immutable once created and must match `request.time` on creation.
6. Every string field has strict `.size()` bounds and ID fields conform to `^[a-zA-Z0-9_\-]+$`.
7. Bounded arrays (`items` in `boms`, `materialsUsed` in `productionRuns`) are capped at `<= 15` elements and validated at index 0.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read/List Scraping**: Anonymous request listing `/customers` or `/invoices` -> `PERMISSION_DENIED`.
2. **Cross-Tenant Ownership Spoofing**: User B creating a `/products` doc with `ownerId: userA_uid` -> `PERMISSION_DENIED`.
3. **Self-Privilege Escalation**: User creating `/users/{uid}` with `role: 'admin'` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Creating `/products/{id}` with an extra ghost field `isVerified: true` -> `PERMISSION_DENIED`.
5. **Email Spoofing (Unverified Email)**: Token claiming admin email with `email_verified: false` -> `PERMISSION_DENIED`.
6. **ID Poisoning**: Creating `/products/{1500_char_junk_id}` -> `PERMISSION_DENIED`.
7. **Orphaned Invoice Write**: Creating `/invoices/{id}` referencing a non-existent `orderId` or `customerId` -> `PERMISSION_DENIED`.
8. **Ledger Tampering**: Updating an existing `/stockMovements/{id}` record to falsify closing stock -> `PERMISSION_DENIED`.
9. **Terminal State Bypass**: Updating a `/salesOrders/{id}` already in `'dispatched'` status back to `'pending'` as non-admin -> `PERMISSION_DENIED`.
10. **Timestamp Backdating**: Creating a `/purchases/{id}` with a forged past `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
11. **Value Poisoning on Update**: Updating `/salesOrders/{id}` `status` with a boolean `true` or 500-char string -> `PERMISSION_DENIED`.
12. **Unbounded Array Exhaustion**: Creating `/boms/{id}` with 50 items in `items` array -> `PERMISSION_DENIED`.
