# Security Specification — Master Admin & Remote Updates

## Data Invariants
1. Only the Google-verified master administrator (`nc.mmo.nc@gmail.com` with `email_verified == true`) can write `/appConfig/release`, list `/userDevices`, or modify any user's `accessStatus`.
2. Regular authenticated users (with `email_verified == true`) can only read `/appConfig/release` and read/create/heartbeat their own `/userDevices/{uid}` document.
3. All works, documents, photos, attachments, and stylus field notes remain strictly private in each user's own Google Drive and UID-scoped IndexedDB (never stored in Firestore).
4. All timestamps (`createdAt`, `updatedAt`, `lastSeenAt`) MUST match `request.time`.
5. No unknown/shadow fields are allowed on create (`hasAll` + `hasOnly`) or update (`affectedKeys().hasOnly`).

## Dirty Dozen Malicious Payloads (All Must Return PERMISSION_DENIED)
1. **Unverified Admin Email Spoof:** Write `/appConfig/release` with `email == 'nc.mmo.nc@gmail.com'` and `email_verified == false`.
2. **Non-Admin Release Hijack:** Regular user attempts `update` on `/appConfig/release` to inject malicious `apkUrl`.
3. **Shadow Field Injection on Release:** Master admin creates `/appConfig/release` with extra field `isBypassed: true`.
4. **JavaScript URL Injection:** Write `/appConfig/release` with `apkUrl: "javascript:alert(1)"`.
5. **Invalid Semver Format:** Write `/appConfig/release` with `latestVersion: "v1.0-hack"`.
6. **Client Timestamp Forgery:** Create `/userDevices/{uid}` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
7. **Self-Unblock Attempt:** Blocked user updates their own `/userDevices/{uid}` setting `accessStatus: "active"`.
8. **Cross-User PII Read:** User A executes `get` on `/userDevices/{userB}`.
9. **Unauthorized User Directory Scrape:** Regular user executes `list` on `/userDevices`.
10. **Cross-User Impersonation:** User A creates `/userDevices/{userB}` with `uid: userB`.
11. **Oversized String Poisoning:** Create `/userDevices/{uid}` with 2000-character `displayName`.
12. **Self-Assigned Admin Record:** Regular user creates `/admins/{uid}` with `role: "master_admin"`.
