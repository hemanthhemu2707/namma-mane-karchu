import { expect, test } from '@playwright/test';

test.describe('sign in', () => {
  test.beforeEach(async ({ page }) => {
    // Keep browser tests independent of the API and any real household data.
    await page.route(/^https?:\/\/[^/]+\/api\//, async (route) => {
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ success: true, categories: [{ id: 1, name: 'Groceries' }], metrics: { personalNetBalance: 0, personalSpentThisMonth: 0, familySpentThisMonth: 0, categoryDistribution: [], recentExpenses: [] }, expenses: [], pagination: { total: 0, totalAmount: 0 }, documents: [], items: [], pendingMembers: [], history: [], report: { availableCycles: [], users: [], settlements: [] }, stats: {}, household: { famName: 'Test Household', homeName: 'Test Household', billCycleStartDay: 1 }, members: [] })
      });
    });
    await page.goto('/');
  });

  test('shows the sign in form', async ({ page }) => {
    await expect(page.locator('form').getByRole('button', { name: 'Sign In' })).toBeVisible();
    await expect(page.getByPlaceholder('Enter username or email')).toBeVisible();
    await expect(page.getByPlaceholder('Enter password')).toBeVisible();
  });

  test('shows the API error when credentials are rejected', async ({ page }) => {
    await page.route(/^https?:\/\/[^/]+\/api\/auth\/login(?:\?.*)?$/, async (route) => {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Invalid username or password' })
      });
    });

    await page.getByPlaceholder('Enter username or email').fill('not-a-user@example.com');
    await page.getByPlaceholder('Enter password').fill('wrong-password');
    const submitButton = page.locator('form').getByRole('button', { name: 'Sign In' });
    await submitButton.click();

    await expect(page.getByText('Invalid username or password')).toBeVisible();
    await expect(submitButton).toBeEnabled();
  });

  test('signs in and loads the dashboard', async ({ page }) => {
    const expenses: Array<Record<string, any>> = [];
    const categories = [{ id: 1, name: 'Groceries' }];
    const user = {
      id: 12,
      name: 'Test Member',
      email: 'test@example.com',
      phoneNumber: '9000000000',
      isAdmin: true,
      approveStatus: 1,
      familyId: 3,
      isActive: true
    };
    const family = {
      id: 3,
      name: 'Test Household',
      entryDate: '2026-01-01',
      refKey: 'TEST1',
      billCycleStartDay: 1
    };

    await page.route(/^https?:\/\/[^/]+\/api\/auth\/login$/, async (route) => {
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ success: true, token: 'playwright-test-token', user, family })
      });
    });
    await page.route(/^https?:\/\/[^/]+\/api\/auth\/me$/, async (route) => {
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ success: true, user, family, members: [user] })
      });
    });
    await page.route(/^https?:\/\/[^/]+\/api\/expenses\/metrics$/, async (route) => {
      const response = {
          success: true,
          metrics: {
            personalNetBalance: 0,
            personalSpentThisMonth: 1250,
            familySpentThisMonth: 1250,
            categoryDistribution: [],
            recentExpenses: expenses
          }
      };
      await route.fulfill({ contentType: 'application/json', body: JSON.stringify(response) });
    });
    await page.route(/^https?:\/\/[^/]+\/api\/expenses\/categories$/, async (route) => {
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ success: true, categories })
      });
    });
    await page.route(/^https?:\/\/[^/]+\/api\/admin\/categories(?:\/\d+)?$/, async (route) => {
      if (route.request().method() === 'POST') {
        const payload = route.request().postDataJSON();
        categories.push({ id: 2, name: payload.name });
      } else if (route.request().method() === 'DELETE') {
        const id = Number(new URL(route.request().url()).pathname.split('/').pop());
        const index = categories.findIndex((category) => category.id === id);
        if (index >= 0) categories.splice(index, 1);
      }
      await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true }) });
    });
    await page.route(/^https?:\/\/[^/]+\/api\/expenses(?:\?.*)?$/, async (route) => {
      if (route.request().method() === 'POST') {
        const payload = route.request().postDataJSON();
        const expense = {
          id: 101,
          name: payload.name,
          price: String(payload.amount),
          date: payload.date,
          userId: user.id,
          userName: user.name,
          categoryName: 'Groceries',
          splits: payload.splits
        };
        expenses.unshift(expense);
        await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, expenseId: expense.id }) });
        return;
      }
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          expenses,
          pagination: { total: expenses.length, totalAmount: expenses.reduce((total, item) => total + Number(item.price), 0) }
        })
      });
    });
    await page.route(/^https?:\/\/[^/]+\/api\/expenses\/101$/, async (route) => {
      if (route.request().method() === 'DELETE') {
        expenses.splice(0, expenses.length);
        await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true }) });
      }
    });
    await page.route(/^https?:\/\/[^/]+\/api\/expenses\/trends(?:\?.*)?$/, async (route) => {
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ success: true, monthlyTrends: [] })
      });
    });

    const categoriesResponse = page.waitForResponse((response) => response.url().endsWith('/api/expenses/categories'));
    await page.getByPlaceholder('Enter username or email').fill(user.email);
    await page.getByPlaceholder('Enter password').fill('test-password');
    await page.locator('form').getByRole('button', { name: 'Sign In' }).click();
    const categoriesResult = await categoriesResponse;
    console.log('CATEGORY RESPONSE', categoriesResult.url(), categoriesResult.status(), await categoriesResult.allHeaders(), await categoriesResult.text());

    await expect(page.getByText('Recent Expenses')).toBeVisible();
    await expect(page.getByText('No expenses recorded in this cycle yet.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add Expense' })).toBeVisible();

    await page.getByRole('button', { name: 'Add Expense' }).click();
    await page.getByPlaceholder('0.00').fill('425');
    await page.getByPlaceholder('e.g. Milk & Curd, Grocery essentials').fill('Playwright groceries');
    await page.getByRole('button', { name: 'Select expense category' }).click();
    const categoryPicker = page.locator('.sheet-overlay').filter({ has: page.getByRole('heading', { name: 'Select Category' }) });
    const groceriesOption = categoryPicker.getByRole('button', { name: 'Groceries', exact: true });
    await expect(groceriesOption).toBeVisible();
    await groceriesOption.click();
    await page.getByRole('button', { name: 'Record Expense' }).click();
    await expect(page.getByText('Recorded "Playwright groceries"')).toBeVisible();
    await page.getByRole('button', { name: 'Done' }).click();

    // The app refreshes dashboard metrics after the successful create response.
    expect(expenses).toHaveLength(1);
    const dashboard = page.locator('main > div').first();
    expect.soft(await dashboard.innerText()).toContain('Playwright groceries');
    await page.getByRole('button', { name: 'Ledger', exact: true }).click();
    await expect(page.getByText('Expense Ledger', { exact: true })).toBeVisible();
    const search = page.getByPlaceholder('Search items, rent, groceries...');
    await search.fill('Playwright groceries');
    await search.press('Enter');
    await expect(page.getByText('Playwright groceries', { exact: true }).last()).toBeVisible();

    await page.getByText('Playwright groceries', { exact: true }).last().click();
    await page.getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByText('Delete this expense?')).toBeVisible();
    await page.getByRole('button', { name: 'Yes, Delete' }).click();
    await expect(page.getByText('Expense Deleted')).toBeVisible();
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByText('No transactions match your search or filters.')).toBeVisible();

    await page.getByRole('button', { name: 'Analytics', exact: true }).click();
    await expect(page.getByText('Expense Analytics & Velocity')).toBeVisible();
    await page.getByRole('button', { name: 'Settlements', exact: true }).click();
    await expect(page.getByText('Pairwise Settlements')).toBeVisible();
    await page.getByRole('button', { name: /Header Options/ }).click();
    await page.getByRole('button', { name: 'Home Vault' }).click();
    await expect(page.getByText('Home Vault & Documents')).toBeVisible();
    await page.getByRole('button', { name: 'Open Account Profile Form' }).click();
    await expect(page.getByPlaceholder('Your Full Name')).toBeVisible();
    await page.getByRole('button', { name: 'Home', exact: true }).click();
    await page.getByRole('button', { name: 'Admin Console' }).click();
    await expect(page.getByText('Household Profile & Address Form')).toBeVisible();
    await page.getByRole('button', { name: 'Expense Categories Form' }).click();
    await expect(page.getByText('Create New Category Form')).toBeVisible();
    await page.getByPlaceholder('e.g. Snacks, Milk, Broadband, Repairs').fill('Playwright Category');
    await page.getByRole('button', { name: 'Save New Category' }).click();
    await expect(page.getByText('Household Categories (2)')).toBeVisible();
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Delete Playwright Category' }).click();
    await expect(page.getByText('Household Categories (1)')).toBeVisible();
  });
});
