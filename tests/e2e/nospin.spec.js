import { test, expect } from '@playwright/test';

test('Mobile throw brings the canvas back into view', async ({ page }) => {
  await page.setViewportSize({width: 375, height: 667});
  await page.goto('src/nospin.html');
  await expect(page.locator('#grip')).toHaveValue('Ukazovák na hřbetu u těžiště');
  await page.locator('#wrist').fill('10');
  await page.locator('#slow').uncheck();
  await page.evaluate(() => window.scrollTo(0, 300));
  await page.locator('#go').click();
  const rect = await page.locator('canvas').boundingBox();
  expect(rect.y).toBeGreaterThanOrEqual(0);
  expect(rect.y + rect.height).toBeLessThanOrEqual(page.viewportSize().height);
  await expect(page.locator('#go')).toBeInViewport();
  await expect(page.locator('#go')).toHaveText('Hodit znovu', {timeout: 15000});
});

test('Flight stays centered on a high-density phone display', async ({ browser, baseURL }) => {
  const page = await browser.newPage({baseURL, viewport: {width: 390, height: 844}, deviceScaleFactor: 3});
  await page.goto('src/nospin.html');
  await page.waitForFunction(() => document.querySelector('canvas').width > 390);
  for (const fraction of [0, .5, 1]) {
    const [dx, dy] = await page.evaluate(f => {
      index = Math.floor((frames.length - 1) * f);
      draw();
      const point = knife.position.clone().project(camera);
      const rect = canvas.getBoundingClientRect();
      const stage = document.querySelector('#stage').getBoundingClientRect();
      return [
        rect.x + rect.width * (1 + point.x) / 2 - stage.x - stage.width / 2,
        rect.y + rect.height * (1 - point.y) / 2 - stage.y - stage.height / 2
      ];
    }, fraction);
    expect(Math.abs(dx)).toBeLessThan(1);
    expect(Math.abs(dy)).toBeLessThan(1);
  }
  await page.close();
});

test('Contact work drives launch independently of the target', async ({page}) => {
  await page.goto('src/nospin.html');
  const check = await page.evaluate(() => {
    const launch = () => [release.vx, release.vy, release.omega];
    const initial = launch();
    const energy = .5*(mass*release.s**2+inertia*release.omega**2)
      + mass*9.81*(release.y-contact[0].y);
    const error = Math.abs(energy-release.work);
    const jump = Math.abs(frames[0].s-contact.at(-2).s);
    const carry = motion(.025).x-motion(0).x;
    const same = ['x','y','a','vx','vy','omega'].every(k=>frames[0][k]===release[k]);
    document.querySelector('#distance').value='12';
    prepare();
    const distant = launch();
    document.querySelector('#speed').value='70';
    prepare();
    return {error, jump, carry, same, initial, distant, slower:launch()};
  });
  expect(check.error).toBeLessThan(.00001);
  expect(check.jump).toBeLessThan(.2);
  expect(check.carry).toBeGreaterThan(0);
  expect(check.same).toBe(true);
  expect(check.distant).toEqual(check.initial);
  expect(check.slower[0]).toBeLessThan(check.initial[0]);
});

test('Leg drive and unilateral index contact affect the launch through separate paths', async ({page}) => {
  await page.goto('src/nospin.html');
  const data = await page.evaluate(() => {
    const active = release.s;
    const base = motion(-.1).base;
    document.querySelector('#drive').value='0';
    prepare();
    const resting = release.s;
    const moments = [-40,40].map(value=>{
      document.querySelector('#finger').value=value;
      prepare();
      return contact.at(-7).fingerMoment;
    });
    const detached = release.normal;
    document.querySelector('#pressure').value='0';
    prepare();
    return {active, resting, base, moments, detached,
      unloaded:contact.every(p=>p.normal===0 && p.fingerMoment===0)};
  });
  expect(data.base.hip).toBeGreaterThan(data.base.chest);
  expect(data.active).toBeGreaterThan(data.resting);
  expect(data.moments[0]).toBeGreaterThan(0);
  expect(data.moments[1]).toBeLessThan(0);
  expect(data.detached).toBe(0);
  expect(data.unloaded).toBe(true);
  await page.getByRole('button',{name:'Tělo'}).click();
  await page.locator('#timeline').fill('-6');
  await expect(page.locator('#moment')).toHaveText('-6 ms');
});
