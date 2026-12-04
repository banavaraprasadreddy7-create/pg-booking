import { test, expect } from "@playwright/test"

for (const width of [360, 390, 768, 1024, 1440]) {
  test(`home fits ${width}px and loads room imagery`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto("/")
    await expect(page.getByRole("heading", { name: "Find your PG near campus." })).toBeVisible()
    await expect(page.getByRole("button", { name: "Search PGs" }).first()).toBeVisible()
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await expect.poll(() => page.getByAltText(/illustration of a shared student room/i).evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0)
  })
}

test("Country India opens state search and city selection updates the relevant PGs", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/")
  await page.getByRole("button", { name: "Open menu" }).click()
  await page.getByRole("button", { name: "Country India" }).click()
  const dialog = page.getByRole("dialog", { name: "Select a state or union territory" })
  await expect(dialog.getByRole("button")).toHaveCount(38)
  const stateSearch = dialog.getByRole("searchbox", { name: "Search states" })
  await stateSearch.fill("Andhra")
  await dialog.getByRole("button", { name: "Andhra Pradesh" }).click()
  await page.getByRole("searchbox", { name: "Search cities or districts" }).fill("Vijayawada")
  await page.getByRole("button", { name: /Vijayawada/ }).click()
  await page.getByRole("button", { name: /K L University/ }).click()
  await expect(page).toHaveURL(/college=K\+L\+University/)
  await expect(page.getByText("1 PG found")).toBeVisible()
  await expect(page.getByRole("heading", { name: "Terracotta House" })).toBeVisible()
  await page.getByRole("link", { name: "Home", exact: true }).click()
  await expect(page.getByRole("form", { name: "Search PGs" }).getByRole("combobox", { name: "City" }).locator("option:checked")).toHaveText("Vijayawada")
  await page.getByRole("button", { name: "Open menu" }).click()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("button", { name: "Open menu" })).toBeFocused()
})

test("mobile search, price filters, comparison and favourites work with demo data", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/")
  await page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("button", { name: "Search", exact: true }).click()
  const search = page.getByRole("dialog", { name: "Find a PG" })
  await search.getByLabel("Monthly budget").selectOption("7000")
  await search.getByRole("button", { name: "Search PGs" }).click()
  await expect(page.getByText("4 PGs found")).toBeVisible()
  await page.getByRole("button", { name: "Compare", exact: true }).first().click()
  await page.getByRole("button", { name: "Compare", exact: true }).first().click()
  await page.getByRole("link", { name: "Compare PGs", exact: true }).last().click()
  await expect(page.getByRole("table")).toBeVisible()
  await expect(page.getByRole("rowheader", { name: "Food rating" })).toBeVisible()
  await page.goto("/pg/bluebell-student-living")
  await expect(page.getByText("At least ₹6,800")).toBeVisible()
  await page.getByRole("button", { name: "Save PG", exact: true }).click()
  await page.goto("/favourites")
  await expect(page.getByRole("heading", { name: "Bluebell Student Living" })).toBeVisible()
})

test("unsupported states show an accurate empty result", async ({ page }) => {
  await page.goto("/search?state=Delhi")
  await expect(page.getByRole("heading", { name: "No PGs found" })).toBeVisible()
  await page.goto("/search?state=Andhra+Pradesh&city=Kurnool")
  await expect(page.getByText("This city has no published listings yet.")).toBeVisible()
  await page.goto("/offers")
  await expect(page.getByRole("heading", { name: "No active offers" })).toBeVisible()
})

test("voice search waits for an explicit click and stops when its dialog closes", async ({ page }) => {
  await page.addInitScript(() => {
    class TestRecognition {
      start() { document.documentElement.dataset.micStarted = "true" }
      abort() { document.documentElement.dataset.micStopped = "true" }
    }
    Object.defineProperty(window, "SpeechRecognition", { configurable: true, value: TestRecognition })
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/")
  await page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("button", { name: "Search", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "Find a PG" })
  await expect(page.locator("html")).not.toHaveAttribute("data-mic-started", "true")
  await dialog.getByRole("button", { name: "Use microphone" }).click()
  await expect(page.locator("html")).toHaveAttribute("data-mic-started", "true")
  await dialog.getByRole("button", { name: "Close search" }).click()
  await expect(page.locator("html")).toHaveAttribute("data-mic-stopped", "true")
  await expect(dialog).not.toBeVisible()
})
