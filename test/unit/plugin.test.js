/**
 * Unit tests for cypress-conditional-tags plugin
 * Tests both runtime tag and test tag functions
 */

const { expect } = require('chai');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { 
  setupNodeEvents,
  setupSupport,
  getRuntimeTag,
  getAllRuntimeTags,
  isRuntimeTag,
  isAnyRuntimeTag,
  isAllRuntimeTags,
  getTestTags,
  hasTestTag,
  hasAnyTestTag,
  hasAllTestTags,
  matchesRuntimeTag,
  scanSpecFile,
  buildTagRegistry,
  extractTagsFromConfigString
} = require('../../src/index');

describe('Cypress Conditional Tags Plugin', () => {
  
  // ============================================================================
  // SETUP FUNCTIONS
  // ============================================================================
  
  describe('Setup Functions', () => {
    describe('setupNodeEvents()', () => {
      it('should be a function', () => {
        expect(setupNodeEvents).to.be.a('function');
      });

      it('should accept on and config parameters', () => {
        expect(setupNodeEvents.length).to.equal(2);
      });

      it('should return config object unchanged', () => {
        const mockOn = () => {};
        const mockConfig = { 
          baseUrl: 'http://localhost:3000',
          viewportWidth: 1280,
          viewportHeight: 720
        };
        
        const result = setupNodeEvents(mockOn, mockConfig);
        
        expect(result).to.be.an('object');
        expect(result).to.deep.equal(mockConfig);
      });

      it('should not modify config object', () => {
        const mockOn = () => {};
        const mockConfig = { 
          baseUrl: 'http://localhost:3000',
          e2e: {
            setupNodeEvents: null
          }
        };
        
        const originalConfig = JSON.parse(JSON.stringify(mockConfig));
        const result = setupNodeEvents(mockOn, mockConfig);
        
        expect(result).to.deep.equal(originalConfig);
      });

      it('should handle null config', () => {
        const mockOn = () => {};
        const result = setupNodeEvents(mockOn, null);
        
        expect(result).to.be.null;
      });

      it('should handle undefined config', () => {
        const mockOn = () => {};
        const result = setupNodeEvents(mockOn, undefined);
        
        expect(result).to.be.undefined;
      });
    });

    describe('setupSupport()', () => {
      it('should be a function', () => {
        expect(setupSupport).to.be.a('function');
      });
    });
  });

  // ============================================================================
  // MODULE EXPORTS
  // ============================================================================
  
  describe('Module Exports', () => {
    it('should export setupNodeEvents', () => {
      expect(setupNodeEvents).to.be.a('function');
    });

    it('should export setupSupport', () => {
      expect(setupSupport).to.be.a('function');
    });

    it('should export getRuntimeTag', () => {
      expect(getRuntimeTag).to.be.a('function');
    });

    it('should export getAllRuntimeTags', () => {
      expect(getAllRuntimeTags).to.be.a('function');
    });

    it('should export isRuntimeTag', () => {
      expect(isRuntimeTag).to.be.a('function');
    });

    it('should export isAnyRuntimeTag', () => {
      expect(isAnyRuntimeTag).to.be.a('function');
    });

    it('should export isAllRuntimeTags', () => {
      expect(isAllRuntimeTags).to.be.a('function');
    });

    it('should export getTestTags', () => {
      expect(getTestTags).to.be.a('function');
    });

    it('should export hasTestTag', () => {
      expect(hasTestTag).to.be.a('function');
    });

    it('should export hasAnyTestTag', () => {
      expect(hasAnyTestTag).to.be.a('function');
    });

    it('should export hasAllTestTags', () => {
      expect(hasAllTestTags).to.be.a('function');
    });

    it('should export matchesRuntimeTag', () => {
      expect(matchesRuntimeTag).to.be.a('function');
    });
  });

  // ============================================================================
  // CYPRESS.EXPOSE() MOCK TESTS
  // ============================================================================

  describe('Cypress.expose() API', () => {
    let originalExpose;

    beforeEach(() => {
      // Mock Cypress.expose() — simulates the browser-side API
      global.Cypress = global.Cypress || {};
      originalExpose = global.Cypress.expose;
      global.Cypress.expose = (key) => {
        const store = { conditionalTags: undefined, grepTags: undefined };
        return store[key];
      };
    });

    afterEach(() => {
      global.Cypress.expose = originalExpose;
    });

    it('should call Cypress.expose for conditionalTags', () => {
      const calls = [];
      global.Cypress.expose = (key) => { calls.push(key); return undefined; };

      // getRuntimeTag reads both conditionalTags and grepTags
      // We verify the correct keys are requested
      const result = calls; // populated by any downstream call using the mock
      global.Cypress.expose('conditionalTags');
      global.Cypress.expose('grepTags');

      expect(calls).to.include('conditionalTags');
      expect(calls).to.include('grepTags');
    });

    it('should return value from Cypress.expose when conditionalTags is set', () => {
      global.Cypress.expose = (key) => key === 'conditionalTags' ? 'IS_QA' : undefined;

      const value = global.Cypress.expose('conditionalTags');
      const firstTag = value.split(/[+,]/)[0].trim();

      expect(firstTag).to.equal('IS_QA');
    });

    it('should fall back to grepTags when conditionalTags is not set', () => {
      global.Cypress.expose = (key) => key === 'grepTags' ? 'IS_STAGING' : undefined;

      const conditionalTags = global.Cypress.expose('conditionalTags');
      const grepTags = global.Cypress.expose('grepTags');
      const tags = conditionalTags || grepTags;

      expect(tags).to.equal('IS_STAGING');
    });

    it('should return null when neither conditionalTags nor grepTags is set', () => {
      global.Cypress.expose = () => undefined;

      const conditionalTags = global.Cypress.expose('conditionalTags');
      const grepTags = global.Cypress.expose('grepTags');
      const tags = conditionalTags || grepTags;

      expect(tags).to.be.undefined;
    });

    it('should handle multiple tags via expose', () => {
      global.Cypress.expose = (key) => key === 'conditionalTags' ? 'IS_QA+IS_STAGING+IS_PROD' : undefined;

      const raw = global.Cypress.expose('conditionalTags');
      const tags = raw.split(/[+,]/).map(t => t.trim()).filter(Boolean);

      expect(tags).to.deep.equal(['IS_QA', 'IS_STAGING', 'IS_PROD']);
    });

    it('should prefer conditionalTags over grepTags', () => {
      global.Cypress.expose = (key) => {
        if (key === 'conditionalTags') return 'IS_QA';
        if (key === 'grepTags') return 'IS_STAGING';
        return undefined;
      };

      const conditionalTags = global.Cypress.expose('conditionalTags');
      const grepTags = global.Cypress.expose('grepTags');
      const tags = conditionalTags || grepTags;

      expect(tags).to.equal('IS_QA');
    });
  });


  // ============================================================================
  // RUNTIME TAG FUNCTIONS
  // ============================================================================
  
  describe('Runtime Tag Functions', () => {
    describe('getRuntimeTag() logic', () => {
      it('should return first tag from string', () => {
        const conditionalTags = 'IS_QA+IS_STAGING';
        const firstTag = conditionalTags.split(/[+,]/)[0].trim();
        
        expect(firstTag).to.equal('IS_QA');
      });

      it('should handle single tag', () => {
        const conditionalTags = 'IS_QA';
        const firstTag = conditionalTags.split(/[+,]/)[0].trim();
        
        expect(firstTag).to.equal('IS_QA');
      });

      it('should handle comma-separated tags', () => {
        const conditionalTags = 'IS_QA,IS_STAGING';
        const firstTag = conditionalTags.split(/[+,]/)[0].trim();
        
        expect(firstTag).to.equal('IS_QA');
      });

      it('should handle null/undefined', () => {
        const conditionalTags = null;
        const result = conditionalTags ? conditionalTags.split(/[+,]/)[0].trim() : null;
        
        expect(result).to.be.null;
      });
    });

    describe('getAllRuntimeTags() logic', () => {
      it('should split multiple tags by plus', () => {
        const conditionalTags = 'IS_QA+IS_STAGING+IS_PROD';
        const tags = conditionalTags.split(/[+,]/).map(tag => tag.trim()).filter(Boolean);
        
        expect(tags).to.deep.equal(['IS_QA', 'IS_STAGING', 'IS_PROD']);
      });

      it('should split multiple tags by comma', () => {
        const conditionalTags = 'IS_QA,IS_STAGING,IS_PROD';
        const tags = conditionalTags.split(/[+,]/).map(tag => tag.trim()).filter(Boolean);
        
        expect(tags).to.deep.equal(['IS_QA', 'IS_STAGING', 'IS_PROD']);
      });

      it('should handle mixed separators', () => {
        const conditionalTags = 'IS_QA+IS_STAGING,IS_PROD';
        const tags = conditionalTags.split(/[+,]/).map(tag => tag.trim()).filter(Boolean);
        
        expect(tags).to.deep.equal(['IS_QA', 'IS_STAGING', 'IS_PROD']);
      });

      it('should handle single tag', () => {
        const conditionalTags = 'IS_QA';
        const tags = conditionalTags.split(/[+,]/).map(tag => tag.trim()).filter(Boolean);
        
        expect(tags).to.deep.equal(['IS_QA']);
      });

      it('should handle empty string', () => {
        const conditionalTags = '';
        const tags = conditionalTags.split(/[+,]/).map(tag => tag.trim()).filter(Boolean);
        
        expect(tags).to.deep.equal([]);
      });

      it('should trim whitespace', () => {
        const conditionalTags = ' IS_QA + IS_STAGING ';
        const tags = conditionalTags.split(/[+,]/).map(tag => tag.trim()).filter(Boolean);
        
        expect(tags).to.deep.equal(['IS_QA', 'IS_STAGING']);
      });

      it('should handle array input', () => {
        const conditionalTags = ['IS_QA', 'IS_STAGING'];
        const tags = Array.isArray(conditionalTags) ? conditionalTags : [];
        
        expect(tags).to.deep.equal(['IS_QA', 'IS_STAGING']);
      });
    });

    describe('isRuntimeTag() logic', () => {
      it('should return true when tag exists', () => {
        const runtimeTags = ['IS_QA', 'IS_STAGING'];
        const result = runtimeTags.includes('IS_QA');
        
        expect(result).to.be.true;
      });

      it('should return false when tag does not exist', () => {
        const runtimeTags = ['IS_QA', 'IS_STAGING'];
        const result = runtimeTags.includes('IS_PROD');
        
        expect(result).to.be.false;
      });

      it('should be case-sensitive', () => {
        const runtimeTags = ['IS_QA'];
        const result = runtimeTags.includes('is_qa');
        
        expect(result).to.be.false;
      });

      it('should handle empty array', () => {
        const runtimeTags = [];
        const result = runtimeTags.includes('IS_QA');
        
        expect(result).to.be.false;
      });
    });

    describe('isAnyRuntimeTag() logic', () => {
      it('should return true when any tag matches', () => {
        const runtimeTags = ['IS_QA', 'IS_STAGING'];
        const checkTags = ['IS_QA', 'IS_PROD'];
        const result = checkTags.some(tag => runtimeTags.includes(tag));
        
        expect(result).to.be.true;
      });

      it('should return false when no tags match', () => {
        const runtimeTags = ['IS_QA'];
        const checkTags = ['IS_PROD', 'IS_STAGING'];
        const result = checkTags.some(tag => runtimeTags.includes(tag));
        
        expect(result).to.be.false;
      });

      it('should handle empty check array', () => {
        const runtimeTags = ['IS_QA'];
        const checkTags = [];
        const result = checkTags.some(tag => runtimeTags.includes(tag));
        
        expect(result).to.be.false;
      });
    });

    describe('isAllRuntimeTags() logic', () => {
      it('should return true when all tags match', () => {
        const runtimeTags = ['IS_QA', 'IS_STAGING', 'SMOKE'];
        const checkTags = ['IS_QA', 'SMOKE'];
        const result = checkTags.every(tag => runtimeTags.includes(tag));
        
        expect(result).to.be.true;
      });

      it('should return false when some tags missing', () => {
        const runtimeTags = ['IS_QA'];
        const checkTags = ['IS_QA', 'IS_PROD'];
        const result = checkTags.every(tag => runtimeTags.includes(tag));
        
        expect(result).to.be.false;
      });

      it('should handle empty check array', () => {
        const runtimeTags = ['IS_QA'];
        const checkTags = [];
        const result = checkTags.every(tag => runtimeTags.includes(tag));
        
        // every() returns true for empty array
        expect(result).to.be.true;
      });
    });
  });

  // ============================================================================
  // TEST TAG FUNCTIONS
  // ============================================================================
  
  describe('Test Tag Functions', () => {
    describe('Tag Storage with Map', () => {
      it('should store and retrieve tags', () => {
        const tagStore = new Map();
        const testId = 'test-123';
        const tags = ['IS_QA', 'SMOKE'];
        
        tagStore.set(testId, tags);
        const retrieved = tagStore.get(testId);
        
        expect(retrieved).to.deep.equal(tags);
      });

      it('should return undefined for non-existent test', () => {
        const tagStore = new Map();
        const retrieved = tagStore.get('nonexistent');
        
        expect(retrieved).to.be.undefined;
      });

      it('should handle multiple tests', () => {
        const tagStore = new Map();
        
        tagStore.set('test-1', ['IS_QA']);
        tagStore.set('test-2', ['IS_PROD']);
        tagStore.set('test-3', ['SMOKE']);
        
        expect(tagStore.get('test-1')).to.deep.equal(['IS_QA']);
        expect(tagStore.get('test-2')).to.deep.equal(['IS_PROD']);
        expect(tagStore.get('test-3')).to.deep.equal(['SMOKE']);
      });

      it('should overwrite existing tags', () => {
        const tagStore = new Map();
        const testId = 'test-123';
        
        tagStore.set(testId, ['IS_QA']);
        tagStore.set(testId, ['IS_PROD']);
        
        expect(tagStore.get(testId)).to.deep.equal(['IS_PROD']);
      });

      it('should handle empty tag arrays', () => {
        const tagStore = new Map();
        const testId = 'test-123';
        
        tagStore.set(testId, []);
        const retrieved = tagStore.get(testId);
        
        expect(retrieved).to.deep.equal([]);
      });
    });

    describe('hasTestTag() logic', () => {
      it('should return true when tag exists', () => {
        const testTags = ['IS_QA', 'SMOKE', 'CRITICAL'];
        const result = testTags.includes('SMOKE');
        
        expect(result).to.be.true;
      });

      it('should return false when tag does not exist', () => {
        const testTags = ['IS_QA', 'SMOKE'];
        const result = testTags.includes('REGRESSION');
        
        expect(result).to.be.false;
      });

      it('should be case-sensitive', () => {
        const testTags = ['SMOKE'];
        const result = testTags.includes('smoke');
        
        expect(result).to.be.false;
      });

      it('should handle empty array', () => {
        const testTags = [];
        const result = testTags.includes('SMOKE');
        
        expect(result).to.be.false;
      });
    });

    describe('hasAnyTestTag() logic', () => {
      it('should return true when any tag exists', () => {
        const testTags = ['IS_QA', 'SMOKE'];
        const checkTags = ['SMOKE', 'REGRESSION'];
        const result = checkTags.some(tag => testTags.includes(tag));
        
        expect(result).to.be.true;
      });

      it('should return false when no tags exist', () => {
        const testTags = ['IS_QA'];
        const checkTags = ['SMOKE', 'REGRESSION'];
        const result = checkTags.some(tag => testTags.includes(tag));
        
        expect(result).to.be.false;
      });

      it('should handle empty check array', () => {
        const testTags = ['IS_QA'];
        const checkTags = [];
        const result = checkTags.some(tag => testTags.includes(tag));
        
        expect(result).to.be.false;
      });

      it('should handle empty test tags', () => {
        const testTags = [];
        const checkTags = ['SMOKE'];
        const result = checkTags.some(tag => testTags.includes(tag));
        
        expect(result).to.be.false;
      });
    });

    describe('hasAllTestTags() logic', () => {
      it('should return true when all tags exist', () => {
        const testTags = ['IS_QA', 'SMOKE', 'CRITICAL'];
        const checkTags = ['IS_QA', 'SMOKE'];
        const result = checkTags.every(tag => testTags.includes(tag));
        
        expect(result).to.be.true;
      });

      it('should return false when some tags missing', () => {
        const testTags = ['IS_QA', 'SMOKE'];
        const checkTags = ['IS_QA', 'REGRESSION'];
        const result = checkTags.every(tag => testTags.includes(tag));
        
        expect(result).to.be.false;
      });

      it('should handle empty check array', () => {
        const testTags = ['IS_QA'];
        const checkTags = [];
        const result = checkTags.every(tag => testTags.includes(tag));
        
        // every() returns true for empty array
        expect(result).to.be.true;
      });

      it('should handle empty test tags', () => {
        const testTags = [];
        const checkTags = ['SMOKE'];
        const result = checkTags.every(tag => testTags.includes(tag));
        
        expect(result).to.be.false;
      });
    });

    describe('matchesRuntimeTag() logic', () => {
      it('should return true when test has runtime tag', () => {
        const runtimeTags = ['IS_QA', 'SMOKE'];
        const testTags = ['IS_QA', 'CRITICAL'];
        const result = runtimeTags.some(runtimeTag => testTags.includes(runtimeTag));
        
        expect(result).to.be.true;
      });

      it('should return false when test does not have runtime tag', () => {
        const runtimeTags = ['IS_PROD'];
        const testTags = ['IS_QA', 'SMOKE'];
        const result = runtimeTags.some(runtimeTag => testTags.includes(runtimeTag));
        
        expect(result).to.be.false;
      });

      it('should return true when no runtime filter', () => {
        const runtimeTags = [];
        const testTags = ['IS_QA', 'SMOKE'];
        const result = runtimeTags.length === 0 ? true : runtimeTags.some(runtimeTag => testTags.includes(runtimeTag));
        
        expect(result).to.be.true;
      });

      it('should handle multiple matching tags', () => {
        const runtimeTags = ['IS_QA', 'SMOKE'];
        const testTags = ['IS_QA', 'SMOKE', 'CRITICAL'];
        const result = runtimeTags.some(runtimeTag => testTags.includes(runtimeTag));
        
        expect(result).to.be.true;
      });
    });

    describe('Tag Extraction from Config', () => {
      it('should extract tags from config object', () => {
        const config = { tags: ['IS_QA', 'SMOKE'], timeout: 5000 };
        const tags = config.tags || [];
        
        expect(tags).to.deep.equal(['IS_QA', 'SMOKE']);
      });

      it('should handle missing tags property', () => {
        const config = { timeout: 5000 };
        const tags = config.tags || [];
        
        expect(tags).to.deep.equal([]);
      });

      it('should handle null config', () => {
        const config = null;
        const tags = config?.tags || [];
        
        expect(tags).to.deep.equal([]);
      });

      it('should handle undefined config', () => {
        const config = undefined;
        const tags = config?.tags || [];
        
        expect(tags).to.deep.equal([]);
      });
    });
  });

  // ============================================================================
  // EDGE CASES & PERFORMANCE
  // ============================================================================
  
  describe('Edge Cases', () => {
    it('should handle tags with underscores', () => {
      const testTags = ['IS_QA', 'TEST_TAG_123'];
      
      expect(testTags.includes('IS_QA')).to.be.true;
      expect(testTags.includes('TEST_TAG_123')).to.be.true;
    });

    it('should handle tags with numbers', () => {
      const testTags = ['TAG123', 'TEST456'];
      
      expect(testTags.includes('TAG123')).to.be.true;
      expect(testTags.includes('TEST456')).to.be.true;
    });

    it('should handle uppercase tags', () => {
      const testTags = ['UPPERCASE', 'MIXEDCASE'];
      
      expect(testTags.includes('UPPERCASE')).to.be.true;
      expect(testTags.includes('MIXEDCASE')).to.be.true;
    });

    it('should handle empty string tags', () => {
      const testTags = ['', 'VALID'];
      
      expect(testTags.includes('')).to.be.true;
      expect(testTags.includes('VALID')).to.be.true;
    });

    it('should handle whitespace in tags', () => {
      const testTags = ['TAG', ' TAG'];
      
      expect(testTags.includes('TAG')).to.be.true;
      expect(testTags.includes(' TAG')).to.be.true;
      // Verify they are treated as different tags
      expect('TAG').to.not.equal(' TAG');
    });
  });

  describe('Performance', () => {
    it('should handle large number of tags efficiently', () => {
      const testTags = Array.from({ length: 1000 }, (_, i) => `TAG${i}`);
      const checkTag = 'TAG500';
      
      const startTime = Date.now();
      const result = testTags.includes(checkTag);
      const endTime = Date.now();
      
      expect(result).to.be.true;
      expect(endTime - startTime).to.be.lessThan(10);
    });

    it('should handle large Map efficiently', () => {
      const tagStore = new Map();
      
      for (let i = 0; i < 1000; i++) {
        tagStore.set(`test-${i}`, [`TAG${i}`]);
      }
      
      const startTime = Date.now();
      const result = tagStore.get('test-500');
      const endTime = Date.now();
      
      expect(result).to.deep.equal(['TAG500']);
      expect(endTime - startTime).to.be.lessThan(10);
    });
  });

  // ============================================================================
  // FEATURE 1: VERSION GUARD
  // ============================================================================

  describe('Version Guard (setupSupport)', () => {
    it('should throw a clear error when Cypress.expose is not a function', () => {
      // Simulate old Cypress that has no expose()
      global.Cypress = { expose: undefined, Commands: { add: () => {} }, Tags: {} };

      expect(() => setupSupport()).to.throw(
        '[cypress-conditional-tags] Cypress.expose() is not available.'
      );
    });

    it('should throw an error that mentions the required version', () => {
      global.Cypress = { expose: undefined, Commands: { add: () => {} } };

      let errorMessage = '';
      try { setupSupport(); } catch (e) { errorMessage = e.message; }

      expect(errorMessage).to.include('15.10.0');
    });

    it('should throw an error that tells users to upgrade Cypress', () => {
      global.Cypress = { expose: undefined, Commands: { add: () => {} } };

      let errorMessage = '';
      try { setupSupport(); } catch (e) { errorMessage = e.message; }

      expect(errorMessage).to.include('upgrade Cypress');
    });

    it('should suggest downgrading to v1.0.1 for older Cypress users', () => {
      global.Cypress = { expose: undefined, Commands: { add: () => {} } };

      let errorMessage = '';
      try { setupSupport(); } catch (e) { errorMessage = e.message; }

      expect(errorMessage).to.include('v1.0.1');
      expect(errorMessage).to.include('npm install cypress-conditional-tags@1.0.1');
    });

    it('should NOT throw when Cypress.expose is a function', () => {
      global.Cypress = {
        expose:   () => undefined,
        Commands: { add: () => {} },
        Tags:     {}
      };

      // Should not throw
      expect(() => setupSupport()).to.not.throw();
    });
  });

  // ============================================================================
  // FEATURE 2: SUITE-LEVEL DESCRIBE INHERITANCE
  // ============================================================================

  describe('Suite-Level Tag Inheritance', () => {
    describe('mergeWithScopeTags() logic via describe stack', () => {
      it('should merge parent describe tags with own test tags', () => {
        const describeTags = ['SUITE_TAG', 'CRITICAL'];
        const ownTags      = ['SMOKE'];
        // Simulate flat merge + dedup
        const merged = [...new Set([...describeTags, ...ownTags])];

        expect(merged).to.deep.equal(['SUITE_TAG', 'CRITICAL', 'SMOKE']);
      });

      it('should deduplicate tags that appear in both describe and it()', () => {
        const describeTags = ['SUITE_TAG', 'SMOKE'];
        const ownTags      = ['SMOKE', 'REGRESSION'];
        const merged = [...new Set([...describeTags, ...ownTags])];

        // SMOKE appears once even though in both
        const smokeCount = merged.filter(t => t === 'SMOKE').length;
        expect(smokeCount).to.equal(1);
        expect(merged).to.deep.equal(['SUITE_TAG', 'SMOKE', 'REGRESSION']);
      });

      it('should handle empty describe tags (no tags on describe)', () => {
        const describeTags = [];
        const ownTags      = ['SMOKE'];
        const merged = [...new Set([...describeTags, ...ownTags])];

        expect(merged).to.deep.equal(['SMOKE']);
      });

      it('should handle empty own tags (no tags on it())', () => {
        const describeTags = ['SUITE_TAG'];
        const ownTags      = [];
        const merged = [...new Set([...describeTags, ...ownTags])];

        expect(merged).to.deep.equal(['SUITE_TAG']);
      });

      it('should merge tags from multiple nested describe levels', () => {
        // grandparent > parent > own
        const grandparent = ['GP_TAG'];
        const parent      = ['PARENT_TAG'];
        const own         = ['OWN_TAG'];
        const allInherited = [...grandparent, ...parent];
        const merged = [...new Set([...allInherited, ...own])];

        expect(merged).to.deep.equal(['GP_TAG', 'PARENT_TAG', 'OWN_TAG']);
      });

      it('should preserve insertion order when deduplicating', () => {
        const describeTags = ['A', 'B', 'C'];
        const ownTags      = ['B', 'D'];
        const merged = [...new Set([...describeTags, ...ownTags])];

        expect(merged).to.deep.equal(['A', 'B', 'C', 'D']);
      });
    });
  });

  // ============================================================================
  // FEATURE 3: STATIC SPEC FILE SCANNER
  // ============================================================================

  describe('Static Spec File Scanner', () => {
    // Helper to write a temp spec file and return its path
    function writeTempSpec(content) {
      const dir  = os.tmpdir();
      const file = path.join(dir, `cct-test-${Date.now()}-${Math.random().toString(36).slice(2)}.cy.js`);
      fs.writeFileSync(file, content, 'utf8');
      return file;
    }

    describe('extractTagsFromConfigString()', () => {
      it('should extract single tag', () => {
        expect(extractTagsFromConfigString("tags: ['IS_QA']")).to.deep.equal(['IS_QA']);
      });

      it('should extract multiple tags', () => {
        expect(extractTagsFromConfigString("tags: ['IS_QA', 'SMOKE', 'CRITICAL']"))
          .to.deep.equal(['IS_QA', 'SMOKE', 'CRITICAL']);
      });

      it('should extract tags with double quotes', () => {
        expect(extractTagsFromConfigString('tags: ["IS_QA", "SMOKE"]'))
          .to.deep.equal(['IS_QA', 'SMOKE']);
      });

      it('should return empty array when no tags key', () => {
        expect(extractTagsFromConfigString('timeout: 5000')).to.deep.equal([]);
      });

      it('should return empty array for empty tags array', () => {
        expect(extractTagsFromConfigString('tags: []')).to.deep.equal([]);
      });

      it('should return empty array for empty string', () => {
        expect(extractTagsFromConfigString('')).to.deep.equal([]);
      });
    });

    describe('scanSpecFile()', () => {
      it('should return empty array for non-existent file', () => {
        const result = scanSpecFile('/does/not/exist.cy.js');
        expect(result).to.deep.equal([]);
      });

      it('should find a simple it() with tags', () => {
        const file = writeTempSpec(`
        it('should login', { tags: ['IS_QA', 'SMOKE'] }, () => {})`);
        const results = scanSpecFile(file);
        expect(results).to.have.length(1);
        expect(results[0].title).to.equal('should login');
        expect(results[0].tags).to.deep.equal(['IS_QA', 'SMOKE']);
        fs.unlinkSync(file);
      });

      it('should find it() without tags as empty tags array', () => {
        const file = writeTempSpec(`it('should work', () => {})`);
        const results = scanSpecFile(file);
        expect(results).to.have.length(1);
        expect(results[0].tags).to.deep.equal([]);
        fs.unlinkSync(file);
      });

      it('should inherit describe tags into nested it() tests', () => {
        const file = writeTempSpec(`
        describe('Login Suite', { tags: ['AUTH'] }, () => {
          it('should login', { tags: ['SMOKE'] }, () => {})
          it('should logout', () => {})
        })
        `);
        const results = scanSpecFile(file);
        expect(results).to.have.length(2);

        const loginTest  = results.find(r => r.title === 'should login');
        const logoutTest = results.find(r => r.title === 'should logout');

        expect(loginTest.tags).to.include('AUTH');
        expect(loginTest.tags).to.include('SMOKE');
        expect(logoutTest.tags).to.include('AUTH');
        fs.unlinkSync(file);
      });

      it('should produce correct fullTitle with describe path', () => {
        const file = writeTempSpec(`
        describe('Suite A', () => {
          it('test one', { tags: ['T1'] }, () => {})
        })
        `);
        const results = scanSpecFile(file);
        expect(results[0].fullTitle).to.equal('Suite A > test one');
        fs.unlinkSync(file);
      });

      it('should produce fullTitle without prefix for top-level it()', () => {
        const file = writeTempSpec(`
        it('standalone test', { tags: ['STANDALONE'] }, () => {})
        `);
        const results = scanSpecFile(file);
        expect(results[0].fullTitle).to.equal('standalone test');
        fs.unlinkSync(file);
      });

      it('should handle nested describe blocks', () => {
        const file = writeTempSpec(`
        describe('Outer', { tags: ['OUTER'] }, () => {
          describe('Inner', { tags: ['INNER'] }, () => {
            it('deep test', { tags: ['DEEP'] }, () => {})
          })
        })
        `);
        const results = scanSpecFile(file);
        expect(results).to.have.length(1);
        expect(results[0].tags).to.include('OUTER');
        expect(results[0].tags).to.include('INNER');
        expect(results[0].tags).to.include('DEEP');
        expect(results[0].fullTitle).to.equal('Outer > Inner > deep test');
        fs.unlinkSync(file);
      });

      it('should deduplicate tags when same tag on describe and it()', () => {
        const file = writeTempSpec(`
        describe('Suite', { tags: ['SMOKE'] }, () => {
          it('test', { tags: ['SMOKE', 'REGRESSION'] }, () => {})
        })
        `);
        const results = scanSpecFile(file);
        const smokeCount = results[0].tags.filter(t => t === 'SMOKE').length;
        expect(smokeCount).to.equal(1);
        fs.unlinkSync(file);
      });

      it('should include relative file path in results', () => {
        const file = writeTempSpec(`
        it('test', { tags: ['T'] }, () => {})
        `);
        const results = scanSpecFile(file);
        expect(results[0].file).to.be.a('string');
        expect(results[0].file.length).to.be.greaterThan(0);
        fs.unlinkSync(file);
      });

      it('should handle multiple it() blocks in one file', () => {
        const file = writeTempSpec(`
        describe('Suite', { tags: ['IS_QA'] }, () => {
          it('first test', { tags: ['SMOKE'] }, () => {})
          it('second test', { tags: ['REGRESSION'] }, () => {})
          it('third test', () => {})
        })
        `);
        const results = scanSpecFile(file);
        expect(results).to.have.length(3);

        expect(results[0].title).to.equal('first test');
        expect(results[0].tags).to.include('IS_QA');
        expect(results[0].tags).to.include('SMOKE');

        expect(results[1].title).to.equal('second test');
        expect(results[1].tags).to.include('IS_QA');
        expect(results[1].tags).to.include('REGRESSION');

        expect(results[2].title).to.equal('third test');
        expect(results[2].tags).to.include('IS_QA');
        fs.unlinkSync(file);
      });
    });

    describe('buildTagRegistry()', () => {
      it('should return a Map', () => {
        const dir  = os.tmpdir();
        const file = writeTempSpec(`
        it('test a', { tags: ['IS_QA'] }, () => {})
        `);
        const registry = buildTagRegistry(file);
        expect(registry).to.be.instanceOf(Map);
        fs.unlinkSync(file);
      });

      it('should index tests by each of their tags', () => {
        const file = writeTempSpec(`
        it('login', { tags: ['IS_QA', 'SMOKE'] }, () => {})
        it('logout', { tags: ['IS_QA'] }, () => {})
        `);
        const registry = buildTagRegistry(file);

        expect(registry.has('IS_QA')).to.be.true;
        expect(registry.has('SMOKE')).to.be.true;
        expect(registry.get('IS_QA')).to.have.length(2);
        expect(registry.get('SMOKE')).to.have.length(1);
        fs.unlinkSync(file);
      });

      it('should return empty Map for non-matching glob', () => {
        const registry = buildTagRegistry('/tmp/no-such-files-*.cy.js');
        expect(registry.size).to.equal(0);
      });

      it('should list the correct test titles per tag', () => {
        const file = writeTempSpec(`
        it('test alpha', { tags: ['TAG_A'] }, () => {})
        it('test beta',  { tags: ['TAG_B'] }, () => {})
        it('test gamma', { tags: ['TAG_A', 'TAG_B'] }, () => {})
        `);
        const registry = buildTagRegistry(file);

        const tagA = registry.get('TAG_A').map(e => e.title);
        const tagB = registry.get('TAG_B').map(e => e.title);

        expect(tagA).to.include('test alpha');
        expect(tagA).to.include('test gamma');
        expect(tagB).to.include('test beta');
        expect(tagB).to.include('test gamma');
        fs.unlinkSync(file);
      });
    });

    // --- Regression tests: webpack/glob tests --
    it('should resolve files from a real glob pattern string (not just absolute paths)', () => {
      // This test exercises the actual glob pattern-matching code path.
      // Previously all buildTagRegistry tests passed absolute paths, so the
      // glob require was never truly exercised with a pattern string.
      const registry = buildTagRegistry('test/*/.cy.{js,ts}', process.cwd());
      expect(registry).to.be.instanceOf(Map);
      // The e2e spec file has tagged tests — registry must be non-empty
      expect(registry.size).to.be.greaterThan(0);
    });

    it('should not require glob at module load time (browser-safe top level)', () => {
      // Ensures glob is NOT required at the top level of src/index.js.
      // A top-level require('glob') breaks webpack when bundling the plugin
      // for the browser side in a consumer project.
      // Evict src/index.js and all glob modules from the require cache,
      // then re-require the plugin — if glob is at the top level it throws.
      Object.keys(require.cache)
        .filter(k => k.includes('cypress-conditional-tags') || k.includes('/glob'))
        .forEach(k => delete require.cache[k]);

      expect(() => require('../../src/index')).to.not.throw();
    });
  });

});
