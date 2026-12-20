import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createOrderView, DEFAULT_STAGE, formatMoney, getInvoiceUrl } from '../src/order-view.mjs';

const order = JSON.parse(await readFile(new URL('../materials/order.json', import.meta.url), 'utf8'));

test('учебная заявка: 9 оценённых позиций из 10, итог 131 786 ₽', () => {
  const view = createOrderView(order, DEFAULT_STAGE);
  assert.equal(view.items.length, 10);
  assert.equal(view.pricedCount, 9);
  assert.equal(view.pendingCount, 1);
  assert.equal(view.totalKopecks, 13_178_600);
  assert.equal(view.totalKopecks, order.totalKopecks);
  assert.equal(view.invoiceAvailable, true);
  assert.equal(view.paymentLabel, 'Не оплачено');
  assert.deepEqual(view.steps.map(({ state }) => state), ['done', 'current', 'upcoming']);
});

test('суммы строк соответствуют количеству и цене; у неподобранного товара нет цены', () => {
  for (const item of order.items) {
    if (item.status === 'matched') {
      assert.equal(item.lineTotalKopecks, item.quantity * item.unitPriceKopecks, `Позиция ${item.id}`);
      assert.ok(item.supplierName && item.shippingEta);
    } else {
      assert.equal(item.id, 10);
      for (const key of ['supplierName', 'supplierSku', 'unitPriceKopecks', 'lineTotalKopecks', 'shippingEta']) {
        assert.equal(item[key], null);
      }
    }
  }
});

test('при получении заявки цены, предложения и счёт ещё не показываются', () => {
  const view = createOrderView(order, 'received');
  assert.equal(view.pricedCount, 0);
  assert.equal(view.pendingCount, 10);
  assert.equal(view.totalKopecks, null);
  assert.equal(view.invoiceAvailable, false);
  assert.ok(view.items.every((item) => item.status === 'pending' && item.supplierName === null && item.lineTotalKopecks === null));
  assert.equal(order.items[0].status, 'matched');
  assert.deepEqual(view.steps.map(({ state }) => state), ['current', 'upcoming', 'upcoming']);
});

test('готовое предложение не придумывает десятую цену и не меняет статус оплаты', () => {
  const view = createOrderView(order, 'offer');
  assert.equal(view.totalKopecks, 13_178_600);
  assert.equal(view.pendingCount, 1);
  assert.equal(view.invoiceAvailable, true);
  assert.equal(view.paymentLabel, 'Не оплачено');
  assert.deepEqual(view.steps.map(({ state }) => state), ['done', 'done', 'current']);
  assert.throws(() => createOrderView(order, 'paid'), RangeError);
});

test('отсутствие цены отличается от нулевой цены, дробные суммы сохраняются', () => {
  assert.equal(formatMoney(null, 'RUB'), '—');
  assert.match(formatMoney(0, 'RUB'), /^0\s₽$/);
  assert.match(formatMoney(199, 'RUB'), /^1,99\s₽$/);
});

test('путь к учебному PDF работает в корне и в подкаталоге GitHub Pages', async () => {
  for (const base of ['https://demo.example/', 'https://demo.example/buyer-cabinet-demo/']) {
    const url = getInvoiceUrl(base, order.invoice.url);
    assert.equal(url.href, `${base}materials/invoice-demo.pdf`);
  }
  const file = await readFile(new URL(`../materials/${order.invoice.filename}`, import.meta.url));
  assert.equal(file.subarray(0, 5).toString(), '%PDF-');
});
