# Three-person Lovebirds Chat — development branch

This branch is reserved for the Sarti–Hanna–Aimi bilingual group chat.

## Current status
- Current live site at https://lovebirds.chat/ is still deployed from `main` and is NOT replaced by this branch.
- The prototype HTML is saved separately as `Three_Person_Chat_v1.html` in the development artifacts; it is not published from this branch.
- The prototype passed a local JavaScript syntax check, but live Firebase read/write and mobile-device testing are not yet verified.

## Required before publishing the prototype
1. Set up genuine user authentication, rather than choosing a participant from a dropdown.
2. Define and test Firebase Realtime Database rules restricting reads/writes to authorized members of the new group.
3. Restrict Firebase Storage uploads/downloads and validate file types/sizes.
4. Verify the separate group path does not expose or alter existing private chats.
5. Test startup, translations, attachments, and edits on three devices.
6. Publish only after security checks succeed, preferably first at `/three-person/` while preserving `/index.html`.

Do not commit unprotected Firebase credentials or publish private messages, images, or test data.
