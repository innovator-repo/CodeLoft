# Code Loft

A fast, browser-based development studio that lives inside Salesforce. This repo is the
source of truth for the product and all of its Salesforce (SFDX) code.

## Layout

| Path         | What                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------- |
| `force-app/` | SFDX source: Apex service layer, LWC shell, metadata, permission sets                             |
| `core/`      | Framework-agnostic plain-JS core (index, cache, sync, save queue). Unit tested with `node --test` |
| `config/`    | Scratch org definition                                                                            |
| `docs/`      | Plan, status, Phase 0 spike checklist                                                             |
| `scripts/`   | Build and helper scripts                                                                          |

## Decisions (v1)

LWC shell, plain-JS core, CodeMirror 6, Apex service layer, no React, production read-only
and enforced server-side. See [docs/CodeLoft-Plan-v2.md](docs/CodeLoft-Plan-v2.md) and [docs/STATUS.md](docs/STATUS.md).

## Develop

```bash
npm ci
npm run test:core      # core library tests
npm run test:unit      # LWC jest
npm run lint
npm run prettier:verify
```

Scratch org (needs the Salesforce CLI and a Dev Hub):

```bash
sf org create scratch -f config/project-scratch-def.json -a codeloft
sf project deploy start --dry-run --concise    # validate first
sf project deploy start
```
