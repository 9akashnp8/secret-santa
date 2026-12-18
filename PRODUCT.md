# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
One friend group of 5 to 20 people in Dubai running an unofficial Christmas Secret Santa. Each person opens their own link on a phone, usually once to claim it and learn who they are buying for, then a few times more to check the person, write a wishlist, and follow the clues to the get-together. One of them is the organizer, who also takes part.

## Product Purpose
Run the draw and keep it secret without anyone making an account. Success: everyone learns their person privately, wishlists help the gift-giver, nobody (including the organizer) can casually see the pairs, and the get-together place stays a surprise until the day.

## Positioning
A private, single-group Secret Santa that feels like a joke between friends rather than a sign-up product: no accounts, one link per person, a 4-digit PIN, and a running surprise about where the party is.

## Operating Context
Links are shared one by one in chats. People open them on phones, often with others nearby, so the reveal must be deliberate (hold or tap), never automatic. The organizer manages everything from a hidden page whose address is the admin key; a wrong key looks like any missing page.

## Capabilities and Constraints
- Single-loop draw with both-way exclusions; redraw cancels all links but keeps wishlists.
- Per-person links `/p/<token>`, claimed with a 4-digit PIN on first open; no lockout. The organizer can reset a PIN, and the reset count stays visible to everyone, so peeking is detectable rather than impossible.
- Event details (budget, date) are editable after the draw. Wishlist is optional.
- Next.js on Vercel with Upstash Redis.
- Location clues released over the days before the event, written by the organizer, with the place revealed at a set time on the day. One sealed guess per person, opened with the spot. The venue must not be guessable from pictures; hints are words only, and their difficulty is the organizer's call.

## Brand Commitments
- Name: Secret Santa. Lightly festive, clearly Christmas.
- Voice: cheeky elf. Short, teasing lines; jokes about coal, peeking, and the organizer.

## Evidence on Hand
No real names, photos or logos. Names in mockups (Asha, Chitra) are placeholders. Budget ₹500 and 24 December are placeholders the organizer sets.

## Product Principles
- The secret is the product: every screen protects who-gets-whom, including from the organizer.
- Reveals are earned by a deliberate gesture, never shown on load.
- Fun beats features; the group is friends, not customers.
- Phone first, one-handed, quick.
