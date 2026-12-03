# Design system improvements

1. **Two type systems, kept apart.**
   - App: Hanken Grotesk text and Newsreader headings, with Hind Vadodara / Rasa for Gujarati (unchanged).
   - Website: Manrope (Anedya's face) for Latin, falling back to Hind for Gujarati/Hindi. Loaded only on `/sobo`.
   **Status:** Done.
2. **Dropdowns** share the input font, height, border and a quiet chevron in every theme. **Status:** Done (PR #37).
3. **Status chips** one component, one vocabulary. **Status:** Done (PR #37).
4. **Buttons** rectangles with 8px corners; one filled action per section. **Status:** Done on reworked screens.
5. **Popups** 1px border, 8px corners, no shadow, reduced-motion opt-out. **Status:** Done.
6. **Serif headings on the website** (Rasa / Playfair) replaced by sans to match Anedya and AGENTS.md. **Status:** Done.
7. **Gujarati headings** keep line-height ≥ 1.25 and no negative letter-spacing; one website rule
   (`.msSloganBig`) used −0.02em for all languages; now English only. **Status:** Done.
