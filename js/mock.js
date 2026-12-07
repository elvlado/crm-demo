// Datos de demostración genéricos. Los costos son sintéticos.
(function (root, factory) {
  const api = factory(root.Core);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MockStore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core) {
  const STORAGE_KEY = 'crm_demo_state_v1';
  const SESSION_KEY = 'crm_demo_session';
  const USERS = { admin: 'buffet2026' };

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function isoToday() {
    return Core.toISODate(new Date());
  }

  function makeSales() {
    const today = isoToday();
    const d = (offset) => Core.toISODate(Core.addDays(Core.parseISODate(today), offset));
    return [
      { ticket: 'TK-0001', fecha: d(-2), hora: '11:20', cliente: 'Consumidor Final', pago: 'Efectivo', total: 6000, costo_total: 0, estado: 'Completado', anulado_en: '' },
      { ticket: 'TK-0002', fecha: d(-1), hora: '13:05', cliente: 'Consumidor Final', pago: 'MercadoPago', total: 7200, costo_total: 0, estado: 'Completado', anulado_en: '' },
      { ticket: 'TK-0003', fecha: today, hora: '10:15', cliente: 'Consumidor Final', pago: 'Efectivo', total: 3500, costo_total: 0, estado: 'Completado', anulado_en: '' },
      { ticket: 'TK-0004', fecha: today, hora: '12:40', cliente: 'Consumidor Final', pago: 'Transferencia', total: 4000, costo_total: 0, estado: 'Completado', anulado_en: '' },
    ];
  }

  function makeDetails() {
    return [
      { ticket: 'TK-0001', codigo: 'BEB-002', producto: 'Gaseosa cola 500 ml', cantidad: 2, precio_unitario: 2500, costo_unitario: 0, subtotal: 5000 },
      { ticket: 'TK-0001', codigo: 'BEB-001', producto: 'Agua 500 ml', cantidad: 1, precio_unitario: 1000, costo_unitario: 0, subtotal: 1000 },
      { ticket: 'TK-0002', codigo: 'BEB-004', producto: 'Energizante lata', cantidad: 2, precio_unitario: 3000, costo_unitario: 0, subtotal: 6000 },
      { ticket: 'TK-0002', codigo: 'ALM-002', producto: 'Alfajor', cantidad: 1, precio_unitario: 1200, costo_unitario: 0, subtotal: 1200 },
      { ticket: 'TK-0003', codigo: 'BEB-003', producto: 'Jugo 500 ml', cantidad: 2, precio_unitario: 1000, costo_unitario: 0, subtotal: 2000 },
      { ticket: 'TK-0003', codigo: 'ALM-001', producto: 'Galletitas', cantidad: 1, precio_unitario: 1500, costo_unitario: 0, subtotal: 1500 },
      { ticket: 'TK-0004', codigo: 'ALM-003', producto: 'Snack salado', cantidad: 2, precio_unitario: 2000, costo_unitario: 0, subtotal: 4000 },
    ];
  }

  function seed() {
    const products = [
      { codigo: 'BEB-001', producto: 'Agua 500 ml', categoria: 'Bebidas', pre_compra: 0, pre_venta: 1000, stock: 50, stock_minimo: 10, activo: 'SI' },
      { codigo: 'BEB-002', producto: 'Gaseosa cola 500 ml', categoria: 'Bebidas', pre_compra: 0, pre_venta: 2500, stock: 50, stock_minimo: 10, activo: 'SI' },
      { codigo: 'BEB-003', producto: 'Jugo 500 ml', categoria: 'Bebidas', pre_compra: 0, pre_venta: 1000, stock: 50, stock_minimo: 10, activo: 'SI' },
      { codigo: 'BEB-004', producto: 'Energizante lata', categoria: 'Bebidas', pre_compra: 0, pre_venta: 3000, stock: 50, stock_minimo: 10, activo: 'SI' },
      { codigo: 'ALM-001', producto: 'Galletitas', categoria: 'Almacén', pre_compra: 0, pre_venta: 1500, stock: 50, stock_minimo: 10, activo: 'SI' },
      { codigo: 'ALM-002', producto: 'Alfajor', categoria: 'Almacén', pre_compra: 0, pre_venta: 1200, stock: 50, stock_minimo: 10, activo: 'SI' },
      { codigo: 'ALM-003', producto: 'Snack salado', categoria: 'Almacén', pre_compra: 0, pre_venta: 2000, stock: 50, stock_minimo: 10, activo: 'SI' },
      { codigo: 'LIM-001', producto: 'Servilletas', categoria: 'Limpieza', pre_compra: 0, pre_venta: 1800, stock: 50, stock_minimo: 10, activo: 'SI' },
      { codigo: 'LIM-002', producto: 'Detergente', categoria: 'Limpieza', pre_compra: 0, pre_venta: 3500, stock: 50, stock_minimo: 10, activo: 'SI' },
      { codigo: 'VAR-001', producto: 'Producto A', categoria: 'Varios', pre_compra: 0, pre_venta: 2000, stock: 50, stock_minimo: 10, activo: 'SI' },
      { codigo: 'VAR-002', producto: 'Producto B', categoria: 'Varios', pre_compra: 0, pre_venta: 1500, stock: 50, stock_minimo: 10, activo: 'SI' },
      { codigo: 'VAR-003', producto: 'Producto C', categoria: 'Varios', pre_compra: 0, pre_venta: 2500, stock: 50, stock_minimo: 10, activo: 'SI' },
    ];
    const sales = makeSales();
    const details = makeDetails();
    // Costos de demostración: sintéticos (40% del precio de venta).
    products.forEach((p) => {
      p.pre_compra = Math.round(Number(p.pre_venta) * 0.4);
    });
    details.forEach((d) => {
      d.costo_unitario = Math.round(Number(d.precio_unitario) * 0.4);
    });
    sales.forEach((sale) => {
      sale.costo_total = details
        .filter((d) => d.ticket === sale.ticket)
        .reduce((sum, d) => sum + Number(d.costo_unitario) * Number(d.cantidad), 0);
    });
    // Descontar stock de las ventas demo para que los números sean coherentes.
    details.forEach((d) => {
      const p = products.find((x) => x.codigo === d.codigo);
      if (p) p.stock = Math.max(0, Number(p.stock) - Number(d.cantidad));
    });
    const today = isoToday();
    const gastos = [
      { id: 'GAS-0001', fecha: today, hora_carga: '09:10', categoria: 'Limpieza', descripcion: 'Artículos de limpieza', medio_pago: 'Efectivo', monto: 1200, comprobante: 'Factura A-0001', observaciones: '', afecta_caja: 'SI', usuario: 'admin', estado: 'Activo', anulado_en: '' },
      { id: 'GAS-0002', fecha: today, hora_carga: '10:30', categoria: 'Servicios', descripcion: 'Servicio de luz', medio_pago: 'Transferencia', monto: 18000, comprobante: 'Factura B-0002', observaciones: 'Vence el 20/12', afecta_caja: 'NO', usuario: 'admin', estado: 'Activo', anulado_en: '' },
    ];
    return { products, sales, details, cierres: [], gastos };
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed.gastos)) parsed.gastos = [];
        if (!Array.isArray(parsed.cierres)) parsed.cierres = [];
        return parsed;
      }
    } catch (_) {}
    const fresh = seed();
    save(fresh);
    return fresh;
  }

  function save(state) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function reset() {
    const fresh = seed();
    save(fresh);
    return fresh;
  }

  function now() {
    const d = new Date();
    return {
      fecha: Core.toISODate(d),
      hora: String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'),
      iso: d.toISOString(),
    };
  }

  function makeToken() {
    return 'demo-' + Math.random().toString(36).slice(2);
  }

  function login(user, pass) {
    if (USERS[user] !== pass) return { ok: false, error: 'Usuario o contraseña incorrectos.' };
    const token = makeToken();
    localStorage.setItem(SESSION_KEY, JSON.stringify({ token, user, exp: Date.now() + 6 * 3600 * 1000 }));
    return { ok: true, token, user };
  }

  function session() {
    try {
      const raw = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      if (!raw || raw.exp < Date.now()) return null;
      return raw;
    } catch (_) {
      return null;
    }
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
  }

  function requireSession(token) {
    const current = session();
    if (!current || (token && current.token !== token)) throw new Error('SESSION_EXPIRED');
    return current;
  }

  function bootstrap(token) {
    requireSession(token);
    const state = load();
    return { ok: true, products: state.products, sales: state.sales, details: state.details, cierres: state.cierres, gastos: state.gastos || [] };
  }

  function createSale(token, payload) {
    requireSession(token);
    const state = load();
    const items = Array.isArray(payload.items) ? payload.items : [];
    if (!items.length) return { ok: false, error: 'El pedido no tiene productos.' };

    const lines = [];
    for (const item of items) {
      const product = state.products.find((p) => p.codigo === item.codigo);
      if (!product) return { ok: false, error: 'Producto no encontrado: ' + item.codigo };
      if (String(product.activo).toUpperCase() !== 'SI' || Number(product.pre_venta) <= 0) {
        return { ok: false, error: 'Producto no vendible: ' + product.producto };
      }
      const qty = Math.floor(Number(item.cantidad || 0));
      if (qty <= 0) return { ok: false, error: 'Cantidad inválida para ' + product.producto };
      if (Number(product.stock) < qty) {
        return { ok: false, error: 'Stock insuficiente para ' + product.producto + '. Disponible: ' + product.stock };
      }
      lines.push({ product, qty });
    }

    const ticket = Core.nextTicketNumber(state.sales.reduce((max, sale) => (sale.ticket > max ? sale.ticket : max), ''));
    const stamp = now();
    let total = 0;
    let costoTotal = 0;
    const detailRows = lines.map(({ product, qty }) => {
      const subtotal = Number(product.pre_venta) * qty;
      const costo = Number(product.pre_compra || 0) * qty;
      total += subtotal;
      costoTotal += costo;
      product.stock = Number(product.stock) - qty;
      return {
        ticket,
        codigo: product.codigo,
        producto: product.producto,
        cantidad: qty,
        precio_unitario: Number(product.pre_venta),
        costo_unitario: Number(product.pre_compra || 0),
        subtotal,
      };
    });

    const sale = {
      ticket,
      fecha: stamp.fecha,
      hora: stamp.hora,
      cliente: payload.cliente || 'Consumidor Final',
      pago: payload.pago || 'Efectivo',
      total,
      costo_total: costoTotal,
      estado: 'Completado',
      anulado_en: '',
    };
    state.sales.unshift(sale);
    state.details.push(...detailRows);
    save(state);
    return { ok: true, ticket, sale, details: detailRows };
  }

  function voidSale(token, ticket) {
    requireSession(token);
    const state = load();
    const sale = state.sales.find((row) => row.ticket === ticket);
    if (!sale) return { ok: false, error: 'Ticket no encontrado.' };
    if (sale.estado === 'Anulado') return { ok: false, error: 'El ticket ya estaba anulado.' };
    const stamp = now();
    state.details.filter((row) => row.ticket === ticket).forEach((row) => {
      const product = state.products.find((p) => p.codigo === row.codigo);
      if (product) product.stock = Number(product.stock) + Number(row.cantidad);
    });
    sale.estado = 'Anulado';
    sale.anulado_en = stamp.fecha + ' ' + stamp.hora;
    save(state);
    return { ok: true, ticket };
  }

  function adjustStock(token, codigo, delta) {
    requireSession(token);
    const state = load();
    const product = state.products.find((p) => p.codigo === codigo);
    if (!product) return { ok: false, error: 'Producto no encontrado.' };
    product.stock = Math.max(0, Number(product.stock) + Number(delta || 0));
    save(state);
    return { ok: true, product };
  }

  function createProduct(token, payload) {
    requireSession(token);
    const state = load();
    const nombre = String(payload.producto || '').trim();
    if (!nombre) return { ok: false, error: 'El nombre es obligatorio.' };
    const categoria = String(payload.categoria || 'Varios').trim() || 'Varios';
    const codigo = Core.nextSku(state.products, categoria);
    const product = {
      codigo,
      producto: nombre,
      categoria,
      pre_compra: Number(payload.pre_compra || 0),
      pre_venta: Number(payload.pre_venta || 0),
      stock: Math.max(0, Math.floor(Number(payload.stock || 0))),
      stock_minimo: Math.max(0, Math.floor(Number(payload.stock_minimo ?? 10))),
      activo: 'SI',
    };
    state.products.push(product);
    save(state);
    return { ok: true, product };
  }

  function saveCierre(token, payload) {
    requireSession(token);
    const state = load();
    const cierre = {
      id: 'CIE-' + Date.now(),
      fecha: payload.fecha,
      hora: now().hora,
      usuario: session()?.user || 'admin',
      tickets: Number(payload.tickets || 0),
      total: Number(payload.total || 0),
      margen: Number(payload.margin || 0),
      efectivo_esperado: Number(payload.efectivoEsperado || 0),
      efectivo_contado: Number(payload.efectivoContado || 0),
      efectivo_diferencia: Number(payload.efectivoDiferencia || 0),
      mp_esperado: Number(payload.mpEsperado || 0),
      mp_contado: Number(payload.mpContado || 0),
      mp_diferencia: Number(payload.mpDiferencia || 0),
      transferencia: Number(payload.transferencia || 0),
      tarjeta: Number(payload.tarjeta || 0),
      observaciones: String(payload.observaciones || ''),
    };
    state.cierres.unshift(cierre);
    save(state);
    return { ok: true, cierre };
  }

  function createGasto(token, payload) {
    requireSession(token);
    const state = load();
    const monto = Number(payload.monto || 0);
    if (!(monto > 0)) return { ok: false, error: 'El monto del gasto debe ser mayor a 0.' };
    const stamp = now();
    const gasto = {
      id: 'GAS-' + Date.now(),
      fecha: String(payload.fecha || stamp.fecha),
      hora_carga: stamp.hora,
      categoria: String(payload.categoria || 'Otros').trim() || 'Otros',
      descripcion: String(payload.descripcion || '').trim(),
      medio_pago: String(payload.medio_pago || 'Efectivo').trim() || 'Efectivo',
      monto,
      comprobante: String(payload.comprobante || '').trim(),
      observaciones: String(payload.observaciones || '').trim(),
      afecta_caja: payload.afecta_caja === 'NO' ? 'NO' : 'SI',
      usuario: session()?.user || 'admin',
      estado: 'Activo',
      anulado_en: '',
    };
    state.gastos = state.gastos || [];
    state.gastos.unshift(gasto);
    save(state);
    return { ok: true, gasto };
  }

  function voidGasto(token, id) {
    requireSession(token);
    const state = load();
    const gasto = (state.gastos || []).find((g) => g.id === id);
    if (!gasto) return { ok: false, error: 'Gasto no encontrado.' };
    if (gasto.estado === 'Anulado') return { ok: false, error: 'El gasto ya estaba anulado.' };
    const stamp = now();
    gasto.estado = 'Anulado';
    gasto.anulado_en = stamp.fecha + ' ' + stamp.hora;
    save(state);
    return { ok: true, id };
  }

  function changePassword(token, payload) {
    requireSession(token);
    const current = String(payload.current || '');
    const next = String(payload.next || '');
    if (next.length < 8) return { ok: false, error: 'La nueva contraseña debe tener al menos 8 caracteres.' };
    if (next === current) return { ok: false, error: 'La nueva contraseña debe ser distinta de la actual.' };
    if (USERS.admin !== current) return { ok: false, error: 'La contraseña actual no es correcta.' };
    USERS.admin = next;
    return { ok: true, user: 'admin' };
  }

  return { login, logout, session, bootstrap, createSale, voidSale, adjustStock, createProduct, saveCierre, createGasto, voidGasto, changePassword, reset };
});
