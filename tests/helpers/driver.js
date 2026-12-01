const fs = require('fs');
const path = require('path');
const { Builder, By, until } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');
const addContext = require('mochawesome/addContext');

const BASE_URL = process.env.BASE_URL || 'http://localhost:5173';
const SCREENSHOT_DIR = path.join(__dirname, '..', '..', 'reports', 'screenshots');

async function buildDriver() {
  const options = new chrome.Options();

  if (process.env.HEADLESS === 'true') {
    options.addArguments('--headless=new');
  }

  options.addArguments('--window-size=1280,900');
  options.addArguments('--disable-gpu');
  options.addArguments('--no-sandbox');

  const driver = await new Builder().forBrowser('chrome').setChromeOptions(options).build();
  await driver.manage().setTimeouts({ pageLoad: 20000, script: 20000 });
  return driver;
}

async function waitFor(driver, locator, timeout = 10000) {
  const element = await driver.wait(until.elementLocated(locator), timeout);
  await driver.wait(until.elementIsVisible(element), timeout);
  return element;
}

function safeName(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function capture(driver, name) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const base64 = await driver.takeScreenshot();
  const file = path.join(SCREENSHOT_DIR, `${safeName(name)}-${Date.now()}.png`);
  fs.writeFileSync(file, base64, 'base64');
  return { file, dataUrl: `data:image/png;base64,${base64}` };
}

async function attachScreenshot(context, driver, name) {
  const shot = await capture(driver, name);
  addContext(context, { title: name, value: shot.dataUrl });
  return shot.file;
}

function cookieFrom(response) {
  const cookies =
    typeof response.headers.getSetCookie === 'function'
      ? response.headers.getSetCookie()
      : [response.headers.get('set-cookie')];
  const raw = cookies.filter(Boolean)[0] || '';
  return raw.split(';')[0];
}

async function apiRequest(pathname, { method = 'GET', body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (cookie) {
    headers.Cookie = cookie;
  }

  const response = await fetch(`${BASE_URL}${pathname}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const data = response.status === 204 ? null : await response.json().catch(() => ({}));

  return { status: response.status, data, cookie: cookieFrom(response) };
}

async function registerUser(prefix = 'user') {
  const email = `${prefix}_${Date.now()}_${Math.floor(Math.random() * 100000)}@example.com`;
  const password = 'Password123';
  const result = await apiRequest('/api/auth/register', {
    method: 'POST',
    body: { name: prefix, email, password },
  });

  if (result.status !== 201) {
    throw new Error(`register failed with status ${result.status}`);
  }

  return { email, password };
}

async function loginApi(email, password) {
  const result = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  });

  if (result.status !== 200) {
    throw new Error(`api login failed with status ${result.status}`);
  }

  return result.cookie;
}

async function createTaskApi(cookie, task) {
  const result = await apiRequest('/api/tasks', { method: 'POST', body: task, cookie });
  if (result.status !== 201) {
    throw new Error(`create task failed with status ${result.status}`);
  }
  return result.data.task;
}

async function getTaskApi(cookie, id) {
  return apiRequest(`/api/tasks/${id}`, { cookie });
}

async function loginUi(driver, email, password) {
  await driver.get(`${BASE_URL}/login`);
  await (await waitFor(driver, By.css('[data-testid="login-email"]'))).sendKeys(email);
  await (await waitFor(driver, By.css('[data-testid="login-password"]'))).sendKeys(password);
  await (await waitFor(driver, By.css('[data-testid="login-submit"]'))).click();
  await waitFor(driver, By.css('[data-testid="current-user"]'));
}

module.exports = {
  BASE_URL,
  buildDriver,
  waitFor,
  capture,
  attachScreenshot,
  apiRequest,
  registerUser,
  loginApi,
  createTaskApi,
  getTaskApi,
  loginUi,
};
