# Design

- Screen designs (light and dark): https://claude.ai/artifact/LCGHv8uogJjviQNyJsXSyv
- Palette and themes: `packages/shared/src/theme.ts`. The app follows the phone's light or dark setting, or the choice under You › Appearance. Game rooms always use the dark theme (`RoomTheme`).
- Type: Gloock for questions and headings, Figtree for everything else (`@expo-google-fonts` on mobile, `next/font/google` on web).
- Category scenes and icons: flat cartoon SVGs and icon paths live in `packages/shared` (`src/scenes.ts`, `src/illustrations.ts`, `src/icons.ts`), rendered via `SvgXml` on mobile and inline SVG on web.
