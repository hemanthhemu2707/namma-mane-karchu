import { test, expect } from '@playwright/test';

test('the saved map, pin preview and directions use one location', async ({page}) => {
  const source = 'https://maps.app.goo.gl/fixture';
  const destination = '12.31,77.55';
  await page.addInitScript(() => {
    if (window !== window.top) return;
    localStorage.setItem('nmk_token','fixture');
    sessionStorage.setItem('nmk_activity_modal_seen_session','true');
    window.open = (url) => { document.body.dataset.opened = String(url); return null; };
  });
  await page.route('https://maps.google.com/**',route => route.fulfill({body:''}));
  await page.route('/api/**',route => route.fulfill({json:{
    success:true,source,destination,user:{id:1,familyId:1,name:'Test'},members:[],items:[],
    family:{id:1,name:'Fixture',homeLocation:source},metrics:{recentExpenses:[],familySpentThisMonth:0,categoryDistribution:[]}
  }}));
  await page.goto('/?tab=dashboard');
  const preview = page.locator('iframe[title="Home Location Google Map"]');
  await expect(preview).toHaveAttribute('src',/q=12.31%2C77.55/);
  await page.getByRole('button',{name:'Directions',exact:true}).click();
  const opened = await page.locator('body').getAttribute('data-opened');
  expect(new URL(opened!).searchParams.get('destination')).toBe(destination);
  await page.getByTitle('Open in Maps App').click();
  await expect(page.locator('body')).toHaveAttribute('data-opened',source);
});
