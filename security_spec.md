# Security Specification (Payload-First Security TDD)

## 1. Data Invariants
1. **Verified Identity & Strict Email Allowlist**: Every read, list, create, update, and delete operation requires `request.auth != null && request.auth.token.email_verified == true && request.auth.token.email == 'ekas84@gmail.com'`.
2. **Ownership & Isolation**: Every operational record (`vendor_invoices`, `petty_cash`, `tax_schedules`, `tax_invoices`, `bank_guarantees`, `budget_settings`) must carry `ownerId == request.auth.uid` on creation, and `ownerId` and `createdAt` are immutable across updates.
3. **PII & Role Hardening**: `users/{userId}` can only be read by the owning user (`request.auth.uid == userId`) or a verified admin (`isAdmin()`). Self-registration forces `role == 'staff'` and blocks updating `role`, `uid`, or `email`.
4. **Strict Payload Boundaries**: Every document creation enforces `keys().hasAll(...)` and `keys().hasOnly(...)`, type validation, non-negative numeric checks, enum constraints, string `.size()` bounds, regex date/ID validation, and server timestamp integrity (`request.time`).
5. **Path ID Hardening**: All single-document operations (`get`, `create`, `update`, `delete`) validate document IDs with `isValidId()` (`^[a-zA-Z0-9_-]+$`, `<= 128` chars).

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated List**: `getDocs(collection(db, 'vendor_invoices'))` with `auth == null` -> Rejected by `isVerifiedUser()`.
2. **Unverified Email Spoof**: User with `email: 'ekas84@gmail.com'` and `email_verified: false` attempts read/write -> Rejected by `isVerifiedUser()`.
3. **Cross-Tenant Ownership Spoof**: User A attempts `setDoc` on `vendor_invoices` with `ownerId: 'user-B'` -> Rejected by `incoming().ownerId == request.auth.uid`.
4. **Shadow Field Injection**: Create `vendor_invoices` with extra field `isApprovedByDirector: true` -> Rejected by `keys().hasOnly(...)`.
5. **Privilege Escalation on Profile**: User creates `users/{uid}` with `role: 'admin'` -> Rejected by `incoming().role == 'staff'`.
6. **Profile Role Tampering**: User updates `users/{uid}` changing `role` to `'admin'` -> Rejected by `affectedKeys().hasOnly(['displayName', 'demoSeeded', 'updatedAt'])`.
7. **PII Blanket Read**: User A attempts `getDoc(doc(db, 'users', 'user-B'))` -> Rejected by `request.auth.uid == userId || isAdmin()`.
8. **Client-Side Query Bypass (List Scraping)**: User A runs `getDocs(collection(db, 'bank_guarantees'))` without `where('ownerId', '==', uid)` -> Rejected by `allow list: if isVerifiedUser() && (resource.data.ownerId == request.auth.uid || isAdmin())`.
9. **ID Poisoning / Resource Exhaustion**: Create document with 500-char ID or invalid characters (`doc$id!`) -> Rejected by `isValidId()`.
10. **Numeric / Negative Poisoning**: Create `petty_cash` with `amount: -500000` or string `"500000"` -> Rejected by `data.amount is number && data.amount >= 0`.
11. **Timestamp Forgery**: Create `tax_schedules` with client-backdated `createdAt` instead of `serverTimestamp()` -> Rejected by `incoming().createdAt == request.time`.
12. **Immutable Field Overwrite**: Update `bank_guarantees` attempting to change `ownerId` or `createdAt` -> Rejected by `affectedKeys().hasOnly(...)` and immutability equality checks.
