# Status

## Done (no org needed)

- Repo skeleton, CI (prettier, eslint, core tests, LWC jest)
- Phase 1: custom permissions (Edit, Run_Anonymous, Admin), permission sets (Viewer, Developer, Admin),
  `CodeLoft_Setting__mdt` with a Default record, `CodeLoft_Audit__c`, Apex `CodeLoftEnvironment`
  (production always read only), `CodeLoftSecurity`, `CodeLoftAudit`, design tokens (Midnight, Daylight, Contrast)
- Phase 2 (client side): core lib (fuzzy file index, scoped cache with IndexedDB store, delta syncer,
  optimistic save queue with conflicts), LWC shell `codeloftApp` (explorer search, environment badge)

## Not verified

Apex, metadata XML and permission sets have never been deployed. There is no org or `sf` CLI in
the build container. Run `sf project deploy start --dry-run` and the Apex tests first.

## Phase 0 spike (plan section 15), all still [VERIFY], all need an org

- [ ] Named Credential and External Credential self-callout
- [ ] SOQL read of ApexClass/Trigger/Page bodies (sizes, managed code)
- [ ] Tooling write of an Apex class with line/column errors
- [ ] LWC bundle read/write via Tooling API
- [ ] CodeMirror 6 under LWS
- [ ] Apex parser bundle size and runtime under LWS
- [ ] IndexedDB quota in Lightning
- [ ] Production write refusal (platform and our guard)
- [ ] Cold/warm open and search latency on a large sandbox

Also [VERIFY]: org-type values in `isProductionOrg`, and the API version 65.0 choice.

## Next

Apex read service (ApexClass/Trigger/Page list and body), tabs and command palette UI,
CodeMirror integration, Apex write service (needs the Tooling spike).
