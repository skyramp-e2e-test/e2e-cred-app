import type { Locator, Page } from "@playwright/test";

/** The /items page (public/items.html). */
export class ItemsPage {
  readonly heading: Locator;
  readonly userStatus: Locator;
  readonly navHome: Locator;
  readonly navLogin: Locator;
  readonly navItems: Locator;
  readonly logoutButton: Locator;
  readonly nameInput: Locator;
  readonly addButton: Locator;
  readonly error: Locator;
  readonly list: Locator;
  readonly items: Locator;

  constructor(readonly page: Page) {
    this.heading = page.getByRole("heading", { level: 1 });
    this.userStatus = page.getByTestId("user-status");
    this.navHome = page.getByTestId("nav-home");
    this.navLogin = page.getByTestId("nav-login");
    this.navItems = page.getByTestId("nav-items");
    this.logoutButton = page.getByTestId("logout-button");
    this.nameInput = page.getByTestId("item-name-input");
    this.addButton = page.getByTestId("add-item-submit");
    this.error = page.getByTestId("item-error");
    this.list = page.getByTestId("items-list");
    this.items = this.list.getByTestId("item");
  }

  async goto(): Promise<void> {
    await this.page.goto("/items");
  }

  /** Waits for the page's own load of /api/items, so the list is rendered before it is read. */
  async reload(): Promise<void> {
    const loaded = this.page.waitForResponse(
      (r) => r.url().endsWith("/api/items") && r.request().method() === "GET",
    );
    await this.page.reload();
    await loaded;
  }

  /** The names in the list, in the order shown (id order). */
  async itemNames(): Promise<string[]> {
    return this.items.allTextContents();
  }

  async addItem(name: string): Promise<void> {
    await this.nameInput.fill(name);
    await this.addButton.click();
  }
}

/** A name unique to this run, so a test finds the item it added. */
export function uniqueItemName(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
