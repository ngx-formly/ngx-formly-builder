---
'@ngx-formly/builder': minor
---

Add `editableSettings` so users can change, save, export and import autosave settings and the Tailwind classes offered for each Size, Margin, Gap and Padding option in Builder settings. Hosts set these classes with `styleValues`; custom style options link to them with `valueList`. Stores can persist them with the optional `getSettings$` and `saveSettings$` methods; the HTTP store supports both, the default local store does not.

The editor rejects classes that conflict with another option on the same tab at the same breakpoint. Headless hosts can supply `validateStyleValues` to check the combined lists before applying or saving them.
