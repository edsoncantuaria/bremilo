import { expect, test } from '@playwright/test';

const widths = [390, 768, 1366, 1440];

test('site público: cobertura, planos e pedido de contratação', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Fibra que chega/ })).toBeVisible();
  await expect(page.getByText('Família 600')).toBeVisible();
  await page.getByPlaceholder(/CEP, ex/).fill('24230-010');
  await page.getByRole('button', { name: 'Consultar CEP' }).click();
  await expect(page.getByText(/Tem fibra neste endereço/)).toBeVisible();
  await page.getByLabel('Nome').fill('Fernanda Teste');
  await page.getByLabel('E-mail').fill('fernanda@exemplo.com');
  await page.getByLabel('Telefone').fill('21988880000');
  await page.getByLabel('Endereço').fill('Rua das Palmeiras, 100 — Icaraí');
  await page.getByRole('button', { name: 'Enviar pedido' }).click();
  await expect(page.getByText(/Pedido registrado|data de instalação reservada/).first()).toBeVisible();
});

test('admin entra, vê mapa/planos, cadastra bairro, move pedido no drawer e filtra faturas vencidas', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Área do assinante' }).first().click();
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
  await page.getByLabel('E-mail').fill('admin@bremilo.example');
  await page.getByLabel('Senha').fill('bremilo-admin-2026');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { name: 'Mapa e planos' })).toBeVisible();
  await expect(page.getByText('Turbo 1000')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Mapa de cobertura do provedor' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ocultar mapa' })).toBeVisible();
  await page.getByRole('button', { name: 'Ocultar mapa' }).click();
  await expect(page.getByRole('button', { name: 'Mostrar mapa' })).toBeVisible();
  await page.getByRole('button', { name: 'Mostrar mapa' }).click();
  await expect(page.getByRole('img', { name: 'Mapa de cobertura do provedor' })).toBeVisible();
  await page.getByRole('button', { name: 'Cobertura', exact: true }).click();
  await page.getByRole('button', { name: 'Cadastrar bairro' }).click();
  await page.getByLabel('Cidade', { exact: true }).fill('Niterói');
  await page.getByLabel('Bairro', { exact: true }).fill('Santa Rosa');
  await page.getByLabel('CEP inicial').fill('24240000');
  await page.getByLabel('CEP final').fill('24249999');
  await page.getByRole('button', { name: 'Salvar bairro' }).click();
  await expect(page.getByText('Santa Rosa')).toBeVisible();
  await page.getByRole('button', { name: 'Mapa e planos', exact: true }).click();
  await page.getByRole('button', { name: /pedidos abertos/ }).click();
  await expect(page.getByRole('heading', { name: 'Pedidos de contratação' })).toBeVisible();
  await page.getByRole('button', { name: 'Detalhes' }).first().click();
  const drawer = page.getByLabel('Detalhes do pedido');
  await expect(drawer).toBeVisible();
  await drawer.locator('.zsel-btn').click();
  await drawer.getByRole('option', { name: 'contatado' }).click();
  await expect(page.getByText(/Pedido de .*: contatado/)).toBeVisible();
  await drawer.getByRole('button', { name: 'Fechar' }).click();
  await page.getByRole('button', { name: 'Faturas', exact: true }).click();
  const overdueBadge = page.getByRole('button', { name: /vencidas/ });
  if (await overdueBadge.isVisible()) {
    await overdueBadge.click();
    await expect(overdueBadge).toHaveAttribute('aria-pressed', 'true');
  }
});

test('assinante paga parcial, abre chamado e mede velocidade', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Área do assinante' }).first().click();
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
  await page.getByLabel('E-mail').fill('carlos@exemplo.com');
  await page.getByLabel('Senha').fill('bremilo-assinante-2026');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { name: 'Fibra' })).toBeVisible();
  await page.getByRole('button', { name: 'Faturas', exact: true }).click();
  await page.getByRole('button', { name: '2ª via' }).first().click();
  await expect(page.getByLabel('Segunda via da fatura')).toBeVisible();
  await page.getByRole('button', { name: 'Pagar', exact: true }).first().click();
  await page.getByLabel(/Valor do pagamento agora/).fill('50');
  await page.getByRole('button', { name: 'Continuar para pagar' }).click();
  await expect(page.getByText(/Pagamento criado|Pagamento aberto/)).toBeVisible();
  await page.getByRole('button', { name: 'Suporte' }).click();
  await page.getByLabel('Assunto').fill('Sinal oscilando');
  await page.getByLabel('O que está acontecendo').fill('À noite a conexão cai por alguns minutos.');
  await page.getByRole('button', { name: 'Enviar chamado' }).click();
  await expect(page.getByText('Sinal oscilando')).toBeVisible();
  await page.getByRole('button', { name: 'Velocidade' }).click();
  await page.getByRole('button', { name: 'Medir velocidade' }).click();
  await expect(page.getByText('Mbps download')).toBeVisible();
  await expect(page.locator('.speed-now strong').first()).not.toHaveText('—', { timeout: 20000 });
});

for (const width of widths) {
  test(`sem overflow horizontal em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Fibra que chega/ })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}
