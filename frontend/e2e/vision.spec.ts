import { expect, test } from "./fixtures";

test("synthetic scene remains labeled and IoU evaluation renders actual matching counts", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Executar cena sintética/ }).click();
  await expect(
    page
      .getByText("synthetic fixture — NOT model inference", { exact: true })
      .first(),
  ).toBeVisible();
  await expect(
    page.getByRole("img", {
      name: "Cena sintética com caixas de detecção de equipamentos",
    }),
  ).toBeVisible();
  const box = { label: "helmet", confidence: 0.9, box: [10, 10, 50, 50] };
  await page
    .getByRole("textbox", { name: "Anotações de avaliação JSON", exact: true })
    .fill(JSON.stringify({ predictions: [box, box], truth: [box] }));
  const evaluated = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/evaluate") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: /Avaliar anotações/ }).click();
  const response = await evaluated;
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({
    true_positive: 1,
    false_positive: 1,
    false_negative: 0,
    precision: 0.5,
    recall: 1,
  });
  await expect(page.getByText(/"precision": 0.5/)).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});
