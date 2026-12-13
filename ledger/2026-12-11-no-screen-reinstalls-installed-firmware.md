# The Explorer's line RL2 names a firmware reinstall as the remedy, and once firmware is installed no screen offers one

**Id:** 2026-12-11-no-screen-reinstalls-installed-firmware
**Type:** feature
**Opened:** 2026-12-11 (Loom A11.33, the owner's review of the Tapestry Explorer's canvas, PRD D57)
**Status:** DONE
**Done:** 2026-12-13 (Settings → Firmware now provides an owner-only "Reinstall Firmware" control with confirmation naming rebuild/preservation scope, and Explorer displays `RL2` when an older JSON Schema of the concept **word** causes `word.wordTypes` failures.)

**What was seen.** At the review of the canvas the owner changed the Explorer's line RL2, under the reason on word types seen from the concept **word**. It now names the cause and the remedy: "An older JSON Schema of the concept **word** on this instance gives every word this reason. Nothing on this word needs changing. Reinstalling firmware fixes it." (PRD D57, open question 23).

The product offers no control on screen for that remedy once firmware is installed. The Firmware Explorer in the settings shows "Install Firmware", or "Complete Install" for a partial install, only while the install is not complete (`ui/src/pages/settings/FirmwareExplorer.jsx`, the button under `!isInstalled`). After that, a reinstall is `POST /api/firmware/install`, by hand (AGENTS.md §6). An instance's owner who is not a developer reads the remedy and finds no button.

The Explorer itself only reads (D3), so the control does not belong on its page. Nothing is wrong yet: the Explorer's stories 4 and 6 (Loom A11.4, A11.6), which build RL2, are not built.

**Fix shape.** Either a control for an instance's owner that reinstalls firmware when it is already installed (in the Firmware Explorer, say, with what a reinstall rebuilds named first), or RL2 names where the remedy is run. The first is a product change and needs the owner's call before it is built. Decide before story 4 or 6 ships RL2, and close this row with whichever lands.

**2026-12-11, at the planning of story 4 (Loom A11.4, harness story `tapestry-explorer-read` 5).** The owner chose the first fix shape. Story 4 ships without RL2: that reason carries RL6, as the words file allows where the Explorer does not tell. Loom A11.4.a adds an owner-only control that reinstalls installed firmware, then RL2 in words the owner reads again first. This row closes when A11.4.a lands.

**Pointer:** `product-team/prd/tapestry-explorer.md`, open question 23 and D57; `product-team/guides/tapestry-explorer-design-words.md`, RL2; `product-team/stories-queue.md`, stories 4 and 6.
