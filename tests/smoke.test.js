const { expect } = require('chai');
const { By } = require('selenium-webdriver');
const { BASE_URL, buildDriver, waitFor, attachScreenshot } = require('./helpers/driver');

describe('Smoke', function () {
  this.timeout(90000);

  let driver;

  before(async function () {
    driver = await buildDriver();
  });

  after(async function () {
    if (driver) {
      await driver.quit();
    }
  });

  it('loads the login page and captures a screenshot', async function () {
    await driver.get(`${BASE_URL}/login`);
    const title = await waitFor(driver, By.css('[data-testid="login-title"]'));

    expect(await title.getText()).to.contain('Iniciar');

    await attachScreenshot(this, driver, 'smoke-login');
  });
});
