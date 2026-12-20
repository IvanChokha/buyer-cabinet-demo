import { createOrderView, DEFAULT_STAGE, formatMoney, getInvoiceUrl, STAGES } from './order-view.mjs';

const byId = (id) => document.getElementById(id);
const text = (id, value) => { byId(id).textContent = value; };
const captions = { done: 'Пройден', current: 'Сейчас', upcoming: 'Далее' };
const select = byId('scenario');

function renderSteps(steps) {
  const nodes = steps.map(({ label, state }, index) => {
    const step = document.createElement('li');
    step.className = 'step';
    step.dataset.state = state;
    if (state === 'current') step.setAttribute('aria-current', 'step');
    const mark = document.createElement('span');
    mark.className = 'step-mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = state === 'done' ? '✓' : index + 1;
    const name = document.createElement('span');
    name.className = 'step-name';
    name.textContent = label;
    const caption = document.createElement('span');
    caption.className = 'step-caption';
    caption.textContent = captions[state];
    step.append(mark, name, caption);
    return step;
  });
  byId('steps').replaceChildren(...nodes);
}

function renderItems(items, currency, stageId) {
  const nodes = items.map((item) => {
    const row = byId('item-row').content.cloneNode(true);
    const pending = item.status === 'pending';
    const values = {
      id: String(item.id).padStart(2, '0'),
      clientName: item.clientName,
      supplierName: item.supplierName ?? (stageId === 'received' ? 'Подбор ещё не начат' : 'Ожидает подбора'),
      supplierSku: item.supplierSku,
      quantity: `${item.quantity} ${item.unit}`,
      price: formatMoney(item.unitPriceKopecks, currency),
      total: formatMoney(item.lineTotalKopecks, currency),
      eta: item.shippingEta?.replace(/(\d)-(\d)/, '$1–$2') ?? 'Пока неизвестна',
    };
    row.querySelector('tr').classList.toggle('awaiting', pending);
    for (const field of row.querySelectorAll('[data-field]')) {
      field.textContent = values[field.dataset.field] ?? '';
      if (field.dataset.field === 'supplierSku' && !item.supplierSku) field.hidden = true;
      if (field.textContent === '—') {
        // Keep the dash visually compact without losing the reason in assistive technology.
        field.setAttribute('aria-hidden', 'true');
        const reason = document.createElement('span');
        reason.className = 'visually-hidden';
        reason.textContent = 'Не указана';
        field.after(reason);
      }
    }
    return row;
  });
  byId('items').replaceChildren(...nodes);
}

function update(order, stageId, announce = false) {
  const view = createOrderView(order, stageId);
  const total = formatMoney(view.totalKopecks, order.currency);
  text('status-title', view.stage.label);
  text('status-description', view.stage.description);
  text('next-action', view.stage.next);
  renderSteps(view.steps);

  text('payment-status', view.paymentLabel);
  byId('payment-status').classList.toggle('neutral', !view.invoiceAvailable);
  text('invoice-title', view.invoiceTitle);
  text('invoice-total', total);
  byId('invoice-total').hidden = view.totalKopecks == null;
  text('invoice-description', view.invoiceDescription);
  byId('invoice-download').hidden = !view.invoiceAvailable;
  byId('invoice-unavailable').hidden = view.invoiceAvailable;
  byId('invoice-note').hidden = !view.invoiceAvailable;

  text('item-count', `Подобрано ${view.pricedCount} из ${view.items.length}`);
  text('items-summary', view.itemsSummary);
  text('items-total', total);
  renderItems(view.items, order.currency, stageId);
  if (announce) text('announcement', `Демо-сценарий: ${view.stage.label}. ${view.stage.next}`);
}

async function init() {
  const response = await fetch(new URL('../materials/order.json', import.meta.url));
  if (!response.ok) throw new Error(`Не удалось загрузить заявку: HTTP ${response.status}`);
  const order = await response.json();
  text('order-number', `№${order.number}`);
  document.title = `Заявка №${order.number} · Кабинет покупателя`;
  for (const key of ['name', 'inn', 'kpp', 'address', 'email', 'note']) text(`payer-${key}`, order.payer[key]);
  const download = byId('invoice-download');
  download.href = getInvoiceUrl(document.baseURI, order.invoice.url);
  download.download = order.invoice.filename;
  text('invoice-note', `${order.invoice.number} · ${order.invoice.note}`);
  for (const { id, label } of STAGES) select.add(new Option(label, id));
  select.value = DEFAULT_STAGE;
  update(order, DEFAULT_STAGE);
  byId('cabinet').hidden = false;
  select.addEventListener('change', () => update(order, select.value, true));
}

init().catch((error) => {
  console.error(error);
  text('load-error', 'Не удалось загрузить данные заявки. Обновите страницу или проверьте, что приложение открыто через HTTP-сервер.');
  byId('load-error').hidden = false;
});
