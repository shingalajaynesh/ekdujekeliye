# Research Sources and Evidence Policy

## Primary sources

- [Firebase Authentication: server session cookies](https://firebase.google.com/docs/auth/admin/manage-cookies)
- [Firebase Authentication: custom tokens](https://firebase.google.com/docs/auth/admin/create-custom-tokens)
- [Firebase Authentication: link multiple providers](https://firebase.google.com/docs/auth/web/account-linking)
- [Google Identity: verify Google ID tokens](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token)
- [Meta WhatsApp Business Platform official Postman workspace](https://www.postman.com/meta/whatsapp-business-platform/overview)
- [Meta WhatsApp authentication template examples](https://www.postman.com/meta/whatsapp-business-platform/folder/huymv7d/templates)
- [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- [OWASP Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)
- [OWASP CSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)
- Installed Next.js 16 documentation: authentication, data security, Proxy, and async cookies.

## Community evidence

Community discussions were reviewed for operational failure patterns, not treated as security authority:

- [Firebase account-linking conflict discussion](https://www.reddit.com/r/Firebase/comments/162xzrx/confused_about_user_account_linking_setting_in/)
- [Multiple-provider duplicate Firebase identity report](https://www.reddit.com/r/Firebase/comments/1hgo43f/auth_someone_was_able_to_make_an_emailpassword/)
- [Firebase social provider linking experience](https://www.reddit.com/r/Firebase/comments/1p4d82k/social_auth_with_multiple_providers/)
- [Web session versus browser token discussion](https://www.reddit.com/r/webdev/comments/ljq4f8/diving_into_sessions_vs_jwts_for_user/)

The consistent lesson is that provider account linking is not a safe automatic substitute for an application-owned user/couple model, and browser-readable tokens create avoidable theft exposure. The architecture decisions in this pack are grounded in the official Firebase, Google, Meta, Next.js, and OWASP sources above.

## Evidence policy

- Provider behavior must be rechecked against official documentation during implementation.
- Reddit/community posts can identify pitfalls but cannot define controls.
- Security controls require tests, not documentation alone.
- Production data conclusions must come from bounded read-only audits without PII.
- Any inference is labeled and must not override current executable behavior or schema.
