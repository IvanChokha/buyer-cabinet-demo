export const DEFAULT_STAGE = 'matching';

export const STAGES = [
  {
    id: 'received',
    label: 'Заявка получена',
    description: 'Заявка зарегистрирована. Мы ещё не начали подбирать товары.',
    next: 'Начнём подбор. От вас пока ничего не требуется.',
  },
  {
    id: 'matching',
    label: 'Подбираем товары',
    description: 'Подобрали часть товаров. По остальным уточняем наличие и сроки отгрузки.',
    next: 'Продолжим подбор оставшихся товаров. От вас пока ничего не требуется.',
  },
  {
    id: 'offer',
    label: 'Предложение готово',
    description: 'Подготовили предложение на подобранные товары. Позиции без предложения в счёт не вошли.',
    next: 'Сверьте товары и реквизиты, затем скачайте счёт для проверки. Оплачивать учебный счёт не нужно.',
  },
];

export function createOrderView(order, stageId) {
  const stageIndex = STAGES.findIndex(({ id }) => id === stageId);
  if (stageIndex < 0) throw new RangeError('Неизвестный этап заявки');

  // The received snapshot has the same requested items, but no supplier data yet.
  const items = stageId === 'received' ? order.items.map((item) => ({
    ...item,
    supplierName: null,
    supplierSku: null,
    unitPriceKopecks: null,
    lineTotalKopecks: null,
    shippingEta: null,
    status: 'pending',
  })) : order.items;
  const priced = items.filter(({ status, lineTotalKopecks }) => status === 'matched' && lineTotalKopecks != null);
  const totalKopecks = priced.length ? priced.reduce((sum, item) => sum + item.lineTotalKopecks, 0) : null;
  const pendingCount = items.length - priced.length;
  const invoiceAvailable = stageId !== 'received' && totalKopecks != null && Boolean(order.invoice?.url);
  const paymentLabel = !invoiceAvailable ? 'Оплата не ожидается'
    : order.paymentStatus === 'unpaid' ? 'Не оплачено' : 'Статус оплаты неизвестен';

  return {
    stage: STAGES[stageIndex],
    steps: STAGES.map(({ label }, index) => ({
      label,
      state: index < stageIndex ? 'done' : index === stageIndex ? 'current' : 'upcoming',
    })),
    items,
    pricedCount: priced.length,
    pendingCount,
    totalKopecks,
    invoiceAvailable,
    paymentLabel,
    invoiceTitle: stageId === 'received' ? 'Счёт ещё не готов'
      : stageId === 'matching' ? 'Предварительная сумма' : 'Сумма по счёту',
    invoiceDescription: stageId === 'received' ? 'Сумма появится, когда будут подобраны товары.'
      : stageId === 'matching' ? 'В PDF только подобранные позиции. Общая сумма заявки ещё может измениться.'
      : 'Счёт на подобранные позиции. Позиции без предложения в него не включены.',
    itemsSummary: stageId === 'received' ? 'Предложений пока нет. Цены и сроки появятся после подбора.'
      : pendingCount === 1 ? 'Одна позиция пока без цены и не входит в итог. Полная стоимость может измениться.'
      : pendingCount > 1 ? `Позиций без цены: ${pendingCount}. Они не входят в итог; полная стоимость может измениться.`
      : 'Все позиции включены в итог.',
  };
}

export function formatMoney(kopecks, currency) {
  if (kopecks == null) return '—';
  const fractionDigits = kopecks % 100 === 0 ? 0 : 2;
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency', currency, minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits,
  }).format(kopecks / 100);
}

export function getInvoiceUrl(relativeTo, materialsPath) {
  // The fixture uses a root-relative path. Published Pages projects live below /<repo>/.
  return new URL(materialsPath.replace(/^\//, ''), relativeTo);
}
