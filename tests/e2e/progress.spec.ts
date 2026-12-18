import { test, expect } from '@playwright/test';

test('Apply waits for the actual response and recovers after a failed request', async ({page}) => {
  await page.setViewportSize({width:320,height:740});
  await page.addInitScript(() => {
    if (window.top !== window) return;
    localStorage.setItem('nmk_token','fixture');
    sessionStorage.setItem('nmk_activity_modal_seen_session','true');
  });
  const user = {id:1,name:'Sample',familyId:1,isActive:true,isAdmin:false};
  const payload = {success:true,user,members:[user],family:{id:1,name:'Family'},
    metrics:{recentExpenses:[],familySpentThisMonth:12450.16,categoryDistribution:[]},
    report:{users:[],settlements:[]},items:[],monthlyTrends:[]};
  let calls = 0;
  let release!: () => void;
  await page.route(/^http:\/\/127\.0\.0\.1:\d+\/api\//, async route => {
    const url = new URL(route.request().url());
    if (url.searchParams.has('startDate')) {
      calls++;
      await new Promise<void>(resolve => { release = resolve; });
      if (url.pathname.includes('settlements')) {
        await route.fulfill({status:503,json:{success:false}});
        return;
      }
    }
    await route.fulfill({json:payload});
  });

  for (const tab of ['analytics','settlements']) {
    await page.goto('/?tab=' + tab);
    if (tab === 'analytics') await page.getByText(/Custom Date/).click();
    const dates = page.locator('input[type=date]:visible');
    await dates.nth(0).fill('2026-01-01');
    await dates.nth(1).fill('2026-01-31');
    const button = page.getByRole('button',{name:/^Apply/});
    await button.click();
    await expect.poll(() => calls).toBe(1);
    const running = page.locator('button[aria-busy=true]:visible');
    await expect(running).toBeDisabled();
    await expect(running.getByRole('status')).toBeVisible();
    await expect(page.getByRole('progressbar')).toBeVisible();
    release();
    await expect(button).toBeEnabled();
    await expect(page.getByRole('progressbar')).toHaveCount(0);
    if (tab === 'settlements') await expect(page.getByRole('alert')).toContainText('Could not refresh');
    expect(calls).toBe(1);
    calls = 0;
  }
});
