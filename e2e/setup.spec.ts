import { expect, test, type Page } from "@playwright/test";

async function logIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("glow-demo-123");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL((url) => url.pathname !== "/login");
  // The home page sends people without a salon on to /setup.
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toHaveText(/Hello|Set up/);
  // Demo staff accept their invite the first time they log in.
  const join = page.getByRole("button", { name: "Join Glow Demo Salon" });
  if (await join.isVisible()) {
    await join.click();
    await expect(heading).toHaveText(/Hello/);
  }
}

test("login rejects a wrong password and protects the other pages", async ({ page }) => {
  await page.goto("/staff");
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("Email").fill("owner@glow.test");
  await page.getByLabel("Password", { exact: true }).fill("wrong-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("Wrong email or password.")).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveValue("owner@glow.test");
  await page.getByRole("link", { name: /forgot password/ }).click();
  await expect(page.getByRole("button", { name: "Send code" })).toBeVisible();
});

test("demo owner sees and edits the demo salon", async ({ page }) => {
  await logIn(page, "owner@glow.test");
  await expect(page.getByText("Glow Demo Salon")).toBeVisible();
  await page.getByRole("link", { name: "Services", exact: true }).click();
  await page.getByRole("link", { name: /Beard trim/ }).click();
  await page.getByLabel("Price (₹)").fill("abc");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(/Enter a price in rupees/)).toBeVisible();
  await page.getByLabel("Price (₹)").fill("150");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("link", { name: /Beard trim.*₹150/ })).toBeVisible();
});

test("receptionist cannot open staff or edit prices", async ({ page }) => {
  await logIn(page, "reception@glow.test");
  await expect(page.getByRole("link", { name: "Staff" })).toHaveCount(0);
  await page.goto("/staff");
  await expect(page).toHaveURL(/localhost:3000\/$/);
  await page.goto("/services");
  await expect(page.getByText("Beard trim")).toBeVisible();
  await expect(page.getByRole("link", { name: /Beard trim/ })).toHaveCount(0);
});

test("a new owner sets up a salon and sees only their own data", async ({ page }) => {
  const stamp = String(Date.now()).slice(-8);
  await logIn(page, "new-owner@glow.test");

  // Only the very first run has no salon; later runs continue with the same test salon.
  if (page.url().endsWith("/setup")) {
    await page.getByLabel("Your name").fill("Test Owner");
    await page.getByLabel("Salon name").fill("Automatic Test Salon");
    await page.getByLabel("Address").fill("1 Test Road, Pune");
    await page.getByLabel("State").selectOption({ label: "Maharashtra" });
    await page.getByRole("button", { name: "Save and add services" }).click();
    await expect(page.getByText("This GSTIN does not look right")).toBeVisible();
    await expect(page.getByLabel("Salon name")).toHaveValue("Automatic Test Salon");
    await page.getByLabel("No GST (not registered)").check();
    await expect(page.getByLabel("GSTIN")).toBeHidden();
    await page.getByRole("button", { name: "Save and add services" }).click();
    await expect(page).toHaveURL(/\/services$/);
  }

  await page.goto("/services");
  await expect(page.getByText("Beard trim")).toHaveCount(0);
  await page.getByRole("link", { name: "Add service" }).click();
  await page.getByLabel("Service name").fill(`Haircut ${stamp}`);
  await page.getByLabel("Price (₹)").fill("1,250.50");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("link", { name: new RegExp(`Haircut ${stamp}.*₹1,250\.50`) })).toBeVisible();

  await page.goto("/staff/new");
  await page.getByLabel("Name", { exact: true }).fill(`Stylist ${stamp}`);
  await page.getByLabel("Mobile number").fill(`90${stamp}`);
  await page.getByLabel("Commission %").fill("12.5");
  await page.getByLabel("Monday", { exact: true }).uncheck();
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByRole("link", { name: new RegExp(`Stylist ${stamp}`) }).click();
  await expect(page.getByLabel("Commission %")).toHaveValue("12.5");
  await expect(page.getByLabel("Monday", { exact: true })).not.toBeChecked();
  await expect(page.getByLabel("Tuesday", { exact: true })).toBeChecked();
});
