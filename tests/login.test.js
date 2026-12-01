const { expect } = require('chai');
const { By, until } = require('selenium-webdriver');
const {
  BASE_URL,
  buildDriver,
  waitFor,
  attachScreenshot,
  registerUser,
  loginUi,
} = require('./helpers/driver');

describe('Login', function () {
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

  beforeEach(async function () {
    await driver.manage().deleteAllCookies();
  });

  it('happy path: valid credentials redirect to the task list', async function () {
    const { email, password } = await registerUser('login_happy');

    await loginUi(driver, email, password);

    await driver.wait(until.urlContains('/tasks'), 10000);
    const title = await waitFor(driver, By.css('[data-testid="tasks-title"]'));
    expect(await title.getText()).to.contain('Mis tareas');

    await attachScreenshot(this, driver, 'login-happy');
  });

  it('negative: wrong password shows an error', async function () {
    const { email } = await registerUser('login_wrong');

    await driver.get(`${BASE_URL}/login`);
    await (await waitFor(driver, By.css('[data-testid="login-email"]'))).sendKeys(email);
    await (await waitFor(driver, By.css('[data-testid="login-password"]'))).sendKeys('WrongPass1');
    await (await waitFor(driver, By.css('[data-testid="login-submit"]'))).click();

    const error = await waitFor(driver, By.css('[data-testid="login-error"]'));
    expect(await error.getText()).to.contain('Credenciales');

    await attachScreenshot(this, driver, 'login-negative');
  });

  it('boundary: a 254-character email is rejected', async function () {
    const longEmail = `${'a'.repeat(242)}@example.com`;

    await driver.get(`${BASE_URL}/login`);
    await driver.executeScript(
      "document.querySelector('[data-testid=\"login-form\"]').noValidate = true;"
    );
    await (await waitFor(driver, By.css('[data-testid="login-email"]'))).sendKeys(longEmail);
    await (await waitFor(driver, By.css('[data-testid="login-password"]'))).sendKeys('Password123');
    await (await waitFor(driver, By.css('[data-testid="login-submit"]'))).click();

    const error = await waitFor(driver, By.css('[data-testid="login-error"]'));
    expect(await error.getText()).to.contain('Credenciales');

    await attachScreenshot(this, driver, 'login-boundary');
  });
});
