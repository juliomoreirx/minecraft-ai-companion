import { expect, test, type Page } from "@playwright/test";
const errors: string[] = [];
test.beforeEach(async ({ page, baseURL }) => {
  errors.length = 0;
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text());
  });
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  page.on("websocket", (w) => errors.push(w.url()));
  await page.route("**/*", async (route) => {
    const url = route.request().url();
    if (new URL(url).origin !== baseURL) {
      errors.push(url);
      await route.abort();
    } else await route.continue();
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Vale dos Pinheiros" }),
  ).toBeVisible();
});
test.afterEach(() => expect(errors).toEqual([]));
function ui(page: Page) {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const nav = (name: string) =>
    page.getByRole("link", { name, exact: true }).click();
  const dialog = page.getByRole("dialog");
  const fill = (name: string, value: string) =>
    dialog.getByLabel(name, { exact: true }).fill(value);
  const save = async () => {
    await button("Salvar");
    await expect(dialog).toHaveCount(0);
  };
  return { button, nav, dialog, fill, save };
}
test("exemplo, estoque e projetos pessoais, edição e exclusão", async ({
  page,
}) => {
  const { button, nav, fill, save, dialog } = ui(page);
  await nav("Construções");
  const casa = page.locator(".plan").filter({ hasText: "Casa medieval" });
  await expect(casa.locator("td.warn")).toHaveText(["20", "60"]);
  await page.getByLabel("Perfil de dados").selectOption("local");
  await expect(casa).toHaveCount(0);
  await nav("Inventário");
  await button("Novo baú");
  await fill("Nome", "Oficina");
  await fill("Localização", "Casa");
  await save();
  await button("Novo item");
  await fill("ID Bedrock", "minecraft:stone");
  await fill("Nome", "Pedra");
  await fill("Quantidade", "20");
  await fill("Reservado", "5");
  await dialog
    .getByRole("combobox", { name: "Local", exact: true })
    .selectOption({ label: "Oficina" });
  await save();
  await expect(page.getByRole("row").last()).toContainText("Oficina");
  await page.getByTitle("Editar", { exact: true }).click();
  await fill("Quantidade", "25");
  await save();
  await expect(page.locator(".summary strong")).toHaveText([
    "25",
    "5",
    "20",
    "1",
  ]);
  await page.getByPlaceholder("Pesquisar nome ou ID").fill("vazio");
  await expect(page.getByText("Nenhum item encontrado.")).toBeVisible();
  await nav("Construções");
  await button("Novo projeto");
  for (const [k, v] of Object.entries({
    Nome: "Fortaleza",
    X: "12",
    Y: "8",
    Z: "16",
  }))
    await fill(k, v);
  await button("Material");
  await fill("ID Bedrock", "minecraft:stone");
  await fill("Quantidade necessária", "50");
  await button("Etapa");
  await fill("Etapa", "Fundação");
  await save();
  await expect(page.locator("td.warn")).toHaveText("30");
  await page.getByTitle("Editar", { exact: true }).click();
  await fill("Nome", "Forte");
  await save();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Forte" })).toBeVisible();
  await page.getByRole("checkbox", { name: "Fundação" }).click();
  await expect(page.locator("progress")).toHaveAttribute("value", "100");
  await page.getByTitle("Excluir", { exact: true }).click();
  await button("Cancelar");
  await page.getByTitle("Excluir", { exact: true }).click();
  await dialog.getByText("Excluir", { exact: true }).click();
  await expect(page.locator(".plan")).toHaveCount(0);
  await nav("Inventário");
  await page.getByTitle("Excluir", { exact: true }).click();
  await dialog.getByText("Excluir", { exact: true }).click();
  await expect(page.locator(".summary strong").first()).toHaveText("0");
});
test("objetivos, tarefas, receitas e configurações", async ({ page }) => {
  const { button, nav, fill, save, dialog } = ui(page);
  await page.getByLabel("Perfil de dados").selectOption("local");
  await expect(page.getByRole("heading", { name: "Meu mundo" })).toBeVisible();
  await button("Novo registro");
  await button("Novo objetivo");
  await fill("Nome", "Fazenda de trigo");
  await fill("Categoria", "Fazenda");
  await dialog.getByLabel("Prioridade").selectOption("Alta");
  await fill("Tarefa", "Semear trigo");
  await save();
  await page.getByRole("checkbox", { name: /Semear trigo/ }).click();
  await expect(page.getByText("Semear trigo")).toHaveCount(0);
  await nav("Sobrevivência");
  await expect(page.getByText(/Fazenda · Concluído/)).toBeVisible();
  await button("Receitas e dicas");
  await expect(
    page.getByText("Picareta de ferro", { exact: true }),
  ).toBeVisible();
  await button("Equipamentos");
  await button("Novo item");
  await fill("ID Bedrock", "minecraft:iron_pickaxe");
  await fill("Nome", "Picareta de ferro");
  await save();
  await expect(page.getByRole("row").last()).toContainText("Ferramentas");
  await nav("Configurações");
  await button("Renomear");
  await fill("Nome", "Meu vale");
  await save();
  await nav("Visão geral");
  await expect(page.getByRole("heading", { name: "Meu vale" })).toBeVisible();
});
test("navegação móvel sem transbordamento", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const name of [
    "Construções",
    "Inventário",
    "Sobrevivência",
    "Configurações",
    "Visão geral",
  ]) {
    await page.getByLabel("Alternar navegação").click();
    await ui(page).nav(name);
    await expect(page.locator(".bar b")).toHaveText(name);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(375);
  }
});

test("captura local de baú, reconhecimento, correção e confirmação", async ({
  page,
}) => {
  const { nav, button, dialog } = ui(page);
  await nav("Inventário");
  const png = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 648;
    c.height = 216;
    const ctx = c.getContext("2d")!;
    for (let i = 0; i < 27; i++) {
      const x = (i % 9) * 72,
        y = Math.floor(i / 9) * 72;
      ctx.fillStyle = "#444";
      ctx.fillRect(x, y, 72, 72);
      ctx.fillStyle = "#fff";
      ctx.fillRect(x + 4, y + 4, 68, 68);
      ctx.fillStyle = "#8b8b8b";
      ctx.fillRect(x + 4, y + 4, 64, 64);
    }
    ctx.fillStyle = "#15d6df";
    ctx.beginPath();
    ctx.moveTo(32, 9);
    ctx.lineTo(61, 31);
    ctx.lineTo(32, 62);
    ctx.lineTo(8, 31);
    ctx.fill();
    ctx.fillStyle = "white";
    [
      [6, 8, 16, 30, 17, 17, 14],
      [2, 6, 10, 18, 31, 2, 2],
    ].forEach((glyph, k) =>
      glyph.forEach((bits, j) => {
        for (let i = 0; i < 5; i++)
          if (bits & (16 >> i))
            ctx.fillRect(24 + k * 24 + i * 4, 40 + j * 4, 4, 4);
      }),
    );
    return c.toDataURL().split(",")[1];
  });
  let writes = 0;
  page.on("request", (r) => {
    if (r.method() === "POST") writes++;
  });
  await button("Ler captura");
  await dialog
    .getByLabel("Salvar em")
    .selectOption({ label: "Baú de madeira" });
  await dialog.locator("input[type=file]").setInputFiles({
    name: "grade.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  });
  await button("Ler itens");
  await expect(
    dialog.getByLabel("ID da posição 1", { exact: true }),
  ).toHaveValue("minecraft:diamond");
  await expect(dialog.getByLabel("Qtd.")).toHaveValue("64");
  await expect(dialog.getByText("Revisar totais")).toBeDisabled();
  await button("Diamante");
  const reading = dialog.getByLabel("Modo de leitura");
  await expect(reading).toHaveValue("partial");
  await reading.selectOption("complete");
  await dialog.getByLabel("Qtd.").fill("");
  await expect(dialog.getByText("Revisar totais")).toBeDisabled();
  await dialog.getByLabel("Qtd.").fill("42");
  await button("Revisar totais");
  await expect(dialog.getByText(/· Zerar/).first()).toBeVisible();
  await button("Voltar");
  expect(writes).toBe(0);
  await reading.selectOption("partial");
  await button("Revisar totais");
  expect(writes).toBe(0);
  await expect(dialog.getByText("Confirmar e salvar")).toBeDisabled();
  await dialog.getByLabel(/Conferi o local/).check();
  await button("Confirmar e salvar");
  await expect(
    page.getByRole("row").filter({ hasText: "Diamante" }),
  ).toContainText("Imagem");
  expect(writes).toBe(1);
});

test("mochila ao vivo atualiza a prévia sem gravar e ignora uma segunda grade", async ({
  page,
}) => {
  const { nav, button, dialog } = ui(page);
  await nav("Inventário");
  let writes = 0;
  page.on("request", (r) => {
    if (r.method() === "POST") writes++;
  });
  await page.evaluate(() => {
    // Exercise the actual media loop without sharing a desktop or running the game.
    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 600;
    const ctx = canvas.getContext("2d")!;
    let chest = false,
      hover = false;
    window.addEventListener("hover", () => (hover = true));
    window.addEventListener("chest", () => (chest = true));
    function draw() {
      ctx.fillStyle = "#263443";
      ctx.fillRect(0, 0, 960, 600);
      ctx.fillStyle = "#c5c5c5";
      ctx.fillRect(293, 60, 374, 450);
      for (let row = chest ? -3 : 0; row < 4; row++)
        for (let col = 0; col < 9; col++) {
          const x = 318 + col * 36,
            y = 320 + row * 36 + (row === 3 ? 6 : row < 0 ? -48 : 0);
          ctx.fillStyle = "#444";
          ctx.fillRect(x, y, 36, 36);
          ctx.fillStyle = "#fff";
          ctx.fillRect(x + 2, y + 2, 34, 34);
          ctx.fillStyle = "#8b8b8b";
          ctx.fillRect(x + 2, y + 2, 32, 32);
          if (hover && row === 1 && col === 3) {
            ctx.fillStyle = "#fff";
            ctx.fillRect(x, y, 36, 36);
            ctx.fillStyle = "#64ac54";
            ctx.fillRect(x + 2, y + 2, 32, 32);
          }
          if (!row && !col) {
            ctx.fillStyle = "#15d6df";
            ctx.fillRect(x + 9, y + 7, 16, 20);
          }
          // On Bedrock, a stack can obscure both the right and bottom bevels.
          if (!row) {
            ctx.fillStyle = "#303030";
            ctx.fillRect(x + 12, y + 20, 24, 16);
            ctx.fillStyle = "#fff";
            [
              [6, 8, 16, 30, 17, 17, 14],
              [2, 5, 9, 17, 31, 1, 1],
            ].forEach((glyph, digit) =>
              glyph.forEach((bits, j) => {
                for (let i = 0; i < 5; i++)
                  if (bits & (16 >> i))
                    ctx.fillRect(
                      x + 12 + digit * 12 + i * 2,
                      y + 20 + j * 2,
                      2,
                      2,
                    );
              }),
            );
          }
        }
    }
    draw();
    const stream = canvas.captureStream(4);
    const video = stream.getVideoTracks()[0];
    Object.defineProperty(video, "getSettings", {
      value: () => ({ displaySurface: "window" }),
    });
    Object.defineProperty(navigator.mediaDevices, "getDisplayMedia", {
      value: async () => stream,
    });
    const timer = setInterval(() => {
      if (video.readyState === "ended") {
        clearInterval(timer);
        document.title = "Conexão encerrada";
      } else draw();
    }, 180);
  });
  await button("Conectar janela");
  await expect(
    page.getByText("Mochila visível", { exact: true }),
  ).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("hover")));
  await expect(
    page.getByText("Afaste o cursor dos itens para concluir a leitura"),
  ).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("chest")));
  await expect(
    page.getByText("Aguardando a mochila aberta", { exact: true }),
  ).toBeVisible();
  await button("Revisar mochila");
  await expect(dialog.getByLabel("Qtd.").first()).toHaveValue("64");
  await expect(
    dialog.getByLabel("ID da posição 1", { exact: true }),
  ).toHaveValue("minecraft:diamond");
  await button("Cancelar");
  await button("Parar");
  await expect(page).toHaveTitle("Conexão encerrada");
  expect(writes).toBe(0);
});
