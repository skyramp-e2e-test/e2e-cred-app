import type { Locator, Page } from "@playwright/test";

/** Reads a credential the run or CI supplies; never defaulted. */
export function requiredEnv(name: string): string {
  const value = process.env[name];
  if (value === undefined || value === "") {
    throw new Error(`${name} is not set: these tests sign in with the credentials the environment supplies`);
  }
  return value;
}

/** The sign-in page at /login. */
export class LoginPage {
  readonly email: Locator;
  readonly password: Locator;
  readonly signIn: Locator;

  constructor(readonly page: Page) {
    this.email = page.getByLabel("Email");
    this.password = page.getByLabel("Password");
    this.signIn = page.getByRole("button", { name: "Sign in" });
  }

  async goto(): Promise<void> {
    await this.page.goto("/login");
  }

  async signInAs(email: string, password: string): Promise<void> {
    await this.email.fill(email);
    await this.password.fill(password);
    await this.signIn.click();
  }
}

/** The Items page at /items. */
export class ItemsPage {
  readonly levelOneHeadings: Locator;
  readonly userStatus: Locator;
  readonly newItem: Locator;
  readonly addItem: Locator;
  readonly itemError: Locator;
  readonly items: Locator;

  constructor(readonly page: Page) {
    this.levelOneHeadings = page.getByRole("heading", { level: 1 });
    this.userStatus = page.getByTestId("user-status");
    this.newItem = page.getByLabel("New item");
    this.addItem = page.getByRole("button", { name: "Add item" });
    this.itemError = page.getByTestId("item-error");
    this.items = page.getByTestId("item");
  }

  async goto(): Promise<void> {
    await this.page.goto("/items");
  }

  /** A heading whose accessible name is exactly `name`. */
  heading(name: string): Locator {
    return this.page.getByRole("heading", { name, exact: true });
  }
}
