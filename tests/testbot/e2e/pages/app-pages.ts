import type { Locator, Page } from "@playwright/test";

/** The signed-in account: the app's seeded test user, read from the run's login variables. */
export function loginCredentials(): { email: string; password: string } {
  const email = process.env.SKYRAMP_UI_USERNAME;
  const password = process.env.SKYRAMP_UI_PASSWORD;
  if (!email || !password) {
    throw new Error("SKYRAMP_UI_USERNAME and SKYRAMP_UI_PASSWORD must be set to sign in");
  }
  return { email, password };
}

/** Pages share the nav bar. */
export class NavBar {
  readonly loginLink: Locator;

  constructor(page: Page) {
    this.loginLink = page.getByTestId("nav-login");
  }
}

/** /login */
export class LoginPage {
  readonly heading: Locator;
  readonly email: Locator;
  readonly password: Locator;
  readonly submit: Locator;

  constructor(readonly page: Page) {
    this.heading = page.getByRole("heading", { name: "Sign in", exact: true });
    this.email = page.getByLabel("Email");
    this.password = page.getByLabel("Password");
    this.submit = page.getByRole("button", { name: "Sign in" });
  }

  async goto(): Promise<void> {
    await this.page.goto("/login");
  }

  async signIn(email: string, password: string): Promise<void> {
    await this.email.fill(email);
    await this.password.fill(password);
    await this.submit.click();
  }
}

/** /items */
export class ItemsPage {
  readonly heading: Locator;
  readonly levelOneHeadings: Locator;
  readonly oldHeading: Locator;
  readonly userStatus: Locator;
  readonly newItemInput: Locator;
  readonly addItemButton: Locator;
  readonly itemError: Locator;
  readonly items: Locator;

  constructor(readonly page: Page) {
    this.heading = page.getByRole("heading", { name: "Your items", exact: true });
    this.levelOneHeadings = page.getByRole("heading", { level: 1 });
    this.oldHeading = page.getByRole("heading", { name: "Items", exact: true });
    this.userStatus = page.getByTestId("user-status");
    this.newItemInput = page.getByLabel("New item");
    this.addItemButton = page.getByRole("button", { name: "Add item" });
    this.itemError = page.getByTestId("item-error");
    this.items = page.getByTestId("item");
  }

  async goto(): Promise<void> {
    await this.page.goto("/items");
  }

  itemNamed(name: string): Locator {
    return this.items.filter({ hasText: name });
  }
}
