# Shrishti Creation: Canva editor panel

A small Canva app. It adds a side panel inside the Canva editor with one button,
"Send my design on WhatsApp". The button opens WhatsApp chat with the studio
(918435307499) and a message already typed (design title, optional name and details).
Nothing is sent until the customer presses send in WhatsApp. No secrets are used.

## Build and test
    npm install
    npm test
    npm run typecheck
    npm run build      # creates dist/app.js and dist/app.css

## Owner steps (Canva Developer Portal, done by the owner)
1. Create an app: type "Inside Canva", intent "Design editor", name "Shrishti Creation".
2. Upload dist/app.js (or use the portal's development URL while testing).
3. Turn on the external-link permission and allow the host wa.me if asked.
4. Test in your own Canva editor: Apps panel, then Shrishti Creation.
5. To let customers find it, submit for Canva review. Until approved, only your team sees it.

## Limits
- The panel cannot attach the design file or create a share link. The message asks the customer to share the link in the chat.
- Canva's top-bar buttons cannot be changed by any app.
- The automatic path already live on the website: Canva Return button, /canva/done, then WhatsApp.
