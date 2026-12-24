const { test, expect } = require("@playwright/test");
test.use({
  channel: process.env.CI ? undefined : "msedge",
  reducedMotion: "reduce",
});
for (const width of [1366, 390]) {
  test("Observatório " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("http://127.0.0.1:8765");
    await expect(page.locator(".chart canvas")).toBeVisible({ timeout: 15000 });
    await expect(page.getByLabel("Reproduzir")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await page.screenshot({
      path: "test-results/lab-" + width + ".png",
      fullPage: true,
    });
    await page.getByText("Explorar observações").click();
    await expect(page.getByText(/Sem injeção/)).toBeVisible();
    await page.getByText("Analisar sinal").click();
    await expect(page.getByText("Sinal em análise")).toBeVisible();
    await expect(page.getByText(/Período catalogado/i)).toBeVisible();
    const download = page.waitForEvent("download");
    await page.getByText("Exportar JSON").click();
    const exported = await download;
    expect(exported.suggestedFilename()).toContain(
      "asteria-10874614-observado",
    );
    await exported.saveAs("test-results/obs-" + width + ".json");
    await page.getByText("Simular um planeta").click();
    await page.getByText("Iniciar busca cega").click();
    await page.getByText("Revelar resposta").click();
    await expect(page.getByText(/passagens amostradas/)).toBeVisible();
    await page.getByRole("slider", { name: /Inclinação/ }).press("Home");
    await expect(page.getByText("Órbita sem trânsito")).toBeVisible();
    await page.getByText("Voltar aos dados reais").click();
    await expect(page.getByText(/Sem injeção/)).toBeVisible();
  });
}
test("Trocar estrela", async ({ page }) => {
  await page.goto("http://127.0.0.1:8765");
  await page.getByLabel("Alvo").selectOption("11904151");
  await expect(page.getByText(/3396 exposições/)).toBeVisible();
  await page.getByText("Analisar sinal").click();
  await expect(page.getByText(/harmônico/)).toBeVisible();
  await page.getByLabel("Alvo").selectOption("5780885");
  await expect(page.getByText(/3637 exposições/)).toBeVisible();
  await expect(page.getByText("Sinal em análise")).toHaveCount(0);
});
test("Catálogo real e abertura da curva", async ({ page }) => {
  await page.goto("http://127.0.0.1:8765");
  await page.getByRole("link", { name: "Explorar", exact: true }).click();
  await page.getByRole("link", { name: "Mapa e catálogo" }).click();
  const input = page.getByLabel("Pesquisar no catálogo");
  await input.fill("KIC 8191672");
  await expect(page.locator(".entry")).toHaveCount(1);
  await expect(page.locator(".planet h3")).toHaveText("Kepler-5 b");
  await page.getByText("Abrir curva de Kepler-5").click();
  await expect(page.getByText(/3734 exposições/)).toBeVisible();
  await page.goBack();
  await input.fill("TIC 27916356");
  await expect(page.locator(".planet h3")).toHaveText("Kepler-6 b");
  await input.fill("inexistente-987654");
  await page.getByText("Limpar filtros").click();
  await page.getByLabel("Próxima página").click();
  await expect(page.locator(".pager span")).toContainText("8–14");
  await input.fill("TRAPPIST-1 e");
  await expect(page.locator(".planet h3")).toHaveText("TRAPPIST-1 e");
  await expect(page.getByText(/Sem curva local/)).toBeVisible();
});
for (const width of [1366, 390]) {
  test("Curvas reais e métricas " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("http://127.0.0.1:8765");
    await page.getByRole("link", { name: "Investigar", exact: true }).click();
    const panel = page.locator("#pesquisa");
    await expect(panel.getByText(/BTJD/)).toBeVisible();
    await expect(panel.locator("canvas")).toBeVisible({ timeout: 15000 });
    await page.getByLabel("Vista do sinal").selectOption("2");
    await panel.locator("summary").click();
    await expect(panel.getByText("11/11")).toBeVisible();
    await panel.screenshot({ path: "test-results/research-" + width + ".png" });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await page.getByLabel("Missão e grupo").selectOption("false");
    await expect(panel.getByText(/BKJD/)).toBeVisible();
    await expect(panel.locator("canvas")).toBeVisible();
    const dl = page.waitForEvent("download");
    await panel.getByText("Baixar análise").click();
    expect((await dl).suggestedFilename()).toContain("observado");
    await page.getByLabel("Missão e grupo").selectOption("control");
    await expect(panel.getByText(/Controle sem registro/)).toBeVisible();
    await page.goto("http://127.0.0.1:8765/#catalogo");
    await page.getByLabel("Pesquisar no catálogo").fill("AU Mic b");
    await page.getByText("Abrir na pesquisa").click();
    await expect(
      panel.getByText("AU Mic b", { exact: true }).first(),
    ).toBeVisible();
  });
}
for (const width of [1366, 390]) {
  test("Validação da IA " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 920 });
    await page.goto("http://127.0.0.1:8765/#pesquisa");
    await page.getByRole("link", { name: "IA e rotina" }).click();
    const v = page.locator("#validacao");
    await expect(v.getByText("758", { exact: true })).toBeVisible();
    await v.screenshot({ path: "test-results/validacao-" + width + ".png" });
    for (const [label, total] of [
      ["Kepler", "48"],
      ["TESS", "50"],
      ["Injeções", "20"],
    ]) {
      await v.getByRole("button", { name: label, exact: true }).click();
      await expect(v.locator(".studyintro strong")).toHaveText(total);
      await expect(v.getByText("Pico errado", { exact: true })).toBeVisible();
      await v.getByRole("combobox").selectOption("match");
      await expect(v.getByText("Precisão", { exact: true })).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
    }
    await v.getByRole("button", { name: "Ruído" }).click();
    await expect(v.getByText("18 de 110")).toBeVisible();
    const dl = page.waitForEvent("download");
    await v.getByText("Dados do teste").click();
    expect((await dl).suggestedFilename()).toBe("stage3.json");
  });
}
test("Link direto para o painel v2", async ({ page }) => {
  await page.goto("http://127.0.0.1:8765/#validacao");
  await expect(
    page.getByRole("heading", { name: "Validação da IA" }),
  ).toBeInViewport();
});
test.describe("Ajuda", () => {
  test.use({ hasTouch: true });
  test("conceitos com mouse, teclado e toque", async ({ page }) => {
    await page.goto("http://127.0.0.1:8765/#validacao");
    const e = page.locator("#validacao [data-concept=eclipse]"),
      tip = page.getByRole("tooltip");
    await e.hover();
    await expect(tip).toContainText(/estrela/i);
    await page.keyboard.press("Escape");
    await expect(tip).toBeHidden();
    await e.focus();
    await page.keyboard.press("Tab");
    await expect(tip).toBeVisible();
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto("http://127.0.0.1:8765/#catalogo");
    for (const key of ["period", "radius", "distance", "discovery"]) {
      const term = page.locator("#catalogo dt [data-concept=" + key + "]");
      await term.tap();
      await expect(tip).toBeInViewport();
      await page.keyboard.press("Escape");
    }
    await page.getByRole("button", { name: "Glossário", exact: true }).tap();
    await page.getByLabel("Buscar explicação").fill("periodo orbital");
    await expect(page.locator(".dictionary article").first()).toBeVisible();
    await page.getByLabel("Fechar glossário").tap();
  });
});

for (const width of [1366, 390]) {
  test("Universo " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 910 });
    await page.goto("http://127.0.0.1:8765/#universo");
    const u = page.locator("#universo");
    await expect(u.locator("h2")).toBeInViewport({ timeout: 15000 });
    const map = u.locator(".sky>svg");
    await expect(map.locator("circle[data-star]")).toHaveCount(
      await page.getByLabel("Sistema estelar").locator("option").count(),
    );
    await u.screenshot({ path: "test-results/sky" + width + ".png" });
    const radii = await u
      .locator(".disc div")
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
    expect(radii[0] / radii[1]).toBeCloseTo(0.92, 2);
    const dot = map.locator("circle[data-star]").last(),
      before = await dot.getAttribute("cx");
    await map.press("ArrowLeft");
    await expect(dot).not.toHaveAttribute("cx", before);
    await u.getByLabel("Aproximar").click();
    await u.getByLabel("Restaurar mapa").click();
    await u.getByLabel("Sistema estelar").selectOption({ index: 0 });
    await page.getByLabel("Pesquisar no catálogo").fill("TRAPPIST-1 e");
    await page.getByText("Ver órbita no universo").click();
    await expect(u.locator(".tracks ellipse")).toHaveCount(7);
    await expect(u.getByLabel("Planeta do sistema")).toHaveValue(
      "TRAPPIST-1 e",
    );
    await u.getByText("Animar", { exact: true }).click();
    await expect(u.locator("output")).not.toHaveText("+ 0 dias");
    await u.getByText("Pausar", { exact: true }).click();
    await u.screenshot({ path: "test-results/tracks" + width + ".png" });
    await u.getByText("Isolar planeta").click();
    await expect(u.locator(".tracks ellipse")).toHaveCount(1);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  });
}
test("Geometria e movimento orbital", () => {
  const { xyz, position } = require("./src/sky.ts");
  const { systems } = require("./public/universe.json");
  for (const s of systems) {
    if (Math.abs(Math.hypot(...xyz(s)) - 1000 / s.plx) > 1e-8)
      throw Error(s.name);
    for (const p of s.planets) {
      const e = p.e ?? 0;
      for (const [phase, r] of [
        [0, 1 - e],
        [0.5, 1 + e],
        [1, 1 - e],
      ]) {
        if (
          Math.abs(Math.hypot(...position(p, p.period * phase)) / p.axis - r) >
          1e-7
        )
          throw Error(p.name);
      }
    }
  }
});
for (const width of [1366, 390]) {
  test("Central " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 920 });
    await page.goto("http://127.0.0.1:8765/#descobertas");
    const q = page.locator("#descobertas");
    await expect(
      q.getByRole("heading", { name: "Central de descobertas" }),
    ).toBeInViewport({ timeout: 15000 });
    await expect(q.locator(".counts strong").first()).toHaveText("240");
    await q.screenshot({ path: "test-results/queue" + width + ".png" });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await q.getByLabel("Próximos sinais").click();
    await expect(q.locator(".qpager")).toContainText("7–12");
    await q
      .getByLabel("Missão", { exact: true })
      .selectOption({ label: "TESS" });
    await expect(q.locator(".qpager")).toContainText("de 24");
    await q.getByLabel("Buscar sinal").fill("TIC 289793076");
    await expect(q.locator("button.qrow")).toHaveCount(1);
    await q.getByText("Examinar curva").click();
    await expect(page.getByLabel("Estrela de pesquisa")).toHaveValue(
      "TIC289793076",
    );
    await q.getByLabel("Nota de revisão").fill("Conferir época");
    await q
      .getByLabel("Decisão de revisão")
      .selectOption({ label: "Em revisão" });
    await q.getByText("Salvar revisão").click();
    await expect(q.getByRole("status")).toContainText("Revisão salva");
    await page.reload();
    await q.locator(".counts button").filter({ hasText: "Em revisão" }).click();
    await expect(q.locator("button.qrow")).toHaveCount(1);
    await q.getByText(/Histórico deste sinal/).click();
    await expect(q.getByText(/Conferir época/)).toBeVisible();
    await q
      .getByLabel("Decisão de revisão")
      .selectOption({ label: "Arquivado" });
    await q.getByText("Salvar revisão").click();
    await expect(q.getByText(/Nenhum sinal corresponde/)).toBeVisible();
    const dl = page.waitForEvent("download");
    await q.getByText("Exportar fila e histórico").click();
    const result = JSON.parse(
      require("fs").readFileSync(await (await dl).path(), "utf8"),
    );
    expect(result.history.map((e) => e.status)).toEqual([
      "Em revisão",
      "Arquivado",
    ]);
    expect(result.records).toHaveLength(
      240 + require("./public/research/watch/index.json").records.length,
    );
  });
}
test("Triagem ignora rótulos e rejeita curvas divergentes", () => {
  const { triage } = require("./src/triage.ts");
  const rows = [
    ...require("./public/research/kepler.json"),
    ...require("./public/research/tess.json"),
  ].filter((r) => r.info);
  const data = {
    rows,
    peaks: require("./public/research/detections.json"),
    report: require("./public/research/scores.json"),
  };
  const order = (d) => triage(d).map((i) => [i.key, i.category, i.priority]);
  const baseline = order(data);
  expect(baseline).toHaveLength(240);
  expect(
    order({
      ...data,
      rows: rows.map((r) => ({ ...r, label: {}, group: "", split: "" })),
    }),
  ).toEqual(baseline);
  expect(order({ ...data, rows: [{ ...rows[0], sha256: "invalid" }] })).toEqual(
    [],
  );
});

for (const width of [1366, 390]) {
  test("Monitoramento " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 920 });
    await page.goto("http://127.0.0.1:8765/#monitoramento");
    const m = page.locator("#monitoramento"),
      q = page.locator("#descobertas"),
      research = page.locator("#pesquisa");
    await expect(m.locator("h2")).toBeInViewport({ timeout: 15000 });
    const index = require("./public/research/watch/index.json");
    const first = index.reports[0];
    await m.getByLabel("Relatório de coleta").selectOption(first.finished);
    await expect(m.locator(".watchstats strong").first()).toHaveText(
      String(first.events.length),
    );
    await m.getByText("Classe alterada", { exact: false }).click();
    await expect(m.locator(".watchline")).toHaveCount(2);
    await m.screenshot({ path: "test-results/monitor" + width + ".png" });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    const id = await m.getByLabel("Observação monitorada").inputValue();
    await m.getByText("Revisar sinal").click();
    await expect(q.locator("button.qrow")).toHaveCount(1);
    await q.getByText("Examinar curva").click();
    await expect(research.getByLabel("Estrela de pesquisa")).toHaveValue(id);
    await expect(research.locator("canvas")).toBeVisible({ timeout: 15000 });
    await expect(research.getByText("BTJD", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "TESS", exact: true }).click();
    await m.getByText("Ver anterior").click();
    await expect(q.locator("button.qrow")).toHaveCount(1);
    await page.getByRole("link", { name: "TESS", exact: true }).click();
    const dl = page.waitForEvent("download");
    await m.getByText("Baixar relatório").click();
    const doc = JSON.parse(
      require("fs").readFileSync(await (await dl).path(), "utf8"),
    );
    expect(doc.products.length).toBe(first.events.length);
  });
}
for (const width of [1366, 390]) {
  test("Dossiê " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("http://127.0.0.1:8765/#investigacao");
    const d = page.locator("#investigacao"),
      pick = d.getByLabel("Dossiê do sinal");
    await expect(d.locator("h2")).toBeInViewport({ timeout: 15000 });
    await expect(pick.locator("option")).toHaveCount(
      require("./public/research/watch/index.json").records.filter(
        (i) => i.comparison.status === "Período diferente",
      ).length,
    );
    await pick.selectOption("TIC290131778-S95-0292");
    await expect(d.getByText(/Pico 3 ·/)).toBeVisible();
    await expect(d.locator(".fold circle").first()).toBeVisible();
    await d.screenshot({ path: "test-results/dossier" + width + ".png" });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    const dl = page.waitForEvent("download");
    await d.getByText("Baixar dossiê").click();
    const doc = JSON.parse(
      require("fs").readFileSync(await (await dl).path(), "utf8"),
    );
    expect(doc.checks.others[0].matches.map((m) => m.factor)).toEqual([
      3, 2, 1,
    ]);
    expect(doc.checks.primary.usable).toBe(6);
    await d.getByText("Abrir dossiê do setor 1", { exact: false }).click();
    await expect(pick).toHaveValue("TIC290131778");
    await d.getByText("Voltar à fila").click();
    await expect(page.locator(".qrow[aria-pressed=true]")).toContainText(
      "290131778",
    );
    await page.getByText("Abrir dossiê", { exact: true }).click();
    await expect(d.locator("h2")).toBeInViewport();
    await pick.selectOption("5705819");
    await expect(d.getByText(/Há apenas uma curva/)).toBeVisible();
    await expect(d.getByText(/BKJD/).first()).toBeAttached();
  });
}
for (const width of [1366, 390]) {
  test("Setores independentes " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 920 });
    await page.goto("http://127.0.0.1:8765/#multissetorial/317060587");
    const s = page.locator("#multissetorial");
    await expect(s.locator("h2")).toBeInViewport({ timeout: 15000 });
    await expect(s.locator(".msresult")).toContainText("317060587");
    await expect(s.locator(".mschoices button")).toHaveCount(5);
    await expect(s.locator(".mslist").last().locator("summary")).toHaveCount(4);
    await s.locator(".mslist").last().locator("summary").first().click();
    await expect(
      s.locator(".mslist details[open]").getByText("FITS original no MAST"),
    ).toBeVisible();
    await s.locator(".mschoices button").nth(1).click();
    await expect(s.locator(".msresult")).toContainText("260708537");
    await expect(s.locator(".controlplot circle")).toHaveCount(199);
    await s.screenshot({ path: "test-results/sector" + width + ".png" });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await s.getByText("Dossiê do setor 95").click();
    await expect(page.getByLabel("Dossiê do sinal")).toHaveValue(
      "TIC260708537-S95-0292",
    );
    const d = page.locator("#investigacao");
    const dl = page.waitForEvent("download");
    await d.getByText("Baixar dossiê").click();
    const doc = JSON.parse(
      require("fs").readFileSync(await (await dl).path(), "utf8"),
    );
    expect(doc.multisector.test.usable).toBe(7);
    await d.locator(".casefollow a").click();
    await expect(s.locator("h2")).toBeInViewport();
  });
}
test("Exportação aguarda o monitor", async ({ page }) => {
  let release;
  const block = new Promise((resolve) => {
    release = resolve;
  });
  await page.route("**/research/watch/index.json", async (route) => {
    await block;
    await route.continue();
  });
  await page.goto("http://127.0.0.1:8765/#descobertas");
  const q = page.locator("#descobertas");
  await expect(q.getByText("Carregando fila completa…")).toBeDisabled({
    timeout: 15000,
  });
  release();
  await expect(q.getByText("Exportar fila e histórico")).toBeEnabled({
    timeout: 15000,
  });
});
for (const width of [1366, 390]) {
  test("Expansão " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("http://127.0.0.1:8765/#expansao");
    const s = page.locator("#expansao");
    await expect(s.locator("button.xcols")).toHaveCount(5, { timeout: 15000 });
    await expect(s.locator("h2")).toBeInViewport();
    await s.screenshot({ path: "test-results/expansion" + width + ".png" });
    await s.getByText("Avançar", { exact: true }).click();
    await s.getByText("Só 5 de 5").click();
    const id = await s.locator("button.xcols strong").nth(1).innerText();
    await s.getByLabel("Buscar estrela por KIC").fill("KIC " + id);
    await expect(s.locator(".xcriteria")).toContainText(id);
    await s.getByText("Pontos", { exact: true }).click();
    await expect(
      page.getByText("Prioridade de revisão", { exact: true }).first(),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    const download = page.waitForEvent("download");
    await s.getByText("Baixar ranking").click();
    expect(
      JSON.parse(
        require("fs").readFileSync(await (await download).path(), "utf8"),
      ).items.length,
    ).toBeGreaterThan(1000);
    await s.locator("select").selectOption("389918400");
    await expect(s.locator(".xfollow")).toContainText("Cobertura insuficiente");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await s.getByText(/Dossiê original/).click();
    await expect(page.getByLabel("Dossiê do sinal")).toHaveValue(
      /TIC389918400-/,
    );
  });
}
for (const width of [390, 1366]) {
  test("Revisão Kepler " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 870 });
    await page.goto("http://127.0.0.1:8765/#revisao/7199010");
    const r = page.locator("#revisao");
    await expect(r.locator(".rvhead")).toContainText("14 de 14", {
      timeout: 15000,
    });
    await expect(r.locator("h2")).toBeInViewport();
    await r.screenshot({ path: "test-results/review" + width + ".png" });
    await r.locator(".rvchoices button").nth(2).click();
    await expect(r.locator(".rvhead")).toContainText("18 de 18");
    await r.getByRole("button", { name: /Trimestre 5 ·/ }).click();
    await expect(r.locator(".rvread")).toContainText("Q5");
    await r.locator("summary").first().click();
    await expect(r.locator("tbody tr").first()).toBeVisible();
    await r.locator(".rvchoices button").last().click();
    await expect(r).toContainText("resultado fica em aberto");
    await expect(r.locator(".rvhead")).toContainText("Fora da faixa");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await r.getByText("Busca cega", { exact: true }).click();
    await expect(page.getByRole("tooltip")).toContainText(
      "Busca cega por trimestre",
    );
  });
}
for (const width of [1366, 390]) {
  test("Método e código " + width, async ({ page }) => {
    test.setTimeout(80000);
    await page.setViewportSize({ width, height: 880 });
    await page.goto("http://127.0.0.1:8765/?codigo=11");
    const src = page.locator("pre code");
    await expect(src).toContainText("def restore(", { timeout: 15000 });
    await page.screenshot({ path: "test-results/book" + width + ".png" });
    const download = page.waitForEvent("download");
    await page.getByText("Baixar", { exact: true }).click();
    expect(
      require("fs").readFileSync(await (await download).path(), "utf8"),
    ).toBe(await src.textContent());
    for (
      let i = 0;
      i < (await page.locator(".bookgrid select option").count());
      i++
    ) {
      if (width === 390)
        await page.locator(".bookgrid select").selectOption(String(i));
      else await page.locator(".bookgrid aside button").nth(i).click();
      const files = page.locator(".bookfiles button");
      for (const file of await files.all()) {
        await file.click();
        const name = await file.innerText();
        const folder = name.endsWith(".mts")
          ? "./"
          : name.endsWith(".py")
            ? "../src/asteria/"
            : name.endsWith(".yml")
              ? "../.github/workflows/"
              : "src/";
        const raw = require("fs")
          .readFileSync(folder + name, "utf8")
          .replaceAll("\r\n", "\n");
        await expect
          .poll(
            async () =>
              (await src.textContent()).replaceAll("\r\n", "\n") === raw,
            { message: name },
          )
          .toBe(true);
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
    }
  });
  test("Gaia " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 880 });
    await page.goto("http://127.0.0.1:8765/#gaia");
    await expect(page.locator(".orbitrow")).toHaveCount(5);
    await expect(page.locator(".orbitpair")).toContainText("18,8599");
    await expect(page.locator("#gaia h2")).toBeInViewport();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  });
  test("Guia e teclado " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 870 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("http://127.0.0.1:8765/");
    const guide = page.locator("#guia summary");
    await guide.press("Enter");
    await page.locator("#guia a").first().press("Enter");
    await expect(page.locator("#observacoes")).toBeFocused();
    const plot = page.locator(".plot canvas");
    await plot.press("Home");
    await plot.press("ArrowRight");
    await expect(plot).toHaveAttribute("aria-valuenow", "2");
    await plot.press("End");
    expect(await plot.getAttribute("aria-valuenow")).toBe(
      await plot.getAttribute("aria-valuemax"),
    );
    await expect(plot).toHaveAttribute("aria-valuetext", /milhão/);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  });
  test("Integridade e recuperação " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 880 });
    await page.goto("http://127.0.0.1:8765/#versao");
    const section = page.locator("#versao");
    await expect(section.locator("h2")).toBeInViewport();
    const file = "**/research/gaia-check.json";
    await page.route(file, (r) => r.fulfill({ body: "{}" }));
    await section.locator("button").click();
    await expect(section).toContainText("12 de 13", { timeout: 15000 });
    await expect(section).toContainText("Divergente");
    await page.unroute(file);
    await section.locator("button").click();
    await expect(section).toContainText("13 de 13", { timeout: 15000 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  });
  test("Cobertura TESS " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("http://127.0.0.1:8765/#cobertura");
    const s = page.locator("#cobertura"),
      rows = require("./public/research/watch/index.json").records.map(
        (i) => i.row.info,
      );
    await expect(s.locator("h2")).toBeInViewport({ timeout: 15000 });
    await expect(s.locator(".covstats span").first()).toHaveText(
      String(new Set(rows.map((r) => r.tic)).size),
    );
    await s.locator(".covplot button").first().click();
    const n = Math.min(...rows.map((r) => r.sector));
    await expect(s.locator("option")).toHaveCount(
      rows.filter((r) => r.sector === n).length,
    );
    await s.locator("select").selectOption({ index: 1 });
    await expect(s.locator(".covdetail a").first()).toHaveAttribute(
      "href",
      rows.filter((r) => r.sector === n)[1].url,
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await s.screenshot({ path: "test-results/cov" + width + ".png" });
    await s.getByText("Revisar esta curva").click();
    await expect(page.locator("button.qrow")).toHaveCount(1);
  });
  test("Redes neurais " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 880 });
    await page.goto("http://127.0.0.1:8765/#redes");
    const s = page.locator("#redes");
    await expect(s.locator("h2")).toBeInViewport({ timeout: 15000 });
    await expect(s.locator(".deepmodel")).toHaveCount(5);
    const res = s.locator("[data-model=residual]");
    await expect(res).toContainText("1 de 28");
    await s.screenshot({ path: "test-results/deep" + width + ".png" });
    await s.getByRole("button", { name: "TESS", exact: true }).click();
    await expect(res).toContainText("0 de 25");
    await s.locator("select").selectOption("match");
    await expect(res).toContainText("0 de 16");
    await expect(s.locator("[data-model=multiscale]")).toContainText("2 de 16");
    await s.locator("summary").click();
    await expect(s.locator("details")).toContainText("168 eventos");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  });
  test("Rotina científica " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 890 });
    await page.goto("http://127.0.0.1:8765/#rotina");
    const s = page.locator("#rotina");
    await expect(s.locator("h2")).toBeInViewport({ timeout: 15000 });
    const data = require("./public/research/watch/pipeline.json");
    const lines = s.locator(".runlog li");
    await expect(lines).toHaveCount(Math.min(4, data.timeline.length));
    await expect(lines.first().locator("time")).toHaveAttribute(
      "datetime",
      data.at,
    );
    await expect(s.locator("option")).toHaveCount(data.records.length);
    const row = data.records.find((v) => v.archive && v.scores);
    await s.locator("select").selectOption(row.id);
    await expect(s.locator(".routebar")).toHaveCount(2);
    await expect(s.locator(".routegrid a")).toHaveAttribute("href", row.url);
    await s.screenshot({ path: "test-results/rotina" + width + ".png" });
    await s.getByText("Histórico mensal das redes").click();
    await expect(s.locator(".monthlyrow")).toHaveCount(data.history.length);
    await s.getByText("Revisão mensal dos cinco alvos Kepler").click();
    await expect(s.locator("details").first()).toContainText("KIC7869590");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await s.getByText("Método e código").click();
    await expect(page.locator("pre code")).toContainText("def monthly");
    await expect(page.locator(".bookgrid article")).toContainText("16.1");
  });
  test("Anomalias " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 870 });
    await page.goto("http://127.0.0.1:8765/#anomalias");
    const panel = page.locator("#anomalias");
    const report = require("./public/research/watch/anomaly.json");
    await expect(panel.locator("h2")).toBeInViewport({ timeout: 15000 });
    await expect(
      panel.locator(".afilters select").last().locator("option"),
    ).toHaveCount(report.items.length);
    await expect(panel.locator(".areason h3")).toContainText(
      String(report.items[0].tic),
    );
    await panel.screenshot({ path: "test-results/odd" + width + ".png" });
    const chart = panel.locator(".agraph");
    await chart.press("Home");
    await chart.press("ArrowRight");
    await expect(chart).toHaveAttribute("aria-valuenow", "2");
    await panel.locator("input").check();
    await expect(panel.locator(".akey")).toContainText("Entrada da rede");
    await panel.getByRole("button", { name: "Trecho 2", exact: true }).click();
    await expect(panel.locator("input")).not.toBeChecked();
    await panel.locator("select").first().selectOption("single");
    const isolated = report.items.find((r) => r.events[0].streak === 1);
    await expect(panel.locator(".areason")).toContainText("Só uma medição");
    await expect(panel.locator(".areason a").first()).toHaveAttribute(
      "href",
      isolated.url,
    );
    await panel.locator("select").first().selectOption("sequence");
    await expect(panel.locator(".areason")).toContainText("medições seguidas");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await panel.getByText("Método e código").click();
    await expect(page.locator("pre code")).toContainText("def windows(");
    await expect(page.locator(".bookgrid article")).toContainText("Etapa 17");
  });
  test("Análise de falsos positivos " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 880 });
    await page.goto("http://127.0.0.1:8765/#ia/7199010");
    const s = page.locator("#ia");
    await expect(s.locator(".scgrid")).toContainText("KIC 7199010", {
      timeout: 15000,
    });
    await expect(s.locator("h2")).toBeInViewport();
    await expect(s.locator(".scbar")).toHaveCount(4);
    await s.screenshot({ path: "test-results/ai" + width + ".png" });
    await s.locator("input").fill("10526648");
    await s.locator("input").press("Enter");
    await expect(s.locator(".scgrid")).toContainText("KIC 10526648");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  });
}

for (const width of [1366, 390]) {
  test("Investigações " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const data = require("./public/research/watch/investigations.json");
    const id = "441420236-up";
    await page.goto("http://127.0.0.1:8765/#casos/" + id);
    const panel = page.locator("#casos");
    await expect(panel.locator(":scope > .row h2")).toBeInViewport({
      timeout: 15000,
    });
    await expect(panel.locator("h3")).toContainText("AU Mic");
    await expect(panel.locator(".cHead")).toContainText(data.cases[id].status);
    await expect(panel.locator(".cDots i")).toHaveCount(
      Object.keys(data.cases).length,
    );
    await panel.screenshot({ path: "test-results/cases" + width + ".png" });
    if (data.cases[id].rows.length > 1) {
      await panel.locator(".cSlots button").nth(1).click();
      await expect(panel.getByText("FITS original")).toHaveAttribute(
        "href",
        data.cases[id].rows[1].url,
      );
    }
    const download = page.waitForEvent("download");
    await panel.getByText("Baixar investigação").click();
    expect(
      JSON.parse(
        require("fs").readFileSync(await (await download).path(), "utf8"),
      ).id,
    ).toBe(id);
    await panel.locator("input[type=search]").fill("99999999999999");
    await expect(panel).toContainText("Nenhuma investigação");
    await panel.getByText("Mostrar todos os casos").click();
    await panel.locator(".cLegend button").first().click();
    await expect(panel.locator(".cLegend button").first()).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await panel.getByText("Mostrar todos os casos").click();
    await panel.locator(".caseFilters select").selectOption(id);
    await expect(page).toHaveURL(/#casos\/441420236-up$/);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await panel.getByText("Método e código").click();
    await expect(page.locator("pre code")).toContainText("def investigate");
  });
}

for (const width of [1366, 390]) {
  test("Literatura " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const source = require("./public/research/watch/literature.json");
    const id = "441420236-up";
    const record = source.links[id];
    await page.goto("http://127.0.0.1:8765/#literatura/" + id);
    const panel = page.locator("#literatura");
    await expect(panel.locator("h2")).toBeInViewport({ timeout: 15000 });
    await expect(panel.locator("select")).toHaveValue(id);
    await expect(panel).toContainText(
      "Evento específico ainda sem verificação",
    );
    if (record?.papers.length) {
      await expect(panel.locator(".litList a").first()).toHaveAttribute(
        "href",
        "https://doi.org/" + record.papers[0].doi,
      );
      await panel.getByRole("button", { name: /Mesmo setor/ }).click();
      await expect(panel.locator(".litList li")).toHaveCount(
        Math.min(4, record.papers.filter((p) => p.sectors.length).length),
      );
      await panel.getByRole("button", { name: /Todas/ }).click();
    }
    await panel.screenshot({ path: "test-results/lit" + width + ".png" });
    const empty = Object.keys(source.links).find(
      (k) => !source.links[k].papers.length && !source.links[k].pending,
    );
    if (empty) {
      await panel.locator("select").selectOption(empty);
      await expect(panel).toContainText("Nenhum título correspondente");
      await expect(page.locator(".caseFilters select")).toHaveValue(empty);
      await panel.locator("select").selectOption(id);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await panel.getByText("Código da etapa 19").click();
    await expect(page.locator("pre code")).toContainText("def link_cases");
  });
}

for (const width of [1366, 390]) {
  test("Ampliação TESS " + width, async ({ page }) => {
    const data = require("./public/research/watch/index.json");
    const current = data.growth.current;
    await page.setViewportSize({ width, height: 920 });
    await page.goto("http://127.0.0.1:8765/#ampliacao");
    const s = page.locator("#ampliacao");
    await expect(s.locator("h2")).toBeInViewport({ timeout: 15000 });
    await expect(s.locator(".gCompare strong").first()).toHaveText(
      String(current.stars),
    );
    await expect(s.locator("option")).toHaveCount(current.repeated);
    await expect(s.locator(".gSectors button")).toHaveCount(
      current.sectors.length,
    );
    await s.locator(".gSectors button:enabled").last().click();
    const tic = Number(await s.locator("select").inputValue());
    const observations = data.records
      .map((r) => r.row.info)
      .filter((r) => r.tic === tic)
      .sort((a, b) => a.sector - b.sector);
    await expect(s.locator(".gFoot a")).toHaveAttribute(
      "href",
      observations.at(-1).url,
    );
    await s.screenshot({ path: "test-results/growth" + width + ".png" });
    await s.locator("input").fill("00000000000000000000");
    await expect(s).toContainText("Nenhuma estrela");
    await s.getByText("Todas as estrelas").click();
    await expect(s.locator("option")).toHaveCount(current.stars);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await s.getByText("Código da etapa 20").click();
    await expect(page.locator("pre code")).toContainText("def growth_plan");
  });
}

for (const width of [1366, 390]) {
  test("Prova da busca " + width, async ({ page }) => {
    const data = require("./public/research/watch/recovery.json");
    await page.setViewportSize({ width, height: 920 });
    await page.goto("http://127.0.0.1:8765/#prova");
    const s = page.locator("#prova");
    await expect(s.locator("h2")).toBeInViewport({ timeout: 15000 });
    const cells = s.locator(".pfMap td button");
    await expect(cells).toHaveCount(data.cells.length);
    const c = data.cells[0];
    const share = (k, t) => String(Math.round((100 * t[k]) / t.n));
    const first = s.getByRole("button", {
      name: /^1 a 1,5 Terras, 1 a 3 dias/,
    });
    await expect(first).toHaveText(share("found", c.all));
    await first.click();
    await expect(s.locator(".pfDetail")).toContainText(
      "De " + c.all.n + " planetas",
    );
    await s.getByText("Mandaria e-mail").click();
    await expect(first).toHaveText(share("review", c.all));
    await s.getByText("Só as mais calmas").click();
    await expect(first).toHaveText(share("review", c.quiet));
    await expect(s.locator(".pfKnown > div")).toHaveCount(3);
    await s.screenshot({ path: "test-results/proof" + width + ".png" });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await s.getByText("Código da etapa 22").click();
    await expect(page.locator("pre code")).toContainText("def trial");
  });
  test("Checagem nos pixels " + width, async ({ page }) => {
    const file = "public/research/watch/trials.json";
    const report = JSON.parse(require("fs").readFileSync(file, "utf8"));
    await page.setViewportSize({ width, height: 880 });
    await page.goto("http://127.0.0.1:8765/#pixels");
    const s = page.locator("#pixels");
    await expect(s.locator("h2")).toBeInViewport({ timeout: 15000 });
    await expect(s.locator("svg")).toHaveCount(2 * report.examples.length);
    await expect(s.locator("tbody tr").first()).toContainText(
      String(report.groups.planet.star),
    );
    await s.screenshot({ path: "test-results/pixels" + width + ".png" });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await s.getByText("Código da etapa 24").click();
    await expect(page.locator("pre code")).toContainText("Try to knock");
  });
  test("Dossiê de exemplo " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 880 });
    await page.goto("http://127.0.0.1:8765/#dossie");
    const s = page.locator("#dossie");
    await expect(s.locator("h2")).toBeInViewport({ timeout: 15000 });
    for (const image of await s.locator("img").all()) {
      await image.scrollIntoViewIfNeeded();
      await expect(image).toHaveJSProperty("naturalWidth", 909);
    }
    const href = await s.getByText("Abrir o dossiê").getAttribute("href");
    const pdf = await page.request.get("http://127.0.0.1:8765/" + href);
    expect((await pdf.body()).subarray(0, 4).toString()).toBe("%PDF");
    await s.screenshot({ path: "test-results/dossier" + width + ".png" });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await s.getByText("Código da etapa 25").click();
    await expect(page.locator("pre code")).toContainText("One PDF in English");
  });
  test("Soma de setores " + width, async ({ page }) => {
    const read = (name) =>
      JSON.parse(
        require("fs").readFileSync(
          "public/research/watch/" + name + ".json",
          "utf8",
        ),
      );
    const gain = read("gain"),
      runs = read("stack").batches;
    await page.setViewportSize({ width, height: 880 });
    await page.goto("http://127.0.0.1:8765/#soma");
    const s = page.locator("#soma");
    await expect(s.locator("h2")).toBeInViewport({ timeout: 15000 });
    await expect(s.locator(".skPanels figure")).toHaveCount(3);
    await expect(s.locator(".pfTable").first().locator("tbody tr")).toHaveCount(
      gain.known.groups.length + 1,
    );
    if (runs.length)
      await expect(s.locator(".pfKnown strong").first()).toHaveText(
        runs.reduce((all, b) => all + b.stars, 0).toLocaleString("pt-BR"),
      );
    else await expect(s).toContainText("primeira rodada");
    await s.getByText("Simulados por tamanho e órbita").click();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await s.getByText("Código da etapa 26").click();
    await expect(page.locator("pre code")).toContainText("Add up every sector");
  });
  test("Busca ampla " + width, async ({ page }) => {
    const file = "public/research/watch/wide.json";
    const report = JSON.parse(require("fs").readFileSync(file, "utf8"));
    await page.setViewportSize({ width, height: 880 });
    await page.goto("http://127.0.0.1:8765/#ampla");
    const s = page.locator("#ampla");
    await expect(s.locator("h2")).toBeInViewport({ timeout: 15000 });
    if (report.batches.length) {
      const total = report.totals.short.stars + report.totals.faint.stars;
      await expect(s.locator(".pfKnown strong").first()).toHaveText(
        total.toLocaleString("pt-BR"),
      );
      await expect(
        s.locator(".pfTable").first().locator("tbody tr"),
      ).toHaveCount(4);
      await s.getByText("Setores já examinados").click();
      await expect(s.locator("details tbody tr")).toHaveCount(
        report.batches.filter((b) => b.counts.stars).length,
      );
      await s.screenshot({ path: "test-results/wide" + width + ".png" });
    } else await expect(s).toContainText("primeira rodada");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  });
}

for (const width of [1366, 390]) {
  test("Páginas, funil e exemplo " + width, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const read = (path) =>
      JSON.parse(require("fs").readFileSync("public/" + path, "utf8"));
    const { short, faint } = read("research/watch/wide.json").totals;
    await page.setViewportSize({ width, height: 880 });
    await page.goto("http://127.0.0.1:8765");
    await expect(page.locator("#funil")).toContainText(
      (short.stars + faint.stars).toLocaleString("pt-BR"),
    );
    await expect(page.locator("#exemplo")).toContainText("TOI-2798.01");
    // Old links open the view that now holds the section.
    for (const id of ["universo", "prova", "gaia", "casos", "redes"]) {
      await page.evaluate((id) => (location.hash = id), id);
      await expect(page.locator("#" + id)).toBeInViewport({ timeout: 15000 });
      await expect(page.locator("#funil")).toBeHidden();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
    }
    await page.goBack();
    await expect(page.locator("#casos")).toBeInViewport({ timeout: 15000 });
    expect(errors).toEqual([]);
  });
  test("Versão em inglês " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 880 });
    await page.goto("http://127.0.0.1:8765/#prova");
    await page
      .locator("header")
      .getByRole("link", { name: "English", exact: true })
      .click();
    await expect(page).toHaveURL(/en\.html#prova$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("#prova h2")).toBeInViewport({ timeout: 15000 });
    for (const id of [
      "aprender",
      "busca",
      "ceu",
      "sinais",
      "tess",
      "kepler",
      "estranhos",
      "bastidores",
    ]) {
      await page.evaluate((id) => (location.hash = id), id);
      await page.waitForLoadState("networkidle");
      const text = await page.locator("main").innerText();
      // Accents outside names, and common words, point to missing translations.
      expect(text).not.toMatch(
        /\b(não|são|estrelas?|você|planetas|brilho|dias|sinais|período|queda|curva)\b/i,
      );
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
    }
    await page.goto("http://127.0.0.1:8765/en.html?codigo=23");
    await expect(page.locator("h2")).toHaveText(
      "What if we looked at twenty thousand stars a day?",
    );
  });
}
