const { defineConfig } = require('cypress')
const { setupNodeEvents } = require('../../src/index')

module.exports = defineConfig({
  // Opt in to strict mode - disables deprecated Cypress.env() browser access.
  // This validates that the plugin works correctly with the new Cypress.expose() API.
  allowCypressEnv: false,
  e2e: {
    setupNodeEvents(on, config) {
      return setupNodeEvents(on, config, {
        // Enablecross-file tag query tasks (cy.getTestsTag, etc.)
        specPattern: 'test/**/*.cy.{js,jsx,ts,tsx}'
      })
    },
    specPattern: 'test/**/*.cy.{js,jsx,ts,tsx}',
    supportFile: 'test/e2e/support/e2e.js',
  },
})
