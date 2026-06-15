# AI Digital Worker Marketplace Design Direction

## Product Register

This is a product UI, not a marketing-only website. The interface must help users buy, submit, fulfill, review, and operate concrete AI-worker task outcomes.

## Personality

- Professional
- Trustworthy
- Efficient
- Orderly

Avoid cheap SaaS purple gradients, over-carded layouts, decorative motion, and hero sections that delay the actual workflow.

## Reference Principles

Use Linear as a reference for product order:

- compact hierarchy
- calm surfaces
- 8px controls
- hairline borders
- one clear primary action per region
- dense but readable workbench screens

Use Stripe as a reference for transaction trust:

- clear money and status hierarchy
- explicit next actions
- tabular numeric treatment
- payment/checkout surfaces that feel stable and recoverable

Do not copy either brand's exact visual identity.

## Layout

Main containers:

- Public marketplace pages: readable content width around 1240px.
- Workbench/admin pages: wider operational canvas around 1440px.
- Checkout pages: focused transaction width around 1180px.

Breakpoints:

- Small mobile: 360-480
- Large mobile: 481-767
- Tablet: 768-1023
- Small desktop: 1024-1279
- Standard desktop: 1280-1535
- Large desktop: 1536+

Large screens should not simply stretch cards. Use stronger hierarchy, fixed reading widths, and intentional side panels.

## Components

Buttons:

- Primary buttons use one strong blue.
- Secondary buttons are quiet white or lightly tinted.
- Mobile primary actions can become full width.
- Button text must never clip.

Cards and panels:

- Use cards for repeated items, modals, and real tool surfaces.
- Do not place cards inside cards.
- Radius should usually be 8-12px.
- Shadows should be subtle; hairline borders carry most separation.

Status:

- Status badges must have semantic colors.
- Status cannot rely on color alone.
- Checkout and admin status rows must show next action or recovery path.

Forms:

- Inputs use stable height and visible focus rings.
- Long Chinese text, URLs, order ids, and worker ids must wrap safely.
- Checkout form rows become single column on mobile.

Operational rows:

- Desktop rows may be dense.
- Below tablet width, rows must become stacked action rows.
- Avoid horizontal scrolling except for deliberate data-heavy controls.

## Motion

Motion is optional and subtle.

Allowed motion:

- small fade or reveal
- one hero CTA accent
- checkout step transition if it does not distract

Avoid:

- animated backgrounds
- cursor effects
- 3D scenes
- particle fields
- motion in admin/studio operational rows

Always honor `prefers-reduced-motion`.

## Responsive Quality Bar

Every scoped page should pass:

- no unintended horizontal scrolling
- no overlapping text
- no clipped controls
- clear primary action
- readable money/status/order ids
- usable navigation on 390px mobile
- intentional composition on 2048px desktop

Required viewports:

- 390x844
- 768x1024
- 1024x768
- 1440x900
- 2048x1152
