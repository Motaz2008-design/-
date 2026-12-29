# Security Specification — طفران شات (TAFRAN CHAT)

## 1. Data Invariants
1. Public `profiles/{userId}` documents contain zero PII (`email`, `phone`, `birthDate` live strictly in `userPrivate/{userId}`).
2. Regular users cannot self-assign `isBanned`, `level`, `vipLevel`, or admin privileges on profile creation or update.
3. Agency and Host applications always start in `status == 'pending'`; only admins may transition them to `approved` or `rejected`.
4. `reports` are append-only by the authenticated reporter (`reporterId == request.auth.uid`) and readable/resolvable only by admins.
5. `directMessages` are readable only by `senderId` or `recipientId` (or admin), never by unrelated users.
6. `notifications` are readable/markable as read strictly by their owning `userId` (or admin).
7. `announcements` and `competitions` are publicly readable by signed-in users and writable strictly by verified admins (`email_verified == true` + allowlisted owner email or `admins/{uid}` document).
8. Virtual economy ledger (10,000,000,000,000 COINS central supply) is executed strictly on the Express backend with atomic validation and idempotency keys—clients cannot mint or overwrite balances.

## 2. Adversarial Test Cases (Dirty Dozen)
1. Unauthenticated read on `/userPrivate/{uid}` -> DENIED.
2. Non-owner read on `/userPrivate/{otherUid}` -> DENIED.
3. Self-assigning `vipLevel: 10` on profile create -> DENIED.
4. Adding shadow field `isAdmin: true` on profile update -> DENIED.
5. Spoofing `senderId` inside `/rooms/{roomId}/messages/{msgId}` -> DENIED.
6. Oversized room title (>80 chars) or junk ID (>128 chars) -> DENIED.
7. Non-admin creating `/announcements/{id}` -> DENIED.
8. Non-owner approving own `/agencies/{id}` -> DENIED.
9. Reading another user's `/directMessages/{id}` -> DENIED.
10. Reading another user's `/notifications/{id}` -> DENIED.
11. Reporter updating a closed `/reports/{id}` -> DENIED.
12. Unverified email claiming admin email address -> DENIED.
