import { expect, test } from "@playwright/test";

test.describe("Phone layout (360px) and keyboard accessibility", () => {
  test.use({ viewport: { width: 360, height: 800 } });

  test("login page has no horizontal overflow and supports keyboard focus", async ({
    page,
  }) => {
    await page.goto("/login");

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);

    await page.keyboard.press("Tab");
    const focusedTag = await page.evaluate(
      () => document.activeElement?.tagName,
    );
    expect(focusedTag).toBe("INPUT");
  });
});
