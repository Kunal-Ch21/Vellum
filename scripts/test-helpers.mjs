export async function chooseOption(page, label, value) {
  await page.getByRole('combobox', {name:label,exact:true}).click();
  await page.getByRole('option').and(page.locator(`[data-value=${JSON.stringify(value)}]`)).click();
}
