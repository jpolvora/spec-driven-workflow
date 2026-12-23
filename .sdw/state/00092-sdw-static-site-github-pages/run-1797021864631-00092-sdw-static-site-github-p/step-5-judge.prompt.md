# Conformance judge — 00092-sdw-static-site-github-pages

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (15)
- AC1: The system shall serve the SDW presentation site as static files from `docs/` at `https://jpolvora.github.io/spec-driven-workflow/` with no server-side runtime.
- AC2: When a commit lands on `master`, when a `v*.*.*` release tag is pushed, or when the workflow is dispatched manually, the system shall regenerate and deploy the site without a manual step.
- AC3: The system shall render a hero with a benefit-led headline, the conformance proof tag, Install and Explore calls to action, an install terminal with Project/Global scope tabs and a copy button, and a metrics strip carrying the headline stats (8-step pipeline, 15 skills, configurable conformance gate, zero runtime dependencies).
- AC4: The system shall render a features section of benefit-led cards whose claims trace to FEATURES.md and README.md and shall introduce no capability that neither document states.
- AC5: The system shall render the 8 `sdw-run` steps in order with the step names and gate outcomes stated in README.md section 2, with tabbed views for single run, batch, second-pass, and sandbox.
- AC6: The system shall provide dark and light themes switchable from the header toggle, defaulting to the stored preference or to `prefers-color-scheme` on first visit, and persisted across reloads.
- AC7: The system shall define typography through font tokens (Plus Jakarta Sans for text and display, JetBrains Mono for code, each with system fallbacks) and shall lay out responsively down to mobile widths without horizontal scrolling.
- AC8: The system shall generate skills catalog cards from `skills/*/SKILL.md` frontmatter showing name, description, invocation names, and group badge, so a skill change updates the catalog without a site edit.
- AC9: When a visitor activates a card's View-skill action, the system shall open an accessible dialog showing the full `SKILL.md` text embedded at build time, with Copy Raw, a View-on-GitHub link, and close on Escape or backdrop click.
- AC10: Where a visitor types in the catalog search or selects a group filter pill, the system shall filter the skill cards client-side by name, description, and group without reloading the page.
- AC11: If any skill folder lacks `SKILL.md`, lacks a required frontmatter field, or lacks a group assignment, then the site build shall exit non-zero naming the skill and the workflow shall not deploy.
- AC12: The system shall stamp the `package.json` version into the site footer on every build and the deploy workflow shall fail when the displayed version differs from `package.json`.
- AC13: The system shall include project-scope and global-scope `npx skills` install commands matching the Quickstart in README.md, each with a copy button.
- AC14: When the first deploy succeeds, the system shall set the repository homepage to the Pages URL.
- AC15: When the build script runs twice on unchanged inputs, the system shall produce byte-identical generated output.

## Code diff (11 file(s), 239182 byte(s), TRUNCATED)

### Touched files
- .github/workflows/deploy-site.yml
- docs/.nojekyll
- docs/assets/css/style.css
- docs/assets/js/site.js
- docs/index.html
- docs/llms.txt
- package-lock.json
- package.json
- scripts/build-site.cjs
- tests/sdw_site.test.cjs
- tests/sdw_site_interactions.test.cjs

```diff
diff --git a/.github/workflows/deploy-site.yml b/.github/workflows/deploy-site.yml
new file mode 100644
index 0000000..f0a1c3d
--- /dev/null
+++ b/.github/workflows/deploy-site.yml
@@ -0,0 +1,64 @@
+name: Deploy SDW site
+
+on:
+  push:
+    branches:
+      - master
+    tags:
+      - 'v*.*.*'
+  workflow_dispatch:
+
+permissions:
+  contents: read
+  pages: write
+  id-token: write
+
+# One deploy at a time. Do not cancel in-progress: a mid-flight Pages deploy
+# must finish; the next push queues behind it.
+concurrency:
+  group: pages
+  cancel-in-progress: false
+
+jobs:
+  build:
+    runs-on: ubuntu-latest
+    steps:
+      - uses: actions/checkout@v5
+
+      - uses: actions/setup-node@v6
+        with:
+          node-version: 22
+
+      # Regenerate the catalog only. CI never bumps the version:
+      # package.json is canonical, and the footer must match it.
+      - name: Regenerate skills catalog
+        run: node scripts/build-site.cjs
+
+      - name: Verify site footer version matches package.json
+        run: |
+          PKG_VER=$(node -p "require('./package.json').version")
+          FOOTER_VER=$(grep -oE 'id="site-version">[^<]+' docs/index.html | head -1 | sed -E 's/.*>//; s/^v//')
+          echo "package.json=$PKG_VER footer=$FOOTER_VER"
+          if [ "$PKG_VER" != "$FOOTER_VER" ]; then
+            echo "::error::Site footer version ($FOOTER_VER) != package.json ($PKG_VER)"
+            exit 1
+          fi
+
+      - name: Upload Pages artifact
+        uses: actions/upload-pages-artifact@v5
+        with:
+          path: docs
+
+  deploy:
+    needs: build
+    runs-on: ubuntu-latest
+    environment:
+      name: github-pages
+      url: ${{ steps.deployment.outputs.page_url }}
+    steps:
+      - name: Deploy to GitHub Pages
+        id: deployment
+        uses: actions/deploy-pages@v5
+
+      # One-time manual operator step after the first successful deploy
+      # (AC14, not run in CI): gh repo edit --homepage https://jpolvora.github.io/spec-driven-workflow/
diff --git a/docs/.nojekyll b/docs/.nojekyll
new file mode 100644
index 0000000..e69de29
diff --git a/docs/assets/css/style.css b/docs/assets/css/style.css
new file mode 100644
index 0000000..718543f
--- /dev/null
+++ b/docs/assets/css/style.css
@@ -0,0 +1,1473 @@
+/* SDW presentation site design tokens and layout.
+   Dark theme on :root, light overrides under [data-theme="light"]. */
+
+:root {
+  --bg-body: #090d16;
+  --bg-canvas: #0c121e;
+  --bg-card: #101726;
+  --bg-card-hover: #151f33;
+  --bg-elevated: #162035;
+  --bg-input: #0c1322;
+  --bg-glass: rgba(16, 23, 38, 0.85);
+  --code-bg: #060a12;
+  --code-text: #cbd5e1;
+
+  --border-subtle: rgba(255, 255, 255, 0.08);
+  --border-default: rgba(255, 255, 255, 0.14);
+  --border-hover: rgba(56, 189, 248, 0.4);
+  --border-focus: #38bdf8;
+
+  --text-main: #f1f5f9;
+  --text-muted: #94a3b8;
+  --text-dim: #64748b;
+  --text-heading: #ffffff;
+  --text-inverse: #090d16;
+
+  --accent-cyan: #38bdf8;
+  --accent-blue: #3b82f6;
+  --accent-purple: #8b5cf6;
+  --accent-emerald: #10b981;
+  --accent-amber: #f59e0b;
+  --accent-rose: #f43f5e;
+
+  --status-pass: #10b981;
+  --status-pass-bg: rgba(16, 185, 129, 0.1);
+  --status-pass-border: rgba(16, 185, 129, 0.25);
+  --status-gate: #f59e0b;
+  --status-gate-bg: rgba(245, 158, 11, 0.1);
+  --status-gate-border: rgba(245, 158, 11, 0.25);
+  --status-fail: #f43f5e;
+  --status-fail-bg: rgba(244, 63, 94, 0.1);
+  --status-fail-border: rgba(244, 63, 94, 0.25);
+  --status-info: #38bdf8;
+  --status-info-bg: rgba(56, 189, 248, 0.1);
+  --status-info-border: rgba(56, 189, 248, 0.25);
+
+  --cta-bg: #f8fafc;
+  --cta-text: #090d16;
+  --cta-hover-bg: #ffffff;
+  --cta-hover-border: #94a3b8;
+
+  --font-sans: 'Plus Jakarta Sans', system-ui, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
+  --font-display: 'Plus Jakarta Sans', system-ui, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
+  --font-mono: 'JetBrains Mono', 'SFMono-Regular', Consolas, monospace;
+
+  --radius-xs: 4px;
+  --radius-sm: 6px;
+  --radius-md: 10px;
+  --radius-lg: 14px;
+  --radius-pill: 9999px;
+
+  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.3);
+  --shadow-md: 0 4px 16px rgba(0, 0, 0, 0.4);
+  --shadow-lg: 0 12px 32px rgba(0, 0, 0, 0.5);
+
+  --transition-fast: 0.15s cubic-bezier(0.16, 1, 0.3, 1);
+  --transition-normal: 0.22s cubic-bezier(0.16, 1, 0.3, 1);
+
+  --header-height: 64px;
+  --content-width: 1120px;
+}
+
+[data-theme="light"] {
+  --bg-body: #ffffff;
+  --bg-canvas: #f8fafc;
+  --bg-card: #ffffff;
+  --bg-card-hover: #f1f5f9;
+  --bg-elevated: #f1f5f9;
+  --bg-input: #ffffff;
+  --bg-glass: rgba(255, 255, 255, 0.85);
+  --code-bg: #0f172a;
+  --code-text: #e2e8f0;
+
+  --border-subtle: #e2e8f0;
+  --border-default: #cbd5e1;
+  --border-hover: #0284c7;
+  --border-focus: #0284c7;
+
+  --text-main: #0f172a;
+  --text-muted: #475569;
+  --text-dim: #64748b;
+  --text-heading: #0f172a;
+  --text-inverse: #ffffff;
+
+  --accent-cyan: #0284c7;
+  --accent-blue: #2563eb;
+  --accent-purple: #7c3aed;
+  --accent-emerald: #059669;
+  --accent-amber: #d97706;
+  --accent-rose: #e11d48;
+
+  --status-pass: #059669;
+  --status-pass-bg: rgba(5, 150, 105, 0.08);
+  --status-pass-border: rgba(5, 150, 105, 0.2);
+  --status-gate: #d97706;
+  --status-gate-bg: rgba(217, 119, 6, 0.08);
+  --status-gate-border: rgba(217, 119, 6, 0.2);
+  --status-fail: #e11d48;
+  --status-fail-bg: rgba(225, 29, 72, 0.08);
+  --status-fail-border: rgba(225, 29, 72, 0.2);
+  --status-info: #0284c7;
+  --status-info-bg: rgba(2, 132, 199, 0.08);
+  --status-info-border: rgba(2, 132, 199, 0.2);
+
+  --cta-bg: #0f172a;
+  --cta-text: #ffffff;
+  --cta-hover-bg: #1e293b;
+  --cta-hover-border: #334155;
+
+  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.05);
+  --shadow-md: 0 4px 16px rgba(15, 23, 42, 0.06);
+  --shadow-lg: 0 12px 32px rgba(15, 23, 42, 0.08);
+}
+
+*,
+*::before,
+*::after {
+  margin: 0;
+  padding: 0;
+  box-sizing: border-box;
+}
+
+html {
+  scroll-behavior: smooth;
+  font-size: 16px;
+  background-color: var(--bg-body);
+  overflow-x: hidden;
+}
+
+body {
+  font-family: var(--font-sans);
+  background-color: var(--bg-body);
+  color: var(--text-main);
+  line-height: 1.6;
+  -webkit-font-smoothing: antialiased;
+  position: relative;
+  overflow-x: hidden;
+  width: 100%;
+  max-width: 100%;
+}
+
+body::before {
+  content: '';
+  position: fixed;
+  inset: 0;
+  width: 100vw;
+  height: 100vh;
+  background-image:
+    radial-gradient(ellipse at 50% 0%, rgba(56, 189, 248, 0.07) 0%, transparent 60%),
+    radial-gradient(ellipse at 85% 400px, rgba(139, 92, 246, 0.05) 0%, transparent 50%);
+  pointer-events: none;
+  z-index: -2;
+}
+
+a {
+  color: var(--accent-cyan);
+  text-decoration: none;
+  transition: color var(--transition-fast);
+}
+
+a:hover {
+  color: var(--accent-purple);
+}
+
+code,
+pre {
+  font-family: var(--font-mono);
+}
+
+:focus-visible {
+  outline: 2px solid var(--border-focus);
+  outline-offset: 2px;
+}
+
+.skip-link {
+  position: absolute;
+  left: -9999px;
+  top: 0;
+  z-index: 200;
+  padding: 0.6rem 1rem;
+  background: var(--cta-bg);
+  color: var(--cta-text);
+  border-radius: 0 0 var(--radius-md) 0;
+  font-weight: 700;
+}
+
+.skip-link:focus {
+  left: 0;
+}
+
+.scroll-progress-bar {
+  position: fixed;
+  top: 0;
+  left: 0;
+  height: 3px;
+  width: 0;
+  background: linear-gradient(90deg, var(--accent-cyan), var(--accent-purple));
+  z-index: 120;
+}
+
+/* Header */
+
+.site-header {
+  position: sticky;
+  top: 0;
+  z-index: 100;
+  width: 100%;
+  background: var(--bg-glass);
+  backdrop-filter: blur(20px);
+  -webkit-backdrop-filter: blur(20px);
+  border-bottom: 1px solid var(--border-subtle);
+}
+
+.nav-inner {
+  max-width: var(--content-width);
+  margin: 0 auto;
+  height: var(--header-height);
+  padding: 0 24px;
+  display: flex;
+  align-items: center;
+  gap: 24px;
+}
+
+.brand {
+  display: flex;
+  align-items: center;
+  gap: 10px;
+  color: var(--text-heading);
+  font-family: var(--font-display);
+  font-weight: 800;
+  font-size: 1.02rem;
+  white-space: nowrap;
+}
+
+.brand:hover {
+  color: var(--text-heading);
+}
+
+.brand-icon {
+  display: inline-flex;
+  align-items: center;
+  justify-content: center;
+  min-width: 34px;
+  height: 34px;
+  padding: 0 6px;
+  border-radius: var(--radius-sm);
+  background: linear-gradient(135deg, var(--accent-cyan), var(--accent-blue));
+  color: #ffffff;
+  font-family: var(--font-mono);
+  font-size: 0.72rem;
+  font-weight: 700;
+  letter-spacing: 0.04em;
+}
+
+.nav-links {
+  display: flex;
+  gap: 20px;
+  flex: 1;
+}
+
+.nav-links a {
+  color: var(--text-muted);
+  font-weight: 600;
+  font-size: 0.92rem;
+}
+
+.nav-links a:hover {
+  color: var(--text-heading);
+}
+
+.nav-right {
+  display: flex;
+  align-items: center;
+  gap: 10px;
+  margin-left: auto;
+}
+
+.theme-toggle-btn {
+  display: inline-flex;
+  align-items: center;
+  justify-content: center;
+  width: 38px;
+  height: 38px;
+  border-radius: var(--radius-sm);
+  border: 1px solid var(--border-subtle);
+  background: var(--bg-card);
+  color: var(--text-main);
+  cursor: pointer;
+  transition: border-color var(--transition-fast), background var(--transition-fast);
+}
+
+.theme-toggle-btn:hover {
+  border-color: var(--border-hover);
+}
+
+[data-theme="dark"] .sun-icon {
+  display: block;
+}
+
+[data-theme="dark"] .moon-icon {
+  display: none;
+}
+
+[data-theme="light"] .sun-icon {
+  display: none;
+}
+
+[data-theme="light"] .moon-icon {
+  display: block;
+}
+
+.nav-install-btn {
+  padding: 8px 16px;
+  border-radius: var(--radius-pill);
+  background: var(--cta-bg);
+  color: var(--cta-text);
+  font-weight: 700;
+  font-size: 0.9rem;
+  border: 1px solid transparent;
+  transition: background var(--transition-fast), border-color var(--transition-fast);
+}
+
+.nav-install-btn:hover {
+  color: var(--cta-text);
+  background: var(--cta-hover-bg);
+  border-color: var(--cta-hover-border);
+}
+
+.star-btn {
+  display: inline-flex;
+  align-items: center;
+  gap: 7px;
+  padding: 8px 14px;
+  border-radius: var(--radius-pill);
+  border: 1px solid var(--border-default);
+  color: var(--text-main);
+  font-weight: 700;
+  font-size: 0.9rem;
+  transition: border-color var(--transition-fast);
+}
+
+.star-btn:hover {
+  color: var(--accent-amber);
+  border-color: var(--border-hover);
+}
+
+/* Dot navigation */
+
+.dot-nav {
+  position: fixed;
+  right: 22px;
+  top: 50%;
+  transform: translateY(-50%);
+  z-index: 90;
+  display: flex;
+  flex-direction: column;
+  gap: 14px;
+}
+
+.dot-nav-item {
+  position: relative;
+  width: 11px;
+  height: 11px;
+  border-radius: 50%;
+  background: var(--border-default);
+  transition: background var(--transition-fast), transform var(--transition-fast);
+}
+
+.dot-nav-item:hover,
+.dot-nav-item.active {
+  background: var(--accent-cyan);
+  transform: scale(1.25);
+}
+
+.dot-nav-item .tooltip {
+  position: absolute;
+  right: 22px;
+  top: 50%;
+  transform: translateY(-50%);
+  white-space: nowrap;
+  padding: 4px 10px;
+  border-radius: var(--radius-sm);
+  background: var(--bg-elevated);
+  border: 1px solid var(--border-subtle);
+  color: var(--text-main);
+  font-size: 0.78rem;
+  font-weight: 600;
+  opacity: 0;
+  pointer-events: none;
+  transition: opacity var(--transition-fast);
+}
+
+.dot-nav-item:hover .tooltip,
+.dot-nav-item.active .tooltip {
+  opacity: 1;
+}
+
+/* Layout */
+
+main {
+  display: block;
+  width: 100%;
+}
+
+.section {
+  max-width: var(--content-width);
+  margin: 0 auto;
+  padding: 96px 24px;
+}
+
+.section-header {
+  max-width: 760px;
+  margin-bottom: 40px;
+}
+
+.section h2,
+.hero h1 {
+  font-family: var(--font-display);
+  color: var(--text-heading);
+}
+
+.section h2 {
+  font-size: clamp(1.7rem, 3.4vw, 2.4rem);
+  line-height: 1.2;
+  letter-spacing: -0.02em;
+  margin-bottom: 12px;
+}
+
+.section-subtitle {
+  color: var(--text-muted);
+  font-size: 1.05rem;
+}
+
+.section-note {
+  color: var(--text-muted);
+  margin-top: 18px;
+  max-width: 820px;
+}
+
+/* Hero */
+
+.hero {
+  max-width: var(--content-width);
+  margin: 0 auto;
+  padding: 96px 24px 72px;
+  text-align: center;
+}
+
+.hero-badge {
+  display: inline-flex;
+  flex-wrap: wrap;
+  justify-content: center;
+  align-items: center;
+  gap: 8px;
+  padding: 7px 16px;
+  border: 1px solid var(--border-subtle);
+  border-radius: var(--radius-pill);
+  background: var(--bg-card);
+  color: var(--text-muted);
+  font-size: 0.85rem;
+  font-weight: 600;
+  margin-bottom: 28px;
+}
+
+.hero-badge:hover {
+  color: var(--text-heading);
+  border-color: var(--border-hover);
+}
+
+.badge-dot {
+  width: 8px;
+  height: 8px;
+  border-radius: 50%;
+  background: var(--status-pass);
+}
+
+.badge-mono {
+  font-family: var(--font-mono);
+  color: var(--accent-cyan);
+}
+
+.hero h1 {
+  font-size: clamp(2.4rem, 6vw, 4.2rem);
+  line-height: 1.08;
+  letter-spacing: -0.03em;
+  margin-bottom: 20px;
+}
+
+.gradient-text {
+  background: linear-gradient(90deg, var(--accent-cyan), var(--accent-blue), var(--accent-purple));
+  -webkit-background-clip: text;
+  background-clip: text;
+  color: transparent;
+}
+
+.hero-subtitle {
+  max-width: 720px;
+  margin: 0 auto 24px;
+  color: var(--text-muted);
+  font-size: 1.15rem;
+}
+
+.hero-proof {
+  display: flex;
+  flex-wrap: wrap;
+  justify-content: center;
+  align-items: baseline;
+  gap: 10px;
+  margin-bottom: 32px;
+}
+
+.hero-proof-tag {
+  padding: 6px 14px;
+  border-radius: var(--radius-pill);
+  border: 1px solid var(--status-gate-border);
+  background: var(--status-gate-bg);
+  color: var(--status-gate);
+  font-family: var(--font-mono);
+  font-weight: 700;
+  font-size: 0.85rem;
+  letter-spacing: 0.03em;
+}
+
+.hero-proof-note {
+  color: var(--text-dim);
+  font-size: 0.9rem;
+}
+
+.hero-cta-row {
+  display: flex;
+  flex-wrap: wrap;
+  justify-content: center;
+  gap: 14px;
+  margin-bottom: 44px;
+}
+
+.btn-primary,
+.btn-secondary {
+  display: inline-flex;
+  align-items: center;
+  justify-content: center;
+  padding: 13px 26px;
+  border-radius: var(--radius-pill);
+  font-weight: 700;
+  font-size: 0.98rem;
+  border: 1px solid transparent;
+  cursor: pointer;
+  transition: background var(--transition-fast), border-color var(--transition-fast), color var(--transition-fast);
+}
+
+.btn-primary {
+  background: var(--cta-bg);
+  color: var(--cta-text);
+}
+
+.btn-primary:hover {
+  background: var(--cta-hover-bg);
+  border-color: var(--cta-hover-border);
+  color: var(--cta-text);
+}
+
+.btn-secondary {
+  background: transparent;
+  color: var(--text-main);
+  border-color: var(--border-default);
+}
+
+.btn-secondary:hover {
+  border-color: var(--border-hover);
+  color: var(--text-heading);
+}
+
+/* Terminal widget */
+
+.terminal-widget {
+  max-width: 760px;
+  margin: 0 auto 36px;
+  text-align: left;
+  border: 1px solid var(--border-default);
+  border-radius: var(--radius-lg);
+  background: var(--code-bg);
+  color: var(--code-text);
+  box-shadow: var(--shadow-lg);
+  overflow: hidden;
+}
+
+.install-section .terminal-widget {
+  margin-bottom: 24px;
+}
+
+.terminal-header {
+  display: flex;
+  align-items: center;
+  gap: 14px;
+  flex-wrap: wrap;
+  padding: 12px 16px;
+  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
+}
+
+.terminal-dots {
+  display: flex;
+  gap: 7px;
+}
+
+.terminal-dot {
+  width: 12px;
+  height: 12px;
+  border-radius: 50%;
+}
+
+.terminal-dot.red {
+  background: var(--accent-rose);
+}
+
+.terminal-dot.yellow {
+  background: var(--accent-amber);
+}
+
+.terminal-dot.green {
+  background: var(--accent-emerald);
+}
+
+.terminal-scope-tabs {
+  display: flex;
+  gap: 6px;
+  flex: 1;
+}
+
+.terminal-scope-tab {
+  padding: 6px 14px;
+  border-radius: var(--radius-pill);
+  border: 1px solid rgba(255, 255, 255, 0.16);
+  background: transparent;
+  color: #94a3b8;
+  font-family: var(--font-sans);
+  font-weight: 700;
+  font-size: 0.85rem;
+  cursor: pointer;
+  transition: background var(--transition-fast), color var(--transition-fast);
+}
+
+.terminal-scope-tab.active {
+  background: #f8fafc;
+  color: #090d16;
+  border-color: transparent;
+}
+
+.copy-btn {
+  padding: 7px 14px;
+  border-radius: var(--radius-pill);
+  border: 1px solid rgba(255, 255, 255, 0.16);
+  background: transparent;
+  color: inherit;
+  font-family: var(--font-sans);
+  font-weight: 700;
+  font-size: 0.83rem;
+  cursor: pointer;
+  transition: border-color var(--transition-fast), background var(--transition-fast);
+  white-space: nowrap;
+}
+
+.copy-btn:hover {
+  border-color: var(--accent-cyan);
+}
+
+.install-command-row .copy-btn,
+.skill-modal .copy-btn {
+  border-color: var(--border-default);
+  color: var(--text-main);
+}
+
+.terminal-body {
+  padding: 20px;
+}
+
+.terminal-cmd {
+  display: flex;
+  gap: 10px;
+  align-items: flex-start;
+  font-family: var(--font-mono);
+  font-size: 0.95rem;
+  overflow-x: auto;
+}
+
+.terminal-prompt {
+  color: var(--accent-emerald);
+  font-weight: 700;
+  flex-shrink: 0;
+}
+
+.terminal-note {
+  margin-top: 14px;
+  color: #94a3b8;
+  font-size: 0.88rem;
+}
+
+/* Metrics */
+
+.metrics-strip {
+  display: grid;
+  grid-template-columns: repeat(4, 1fr);
+  gap: 16px;
+  max-width: 920px;
+  margin: 0 auto;
+}
+
+.metric {
+  padding: 20px 14px;
+  border: 1px solid var(--border-subtle);
+  border-radius: var(--radius-lg);
+  background: var(--bg-card);
+}
+
+.metric-val {
+  font-family: var(--font-display);
+  font-size: 1.45rem;
+  font-weight: 800;
+  color: var(--accent-cyan);
+  margin-bottom: 4px;
+}
+
+.metric-label {
+  color: var(--text-muted);
+  font-size: 0.85rem;
+  line-height: 1.45;
+}
+
+/* Features */
+
+.features-grid {
+  display: grid;
+  grid-template-columns: repeat(3, 1fr);
+  gap: 18px;
+}
+
+.feature-card {
+  padding: 26px;
+  border: 1px solid var(--border-subtle);
+  border-radius: var(--radius-lg);
+  background: var(--bg-card);
+  transition: transform var(--transition-normal), border-color var(--transition-fast), background var(--transition-fast);
+}
+
+.feature-card:hover {
+  transform: translateY(-3px);
+  border-color: var(--border-hover);
+  background: var(--bg-card-hover);
+}
+
+.feature-glyph {
+  display: inline-flex;
+  align-items: center;
+  justify-content: center;
+  width: 44px;
+  height: 44px;
+  margin-bottom: 16px;
+  border-radius: var(--radius-md);
+  border: 1px solid var(--status-info-border);
+  background: var(--status-info-bg);
+  color: var(--accent-cyan);
+  font-family: var(--font-mono);
+  font-weight: 700;
+  font-size: 0.85rem;
+}
+
+.feature-card h3 {
+  font-family: var(--font-display);
+  color: var(--text-heading);
+  font-size: 1.12rem;
+  margin-bottom: 10px;
+}
+
+.feature-card p {
+  color: var(--text-muted);
+  font-size: 0.95rem;
+}
+
+/* How it works tabs and steps */
+
+.tabs-list {
+  display: flex;
+  flex-wrap: wrap;
+  gap: 8px;
+  margin-bottom: 28px;
+  border-bottom: 1px solid var(--border-subtle);
+  padding-bottom: 16px;
+}
+
+.tab-btn {
+  padding: 9px 18px;
+  border-radius: var(--radius-pill);
+  border: 1px solid var(--border-default);
+  background: transparent;
+  color: var(--text-muted);
+  font-family: var(--font-sans);
+  font-weight: 700;
+  font-size: 0.92rem;
+  cursor: pointer;
+  transition: background var(--transition-fast), color var(--transition-fast), border-color var(--transition-fast);
+}
+
+.tab-btn:hover {
+  color: var(--text-heading);
+  border-color: var(--border-hover);
+}
+
+.tab-btn.active {
+  background: var(--cta-bg);
+  color: var(--cta-text);
+  border-color: transparent;
+}
+
+.tab-panel[hidden] {
+  display: none;
+}
+
+.tab-panel h3 {
+  font-family: var(--font-display);
+  color: var(--text-heading);
+  font-size: 1.25rem;
+  margin-bottom: 10px;
+}
+
+.tab-panel > p {
+  color: var(--text-muted);
+  max-width: 820px;
+}
+
+.steps-list {
+  list-style: none;
+  counter-reset: step;
+  display: flex;
+  flex-direction: column;
+  gap: 14px;
+}
+
+.step-item {
+  display: flex;
+  gap: 18px;
+  padding: 22px;
+  border: 1px solid var(--border-subtle);
+  border-radius: var(--radius-lg);
+  background: var(--bg-card);
+}
+
+.step-number {
+  flex-shrink: 0;
+  display: inline-flex;
+  align-items: center;
+  justify-content: center;
+  width: 42px;
+  height: 42px;
+  border-radius: 50%;
+  border: 1px solid var(--status-info-border);
+  background: var(--status-info-bg);
+  color: var(--accent-cyan);
+  font-family: var(--font-mono);
+  font-weight: 700;
+  font-size: 1rem;
+}
+
+.step-body h3 {
+  font-size: 1.08rem;
+  margin-bottom: 8px;
+}
+
+.step-body p {
+  color: var(--text-muted);
+  font-size: 0.95rem;
+  margin-bottom: 10px;
+}
+
+.step-artifact {
+  display: inline-block;
+  padding: 4px 12px;
+  border-radius: var(--radius-pill);
+  border: 1px solid var(--status-gate-border);
+  background: var(--status-gate-bg);
+  color: var(--status-gate);
+  font-size: 0.8rem;
+  font-weight: 600;
+}
+
+/* Workflows */
+
+.workflows-grid {
+  display: grid;
+  grid-template-columns: repeat(2, 1fr);
+  gap: 18px;
+}
+
+.workflow-card {
+  padding: 26px;
+  border: 1px solid var(--border-subtle);
+  border-radius: var(--radius-lg);
+  background: var(--bg-card);
+  transition: border-color var(--transition-fast), background var(--transition-fast);
+}
+
+.workflow-card:hover {
+  border-color: var(--border-hover);
+  background: var(--bg-card-hover);
+}
+
+.workflow-card h3 {
+  font-family: var(--font-display);
+  color: var(--text-heading);
+  font-size: 1.15rem;
+  margin-bottom: 10px;
+}
+
+.workflow-card p {
+  color: var(--text-muted);
+  font-size: 0.95rem;
+  margin-bottom: 16px;
+}
+
+.workflow-tag {
+  display: inline-block;
+  padding: 4px 12px;
+  border-radius: var(--radius-pill);
+  border: 1px solid var(--status-pass-border);
+  background: var(--status-pass-bg);
+  color: var(--status-pass);
+  font-family: var(--font-mono);
+  font-size: 0.78rem;
+  font-weight: 700;
+}
+
+/* Catalog */
+
+.catalog-header-wrap {
+  display: flex;
+  flex-wrap: wrap;
+  justify-content: space-between;
+  align-items: flex-end;
+  gap: 16px;
+  margin-bottom: 28px;
+}
+
+.catalog-stats {
+  padding: 10px 18px;
+  border: 1px solid var(--border-subtle);
+  border-radius: var(--radius-pill);
+  background: var(--bg-card);
+  color: var(--text-muted);
+  font-weight: 600;
+  font-size: 0.9rem;
+  white-space: nowrap;
+}
+
+.catalog-counter strong {
+  color: var(--accent-cyan);
+  font-family: var(--font-mono);
+}
+
+.catalog-controls {
+  display: flex;
+  flex-direction: column;
+  gap: 16px;
+  margin-bottom: 28px;
+}
+
+.search-box {
+  position: relative;
+  max-width: 560px;
+}
+
+.search-icon {
+  position: absolute;
+  left: 14px;
+  top: 50%;
+  transform: translateY(-50%);
+  color: var(--text-dim);
+  pointer-events: none;
+}
+
+#skill-search {
+  width: 100%;
+  padding: 13px 16px 13px 44px;
+  border-radius: var(--radius-pill);
+  border: 1px solid var(--border-default);
+  background: var(--bg-input);
+  color: var(--text-main);
+  font-family: var(--font-sans);
+  font-size: 0.95rem;
+}
+
+#skill-search:focus {
+  border-color: var(--border-focus);
+  outline: none;
+}
+
+.filter-pills {
+  display: flex;
+  flex-wrap: wrap;
+  gap: 8px;
+}
+
+.filter-pill {
+  padding: 8px 16px;
+  border-radius: var(--radius-pill);
+  border: 1px solid var(--border-default);
+  background: transparent;
+  color: var(--text-muted);
+  font-family: var(--font-sans);
+  font-weight: 700;
+  font-size: 0.86rem;
+  cursor: pointer;
+  transition: background var(--transition-fast), color var(--transition-fast), border-color var(--transition-fast);
+}
+
+.filter-pill:hover {
+  color: var(--text-heading);
+  border-color: var(--border-hover);
+}
+
+.filter-pill.active {
+  background: var(--cta-bg);
+  color: var(--cta-text);
+  border-color: transparent;
+}
+
+.skill-grid {
+  display: grid;
+  grid-template-columns: repeat(3, 1fr);
+  gap: 18px;
+}
+
+.skill-card {
+  display: flex;
+  flex-direction: column;
+  padding: 24px;
+  border: 1px solid var(--border-subtle);
+  border-radius: var(--radius-lg);
+  background: var(--bg-card);
+  transition: border-color var(--transition-fast), background var(--transition-fast);
+}
+
+.skill-card:hover {
+  border-color: var(--border-hover);
+  background: var(--bg-card-hover);
+}
+
+.skill-card[hidden] {
+  display: none;
+}
+
+.skill-card-top {
+  display: flex;
+  align-items: flex-start;
+  justify-content: space-between;
+  gap: 12px;
+  margin-bottom: 12px;
+}
+
+.skill-name {
+  font-family: var(--font-display);
+  color: var(--text-heading);
+  font-size: 1.05rem;
+  word-break: break-word;
+}
+
+.group-badge {
+  flex-shrink: 0;
+  padding: 4px 11px;
+  border-radius: var(--radius-pill);
+  border: 1px solid var(--status-info-border);
+  background: var(--status-info-bg);
+  color: var(--accent-cyan);
+  font-size: 0.74rem;
+  font-weight: 700;
+  white-space: nowrap;
+}
+
+.skill-desc {
+  color: var(--text-muted);
+  font-size: 0.92rem;
+  margin-bottom: 16px;
+  flex: 1;
+}
+
+.invocation-chips {
+  display: flex;
+  flex-wrap: wrap;
+  gap: 6px;
+  margin-bottom: 18px;
+}
+
+.invocation-chip {
+  padding: 3px 10px;
+  border-radius: var(--radius-pill);
+  background: var(--bg-elevated);
+  border: 1px solid var(--border-subtle);
+  color: var(--text-muted);
+  font-family: var(--font-mono);
+  font-size: 0.74rem;
+}
+
+.view-skill-btn {
+  align-self: flex-start;
+  padding: 9px 18px;
+  border-radius: var(--radius-pill);
+  border: 1px solid var(--border-default);
+  background: transparent;
+  color: var(--text-main);
+  font-family: var(--font-sans);
+  font-weight: 700;
+  font-size: 0.88rem;
+  cursor: pointer;
+  transition: border-color var(--transition-fast), color var(--transition-fast);
+}
+
+.view-skill-btn:hover {
+  border-color: var(--border-hover);
+  color: var(--accent-cyan);
+}
+
+.catalog-placeholder {
+  color: var(--text-dim);
+}
+
+.no-results {
+  text-align: center;
+  padding: 48px 20px;
+  border: 1px dashed var(--border-default);
+  border-radius: var(--radius-lg);
+  color: var(--text-muted);
+}
+
+.no-results h3 {
+  color: var(--text-heading);
+  font-family: var(--font-display);
+  margin-bottom: 8px;
+}
+
+/* Install */
+
+.install-commands {
+  display: flex;
+  flex-direction: column;
+  gap: 10px;
+  max-width: 920px;
+}
+
+.install-command-row {
+  display: flex;
+  flex-wrap: wrap;
+  align-items: center;
+  gap: 12px;
+  padding: 14px 18px;
+  border: 1px solid var(--border-subtle);
+  border-radius: var(--radius-md);
+  background: var(--bg-card);
+}
+
+.install-command-label {
+  min-width: 170px;
+  color: var(--text-dim);
+  font-size: 0.82rem;
+  font-weight: 700;
+  text-transform: uppercase;
+  letter-spacing: 0.05em;
+}
+
+.install-command-row code {
+  flex: 1;
+  min-width: 220px;
+  color: var(--text-main);
+  font-size: 0.88rem;
+  overflow-x: auto;
+}
+
+/* FAQ */
+
+.faq-list {
+  display: flex;
+  flex-direction: column;
+  gap: 12px;
+  max-width: 860px;
+}
+
+.faq-item {
+  border: 1px solid var(--border-subtle);
+  border-radius: var(--radius-md);
+  background: var(--bg-card);
+  padding: 4px 22px;
+}
+
+.faq-item summary {
+  padding: 16px 0;
+  cursor: pointer;
+  font-family: var(--font-display);
+  font-weight: 700;
+  color: var(--text-heading);
+  list-style-position: inside;
+}
+
+.faq-item p {
+  color: var(--text-muted);
+  padding-bottom: 18px;
+  font-size: 0.95rem;
+}
+
+.contribute-block {
+  max-width: 860px;
+  margin-top: 44px;
+  padding: 26px;
+  border: 1px solid var(--border-subtle);
+  border-radius: var(--radius-lg);
+  background: var(--bg-card);
+}
+
+.contribute-block h3 {
+  font-family: var(--font-display);
+  color: var(--text-heading);
+  margin-bottom: 10px;
+}
+
+.contribute-block p {
+  color: var(--text-muted);
+  font-size: 0.95rem;
+}
+
+/* Footer */
+
+.site-footer {
+  border-top: 1px solid var(--border-subtle);
+  background: var(--bg-canvas);
+}
+
+.footer-inner {
+  max-width: var(--content-width);
+  margin: 0 auto;
+  padding: 44px 24px;
+  display: flex;
+  flex-wrap: wrap;
+  align-items: flex-start;
+  justify-content: space-between;
+  gap: 24px;
+}
+
+.footer-brand {
+  display: flex;
+  gap: 14px;
+  align-items: center;
+}
+
+.footer-name {
+  font-family: var(--font-display);
+  font-weight: 800;
+  color: var(--text-heading);
+}
+
+.footer-version-line {
+  color: var(--text-muted);
+  font-family: var(--font-mono);
+  font-size: 0.85rem;
+}
+
+#site-version {
+  color: var(--accent-cyan);
+  font-weight: 700;
+}
+
+.footer-links {
+  display: flex;
+  flex-wrap: wrap;
+  gap: 18px;
+}
+
+.footer-links a {
+  color: var(--text-muted);
+  font-weight: 600;
+  font-size: 0.92rem;
+}
+
+.footer-links a:hover {
+  color: var(--text-heading);
+}
+
+.footer-note {
+  width: 100%;
+  color: var(--text-dim);
+  font-size: 0.85rem;
+}
+
+/* Skill modal */
+
+.skill-modal {
+  width: min(880px, calc(100vw - 32px));
+  max-height: calc(100vh - 48px);
+  margin: auto;
+  border: 1px solid var(--border-default);
+  border-radius: var(--radius-lg);
+  background: var(--bg-card);
+  color: var(--text-main);
+  box-shadow: var(--shadow-lg);
+  padding: 0;
+}
+
+.skill-modal::backdrop {
+  background: rgba(3, 6, 12, 0.72);
+}
+
+.skill-modal-header {
+  display: flex;
+  align-items: center;
+  justify-content: space-between;
+  gap: 16px;
+  padding: 18px 22px;
+  border-bottom: 1px solid var(--border-subtle);
+}
+
+.skill-modal-header h2 {
+  font-family: var(--font-display);
+  color: var(--text-heading);
+  font-size: 1.25rem;
+}
+
+.skill-modal-close {
+  width: 38px;
+  height: 38px;
+  border-radius: var(--radius-sm);
+  border: 1px solid var(--border-subtle);
+  background: var(--bg-elevated);
+  color: var(--text-main);
+  font-size: 1.25rem;
+  cursor: pointer;
+  flex-shrink: 0;
+}
+
+.skill-modal-body {
+  margin: 18px 22px;
+  padding: 18px;
+  max-height: 52vh;
+  overflow: auto;
+  border-radius: var(--radius-md);
+  background: var(--code-bg);
+  color: var(--code-text);
+  font-size: 0.82rem;
+  line-height: 1.55;
+  white-space: pre-wrap;
+  word-break: break-word;
+}
+
+.skill-modal-actions {
+  display: flex;
+  flex-wrap: wrap;
+  gap: 12px;
+  align-items: center;
+  padding: 0 22px 22px;
+}
+
+/* Responsive breakpoints */
+
+@media (max-width: 1280px) {
+  .dot-nav {
+    right: 14px;
+  }
+}
+
+@media (max-width: 1100px) {
+  .dot-nav {
+    display: none;
+  }
+
+  .features-grid,
+  .skill-grid {
+    grid-template-columns: repeat(2, 1fr);
+  }
+
+  .metrics-strip {
+    grid-template-columns: repeat(2, 1fr);
+  }
+}
+
+@media (max-width: 900px) {
+  .nav-links {
+    display: none;
+  }
+
+  .section,
+  .hero {
+    padding-left: 20px;
+    padding-right: 20px;
+  }
+}
+
+@media (max-width: 768px) {
+  .section {
+    padding-top: 64px;
+    padding-bottom: 64px;
+  }
+
+  .hero {
+    padding-top: 56px;
+    padding-bottom: 48px;
+  }
+
+  .workflows-grid {
+    grid-template-columns: 1fr;
+  }
+
+  .step-item {
+    flex-direction: column;
+    gap: 12px;
+  }
+
+  .brand-text {
+    display: none;
+  }
+
+  .install-command-label {
+    min-width: 0;
+    width: 100%;
+  }
+}
+
+@media (max-width: 480px) {
+  .features-grid,
+  .skill-grid,
+  .metrics-strip {
+    grid-template-columns: 1fr;
+  }
+
+  .hero h1 {
+    font-size: 2.1rem;
+  }
+
+  .nav-inner {
+    padding: 0 14px;
+    gap: 12px;
+  }
+
+  .star-btn .star-text {
+    display: none;
+  }
+
+  .terminal-header {
+    gap: 10px;
+  }
+
+  .terminal-scope-tab {
+    padding: 6px 11px;
+  }
+
+  .footer-inner {
+    flex-direction: column;
+  }
+}
+
+@media (prefers-reduced-motion: reduce) {
+  html {
+    scroll-behavior: auto;
+  }
+
+  *,
+  *::before,
+  *::after {
+    transition-duration: 0.01ms !important;
+    animation-duration: 0.01ms !important;
+  }
+}
diff --git a/docs/assets/js/site.js b/docs/assets/js/site.js
new file mode 100644
index 0000000..8372a9b
--- /dev/null
+++ b/docs/assets/js/site.js
@@ -0,0 +1,292 @@
+'use strict';
+
+(function () {
+  // Theme: stored preference wins; first visit follows prefers-color-scheme.
+  var themeToggle = document.getElementById('theme-toggle');
+  var themeToggleEl = themeToggle;
+
+  function storedTheme() {
+    try {
+      var value = localStorage.getItem('theme');
+      return value === 'light' || value === 'dark' ? value : null;
+    } catch (err) {
+      return null;
+    }
+  }
+
+  function persistTheme(theme) {
+    try {
+      localStorage.setItem('theme', theme);
+    } catch (err) {
+      // Storage unavailable (private mode, file protocol); theme still applies.
+    }
+  }
+
+  function applyTheme(theme) {
+    document.documentElement.setAttribute('data-theme', theme);
+  }
+
+  function initialTheme() {
+    var stored = storedTheme();
+    if (stored) return stored;
+    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
+  }
+
+  function toggleTheme() {
+    var current = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
+    var next = current === 'light' ? 'dark' : 'light';
+    applyTheme(next);
+    persistTheme(next);
+  }
+
+  applyTheme(initialTheme());
+  if (themeToggleEl) themeToggleEl.addEventListener('click', toggleTheme);
+
+  // Copy buttons: explicit data-copy-text wins, then the scoped terminal command.
+  function copyText(text, button) {
+    function done() {
+      if (!button) return;
+      var original = button.getAttribute('data-copy-label');
+      if (!original) {
+        original = button.textContent.trim();
+        button.setAttribute('data-copy-label', original);
+      }
+      button.textContent = 'Copied';
+      window.setTimeout(function () {
+        button.textContent = original;
+      }, 1600);
+    }
+    if (navigator.clipboard && navigator.clipboard.writeText) {
+      navigator.clipboard.writeText(text).then(done, function () {
+        fallbackCopy(text);
+        done();
+      });
+    } else {
+      fallbackCopy(text);
+      done();
+    }
+  }
+
+  function fallbackCopy(text) {
+    var area = document.createElement('textarea');
+    area.value = text;
+    area.setAttribute('readonly', '');
+    area.style.position = 'absolute';
+    area.style.left = '-9999px';
+    document.body.appendChild(area);
+    area.select();
+    try {
+      document.execCommand('copy');
+    } catch (err) {
+      // Clipboard unavailable; nothing else to do.
+    }
+    document.body.removeChild(area);
+  }
+
+  document.querySelectorAll('[data-copy]').forEach(function (button) {
+    button.addEventListener('click', function () {
+      var explicit = button.getAttribute('data-copy-text');
+      if (explicit) {
+        copyText(explicit, button);
+        return;
+      }
+      var widget = button.closest('[data-terminal]');
+      var command = widget ? widget.querySelector('[data-scope-command]') : null;
+      if (command) copyText(command.textContent.trim(), button);
+    });
+  });
+
+  // Install scope tabs (Project / Global), scoped per terminal widget.
+  document.querySelectorAll('[data-scope-tabs]').forEach(function (tabs) {
+    var widget = tabs.closest('[data-terminal]');
+    var command = widget ? widget.querySelector('[data-scope-command]') : null;
+    tabs.querySelectorAll('[data-scope]').forEach(function (tab) {
+      tab.addEventListener('click', function () {
+        tabs.querySelectorAll('[data-scope]').forEach(function (item) {
+          var active = item === tab;
+          item.classList.toggle('active', active);
+          item.setAttribute('aria-selected', active ? 'true' : 'false');
+        });
+        if (command) {
+          var value = tab.getAttribute('data-scope') === 'global'
+            ? command.getAttribute('data-global')
+            : command.getAttribute('data-project');
+          if (value) command.textContent = value;
+        }
+      });
+    });
+  });
+
+  // How-it-works tabs (single run / batch / second-pass / sandbox).
+  document.querySelectorAll('[data-tabs]').forEach(function (container) {
+    var tabs = container.querySelectorAll('[data-tab]');
+    tabs.forEach(function (tab) {
+      tab.addEventListener('click', function () {
+        var target = tab.getAttribute('data-tab');
+        tabs.forEach(function (item) {
+          var active = item === tab;
+          item.classList.toggle('active', active);
+          item.setAttribute('aria-selected', active ? 'true' : 'false');
+        });
+        container.querySelectorAll('[data-tab-panel]').forEach(function (panel) {
+          var active = panel.getAttribute('data-tab-panel') === target;
+          panel.classList.toggle('active', active);
+          if (active) {
+            panel.removeAttribute('hidden');
+          } else {
+            panel.setAttribute('hidden', '');
+          }
+        });
+      });
+    });
+  });
+
+  // Catalog search and group filter pills.
+  var searchInput = document.getElementById('skill-search');
+  var pills = document.querySelectorAll('#filter-pills .filter-pill');
+  var activeFilter = 'all';
+
+  function applyCatalogFilter() {
+    var query = searchInput ? searchInput.value.trim().toLowerCase() : '';
+    var visible = 0;
+    document.querySelectorAll('.skill-card').forEach(function (card) {
+      var matchesGroup = activeFilter === 'all' || card.getAttribute('data-group') === activeFilter;
+      var matchesQuery = !query || card.textContent.toLowerCase().indexOf(query) !== -1;
+      var show = matchesGroup && matchesQuery;
+      card.toggleAttribute('hidden', !show);
+      if (show) visible++;
+    });
+    var counter = document.getElementById('visible-skills-count');
+    if (counter) counter.textContent = String(visible);
+    var noResults = document.getElementById('no-results');
+    if (noResults) noResults.toggleAttribute('hidden', visible !== 0);
+  }
+
+  if (searchInput) searchInput.addEventListener('input', applyCatalogFilter);
+  pills.forEach(function (pill) {
+    pill.addEventListener('click', function () {
+      pills.forEach(function (item) { item.classList.remove('active'); });
+      pill.classList.add('active');
+      activeFilter = pill.getAttribute('data-filter') || 'all';
+      applyCatalogFilter();
+    });
+  });
+
+  // Skill modal: full text comes from the build-time embedded data island.
+  var modal = document.getElementById('skill-modal');
+  var modalTitle = document.getElementById('skill-modal-title');
+  var modalBody = document.getElementById('skill-modal-body');
+  var modalClose = document.getElementById('skill-modal-close');
+  var modalCopy = document.getElementById('skill-modal-copy');
+  var modalGithub = document.getElementById('skill-modal-github');
+  var skillsData = {};
+  var modalSkill = null;
+  var lastInvokingButton = null;
+  var previousBodyOverflow = null;
+
+  function lockBodyScroll() {
+    if (previousBodyOverflow !== null || !document.body) return;
+    previousBodyOverflow = document.body.style.overflow;
+    document.body.style.overflow = 'hidden';
+  }
+
+  function restoreAfterModalClose() {
+    if (previousBodyOverflow !== null && document.body) {
+      document.body.style.overflow = previousBodyOverflow;
+    }
+    previousBodyOverflow = null;
+    if (lastInvokingButton) {
+      var button = lastInvokingButton;
+      lastInvokingButton = null;
+      button.focus();
+    }
+  }
+
+  try {
+    var island = document.getElementById('skills-data');
+    if (island) skillsData = JSON.parse(island.textContent || '{}');
+  } catch (err) {
+    skillsData = {};
+  }
+
+  function openSkillModal(name, button) {
+    if (!modal || !modalTitle || !modalBody) return;
+    modalSkill = name;
+    lastInvokingButton = button || null;
+    modalTitle.textContent = name;
+    modalBody.textContent = typeof skillsData[name] === 'string' ? skillsData[name] : '';
+    if (modalGithub) {
+      modalGithub.href = 'https://github.com/jpolvora/spec-driven-workflow/blob/master/skills/' + encodeURIComponent(name) + '/SKILL.md';
+    }
+    lockBodyScroll();
+    if (typeof modal.showModal === 'function') {
+      if (!modal.open) modal.showModal();
+    } else {
+      modal.setAttribute('open', '');
+    }
+    if (modalClose) modalClose.focus();
+  }
+
+  function closeSkillModal() {
+    if (!modal) return;
+    if (typeof modal.close === 'function' && modal.open) {
+      modal.close();
+    } else {
+      modal.removeAttribute('open');
+    }
+    restoreAfterModalClose();
+  }
+
+  document.querySelectorAll('.view-skill-btn').forEach(function (button) {
+    button.addEventListener('click', function () {
+      openSkillModal(button.getAttribute('data-skill') || '', button);
+    });
+  });
+
+  if (modalClose) modalClose.addEventListener('click', closeSkillModal);
+  if (modal) {
+    modal.addEventListener('click', function (event) {
+      if (event.target === modal) closeSkillModal();
+    });
+    modal.addEventListener('keydown', function (event) {
+      if (event.key === 'Escape') closeSkillModal();
+    });
+    // Native Escape closes a modal dialog without our close handler running;
+    // the close event still fires, so restore scroll lock and focus there too.
+    modal.addEventListener('close', restoreAfterModalClose);
+  }
+  if (modalCopy) {
+    modalCopy.addEventListener('click', function () {
+      if (modalSkill && typeof skillsData[modalSkill] === 'string') {
+        copyText(skillsData[modalSkill], modalCopy);
+      }
+    });
+  }
+
+  // Scroll progress bar and dot-nav scrollspy.
+  var progress = document.getElementById('scroll-progress');
+  var dotItems = document.querySelectorAll('.dot-nav-item[data-section]');
+
+  function onScroll() {
+    var max = document.documentElement.scrollHeight - window.innerHeight;
+    var ratio = max > 0 ? (window.scrollY / max) * 100 : 0;
+    if (progress) progress.style.width = ratio + '%';
+  }
+  window.addEventListener('scroll', onScroll, { passive: true });
+  onScroll();
+
+  if ('IntersectionObserver' in window && dotItems.length) {
+    var observer = new IntersectionObserver(function (entries) {
+      entries.forEach(function (entry) {
+        if (!entry.isIntersecting) return;
+        dotItems.forEach(function (item) {
+          item.classList.toggle('active', item.getAttribute('data-section') === entry.target.id);
+        });
+      });
+    }, { rootMargin: '-40% 0px -55% 0px' });
+    dotItems.forEach(function (item) {
+      var section = document.getElementById(item.getAttribute('data-section'));
+      if (section) observer.observe(section);
+    });
+  }
+})();
diff --git a/docs/index.html b/docs/index.html
new file mode 100644
index 0000000..1e45cbb
--- /dev/null
+++ b/docs/index.html
@@ -0,0 +1,739 @@
+<!DOCTYPE html>
+<html lang="en-US" data-theme="dark">
+<head>
+  <meta charset="UTF-8">
+  <meta name="viewport" content="width=device-width, initial-scale=1.0">
+  <title>Spec-Driven Workflow — Spec in. Verified PR out.</title>
+  <meta name="description" content="Spec-Driven Workflow (SDW): a written specification goes through an 8-step pipeline of named gates and comes out as a verified, reviewed pull request. 15 skills, configurable conformance gate (default 8/10), zero runtime dependencies, GitHub or Azure DevOps.">
+  <link rel="canonical" href="https://jpolvora.github.io/spec-driven-workflow/">
+  <meta name="robots" content="index, follow">
+  <meta name="author" content="Jone Polvora">
+  <meta property="og:type" content="website">
+  <meta property="og:locale" content="en_US">
+  <meta property="og:url" content="https://jpolvora.github.io/spec-driven-workflow/">
+  <meta property="og:site_name" content="Spec-Driven Workflow">
+  <meta property="og:title" content="Spec-Driven Workflow — Spec in. Verified PR out.">
+  <meta property="og:description" content="A written specification goes through an 8-step pipeline of named gates and comes out as a verified, reviewed pull request. 15 skills, default conformance gate 8/10, zero runtime dependencies.">
+  <meta name="twitter:card" content="summary">
+  <meta name="twitter:title" content="Spec-Driven Workflow — Spec in. Verified PR out.">
+  <meta name="twitter:description" content="8-step pipeline, 15 skills, configurable conformance gate (default 8/10), zero runtime dependencies, GitHub or Azure DevOps through one provider contract.">
+  <link rel="preconnect" href="https://fonts.googleapis.com">
+  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
+  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet">
+  <link rel="stylesheet" href="assets/css/style.css">
+  <link rel="alternate" type="text/plain" href="https://jpolvora.github.io/spec-driven-workflow/llms.txt" title="LLM-readable project summary">
+  <script type="application/ld+json">
+  {
+    "@context": "https://schema.org",
+    "@type": "SoftwareApplication",
+    "name": "Spec-Driven Workflow",
+    "applicationCategory": "DeveloperApplication",
+    "operatingSystem": "Windows, macOS, Linux",
+    "url": "https://jpolvora.github.io/spec-driven-workflow/",
+    "codeRepository": "https://github.com/jpolvora/spec-driven-workflow",
+    "description": "Deterministic framework for spec-driven development with AI coding agents: a written specification goes through an 8-step pipeline and only named gates decide whether work advances. 15 skills, default conformance gate 8/10, zero runtime dependencies, GitHub or Azure DevOps through one provider contract.",
+    "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" }
+  }
+  </script>
+  <script type="application/ld+json">
+  {
+    "@context": "https://schema.org",
+    "@type": "FAQPage",
+    "mainEntity": [
+      {
+        "@type": "Question",
+        "name": "What is Spec-Driven Workflow?",
+        "acceptedAnswer": {
+          "@type": "Answer",
+          "text": "SDW is a deterministic framework for spec-driven development with AI coding agents. A written specification goes through an 8-step pipeline (plan, implement with evidence, scored verification, code review, PR shipping) and only named gates decide whether work advances."
+        }
+      },
+      {
+        "@type": "Question",
+        "name": "How many skills does SDW ship, and what is the conformance gate?",
+        "acceptedAnswer": {
+          "@type": "Answer",
+          "text": "SDW ships 15 sdw-* skills. Each acceptance criterion is scored for conformance; below the configured minimum (default 8/10) the work loops back for rework, and a missing or malformed verdict fails closed."
+        }
+      },
+      {
+        "@type": "Question",
+        "name": "Which source control systems does SDW support?",
+        "acceptedAnswer": {
+          "@type": "Answer",
+          "text": "GitHub or Azure DevOps through one provider contract, or none for local-only work. SDW has zero runtime dependencies and uses the Node.js 22 standard library only."
+        }
+      }
+    ]
+  }
+  </script>
+</head>
+<body>
+
+<a class="skip-link" href="#content">Skip to content</a>
+
+<div class="scroll-progress-bar" id="scroll-progress" aria-hidden="true"></div>
+
+<aside class="dot-nav" aria-label="Section navigation">
+  <a href="#features" class="dot-nav-item" data-section="features"><span class="tooltip">Features</span></a>
+  <a href="#how-it-works" class="dot-nav-item" data-section="how-it-works"><span class="tooltip">How It Works</span></a>
+  <a href="#workflows" class="dot-nav-item" data-section="workflows"><span class="tooltip">Workflows</span></a>
+  <a href="#catalog" class="dot-nav-item" data-section="catalog"><span class="tooltip">Skills Catalog</span></a>
+  <a href="#install" class="dot-nav-item" data-section="install"><span class="tooltip">Install</span></a>
+  <a href="#faq" class="dot-nav-item" data-section="faq"><span class="tooltip">FAQ</span></a>
+</aside>
+
+<header id="site-header" class="site-header">
+  <div class="nav-inner">
+    <a href="#hero" class="brand">
+      <span class="brand-icon" aria-hidden="true">SDW</span>
+      <span class="brand-text">Spec-Driven Workflow</span>
+    </a>
+    <nav class="nav-links" aria-label="Primary">
+      <a href="#features">Features</a>
+      <a href="#how-it-works">How It Works</a>
+      <a href="#workflows">Workflows</a>
+      <a href="#catalog">Skills</a>
+      <a href="#install">Install</a>
+      <a href="#faq">FAQ</a>
+    </nav>
+    <div class="nav-right">
+      <button type="button" id="theme-toggle" class="theme-toggle-btn" aria-label="Toggle theme" title="Toggle dark/light theme">
+        <svg class="sun-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>
+        <svg class="moon-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
+      </button>
+      <a href="#install" class="nav-install-btn">Install</a>
+      <a href="https://github.com/jpolvora/spec-driven-workflow" class="star-btn" target="_blank" rel="noopener" title="Star on GitHub" aria-label="Star Spec-Driven Workflow on GitHub">
+        <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z"></path></svg>
+        <span class="star-text">Star</span>
+      </a>
+    </div>
+  </div>
+</header>
+
+<main id="content" tabindex="-1">
+
+  <section id="hero" class="hero" aria-labelledby="hero-title">
+    <a href="#features" class="hero-badge">
+      <span class="badge-dot" aria-hidden="true"></span>
+      <span>Deterministic spec-driven development</span>
+      <span class="badge-sep" aria-hidden="true">&bull;</span>
+      <span class="badge-mono">15 skills &middot; 8-step pipeline</span>
+    </a>
+    <h1 id="hero-title">Spec in. <span class="gradient-text">Verified PR out.</span></h1>
+    <p class="hero-subtitle">SDW turns a written specification into a verified, reviewed pull request through named gates on any coding agent. No prompt soup, no skipped verification, no &ldquo;done&rdquo; claims without evidence.</p>
+    <div class="hero-proof">
+      <span class="hero-proof-tag">Conformance gate &ge; 8/10 by default</span>
+      <span class="hero-proof-note">configurable in <code>.sdw/config.json</code>; below the minimum, work loops back for rework</span>
+    </div>
+    <div class="hero-cta-row">
+      <a href="#install" class="btn-primary">Install with npx</a>
+      <a href="#how-it-works" class="btn-secondary">Explore the pipeline &rarr;</a>
+    </div>
+
+    <div class="terminal-widget" data-terminal>
+      <div class="terminal-header">
+        <div class="terminal-dots" aria-hidden="true">
+          <span class="terminal-dot red"></span>
+          <span class="terminal-dot yellow"></span>
+          <span class="terminal-dot green"></span>
+        </div>
+        <div class="terminal-scope-tabs" data-scope-tabs role="tablist" aria-label="Install scope">
+          <button type="button" class="terminal-scope-tab active" data-scope="project" role="tab" aria-selected="true">Project</button>
+          <button type="button" class="terminal-scope-tab" data-scope="global" role="tab" aria-selected="false">Global</button>
+        </div>
+        <button type="button" class="copy-btn" data-copy aria-label="Copy install command">Copy</button>
+      </div>
+      <div class="terminal-body">
+        <div class="terminal-cmd">
+          <span class="terminal-prompt" aria-hidden="true">$</span>
+          <code id="hero-scope-command" data-scope-command data-project="npx skills add jpolvora/spec-driven-workflow --all" data-global="npx skills add jpolvora/spec-driven-workflow -g --all">npx skills add jpolvora/spec-driven-workflow --all</code>
+        </div>
+        <p class="terminal-note">Project scope installs into <code>./.agents/skills/</code>; Global scope installs once into <code>$HOME/.agents/skills/</code>. Requires Node.js 22.20 or later.</p>
+      </div>
+    </div>
+
+    <div class="metrics-strip" aria-label="Headline statistics">
+      <div class="metric">
+        <div class="metric-val">8-step</div>
+        <div class="metric-label">pipeline, spec to converged PR</div>
+      </div>
+      <div class="metric">
+        <div class="metric-val">15 skills</div>
+        <div class="metric-label"><code>sdw-*</code> skills, installable with <code>npx skills</code></div>
+      </div>
+      <div class="metric">
+        <div class="metric-val">8/10</div>
+        <div class="metric-label">default conformance gate, configurable</div>
+      </div>
+      <div class="metric">
+        <div class="metric-val">Zero runtime</div>
+        <div class="metric-label">zero runtime dependencies; Node.js 22 stdlib only</div>
+      </div>
+    </div>
+  </section>
+
+  <section id="features" class="section features-section" aria-labelledby="features-title">
+    <div class="section-header">
+      <h2 id="features-title">Why teams switch to SDW</h2>
+      <p class="section-subtitle">Every claim below traces to FEATURES.md and README.md. No capability is promised that neither document states.</p>
+    </div>
+    <div class="features-grid">
+      <article class="feature-card">
+        <span class="feature-glyph" aria-hidden="true">SC</span>
+        <h3>The spec is the contract</h3>
+        <p>Requirements become EARS acceptance criteria in a versioned spec file, so implementation, scoring, and review all trace back to one contract instead of chat history.</p>
+      </article>
+      <article class="feature-card">
+        <span class="feature-glyph" aria-hidden="true">FC</span>
+        <h3>Fail-closed gates</h3>
+        <p>Build/test verification, a per-criterion conformance score, a secrets leak scan, and review-thread convergence must pass before delivery. A missing or malformed verdict stops the pipeline instead of approving weak work.</p>
+      </article>
+      <article class="feature-card">
+        <span class="feature-glyph" aria-hidden="true">EV</span>
+        <h3>Evidence, not claims</h3>
+        <p>Each task finishes with schema-validated evidence corroborated against a hash baseline captured at dispatch, so inherited or unrelated edits never count as done.</p>
+      </article>
+      <article class="feature-card">
+        <span class="feature-glyph" aria-hidden="true">LC</span>
+        <h3>Lean context, room to think</h3>
+        <p>Tier 1 skill entrypoints stay at or under ~120 lines (<code>sdw-rules</code> at or under 80) with progressive disclosure, keeping the context window for your actual project code.</p>
+      </article>
+      <article class="feature-card">
+        <span class="feature-glyph" aria-hidden="true">AU</span>
+        <h3>Auditable runs</h3>
+        <p>Steps persist human-readable artifacts (refinement, DAG plan, scoring, review) under <code>.sdw/state/</code>, and an interrupted run can be inspected and resumed.</p>
+      </article>
+      <article class="feature-card">
+        <span class="feature-glyph" aria-hidden="true">BQ</span>
+        <h3>Point it at a batch queue</h3>
+        <p><code>sdw-batch</code> runs several specifications back to back in a batch queue, each as its own single-spec <code>sdw-run</code>; <code>sdw-retro</code> reports friction signals after a run without changing code.</p>
+      </article>
+    </div>
+  </section>
+
+  <section id="how-it-works" class="section how-section" aria-labelledby="how-title">
+    <div class="section-header">
+      <h2 id="how-title">How it works: the 8-step <code>sdw-run</code> pipeline</h2>
+      <p class="section-subtitle">One specification, eight named steps. Each step hands a persisted artifact to the next, and only named gates decide whether work advances.</p>
+    </div>
+
+    <div class="how-tabs" data-tabs>
+      <div class="tabs-list" role="tablist" aria-label="Workflow views">
+        <button type="button" class="tab-btn active" data-tab="single" role="tab" id="tab-single" aria-selected="true" aria-controls="how-panel-single">Single run</button>
+        <button type="button" class="tab-btn" data-tab="batch" role="tab" id="tab-batch" aria-selected="false" aria-controls="how-panel-batch">Batch</button>
+        <button type="button" class="tab-btn" data-tab="second-pass" role="tab" id="tab-second-pass" aria-selected="false" aria-controls="how-panel-second-pass">Second-pass</button>
+        <button type="button" class="tab-btn" data-tab="sandbox" role="tab" id="tab-sandbox" aria-selected="false" aria-controls="how-panel-sandbox">Sandbox</button>
+      </div>
+
+      <div class="tab-panel active" data-tab-panel="single" id="how-panel-single" role="tabpanel" aria-labelledby="tab-single">
+        <ol class="steps-list">
+          <li class="step-item">
+            <span class="step-number" aria-hidden="true">1</span>
+            <div class="step-body">
+              <h3>Spec Ingestion &amp; Agentic Derivation</h3>
+              <p>A human spec or tracker issue becomes an agent-ready specification. Skipped automatically when the input is already formatted for agentic execution.</p>
+              <span class="step-artifact">Handoff: agent-ready specification</span>
+            </div>
+          </li>
+          <li class="step-item">
+            <span class="step-number" aria-hidden="true">2</span>
+            <div class="step-body">
+              <h3>Refinement Round (Grilling + Technical Planning)</h3>
+              <p>Decision gaps are grilled and resolved against project context, and a technical blueprint (<code>targetFiles</code>, <code>architecturalApproach</code>, <code>testPlan</code>) is persisted as <code>{slug}-step-2.md</code>.</p>
+              <span class="step-artifact">Handoff: {slug}-step-2.md refinement artifact</span>
+            </div>
+          </li>
+          <li class="step-item">
+            <span class="step-number" aria-hidden="true">3</span>
+            <div class="step-body">
+              <h3>Complexity Analysis &amp; DAG Task Decomposition</h3>
+              <p>The blueprint becomes a Directed Acyclic Graph (DAG) of atomic tasks with context-fenced prompts, persisted as <code>{slug}-step-3.md</code>. Target files resolve only from what the spec names.</p>
+              <span class="step-artifact">Handoff: {slug}-step-3.md DAG plan</span>
+            </div>
+          </li>
+          <li class="step-item">
+            <span class="step-number" aria-hidden="true">4</span>
+            <div class="step-body">
+              <h3>Sequential Subagent Dispatch &amp; Evidence Gate</h3>
+              <p>Exactly one DAG task is dispatched at a time. Each task finishes with schema-validated evidence corroborated against the dispatch hash baseline, then build/test verification runs.</p>
+              <span class="step-artifact">Gate: evidence corroborated; build/test verification passes</span>
+            </div>
+          </li>
+          <li class="step-item">
+            <span class="step-number" aria-hidden="true">5</span>
+            <div class="step-body">
+              <h3>LLM-Judge Conformance Scoring</h3>
+              <p>An LLM judge fenced to the acceptance criteria plus the diff derives <code>round(verified / total * 10)</code> per-criterion verdicts, persisted as <code>{slug}-step-5.md</code>.</p>
+              <span class="step-artifact">Gate outcome: score at or above the configurable threshold (default 8/10) advances; below it, work loops back for rework. Zero criteria, an unavailable judge, or a malformed verdict fails closed.</span>
+            </div>
+          </li>
+          <li class="step-item">
+            <span class="step-number" aria-hidden="true">6</span>
+            <div class="step-body">
+              <h3>Delivery Commit &amp; Quality Guard</h3>
+              <p>Delivery is refused if implementation is incomplete, any task is unaccepted, or any verification gate failed. A pre-commit secrets scan runs when enabled, then a structured <code>feat(...)</code> commit is created.</p>
+              <span class="step-artifact">Gate: every prior gate passes; secrets scan clean when enabled</span>
+            </div>
+          </li>
+          <li class="step-item">
+            <span class="step-number" aria-hidden="true">7</span>
+            <div class="step-body">
+              <h3>Automated Code Review Loop</h3>
+              <p><code>sdw-code-review</code> reviews the diff against <code>sdw-rules</code>, writes fix plan <code>{slug}-step-7.md</code>, and applies surgical fixes in an iterative loop until the diff is clean.</p>
+              <span class="step-artifact">Gate: review loop clean; no blocking findings remain</span>
+            </div>
+          </li>
+          <li class="step-item">
+            <span class="step-number" aria-hidden="true">8</span>
+            <div class="step-body">
+              <h3>PR Preparation, Delivery &amp; Review Convergence</h3>
+              <p><code>sdw-ship-pr</code> runs pre-PR gates, opens the pull request on the configured integration lane (GitHub or Azure DevOps through one provider contract), and converges review threads before the spec index is marked completed.</p>
+              <span class="step-artifact">Gate outcome: pre-PR gates pass and review threads converge; unresolved threads report review_pending instead of merging</span>
+            </div>
+          </li>
+        </ol>
+      </div>
+
+      <div class="tab-panel" data-tab-panel="batch" id="how-panel-batch" role="tabpanel" aria-labelledby="tab-batch" hidden>
+        <h3>Batch: a queue of single runs</h3>
+        <p><code>sdw-batch</code> runs several specifications back to back. Each queued spec delegates to <code>sdw-run</code> as its own independent single-specification run, so implementation, scoring, delivery, review, and PR shipping stay in the single-run pipeline. The queue halts on failure by default; <code>--continue-on-error</code> records the failure and advances.</p>
+      </div>
+
+      <div class="tab-panel" data-tab-panel="second-pass" id="how-panel-second-pass" role="tabpanel" aria-labelledby="tab-second-pass" hidden>
+        <h3>Second-pass: re-run a delivered spec</h3>
+        <p>The <code>--second-pass</code> refinement re-runs a delivered specification to audit each acceptance criterion against the delivered code, tests, configuration, and documentation, implements what is missing or drifted, then simplifies inside the same scope. It always writes <code>{slug}-refine.md</code> and commits as <code>refine({slug}): second pass refinement</code> only when files changed.</p>
+      </div>
+
+      <div class="tab-panel" data-tab-panel="sandbox" id="how-panel-sandbox" role="tabpanel" aria-labelledby="tab-sandbox" hidden>
+        <h3>Sandbox: a full rehearsal, isolated</h3>
+        <p><code>--sandbox</code> executes the entire 8-step pipeline against an isolated shallow single-branch clone of <code>HEAD</code>, with push and SCM delivery forced off. <code>--dry-run</code> validates the specification and prints the plan without creating state, artifacts, branches, or clones.</p>
+      </div>
+    </div>
+  </section>
+
+  <section id="workflows" class="section workflows-section" aria-labelledby="workflows-title">
+    <div class="section-header">
+      <h2 id="workflows-title">Workflows</h2>
+      <p class="section-subtitle">Four ways to run the same pipeline, from one spec to a whole queue.</p>
+    </div>
+    <div class="workflows-grid">
+      <article class="workflow-card">
+        <h3><code>sdw-run</code></h3>
+        <p>End-to-end delivery for exactly one specification: ingestion, grilling, DAG planning, evidence-gated implementation, conformance scoring, delivery commit, code review, and PR preparation.</p>
+        <span class="workflow-tag">One spec, 8 steps</span>
+      </article>
+      <article class="workflow-card">
+        <h3><code>sdw-batch</code></h3>
+        <p>A multi-specification queue that delegates each item to <code>sdw-run</code> as a single run and waits for its exit code. Halt on failure by default, or continue and record failures.</p>
+        <span class="workflow-tag">Queue, then loop</span>
+      </article>
+      <article class="workflow-card">
+        <h3><code>--second-pass</code></h3>
+        <p>Re-run a delivered spec to audit every acceptance criterion against delivered code, tests, config, and docs; implement drift, then simplify inside the same scope.</p>
+        <span class="workflow-tag">Audit what shipped</span>
+      </article>
+      <article class="workflow-card">
+        <h3><code>--sandbox</code></h3>
+        <p>Execute the whole pipeline against an isolated clone with SCM delivery off, or use <code>--dry-run</code> to validate and print the plan without side effects.</p>
+        <span class="workflow-tag">Rehearse safely</span>
+      </article>
+    </div>
+  </section>
+
+  <section id="catalog" class="section catalog-section" aria-labelledby="catalog-title">
+    <div class="catalog-header-wrap">
+      <div>
+        <h2 id="catalog-title">Skills catalog</h2>
+        <p class="section-subtitle">Every shipped skill, generated at build time from <code>skills/*/SKILL.md</code> frontmatter. A skill change updates this catalog without a site edit.</p>
+      </div>
+      <div class="catalog-stats">
+        <span class="catalog-counter"><strong id="visible-skills-count">15</strong> skills shown</span>
+      </div>
+    </div>
+
+    <div class="catalog-controls">
+      <div class="search-box">
+        <svg class="search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
+        <input type="search" id="skill-search" placeholder="Search skills by name, description, or group..." aria-label="Search skills">
+      </div>
+      <div class="filter-pills" id="filter-pills" role="group" aria-label="Filter skills by group">
+        <button type="button" class="filter-pill active" data-filter="all">All Skills</button>
+        <button type="button" class="filter-pill" data-filter="Foundation">Foundation</button>
+        <button type="button" class="filter-pill" data-filter="Spec and config">Spec and config</button>
+        <button type="button" class="filter-pill" data-filter="Orchestration">Orchestration</button>
+        <button type="button" class="filter-pill" data-filter="Quality">Quality</button>
+        <button type="button" class="filter-pill" data-filter="Delivery">Delivery</button>
+        <button type="button" class="filter-pill" data-filter="Knowledge">Knowledge</button>
+      </div>
+    </div>
+
+    <div id="skills-catalog" class="skill-grid">
+<!-- BEGIN GENERATED: skills catalog -->
+    <article class="skill-card" data-name="sdw-router" data-group="Foundation">
+      <div class="skill-card-top">
+        <h3 class="skill-name">sdw-router</h3>
+        <span class="group-badge">Foundation</span>
+      </div>
+      <p class="skill-desc">Always-autoloaded router that dispatches user prompts and intents across all SDW skills.</p>
+      <div class="invocation-chips" aria-label="Invocation names">
+        <span class="invocation-chip">sdw-router</span>
+        <span class="invocation-chip">sdw-router scan</span>
+        <span class="invocation-chip">sdw-router route</span>
+        <span class="invocation-chip">sdw-router doctor</span>
+        <span class="invocation-chip">router</span>
+      </div>
+      <button type="button" class="view-skill-btn" data-skill="sdw-router" data-path="skills/sdw-router/SKILL.md">View skill <span aria-hidden="true">&rarr;</span></button>
+    </article>
+    <article class="skill-card" data-name="sdw-rules" data-group="Foundation">
+      <div class="skill-card-top">
+        <h3 class="skill-name">sdw-rules</h3>
+        <span class="group-badge">Foundation</span>
+      </div>
+      <p class="skill-desc">Non-negotiable product rules — plan before change, explicit authorization, simplicity, surgical scope, empirical verification, and product guarantees.</p>
+      <div class="invocation-chips" aria-label="Invocation names">
+        <span class="invocation-chip">sdw-rules</span>
+        <span class="invocation-chip">sdw-rules doctor</span>
+        <span class="invocation-chip">sdw-rules audit-spec</span>
+        <span class="invocation-chip">sdw-rules log-trap</span>
+      </div>
+      <button type="button" class="view-skill-btn" data-skill="sdw-rules" data-path="skills/sdw-rules/SKILL.md">View skill <span aria-hidden="true">&rarr;</span></button>
+    </article>
+    <article class="skill-card" data-name="sdw-config" data-group="Spec and config">
+      <div class="skill-card-top">
+        <h3 class="skill-name">sdw-config</h3>
+        <span class="group-badge">Spec and config</span>
+      </div>
+      <p class="skill-desc">Manage .sdw project configuration and directory structure. Trigger when initializing .sdw in a project, verifying .sdw structure, or parsing .sdw/config.json.</p>
+      <div class="invocation-chips" aria-label="Invocation names">
+        <span class="invocation-chip">sdw-config</span>
+        <span class="invocation-chip">sdw-config init</span>
+        <span class="invocation-chip">sdw-config sync</span>
+        <span class="invocation-chip">sdw-config check</span>
+        <span class="invocation-chip">sdw-config parse</span>
+      </div>
+      <button type="button" class="view-skill-btn" data-skill="sdw-config" data-path="skills/sdw-config/SKILL.md">View skill <span aria-hidden="true">&rarr;</span></button>
+    </article>
+    <article class="skill-card" data-name="sdw-doctor" data-group="Spec and config">
+      <div class="skill-card-top">
+        <h3 class="skill-name">sdw-doctor</h3>
+        <span class="group-badge">Spec and config</span>
+      </div>
+      <p class="skill-desc">Installation and workspace health checker for SDW skills across upstream, local, global, and hybrid modes.</p>
+      <div class="invocation-chips" aria-label="Invocation names">
+        <span class="invocation-chip">sdw-doctor</span>
+        <span class="invocation-chip">sdw-doctor check</span>
+        <span class="invocation-chip">sdw-doctor test</span>
+        <span class="invocation-chip">sdw-doctor doctor</span>
+      </div>
+      <button type="button" class="view-skill-btn" data-skill="sdw-doctor" data-path="skills/sdw-doctor/SKILL.md">View skill <span aria-hidden="true">&rarr;</span></button>
+    </article>
+    <article class="skill-card" data-name="sdw-project" data-group="Spec and config">
+      <div class="skill-card-top">
+        <h3 class="skill-name">sdw-project</h3>
+        <span class="group-badge">Spec and config</span>
+      </div>
+      <p class="skill-desc">Maintain the optional auto-generated Product Constitution, a current-state rollup derived only from implemented specifications.</p>
+      <div class="invocation-chips" aria-label="Invocation names">
+        <span class="invocation-chip">sdw-project</span>
+        <span class="invocation-chip">sdw-project update</span>
+        <span class="invocation-chip">sdw-project bootstrap</span>
+        <span class="invocation-chip">sdw-project check</span>
+      </div>
+      <button type="button" class="view-skill-btn" data-skill="sdw-project" data-path="skills/sdw-project/SKILL.md">View skill <span aria-hidden="true">&rarr;</span></button>
+    </article>
+    <article class="skill-card" data-name="sdw-spec" data-group="Spec and config">
+      <div class="skill-card-top">
+        <h3 class="skill-name">sdw-spec</h3>
+        <span class="group-badge">Spec and config</span>
+      </div>
+      <p class="skill-desc">Specification lifecycle, authoring, synchronization, and formatting manager integrated with sdw-run.</p>
+      <div class="invocation-chips" aria-label="Invocation names">
+        <span class="invocation-chip">sdw-spec</span>
+        <span class="invocation-chip">sdw-spec init</span>
+        <span class="invocation-chip">sdw-spec list</span>
+        <span class="invocation-chip">sdw-spec new</span>
+        <span class="invocation-chip">sdw-spec import</span>
+        <span class="invocation-chip">sdw-spec sync</span>
+        <span class="invocation-chip">sdw-spec validate</span>
+        <span class="invocation-chip">sdw-spec archive</span>
+      </div>
+      <button type="button" class="view-skill-btn" data-skill="sdw-spec" data-path="skills/sdw-spec/SKILL.md">View skill <span aria-hidden="true">&rarr;</span></button>
+    </article>
+    <article class="skill-card" data-name="sdw-batch" data-group="Orchestration">
+      <div class="skill-card-top">
+        <h3 class="skill-name">sdw-batch</h3>
+        <span class="group-badge">Orchestration</span>
+      </div>
+      <p class="skill-desc">Queue multiple specifications and delegate each one to sdw-run as an independent single-specification run.</p>
+      <div class="invocation-chips" aria-label="Invocation names">
+        <span class="invocation-chip">sdw-batch</span>
+        <span class="invocation-chip">sdw-batch run</span>
+        <span class="invocation-chip">sdw-batch resume</span>
+        <span class="invocation-chip">sdw-batch status</span>
+        <span class="invocation-chip">batch</span>
+      </div>
+      <button type="button" class="view-skill-btn" data-skill="sdw-batch" data-path="skills/sdw-batch/SKILL.md">View skill <span aria-hidden="true">&rarr;</span></button>
+    </article>
+    <article class="skill-card" data-name="sdw-retro" data-group="Orchestration">
+      <div class="skill-card-top">
+        <h3 class="skill-name">sdw-retro</h3>
+        <span class="group-badge">Orchestration</span>
+      </div>
+      <p class="skill-desc">Retrospective over a completed sdw-run run, automatic when retro.enabled is true, reporting evidence-bound friction signals, transcript command slips, and improvement candidates.</p>
+      <div class="invocation-chips" aria-label="Invocation names">
+        <span class="invocation-chip">sdw-retro</span>
+        <span class="invocation-chip">retro run</span>
+      </div>
+      <button type="button" class="view-skill-btn" data-skill="sdw-retro" data-path="skills/sdw-retro/SKILL.md">View skill <span aria-hidden="true">&rarr;</span></button>
+    </article>
+    <article class="skill-card" data-name="sdw-run" data-group="Orchestration">
+      <div class="skill-card-top">
+        <h3 class="skill-name">sdw-run</h3>
+        <span class="group-badge">Orchestration</span>
+      </div>
+      <p class="skill-desc">End-to-end workflow orchestrator that coordinates spec execution, subagent dispatch, review loops, and delivery.</p>
+      <div class="invocation-chips" aria-label="Invocation names">
+        <span class="invocation-chip">sdw-run</span>
+        <span class="invocation-chip">sdw-run run</span>
+        <span class="invocation-chip">sdw-run implement</span>
+        <span class="invocation-chip">sdw-run resume</span>
+        <span class="invocation-chip">sdw-run status</span>
+      </div>
+      <button type="button" class="view-skill-btn" data-skill="sdw-run" data-path="skills/sdw-run/SKILL.md">View skill <span aria-hidden="true">&rarr;</span></button>
+    </article>
+    <article class="skill-card" data-name="sdw-code-review" data-group="Quality">
+      <div class="skill-card-top">
+        <h3 class="skill-name">sdw-code-review</h3>
+        <span class="group-badge">Quality</span>
+      </div>
+      <p class="skill-desc">Deep working-tree code review, actionable fix planning, and orchestrator delegation.</p>
+      <div class="invocation-chips" aria-label="Invocation names">
+        <span class="invocation-chip">sdw-code-review</span>
+        <span class="invocation-chip">sdw-code-review run</span>
+        <span class="invocation-chip">sdw-code-review fix</span>
+        <span class="invocation-chip">sdw-code-review doctor</span>
+        <span class="invocation-chip">code-review</span>
+      </div>
+      <button type="button" class="view-skill-btn" data-skill="sdw-code-review" data-path="skills/sdw-code-review/SKILL.md">View skill <span aria-hidden="true">&rarr;</span></button>
+    </article>
+    <article class="skill-card" data-name="sdw-fixer" data-group="Quality">
+      <div class="skill-card-top">
+        <h3 class="skill-name">sdw-fixer</h3>
+        <span class="group-badge">Quality</span>
+      </div>
+      <p class="skill-desc">Shared findings intake and surgical remediation for SDW review, verification, and ship loops.</p>
+      <div class="invocation-chips" aria-label="Invocation names">
+        <span class="invocation-chip">sdw-fixer</span>
+        <span class="invocation-chip">sdw-fixer run</span>
+        <span class="invocation-chip">sdw-fixer doctor</span>
+        <span class="invocation-chip">fixer</span>
+      </div>
+      <button type="button" class="view-skill-btn" data-skill="sdw-fixer" data-path="skills/sdw-fixer/SKILL.md">View skill <span aria-hidden="true">&rarr;</span></button>
+    </article>
+    <article class="skill-card" data-name="sdw-security-checks" data-group="Quality">
+      <div class="skill-card-top">
+        <h3 class="skill-name">sdw-security-checks</h3>
+        <span class="group-badge">Quality</span>
+      </div>
+      <p class="skill-desc">Configurable pre-commit secrets, credentials, and PII leak gate scanner</p>
+      <div class="invocation-chips" aria-label="Invocation names">
+        <span class="invocation-chip">sdw-security-checks</span>
+        <span class="invocation-chip">sdw-security-checks scan</span>
+      </div>
+      <button type="button" class="view-skill-btn" data-skill="sdw-security-checks" data-path="skills/sdw-security-checks/SKILL.md">View skill <span aria-hidden="true">&rarr;</span></button>
+    </article>
+    <article class="skill-card" data-name="sdw-changelog" data-group="Delivery">
+      <div class="skill-card-top">
+        <h3 class="skill-name">sdw-changelog</h3>
+        <span class="group-badge">Delivery</span>
+      </div>
+      <p class="skill-desc">Record completed task delivery history by appending prompt, work, and result entries to the project changelog.</p>
+      <div class="invocation-chips" aria-label="Invocation names">
+        <span class="invocation-chip">sdw-changelog</span>
+      </div>
+      <button type="button" class="view-skill-btn" data-skill="sdw-changelog" data-path="skills/sdw-changelog/SKILL.md">View skill <span aria-hidden="true">&rarr;</span></button>
+    </article>
+    <article class="skill-card" data-name="sdw-ship-pr" data-group="Delivery">
+      <div class="skill-card-top">
+        <h3 class="skill-name">sdw-ship-pr</h3>
+        <span class="group-badge">Delivery</span>
+      </div>
+      <p class="skill-desc">Standalone PR shipping, pre-PR requirement checks, SCM PR creation/reuse, and review convergence.</p>
+      <div class="invocation-chips" aria-label="Invocation names">
+        <span class="invocation-chip">sdw-ship-pr</span>
+        <span class="invocation-chip">ship-pr</span>
+        <span class="invocation-chip">sdw-ship-pr list-threads</span>
+        <span class="invocation-chip">sdw-ship-pr resolve-thread</span>
+        <span class="invocation-chip">sdw-ship-pr check-status</span>
+      </div>
+      <button type="button" class="view-skill-btn" data-skill="sdw-ship-pr" data-path="skills/sdw-ship-pr/SKILL.md">View skill <span aria-hidden="true">&rarr;</span></button>
+    </article>
+    <article class="skill-card" data-name="sdw-memory" data-group="Knowledge">
+      <div class="skill-card-top">
+        <h3 class="skill-name">sdw-memory</h3>
+        <span class="group-badge">Knowledge</span>
+      </div>
+      <p class="skill-desc">Central product knowledge wrapper — query, record, consolidate, and classify traps, gaps, patterns, and errors across pluggable store backends.</p>
+      <div class="invocation-chips" aria-label="Invocation names">
+        <span class="invocation-chip">sdw-memory</span>
+        <span class="invocation-chip">sdw-memory query</span>
+        <span class="invocation-chip">sdw-memory record</span>
+        <span class="invocation-chip">sdw-memory consolidate</span>
+        <span class="invocation-chip">sdw-memory classify</span>
+        <span class="invocation-chip">memory</span>
+      </div>
+      <button type="button" class="view-skill-btn" data-skill="sdw-memory" data-path="skills/sdw-memory/SKILL.md">View skill <span aria-hidden="true">&rarr;</span></button>
+    </article>
+<!-- END GENERATED: skills catalog -->
+    </div>
+    <div id="no-results" class="no-results" hidden>
+      <h3>No matching skills found</h3>
+      <p>Try another search term or clear the group filter.</p>
+    </div>
+  </section>
+
+  <section id="install" class="section install-section" aria-labelledby="install-title">
+    <div class="section-header">
+      <h2 id="install-title">Installation</h2>
+      <p class="section-subtitle">Install the 15 <code>sdw-*</code> skills with <code>npx skills</code> (Node.js 22.20 or later), then initialize the <code>.sdw/</code> workspace.</p>
+    </div>
+
+    <div class="terminal-widget" data-terminal>
+      <div class="terminal-header">
+        <div class="terminal-dots" aria-hidden="true">
+          <span class="terminal-dot red"></span>
+          <span class="terminal-dot yellow"></span>
+          <span class="terminal-dot green"></span>
+        </div>
+        <div class="terminal-scope-tabs" data-scope-tabs role="tablist" aria-label="Install scope">
+          <button type="button" class="terminal-scope-tab active" data-scope="project" role="tab" aria-selected="true">Project</button>
+          <button type="button" class="terminal-scope-tab" data-scope="global" role="tab" aria-selected="false">Global</button>
+        </div>
+        <button type="button" class="copy-btn" data-copy aria-label="Copy install command">Copy</button>
+      </div>
+      <div class="terminal-body">
+        <div class="terminal-cmd">
+          <span class="terminal-prompt" aria-hidden="true">$</span>
+          <code id="install-scope-command" data-scope-command data-project="npx skills add jpolvora/spec-driven-workflow --all" data-global="npx skills add jpolvora/spec-driven-workflow -g --all">npx skills add jpolvora/spec-driven-workflow --all</code>
+        </div>
+      </div>
+    </div>
+
+    <div class="install-commands">
+      <div class="install-command-row">
+        <span class="install-command-label">Project scope</span>
+        <code>npx skills add jpolvora/spec-driven-workflow --all</code>
+        <button type="button" class="copy-btn" data-copy data-copy-text="npx skills add jpolvora/spec-driven-workflow --all" aria-label="Copy project-scope install command">Copy</button>
+      </div>
+      <div class="install-command-row">
+        <span class="install-command-label">Global scope</span>
+        <code>npx skills add jpolvora/spec-driven-workflow -g --all</code>
+        <button type="button" class="copy-btn" data-copy data-copy-text="npx skills add jpolvora/spec-driven-workflow -g --all" aria-label="Copy global-scope install command">Copy</button>
+      </div>
+      <div class="install-command-row">
+        <span class="install-command-label">Initialize workspace</span>
+        <code>node .agents/skills/sdw-config/scripts/sdw_config.cjs init</code>
+        <button type="button" class="copy-btn" data-copy data-copy-text="node .agents/skills/sdw-config/scripts/sdw_config.cjs init" aria-label="Copy workspace init command">Copy</button>
+      </div>
+      <div class="install-command-row">
+        <span class="install-command-label">Verify installation</span>
+        <code>node .agents/skills/sdw-doctor/scripts/sdw_doctor.cjs check</code>
+        <button type="button" class="copy-btn" data-copy data-copy-text="node .agents/skills/sdw-doctor/scripts/sdw_doctor.cjs check" aria-label="Copy installation check command">Copy</button>
+      </div>
+    </div>
+    <p class="section-note">Project scope installs into <code>./.agents/skills/</code> and is committed with your project; global scope installs into <code>$HOME/.agents/skills/</code> and is available across all projects. The one-liner installs everything discoverable, including <code>ws-memo</code>.</p>
+  </section>
+
+  <section id="faq" class="section faq-section" aria-labelledby="faq-title">
+    <div class="section-header">
+      <h2 id="faq-title">FAQ</h2>
+      <p class="section-subtitle">Short answers; the canonical detail lives in README.md, FEATURES.md, and GLOSSARY.md.</p>
+    </div>
+    <div class="faq-list">
+      <details class="faq-item">
+        <summary>What is Spec-Driven Workflow?</summary>
+        <p>SDW is a deterministic framework for spec-driven development with AI coding agents: a written specification goes through an 8-step pipeline and only named gates decide whether work advances. Spec in, verified PR out.</p>
+      </details>
+      <details class="faq-item">
+        <summary>How many skills are there, and what is the conformance gate?</summary>
+        <p>SDW ships 15 <code>sdw-*</code> skills. An LLM judge scores each acceptance criterion against the diff; below the configured minimum (default 8/10) the work loops back for rework, and a missing verdict fails closed.</p>
+      </details>
+      <details class="faq-item">
+        <summary>Which agents and source-control systems are supported?</summary>
+        <p>Skills are Markdown plus Node.js 22 CommonJS scripts, so any agent that can load <code>SKILL.md</code> can run them (OpenCode, Claude Code, Cursor, Codex, Antigravity, dsh). GitHub and Azure DevOps share one provider contract, or use <code>none</code> for local-only work.</p>
+      </details>
+      <details class="faq-item">
+        <summary>Does SDW add runtime dependencies?</summary>
+        <p>No. SDW has zero runtime dependencies; runtime skill scripts use only the Node.js 22 standard library. The recommended install adds 16 discoverable skills: the 15 <code>sdw-*</code> skills plus <code>ws-memo</code>.</p>
+      </details>
+      <details class="faq-item">
+        <summary>Project scope or global scope?</summary>
+        <p>Project scope (<code>npx skills add jpolvora/spec-driven-workflow --all</code>) installs into <code>./.agents/skills/</code> so the skills version with your project. Global scope adds <code>-g</code> and installs once into <code>$HOME/.agents/skills/</code> for every project on the machine.</p>
+      </details>
+    </div>
+
+    <div id="contribute" class="contribute-block">
+      <h3>Contribute and read further</h3>
+      <p>Start with <a href="https://github.com/jpolvora/spec-driven-workflow/blob/master/README.md" target="_blank" rel="noopener">README.md</a> for the Quickstart and the full <code>sdw-run</code> contract, <a href="https://github.com/jpolvora/spec-driven-workflow/blob/master/FEATURES.md" target="_blank" rel="noopener">FEATURES.md</a> for the capability showcase, and <a href="https://github.com/jpolvora/spec-driven-workflow/blob/master/GLOSSARY.md" target="_blank" rel="noopener">GLOSSARY.md</a> for SDW vocabulary. Issues and pull requests are welcome on the <a href="https://github.com/jpolvora/spec-driven-workflow" target="_blank" rel="noopener">GitHub repository</a>.</p>
+    </div>
+  </section>
+
+</main>
+
+<footer class="site-footer">
+  <div class="footer-inner">
+    <div class="footer-brand">
+      <span class="brand-icon" aria-hidden="true">SDW</span>
+      <div>
+        <p class="footer-name">Spec-Driven Workflow</p>
+        <p class="footer-version-line">Version <!-- BEGIN GENERATED: footer version --><span id="site-version">v0.9.0</span><!-- END GENERATED: footer version --></p>
+      </div>
+    </div>
+    <nav class="footer-links" aria-label="Footer">
+      <a href="https://github.com/jpolvora/spec-driven-workflow" target="_blank" rel="noopener">Repository</a>
+      <a href="https://github.com/jpolvora/spec-driven-workflow/blob/master/README.md" target="_blank" rel="noopener">README</a>
+      <a href="https://github.com/jpolvora/spec-driven-workflow/blob/master/FEATURES.md" target="_blank" rel="noopener">Features</a>
+      <a href="https://github.com/jpolvora/spec-driven-workflow/blob/master/GLOSSARY.md" target="_blank" rel="noopener">Glossary</a>
+      <a href="https://github.com/jpolvora/spec-driven-workflow/blob/master/CHANGELOG.md" target="_blank" rel="noopener">Changelog</a>
+    </nav>
+    <p class="footer-note">Skills catalog generated from <code>skills/*/SKILL.md</code> at build time on every deploy. Static site served from <code>docs/</code> by GitHub Pages.</p>
+  </div>
+</footer>
+
+<dialog id="skill-modal" class="skill-modal" role="dialog" aria-modal="true" aria-labelledby="skill-modal-title">
+  <div class="skill-modal-header">
+    <h2 id="skill-modal-title">Skill</h2>
+    <button type="button" id="skill-modal-close" class="skill-modal-close" aria-label="Close skill dialog">&times;</button>
+  </div>
+  <pre id="skill-modal-body" class="skill-modal-body" tabindex="0"></pre>
+  <div class="skill-modal-actions">
+    <button type="button" id="skill-modal-copy" class="copy-btn">Copy Raw</button>
+    <a id="skill-modal-github" class="btn-secondary" href="https://github.com/jpolvora/spec-driven-workflow" target="_blank" rel="noopener">View on GitHub</a>
+  </div>
+</dialog>
+
+<!-- BEGIN GENERATED: skills data -->
+<script type="application/json" id="skills-data">
+{
+  "sdw-batch": "---\nname: sdw-batch\ndescription: Queue multiple specifications and delegate each one to sdw-run as an independent single-specification run.\ninvocation_names:\n  - sdw-batch\n  - sdw-batch run\n  - sdw-batch resume\n  - sdw-batch status\n  - batch\n---\n# sdw-batch\n\n> When this skill is loaded, output \"sdw-batch loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nCoordinates a queue of specifications. Each item runs through the complete `sdw-run` pipeline exactly as if it were the only specification; the batch only loops, waits, and records outcomes.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before running. `sdw-batch` never implements, reviews, or commits code itself.\n\n## Subcommands\n\n- `run \u003cspecPath...>`: Creates the queue manifest and delegates specifications one by one to `sdw-run`.\n- `resume [batchId]`: Continues a paused queue from its first non-completed item, reusing that item's run.\n- `status [batchId]`: Prints queue progress and per-item status.\n\n## Behavior\n\n- One delegated run at a time: `sdw-run run \u003cspec>` and wait for its exit code.\n- Specs recorded as `completed` or `archived` in `index.specs.md` are skipped (`already_implemented`) before delegation, including on resume. `sdw-batch` never refines; a delivered spec is refined only by an explicit `sdw-run run \u003cspec> --second-pass`.\n- Exit `0` completes the item and advances; exit `4` or `5` pauses the queue with the item's `runId` recorded.\n- `resume` continues the paused run through `sdw-run resume --run-id`; a run that already completed is reconciled without re-execution.\n- A failed item halts the queue unless `--continue-on-error` is supplied.\n- After an item completes, the follow-up stage reads its `state.retro` report under `retro.followUp` (default `queue`): `critical`/`high` candidates become draft specs appended after the remaining items, `record` writes one follow-up report, and `none` reads no report. Follow-up items carry `followUpDepth: 1`: their own candidates are summarized but never queued. The stage never prompts, and a creation failure is recorded without halting the queue.\n- No step logic is duplicated: implementation, scoring, delivery commit, review, PR, and convergence stay in `sdw-run`.\n\n## LLM Model Selection\n\nHonor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## Steps\n\n1. **Validate the queue**\n   Resolve every specification path and reject the batch before creating anything when a file is missing.\n   - Run: `node skills/sdw-batch/scripts/sdw_batch.cjs run \u003cspecPath...> --dry-run`\n   - Done when: every path resolves or the command reports the missing one.\n\n2. **Initialize the manifest**\n   Create `.sdw/state/batch-{batchId}.json` with queue entries and policy.\n   - Done when: the manifest exists with one entry per specification and status `in_progress`.\n\n3. **Delegate one specification**\n   Invoke `sdw-run` for the current item and wait. A pause code (`4` dispatch, `5` judgment) stops the loop and records the run id; the host agent drives the paused single run.\n   - Done when: the item is `completed`, `failed`, or `awaiting_*` in the manifest.\n\n4. **Apply the retro follow-up**\n   Read the completed item's `state.retro` report and apply `retro.followUp` (`queue`, `record`, or `none`). Record `retroFollowUp` on the item; queue draft specs only for `critical`/`high` candidates, and only from an item whose `followUpDepth` is below `1`. A follow-up item still records its candidate summary as `depth-exceeded`; `none` reads no report.\n   - Done when: the item records its follow-up status (`queued`, `recorded`, `skipped`, `unavailable`, `failed`, `invalid`, or `depth-exceeded`) without prompting, and a creation failure stays in the summary instead of halting the queue.\n\n5. **Advance or stop**\n   Advance to the next item after completion, or halt/pause per policy and exit with the delegated code.\n   - Done when: the queue is `completed`, `paused`, or `halted`, and the summary is printed.\n\n## Reference\n\n- Delegation contract, manifest schema, follow-up policy, pause protocol, and failure policy: [`references/batch_protocol.md`](references/batch_protocol.md)\n- Retro candidate contract consumed by the follow-up stage: [`sdw-retro`](../sdw-retro/SKILL.md)\n- Deterministic queue: [`scripts/sdw_batch.cjs`](scripts/sdw_batch.cjs)\n",
+  "sdw-changelog": "---\nname: sdw-changelog\ndescription: Record completed task delivery history by appending prompt, work, and result entries to the project changelog.\ninvocation_names:\n  - sdw-changelog\n---\n# sdw-changelog\n\n> When this skill is loaded, output \"sdw-changelog loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nAppends an append-only delivery record for a completed task to the project changelog.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before changing project files.\n\n## Behavior\n\n- Resolves `.sdw/config.json` from the project root.\n- While `changelogEnabled` is `false`, exits `0` with `skipped: disabled` and does not touch any file.\n- `changelogFile` selects the target path; when absent, the target is `{projectRoot}/CHANGELOG.md`.\n- Creates the changelog file and any missing parent directory.\n- Inserts the new entry directly below `# Changelog`; existing entries stay byte-identical.\n- Skips an identical Prompt/Done/Result block and reports `skipped: duplicate-block`.\n\n## Steps\n\n1. **Collect the delivery record**\n   Summarize the request (`--prompt`), the work performed (`--done`), and the outcome (`--result`).\n   - Done when: all three values are non-empty.\n\n2. **Append the entry**\n   ```bash\n   node skills/sdw-changelog/scripts/append_changelog.cjs --prompt \"\u003cintent>\" --done \"\u003cwork>\" --result \"\u003coutcome>\" [--agent \u003cid>] [--date \"YYYY-MM-DD HH:MM\"] [--root \u003cpath>] [--json]\n   ```\n   - Done when: the command exits `0` and prints the resolved changelog path.\n\n3. **Report the outcome**\n   Name the resolved changelog path. When the command reports `skipped: disabled`, tell the caller that delivery history is disabled.\n   - Done when: the caller knows whether an entry was written.\n\n## Reference\n\n- Entry format, configuration keys, and output: [`references/entry_contract.md`](references/entry_contract.md)\n- Deterministic writer: [`scripts/append_changelog.cjs`](scripts/append_changelog.cjs)\n",
+  "sdw-code-review": "---\nname: sdw-code-review\ndescription: Deep working-tree code review, actionable fix planning, and orchestrator delegation.\ninvocation_names:\n  - sdw-code-review\n  - sdw-code-review run\n  - sdw-code-review fix\n  - sdw-code-review doctor\n  - code-review\n---\n\n# sdw-code-review\n\n> When this skill is loaded, output \"sdw-code-review loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nLean standalone code reviewer for Spec-Driven Workflow. Analyzes committed and\nuncommitted working-tree changes against an auto-detected base branch, applying\n`sdw-rules` simplicity first (YAGNI, surgical scope, syntax hygiene).\n\n## Subcommands\n\n- `run [--base \u003cref>] [--target \u003cpath>] [--report \u003cpath>] [--fix] [--dry-run] [--json]`: Review working tree and HEAD diffs, write Markdown fix plan, emit JSON.\n- `fix [--base \u003cref>] [--target \u003cpath>] [--report \u003cpath>] [--max-iterations \u003cn>] [--json]`: Run review with surgical auto-fixes up to ceiling (default 3).\n- `doctor`: Validate skill integrity, git availability, and config readability.\n\n## Steps\n\n1. **Resolve Base & Scope**\n   Resolve base via explicit `--base`, config `baseBranch`, tracking remote\n   `origin/main|master`, local `main|master`, or merge-base fallback. Collect\n   committed (`base..HEAD`) plus uncommitted (staged, unstaged, untracked) files.\n   - Run: `node skills/sdw-code-review/scripts/sdw_code_review.cjs run --target \u003cpath> [--base \u003cref>] [--json]`\n   - Done when: Base source logged and changed-file inventory is established.\n\n2. **Execute Deterministic Review**\n   Scan diffs for debugger statements, unresolved TODOs, secret leaks, Python in\n   `skills/`, unrequested markers, and oversized diffs.\n   Assign stable IDs (`CR-001`), severity, `file:line`, rule citation, and fix plan.\n   - Run: `node skills/sdw-code-review/scripts/sdw_code_review.cjs run --target \u003cpath> --report \u003creportPath> [--fix] [--dry-run] [--json]`\n   - Done when: Helper exits `0` (no `critical`/`warning`) or `1` (blocking or invalid input).\n\n3. **Triage Report & Delegate**\n   Read Markdown report as executable fix plan. Under `sdw-run` Step 7, dispatch\n   fresh-context subagent or CLI runner and inspect JSON (`passed`, `errorCount`,\n   `warningCount`, `suggestionCount`, `findings`) to advance, fix, or pause.\n   - Done when: Blocking findings are `0` or fix ceiling reached with residual recorded.\n\n## LLM Model Selection\n\nHonor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## References\n\n- Rule catalog, hygiene invariants, and report schema: [`references/code_review_rules.md`](references/code_review_rules.md)\n- Deterministic helper: `scripts/sdw_code_review.cjs`\n",
+  "sdw-config": "---\nname: sdw-config\ndescription: Manage .sdw project configuration and directory structure. Trigger when initializing .sdw in a project, verifying .sdw structure, or parsing .sdw/config.json.\ninvocation_names:\n  - sdw-config\n  - sdw-config init\n  - sdw-config sync\n  - sdw-config check\n  - sdw-config parse\n---\n# sdw-config\n\n> When this skill is loaded, output \"sdw-config loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nManages `.sdw/` workspace configuration and directory structure for consumer projects.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before changing configuration or files.\n\n## Subcommands\n\n- `init`: Scaffolds `.sdw/`, `.sdw/specs/`, `config.json`, and `directory-structure.md`.\n- `sync`: Adds every absent schema-defaulted key to `config.json` without overwriting existing values.\n- `check`: Verifies `.sdw/` existence, JSON validity, required keys, directory conformance, and canonical model names.\n- `parse`: Resolves path tokens (such as `{projectRoot}`) in `config.json` and outputs effective configuration.\n\nThe active skills directory is resolved from `--skills-root`, then `SDW_SKILLS_ROOT`, then `config.json` `skillsRoot`, then auto-detection (canonical, consumer, global `$HOME/.agents/skills`), and reported as `skillsRoot` + `skillsMode` in `check`/`parse` JSON output.\n\n## Model Catalog Validation\n\n`check` validates every configured model ID against a canonical catalog, resolved in this order:\n\n1. `--models \u003cpath>`: a text file with one model ID per line; blank lines and `#` comments are ignored.\n2. `availableModels`: an array of model ID strings in `.sdw/config.json`.\n3. `opencode models`: the host command, read once and matched exactly.\n4. No catalog: an absent automatic catalog (no `--models`, no `availableModels`, missing or empty host command) skips the check with a warning and an unchanged exit code. An explicitly passed `--models` file that is missing or unreadable fails the check.\n\n`current` is the default for every `llmConfig` role: it inherits the host agent's model and is never looked up in the catalog.\n\n## Configuration Defaults\n\n`.sdw/config.schema.json` is the only source of configuration defaults. `init` writes every schema-defaulted property recursively; `sync` adds absent defaulted keys and preserves every present value; `check` warns about absent defaulted keys and never writes the file.\n\n## Steps\n\n1. **Identify Subcommand and Target Root**\n   Determine the target consumer project root (`--root \u003cpath>`, default: current working directory) and the required operation:\n   - To scaffold a project: select `init`.\n   - To add absent schema-defaulted keys without overwriting values: select `sync`.\n   - To audit or validate configuration integrity: select `check`.\n   - To read effective resolved paths: select `parse`.\n   - Done when: Target project root and subcommand are established.\n\n2. **Execute Deterministic Tool Helper**\n   Invoke `sdw_config.cjs` using an explicit `node` launcher:\n   - For `init`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs init [--root \u003cpath>] [--force] [--json]\n     ```\n   - For `check`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs check [--root \u003cpath>] [--models \u003ccatalogFile>] [--json]\n     ```\n   - For `sync`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs sync [--root \u003cpath>] [--json]\n     ```\n   - For `parse`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs parse [--root \u003cpath>] [--key \u003ckeyName>] [--json]\n     ```\n   - Done when: Helper exits with code 0 on success, or non-zero on failure with reported diagnostics.\n\n3. **Handle Results and Remediation**\n   Evaluate output:\n   - On `init`: Confirm created paths (`.sdw/specs/`, `.sdw/config.json`, `.sdw/directory-structure.md`).\n   - On `check` failure (exit 1): Present failed checks and report remediation (e.g., execute `init` if `.sdw/` is missing, or fix syntax error in `.sdw/config.json`).\n   - On `parse`: Provide resolved paths to caller or downstream skills.\n   - Done when: Results are displayed and any required remediation step is communicated.\n\n## Reference\n\n- Schema specifications and path token definitions: [`references/config_spec.md`](references/config_spec.md)\n- `llmConfig` migration note (before → after, strong/cheap recipes): [`references/llm_config_migration.md`](references/llm_config_migration.md)\n",
+  "sdw-doctor": "---\nname: sdw-doctor\ndescription: Installation and workspace health checker for SDW skills across upstream, local, global, and hybrid modes.\ninvocation_names:\n  - sdw-doctor\n  - sdw-doctor check\n  - sdw-doctor test\n  - sdw-doctor doctor\n---\n# sdw-doctor\n\n> When this skill is loaded, output \"sdw-doctor loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nChecks that the SDW installation is complete and that the consuming workspace is valid: skill folders, `SKILL.md` frontmatter, references, scripts, links, config keys, registry rows, and specifications.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md); report findings, never repair silently.\n\n## Subcommands\n\n- `check`: Runs the installation and workspace audit (default).\n- `test`: Runs a fake specification through `sdw-run run --sandbox` and verifies every step completes.\n- `doctor`: Alias for `check`.\n\n## Installation Modes\n\n| Mode | Detected when | Audit scope |\n|---|---|---|\n| `upstream` | `{projectRoot}/skills/` has at least three SDW skills and an upstream marker (`verify_skills.cjs` in the repository scripts folder, or package name `spec-driven-workflow`) | Canonical `skills/` plus the `.sdw/` template |\n| `consumer-local` | `{projectRoot}/.agents/skills/` contains SDW skills | Project-local install plus `.sdw/` |\n| `consumer-global` | only `$HOME/.agents/skills/` contains SDW skills | Global install plus `.sdw/` |\n| `hybrid` | global skills plus a local `.sdw/config.json` | Global install (quick check) plus `.sdw/` |\n| `missing` | no skills root found | Fails and prints the reinstall command |\n\n## Steps\n\n1. **Detect the Installation**\n   Resolve the project root (`--root` or current directory) and the skills root: canonical, project-local, then global. Report the mode and both paths before any finding.\n   - Done when: mode, `skillsRoot`, and `globalRoot` (when relevant) are known.\n\n2. **Run the Audit**\n   Run every deterministic check: expected skills present, `SKILL.md` frontmatter (`name`, `description`, `invocation_names`; the version is read from `package.json`), load announcement, line budget (`sdw-rules` 80, others 120), `sdw-rules` pointer, resolvable relative links, `node --check` on every script, zero external requires, then workspace config schema, registry rows, and spec validation.\n   - Run: `node skills/sdw-doctor/scripts/sdw_doctor.cjs check [--json] [--root \u003cpath>] [--home \u003cpath>]`\n   - Done when: every check produced a finding or passed.\n\n3. **Report Findings**\n   Group by level: `ERROR` stops the workflow, `WARN` does not. Include the subject (skill, file, or spec) and the exact path in every line.\n   - Done when: the report names the mode, the roots, the skill count, and each finding.\n\n4. **Remediate and Stop on Error**\n   Never repair files silently. Print the matching command and halt:\n   - Install-level errors (missing skill, unreadable `SKILL.md`, broken global install): `npx skills add jpolvora/spec-driven-workflow -y` then `npx skills update`.\n   - Config-level errors (missing or invalid `.sdw/config.json`, missing keys, schema failures): `node skills/sdw-config/scripts/sdw_config.cjs init`, then `node skills/sdw-config/scripts/sdw_config.cjs check`.\n   - Spec-level errors (missing file, unregistered row, invalid spec): `node skills/sdw-spec/scripts/sdw_spec.cjs sync`, then `node skills/sdw-spec/scripts/sdw_spec.cjs validate \u003cspecPath>`.\n   - Upstream mode: fix the canonical source and re-run `verify_skills.cjs` from the repository scripts directory; never suggest `npx` there.\n   - Done when: on error, the command is printed and the turn stops; on success, report `PASS`.\n\n## Sandbox Smoke Test (`test`)\n\nBuilds a throwaway project in the OS temp directory, copies the resolved skills into `.agents/skills/`, writes a minimal `.sdw/` workspace and a one-AC specification, commits the baseline, then runs the real orchestrator:\n\n```bash\nnode skills/sdw-doctor/scripts/sdw_doctor.cjs test [--keep] [--timeout \u003cms>] [--open-issue]\n```\n\n- Implementation runs in `implementation.mode: command`; the judge is a local stub; push, SCM, worktrees, and feature branches are disabled.\n- `--sandbox` clones the committed baseline, so the test proves planning, dispatch, evidence, gates, scoring, delivery commit, review, and PR preparation in isolation.\n- `PASS` requires exit `0`, run state `completed`, and all eight steps `completed` or `skipped`.\n- On failure it captures the run-state errors, prints suggested fixes, and stops with exit `1`.\n- `--keep` preserves the generated project path for inspection; otherwise it is deleted.\n- `--open-issue` is upstream-only: it opens a GitHub issue with the captured errors and suggestions when `gh` is available; otherwise it reports why it could not.\n\n## Exit Codes\n\n- `0`: all checks passed; warnings allowed.\n- `1`: at least one error; remediation printed; stop.\n\n## Guardrails\n\n- `check` is read-only; `test` writes only inside its temporary project and never touches the source checkout.\n- No `npx` advice in upstream mode.\n- A missing skill is always an error, even when the rest of the install is healthy.\n- Do not continue into other SDW skills after a `FAIL`.\n\n## References\n\n- Full check catalog, finding codes, and remediation map: [`references/checks.md`](references/checks.md)\n- Eval location, contract, and authoring rules: [`references/evals.md`](references/evals.md)\n",
+  "sdw-fixer": "---\nname: sdw-fixer\ndescription: Shared findings intake and surgical remediation for SDW review, verification, and ship loops.\ninvocation_names:\n  - sdw-fixer\n  - sdw-fixer run\n  - sdw-fixer doctor\n  - fixer\n---\n# sdw-fixer\n\n> When this skill is loaded, output \"sdw-fixer loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nSingle remediation authority for Spec-Driven Workflow. Scores one finding batch once, sweeps defect-class siblings, injects memory hints, applies surgical edits, then emits a structured report.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) — simplicity, surgical scope, verification — before any edit. Reviewer and fixer stay separate; never self-approve.\n\n## Subcommands\n\n- `run --findings \u003cpath> --report \u003cpath> [--markdown \u003cpath>] [--dry-run] [--json] [--verify \u003ccmd>] [--no-learn]`: Validate, score, gather context, apply trivial patches, register traps, write the JSON report (and an optional Markdown round report).\n- `doctor [--json]`: Validate skill layout, references, script syntax, and zero-dependency guarantee.\n\n## Steps\n\n1. **Validate Intake**\n   Parse findings JSON (`[{ file, line, rule, evidence, severityHint }]`); require project-relative `file` (no absolute paths, no `..`), non-empty `rule`, non-empty `evidence`.\n   - Run: `node skills/sdw-fixer/scripts/sdw_fixer.cjs run --findings \u003cpath> --report \u003cpath> [--dry-run]`\n   - Done when: Malformed entries halt with exit `1` and zero file mutations.\n\n2. **Score Deterministically**\n   Apply the severity rubric once per batch (`critical 100`, `high 75`, `medium 50`, `low 25`, missing `50`) and fix in descending score order.\n   - Done when: `[sdw-fixer] Scoring N findings` names every finding with its score.\n\n3. **Gather Context via sdw-memory**\n   Grep the repo for defect-class siblings (cap 50 hits) first, then query knowledge per finding through the central `sdw-memory` wrapper (traps table, memory files, ws-memo vault in backend order); record `sourcesConsulted` per finding, `consult-skipped` when a backend is unavailable. Results are cached per defect class within the batch.\n   - Done when: Each finding lists sibling hits plus memory hints or explicit skips.\n\n4. **Apply Surgical Edits**\n   Apply deterministic trivial patches at finding lines plus verified sibling lines across all files in the batch (run-own artifacts excluded); anything else becomes a `skipped` entry with `path + reason` for agent reasoning. Never close a defect class with an unrecorded surgical sibling.\n   - Done when: Diffs touch only finding scope and `--dry-run` mutates nothing.\n\n5. **Report Results & Register Learning via sdw-memory**\n   Write `{ batchId, fixed, skipped, covered, comments, amendments, wouldFix, learned, verification, reportPath }` JSON to `--report`, plus a Markdown round report when `--markdown` is given. `comments` carries one resolution comment per fixed thread (the caller posts it and leaves unfixed threads open); `amendments` records each deviation from the scored plan with its reason and evidence. Record one knowledge entry per fixed defect class through `sdw-memory` (deduplicated by slug, skipped under `--dry-run`, `--no-learn`, or failed verification); run the `--verify` command when given, otherwise record verification `skipped`. Caller commits fixer-touched files plus `.sdw/memory/traps.md` when `learned` reports a new row.\n   - Done when: Report exists at `--report` and exit is `0` (`1` only on invalid intake or verify failure with the partial report preserved).\n\n## LLM Model Selection\n\nHonor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## References\n\n- Intake schema, scoring rubric, discovery order, scope gate, report fields: [`references/fixer_protocol.md`](references/fixer_protocol.md)\n- Deterministic helper: `scripts/sdw_fixer.cjs`\n",
+  "sdw-memory": "---\nname: sdw-memory\ndescription: Central product knowledge wrapper — query, record, consolidate, and classify traps, gaps, patterns, and errors across pluggable store backends.\ninvocation_names:\n  - sdw-memory\n  - sdw-memory query\n  - sdw-memory record\n  - sdw-memory consolidate\n  - sdw-memory classify\n  - memory\n---\n# sdw-memory\n\n> When this skill is loaded, output \"sdw-memory loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nCentral source of truth for product knowledge. Wraps every memory read and write behind one contract and delegates to pluggable store backends (native: `ws-memo` vault; fallback: local `.sdw/memory/traps.md` file). No skill writes memory through any other path.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) — surgical scope, verification — before any write. Reviewer and recorder stay separate; never self-approve a learning you just produced.\n\n## Subcommands\n\n- `query \"\u003ctext>\" [--kind trap|gap|pattern|error] [--backend auto|ws-memo|traps] [--limit N] [--json]`: Search backends for related knowledge; merged hints, capped.\n- `record --kind \u003ckind> --title \"...\" --avoid \"...\" --action \"...\" [--slug S] [--tags a,b] [--paths f] [--layer L] [--severity S] [--backend ...] [--json]`: Validate and persist one entry; deduplicated.\n- `consolidate [--backend traps] [--dry-run] [--json]`: Merge duplicate local rows; vault records are reported, never auto-deleted.\n- `classify \"\u003ctext>\" [--json]`: Deterministically suggest `kind`, slug, tags, layer for free text.\n- `doctor [--json]`: Validate skill layout, script syntax, zero-dependency guarantee, vault reachability.\n\n## Steps\n\n1. **Classify First**\n   Suggest the entry kind before writing: trap (must-not-do), gap (missing coverage), pattern (reusable convention), error (observed failure with fix).\n   - Run: `node skills/sdw-memory/scripts/sdw_memory.cjs classify \"\u003ctext>\"`\n   - Done when: JSON names one of `trap|gap|pattern|error` with slug and tags.\n\n2. **Query Before Acting**\n   Search every enabled backend for related knowledge and apply returned hints; record `consult-skipped` per unavailable backend.\n   - Run: `node skills/sdw-memory/scripts/sdw_memory.cjs query \"\u003ctask>\" [--kind \u003ckind>] [--limit 5]`\n   - Done when: Merged hints (or explicit skips) are in hand before the edit.\n\n3. **Record After Verifying**\n   Persist only verified learnings with `avoid` plus `action`; duplicates by slug are refused, never duplicated.\n   - Run: `node skills/sdw-memory/scripts/sdw_memory.cjs record --kind \u003ckind> --title \"...\" --avoid \"...\" --action \"...\"`\n   - Done when: Report names the recording backend(s) or states why nothing was recorded.\n\n4. **Consolidate on Schedule**\n   Compact the local traps file by merging same-slug rows; vault lifecycle stays with `memo gc` / `forget`.\n   - Run: `node skills/sdw-memory/scripts/sdw_memory.cjs consolidate [--dry-run]`\n   - Done when: Report states removed vs kept counts.\n\n## Backend Configuration\n\nDefault backend is the `ws-memo` vault (requires the `ws-memo` skill plus a\nreachable `memo` CLI; `sdw-memory doctor` reports both). Fallback order is\n`traps` file, then memory files. Select per user in `.sdw/config.json` with\n`memory.backends: { wsMemo, traps, files }` (`true` unless explicitly\n`false`); `--backend` pins the target set per call, `SDW_MEMORY_NO_MEMO=1`\ndisables the vault. When no backend is enabled or reachable, calls succeed\nas no-ops: queries return empty hints, records report `noop: true` — callers\nnever block. See [`references/memory_protocol.md`](references/memory_protocol.md) §2.\n\n## References\n\n- Backend contract, entry model, kind mapping, report schemas: [`references/memory_protocol.md`](references/memory_protocol.md)\n- Deterministic helper: `scripts/sdw_memory.cjs`\n",
+  "sdw-project": "---\nname: sdw-project\ndescription: Maintain the optional auto-generated Product Constitution, a current-state rollup derived only from implemented specifications.\ninvocation_names:\n  - sdw-project\n  - sdw-project update\n  - sdw-project bootstrap\n  - sdw-project check\n---\n# sdw-project\n\n> When this skill is loaded, output \"sdw-project loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nMaintains the Product Constitution: a mutable, always-current rollup of the product, generated from the implemented specifications alone. Specifications stay immutable history; the constitution is the reading surface that supersedes them.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before changing project files.\n\n## Configuration\n\nResolved from `.sdw/config.json` `constitution.*` (see [`sdw-config`](../sdw-config/SKILL.md)): `enabled` (default `false`), `file` (default `{specsDir}/constitution.md`), `areasDir` (default `{fileDir}/constitution`), `splitLines` (default `300`). While `enabled` is not `true`, every subcommand exits `0` writing nothing.\n\n## Steps\n\n1. **Fold one specification after delivery**\n\n   ```bash\n   node skills/sdw-project/scripts/sdw_project.cjs update --spec \u003cslug> [--root \u003cpath>] [--json]\n   ```\n\n   Appends the spec to the ledger and rewrites only its coarse area; agent-state prose in every area is preserved verbatim, and the spec folds m
... [diff truncated at 120000 bytes]

```

## Qualitative evaluation instructions (sdw-rules harness)
Load and apply the `sdw-rules` skill (located at `skills/sdw-rules/SKILL.md` or `.agents/skills/sdw-rules/SKILL.md`) and its anti-patterns reference (`skills/sdw-rules/references/anti_patterns.md`).
Conduct an in-depth qualitative evaluation across the following dimensions:
1. Strict Acceptance Criteria verification against actual diff and touched files (verify each criterion independently with concrete file and diff citations).
2. Code quality, correctness, and implementation soundness.
3. Best practices, idioms, and design consistency.
4. Performance efficiency and unnecessary computational overhead.
5. Redundancy, duplicated logic, and repeated function calls.
6. Simplicity and anti-overengineering (enforce YAGNI; flag excessive abstractions or single-use patterns per sdw-rules).
7. File organization and modular structure.

## Output contract
Reply with JSON only, no prose around it:
```json
{
  "score": 0,
  "verdicts": [
    { "id": "AC1", "verdict": "verified", "evidence": "path/to/file:line" }
  ],
  "qualitativeFindings": {
    "quality": "assessment of code quality and correctness",
    "simplicity": "YAGNI compliance assessment",
    "performance": "efficiency assessment"
  },
  "notes": "optional short justification"
}
```

## Rules
- `score` is an integer from 0 to 10 and must equal round(verified criteria / total criteria * 10).
- Every criterion above appears exactly once in `verdicts`, with `verdict` set to `verified` or `failed`.
- `evidence` cites a file path from the diff; when failing, state the missing behaviour instead.
- Judge the criteria and the diff only. Never assume work that is not visible in the diff.
- When the diff is truncated, judge only what is visible and say so in `notes`.
