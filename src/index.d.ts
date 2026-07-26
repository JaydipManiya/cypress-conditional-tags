/**
 * TypeScript definitions for cypress-conditional-tags
 */

/** Metadata for a single test found by the static spec scanner */ 
interface TestEntry {
     /** Relative file path, e.g. "cypress/e2e/login.cy.js" */ 
     file: string;
     /** The it() title string */ 
     title: string;
     /** Full title including describe path, e.g. "Suite > test title" */ 
     fullTitle: string;
     /** All tags — own tags merged with ancestor describe tags */ 
     tags: string[];
}

declare namespace Cypress {
     interface Chainable {
          /**
          * Get the runtime tag passed via CLI (async)
          * @example
          * cy.getRuntimeTag().then(tag => {
          *   cy.log(`Runtime tag: ${tag}`)
          * })
          */
          getRuntimeTag(): Chainable<string | null>;

          /**
          * Get all runtime tags passed via CLI (async)
          * @example
          * cy.getAllRuntimeTags().then(tags => {
          *   expect(tags).to.include('IS_QA')
          * })
          */
          getAllRuntimeTags(): Chainable<string[]>;

          /**
          * Check if runtime tag matches the given tag (async)
          * @param tag - Tag to check
          * @example
          * cy.isRuntimeTag('IS_QA').then(matches => {
          *   if (matches) {
          *     cy.log('Running in QA mode')
          *   }
          * })
          */
          isRuntimeTag(tag: string): Chainable<boolean>;

          /**
          * Get tags for current test - includes own tags and all ancestor describe tags (async)
          * @example
          * cy.getTestTags().then(tags => {
          *   expect(tags).to.include('IS_QA')
          * })
          */
          getTestTags(): Chainable<string[]>;

          /**
          * Check if current test has a specific tag (async)
          * @param tag - Tag to check
          * @example
          * cy.hasTestTag('IS_QA').then(hasIt => {
          *   if (hasIt) {
          *     cy.log('Test is tagged with IS_QA')
          *   }
          * })
          */
          hasTestTag(tag: string): Chainable<boolean>;

          /**
          * Check if current test matches the runtime tag (async)
          * @example
          * cy.matchesRuntimeTag().then(matches => {
          *   if (matches) {
          *     cy.log('Test matches runtime tag!')
          *   }
          * })
          */
          matchesRuntimeTag(): Chainable<boolean>;

          /** 
           * Query all tests across spec files that have the given tag (async, requires specPattern in setupNodeEvents) 
           * @param tag - Tag to search for 
           * @example 
           * cy.getTestsByTag('IS_QA').then(tests => { 
           * cy.log(Found ${tests.length} tests tagged IS_QA) 
           * tests.forEach(t => cy.log(${t.file}: ${t.fullTitle})) 
           * }) 
           */ 
          getTestsByTag(tag: string): Chainable<TestEntry[]>; 
    
          /** 
           * Get all tests across spec files that have at least one tag (async, requires specPattern in setupNodeEvents) 
           * @example 
           * cy.getAllTaggedTests().then(tests => { 
           * cy.log(Total tagged tests: ${tests.length})
           * }) 
           */ 
          getAllTaggedTests(): Chainable<TestEntry[]>; 
    
          /** 
               * Get a sorted list of all unique tags found across all spec files (async, requires specPattern in setupNodeEvents) 
          * @example 
          * cy.getAllTags().then(tags => { 
          * cy.log(Available tags: ${tags.join(', ')}) 
          * }) 
          */ 
          getAllTags(): Chainable<string[]>; 
     }

     interface Tags {
     /**
     * Get the runtime tag passed via CLI (synchronous)
     * @returns The runtime tag or null
     * @example
     * const tag = Cypress.Tags.getRuntime()
     * if (tag === 'IS_QA') {
     *   cy.log('Running in QA mode')
     * }
     */
     getRuntime(): string | null;

     /**
     * Get all runtime tags passed via CLI (synchronous)
     * @returns Array of runtime tags
     * @example
     * const tags = Cypress.Tags.getAllRuntime()
     * cy.log(`Runtime tags: ${tags.join(', ')}`)
     */
     getAllRuntime(): string[];

     /**
     * Check if runtime tag matches the given tag (synchronous)
     * @param tag - Tag to check
     * @returns true if runtime tag matches
     * @example
     * if (Cypress.Tags.isRuntime('IS_QA')) {
     *   cy.log('Running in QA mode')
     * }
     */
     isRuntime(tag: string): boolean;

     /**
     * Check if runtime has any of the given tags (synchronous)
     * @param tags - Tags to check
     * @returns true if any tag matches
     * @example
     * if (Cypress.Tags.isAnyRuntime('IS_QA', 'IS_STAGING')) {
     *   cy.log('Running in QA or Staging')
     * }
     */
     isAnyRuntime(...tags: string[]): boolean;

     /**
     * Check if runtime has all of the given tags (synchronous)
     * @paramtags - Tags to check
     * @returns true if all tags match
     * @example
     * if (Cypress.Tags.isAllRuntime('IS_QA', 'SMOKE')) {
     *   cy.log('Running QA smoke tests')
     * }
     */
     isAllRuntime(...tags: string[]): boolean;

     /**
     * Get tags for current test from config (synchronous)
     * @returns Array of test tags
     * @example
     * const tags = Cypress.Tags.getTest()
     * cy.log(`Test tags: ${tags.join(', ')}`)
     */
     getTest(): string[];

     /**
     * Check if current test has a specific tag (synchronous)
     * @param tag - Tag to check
     * @returns true if test has the tag
     * @example
     * if (Cypress.Tags.hasTest('IS_QA')) {
     *   cy.log('Test is tagged with IS_QA')
     * }
     */
     hasTest(tag: string): boolean;

     /**
     * Check if current test has any of the given tags (synchronous)
     * @param tags - Tags to check
     * @returns true if test has any tag
     * @example
     * if (Cypress.Tags.hasAnyTest('IS_QA', 'IS_GA')) {
     *   cy.log('Test has QA or GA tag')
     * }
     */
     hasAnyTest(...tags: string[]): boolean;

     /**
     * Check if current test has all of the given tags (synchronous)
     * @param tags - Tags to check
     * @returns true if test has all tags
     * @example
     * if (Cypress.Tags.hasAllTest('IS_QA', 'SMOKE')) {
     *   cy.log('Test has both QA and SMOKE tags')
     * }
     */
     hasAllTest(...tags: string[]): boolean;

     /**
     * Check if current test matches the runtime tag (synchronous)
     * @returns true if test has the runtime tag
     * @example
     * if (Cypress.Tags.matchesRuntime()) {
     *   cy.log('Test matches the runtime tag!')
     * }
     */
     matchesRuntime(): boolean;
     }

     interface CypressStatic {
     /**
     * Tag utility functions for runtime and test tag access
     */
     Tags:Tags;
     }
}

/** Options for setupNodeEvents */ 
interface SetupNodeEventsOptions {
     /** 
      * Glob pattern pointing at your spec files, relative to project root. 
      * When provided, enables cy.getTestsByTag(), cy.getAllTaggedTests(), cy.getAllTags(). 
      * @example 'cypress/e2e/**\/*.cy.js' 
      */ 
      specPattern?: string;
}

/**
* Plugin configuration for cypress.config.js
* @param options.specPattern — enables cross-file tag query tasks
*/
export function setupNodeEvents(
     on: Cypress.PluginEvents,
     config: Cypress.PluginConfigOptions,
     options?: SetupNodeEventsOptions
): Cypress.PluginConfigOptions;

/**
 * Support file setup for cypress/support/e2e.js
 * Call this function to enable runtime tag access
 */
export function setupSupport(): void;

/**
 * Get the runtime tag passed via CLI
 * @returns The runtime tag or null
 */
export function getRuntimeTag(): string | null;

/**
 * Get all runtime tags passed via CLI
 * @returns Array of runtime tags
 */
export function getAllRuntimeTags(): string[];

/**
 * Check if runtime tag matches the given tag
 * @param tag - Tag to check
 * @returns true if runtime tag matches
 */
export function isRuntimeTag(tag: string): boolean;

/**
 * Check if runtime has any of the given tags
 * @param tags - Tags to check
 * @returns true if any tag matches
 */
export function isAnyRuntimeTag(...tags: string[]): boolean;

/**
 * Check if runtime has all of the given tags
 * @param tags - Tags to check
 * @returns true if all tags match
 */
export function isAllRuntimeTags(...tags: string[]): boolean;

/**
 * Get tags for current test from config
 * @returns Array of test tags
 */
export function getTestTags(): string[];

/**
 * Check if current test has a specific tag
 * @param tag - Tag to check
 * @returns true if test has the tag
 */
export function hasTestTag(tag: string): boolean;

/**
 * Check if current test has any of the given tags
 * @param tags - Tags to check
 * @returns true if test has any tag
 */
export function hasAnyTestTag(...tags: string[]): boolean;

/**
 * Check if current test has all of the given tags
 * @param tags - Tags to check
 * @returns true if test has all tags
 */
export function hasAllTestTags(...tags: string[]): boolean;

/**
 * Check if current test matches the runtime tag
 * @returns true if test has the runtime tag
 */
export function matchesRuntimeTag(): boolean;

/** 
* Scan a single spec file and return all discovered test entries (Node-side helper) 
* @param filePath - absolute path to the spec file 
*/ 
export function scanSpecFile(filePath: string): TestEntry[];
   
/** 
 * Build a tag registry by scanning all spec files matching a glob pattern (Node-side helper) 
 * @param specPattern - glob pattern relative to cwd 
 */ 
export function buildTagRegistry(specPattern: string): Map<string, TestEntry[]>;
   
/** 
 * Extract tag string values from a config object fragment (Node-side helper) 
 * @param configBody - the text between { } in an it/describe config argument 
 */ 
export function extractTagsFromConfigString(configBody: string): string[];
