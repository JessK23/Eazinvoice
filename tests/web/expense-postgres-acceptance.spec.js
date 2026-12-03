import { test, expect } from "@playwright/test";

test.describe.configure({ mode: "serial" });

test("guarded PostgreSQL Expense acceptance sequence", async ({ page, request, baseURL }) => {
  test.setTimeout(120000);
  const secret = process.env.EAZINVOICE_E2E_AUTH_SECRET;
  if (!secret) throw new Error("EAZINVOICE_E2E_AUTH_SECRET is required.");
  const session = await request.post(`${baseURL}/__e2e__/session`, {
    headers: { "x-eazinvoice-e2e-secret": secret },
    data: { email: process.env.E2E_ALPHA_EMAIL, betaOwnerEmail: process.env.E2E_BETA_EMAIL },
  });
  expect(session.status()).toBe(201);
  const sessionBody = await session.json();
  expect(sessionBody.fixtures?.alpha?.businessId).toBe("biz_0020");
  await page.goto(`${baseURL}/apps/web/auth.html`);
  const identity = await page.evaluate(async (token) => {
    sessionStorage.setItem("eazinvoice_token", token);
    localStorage.setItem("eazinvoice_token", token);
    localStorage.setItem("eazinvoice_business_workspace_owner", "usr_0020");
    document.cookie = `eazinvoice_token=${encodeURIComponent(token)}; path=/; SameSite=Lax`;
    const response = await fetch("/me", { headers: { Authorization: `Bearer ${token}` } });
    return { status: response.status, body: await response.json() };
  }, sessionBody.token);
  expect(identity.status).toBe(200);
  expect(identity.body.user?.id).toBe("usr_0020");
  const alphaWorkspace = await page.evaluate(async () => {
    const response = await fetch("/business/workspaces", { headers: { Authorization: `Bearer ${localStorage.getItem("eazinvoice_token")}` } });
    const workspaces = await response.json();
    return {
      status: response.status,
      selectedOwner: localStorage.getItem("eazinvoice_business_workspace_owner"),
      workspace: Array.isArray(workspaces)
        ? workspaces.find((entry) => entry.ownerUserId === "usr_0020" && entry.businessId === "biz_0020") || null
        : null,
    };
  });
  expect(alphaWorkspace.status).toBe(200);
  expect(alphaWorkspace.selectedOwner).toBe("usr_0020");
  expect(alphaWorkspace.workspace?.businessId).toBe("biz_0020");
  await page.goto(`${baseURL}/apps/web/dashboard.html#expense-create`);
  await page.locator("#expenseCreateForm").waitFor();
  const profileSetupDialog = page.locator("#profileSetupDialog");
  if (await profileSetupDialog.isVisible()) {
    await profileSetupDialog.getByRole("button", { name: "Remind me later" }).click();
    await expect(profileSetupDialog).not.toBeVisible();
  }
  await expect(page.locator("#expenseCategoryInput option[value='expcat_0001']")).toHaveCount(1);
  await page.locator("#expenseCategoryInput").selectOption("expcat_0001");
  await expect(page.locator("#expenseCategoryInput")).toHaveValue("expcat_0001");
  await expect(page.locator("#expenseAccountInput option[value='usr_0020:biz_0020:5100']")).toHaveCount(1);
  await expect(page.locator("#expenseAccountInput")).toHaveValue("usr_0020:biz_0020:5100");
  await page.locator("#expenseDateInput").fill("2026-10-13");
  await page.locator("#expensePayeeInput").fill("EazInvoice Browser Test Vendor");
  await page.locator("#expenseAmountInput").fill("250");
  await page.locator("#expenseDescriptionInput").fill("Automated Expense browser acceptance test");
  await page.locator("#expenseFundingAccountInput").selectOption("bacc_0013");
  const postingResponsePromise = page.waitForResponse((response) => response.url().endsWith("/expenses") && response.request().method() === "POST");
  await page.locator("#expenseCreateSubmit").click();
  const postingResponse = await postingResponsePromise;
  expect(postingResponse.status()).toBe(201);
  const postingBody = await postingResponse.json();
  const createdExpenseId = postingBody.expense?.id;
  expect(createdExpenseId).toMatch(/^exp_/);
  await expect(page.locator("#expenseCreateStatus")).toContainText("Expense exp_", { timeout: 30000 });
  const detailLink = page.locator(`#expensesList a[href*='expense=${createdExpenseId}']`);
  await expect(detailLink).toBeVisible();
  const href = await detailLink.getAttribute("href");
  const expenseId = new URL(href, baseURL).searchParams.get("expense");
  expect(expenseId).toBe(createdExpenseId);
  await page.goto(`${baseURL}${href}`);
  await page.locator("#expenseReversalForm").waitFor();
  await page.locator("#expenseReversalForm textarea[name='reason']").fill("Phase 3E.16 browser acceptance test reversal — synthetic Expense created solely to verify the reversal workflow.");
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator("#expenseReversalForm button[type='submit']").click();
  await expect(page.locator("#expenseDetailReversal")).toContainText("Reversal", { timeout: 30000 });
  await page.goto(`${baseURL}/apps/web/dashboard.html#expense-create`);
  await page.locator("#expenseCreateForm").waitFor();
  await page.locator("#expenseDateInput").fill("2026-10-13");
  await page.locator("#expensePayeeInput").fill("EazInvoice Browser Test Vendor");
  await page.locator("#expenseAmountInput").fill("501");
  await page.locator("#expenseDescriptionInput").fill("Insufficient cash validation — expected rejection");
  await page.locator("#expenseCategoryInput").selectOption("expcat_0001");
  await page.locator("#expenseFundingAccountInput").selectOption("bacc_0014");
  await page.locator("#expenseCreateSubmit").click();
  await expect(page.locator("#expenseCreateStatus")).toContainText(/insufficient|500|balance/i, { timeout: 30000 });
});
