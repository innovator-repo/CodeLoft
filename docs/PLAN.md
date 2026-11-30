# Code Loft: Enterprise In-Org Development Studio for Salesforce

Status: Planning (high-level analysis, implementation-ready)
Target users: Salesforce developers on laptops/desktops (mobile is out of scope)
Date: 30 Nov 2026

> Items marked **[VERIFY]** come from platform knowledge and must be confirmed in the Phase 0 spike before they are treated as fact.

---

## 1. Vision and goals

**Vision:** A fast, beautiful, browser-based development studio that lives inside Salesforce. It does not depend on a local IDE, a workspace retrieve, or a cloud container spin-up.

**Problem it solves**

- Local IDE installation is not permitted by company policy.
- Cloud-hosted IDEs retrieve metadata into a workspace each session and lose it when the tab closes. Startup is slow.
- The Developer Console is fast but dated, weak at LWC, and has limited editing, search and session handling.

**Goals**

1. Type a name, get the file. No retrieve step, no perceived wait.
2. Edit Apex classes, triggers, Visualforce pages/components, LWC and Aura bundles in one place.
3. Debug: logs, anonymous Apex, test runs, coverage.
4. Enterprise grade: installable in any scratch org, sandbox or production, with environment-aware permissions and an audit trail.
5. Top-notch UI: smooth, modern, consistent, developer-oriented dark theme (plus light).
6. Generic and portable: no dependency on any specific client org or proprietary framework.

**Non-goals (v1)**

- Mobile/tablet layouts.
- Replacing a full local IDE (no full language server, no local Node tooling).
- Direct code editing in production (blocked by design, see section 6).

---

## 2. Principles

1. **Index locally, fetch lazily.** Names are cached in the browser. Bodies are fetched only on open.
2. **Never block the editor.** Compile, save and sync run in the background with visible status.
3. **Server-enforced security.** Every restriction is enforced in Apex, never only in the UI.
4. **Boring, supported platform pieces first** (packages, permission sets, custom metadata, Named Credentials).
5. **Framework-agnostic core.** The data layer is plain JavaScript modules, so the UI shell can change without rewriting logic.

---

## 3. Architecture

### 3.1 Layers

```
+----------------------------------------------------------+
|  UI shell (LWC)                                          |
|  Command palette | Explorer | Tabs | Editor | Panels     |
+----------------------------+-----------------------------+
|  Core library (plain JS modules, no UI dependency)       |
|  Index | Cache | Sync | Save queue | Diff/Merge | Search  |
|  Language services (parser, completion, diagnostics)     |
+----------------------------+-----------------------------+
|  Apex service layer (secured, permission-checked)        |
|  Read service | Write service | Debug | Test | Audit     |
+----------------------------+-----------------------------+
|  Salesforce platform                                     |
|  SOQL on metadata | Tooling API | REST | Named Credential |
+----------------------------------------------------------+
```

### 3.2 Why this is fast

| Operation                 | Mechanism                                                | Target          |
| ------------------------- | -------------------------------------------------------- | --------------- |
| Open app (returning user) | Restore tabs from local cache, then verify in background | < 1 s to usable |
| Search file by name       | In-memory fuzzy index in the browser                     | < 30 ms         |
| Open cached file          | IndexedDB read, then background timestamp check          | < 100 ms        |
| Open uncached file        | Single-record fetch by Id                                | < 600 ms        |
| Switch tabs               | Editor state kept in memory                              | < 50 ms         |
| Save                      | Optimistic UI, queued background compile                 | UI never blocks |

### 3.3 Read path (no callout needed)

- Apex classes, triggers, Visualforce pages and components can be queried from Apex with SOQL (Id, Name, ApiVersion, Body, LastModifiedDate). No callout, no Named Credential, lowest latency. **[VERIFY]** body size limits and behavior for managed-package code (hidden bodies).
- LWC and Aura bundles are read through the Tooling API (callout). **[VERIFY]** object availability and field set in the target API version.

### 3.4 Write path

- Writes go through the Tooling API from Apex using a Named Credential (External Credential, OAuth to the same org).
- Apex: container/member/async-request flow, which returns line and column compile errors. Direct update of the class body is the fallback. **[VERIFY]** which route returns better diagnostics.
- Visualforce: update page/component record.
- LWC/Aura: create/update bundle resources. **[VERIFY]** behavior and limits for LWC resources.
- Optimistic concurrency: every save carries the last known modified timestamp. If the server copy changed, the user sees a diff and merge screen.

### 3.5 Sync strategy

- First load: lightweight metadata list (Id, Name, type, ApiVersion, LastModifiedDate, LastModifiedBy), no bodies.
- Ongoing: delta sync every 30-60 s using "modified since last sync". Triggered immediately on window focus.
- Deletes: periodic reconciliation of Id lists (cheap).
- Cache is keyed by org Id and user Id, and cleared on logout or on org switch.

### 3.6 Salesforce limits to design around

| Limit                                          | Impact                       | Mitigation                                            |
| ---------------------------------------------- | ---------------------------- | ----------------------------------------------------- |
| 100 callouts per transaction, 120 s cumulative | Batch writes                 | One logical save = one callout where possible         |
| Sync heap 6 MB                                 | Large bodies, search results | Return only what is needed; paginate                  |
| Compile of large orgs is slow                  | Save latency                 | Background save, `checkOnly` validate                 |
| Tooling API production restrictions            | No code writes in production | Intended; see section 6                               |
| Lightning Web Security                         | Web workers, dynamic code    | Use libraries proven under LWS; **[VERIFY]** in spike |
| API request allocation                         | Polling cost                 | Delta sync only; back off when idle                   |

---

## 4. Feature scope

### 4.1 Workbench

- **Command palette** (Ctrl+P files, Ctrl+Shift+P commands, Ctrl+Shift+F global search).
- **Explorer** grouped by type (Apex, Triggers, VF, LWC, Aura), with recents and favorites.
- **Multi-tab editor** with split view and persistent session.
- **Editor features:** syntax highlighting for Apex, JS, HTML, CSS, VF, JSON, XML; bracket matching; folding; multi-cursor; find/replace; format; minimap (optional).
- **Problems panel** with clickable diagnostics.
- **Status bar:** org name, environment badge, API version, save/compile state, sync state.

### 4.2 Language services (best effort, honest scope)

- **Syntax diagnostics** instantly in the browser via a bundled Apex grammar/parser. **[VERIFY]** parser choice and bundle size.
- **Completion** from three sources: (a) a static index of standard Apex namespaces, (b) org schema from describe calls (objects, fields, relationships), (c) your own classes from symbol tables. Expect roughly 70-80% of everyday completion, not a full language server.
- **Go to definition / find usages** across org classes using the index.
- **Semantic errors** come from the server compile, shown asynchronously.
- Optional later: a hosted language server (only if policy allows code to leave Salesforce).

### 4.3 LWC

- Edit HTML/JS/CSS/meta files as one bundle.
- Local in-browser compile and preview with mock data and wire adapters for fast UI iteration. **[VERIFY]** feasibility of the LWC compiler under LWS.
- "Real preview" on a host page after deploy.
- Jest: triggered via the CI pipeline and results surfaced in the app (asynchronous, not instant).

### 4.4 Debug and test

- Debug log levels, trace flag management, live log viewer with filters (SOQL, DML, limits, exceptions), log search.
- Anonymous Apex runner with history.
- Run tests (class, method, suite), results tree, coverage overlay in the editor, failed-test jump to line.
- Limits dashboard from a log (SOQL count, DML, CPU).

### 4.5 Quality of life

- Local history per file (snapshots on each save).
- Snippets and templates (trigger framework, selector, test class).
- Keyboard shortcut map, with a VS Code-style default keymap.
- Theme and font settings.
- Optional source-control integration (section 8).

---

## 5. UI and design system

**Design direction:** a calm, high-contrast, developer-oriented dark theme as the default, with a matching light theme. Smooth, quick transitions. No visual noise.

### 5.1 Themes

| Theme                       | Intent                                                |
| --------------------------- | ----------------------------------------------------- |
| **Loft Midnight** (default) | Deep blue-black surfaces, low-glare, one clear accent |
| **Loft Daylight**           | Clean light neutral, same accent                      |
| **Loft High Contrast**      | Accessibility-first                                   |

### 5.2 Tokens (illustrative starting palette, to be tuned)

- Surface 0 `#0B0F17`, Surface 1 `#111826`, Surface 2 `#18212F`, Border `#243044`
- Text primary `#E6EAF2`, secondary `#9AA6BA`
- Accent `#5B8CFF` (focus, selection), success `#3DD68C`, warning `#F5B94A`, error `#FF6B6B`
- Syntax colors tuned for contrast ratio 4.5:1 or better.
- Typography: UI font Inter-class sans; code font JetBrains Mono-class monospace with ligatures optional (both open licenses, shipped as static resources).
- Spacing 4 px grid; radii 6/10 px; subtle elevation, no heavy shadows.

### 5.3 Layout

```
+-----+----------------+-------------------------------------+
| Act | Explorer /     |  Tabs                               |
| ivi | Search /       |  Editor (split-capable)             |
| ty  | Tests / Logs   |                                     |
| bar |                +-------------------------------------+
|     |                |  Panel: Problems | Logs | Tests | Out |
+-----+----------------+-------------------------------------+
| Status bar: env badge | org | API | sync | compile | cursor |
+------------------------------------------------------------+
```

### 5.4 Motion and polish

- 120-180 ms ease-out transitions; no layout jank; respect reduced-motion setting.
- Virtualized lists (explorer, search results, logs) so large orgs stay at 60 fps.
- Skeleton states, never blank spinners; inline toasts for save/compile results.
- Environment badge always visible (green sandbox, amber scratch/dev, red production read-only).

### 5.5 Accessibility

Keyboard-complete navigation, screen-reader labels, focus rings, WCAG AA contrast, high-contrast theme.

---

## 6. Security, permissions and environment safety

### 6.1 Environment modes

Determined server-side at runtime (organization type and a Custom Metadata setting):

| Environment                     | Default mode                                  |
| ------------------------------- | --------------------------------------------- |
| Scratch org / Developer Edition | Read-Write                                    |
| Sandbox                         | Read-Write (admin can downgrade to Read-Only) |
| Production                      | **Read-Only, hard-enforced**                  |

Production is read-only for three independent reasons: (1) platform restrictions on direct code writes **[VERIFY]**, (2) a server-side guard in our Apex write service that refuses writes when the org is production, regardless of permissions, (3) no write endpoints are even called from the UI in that mode.

### 6.2 Permission model

Custom permissions plus permission sets, checked in Apex on every call:

| Permission set          | Can do                                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------------------------- |
| **Code Loft Viewer**    | Open, search, read code and logs                                                                        |
| **Code Loft Developer** | Viewer + edit, save, run tests, anonymous Apex, manage own trace flags                                  |
| **Code Loft Admin**     | Developer + settings, environment mode, audit view, manage others' trace flags, enable/disable features |

Notes:

- Standard platform permissions (for example, who may author Apex) still apply as an additional layer.
- Sharing and field-level security respected for any data queries made through the tool.
- Anonymous Apex is a separate, individually grantable custom permission and is disabled by default.

### 6.3 Audit trail

A custom object (or big object if volume demands) recording: user, org, time, action (open, save, delete, run), target component, result, and a content hash. Retention is configurable. Admins get a report and dashboard. Saves also store a diff reference for forensics.

### 6.4 Credential and connection security

- Named Credential with External Credential (OAuth) to the same org; permission set grants principal access. No tokens in custom settings or code.
- Post-install setup wizard validates and tests the connection.
- Least privilege: the connected principal needs only the API and metadata permissions required.
- Do not rely on session Id from Apex in Lightning contexts.

### 6.5 Threat considerations

| Risk                                       | Control                                                                                    |
| ------------------------------------------ | ------------------------------------------------------------------------------------------ |
| Code tampering by an unauthorized user     | Server-side permission and mode checks; audit log                                          |
| Accidental production edit                 | Hard production guard                                                                      |
| Stale overwrite                            | Optimistic concurrency with merge screen                                                   |
| Sensitive code exposure via browser cache  | Cache scoped per user/org, cleared on logout, optional "no persistent cache" admin setting |
| Injection via file contents rendered in UI | Strict output encoding; no eval of user content outside the preview sandbox                |
| Third-party library supply chain           | Pinned, vendored, license-reviewed static resources                                        |

---

## 7. Packaging and deployment

- Ship as a **second-generation package** (unlocked for in-house use, managed if distributed beyond the company). **[VERIFY]** which fits your governance and whether a security review is needed.
- Contents: LWC bundles, Apex service classes and tests, custom objects/metadata, permission sets, custom permissions, static resources (editor, fonts, language data), a Lightning app, tabs, and a setup wizard.
- Install path: scratch org (CI-created) → sandboxes → production, same artifact version everywhere.
- Production install is safe because the app opens in read-only mode there.
- Versioning: semantic versions, release notes, upgrade-safe data model, no destructive changes without deprecation.
- Setup wizard steps: create/verify External Credential principal → assign permission sets → test connection → choose mode → warm the index.

---

## 8. Source control and pipeline integration (optional module)

- Commit from the app to a Git host through its REST API using a Named Credential and a scoped token.
- Flow: edit → save to org (sandbox) → "Commit" creates a branch/PR with the changed files → the existing CI/CD pipeline validates and promotes.
- Diff view between org copy and repository copy.
- Pipeline results (build, tests, Jest) shown back inside the app.
- Because it is a generic REST integration, no specific vendor is required.

---

## 9. Data model (summary)

| Object / metadata                | Purpose                                                                |
| -------------------------------- | ---------------------------------------------------------------------- |
| `CodeLoft_Setting__mdt`          | Environment mode, feature flags, limits, sync intervals                |
| `CodeLoft_Audit__c`              | Audit records                                                          |
| `CodeLoft_Session__c` (per user) | Open tabs, layout, preferences (optional server backup of local state) |
| Custom permissions               | `CodeLoft_Edit`, `CodeLoft_Run_Anonymous`, `CodeLoft_Admin`            |
| Permission sets                  | Viewer, Developer, Admin                                               |

---

## 10. Technology choices

| Area        | Choice                                     | Reason / alternative                                                                             |
| ----------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| UI shell    | LWC                                        | Native, supported, least policy risk                                                             |
| Editor      | CodeMirror 6                               | Small, modular, performs well under restrictive runtimes; Monaco is heavier and worker-dependent |
| Local store | IndexedDB                                  | Large, async, per-origin                                                                         |
| Search      | In-memory index with trigram/fuzzy scoring | Instant                                                                                          |
| Parser      | Bundled grammar-based parser               | Instant syntax feedback                                                                          |
| Backend     | Apex service layer                         | Central permission and audit enforcement                                                         |

The core library stays framework-agnostic, so a different UI shell could be swapped in later if needed.

---

## 11. Performance budgets and quality gates

| Metric                                        | Budget                    |
| --------------------------------------------- | ------------------------- |
| Initial JS payload (excluding cached statics) | < 1.5 MB gzipped          |
| Time to interactive (warm)                    | < 1 s                     |
| Name search latency                           | < 30 ms at 10k components |
| Open cached file                              | < 100 ms                  |
| Memory                                        | < 400 MB with 30 tabs     |
| Frame rate during typing/scroll               | 60 fps                    |

Quality gates: Apex tests at 90%+ coverage with bulk and negative cases, Jest for core library, accessibility audit, security review, and load tests against a large org.

---

## 12. Delivery plan

| Phase                | Scope                                                                                                                                                    | Rough effort |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| **0 Spike**          | Prove: self-callout via Named Credential, Tooling write on one class, LWC resource write, CodeMirror under LWS, parser bundle, production guard behavior | 3-5 days     |
| **1 Foundation**     | Package skeleton, permissions, settings, audit, setup wizard, design system                                                                              | 1-2 weeks    |
| **2 Core editor**    | Index, cache, sync, palette, explorer, tabs, Apex/VF edit and save with diagnostics, conflict merge                                                      | 3 weeks      |
| **3 Debug and test** | Logs, trace flags, anonymous Apex, test runner, coverage                                                                                                 | 2 weeks      |
| **4 LWC**            | Bundle editing, local preview, real preview                                                                                                              | 2-3 weeks    |
| **5 Intelligence**   | Completion, go-to-definition, usages, snippets                                                                                                           | 2-3 weeks    |
| **6 Source control** | Git REST integration, diff, pipeline status                                                                                                              | 1-2 weeks    |
| **7 Hardening**      | Performance, accessibility, security review, docs, pilot                                                                                                 | 2 weeks      |

Estimated total: about 3-4 months for one focused developer; faster with two. A useful MVP (phases 0-3) lands in roughly 6-8 weeks.

---

## 13. Risks and mitigations

| Risk                                                      | Likelihood      | Mitigation                                                             |
| --------------------------------------------------------- | --------------- | ---------------------------------------------------------------------- |
| LWC editing/preview APIs behave differently than expected | Medium          | Phase 0 spike; fallback to bundle-level read/edit without live preview |
| Editor or parser blocked by Lightning Web Security        | Medium          | Test in spike; choose libraries without workers                        |
| Save/compile latency feels slow                           | High (platform) | Background saves, optimistic UI, honest status                         |
| Large orgs make index heavy                               | Medium          | Virtualization, delta sync, per-type lazy lists                        |
| Policy objects to in-org code editing                     | Medium          | Read-only mode, audit, admin kill switch, documented controls          |
| Platform changes break unsupported endpoints              | Low-Medium      | Version-pin API, feature flags, contract tests                         |

---

## 14. Open decisions

1. Package type: unlocked (internal) vs managed (distributable).
2. Is Git integration in v1 or v2?
3. Persist cache in the browser, or offer an admin "no persistent cache" policy by default?
4. Is anonymous Apex allowed in sandboxes by default?
5. Theme name and brand details for Code Loft (logo, accent color).
6. Is a hosted language server permissible at all, or must everything stay inside Salesforce?

---

## 15. Phase 0 spike checklist (do this first)

- [ ] Named Credential + External Credential self-callout works from Apex
- [ ] SOQL read of ApexClass/ApexTrigger/ApexPage bodies from Apex (sizes, managed code)
- [ ] Tooling write of one Apex class with line/column compile errors
- [ ] Tooling read/write of an LWC bundle and its resources
- [ ] CodeMirror 6 rendering and typing performance under LWS
- [ ] Apex parser bundle size and runtime under LWS
- [ ] IndexedDB access and quota behavior in the Lightning container
- [ ] Production behavior: confirm writes are refused and our guard also refuses
- [ ] Measure: cold open, warm open, search latency on a large sandbox

---

## 16. Handoff summary (for resuming later)

- **Project:** Code Loft, in-org Salesforce dev studio for laptops; replaces slow retrieve-based cloud IDEs.
- **Decided:** name Code Loft; enterprise grade; deployable to scratch/sandbox/prod; production is read-only and server-enforced; permission sets (Viewer, Developer, Admin); dark developer theme plus light; generic, no vendor-specific dependency.
- **Core approach:** local name index + lazy body fetch + background save; SOQL reads in Apex, Tooling API writes via Named Credential; CodeMirror 6 in LWC; audit trail; optional Git REST commit.
- **Known gaps:** no full language server, no instant Jest, server compile wait cannot be removed (only hidden).
- **Next step:** run the Phase 0 spike (section 15), then confirm package type and policy on external services.
