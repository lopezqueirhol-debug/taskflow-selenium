const { expect } = require('chai');
const { By, Select, until } = require('selenium-webdriver');
const {
  BASE_URL,
  buildDriver,
  waitFor,
  attachScreenshot,
  registerUser,
  loginApi,
  createTaskApi,
  getTaskApi,
  loginUi,
} = require('./helpers/driver');

async function setupUserWithTask(prefix, task) {
  const { email, password } = await registerUser(prefix);
  const cookie = await loginApi(email, password);
  const created = await createTaskApi(cookie, task);
  await loginUi(driver, email, password);
  return { email, password, cookie, task: created };
}

async function gotoNewTask() {
  await driver.get(`${BASE_URL}/tasks/new`);
  await waitFor(driver, By.css('[data-testid="task-create-form"]'));
}

async function setReactValue(testId, value) {
  await driver.executeScript(
    `
      const el = document.querySelector('[data-testid="${testId}"]');
      const proto = el.tagName === 'TEXTAREA'
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
      setter.call(el, ${JSON.stringify(value)});
      el.dispatchEvent(new Event('input', { bubbles: true }));
    `
  );
}

async function clickDeleteAndWaitAlert() {
  await driver.wait(until.alertIsPresent(), 10000);
  return driver.switchTo().alert();
}

let driver;

describe('Task CRUD', function () {
  this.timeout(120000);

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

  it('create happy path: a valid task is saved and appears in the list', async function () {
    const { email, password } = await registerUser('create_happy');
    await loginUi(driver, email, password);

    await gotoNewTask();
    const title = 'Tarea creada por Selenium';
    await (await waitFor(driver, By.css('[data-testid="task-title"]'))).sendKeys(title);
    await (await waitFor(driver, By.css('[data-testid="task-description"]'))).sendKeys('Descripcion de prueba');
    await (await waitFor(driver, By.css('[data-testid="task-submit"]'))).click();

    await driver.wait(until.urlIs(`${BASE_URL}/tasks`), 10000);
    await waitFor(driver, By.css('[data-testid="task-list"]'));
    expect(await driver.getPageSource()).to.contain(title);

    await attachScreenshot(this, driver, 'create-happy');
  });

  it('create negative: an empty title shows an error', async function () {
    const { email, password } = await registerUser('create_negative');
    await loginUi(driver, email, password);

    await gotoNewTask();
    await (await waitFor(driver, By.css('[data-testid="task-title"]'))).sendKeys('   ');
    await (await waitFor(driver, By.css('[data-testid="task-submit"]'))).click();

    const error = await waitFor(driver, By.css('[data-testid="task-create-error"]'));
    expect(await error.getText()).to.contain('título');

    await attachScreenshot(this, driver, 'create-negative');
  });

  it('create boundary: 100 characters are accepted and 101 are rejected', async function () {
    const { email, password } = await registerUser('create_boundary');
    await loginUi(driver, email, password);

    const title100 = 'A'.repeat(100);
    await gotoNewTask();
    await (await waitFor(driver, By.css('[data-testid="task-title"]'))).sendKeys(title100);
    await (await waitFor(driver, By.css('[data-testid="task-submit"]'))).click();
    await driver.wait(until.urlIs(`${BASE_URL}/tasks`), 10000);
    await waitFor(driver, By.css('[data-testid="task-list"]'));
    expect(await driver.getPageSource()).to.contain(title100);

    await gotoNewTask();
    await setReactValue('task-title', 'B'.repeat(101));
    await (await waitFor(driver, By.css('[data-testid="task-submit"]'))).click();
    const error = await waitFor(driver, By.css('[data-testid="task-create-error"]'));
    expect(await error.getText()).to.contain('100');

    await attachScreenshot(this, driver, 'create-boundary');
  });

  it('read happy path: the list shows the user tasks', async function () {
    const { task } = await setupUserWithTask('read_happy', { title: 'Tarea de lectura' });

    await driver.get(`${BASE_URL}/tasks`);
    const list = await waitFor(driver, By.css('[data-testid="task-list"]'));

    expect(await list.getText()).to.contain(task.title);

    await attachScreenshot(this, driver, 'read-happy');
  });

  it('read negative: an unauthenticated user is redirected to login', async function () {
    await driver.manage().deleteAllCookies();
    await driver.get(`${BASE_URL}/tasks`);

    await waitFor(driver, By.css('[data-testid="login-title"]'));
    await driver.wait(until.urlContains('/login'), 10000);

    await attachScreenshot(this, driver, 'read-negative');
  });

  it('read boundary: an empty list shows the empty state', async function () {
    const { email, password } = await registerUser('read_boundary');
    await loginUi(driver, email, password);

    await driver.get(`${BASE_URL}/tasks`);
    const empty = await waitFor(driver, By.css('[data-testid="empty-state"]'));

    expect(await empty.getText()).to.contain('No tienes tareas');

    await attachScreenshot(this, driver, 'read-boundary');
  });

  it('update happy path: the status change is saved and fetched by id', async function () {
    const { cookie, task } = await setupUserWithTask('update_happy', {
      title: 'Tarea para actualizar',
      status: 'pending',
    });

    await driver.get(`${BASE_URL}/tasks/${task.id}`);
    const status = await waitFor(driver, By.css('[data-testid="task-status"]'));
    await new Select(status).selectByValue('done');
    await (await waitFor(driver, By.css('[data-testid="task-save"]'))).click();
    await waitFor(driver, By.css('[data-testid="task-detail-success"]'));

    const fetched = await getTaskApi(cookie, task.id);
    expect(fetched.data.task.status).to.equal('done');

    await driver.navigate().refresh();
    const statusAfter = await waitFor(driver, By.css('[data-testid="task-status"]'));
    const selected = await new Select(statusAfter).getFirstSelectedOption();
    expect(await selected.getAttribute('value')).to.equal('done');

    await attachScreenshot(this, driver, 'update-happy');
  });

  it('update negative: a nonexistent id shows an error', async function () {
    const { email, password } = await registerUser('update_negative');
    await loginUi(driver, email, password);

    await driver.get(`${BASE_URL}/tasks/999999`);
    const error = await waitFor(driver, By.css('[data-testid="task-detail-error"]'));

    expect(await error.getText()).to.contain('no encontrada');

    await attachScreenshot(this, driver, 'update-negative');
  });

  it('update boundary: a 500-character description is accepted', async function () {
    const { cookie, task } = await setupUserWithTask('update_boundary', {
      title: 'Tarea con descripcion larga',
    });

    const description = 'd'.repeat(500);
    await driver.get(`${BASE_URL}/tasks/${task.id}`);
    await waitFor(driver, By.css('[data-testid="task-detail-form"]'));
    await setReactValue('task-description', description);
    await (await waitFor(driver, By.css('[data-testid="task-save"]'))).click();
    await waitFor(driver, By.css('[data-testid="task-detail-success"]'));

    const fetched = await getTaskApi(cookie, task.id);
    expect(fetched.data.task.description.length).to.equal(500);

    await attachScreenshot(this, driver, 'update-boundary');
  });

  it('delete happy path: the task is removed after confirmation', async function () {
    const first = await setupUserWithTask('delete_happy', { title: 'Tarea que se elimina' });
    await createTaskApi(first.cookie, { title: 'Tarea que permanece' });

    await driver.get(`${BASE_URL}/tasks`);
    const deleteButton = await waitFor(
      driver,
      By.css(`[data-testid="delete-task-${first.task.id}"]`)
    );
    await deleteButton.click();
    const alert = await clickDeleteAndWaitAlert();
    await alert.accept();

    await driver.wait(
      async () =>
        (await driver.findElements(By.css(`[data-testid="task-link-${first.task.id}"]`))).length === 0,
      10000
    );
    expect(await driver.getPageSource()).to.contain('Tarea que permanece');

    await attachScreenshot(this, driver, 'delete-happy');
  });

  it('delete negative: cancelling the confirmation does not delete', async function () {
    const { task } = await setupUserWithTask('delete_negative', { title: 'Tarea que no se elimina' });

    await driver.get(`${BASE_URL}/tasks`);
    const deleteButton = await waitFor(
      driver,
      By.css(`[data-testid="delete-task-${task.id}"]`)
    );
    await deleteButton.click();
    const alert = await clickDeleteAndWaitAlert();
    await alert.dismiss();

    const link = await waitFor(driver, By.css(`[data-testid="task-link-${task.id}"]`));
    expect(await link.getText()).to.contain(task.title);

    await attachScreenshot(this, driver, 'delete-negative');
  });

  it('delete boundary: deleting the last task leaves an empty list', async function () {
    const { task } = await setupUserWithTask('delete_boundary', { title: 'Ultima tarea' });

    await driver.get(`${BASE_URL}/tasks`);
    const deleteButton = await waitFor(
      driver,
      By.css(`[data-testid="delete-task-${task.id}"]`)
    );
    await deleteButton.click();
    const alert = await clickDeleteAndWaitAlert();
    await alert.accept();

    const empty = await waitFor(driver, By.css('[data-testid="empty-state"]'));
    expect(await empty.getText()).to.contain('No tienes tareas');

    await attachScreenshot(this, driver, 'delete-boundary');
  });
});
