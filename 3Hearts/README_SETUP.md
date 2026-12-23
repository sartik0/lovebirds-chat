# 3Hearts — authenticated three-person group chat

## Deployment status
This version is a **staging build**, not a production-ready private service. The public `main/index.html` stays unchanged. Install and test the Firebase rules and three accounts **before** merging `3Hearts/index.html` into `main`.

## GitHub
Repository: `sartik0/lovebirds-chat`
Development branch: `development/three-person-chat`
Application path on that branch: `3Hearts/index.html`
When published from the `main` branch, the target will be `https://lovebirds.chat/3Hearts/`.

## Firebase setup (owner only)
1. Open Firebase Console > project `languagetranslation-f409b` > Authentication > Sign-in method. Enable Email/Password.
2. Under Authentication > Users, create or invite three individual accounts using private, distinct email addresses. Copy each account's Firebase **UID**. Never give ChatGPT or GitHub the passwords.
3. In Firebase Realtime Database > Data, add this group membership dictionary with the **actual UIDs** (admin console / Admin SDK only):

```json
{
  "3HeartsMembers": {
    "<SARTI_UID>": {"role": "sarti"},
    "<HANNA_UID>": {"role": "hanna"},
    "<AIMI_UID>": {"role": "aimi"}
  }
}
```

Do not overwrite your database root with this example. Add these child records under the existing root.

4. Inspect and **merge** `3Hearts_realtime_database_rules_MERGE_ONLY.json` nodes into your current RTDB rules. Do NOT replace the whole rules JSON, since that might break older Janice/Diana/Hanna chats or override their permissions. Confirm **no broader parent `.read` or `.write`** rule grants unauthorized access to the group.
5. For file uploads, merge the Storage match block from `3Hearts_storage_rules_MERGE_ONLY.txt` and substitute all three UIDs. Do not replace existing Storage rules. A Firebase Storage `getDownloadURL()` link is a bearer URL: anyone receiving it may be able to open a media file even without signing into the group. Avoid highly sensitive media until downloads use a stricter design.
6. In Firebase Authentication > Settings > Authorized domains, ensure `lovebirds.chat` is authorized if required by your project and auth configuration.
7. Test an authorized account and an unauthorized account. The latter must receive **permission denied** for both membership and message data.

## Data layout
- Membership: `3HeartsMembers/{firebaseAuthUid}/role`
- Group messages: `group_sarti_hanna_aimi_v1/{messageId}`
- Uploads: `group_sarti_hanna_aimi_v1_uploads/{uploaderUid}/{uploadId}/{filename}`

## Preserved features
Messages with sender-specific colors, shared realtime conversation, emojis, translations via MyMemory, translation retry (original sender only), message editing (original sender only), attachment uploads, and timestamps. Previous files are not overwritten.

## Known limitations
- Live Firebase tests against the owner's project were **not** run; the credentials and current rules were not modified.
- Existing MyMemory translation sends text to a third-party service. For sensitive conversations a private server-side translation API is recommended.
- Media `getDownloadURL()` links can be shared externally; rules alone do not revoke a copied download-token URL.
- If there are permissive `.read` / `.write` rules at the RTDB root, child rules cannot override them. Audit parent rules before any real messages.
- External Firebase SDK/CDN accessibility issues remain unresolved on Hanna's phone.
- The app reuses Firebase 8.10.1 for compatibility with previous Hanna architecture; a future upgrade should be tested independently.