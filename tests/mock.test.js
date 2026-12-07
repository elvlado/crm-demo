const test = require('node:test');
const assert = require('node:assert/strict');

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: (key) => { map.delete(key); },
    clear: () => { map.clear(); },
  };
}

test('el modo demo inicia con datos y permite entrar y vender', () => {
  const previousStorage = global.localStorage;
  const previousCore = global.Core;
  global.localStorage = memoryStorage();
  global.Core = require('../js/core.js');
  delete require.cache[require.resolve('../js/mock.js')];
  try {
    const mock = require('../js/mock.js');

    const login = mock.login('admin', 'buffet2026');
    assert.equal(login.ok, true);
    assert.ok(login.token);

    const before = mock.bootstrap(login.token);
    assert.equal(before.ok, true);
    assert.ok(before.products.length > 0);
    assert.equal(before.sales.length, 4);
    assert.deepEqual(before.cierres, []);
    assert.equal(before.gastos.length, 2);
    assert.equal(before.gastos.filter((g) => g.afecta_caja === 'SI').length, 1);
    assert.ok(before.products.every((p) => p.pre_compra === Math.round(p.pre_venta * 0.4)));
    assert.ok(before.sales.every((s) => s.costo_total > 0));

    const product = before.products[0];
    const sale = mock.createSale(login.token, {
      items: [{ codigo: product.codigo, cantidad: 1 }],
      pago: 'Efectivo',
    });
    assert.equal(sale.ok, true);

    const after = mock.bootstrap(login.token);
    assert.equal(after.sales.length, 5);
    assert.equal(after.products.find((p) => p.codigo === product.codigo).stock, product.stock - 1);
  } finally {
    if (previousStorage === undefined) delete global.localStorage;
    else global.localStorage = previousStorage;
    if (previousCore === undefined) delete global.Core;
    else global.Core = previousCore;
    delete require.cache[require.resolve('../js/mock.js')];
  }
});
