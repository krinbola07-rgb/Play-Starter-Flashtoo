# Security Specification

## Collections Covered
1. `/users/{userId}` (`UserProfile` - private PII)
2. `/profiles/{userId}` (`PublicProfile` - non-PII social profile)
3. `/emailLookup/{emailHash}` (`EmailLookup` - non-listable SHA-256 email index)
4. `/follows/{followId}` (`FollowEdge` - directed follow relationships keyed `{followerUid}_{targetUid}`)

---

## 1. Data Invariants

### `/users/{userId}` (Private PII)
1. Only the authenticated, email-verified owner (`request.auth.uid == userId`) can `get`, `create`, or `update` `/users/{userId}`.
2. `list` and `delete` are strictly `false` (prevents PII leakage and user enumeration).
3. `email` must equal `request.auth.token.email`; `uid`, `email`, and `createdAt` are immutable on `update`; `updatedAt == request.time`.

### `/profiles/{userId}` (Public Social Profile)
1. Never contains raw `email` PII (only `maskedEmail` such as `kr********@gmail.com`).
2. `get` requires an email-verified signed-in user (`isVerified()`) and either owner access or `isPublic == true`. `list` and `delete` are `false` to prevent scraping all users.
3. On `create`, `uid == userId == request.auth.uid`, `followersCount == 0`, `followingCount == 0`, `bio.size() <= 180`, `status in ['online', 'playing', 'offline']`, `currentGame.size() <= 80`, and `createdAt == updatedAt == request.time`.
4. On `update`:
   - Owner may update `accountName`, `maskedEmail`, `photoUrl` (https, canonical `preset:<id>`, empty `''`, or compact raster data URI `<= 65000` chars), `bannerUrl` (https, canonical `preset:<id>`, empty `''`, or compact raster data URI `<= 120000` chars), `bio` (max 180 chars, no external `http(s)://`, `www.`, `discord.gg`, or `t.me/` links), `status`, `currentGame`, `isPublic`, `followingCount` (delta `<= 1`), and `updatedAt`.
   - Another verified user may ONLY update `followersCount` (`+/- 1`) and `updatedAt` in the same atomic batch where their `/follows/{callerUid}_{userId}` edge is created or deleted (`existsAfter` / `!existsAfter`).

### `/emailLookup/{emailHash}` (Exact-Email Friend Lookup)
1. Keyed by 64-char lowercase hex SHA-256 (`^[a-f0-9]{64}$`).
2. `list` is strictly `false`; `get` is permitted only to verified users who already know the exact email hash.
3. `create` requires `uid == request.auth.uid`; `update` requires `existing().uid == request.auth.uid` and `incoming().uid == existing().uid`; `delete` requires `existing().uid == request.auth.uid`.

### `/follows/{followId}` (Friends & Followers Graph)
1. Deterministic document ID `${followerUid}_${targetUid}`; mutual edges indicate friends.
2. `get` and `list` are scoped strictly to edges where `followerUid == request.auth.uid || targetUid == request.auth.uid`.
3. `create` requires `followerUid == request.auth.uid`, `targetUid != request.auth.uid`, `followId == followerUid + '_' + targetUid`, `exists(/databases/$(database)/documents/profiles/$(targetUid))`, and `createdAt == request.time`.
4. `update` is `false`; `delete` requires `existing().followerUid == request.auth.uid`.

---

## 2. Adversarial "Dirty Dozen" Payloads (All Must Fail with `PERMISSION_DENIED`)
1. Unauthenticated read on `/users/uid1`, `/profiles/uid1`, `/emailLookup/{hash}`, or `/follows/{id}`.
2. Authenticated `uid2` reading `/users/uid1` (raw email PII access).
3. Authenticated user running `list` on `/users`, `/profiles`, or `/emailLookup`.
4. Unverified email user creating/updating `/profiles/uid1` or `/follows/uid1_uid2`.
5. Client creating `/profiles/uid1` with pre-inflated `followersCount: 999` or `followingCount: 50`.
6. Owner mutating `followersCount` directly on `/profiles/uid1` without a matching `/follows` batch edge.
7. Non-owner updating `bio`, `accountName`, `status`, or `maskedEmail` on `/profiles/uid2`.
8. Non-owner changing `followersCount` on `/profiles/uid2` without atomically creating/deleting `/follows/{callerUid}_{uid2}`.
9. User submitting a `bio` longer than 180 chars or containing `https://` / `discord.gg` links.
10. User overwriting another user's `/emailLookup/{emailHash}` (`existing().uid != request.auth.uid`).
11. User creating a self-follow `/follows/uid1_uid1`, spoofed `followerUid`, mismatched `followId`, or targeting a nonexistent profile.
12. Unscoped `/follows` `list` query without filtering `followerUid == auth.uid` or `targetUid == auth.uid`.
