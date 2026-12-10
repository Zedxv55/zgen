# Security Specification & Threat Model

## 1. Data Invariants
1. Only verified Google accounts with email `zbcd1053@gmail.com` or `zeetosit@gmail.com` (`request.auth.token.email_verified == true`) hold administrative privileges (`isAdmin()`).
2. A regular user can never set or modify `role`, `tokenBalance`, `unlimited`, or `disabled` on their own or any other `users/{uid}` document.
3. A regular user can only read (`get`, `list`) and delete their own `generations`, `voiceProfiles`, and `apiKeys` where `uid == request.auth.uid`.
4. Regular users cannot list `users` (PII isolation) or read disabled `models`.
5. `voiceProfiles` can only be created when `consentConfirmed == true`.
6. `apiKeys` only store the SHA-256 `keyHash` (64 lowercase hex characters) and masked `keyPrefix`, never the raw secret key.
7. All `createdAt` / `updatedAt` timestamps on client-originated writes must equal `request.time`.
8. When `system/config.allowSignups == false`, non-admin new user profile creation is rejected.

## 2. Dirty Dozen Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Self-Privilege Escalation (Create)**: Non-admin creates `/users/{uid}` with `role: "admin"`.
2. **Self-Privilege Escalation (Update)**: Non-admin updates `/users/{uid}` changing `role` to `"admin"`.
3. **Token Tampering**: Non-admin updates `/users/{uid}` setting `tokenBalance: 9999999` or `unlimited: true`.
4. **Shadow Ghost Field**: User creates `/voiceProfiles/{id}` with an undocumented field `isVerified: true`.
5. **Email Spoofing**: Caller with `email: "zbcd1053@gmail.com"` and `email_verified: false` tries to write `/models/m1`.
6. **PII Blanket Read**: Non-admin executes `list` or `get` on `/users/{otherUid}`.
7. **Unscoped List Query**: Non-admin runs `list` on `/generations` without `where("uid", "==", request.auth.uid)`.
8. **Identity Spoofing**: Non-admin creates `/generations/{id}` with `uid: "other-uid"`.
9. **Consent Bypass**: User creates `/voiceProfiles/{id}` with `consentConfirmed: false`.
10. **ID Poisoning**: Caller attempts write to `/generations/` with a 200-char invalid ID containing slashes/spaces.
11. **Timestamp Forgery**: User creates `/apiKeys/{id}` with backdated `createdAt`.
12. **Model Tampering**: Non-admin attempts to update `costPerChar: 0` on `/models/fish_s3_pro`.
