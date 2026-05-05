# IntegriPOS Security Specification

## Data Invariants
1. Products must have a positive price and stock level.
2. Transactions must have at least one item and the total must match the sum of item prices.
3. Only admins can modify user roles or inventory levels.
4. Staff can only create transactions and read products.
5. Customers can only be created by authenticated users.
6. Loyalty points cannot be negative.

## The Dirty Dozen (Threat Models)
1. **Unauthenticated Write**: Attempting to create a product without a valid session.
2. **Identity Spoofing**: Staff attempting to change their own role to 'admin'.
3. **Invalid ID**: Creating a transaction with an ID containing path-traversal characters.
4. **Shadow Fields**: Creating a product with an extra `isFree: true` hidden field.
5. **Negative Value Poisoning**: Updating stock to `-9999`.
6. **Immutable Tampering**: Changing the `createdAt` timestamp of a historical transaction.
7. **Orphaned Writes**: Creating a transaction referencing a non-existent customer.
8. **PII Leak**: A staff member listing all users' emails (if restricted).
9. **State Shortcut**: Completing a payment without a valid payment method.
10. **Denial of Wallet**: Sending a 1MB string as a product name.
11. **Cross-User Tainting**: User A attempting to delete User B's profile.
12. **Recursive Cost Attack**: Running a list query without filters on a massive collection (mitigated by rules).

## Test Cases (Logic Verification)
- [ ] Deny unauthenticated product creation.
- [ ] Deny non-admin product price updates.
- [ ] Enforce regex on document IDs.
- [ ] Validate server timestamps on creation.
