# CrewOS Security Specification (Phase 0 — Payload-First Security TDD)

## 1. Core Data Invariants
1. **Multi-Tenant Isolation (Master Gate)**: Every organization subcollection under `/orgs/{orgId}/...` requires an active membership record at `/orgs/{orgId}/userLinks/{request.auth.uid}` with `status == 'active'`, AND verified email (`request.auth.token.email_verified == true`). Offboarding flips `status` to `'offboarded'` for instant, synchronous revocation across all subcollections.
2. **PII Isolation**: User email, phone, and emergency contact live strictly in `/users/{userId}/private/{docId}` (owner-only). Confidential leave reasons live strictly in `/orgs/{orgId}/leaveRequests/{requestId}/private/{docId}` (employee, assigned approver, or org admin only).
3. **Immutable Append-Only Ledgers**: `attendanceEvents`, `leaveLedgers`, and `auditLogs` permit `create` only and strictly deny `update` and `delete` (`allow update, delete: if false`).
4. **Zero-Trust ManagerKey**: Plaintext 6-digit PINs NEVER enter Firestore, push payloads, or logs. `managerKeyRequests` stores challenge metadata only; PIN generation, keyed HMAC-SHA256 hashing, 60-second expiry, single-use consumption, and attempt throttling execute strictly on the server.
5. **No Self-Role Escalation**: Employees cannot create or modify `role`, `status`, `workspaceIds`, `managerIds`, or leave balances on `/orgs/{orgId}/members/{memberId}` or `/orgs/{orgId}/userLinks/{userId}`.
6. **Temporal Integrity**: Creation timestamps (`createdAt`) and mutation timestamps (`updatedAt`) are validated against `request.time` on Firestore writes, and `createdAt` is immutable on updates.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Be Denied)
1. **Cross-Tenant Read/Write**: Member of `org_alpha` attempts to read `/orgs/org_beta/members/mem_1`. -> `PERMISSION_DENIED`
2. **Shadow Field Injection**: Valid employee submits a task update adding ghost field `isVerified: true` or `adminOverride: true`. -> `PERMISSION_DENIED` (`hasOnly` rejection)
3. **Role Escalation via Profile Update**: Employee updates `/orgs/{orgId}/members/{self}` with `{ role: "owner" }`. -> `PERMISSION_DENIED`
4. **Unverified Email Spoofing**: Request with matching admin email string but `email_verified: false`. -> `PERMISSION_DENIED`
5. **PII Blanket Read**: Signed-in colleague attempts `get` on `/users/{otherUid}/private/profile`. -> `PERMISSION_DENIED`
6. **Private Leave Reason Snooping**: Coworker attempts `get` on `/orgs/{orgId}/leaveRequests/{id}/private/note`. -> `PERMISSION_DENIED`
7. **Audit Log Tampering**: Even an org admin attempts `update` or `delete` on `/orgs/{orgId}/auditLogs/{logId}`. -> `PERMISSION_DENIED`
8. **Immutable Ledger Rewrite**: Manager attempts `delete` on `/orgs/{orgId}/leaveLedgers/{entryId}` or `/orgs/{orgId}/attendanceEvents/{eventId}`. -> `PERMISSION_DENIED`
9. **ID Poisoning (Resource Exhaustion)**: Attacker creates `/orgs/{orgId}/tasks/<200-char-junk-id>`. -> `PERMISSION_DENIED` (`isValidId`)
10. **Terminal State Modification**: Non-admin employee attempts to reopen a `verified` task or an `approved` leave request. -> `PERMISSION_DENIED`
11. **Backdated Timestamp Forgery**: Client submits `createdAt` set to yesterday instead of `request.time`. -> `PERMISSION_DENIED`
12. **Offboarded User Ghost Access**: Member with `userLinks/{uid}.status == 'offboarded'` attempts to read channels or submit attendance. -> `PERMISSION_DENIED`
