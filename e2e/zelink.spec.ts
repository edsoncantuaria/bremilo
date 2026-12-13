import { expect, test } from '@playwright/test';

const widths = [390, 768, 1366, 1440];

test('site público: cobertura, planos e pedido de contratação', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Fibra que chega/ })).toBeVisible();
  await expect(page.getByText('Família 600')).toBeVisible();
  await page.getByPlaceholder(/Meu CEP/).fill('24230-010');
  await page.getByRole('button', { name: 'Consulto meu CEP' }).click();
  await expect(page.getByText(/Tem fibra no meu endereço/)).toBeVisible();
  await page.getByLabel('Meu nome').fill('Fernanda Teste');
  await page.getByLabel('Meu e-mail').fill('fernanda@exemplo.com');
  await page.getByLabel('Meu telefone').fill('21988880000');
  await page.getByLabel('Meu endereço').fill('Rua das Palmeiras, 100 — Icaraí');
  await page.getByRole('button', { name: 'Envio meu pedido' }).click();
  await expect(page.getByText(/Recebi seu pedido|reservei a data/).first()).toBeVisible();
});

test('admin entra, vê mapa/planos e cadastra bairro', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Minha área' }).first().click();
  await expect(page.getByRole('heading', { name: 'Entro na minha conta' })).toBeVisible();
  await page.getByLabel('Meu e-mail').fill('admin@zelink.example');
  await page.getByLabel('Minha senha').fill('zelink-admin-2026');
  await page.getByRole('button', { name: 'Entro na minha conta' }).click();
  await expect(page.getByRole('heading', { name: 'Mapa e planos' })).toBeVisible();
  await expect(page.getByText('Turbo 1000')).toBeVisible();
  await expect(page.getByRole('button', { name: /Vejo o mapa/ })).toBeVisible();
  await page.getByRole('button', { name: 'Cobertura', exact: true }).click();
  await page.getByRole('button', { name: 'Cadastro um bairro' }).click();
  await page.getByLabel('Cidade', { exact: true }).fill('Niterói');
  await page.getByLabel('Bairro', { exact: true }).fill('Santa Rosa');
  await page.getByLabel('CEP inicial').fill('24240000');
  await page.getByLabel('CEP final').fill('24249999');
  await page.getByRole('button', { name: 'Salvo o bairro' }).click();
  await expect(page.getByText('Santa Rosa')).toBeVisible();
  await page.getByRole('button', { name: 'Pedidos' }).click();
  await expect(page.getByRole('heading', { name: 'Pedidos de contratação' })).toBeVisible();
});

test('assinante paga parcial, abre chamado e mede velocidade', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Minha área' }).first().click();
  await expect(page.getByRole('heading', { name: 'Entro na minha conta' })).toBeVisible();
  await page.getByLabel('Meu e-mail').fill('carlos@exemplo.com');
  await page.getByLabel('Minha senha').fill('zelink-assinante-2026');
  await page.getByRole('button', { name: 'Entro na minha conta' }).click();
  await expect(page.getByRole('heading', { name: 'Minha fibra' })).toBeVisible();
  await page.getByRole('button', { name: 'Faturas', exact: true }).click();
  await page.getByRole('button', { name: '2ª via' }).first().click();
  await expect(page.getByLabel('Segunda via da fatura')).toBeVisible();
  await page.getByRole('button', { name: 'Pago', exact: true }).first().click();
  await page.getByLabel(/Valor que pago agora/).fill('50');
  await page.getByRole('button', { name: 'Continuo para pagar' }).click();
  await expect(page.getByText(/Pagamento criado|Abro o pagamento/)).toBeVisible();
  await page.getByRole('button', { name: 'Suporte' }).click();
  await page.getByLabel('Assunto').fill('Sinal oscilando');
  await page.getByLabel('O que está acontecendo').fill('À noite a conexão cai por alguns minutos.');
  await page.getByRole('button', { name: 'Envio o chamado' }).click();
  await expect(page.getByText('Sinal oscilando')).toBeVisible();
  await page.getByRole('button', { name: 'Velocidade' }).click();
  await page.getByRole('button', { name: 'Meço minha velocidade' }).click();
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
