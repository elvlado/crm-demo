const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../js/core.js');

test('parsePriceEs interpreta montos en formato argentino', () => {
  assert.equal(core.parsePriceEs('$1.460,00'), 1460);
  assert.equal(core.parsePriceEs('$ 2.500'), 2500);
  assert.equal(core.parsePriceEs('$400'), 400);
  assert.equal(core.parsePriceEs(1460), 1460);
  assert.equal(core.parsePriceEs(''), null);
  assert.equal(core.parsePriceEs(null), null);
  assert.equal(core.parsePriceEs('sin precio'), null);
});

test('parsePriceEs convierte promociones a precio unitario', () => {
  assert.equal(core.parsePriceEs('2X $500'), 250);
  assert.equal(core.parsePriceEs('4 X $1000'), 250);
});

test('formatMoney usa separadores argentinos', () => {
  assert.equal(core.formatMoney(1460), '$1.460');
  assert.equal(core.formatMoney(0), '$0');
  assert.equal(core.formatMoney(null), '$0');
});

test('weekRange corre de lunes a domingo', () => {
  const range = core.weekRange(new Date(2026, 11, 5, 12));
  assert.equal(range.start, '2026-11-30');
  assert.equal(range.end, '2026-12-06');
  assert.deepEqual(range.days, [
    '2026-11-30',
    '2026-12-01',
    '2026-12-02',
    '2026-12-03',
    '2026-12-04',
    '2026-12-05',
    '2026-12-06',
  ]);
});

test('previousWeekRange es el lunes a domingo anterior', () => {
  const range = core.previousWeekRange(new Date(2026, 11, 5, 12));
  assert.equal(range.start, '2026-11-23');
  assert.equal(range.end, '2026-11-29');
});

test('csvCell neutraliza fórmulas y respeta números negativos', () => {
  assert.equal(core.csvCell('hola'), '"hola"');
  assert.equal(core.csvCell('con "comillas"'), '"con ""comillas"""');
  assert.equal(core.csvCell('=SUM(A1:A9)'), "\"'=SUM(A1:A9)\"");
  assert.equal(core.csvCell('+54 9 11'), "\"'+54 9 11\"");
  assert.equal(core.csvCell('@user'), "\"'@user\"");
  assert.equal(core.csvCell('-500'), '"-500"');
  assert.equal(core.csvCell(-500), '"-500"');
  assert.equal(core.csvCell(null), '""');
});
