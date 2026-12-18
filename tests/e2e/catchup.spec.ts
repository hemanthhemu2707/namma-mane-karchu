import { test, expect } from '@playwright/test';

test('Catch-Up shares home expenses and shows balances only after a successful response', async ({ page }) => {
  await page.setViewportSize({width:320,height:680});
  await page.addInitScript(() => {
    if (window.top === window) localStorage.setItem('nmk_token', 'fixture');
  });
  const user = {id:1,name:'Sample',familyId:1,isActive:true,isAdmin:false};
  const payload = {success:true,user,members:[user],family:{id:1,name:'Family'},
    metrics:{recentExpenses:[{id:1,name:'Lunch',price:400,date:'2026-01-01',splitCount:2}],
      familySpentThisMonth:400,categoryDistribution:[]},
    report:{users:[],settlements:[],totalFamilyExpense:400},items:[],monthlyTrends:[]};
  const calls: string[] = [];
  let release!: () => void;
  const delayed = new Promise<void>(resolve => {release = resolve;});
  let fail = true;
  await page.route('/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    calls.push(path);
    if (path === '/api/settlements/report' && fail) {
      await delayed;
      fail = false;
      await route.fulfill({status:503,json:{success:false}});
      return;
    }
    await route.fulfill({json:payload});
  });
  await page.goto('/');
  const sheet = page.getByRole('dialog', {name:'Household Catch-Up'});
  await expect(sheet.getByText('Lunch')).toBeVisible();
  await expect(sheet.getByText(/Calculating balances/)).toBeVisible();
  await expect(sheet.getByText(/All Clear/)).toHaveCount(0);
  release();
  await sheet.getByRole('button',{name:/Balances unavailable/}).click();
  await expect(sheet.getByText('You owe')).toBeVisible();
  expect(calls.filter(p => p === '/api/expenses/metrics')).toHaveLength(1);
  expect(calls).not.toContain('/api/expenses');
  expect(calls).not.toContain('/api/grocery');
  await sheet.getByRole('button',{name:'Details'}).click();
  await expect(page.locator('#family-balances')).toBeVisible();
  expect(calls.filter(p => p === '/api/settlements/report')).toHaveLength(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
