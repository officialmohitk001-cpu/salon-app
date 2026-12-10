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

test("receptionist finds a client by name or last 4 digits", async ({ page }) => {
  await logIn(page, "reception@glow.test");
  await page.getByRole("link", { name: "Clients" }).click();
  const search = page.getByLabel("Search by name or mobile");
  await search.fill("0102");
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("link", { name: /Bhavna Demo/ })).toBeVisible();
  await search.fill("aart");
  await expect(page.getByRole("link", { name: /Aarti Demo/ })).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await search.fill("nobody at all");
  await expect(page.getByText("No client found.")).toBeVisible();
});

test("stylist has no client or staff screens", async ({ page }) => {
  await logIn(page, "stylist@glow.test");
  await expect(page.getByRole("link", { name: "Clients" })).toHaveCount(0);
  await page.goto("/clients");
  await expect(page).toHaveURL(/localhost:3000\/$/);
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

  // Clients: the demo salon's are invisible, a number is used once, and details survive a save.
  await page.goto("/clients");
  await expect(page.getByText("Aarti Demo")).toHaveCount(0);
  for (const name of [`Client ${stamp}`, "Copy"]) {
    await page.goto("/clients/new");
    await page.getByLabel("Name", { exact: true }).fill(name);
    await page.getByLabel("Mobile number").fill(`80${stamp}`);
    await page.getByLabel("Tags").fill("VIP, Bridal");
    await page.getByLabel(/Client agrees/).check();
    await page.getByRole("button", { name: "Save" }).click();
    if (name === "Copy") await expect(page.getByText("You already have a client with this mobile number.")).toBeVisible();
    else await expect(page).toHaveURL(/\/clients$/);
  }
  await page.goto("/clients");
  await page.getByLabel("Search by name or mobile").fill(stamp.slice(-4));
  await page.getByRole("link", { name: new RegExp(`Client ${stamp}`) }).click();
  await expect(page.getByLabel("Tags")).toHaveValue("VIP, Bridal");
  await expect(page.getByLabel(/Client agrees/)).toBeChecked();
  await expect(page.getByText(/Agreed on/)).toBeVisible();
});

test("owner imports clients from a pasted list and a file", async ({ page }) => {
  const stamp = String(Date.now()).slice(-7);
  await logIn(page, "new-owner@glow.test");
  await page.goto("/clients/import");

  await page.getByLabel("Choose a CSV file").setInputFiles({ name: "clients.xlsx", mimeType: "text/csv", buffer: Buffer.from("PK\u0003\u0004") });
  await expect(page.getByText(/This is an Excel file/)).toBeVisible();

  await page.getByLabel("Or paste your list here").fill(`Pasted A 701${stamp}\nPasted B 702${stamp}\nNo number`);
  await page.getByRole("button", { name: "Check the list" }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText("New clients: 2");
  await expect(page.getByText("Row 3: No Indian mobile number found")).toBeVisible();
  await page.getByRole("button", { name: "Import this list" }).click();
  await expect(page.getByRole("main").getByRole("status")).toHaveText("Clients added: 2. Existing clients completed: 0.");

  await page.getByRole("button", { name: "Import another list" }).click();
  await page.getByLabel("Choose a CSV file").setInputFiles({
    name: "clients.csv", mimeType: "text/csv",
    buffer: Buffer.from(`Name,Mobile,Birthday\nRenamed,701${stamp},12/05/1990\nFrom file,703${stamp},\n`),
  });
  await page.getByRole("button", { name: "Check the list" }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText("Already your clients: 1");
  await page.getByRole("button", { name: "Import this list" }).click();
  await expect(page.getByRole("main").getByRole("status")).toHaveText("Clients added: 1. Existing clients completed: 1.");

  await page.getByRole("link", { name: "See all clients" }).click();
  await page.getByLabel("Search by name or mobile").fill(`701${stamp}`);
  await page.getByRole("link", { name: `Pasted A 701${stamp.slice(0, 2)} ${stamp.slice(2)}` }).click();
  await expect(page.getByLabel("Birthday")).toHaveValue("1990-05-12");
  await expect(page.getByLabel(/Client agrees/)).not.toBeChecked();
});
