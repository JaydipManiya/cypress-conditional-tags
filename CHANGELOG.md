# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).


## [2.0.1] - 2026-07-27

### Fixed
- Bug fixes


## [2.0.0] - 2026-07-26

## Overview
v2.0.0 makes tags a **first-class, queryable, validated system** — not just a passthrough value.
Four features ship together under a single theme: complete the tag model, make it queryable, and enforce the Cypress 15.10+ contract.

## Breaking Changes

### `Cypress.expose()` Migration

All internal `Cypress.env()` calls have been replaced with `Cypress.expose()` — the new Cypress 15.10+ API designed for public, non-sensitive plugin configuration values.

**What changed:**
- Every read of plugin config values now uses `Cypress.expose()` instead of `Cypress.env()`
- Test and example configs now include `allowCypressEnv: false` (strict mode) to prevent accidental `Cypress.env()` usage
- Peer dependency bumped to `>= 15.10.0`

**Migration:**

```js
// ? Before (v1.x)
--env conditionalTags=QA

// ? After (v2.0.0)
--expose conditionalTags=QA
```

```js
// cypress.config.js
export default defineConfig({
e2e: {
 allowCypressEnv: false,   // ? enforce strict mode
 setupNodeEvents(on, config) {
   setupNodeEvents(on, config, { specPattern: 'cypress/e2e/**/*.cy.js' })
 }
}
})
```

> If you are on Cypress < 15.10.0, stay on **cypress-conditional-tags v1.0.1**:
> ```bash
> npm install cypress-conditional-tags@1.0.1
> ```


## New Features

### 1. Version Guard in `setupSupport()`
`setupSupport()` now checks for the presence of `Cypress.expose` at startup and throws a clear, actionable error if it is missing (i.e. running on an older Cypress), instead of a cryptic `TypeError: Cypress.expose is not a function` buried mid-test.


### 2. Suite-Level Tag Inheritance
Tags declared on a `describe()` block are now **automatically inherited** by all nested `it()` tests. This works at any nesting depth.

**Rules:**
- Tags from all ancestor `describe()` blocks are merged with the test's own tags
- Duplicates are deduplicated while preserving insertion order
- Tests with no own tags still receive all ancestor describe tags


### 3. Cross-File Tag Query

**Effort:** Medium — Node-side file scanner + regex parser + `cy.task` bridge + new commands + unit tests

`setupNodeEvents` now accepts an optional `specPattern` option. At startup it **statically scans** all matching spec files (no test execution) and builds a tag registry mapping every tag to the tests that carry it.

**Three new `cy.task` commands are registered:**

| Command | Description |
|---|---|
| `cy.getTestsByTag('QA')` | All tests tagged `QA` across all spec files |
| `cy.getAllTaggedTests()` | All tests that have at least one tag |
| `cy.getAllTags()` | Sorted list of every unique tag in the suite |

**Usage in tests:**

```js
cy.getTestsByTag('PROD').then(tests => {
// [{ file: 'login.cy.js', title: '...', fullTitle: '...', tags: [...] }]
cy.log(`Found ${tests.length} PROD tests`)
})

cy.getAllTags().then(tags => {
// ['CRITICAL', 'PROD', 'STAGING', 'REGRESSION', 'SMOKE', ...]
})

cy.getAllTaggedTests().then(tests => {
// full list of every test that carries at least one tag
})
```


## Full Migration Checklist (v1.x.x -> v2.0.0)

- [ ] Upgrade Cypress to `>= 15.10.0`
- [ ] Replace `--env conditionalTags=...` with `--expose conditionalTags=...` in CLI / CI scripts
- [ ] Add `allowCypressEnv: false` to `cypress.config.js` (recommended)
- [ ] Pass `specPattern` to `setupNodeEvents` to enable cross-file tag queries (optional)
- [ ] Update any test assertions that checked for an empty tag array on tests nested inside a tagged `describe()` — they will now receive the inherited tags



## [1.0.1] - 2026-05-03

### Fixed
- Fixed typo in the getRunTime() method

## [1.0.0] - 2026-03-21

### Added
- Initial release of cypress-conditional-tags
- Runtime tag access in Cypress tests
- Synchronous API (`Cypress.Tags.get()`, `has()`, `hasAny()`, `hasAll()`)
- Asynchronous API (`cy.getTags()`, `cy.hasTag()`, `cy.hasAnyTag()`, `cy.hasAllTags()`)
- Tag inheritance from parent `describe` blocks
- Support for tags with numbers and underscores
- Full TypeScript definitions
- Comprehensive documentation and examples
- Test suite for plugin functionality

### Features
- Parse tags from test titles using `@tagname` syntax
- Store tags at runtime for conditional test logic
- Enable environment-specific test behavior
- Support for multiple tag checks (any/all)
- Clean test titles in output (tags removed)
- Preserve Cypress modifiers (`.only`, `.skip`)

### Documentation
- README.md with comprehensive usage guide
- QUICK_START.md for rapid setup
- ARCHITECTURE.md explaining internal design
- TESTING.md for testing the plugin
- Multiple example files demonstrating real-world usage

### Examples
- Basic usage examples
- Advanced usage scenarios (e-commerce, performance, security)
- Async command examples
- Custom command integration

### Compatibility
- Cypress >= 10.0.0
- Tested with Cypress 15.12.0
- Node.js >= 14.0.0
- Full TypeScript support

## [Unreleased]

### Planned
- Tag metadata support (priority, owner, etc.)
- Tag validation and warnings
- Integration with test reporters
- Tag-based test grouping
- Performance optimizations
- Additional examples and use cases

---

## Version History

### Version 1.0.0
First stable release with core functionality for runtime tag access in Cypress tests.