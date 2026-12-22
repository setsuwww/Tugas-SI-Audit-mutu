# Security Spec — SIPMI Firestore Rules

## 1. Data Invariants
1. Every document ID must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
2. Users cannot self-assign `admin` or escalate their own `role`.
3. PII (`email`, `nidnNim`, `telepon`) lives in `/users/{userId}/private/info` and is readable only by the owner or an admin.
4. `bukti` records must reference an existing `kelas` document, and `ownerId` must equal `request.auth.uid`.
5. `tindakan_korektif` records must reference an existing `temuan` document; `penanggungJawabId` must equal `request.auth.uid` on create and remain immutable.
6. Non-admin users cannot modify `temuan.status` to `ditutup` or update `audit.skor` / `audit.status` unless they are the assigned auditor or admin.
7. Once a `temuan` reaches `ditutup`, non-admin users cannot modify it.
8. Every `createdAt` equals `request.time` on create; `updatedAt` equals `request.time` on update.

## 2. Dirty Dozen Malicious Payloads (All Must Return `PERMISSION_DENIED`)
1. Unauthenticated read/write on `/users/{uid}` or `/kelas/{kelasId}`.
2. Creating `/users/{uid}` with `role: "admin"` as a regular user.
3. Updating `/users/{uid}` to change `role` from `"dosen"` to `"admin"`.
4. Reading `/users/{otherUid}/private/info` as a non-owner non-admin.
5. Writing `/bukti/{id}` with `ownerId: "victim-uid"` instead of `request.auth.uid`.
6. Writing `/bukti/{id}` with shadow field `isVerified: true`.
7. Creating `/bukti/{id}` with a 2KB document ID or missing `kelasId`.
8. Updating `/tindakan_korektif/{id}` to `status: "disetujui"` as the owning lecturer.
9. Updating `/temuan/{id}` after `status == "ditutup"` as non-admin.
10. Calling `list` on `/users/{uid}/private` or `/tindakan_korektif` without scoping filter.
11. Spoofing admin email when `request.auth.token.email_verified == false`.
12. Deleting or updating `/log_aktivitas/{id}` (immutable audit trail).
