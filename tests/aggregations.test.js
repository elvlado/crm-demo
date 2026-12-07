const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../js/core.js');

const products = [
  { codigo: 'GAS-001', producto: 'Coca 500', categoria: 'Gaseosas', pre_compra: 300, pre_venta: 500, stock: 2, stock_minimo: 5, activo: 'SI' },
  { codigo: 'GOL-001', producto: 'Bon o Bon', categoria: 'Golosinas', pre_compra: 1200, pre_venta: 2000, stock: 50, stock_minimo: 10, activo: 'SI' },
  { codigo: 'TRA-001', producto: 'Fernet', categoria: 'Tragos', pre_compra: 0, pre_venta: 0, stock: 50, stock_minimo: 10, activo: 'SI' },
  { codigo: 'VAR-001', producto: 'Juguete', categoria: 'Varios', pre_compra: 400, pre_venta: 1000, stock: 4, stock_minimo: 5, activo: 'NO' },
];

const sales = [
  { ticket: 'TK-0001', fecha: '2026-12-01', hora: '12:00', cliente: 'Ana', pago: 'Efectivo', total: 1000, costo_total: 600, estado: 'Completado' },
  { ticket: 'TK-0002', fecha: '2026-12-02', hora: '13:00', cliente: 'Beto', pago: 'MercadoPago', total: 2000, costo_total: 1200, estado: 'Completado' },
  { ticket: 'TK-0003', fecha: '2026-12-05', hora: '14:00', cliente: 'Caro', pago: 'Efectivo', total: 500, costo_total: 300, estado: 'Completado' },
  { ticket: 'TK-0004', fecha: '2026-12-05', hora: '15:00', cliente: 'Dani', pago: 'Efectivo', total: 999, costo_total: 300, estado: 'Anulado' },
  { ticket: 'TK-0005', fecha: '2026-11-25', hora: '16:00', cliente: 'Eva', pago: 'Efectivo', total: 4000, costo_total: 2000, estado: 'Completado' },
  { ticket: 'TK-0006', fecha: '2026-11-26', hora: '17:00', cliente: 'Fede', pago: 'Efectivo', total: 6000, costo_total: 3000, estado: 'Completado' },
];

const details = [
  { ticket: 'TK-0001', codigo: 'GAS-001', producto: 'Coca 500', cantidad: 2, precio_unitario: 500, costo_unitario: 300, subtotal: 1000 },
  { ticket: 'TK-0002', codigo: 'GOL-001', producto: 'Bon o Bon', cantidad: 1, precio_unitario: 2000, costo_unitario: 1200, subtotal: 2000 },
  { ticket: 'TK-0003', codigo: 'GAS-001', producto: 'Coca 500', cantidad: 1, precio_unitario: 500, costo_unitario: 300, subtotal: 500 },
  { ticket: 'TK-0004', codigo: 'GAS-001', producto: 'Coca 500', cantidad: 1, precio_unitario: 999, costo_unitario: 300, subtotal: 999 },
  { ticket: 'TK-0005', codigo: 'GOL-001', producto: 'Bon o Bon', cantidad: 2, precio_unitario: 2000, costo_unitario: 1000, subtotal: 4000 },
  { ticket: 'TK-0006', codigo: 'GOL-001', producto: 'Bon o Bon', cantidad: 3, precio_unitario: 2000, costo_unitario: 1000, subtotal: 6000 },
];

const now = new Date(2026, 11, 5, 15, 30);

test('summarize calcula KPIs de la semana sin contar anulados', () => {
  const result = core.summarize({ products, sales, details, now });
  assert.equal(result.kpis.weeklyRevenue, 3500);
  assert.equal(result.kpis.weeklyTickets, 3);
  assert.equal(result.kpis.avgTicket, 1167);
  assert.equal(result.kpis.weeklyMargin, 1400);
  assert.equal(result.kpis.lowStockCount, 1);
});

test('summarize compara contra el mismo tramo de la semana anterior', () => {
  const result = core.summarize({ products, sales, details, now });
  assert.equal(result.kpis.revenueTrend, -65);
  assert.equal(result.kpis.ticketsTrend, 50);
  assert.equal(result.kpis.marginTrend, -72);
});

test('summarize arma la serie diaria de lunes a domingo', () => {
  const result = core.summarize({ products, sales, details, now });
  assert.deepEqual(
    result.series.map((day) => [day.date, day.revenue, day.orders]),
    [
      ['2026-11-30', 0, 0],
      ['2026-12-01', 1000, 1],
      ['2026-12-02', 2000, 1],
      ['2026-12-03', 0, 0],
      ['2026-12-04', 0, 0],
      ['2026-12-05', 500, 1],
      ['2026-12-06', 0, 0],
    ]
  );
});

test('summarize ordena el Top 5 por unidades de la semana', () => {
  const result = core.summarize({ products, sales, details, now });
  assert.equal(result.top5.length, 2);
  assert.deepEqual(result.top5[0], {
    codigo: 'GAS-001',
    producto: 'Coca 500',
    cantidad: 3,
    total: 1500,
  });
  assert.equal(result.top5[1].cantidad, 1);
});

test('summarize lista solo productos activos con bajo stock', () => {
  const result = core.summarize({ products, sales, details, now });
  assert.deepEqual(result.lowStock.map((p) => p.codigo), ['GAS-001']);
});

test('summarize funciona sin ventas', () => {
  const result = core.summarize({ products, sales: [], details: [], now });
  assert.equal(result.kpis.weeklyRevenue, 0);
  assert.equal(result.kpis.avgTicket, 0);
  assert.equal(result.kpis.revenueTrend, null);
  assert.deepEqual(result.top5, []);
  assert.equal(result.series.length, 7);
});

test('summarizeDay separa totales por medio y excluye anulados', () => {
  const result = core.summarizeDay({ sales, details, date: '2026-12-05' });
  assert.equal(result.total, 500);
  assert.equal(result.margin, 200);
  assert.equal(result.tickets, 1);
  assert.deepEqual(result.byMethod, {
    Efectivo: 500,
    MercadoPago: 0,
    Transferencia: 0,
    Tarjeta: 0,
  });
  assert.equal(result.list[0].ticket, 'TK-0003');
  assert.equal(result.list[0].items.length, 1);
});

test('summarizeDay de un día sin ventas da todo en cero', () => {
  const result = core.summarizeDay({ sales, details, date: '2026-12-06' });
  assert.equal(result.total, 0);
  assert.equal(result.tickets, 0);
  assert.deepEqual(result.byMethod, {
    Efectivo: 0,
    MercadoPago: 0,
    Transferencia: 0,
    Tarjeta: 0,
  });
});

test('cierreTotals calcula diferencias de efectivo y MercadoPago', () => {
  const day = core.summarizeDay({ sales, details, date: '2026-12-05' });
  const result = core.cierreTotals(day, { efectivoContado: 450, mpContado: 0 });
  assert.equal(result.efectivoEsperado, 500);
  assert.equal(result.efectivoDiferencia, -50);
  assert.equal(result.mpEsperado, 0);
  assert.equal(result.mpDiferencia, 0);
  assert.equal(result.total, 500);
});

test('nextTicketNumber avanza el correlativo', () => {
  assert.equal(core.nextTicketNumber(null), 'TK-0001');
  assert.equal(core.nextTicketNumber('TK-0007'), 'TK-0008');
  assert.equal(core.nextTicketNumber('TK-1048'), 'TK-1049');
});

test('nextSku usa el prefijo de la categoría y evita repetidos', () => {
  assert.equal(core.nextSku(products, 'Gaseosas'), 'GAS-002');
  assert.equal(core.nextSku(products, 'Golosinas'), 'GOL-002');
  assert.equal(core.nextSku([], 'Postres'), 'POS-001');
  assert.equal(core.nextSku([], ''), 'GEN-001');
});

test('cartAdd agrega, incrementa y respeta el stock', () => {
  const product = { codigo: 'GAS-001', producto: 'Coca 500', pre_venta: 500, stock: 2, activo: 'SI' };
  let cart = core.cartAdd([], product);
  assert.equal(cart.error, null);
  assert.equal(cart.items[0].cantidad, 1);

  cart = core.cartAdd(cart.items, product);
  assert.equal(cart.items[0].cantidad, 2);

  cart = core.cartAdd(cart.items, product);
  assert.equal(cart.error, 'MAX_STOCK');
  assert.equal(cart.items[0].cantidad, 2);
});

test('cartAdd rechaza productos sin stock, sin precio o inactivos', () => {
  assert.equal(core.cartAdd([], { codigo: 'X', pre_venta: 100, stock: 0, activo: 'SI' }).error, 'SIN_STOCK');
  assert.equal(core.cartAdd([], { codigo: 'X', pre_venta: 0, stock: 5, activo: 'SI' }).error, 'NO_VENDIBLE');
  assert.equal(core.cartAdd([], { codigo: 'X', pre_venta: 100, stock: 5, activo: 'NO' }).error, 'NO_VENDIBLE');
});

test('cartSetQty ajusta, elimina y no supera el stock', () => {
  const item = { codigo: 'GAS-001', producto: 'Coca 500', precio: 500, cantidad: 1 };
  assert.equal(core.cartSetQty([item], 'GAS-001', 3, 5).items[0].cantidad, 3);
  assert.equal(core.cartSetQty([item], 'GAS-001', 0, 5).items.length, 0);
  const over = core.cartSetQty([item], 'GAS-001', 9, 5);
  assert.equal(over.items[0].cantidad, 5);
  assert.equal(over.error, 'MAX_STOCK');
});

test('cartTotals suma subtotal y unidades', () => {
  const totals = core.cartTotals([
    { precio: 500, cantidad: 2 },
    { precio: 2000, cantidad: 1 },
  ]);
  assert.deepEqual(totals, { subtotal: 3000, count: 3 });
});
