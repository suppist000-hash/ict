const { defineConfig } = require('cypress');

module.exports = defineConfig({
  video: false,
  allowCypressEnv: false,
  screenshotOnRunFailure: true,
  e2e: {
    supportFile: false,
    specPattern: 'cypress/e2e/**/*.cy.js',
    setupNodeEvents(on) {
      on('task', {
        logTiming({ screen, milliseconds }) {
          console.log('PERF ' + screen + ': ' + milliseconds + ' ms');
          return null;
        },
      });
    },
  },
});
