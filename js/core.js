// Utilidades puras compartidas entre el navegador y los tests.
// En el navegador se expone como window.Core; en Node como module.exports.
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Core = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const DAY_LABELS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  const money = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });
  const decimal = new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

  function parsePriceEs(value) {
    if (value === null || value === undefined) return null;
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;

    const text = String(value).trim();
    if (!text) return null;

    const combo = text.match(/^(\d+)\s*[xX]\s*\$?\s*([\d.,]+)$/);
    if (combo) {
      const units = Number(combo[1]);
      const amount = parseAmount(combo[2]);
      if (!units || amount === null) return null;
      return amount / units;
    }

    return parseAmount(text);
  }

  function parseAmount(text) {
    let clean = String(text).replace(/[^\d.,-]/g, '');
    if (!clean || !/\d/.test(clean)) return null;

    const negative = clean.startsWith('-');
    clean = clean.replace(/-/g, '');

    if (clean.includes(',')) {
      clean = clean.replace(/\./g, '').replace(',', '.');
    } else if (clean.includes('.')) {
      // En formato argentino el punto es separador de miles: 1.460 -> 1460.
      if (/^\d{1,3}(\.\d{3})+$/.test(clean)) clean = clean.replace(/\./g, '');
    }

    const number = Number(clean);
    if (!Number.isFinite(number)) return null;
    return negative ? -number : number;
  }

  function formatMoney(value) {
    const number = Number(value);
    return '$' + money.format(Number.isFinite(number) ? number : 0);
  }

  function formatPct(value) {
    if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
    const number = Number(value);
    return (number > 0 ? '+' : '') + decimal.format(number) + '%';
  }

  function pad(value) {
    return String(value).padStart(2, '0');
  }

  function toISODate(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }

  function parseISODate(iso) {
    const [year, month, day] = String(iso).split('-').map(Number);
    return new Date(year, month - 1, day);
  }

  function addDays(date, days) {
    const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    next.setDate(next.getDate() + days);
    return next;
  }

  function weekRange(date) {
    const base = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const offset = (base.getDay() + 6) % 7; // lunes = 0
    const start = addDays(base, -offset);
    const days = [];
    for (let i = 0; i < 7; i += 1) days.push(toISODate(addDays(start, i)));
    return { start: days[0], end: days[6], days };
  }

  function previousWeekRange(date) {
    return weekRange(addDays(date, -7));
  }

  function dayLabel(iso) {
    return DAY_LABELS[(parseISODate(iso).getDay() + 6) % 7];
  }

  /* ================= NEGOCIO ================= */

  const PAYMENT_METHODS = ['Efectivo', 'MercadoPago', 'Transferencia', 'Tarjeta'];

  const CATEGORY_PREFIXES = {
    Gaseosas: 'GAS',
    Aguas: 'AGU',
    'Jugos y energizantes': 'JUG',
    Cervezas: 'CER',
    Tragos: 'TRA',
    Golosinas: 'GOL',
    Galletitas: 'GAL',
    Varios: 'VAR',
  };

  const isCompleted = (sale) => String(sale.estado || '').toLowerCase() !== 'anulado';
  const number = (value) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  };

  function sumBy(list, pick) {
    return list.reduce((total, item) => total + number(pick(item)), 0);
  }

  function percentChange(current, previous) {
    if (!previous) return null;
    return Math.round(((current - previous) / previous) * 100);
  }

  function summarize({ products = [], sales = [], details = [], gastos = [], now = new Date() }) {
    const week = weekRange(now);
    const completed = sales.filter(isCompleted);
    const weekSales = completed.filter((sale) => sale.fecha >= week.start && sale.fecha <= week.end);
    const weekTickets = weekSales.length;
    const weeklyRevenue = sumBy(weekSales, (sale) => sale.total);
    const weeklyMargin = sumBy(weekSales, (sale) => number(sale.total) - number(sale.costo_total));
    const avgTicket = weekTickets ? Math.round(weeklyRevenue / weekTickets) : 0;
    const weekGastos = gastos.filter((g) => isActiveGasto(g) && g.fecha >= week.start && g.fecha <= week.end);
    const weeklyGastos = sumBy(weekGastos, (g) => g.monto);
    const weeklyGastosCaja = sumBy(weekGastos.filter(gastoAfectaCaja), (g) => g.monto);

    const todayIndex = week.days.indexOf(toISODate(now));
    const daysElapsed = todayIndex >= 0 ? todayIndex + 1 : 7;
    const previous = previousWeekRange(now);
    const previousDays = previous.days.slice(0, daysElapsed);
    const previousSales = completed.filter(
      (sale) => sale.fecha >= previous.start && sale.fecha <= previous.end && previousDays.includes(sale.fecha)
    );
    const previousRevenue = sumBy(previousSales, (sale) => sale.total);
    const previousMargin = sumBy(previousSales, (sale) => number(sale.total) - number(sale.costo_total));

    const lowStock = products
      .filter((product) => String(product.activo).toUpperCase() === 'SI')
      .filter((product) => number(product.stock) <= number(product.stock_minimo))
      .sort((a, b) => number(a.stock) - number(b.stock) || String(a.producto).localeCompare(String(b.producto)));

    const series = week.days.map((date) => {
      const daySales = weekSales.filter((sale) => sale.fecha === date);
      return {
        date,
        label: dayLabel(date),
        revenue: sumBy(daySales, (sale) => sale.total),
        orders: daySales.length,
      };
    });

    const weekTicketsSet = new Set(weekSales.map((sale) => sale.ticket));
    const topMap = new Map();
    details
      .filter((detail) => weekTicketsSet.has(detail.ticket))
      .forEach((detail) => {
        const key = detail.codigo;
        const current = topMap.get(key) || {
          codigo: detail.codigo,
          producto: detail.producto,
          cantidad: 0,
          total: 0,
        };
        current.cantidad += number(detail.cantidad);
        current.total += number(detail.subtotal);
        topMap.set(key, current);
      });
    const top5 = [...topMap.values()]
      .sort((a, b) => b.cantidad - a.cantidad || b.total - a.total)
      .slice(0, 5);

    return {
      kpis: {
        avgTicket,
        weeklyRevenue,
        weeklyTickets: weekTickets,
        lowStockCount: lowStock.length,
        weeklyMargin,
        revenueTrend: percentChange(weeklyRevenue, previousRevenue),
        ticketsTrend: percentChange(weekTickets, previousSales.length),
        marginTrend: percentChange(weeklyMargin, previousMargin),
        weeklyGastos,
        weeklyGastosCaja,
        weeklyNet: weeklyRevenue - weeklyGastosCaja,
      },
      week,
      series,
      top5,
      lowStock,
    };
  }

  function emptyMethods() {
    const methods = {};
    PAYMENT_METHODS.forEach((method) => {
      methods[method] = 0;
    });
    return methods;
  }

  function isActiveGasto(gasto) {
    return String(gasto.estado || 'Activo').toLowerCase() !== 'anulado';
  }

  function gastoAfectaCaja(gasto) {
    const v = String(gasto.afecta_caja ?? gasto.afectaCaja ?? 'SI').trim().toUpperCase();
    return v === 'SI' || v === 'YES' || v === 'TRUE' || v === '1';
  }

  function summarizeDay({ sales = [], details = [], gastos = [], date }) {
    const daySales = sales.filter((sale) => isCompleted(sale) && sale.fecha === date);
    const byMethod = emptyMethods();
    daySales.forEach((sale) => {
      const method = sale.pago || 'Efectivo';
      byMethod[method] = number(byMethod[method]) + number(sale.total);
    });

    const list = daySales.map((sale) => {
      const items = details.filter((detail) => detail.ticket === sale.ticket);
      return {
        ticket: sale.ticket,
        hora: sale.hora,
        cliente: sale.cliente,
        pago: sale.pago,
        total: number(sale.total),
        costo_total: number(sale.costo_total),
        margen: number(sale.total) - number(sale.costo_total),
        items,
      };
    });

    const dayGastos = gastos.filter((g) => isActiveGasto(g) && String(g.fecha) === String(date));
    const gastosByMethod = emptyMethods();
    dayGastos.filter(gastoAfectaCaja).forEach((g) => {
      const method = g.medio_pago || g.pago || 'Efectivo';
      gastosByMethod[method] = number(gastosByMethod[method]) + number(g.monto);
    });

    return {
      date,
      total: sumBy(daySales, (sale) => sale.total),
      margin: sumBy(daySales, (sale) => number(sale.total) - number(sale.costo_total)),
      tickets: daySales.length,
      byMethod,
      list,
      gastosList: dayGastos,
      gastosTotal: sumBy(dayGastos, (g) => g.monto),
      gastosAfectanCaja: sumBy(dayGastos.filter(gastoAfectaCaja), (g) => g.monto),
      gastosNoAfectanCaja: sumBy(dayGastos.filter((g) => !gastoAfectaCaja(g)), (g) => g.monto),
      gastosByMethod,
    };
  }

  function cierreTotals(day, counts = {}) {
    const gastosEf = number(day.gastosByMethod?.Efectivo);
    const gastosMp = number(day.gastosByMethod?.MercadoPago);
    const gastosTr = number(day.gastosByMethod?.Transferencia);
    const gastosTar = number(day.gastosByMethod?.Tarjeta);
    const efectivoEsperado = number(day.byMethod?.Efectivo) - gastosEf;
    const mpEsperado = number(day.byMethod?.MercadoPago) - gastosMp;
    const efectivoContado = number(counts.efectivoContado);
    const mpContado = number(counts.mpContado);
    const gastosAfectanCaja = number(day.gastosAfectanCaja);
    const total = number(day.total);
    return {
      tickets: number(day.tickets),
      total,
      margin: number(day.margin),
      efectivoEsperado,
      efectivoContado,
      efectivoDiferencia: efectivoContado - efectivoEsperado,
      mpEsperado,
      mpContado,
      mpDiferencia: mpContado - mpEsperado,
      transferencia: number(day.byMethod?.Transferencia) - gastosTr,
      tarjeta: number(day.byMethod?.Tarjeta) - gastosTar,
      gastosTotal: number(day.gastosTotal),
      gastosAfectanCaja,
      gastosNoAfectanCaja: number(day.gastosNoAfectanCaja),
      neto: total - gastosAfectanCaja,
    };
  }

  function nextTicketNumber(last) {
    const match = String(last || '').match(/(\d+)/);
    const next = match ? Number(match[1]) + 1 : 1;
    return 'TK-' + String(next).padStart(4, '0');
  }

  function categoryPrefix(category) {
    const clean = String(category || '').trim();
    if (CATEGORY_PREFIXES[clean]) return CATEGORY_PREFIXES[clean];
    const ascii = clean
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    return ascii.slice(0, 3) || 'GEN';
  }

  function nextSku(products = [], category) {
    const prefix = categoryPrefix(category);
    let max = 0;
    products.forEach((product) => {
      const match = String(product.codigo || '').match(new RegExp('^' + prefix + '-(\\d+)$'));
      if (match) max = Math.max(max, Number(match[1]));
    });
    return prefix + '-' + String(max + 1).padStart(3, '0');
  }

  /* ================= CARRITO ================= */

  function cartAdd(items = [], product) {
    const price = number(product?.pre_venta ?? product?.precio);
    if (!product || String(product.activo).toUpperCase() !== 'SI' || price <= 0) {
      return { items: [...items], error: 'NO_VENDIBLE' };
    }

    const stock = number(product.stock);
    if (stock <= 0) return { items: [...items], error: 'SIN_STOCK' };

    const existing = items.find((item) => item.codigo === product.codigo);
    const currentQty = existing ? number(existing.cantidad) : 0;
    if (currentQty + 1 > stock) return { items: [...items], error: 'MAX_STOCK' };

    if (!existing) {
      return {
        items: [...items, { codigo: product.codigo, producto: product.producto, precio: price, cantidad: 1 }],
        error: null,
      };
    }

    return {
      items: items.map((item) =>
        item.codigo === product.codigo ? { ...item, cantidad: currentQty + 1 } : item
      ),
      error: null,
    };
  }

  function cartSetQty(items = [], codigo, qty, stock) {
    const nextQty = Math.floor(number(qty));
    if (nextQty <= 0) {
      return { items: items.filter((item) => item.codigo !== codigo), error: null };
    }

    const limit = number(stock);
    const finalQty = limit > 0 && nextQty > limit ? limit : nextQty;
    return {
      items: items.map((item) => (item.codigo === codigo ? { ...item, cantidad: finalQty } : item)),
      error: finalQty !== nextQty ? 'MAX_STOCK' : null,
    };
  }

  function cartTotals(items = []) {
    return {
      subtotal: sumBy(items, (item) => number(item.precio) * number(item.cantidad)),
      count: sumBy(items, (item) => item.cantidad),
    };
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Prepara una celda CSV evitando inyección de fórmulas (=, +, -, @) en Excel/Sheets.
  function csvCell(value) {
    let text = String(value ?? '');
    const isPlainNumber = text !== '' && /^-?\d+(\.\d+)?$/.test(text);
    if (!isPlainNumber && /^[=+\-@\t\r]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }

  return {
    parsePriceEs,
    formatMoney,
    formatPct,
    toISODate,
    parseISODate,
    addDays,
    weekRange,
    previousWeekRange,
    dayLabel,
    summarize,
    summarizeDay,
    cierreTotals,
    nextTicketNumber,
    nextSku,
    categoryPrefix,
    cartAdd,
    cartSetQty,
    cartTotals,
    escapeHtml,
    csvCell,
    DAY_LABELS,
    PAYMENT_METHODS,
    CATEGORY_PREFIXES,
  };
});
