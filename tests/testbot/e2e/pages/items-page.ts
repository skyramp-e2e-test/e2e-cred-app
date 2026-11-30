import type { Locator, Page } from "@playwright/test";

/** The Items page (/items). */
export class ItemsPage {
  readonly heading: Locator;
  readonly userStatus: Locator;
  readonly newItemInput: Locator;
  readonly addItemButton: Locator;
  readonly itemError: Locator;
  readonly itemsList: Locator;
  readonly items: Locator;

  constructor(readonly page: Page) {
    this.heading = page.getByRole("heading", { level: 1 });
    this.userStatus = page.getByTestId("user-status");
    this.newItemInput = page.getByLabel("New item");
    this.addItemButton = page.getByRole("button", { name: "Add item" });
    this.itemError = page.getByTestId("item-error");
    this.itemsList = page.getByTestId("items-list");
    this.items = this.itemsList.getByRole("listitem");
  }

  /** The list entry whose whole text is exactly `name`. */
  itemNamed(name: string): Locator {
    return this.itemsList.getByRole("listitem").filter({ hasText: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) });
  }

  /** A level-1 heading whose whole text is exactly `text`. */
  headingNamed(text: string): Locator {
    return this.page.getByRole("heading", { level: 1, name: text, exact: true });
  }
}
