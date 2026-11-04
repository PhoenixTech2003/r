# Design

- Screen designs (light and dark): https://claude.ai/artifact/LCGHv8uogJjviQNyJsXSyv
- Palette and themes: `packages/shared/src/theme.ts`. The app follows the phone's light or dark setting, or the choice under You › Appearance. Game rooms always use the dark theme (`RoomTheme`).
- Type: Gloock for questions and headings, Figtree for everything else (`@expo-google-fonts`).
- Category scenes: flat cartoon SVGs in `apps/mobile/src/components/scenes.ts`, rendered with `SvgXml`. Category icons and depth meters are in `components/category.tsx` and `components/Icon.tsx`.
