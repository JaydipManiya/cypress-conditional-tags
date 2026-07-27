/**
 * Cypress Conditional Tags Plugin
 * Access runtime tags (from CLI) and test tags (from config) inside test logic
 *
 * Requires Cypress >= 15.10.0
 * Uses Cypress.expose() for public/non-sensitive plugin configuration values.
 * See: https://docs.cypress.io/guides/references/migration-guide#Migrating-away-from-Cypressenv
 */

const testTagStore = new Map();

// Stack tracking the tags of currently executing describe() blocks.
// Each entry is an array of tags from one describe level.
// When a describe() opens it pushes its tags; when it closes it pops them.
const describeScopeStack = [];

/**
 * Collect all tags in scope for the currently executing context:
 * every describe ancestor's tags merged + the test's own tags.
 * @param {string[]} ownTags - tags declared directly on the it()
 * @returns {string[]} deduplicated merged tag list
 */
function mergeWithScopeTags(ownTags) {
  const inherited = describeScopeStack.flat();
  const merged    = [...inherited, ...ownTags];
  // Deduplicate while preserving order
  return [...new Set(merged)];
}

// -----------------------------------------------------------------------------
// RUNTIME TAG FUNCTIONS  (browser-side, reads CLI-passed expose values)
// -----------------------------------------------------------------------------

/**
 * Get the runtime tag passed via CLI
 * Supports both 'conditionalTags' (preferred) and 'grepTags' (fallback)
 * @returns {string|null}
 */
function getRuntimeTag() {
  const conditionalTags = Cypress.expose('conditionalTags');
  const grepTags        = Cypress.expose('grepTags');
  const tags            = conditionalTags || grepTags;

  if (!tags) return null;

  if (typeof tags === 'string') {
    return tags.split(/[+,]/)[0].trim();
  }

  return tags;
}

/**
 * Get all runtime tags passed via CLI
 * @returns {string[]}
 */
function getAllRuntimeTags() {
  const conditionalTags = Cypress.expose('conditionalTags');
  const grepTags        = Cypress.expose('grepTags');
  const tags            = conditionalTags || grepTags;

  if (!tags) return [];

  if (typeof tags === 'string') {
    return tags.split(/[+,]/).map(t => t.trim()).filter(Boolean);
  }

  if (Array.isArray(tags)) return tags;

  return [tags];
}

/**
 * Check if runtime tag matches the given tag
 * @param {string} tag
 * @returns {boolean}
 */
function isRuntimeTag(tag) {
  return getAllRuntimeTags().includes(tag);
}

/**
 * Check if runtime has any of the given tags
 * @param {...string} tags
 * @returns {boolean}
 */
function isAnyRuntimeTag(...tags) {
  const runtimeTags = getAllRuntimeTags();
  return tags.some(t => runtimeTags.includes(t));
}

/**
 * Check if runtime has all of the given tags
 * @param {...string} tags
 * @returns {boolean}
 */
function isAllRuntimeTags(...tags) {
  const runtimeTags = getAllRuntimeTags();
  return tags.every(t => runtimeTags.includes(t));
}

// -----------------------------------------------------------------------------
// TEST TAG FUNCTIONS  (browser-side, reads from testTagStore)
// -----------------------------------------------------------------------------

/**
 * Get tags for the current test (own tags + all ancestor describe tags)
 * @returns {string[]}
 */
function getTestTags() {
  const currentTest = cy.state('test');
  if (!currentTest) return [];

  const testId = currentTest.id || currentTest.title;
  return testTagStore.get(testId) || [];
}

/**
 * Check if current test has a specific tag
 * @param {string} tag
 * @returns {boolean}
 */
function hasTestTag(tag) {
  return getTestTags().includes(tag);
}

/**
 * Check if current test has any of the given tags
 * @param {...string} tags
 * @returns {boolean}
 */
function hasAnyTestTag(...tags) {
  const testTags = getTestTags();
  return tags.some(t => testTags.includes(t));
}

/**
 * Check if current test has all of the given tags
 * @param {...string} tags
 * @returns {boolean}
 */
function hasAllTestTags(...tags) {
  const testTags = getTestTags();
  return tags.every(t => testTags.includes(t));
}

/**
 * Check if current test matches the runtime tag
 * @returns {boolean}
 */
function matchesRuntimeTag() {
  const runtimeTags = getAllRuntimeTags();
  const testTags    = getTestTags();

  if (runtimeTags.length === 0) return true; // No runtime filter ? always passes

  return runtimeTags.some(rt => testTags.includes(rt));
}

/**
 * Store the fully-merged tag list for a test
 * @param {string}   testId
 * @param {string[]} tags
 */
function storeTestTags(testId, tags) {
  if (tags && tags.length > 0) {
    testTagStore.set(testId, tags);
  }
}

// -----------------------------------------------------------------------------
// WRAPPING HELPERS
// -----------------------------------------------------------------------------

/**
 * Wrap it() to capture own tags + inherit all ancestor describe tags.
 */
function wrapIt(originalIt) {
  return function(title, configOrFn, fn) {
    let config = {};
    let testFn = fn;

    if (typeof configOrFn === 'function') {
      testFn = configOrFn;
    } else if (configOrFn && typeof configOrFn === 'object') {
      config = configOrFn;
      testFn = fn;
    }

    const ownTags = config.tags || [];

    // Capture merged tags NOW (sync, during spec collection) while the
    // describeScopeStack still reflects all ancestor describe() tags.
    const mergedTags = mergeWithScopeTags(ownTags);

    return originalIt(title, config, function() {
      const currentTest = cy.state('test');
      if (currentTest) {
        const testId = currentTest.id || currentTest.title;
        storeTestTags(testId, mergedTags);
      }

      if (testFn) return testFn.call(this);
    });
  };
}

/**
 * Wrap describe() to push/pop its tags onto the describe scope stack
 * so all nested it() calls automatically inherit them.
 */
function wrapDescribe(originalDescribe) {
  return function(title, configOrFn, fn) {
    let config   = {};
    let suiteFn  = fn;

    if (typeof configOrFn === 'function') {
      suiteFn = configOrFn;
    } else if (configOrFn && typeof configOrFn === 'object') {
      config  = configOrFn;
      suiteFn = fn;
    }

    const suiteTags = config.tags || [];

    return originalDescribe(title, config, function() {
      // Push this suite's tags onto the stack before nested tests register
      describeScopeStack.push(suiteTags);

      try {
        if (suiteFn) suiteFn.call(this);
      } finally {
        // Always pop even if suiteFn throws
        describeScopeStack.pop();
      }
    });
  };
}

// -----------------------------------------------------------------------------
// NODE-SIDE: SPEC FILE SCANNER  (used inside setupNodeEvents)
// -----------------------------------------------------------------------------

/**
 * Extract { title, tags, describePath } entries from a spec file by static analysis.
 * Uses a simple line-by-line regex scan no runtime execution, no dependencies.
 *
 * Recognises patterns like:
 *   it('title', { tags: ['A', 'B'] }, ...)
 *   it("title", { tags: ["A"] }, ...)
 *   describe('Suite', { tags: ['X'] }, ...)
 *
 * @param {string} filePath - absolute path to the spec file
 * @param {string} [baseDir] - base directory for computing relative file paths (defaults to cwd)
 * @returns {Array<{file: string, title: string, fullTitle: string, tags: string[]}>}
 */
function scanSpecFile(filePath, baseDir) {
  // eval('require') is opaque to webpack's static analyser — webpack does not
  // parse eval() string contents, so it never finds 'fs' or 'path' as module
  // identifiers and never traverses their dependency trees.
  // At runtime this executes in the CJS module scope where require is defined.
  // These modules are only available in the Node process (setupNodeEvents).
  /* eslint-disable no-eval */
  const _req = eval('require');
  /* eslint-enable no-eval */
  const fs   = _req('fs');
  const path = _req('path');

  let source;
  try {
    source = fs.readFileSync(filePath, 'utf8');
  } catch (_) {
    return [];
  }

  const results      = [];
  const describeStack = []; // { title, tags }[]

  // Matches: it('title', { tags: ['A','B'] }, ...) or it('title', () => ...)
  const itRegex = /^\s*(?:it|test)\s*\(\s*(['"`])(.*?)\1\s*(?:,\s*\{([^}]*)\})?/;

  // Matches: describe('Suite', { tags: ['X'] }, ...) or describe('Suite', () => ...)
  const describeOpenRegex = /^\s*(?:describe|context)\s*\(\s*(['"`])(.*?)\1\s*(?:,\s*\{([^}]*)\})?/;

  // Closing brace that ends a describe block (very rough heuristic counts depth)
  const describeCloseRegex = /^\s*\}\s*\)\s*;?\s*$/;

  const lines = source.split('\n');

  for (const line of lines) {
    // -- describe open --------------------------------------------------------
    const dMatch = line.match(describeOpenRegex);
    if (dMatch) {
      const suiteTitle = dMatch[2];
      const suiteBody  = dMatch[3] || '';
      const suiteTags  = extractTagsFromConfigString(suiteBody);
      describeStack.push({ title: suiteTitle, tags: suiteTags });
      continue;
    }

    // -- describe close -------------------------------------------------------
    if (describeCloseRegex.test(line) && describeStack.length > 0) {
      describeStack.pop();
      continue;
    }

    // -- it() / test() --------------------------------------------------------
    const iMatch = line.match(itRegex);
    if (iMatch) {
      const testTitle  = iMatch[2];
      const testBody   = iMatch[3] || '';
      const ownTags    = extractTagsFromConfigString(testBody);

      // Merge inherited describe tags with own tags (deduplicated)
      const inheritedTags = describeStack.flatMap(d => d.tags);
      const allTags       = [...new Set([...inheritedTags, ...ownTags])];

      const describePath  = describeStack.map(d => d.title).join(' > ');
      const fullTitle     = describePath ? `${describePath} > ${testTitle}` : testTitle;
      const relFile       = path.relative(baseDir || process.cwd(), filePath);

      results.push({
        file:      relFile,
        title:     testTitle,
        fullTitle,
        tags:      allTags
      });
    }
  }

  return results;
}

/**
 * Extract string values from a { tags: [...] } config fragment.
 * Only handles string literals - ignores dynamic/variable tags (by design).
 * @param {string} configBody - the content between { and } in the it/describe config
 * @returns {string[]}
 */
function extractTagsFromConfigString(configBody) {
  const tagsMatch = configBody.match(/tags\s*:\s*\[([^\]]*)\]/);
  if (!tagsMatch) return [];

  const inside = tagsMatch[1];
  const tags   = [];
  const tagRe  = /['"`]([^'"`]+)['"`]/g;
  let m;
  while ((m = tagRe.exec(inside)) !== null) {
    tags.push(m[1]);
  }
  return tags;
}

/**
 * Scan all spec files matching a glob pattern and build a tag registry.
 * @param {string} specPattern - glob pattern relative to cwd (e.g. 'cypress/e2e/**\/*.cy.js')
 * @returns {Map<string, Array<{file,title,fullTitle,tags}>>} tag ? test entries
 */
function buildTagRegistry(specPattern, baseDir) {
  // eval('require') is opaque to webpack's static analyser — webpack does not
  // parse eval() string contents, so it never finds 'path' or 'glob' as module
  // identifiers and never traverses glob's node:* ESM dependecy tree.
  // At runtime this executes in the CJS module scope where require is defined.
  // These modules are only available in the Node process (setupNodeEvents).
  /* eslint-disable no-eval */
  const _req = eval('require');
  /* eslint-enable no-eval */
  const path       = _req('path');
  const globModule = _req('glob');
  const globFn     = globModule.sync || globModule;

  const registry = new Map();
  const cwd      = baseDir || process.cwd();

  // Resolve files matching pattern
  let files = [];
  try {
    files = globFn(specPattern, { nodir: true, cwd });
  } catch (_) {
    files = [];
  }

  for (const relFile of files) {
    const absFile = path.resolve(cwd, relFile);
    const entries = scanSpecFile(absFile, cwd);

    for (const entry of entries) {
      for (const tag of entry.tags) {
        if (!registry.has(tag)) registry.set(tag, []);
        registry.get(tag).push(entry);
      }
    }
  }

  return registry;
}

// -----------------------------------------------------------------------------
// PUBLIC NODE-SIDE SETUP
// -----------------------------------------------------------------------------

/**
 * Plugin setup function for cypress.config.js
 *
 * Accepts an optional options object:
 *   { specPattern: 'cypress/e2e/**\/*.cy.js' }
 *
 * When specPattern is provided, registers:
 *   cy.task('getTestsByTag', tag)   ? TestEntry[]
 *   cy.task('getAllTaggedTests', _)  ? TestEntry[]  (all tests that have any tag)
 *   cy.task('getAllTags', _)         ? string[]     (sorted list of unique tags)
 *
 * @param {Function} on
 * @param {object}   config
 * @param {object}   [options]
 * @param {string}   [options.specPattern]
 * @returns {object} config
 */
function setupNodeEvents(on, config, options = {}) {
  if (options.specPattern) {
    const projectRoot = (config && config.projectRoot) ? config.projectRoot : process.cwd();
    const registry = buildTagRegistry(options.specPattern, projectRoot);

    on('task', {
      /**
       * Return all tests that have the given tag.
       * @param {string} tag
       * @returns {Array<{file,title,fullTitle,tags}>}
       */
      getTestsByTag(tag) {
        return registry.get(tag) || [];
      },

      /**
       * Return all tests that have at least one tag.
       * @returns {Array<{file,title,fullTitle,tags}>}
       */
      getAllTaggedTests(_) {
        const seen = new Set();
        const all  = [];
        for (const entries of registry.values()) {
          for (const entry of entries) {
            const key = `${entry.file}::${entry.fullTitle}`;
            if (!seen.has(key)) {
              seen.add(key);
              all.push(entry);
            }
          }
        }
        return all;
      },

      /**
       * Return a sorted list of all unique tags found across all spec files.
       * @returns {string[]}
       */
      getAllTags(_) {
        return [...registry.keys()].sort();
      }
    });
  }

  return config;
}

// -----------------------------------------------------------------------------
// PUBLIC BROWSER-SIDE SETUP
// -----------------------------------------------------------------------------

/**
 * Support file setup function for cypress/support/e2e.js
 */
function setupSupport() {
  // -- Feature 1: Version guard ---------------------------------------------
  if (typeof Cypress.expose !== 'function') {
    throw new Error(
      '[cypress-conditional-tags] Cypress.expose() is not available.\n' +
      'This plugin (v2.0.0+) requires Cypress >= 15.10.0.\n' +
      'If you are on an older version of Cypress, please use cypress-conditional-tags v1.0.1 or earlier:\n' +
      '  npm install cypress-conditional-tags@1.0.1\n' +
      'Otherwise, upgrade Cypress to >= 15.10.0 to use this version of the plugin.'
    );
  }

  // -- Feature 2: Wrap it() - captures own tags + inherits describe tags ----
  if (typeof it !== 'undefined') {
    const originalIt = it;
    global.it   = wrapIt(originalIt);
    global.test = wrapIt(originalIt);

    ['only', 'skip'].forEach(modifier => {
      if (originalIt[modifier]) {
        global.it[modifier]   = wrapIt(originalIt[modifier]);
        global.test[modifier] = wrapIt(originalIt[modifier]);
      }
    });
  }

  // -- Feature 2: Wrap describe() - pushes/pops suite tags onto scope stack -
  if (typeof describe !== 'undefined') {
    const originalDescribe = describe;
    global.describe = wrapDescribe(originalDescribe);
    global.context  = wrapDescribe(originalDescribe);

    ['only', 'skip'].forEach(modifier => {
      if (originalDescribe[modifier]) {
        global.describe[modifier] = wrapDescribe(originalDescribe[modifier]);
        global.context[modifier]  = wrapDescribe(originalDescribe[modifier]);
      }
    });
  }

  // -- Async Cypress commands -----------------------------------------------
  Cypress.Commands.add('getRuntimeTag', () => cy.wrap(getRuntimeTag()));

  Cypress.Commands.add('getAllRuntimeTags', () => cy.wrap(getAllRuntimeTags()));

  Cypress.Commands.add('isRuntimeTag', (tag) => cy.wrap(isRuntimeTag(tag)));

  Cypress.Commands.add('getTestTags', () => cy.wrap(getTestTags()));

  Cypress.Commands.add('hasTestTag', (tag) => cy.wrap(hasTestTag(tag)));

  Cypress.Commands.add('matchesRuntimeTag', () => cy.wrap(matchesRuntimeTag()));

  // -- Feature 3: Cross-file tag query commands (bridge to cy.task) ---------
  Cypress.Commands.add('getTestsByTag', (tag) => {
    return cy.task('getTestsByTag', tag, { log: false });
  });

  Cypress.Commands.add('getAllTaggedTests', () => {
    return cy.task('getAllTaggedTests', null, { log: false });
  });

  Cypress.Commands.add('getAllTags', () => {
    return cy.task('getAllTags', null, { log: false });
  });

  // -- Synchronous Tags API -------------------------------------------------
  Cypress.Tags = {
    // Runtime tags (from CLI via --expose)
    getRuntime:    getRuntimeTag,
    getAllRuntime:  getAllRuntimeTags,
    isRuntime:     isRuntimeTag,
    isAnyRuntime:  isAnyRuntimeTag,
    isAllRuntime:  isAllRuntimeTags,

    // Test tags (own + inherited from describe ancestors)
    getTest:       getTestTags,
    hasTest:       hasTestTag,
    hasAnyTest:    hasAnyTestTag,
    hasAllTest:    hasAllTestTags,

    // Combined
    matchesRuntime: matchesRuntimeTag
  };
}

module.exports = {
  setupNodeEvents,
  setupSupport,
  // Runtime tag helpers (re-exported for direct import if needed)
  getRuntimeTag,
  getAllRuntimeTags,
  isRuntimeTag,
  isAnyRuntimeTag,
  isAllRuntimeTags,
  // Test tag helpers
  getTestTags,
  hasTestTag,
  hasAnyTestTag,
  hasAllTestTags,
  matchesRuntimeTag,
  // Node-side helpers (exported for testing)
  scanSpecFile,
  buildTagRegistry,
  extractTagsFromConfigString
};
