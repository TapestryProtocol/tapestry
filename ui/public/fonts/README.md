# Fonts

Figtree and IBM Plex Mono are self-hosted for the `/dictionary` page, which follows the owner's
Claude Design mock (`ui/src/styles.css`, section "/dictionary — the Brainstorm design's styling").
Instrument Sans and Red Hat Mono are self-hosted for the Explorer and the sign-in page
(`ui/src/skins/linen.css`). Commissioner is self-hosted for Kilim (`ui/src/skins/kilim.css`),
which shares Red Hat Mono. A private brain serves each of these files to a visitor who has not
signed in, so a new file here also needs a place in the font line of `src/lib/readAccess.js`.

| File | Family | Weights | Subset |
|---|---|---|---|
| `figtree-latin.woff2` | Figtree (variable) | 300–900 | latin |
| `figtree-latin-ext.woff2` | Figtree (variable) | 300–900 | latin-ext |
| `ibm-plex-mono-500-latin.woff2` | IBM Plex Mono | 500 | latin |
| `ibm-plex-mono-600-latin.woff2` | IBM Plex Mono | 600 | latin |
| `instrument-sans-latin.woff2` | Instrument Sans (variable) | 400–700 | latin |
| `red-hat-mono-500-latin.woff2` | Red Hat Mono | 500 | latin |
| `commissioner-latin.woff2` | Commissioner (variable) | 100–900 | latin (with latin-ext, vietnamese) |

All five families are licensed under the SIL Open Font License 1.1 (https://openfontlicense.org).
Figtree: Copyright 2022 The Figtree Project Authors (https://github.com/erikdkennedy/figtree).
IBM Plex Mono: Copyright 2017 IBM Corp. Each file carries its copyright notice and license URL in
its name table. The files are the Google Fonts subsets that the design artifact bundles.
Instrument Sans: Copyright 2022 The Instrument Sans Project Authors
(https://github.com/Instrument/instrument-sans). Red Hat Mono: Copyright 2024 The Red Hat Project
Authors (https://github.com/RedHatOfficial/RedHatFont). Commissioner: Copyright 2019 The
Commissioner Project Authors (https://github.com/kosbarts/Commissioner).
