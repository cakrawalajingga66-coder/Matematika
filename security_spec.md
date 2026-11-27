# Security Specification — Simulasi Ujian Matematika XI

## 1. Data Invariants
1. **Master Deny**: Any collection or document not explicitly matched is denied read and write access.
2. **Answer Key Isolation**: `/answer_keys/{questionId}` contains ground-truth answers from PDF pages 5–11 and is strictly restricted to verified teacher admins (`isAdmin()`). Students and unauthenticated callers can never read or list answer keys.
3. **Admin Integrity**: `/admins/{adminId}` enforces `adminId == request.auth.uid`, `email_verified == true`, and only allows the designated teacher email or existing admin to manage admin records.
4. **Student Record Protection**: `/students/{studentId}` validates strict `XI01`–`XI33` ID patterns, bounded string lengths, enum status constraints, and prevents unauthorized score or timer tampering.
5. **Audit Log Immutability**: `/audit_logs/{logId}` cannot be updated or deleted once created; only verified admins can read or append audit entries from client sync.
6. **Temporal & Key Whitelisting**: Every create/update validates exact required/allowed keys (`hasAll` + `hasOnly`), string `.size()` limits, and server `request.time` timestamps.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read on `/answer_keys/1`
2. Authenticated non-admin student reading `/answer_keys/1`
3. Authenticated non-admin user listing `/answer_keys`
4. Unverified-email user attempting admin access even with matching email (`email_verified == false`)
5. Non-admin user creating `/admins/{uid}` to escalate privileges
6. Shadow field injection on `/students/XI01` (`{ ..., isBypass: true }`)
7. Oversized ID poisoning on `/students/{1500_char_id}`
8. Invalid student status enum (`status: "PASSED_HACK"`)
9. Client-spoofed `updatedAt` timestamp not equal to `request.time`
10. Non-admin user attempting to update `/exam_settings/config` (`showScoreToStudent: true`)
11. Attempting to update or delete an existing `/audit_logs/{logId}` entry
12. Unauthenticated list query on `/students`
