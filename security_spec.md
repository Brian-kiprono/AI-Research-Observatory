# Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default Deny**: All unspecified paths under `/databases/{database}/documents` are denied (`allow read, write: if false`).
2. **Strict Owner & Verification Gate**: Every private user record under `/users/{userId}/...` requires `request.auth != null`, `request.auth.uid == userId`, and `request.auth.token.email_verified == true` for all reads and writes.
3. **Identity Integrity**: Incoming `uid` or `userId` fields must strictly match `request.auth.uid` and path `{userId}`.
4. **Master Gate on Attachments**: `/users/{userId}/projects/{projectId}/attachments/{attachmentId}` verifies parent `/users/{userId}/projects/{projectId}` exists and belongs to `userId` via `get(...)` / `exists(...)`.
5. **No Shadow Fields / Volumetric Bounds**: All documents enforce `keys().hasAll(...)` and `keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, and strict `.size()` limits on every string and array.
6. **Temporal Integrity**: `createdAt == request.time` on create; `createdAt == existing().createdAt` and `updatedAt == request.time` on update.
7. **Terminal Status Lock**: Once a `ResearchProject` transitions to `status == 'archived'`, non-admin clients cannot mutate its fields unless explicitly unarchiving is disallowed (archived projects are read-only or deletable by owner).

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read of `/users/u1`
2. Authenticated user `u2` reading `/users/u1/bookmarks/b1`
3. Unverified email user (`email_verified: false`) writing to `/users/u1/bookmarks/b1`
4. Identity spoofing: `u1` creating `/users/u1/bookmarks/b1` with `userId: "u2"`
5. Shadow field injection: `u1` creating `/users/u1` with `{ ..., isAdmin: true }`
6. Privilege escalation update: `u1` updating `/users/u1` to inject `role: "admin"`
7. Path ID poisoning: 200-character invalid document ID on `/users/u1/projects/<200 chars>`
8. Value poisoning: 20,000-character `findings` string (> 12,000 char max) on `ResearchProject`
9. Array flooding: `tags` array with 15 elements (> 10 max) on `ResearchBookmark`
10. Temporal forgery: `createdAt` set to a client timestamp instead of `request.time`
11. Orphaned attachment write: creating `/users/u1/projects/nonexistent/attachments/a1`
12. Terminal state mutation: editing `title` or `findings` on a `ResearchProject` whose existing `status == 'archived'`
