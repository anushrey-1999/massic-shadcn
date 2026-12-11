# Massic Shadcn UI Instructions

Before implementing or changing any UI in this app, read:

`docs/massic-ui-style-guide.md`

Use it as the canonical Massic UI style guide.

Rules:
- Use the approved Massic components and variants in `src/components/ui` and `src/components/filter-table`. Follow the approved style when an existing screen deviates from the guide.
- Use the guide for colors, typography, spacing, layout, copy tone, interaction states, and responsive behavior.
- For any new or modified UI, include loading, saving, disabled, empty, error, success, selected, and pending states where relevant.
- Do not introduce visual styles outside the guide unless explicitly requested.
- Feature code must reuse shared controls and tables. Use `className` for surrounding layout only. Keep appearance tokens and variants in their shared component.
- Add or change a shared variant only when explicitly requested. Document its intended use and states in the canonical guide in the same change.
- Run `npm run check:ui` before submitting UI changes. For a committed branch, also run it with `-- --base <target-branch>`. Do not bypass the check with raw controls or custom-style wrappers.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
