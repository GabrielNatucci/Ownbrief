import { expect, test } from '@playwright/test';
import type { FeedSchedule } from '../src/api/feedSchedule';

const TITLE = 'Atualização automática';

test('edits the shared schedule and sees it in a separate mobile session', async ({
  page,
  browser
}) => {
  await page.goto('/articles');
  const loaded = page.waitForResponse(
    (response) =>
      response.url().endsWith('/feed-schedule') &&
      response.request().method() === 'GET' &&
      response.ok()
  );
  await page.getByRole('button', { name: TITLE }).click();
  const dialog = page.getByRole('dialog', { name: TITLE });
  const response = await loaded;
  const { timezone, ...original } = (await response.json()) as FeedSchedule;

  try {
    await expect(
      dialog.getByText(`Os horários seguem o fuso ${timezone}.`)
    ).toBeVisible();
    await dialog
      .getByRole('checkbox', { name: 'Ativar atualização automática' })
      .uncheck();
    await dialog.getByLabel('Frequência').selectOption('daily');
    await dialog.getByLabel('Frequência').selectOption('weekly');
    for (const weekday of await dialog
      .getByRole('group', { name: 'Dias da semana' })
      .getByRole('checkbox')
      .all()) {
      await weekday.uncheck();
    }
    await dialog.getByRole('button', { name: 'Salvar' }).click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'Selecione pelo menos um dia da semana.'
    );
    await dialog.getByRole('checkbox', { name: 'segunda-feira' }).check();
    await dialog.getByRole('checkbox', { name: 'sexta-feira' }).check();

    for (let count = original.times.length; count > 1; count--) {
      await dialog
        .getByRole('button', { name: `Remover horário ${count}`, exact: true })
        .click();
    }
    await dialog.getByLabel('Horário 1', { exact: true }).fill('19:30');
    await dialog.getByRole('button', { name: 'Adicionar horário' }).click();
    await dialog.getByLabel('Horário 2', { exact: true }).fill('08:15');
    await dialog.getByRole('button', { name: 'Salvar' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText('Agendamento salvo.')).toBeVisible();
    await expect(page.getByRole('button', { name: TITLE })).toBeFocused();

    const mobile = await browser.newContext({
      locale: 'pt-BR',
      viewport: { width: 390, height: 844 }
    });
    try {
      const phone = await mobile.newPage();
      await phone.goto(new URL('/articles', page.url()).toString());
      await phone.getByRole('button', { name: 'Menu' }).click();
      const open = phone.getByRole('button', { name: TITLE });
      await open.click();
      const settings = phone.getByRole('dialog', { name: TITLE });
      await expect(settings.getByLabel('Frequência')).toHaveValue('weekly');
      await expect(
        settings.getByRole('checkbox', {
          name: 'Ativar atualização automática'
        })
      ).not.toBeChecked();
      await expect(
        settings.getByRole('checkbox', { name: 'segunda-feira' })
      ).toBeChecked();
      await expect(
        settings.getByRole('checkbox', { name: 'sexta-feira' })
      ).toBeChecked();
      await expect(
        settings.getByLabel('Horário 1', { exact: true })
      ).toHaveValue('08:15');
      await expect(
        settings.getByLabel('Horário 2', { exact: true })
      ).toHaveValue('19:30');
      await phone.keyboard.press('Escape');
      await expect(settings).toBeHidden();
      await expect(open).toBeFocused();
    } finally {
      await mobile.close();
    }
  } finally {
    await expect(
      await page.request.put(response.url(), { data: original })
    ).toBeOK();
  }
});
