const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../js/core.js');

const gastos = [
  { id: 'G-1', fecha: '2026-12-05', categoria: 'Limpieza', descripcion: 'Detergente', medio_pago: 'Efectivo', monto: 300, afecta_caja: 'SI', estado: 'Activo' },
  { id: 'G-2', fecha: '2026-12-05', categoria: 'Mercadería', descripcion: 'Proveedor', medio_pago: 'Transferencia', monto: 1000, afecta_caja: 'SI', estado: 'Activo' },
  { id: 'G-3', fecha: '2026-12-05', categoria: 'Servicios', descripcion: 'Luz', medio_pago: 'Efectivo', monto: 500, afecta_caja: 'NO', estado: 'Activo' },
  { id: 'G-4', fecha: '2026-12-05', categoria: 'Otros', descripcion: 'Anulado', medio_pago: 'Efectivo', monto: 999, afecta_caja: 'SI', estado: 'Anulado' },
  { id: 'G-5', fecha: '2026-12-04', categoria: 'Bebidas', descripcion: 'Ayer', medio_pago: 'Efectivo', monto: 200, afecta_caja: 'SI', estado: 'Activo' },
];

const sales = [
  { ticket: 'TK-1', fecha: '2026-12-05', pago: 'Efectivo', total: 5000, costo_total: 3000, estado: 'Completado' },
  { ticket: 'TK-2', fecha: '2026-12-05', pago: 'MercadoPago', total: 2000, costo_total: 1000, estado: 'Completado' },
];

test('summarizeDay incluye gastos del día y separa afecta caja', () => {
  const day = core.summarizeDay({ sales, details: [], gastos, date: '2026-12-05' });
  assert.equal(day.gastosTotal, 1800); // 300+1000+500, sin anulado ni otro día
  assert.equal(day.gastosAfectanCaja, 1300); // 300+1000
  assert.equal(day.gastosNoAfectanCaja, 500);
  assert.deepEqual(day.gastosByMethod, { Efectivo: 300, MercadoPago: 0, Transferencia: 1000, Tarjeta: 0 });
});

test('cierreTotals descuenta gastos en efectivo que afectan caja', () => {
  const day = core.summarizeDay({ sales, details: [], gastos, date: '2026-12-05' });
  const cierre = core.cierreTotals(day, { efectivoContado: 4500, mpContado: 2000 });
  assert.equal(cierre.efectivoEsperado, 4700); // 5000 ventas - 300 gasto efectivo afecta caja
  assert.equal(cierre.efectivoDiferencia, -200);
  assert.equal(cierre.mpEsperado, 2000);
  assert.equal(cierre.total, 7000); // ventas
  assert.equal(cierre.gastosAfectanCaja, 1300);
  assert.equal(cierre.neto, 5700);
});

test('gasto a cuenta no afecta arqueo pero se reporta', () => {
  const day = core.summarizeDay({ sales: [], details: [], gastos: [{ fecha: '2026-12-05', medio_pago: 'Efectivo', monto: 1000, afecta_caja: 'NO', estado: 'Activo' }], date: '2026-12-05' });
  const cierre = core.cierreTotals(day, { efectivoContado: 0, mpContado: 0 });
  assert.equal(cierre.efectivoEsperado, 0);
  assert.equal(cierre.gastosNoAfectanCaja, 1000);
  assert.equal(cierre.neto, 0);
});

test('summarize incluye gastos de la semana', () => {
  const result = core.summarize({ products: [], sales, details: [], gastos, now: new Date(2026, 11, 5, 12) });
  assert.equal(result.kpis.weeklyGastos, 2000); // incluye G-5 (2026-12-04) dentro de la semana
  assert.equal(result.kpis.weeklyGastosCaja, 1500); // solo los que afectan caja
  assert.equal(result.kpis.weeklyNet, 5500); // 7000 ventas - 1500 gastos que afectan caja
});
