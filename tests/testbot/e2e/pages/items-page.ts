import type { Locator, Page } from "@playwright/test";

/** The items page at /items (public/items.html). */
export class ItemsPage {
  readonly level1Headings: Locator;
  readonly heading: Locator;
  readonly oldHeading: Locator;
  readonly userStatus: Locator;
  readonly newItem: Locator;
  readonly addItem: Locator;
  readonly error: Locator;
  readonly list: Locator;
  readonly items: Locator;

  constructor(private readonly page: Page) {
    this.level1Headings = page.getByRole("heading", { level: 1 });
    this.heading = page.getByRole("heading", { level: 1, name: "Your items", exact: true });
    this.oldHeading = page.getByRole("heading", { name: "Items", exact: true });
    this.userStatus = page.getByTestId("user-status");
    this.newItem = page.getByLabel("New item");
    this.addItem = page.getByRole("button", { name: "Add item" });
    this.error = page.getByTestId("item-error");
    this.list = page.getByTestId("items-list");
    this.items = this.list.getByTestId("item");
  }

  async goto(baseUrl: string): Promise<void> {
    await this.page.goto(`${baseUrl}/items`);
  }
}
