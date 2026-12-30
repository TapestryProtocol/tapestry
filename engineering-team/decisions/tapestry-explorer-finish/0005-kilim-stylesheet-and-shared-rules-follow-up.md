# ADR 0005: Kilim stylesheet and shared-rules follow-up

**Status:** Proposed. The owners have not approved it.
**Date:** 2026-12-29
**Story:** `engineering-team/stories/tapestry-explorer-finish/7-kilim-for-the-explorer-and-the-sign-in-page-the-stylesheet.md`

## Context

Linen (skin 2) is live on the Explorer and the sign-in page via `ui/src/skins/linen.css` (ADR 0004). Kilim (skin 1) is live on the launch page, and the Explorer and sign-in page need a matching Kilim stylesheet so a follow-up slice can let a person pick either look.

Because Kilim is being drafted before it is wired into `skin.js` or drawn in a browser alongside Linen, this slice must stay isolated and leave existing skin files untouched.

## Decisions

### Decision 1: One stylesheet per skin for now (`ui/src/skins/kilim.css`)
`ui/src/skins/kilim.css` holds all of Kilim in the same twelve sections as `ui/src/skins/linen.css`, with every selector starting with `[data-skin="1"]`. It ships unused in this slice: nothing imports it and `skin.js` does not set `data-skin="1"`. Test KM7 guarded that until `brain-home` 4 brought the sheet in.

### Decision 2: Named follow-up to fold shared rules into one sheet
Once both Linen and Kilim have been drawn in a browser and settled, extract rules that are identical across skins (layout polish, focus-reset mechanics, token-driven overrides of inline `Button` styles, and overrides that differ only in `--tp-*` values) into a single shared skin stylesheet (`ui/src/skins/skin-base.css`). Each skin file will then declare only its fonts, `--tp-*` values, bare-number Explorer tokens, and genuine structural differences (inverted block surfaces, border widths, corner radii, type weights).

### Decision 3: Self-hosted Commissioner font, shared Red Hat Mono
The Commissioner variable font (weights 100–900, SIL Open Font License 1.1) is stored at `ui/public/fonts/commissioner-latin.woff2` and added to `ALWAYS_OPEN` in `src/lib/readAccess.js` so a private brain serves it before sign-in. It is declared as `"Commissioner"` exclusively in `kilim.css`, so a browser fetches it only where Kilim asks. Monospace code shares `/fonts/red-hat-mono-500-latin.woff2` (`"Red Hat Mono"`) with `linen.css`.

### Decision 4: Inverted block surfaces stay separate from `--muted` (`--tp-wash`)
In Linen, `--tp-block` is a soft tint carrying `--tp-text`. In Kilim, `--tp-block` is an inverted high-contrast block (`#0a0e18` in Light, `#ffc814` in Dark) carrying `--tp-on-block` (`#f3f4f8` in Light, `#0a0e18` in Dark). Accordingly, the Explorer's `--muted`, `--surface-muted`, `--border`, `--tone-brand-bg` and `--tone-emerald-bg` map to Kilim's quiet `--tp-wash` (`#efe6cb` in Light, `#323d58` in Dark), while Kilim's explicit rules invert the top bar, preview panel, selected rows, active choices and tabs, solid buttons, and toasts with matching `--tp-on-block` / `--tp-on-block-soft` text and `--tp-thread-2-on-block` (or `--tp-ground` inside the preview panel) focus rings.

### Decision 5: Solid failure panels and `--tp-fail-wash`
Kilim fills failure panels solid with `--tp-fail` and `--tp-on-fail`, and has no pale red wash token. To keep `--tp-*` token parity with Linen and keep untrusted trust-lens cards readable (which place both `--tp-text` and `--tp-fail` on `--tone-red-bg`), `--tp-fail-wash` maps to Kilim's existing `--tp-wash` (`#efe6cb` / `#323d58`) without inventing a new colour. `.explorer-failure` itself overrides to Kilim's filled `--tp-fail` / `--tp-on-fail` panel.

### Decision 6: No slanted bars or woven threads in this slice
The slanted bars (`clip-path`) and the two woven threads behind a list are drawn by script on the launch page and require markup the Explorer does not have. They are left out of this CSS-only slice.

## Consequences

- Kilim's full Explorer and sign-in stylesheet can be reviewed and drawn in a browser without affecting Linen or any live page.
- `kilim.css` duplicates the structural skeleton of `linen.css` temporarily; the named follow-up in Decision 2 removes that duplication once both skins are settled visually.
- Two font test lines in `test/tapestry-explorer-linen.test.js` (LN2 and LN6) recognise `kilim.css` as a sibling skin stylesheet sharing `"Red Hat Mono"`.
- A private brain serves one additional font file (`commissioner-latin.woff2`) before sign-in.
- **Firmware reinstall required?** No.
