# Responsive Design and Brand Contract

## Non-negotiable visual direction

This is an extension of the existing Ek Duje Ke Liye design, not a redesign.

- Background `#FAF9F6`.
- Slate foreground.
- Brand rose `#BE123C`, maroon `#881337`, gold `#D97706`.
- Admin rose accent; super-admin purple accent.
- White cards, slate-200 borders, restrained elevation.
- Existing typography and Gujarati support.
- `rounded-xl` controls/cards and `rounded-2xl` overlays unless the existing component differs.
- No AI icons, robot/sparkle imagery, AI gradients, neon AI palettes, generic generated-dashboard styling, emoji status icons, or “AI-powered” language.
- Use the existing icon system and semantic success/warning/info/destructive colors.

## Portal shells

### Client

- mobile-first bottom or compact navigation for Home, Events, Passes, Profile;
- desktop sidebar/topbar consistent with public brand;
- event cards prioritize next action and status;
- no admin styling leaked into client experience.

### Staff

- scanner action is primary;
- high-contrast result states and large touch targets;
- camera viewport respects dynamic height and safe areas;
- offline/sync state always visible;
- minimal PII on screen;
- gate/zone/event shown persistently.

### Admin and super-admin

- reuse current shell and `EventSelectorDropdown`;
- permission-filtered navigation but backend remains authoritative;
- tables on desktop, purposeful cards or bounded horizontal tables on mobile;
- destructive actions separated visually and confirmed accessibly.

## Required viewport verification

```text
320 x 568
360 x 800
390 x 844
768 x 1024
1024 x 768
1280 x 800
1440 x 900
```

Test portrait and landscape where scanner/camera use is expected.

## Component acceptance rules

- Minimum 44 px public/staff touch targets; 40 px minimum admin.
- Form font size 16 px on mobile.
- Visible label, required/optional state, example, and error association.
- Keyboard navigation, visible focus, Escape behavior, focus trap/return in dialogs.
- Loading, refreshing, stale, empty, error, partial, offline, conflict, and success states.
- Gujarati and English long text without clipping.
- No page-level horizontal overflow.
- Reduced motion respected.
- Color is never the only status signal.
- Scanner results include text and sound/haptic preferences.
- Safe-area insets and dynamic viewport units for camera and bottom actions.
- Skeletons do not expose previous user's data after logout/account switch.

## Authentication UX

- One neutral sign-in page with Google, Email link, and WhatsApp OTP.
- Role portal intent changes post-login redirect, not identity proof.
- OTP input supports paste and accessible auto-advance without trapping focus.
- Resend timer, masked destination, change-contact action, attempt/error state.
- Generic account existence responses.
- Active-session and security-change views use plain language.

## Design QA checklist

- visual regression screenshots at all target widths;
- 200% zoom and browser text scaling;
- keyboard-only path;
- screen-reader names and error announcements;
- contrast review;
- slow network and offline scanner;
- long couple/event/venue names;
- empty and thousands-row admin datasets;
- mobile camera permission denied/retry;
- no new unapproved color/token/icon convention.
