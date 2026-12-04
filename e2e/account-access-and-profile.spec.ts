import { expect, test, type Page } from "@playwright/test";

interface Credentials {
  email: string;
  password: string;
}

const initialAdminEmail = "shivakumar10j.20@gmail.com";
const adminPassword = process.env["SMARTHIRE_E2E_ADMIN_PASSWORD"];

function readCredentials(prefix: "CANDIDATE" | "RECRUITER"): Credentials | null {
  const email = process.env[`SMARTHIRE_E2E_${prefix}_EMAIL`];
  const password = process.env[`SMARTHIRE_E2E_${prefix}_PASSWORD`];
  if (!email || !password) return null;
  return { email, password };
}

async function signIn(page: Page, credentials: Credentials) {
  await page.goto("/auth");
  await page.locator('input[type="email"]').fill(credentials.email);
  await page.locator('input[type="password"]').fill(credentials.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

async function openProfile(page: Page, credentials: Credentials, role: "CANDIDATE" | "RECRUITER") {
  await signIn(page, credentials);
  await page.goto("/profile");
  await expect(page.getByText(role, { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Account profile", exact: true })).toBeVisible();
}

function profileInput(page: Page, label: "Full name" | "Headline") {
  return page
    .locator(".real-profile-form")
    .getByText(label, { exact: true })
    .locator("..")
    .locator("input");
}

async function updateAndVerifyProfile(page: Page, role: "candidate" | "recruiter") {
  const nameInput = profileInput(page, "Full name");
  const headlineInput = profileInput(page, "Headline");

  // The signup trigger must have created a profile row before the profile can be edited.
  await expect(nameInput).not.toHaveValue("");

  const name = `E2E ${role} ${Date.now()}`;
  const headline = `Persisted ${role} browser test profile`;
  await nameInput.fill(name);
  await headlineInput.fill(headline);

  const savedProfile = page.waitForResponse((response) => {
    const request = response.request();
    return (
      request.method() === "PATCH" &&
      new URL(response.url()).pathname.endsWith("/rest/v1/profiles") &&
      response.ok()
    );
  });
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await savedProfile;

  await page.reload();
  await expect(profileInput(page, "Full name")).toHaveValue(name);
  await expect(profileInput(page, "Headline")).toHaveValue(headline);
}

test.describe("initial administrator access", () => {
  test.skip(
    !adminPassword,
    "Set SMARTHIRE_E2E_ADMIN_PASSWORD to run the initial administrator test.",
  );

  test("the designated account can open the administrator profile view", async ({ page }) => {
    if (!adminPassword) throw new Error("Administrator test credentials were not configured.");

    await signIn(page, { email: initialAdminEmail, password: adminPassword });
    await page.goto("/admin");
    await expect(page.getByText("ADMIN", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Registered profiles", exact: true }),
    ).toBeVisible();
  });
});

test.describe("candidate access and profile persistence", () => {
  const credentials = readCredentials("CANDIDATE");
  test.skip(!credentials, "Set the candidate E2E email and password to run candidate tests.");

  test("a candidate cannot open the administrator view", async ({ page }) => {
    if (!credentials) throw new Error("Candidate test credentials were not configured.");

    await signIn(page, credentials);
    await page.goto("/admin");
    await expect(
      page.getByRole("heading", { name: "Administrator access required", exact: true }),
    ).toBeVisible();
  });

  test("the candidate's signup-created profile updates and persists after reload", async ({
    page,
  }) => {
    if (!credentials) throw new Error("Candidate test credentials were not configured.");

    await openProfile(page, credentials, "CANDIDATE");
    await updateAndVerifyProfile(page, "candidate");
  });
});

test.describe("recruiter profile persistence", () => {
  const credentials = readCredentials("RECRUITER");
  test.skip(!credentials, "Set the recruiter E2E email and password to run recruiter tests.");

  test("the recruiter's signup-created profile updates and persists after reload", async ({
    page,
  }) => {
    if (!credentials) throw new Error("Recruiter test credentials were not configured.");

    await openProfile(page, credentials, "RECRUITER");
    await updateAndVerifyProfile(page, "recruiter");
  });
});
