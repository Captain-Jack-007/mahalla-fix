# Design

## Style

Mahalla Fix uses a restrained mobile product UI: clean surfaces, strong hierarchy, compact cards only for repeated tickets or framed tools, and Telegram-native spacing. The product is used outdoors on phones, so readability and touch accuracy matter more than visual flourish.

## Color

Use neutral light surfaces with a civic green primary accent and semantic state colors. Prefer CSS custom properties and Telegram theme variables where available.

- Background: `--bg`
- Surface: `--surface`
- Ink: `--ink`
- Muted: `--muted`
- Primary: `--primary`
- Danger: `--danger`
- Warning: `--warning`
- Success: `--success`

## Typography

Use a system sans stack. Keep product headings fixed-size, labels clear, and body text readable at 15-16px. Do not use display fonts or fluid hero typography in the Mini App.

## Components

Buttons are consistent across screens with default, hover, focus, active, disabled, and loading states. Form controls use visible labels. Ticket rows are repeated cards with stable thumbnails and status badges. Map surfaces are framed tools, not decorative cards.

## Layout

The app shell is a single-column mobile workflow with a sticky bottom action area where useful. Avoid horizontal scrolling. Screens should preserve state when moving back.

## Motion

Use short 150-200ms state transitions for feedback only. Respect reduced motion.
