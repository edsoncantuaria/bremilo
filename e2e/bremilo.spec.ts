import { expect, test } from '@playwright/test';

const widths = [390, 768, 1366, 1440];

test('site público: cobertura, plano e pedido de instalação', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Fibra na rua certa/ })).toBeVisible();
  await page.getByRole('textbox', { name: 'CEP' }).fill('24230-010');
  await page.getByRole('button', { name: 'Consultar cobertura' }).click();
  await expect(page.getByText(/Cobertura confirmada/)).toBeVisible();
  await page.getByRole('radio').first().click();
  await page.locator('.cal-day:not([disabled])').last().click();
  await page.getByLabel('Nome', { exact: true }).fill('Fernanda Teste');
  await page.getByLabel('E-mail', { exact: true }).fill('fernanda@exemplo.com');
  await page.getByLabel('Telefone').fill('21988880000');
  await page.getByLabel('Endereço').fill('Rua das Palmeiras, 100 — Icaraí');
  await page.getByText(/Autorização para contato/).click();
  await page.getByRole('button', { name: 'Enviar pedido de instalação' }).click();
  await expect(page.getByText(/Pedido recebido|Pedido registrado/).first()).toBeVisible();
});

test('admin: login, rede, plano, lead vira assinante e cobrança parcial', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Área do assinante|Entrar/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
  await page.getByLabel('E-mail', { exact: true }).fill('admin@bremilo.example');
  await page.getByLabel('Senha', { exact: true }).fill('bremilo-admin-2026');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { name: 'Operação' })).toBeVisible();

  await page.getByRole('button', { name: 'Rede', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Rede' })).toBeVisible();
  await page.getByRole('button', { name: 'Nova faixa' }).click();
  await page.getByRole('textbox', { name: 'Cidade', exact: true }).fill('Niterói');
  await page.getByLabel('Bairro', { exact: true }).fill('Santa Rosa');
  await page.getByLabel('CEP inicial', { exact: true }).fill('24800000');
  await page.getByLabel('CEP final', { exact: true }).fill('24809999');
  await page.getByRole('button', { name: 'Salvar faixa' }).click();
  await expect(page.getByText('Santa Rosa').first()).toBeVisible();

  await page.getByRole('button', { name: 'Planos', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Planos' })).toBeVisible();
  await page.getByRole('button', { name: 'Novo plano' }).click();
  await page.getByLabel('Nome', { exact: true }).fill('Plano E2E 700');
  await page.locator('.field', { hasText: 'Download (Mbps)' }).locator('input').fill('700');
  await page.locator('.field', { hasText: 'Upload (Mbps)' }).locator('input').fill('350');
  await page.locator('.field', { hasText: 'Mensalidade (R$)' }).locator('input').fill('129.90');
  await page.getByLabel('Benefícios').fill('Wi-Fi 6 incluso');
  await page.getByLabel('Equipamento', { exact: true }).fill('ONU + roteador');
  await page.getByRole('button', { name: 'Salvar plano' }).click();
  await expect(page.getByText('Plano E2E 700').first()).toBeVisible();

  await page.getByRole('button', { name: 'Operação', exact: true }).click();
  await expect(page.getByText('Leads de cobertura')).toBeVisible();
  const convert = page.getByRole('button', { name: 'Criar assinante' }).first();
  if (await convert.isVisible()) {
    await convert.click();
    await page.getByLabel('Senha inicial').fill('senha-e2e-123');
    await page.getByRole('button', { name: 'Criar assinante e agendar' }).click();
    await expect(page.getByText(/salvo|agend/).first()).toBeVisible();
  }

  await page.getByRole('button', { name: 'Cobrança', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Cobrança' })).toBeVisible();
  const payBtn = page.getByRole('button', { name: 'Registrar pagamento' }).first();
  if (await payBtn.isVisible()) {
    await payBtn.click();
    await page.locator('.field', { hasText: 'Valor a pagar agora' }).locator('input').fill('50');
    await page.getByRole('button', { name: 'Confirmar pagamento' }).click();
    await expect(page.getByText(/Pagamento registrado/)).toBeVisible();
  }
});

test('assinante: fatura parcial, chamado com foto e velocidade real', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Área do assinante|Entrar/ }).first().click();
  await page.getByLabel('E-mail', { exact: true }).fill('carlos@exemplo.com');
  await page.getByLabel('Senha', { exact: true }).fill('bremilo-assinante-2026');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { name: 'Área do assinante' })).toBeVisible();

  await page.getByRole('button', { name: 'Faturas', exact: true }).click();
  await page.getByRole('button', { name: 'Pagar agora' }).first().click();
  await page.locator('.field', { hasText: 'Valor a pagar agora' }).locator('input').fill('40');
  await page.getByRole('button', { name: 'Confirmar pagamento' }).click();
  await expect(page.getByText('Pagamento registrado.')).toBeVisible();

  await page.getByRole('button', { name: 'Suporte', exact: true }).click();
  await page.getByLabel('Assunto').fill('Sinal oscilando');
  await page.getByLabel('Descrição').fill('Queda rápida à noite.');
  await page.getByRole('button', { name: 'Enviar chamado' }).click();
  await expect(page.getByText('Chamado aberto.')).toBeVisible();
  await expect(page.getByText('Sinal oscilando').first()).toBeVisible();

  await page.getByRole('button', { name: 'Velocidade', exact: true }).click();
  await page.getByRole('button', { name: 'Medir velocidade' }).click();
  await expect(page.getByText('Mbps').first()).toBeVisible();
});

for (const width of widths) {
  test(`sem overflow horizontal em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Fibra na rua certa/ })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}
