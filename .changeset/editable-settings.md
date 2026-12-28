---
'@ngx-formly/builder': minor
---

Add `editableSettings` so users can change, save, export and import autosave settings and the Tailwind classes offered for each Size, Margin, Gap and Padding option in Builder settings. Hosts set these classes with `styleValues`; custom style options link to them with `valueList`. Stores can persist them with the optional `getSettings$` and `saveSettings$` methods; the HTTP store supports both, the default local store does not.

The editor rejects lists that generate conflicting classes on the same tab, including across breakpoints. Headless hosts can supply `validateStyleValues` to check the combined lists before applying or saving them.

Style lists reserve `formly-builder-row` for generated layout rows. Hosts can use the exported `LAYOUT_ROW_CLASS` constant to recognize this marker.
