(() => {
  const C = window.Core;
  const Api = window.Api;
  const cfg = window.APP_CONFIG || {};

  const state = {
    user: null,
    products: [],
    sales: [],
    details: [],
    cierres: [],
    gastos: [],
    cart: [],
    view: 'resumen',
    search: '',
    stockOnlyLow: false,
    ticketsPayment: 'ALL',
    cajaDate: C.toISODate(new Date()),
    cajaMethod: 'ALL',
    gastoDate: C.toISODate(new Date()),
    gastoCategoria: 'ALL',
    selectedTicket: null,
    loading: false,
  };

  const $ = (id) => document.getElementById(id);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function toast(msg, kind = 'ok') {
    const el = $('toast');
    el.textContent = msg;
    el.className = 'toast show' + (kind === 'error' ? ' error' : '');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), 2800);
  }

  function setSync(text, isError) {
    const el = $('syncStatus');
    el.textContent = text;
    el.className = 'sync-status' + (isError ? ' error' : '');
  }

  function showLogin(error) {
    $('loginView').classList.remove('hidden');
    $('appShell').classList.add('hidden');
    $('loginError').textContent = error || '';
  }

  function showApp() {
    $('loginView').classList.add('hidden');
    $('appShell').classList.remove('hidden');
    $('userName').textContent = state.user || 'admin';
    $('demoBanner').classList.toggle('hidden', !Api.isDemo());
  }

  function currentProduct(code) {
    return state.products.find((p) => p.codigo === code);
  }

  /* ================= AUTH ================= */
  async function handleLogin(event) {
    event.preventDefault();
    $('loginError').textContent = '';
    $('loginBtn').disabled = true;
    $('loginBtn').textContent = 'Ingresando…';
    try {
      const user = $('loginUser').value.trim();
      const pass = $('loginPass').value;
      const res = await Api.login(user, pass);
      state.user = res.user;
      showApp();
      await refresh('Sesión iniciada');
      startPolling();
    } catch (err) {
      $('loginError').textContent = err.message || 'No se pudo iniciar sesión.';
    } finally {
      $('loginBtn').disabled = false;
      $('loginBtn').textContent = 'Ingresar';
    }
  }

  function handleLogout() {
    Api.logout();
    stopPolling();
    state.user = null;
    state.cart = [];
    showLogin('');
  }

  async function handleChangePassword() {
    const current = $('cpCurrent').value;
    const next = $('cpNew').value;
    const repeat = $('cpRepeat').value;
    if (next.length < 8) { toast('La nueva contraseña debe tener al menos 8 caracteres.', 'error'); return; }
    if (next !== repeat) { toast('Las contraseñas nuevas no coinciden.', 'error'); return; }
    const btn = $('savePassBtn');
    btn.disabled = true;
    try {
      await Api.changePassword({ current, next });
      closeModal('changePassModal');
      ['cpCurrent', 'cpNew', 'cpRepeat'].forEach((id) => { $(id).value = ''; });
      toast('Contraseña actualizada.');
    } catch (err) {
      toast(err.message || 'No se pudo cambiar la contraseña.', 'error');
    } finally {
      btn.disabled = false;
    }
  }

  /* ================= DATA ================= */
  async function refresh(statusMsg) {
    try {
      setSync('Actualizando…', false);
      const data = await Api.bootstrap();
      state.products = Array.isArray(data.products) ? data.products : [];
      state.sales = Array.isArray(data.sales) ? data.sales : [];
      state.details = Array.isArray(data.details) ? data.details : [];
      state.cierres = Array.isArray(data.cierres) ? data.cierres : [];
      state.gastos = Array.isArray(data.gastos) ? data.gastos : [];
      renderAll();
      const stamp = new Date();
      setSync('Actualizado ' + stamp.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }), false);
      if (statusMsg) toast(statusMsg);
    } catch (err) {
      console.error(err);
      if (err.message === 'SESSION_EXPIRED') {
        handleLogout();
        showLogin('La sesión venció. Volvé a ingresar.');
        return;
      }
      setSync('Error de conexión', true);
      toast(err.message || 'No se pudo actualizar.', 'error');
    }
  }

  let pollTimer = null;
  function startPolling() {
    stopPolling();
    pollTimer = setInterval(() => refresh(), 60000);
  }
  function stopPolling() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = null;
  }

  /* ================= NAV ================= */
  function switchView(view) {
    state.view = view;
    $$('#sidebarNav .nav-item').forEach((el) => el.classList.toggle('active', el.dataset.view === view));
    $$('.view-section').forEach((el) => el.classList.toggle('active', el.id === 'view-' + view));
    renderAll();
  }

  /* ================= RENDER ================= */
  function renderAll() {
    renderKPIs();
    renderChart();
    renderTopProducts();
    renderLowStock();
    renderRecentTickets();
    renderCatalog();
    renderCart();
    renderStockTable();
    renderTicketsTable();
    renderGastos();
    renderCaja();
  }

  function trendHtml(value, suffix) {
    if (value === null || value === undefined) return '<span class="trend-neutral">Sin datos previos</span>';
    const cls = value > 0 ? 'trend-up' : value < 0 ? 'trend-down' : 'trend-neutral';
    const arrow = value > 0 ? '▲' : value < 0 ? '▼' : '•';
    return `<span class="${cls}">${arrow} ${Math.abs(value)}%</span> ${C.escapeHtml(suffix || 'vs. semana anterior')}`;
  }

  function renderKPIs() {
    const summary = C.summarize({ products: state.products, sales: state.sales, details: state.details, gastos: state.gastos, now: new Date() });
    state._summary = summary;
    $('kpiAvgTicket').textContent = C.formatMoney(summary.kpis.avgTicket);
    $('kpiAvgTicketMeta').innerHTML = summary.kpis.weeklyTickets ? `${summary.kpis.weeklyTickets} tickets esta semana` : 'Sin ventas esta semana';
    $('kpiWeeklyRevenue').textContent = C.formatMoney(summary.kpis.weeklyRevenue);
    $('kpiWeeklyRevenueMeta').innerHTML = trendHtml(summary.kpis.revenueTrend, 'vs. semana anterior');
    $('kpiTotalTickets').textContent = String(summary.kpis.weeklyTickets);
    $('kpiTotalTicketsMeta').innerHTML = trendHtml(summary.kpis.ticketsTrend, 'vs. semana anterior');
    $('kpiWeeklyMargin').textContent = C.formatMoney(summary.kpis.weeklyMargin);
    const net = C.formatMoney(summary.kpis.weeklyNet || 0);
    const gastos = C.formatMoney(summary.kpis.weeklyGastosCaja || 0);
    $('kpiWeeklyMarginMeta').innerHTML = `${trendHtml(summary.kpis.marginTrend, 'vs. sem. ant.')} <span style="color:var(--text-muted)">· Neto: ${net} (gastos caja ${gastos})</span>`;
    $('navLowStockBadge').textContent = String(summary.kpis.lowStockCount);
  }

  function renderChart() {
    const summary = state._summary || C.summarize({ products: state.products, sales: state.sales, details: state.details, now: new Date() });
    const series = summary.series;
    const maxRevenue = Math.max(1, ...series.map((d) => d.revenue));
    const maxOrders = Math.max(1, ...series.map((d) => d.orders));
    const W = 600, H = 220, padL = 52, padR = 20, padT = 20, padB = 34;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const x = (i) => padL + (i * innerW) / 6;
    const yRev = (v) => padT + innerH - (v / maxRevenue) * innerH;
    const yOrd = (v) => padT + innerH - (v / maxOrders) * innerH;

    const revPoints = series.map((d, i) => [x(i), yRev(d.revenue)]);
    const ordPoints = series.map((d, i) => [x(i), yOrd(d.orders)]);
    const line = (pts) => pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    const area = (pts) => line(pts) + ` L ${pts[pts.length - 1][0].toFixed(1)} ${(padT + innerH).toFixed(1)} L ${pts[0][0].toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxRevenue * t));

    const grid = ticks.map((t) => {
      const yy = yRev(t);
      return `<line x1="${padL}" y1="${yy.toFixed(1)}" x2="${W - padR}" y2="${yy.toFixed(1)}" stroke="#eaecf0"/>
      <text x="${padL - 8}" y="${(yy + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="#9ca3af">${C.escapeHtml(C.formatMoney(t))}</text>`;
    }).join('');

    const labels = series.map((d, i) => `<text x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="#9ca3af">${d.label}</text>`).join('');
    const revDots = series.map((d, i) => `<circle cx="${x(i).toFixed(1)}" cy="${yRev(d.revenue).toFixed(1)}" r="3" fill="#141416"/>`).join('');
    const ordDots = series.map((d, i) => `<circle cx="${x(i).toFixed(1)}" cy="${yOrd(d.orders).toFixed(1)}" r="2.5" fill="#6366f1"/>`).join('');

    $('salesChart').innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;" aria-label="Gráfico de ventas semanales">
        <defs>
          <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#141416" stop-opacity="0.12"/>
            <stop offset="100%" stop-color="#141416" stop-opacity="0"/>
          </linearGradient>
        </defs>
        ${grid}
        <path d="${area(revPoints)}" fill="url(#areaGrad)"></path>
        <path d="${line(revPoints)}" fill="none" stroke="#141416" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"></path>
        <path d="${line(ordPoints)}" fill="none" stroke="#6366f1" stroke-width="2" stroke-dasharray="4 3" stroke-linecap="round"></path>
        ${ordDots}
        ${revDots}
        ${labels}
      </svg>`;
  }

  function renderTopProducts() {
    const summary = state._summary || { top5: [] };
    const el = $('topProductsList');
    if (!summary.top5.length) {
      el.innerHTML = '<div class="empty-state">Todavía no hay ventas esta semana.</div>';
      return;
    }
    el.innerHTML = summary.top5.map((p, idx) => {
      const prod = currentProduct(p.codigo);
      const stock = prod ? Number(prod.stock) : 0;
      const min = prod ? Number(prod.stock_minimo) : 10;
      const badge = stock <= min ? 'badge-amber' : 'badge-green';
      return `
        <div class="list-row">
          <div class="list-row-left">
            <div class="rank-badge">#${idx + 1}</div>
            <div>
              <div class="item-name">${C.escapeHtml(p.producto)}</div>
              <div class="item-meta">${p.cantidad} vendidos · ${C.formatMoney(p.total)}</div>
            </div>
          </div>
          <div class="list-row-right"><span class="badge ${badge}">${stock} en stock</span></div>
        </div>`;
    }).join('');
  }

  function renderLowStock() {
    const summary = state._summary || { lowStock: [] };
    const el = $('lowStockList');
    if (!summary.lowStock.length) {
      el.innerHTML = '<div class="empty-state">Todo el inventario tiene stock saludable.</div>';
      return;
    }
    el.innerHTML = summary.lowStock.map((p) => `
      <div class="list-row">
        <div class="list-row-left">
          <div>
            <div class="item-name">${C.escapeHtml(p.producto)}</div>
            <div class="item-meta">${C.escapeHtml(p.codigo)} · mínimo ${p.stock_minimo} u.</div>
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:10px;">
          <span class="badge ${Number(p.stock) === 0 ? 'badge-red' : 'badge-amber'}">${p.stock} u.</span>
          <button class="btn btn-sm" data-restock="${C.escapeHtml(p.codigo)}">+10</button>
        </div>
      </div>`).join('');
  }

  function renderRecentTickets() {
    const recent = state.sales.slice(0, 4);
    $('recentTicketsTable').innerHTML = recent.length ? recent.map((t) => `
      <tr class="${t.estado === 'Anulado' ? 'row-muted' : ''}">
        <td style="font-weight:600;">${C.escapeHtml(t.ticket)}</td>
        <td>${C.escapeHtml(t.cliente || 'Consumidor Final')}</td>
        <td style="font-weight:600;">${C.formatMoney(t.total)}</td>
        <td>${statusBadge(t.estado)}</td>
      </tr>`).join('') : '<tr><td colspan="4" class="empty-state">Sin tickets todavía.</td></tr>';
  }

  function statusBadge(status) {
    if (status === 'Anulado') return '<span class="badge badge-red">Anulado</span>';
    return '<span class="badge badge-green">Completado</span>';
  }
  /* ================= CATALOGO / CARRITO ================= */
  function renderCatalog() {
    const q = ($('catalogSearch').value || state.search || '').toLowerCase().trim();
    const products = state.products.filter((p) => {
      const hay = (p.producto + ' ' + p.codigo + ' ' + p.categoria).toLowerCase();
      return !q || hay.includes(q);
    });
    const el = $('orderCatalogGrid');
    if (!products.length) {
      el.innerHTML = '<div class="empty-state">No hay productos para esa búsqueda.</div>';
      return;
    }
    el.innerHTML = products.map((p) => {
      const vendible = String(p.activo).toUpperCase() === 'SI' && Number(p.pre_venta) > 0 && Number(p.stock) > 0;
      const noPrecio = Number(p.pre_venta) <= 0;
      const badge = Number(p.stock) === 0 ? 'badge-red' : (Number(p.stock) <= Number(p.stock_minimo) ? 'badge-amber' : 'badge-gray');
      const label = !vendible ? (noPrecio ? 'Sin precio' : (Number(p.stock) === 0 ? 'Sin stock' : 'No disponible')) : '+ Agregar';
      return `
        <div class="product-pick-card">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; gap:8px;">
              <span style="font-size:11px; color:var(--text-muted);">${C.escapeHtml(p.codigo)}</span>
              <span class="badge ${badge}">Stock: ${p.stock}</span>
            </div>
            <div class="item-name">${C.escapeHtml(p.producto)}</div>
            <div class="item-meta">${C.escapeHtml(p.categoria || '')}</div>
            <div style="font-weight:700; font-size:15px; margin-top:6px;">${noPrecio ? '<span class="badge badge-amber">Sin precio</span>' : C.formatMoney(p.pre_venta)}</div>
          </div>
          <button class="btn btn-sm ${vendible ? 'btn-primary' : ''}" data-add="${C.escapeHtml(p.codigo)}" ${vendible ? '' : 'disabled style="opacity:.45;cursor:not-allowed;"'}>${label}</button>
        </div>`;
    }).join('');
  }

  function addToCart(code) {
    const product = currentProduct(code);
    if (!product) return;
    const result = C.cartAdd(state.cart, product);
    state.cart = result.items;
    if (result.error === 'MAX_STOCK') toast('No hay más stock disponible de este producto.', 'error');
    else if (result.error === 'SIN_STOCK') toast('Este producto no tiene stock.', 'error');
    else if (result.error === 'NO_VENDIBLE') toast('Este producto no está disponible para la venta.', 'error');
    renderCart();
  }

  function changeCartQty(code, delta) {
    const item = state.cart.find((i) => i.codigo === code);
    const product = currentProduct(code);
    if (!item) return;
    const result = C.cartSetQty(state.cart, code, Number(item.cantidad) + delta, product ? product.stock : 9999);
    state.cart = result.items;
    if (result.error === 'MAX_STOCK') toast('Stock máximo alcanzado.', 'error');
    renderCart();
  }

  function renderCart() {
    const el = $('orderCartList');
    if (!state.cart.length) {
      el.innerHTML = '<div class="empty-state" style="background:var(--bg-app); border-radius:10px; text-align:center;">Todavía no agregaste productos al pedido.</div>';
      $('orderSubtotal').textContent = '$0';
      $('orderTotal').textContent = '$0';
      return;
    }
    el.innerHTML = state.cart.map((item) => `
      <div class="cart-item">
        <div>
          <div class="item-name">${C.escapeHtml(item.producto)}</div>
          <div class="item-meta">${C.formatMoney(item.precio)} c/u</div>
        </div>
        <div style="display:flex; align-items:center; gap:12px;">
          <div class="qty-control">
            <button class="qty-btn" data-cart-dec="${C.escapeHtml(item.codigo)}">-</button>
            <span class="qty-val">${item.cantidad}</span>
            <button class="qty-btn" data-cart-inc="${C.escapeHtml(item.codigo)}">+</button>
          </div>
          <div style="font-weight:600; min-width:75px; text-align:right;">${C.formatMoney(item.precio * item.cantidad)}</div>
        </div>
      </div>`).join('');
    const totals = C.cartTotals(state.cart);
    $('orderSubtotal').textContent = C.formatMoney(totals.subtotal);
    $('orderTotal').textContent = C.formatMoney(totals.subtotal);
  }

  async function submitOrder() {
    if (!state.cart.length) { toast('Agregá al menos un producto.', 'error'); return; }
    const payload = {
      cliente: $('orderCustomerInput').value.trim() || 'Consumidor Final',
      pago: $('orderPaymentSelect').value,
      items: state.cart.map((i) => ({ codigo: i.codigo, cantidad: i.cantidad })),
    };
    $('submitOrderBtn').disabled = true;
    $('submitOrderBtn').textContent = 'Guardando…';
    try {
      const res = await Api.createSale(payload);
      state.cart = [];
      $('orderCustomerInput').value = 'Consumidor Final';
      await refresh('Ticket ' + res.ticket + ' generado.');
      switchView('tickets');
    } catch (err) {
      toast(err.message || 'No se pudo generar el ticket.', 'error');
    } finally {
      $('submitOrderBtn').disabled = false;
      $('submitOrderBtn').textContent = 'Confirmar pedido y generar ticket';
    }
  }
  /* ================= STOCK ================= */
  function renderStockTable() {
    const q = (state.search || '').toLowerCase();
    let list = state.products.filter((p) => {
      const hay = (p.producto + ' ' + p.codigo + ' ' + p.categoria).toLowerCase();
      return !q || hay.includes(q);
    });
    if (state.stockOnlyLow) list = list.filter((p) => Number(p.stock) <= Number(p.stock_minimo));
    const el = $('stockTableBody');
    if (!list.length) {
      el.innerHTML = '<tr><td colspan="9" class="empty-state">No hay productos para mostrar.</td></tr>';
      return;
    }
    el.innerHTML = list.map((p) => {
      const costo = Number(p.pre_compra || 0);
      const venta = Number(p.pre_venta || 0);
      const margen = venta - costo;
      const margenPct = venta > 0 ? Math.round((margen / venta) * 100) : null;
      const low = Number(p.stock) <= Number(p.stock_minimo);
      const sinStock = Number(p.stock) === 0;
      const noPrecio = venta <= 0;
      let badge = '<span class="badge badge-green">Disponible</span>';
      if (sinStock) badge = '<span class="badge badge-red">Sin stock</span>';
      else if (noPrecio) badge = '<span class="badge badge-amber">Sin precio</span>';
      else if (low) badge = '<span class="badge badge-amber">Bajo stock</span>';
      return `
        <tr>
          <td style="color:var(--text-secondary); font-weight:500;">${C.escapeHtml(p.codigo)}</td>
          <td style="font-weight:600;">${C.escapeHtml(p.producto)}</td>
          <td>${C.escapeHtml(p.categoria || '')}</td>
          <td>${costo ? C.formatMoney(costo) : '<span style="color:var(--text-muted)">—</span>'}</td>
          <td>${venta ? C.formatMoney(venta) : '<span class="badge badge-amber">Sin precio</span>'}</td>
          <td>${venta ? `<span style="font-weight:600; color:${margen >= 0 ? 'var(--accent-green)' : 'var(--accent-red)'}">${C.formatMoney(margen)}</span> <span style="color:var(--text-muted); font-size:12px;">(${margenPct}%)</span>` : '<span style="color:var(--text-muted)">—</span>'}</td>
          <td style="font-weight:700;">${p.stock} u.</td>
          <td>${badge}</td>
          <td style="text-align:right;">
            <div class="qty-control">
              <button class="qty-btn" data-stock-dec="${C.escapeHtml(p.codigo)}">-</button>
              <span class="qty-val">${p.stock}</span>
              <button class="qty-btn" data-stock-inc="${C.escapeHtml(p.codigo)}">+</button>
            </div>
          </td>
        </tr>`;
    }).join('');
  }

  async function adjustStock(code, delta) {
    try {
      await Api.adjustStock(code, delta);
      await refresh();
    } catch (err) {
      toast(err.message || 'No se pudo ajustar el stock.', 'error');
    }
  }

  async function saveNewProduct() {
    const payload = {
      producto: $('npName').value.trim(),
      categoria: $('npCategory').value.trim() || 'Varios',
      pre_compra: Number($('npCost').value || 0),
      pre_venta: Number($('npPrice').value || 0),
      stock: Number($('npStock').value || 0),
      stock_minimo: Number($('npMinStock').value || 10),
    };
    if (!payload.producto) { toast('El nombre es obligatorio.', 'error'); return; }
    $('saveProductBtn').disabled = true;
    try {
      await Api.createProduct(payload);
      closeModal('newProductModal');
      ['npName','npCategory','npCost','npPrice'].forEach((id) => ($(id).value = ''));
      $('npStock').value = '50';
      $('npMinStock').value = '10';
      await refresh('Producto agregado.');
    } catch (err) {
      toast(err.message || 'No se pudo guardar el producto.', 'error');
    } finally {
      $('saveProductBtn').disabled = false;
    }
  }

  /* ================= TICKETS ================= */
  function renderTicketsTable() {
    const q = (state.search || '').toLowerCase();
    let list = state.sales.filter((t) => {
      const hay = (t.ticket + ' ' + (t.cliente || '')).toLowerCase();
      return !q || hay.includes(q);
    });
    if (state.ticketsPayment !== 'ALL') list = list.filter((t) => t.pago === state.ticketsPayment);
    const el = $('ticketsTableBody');
    if (!list.length) {
      el.innerHTML = '<tr><td colspan="8" class="empty-state">No hay tickets para mostrar.</td></tr>';
      return;
    }
    el.innerHTML = list.map((t) => {
      const items = state.details.filter((d) => d.ticket === t.ticket);
      const count = items.reduce((s, i) => s + Number(i.cantidad || 0), 0);
      return `
        <tr class="${t.estado === 'Anulado' ? 'row-muted' : ''}">
          <td style="font-weight:700;">${C.escapeHtml(t.ticket)}</td>
          <td style="color:var(--text-secondary);">${C.escapeHtml(t.fecha)} ${C.escapeHtml(t.hora || '')}</td>
          <td style="font-weight:500;">${C.escapeHtml(t.cliente || 'Consumidor Final')}</td>
          <td>${count} ${count === 1 ? 'producto' : 'productos'}</td>
          <td>${C.escapeHtml(t.pago || '')}</td>
          <td style="font-weight:700;">${C.formatMoney(t.total)}</td>
          <td>${statusBadge(t.estado)}</td>
          <td><button class="btn btn-sm" data-ticket="${C.escapeHtml(t.ticket)}">Ver</button></td>
        </tr>`;
    }).join('');
  }

  function openTicket(ticketId) {
    const t = state.sales.find((s) => s.ticket === ticketId);
    if (!t) return;
    state.selectedTicket = ticketId;
    const items = state.details.filter((d) => d.ticket === ticketId);
    const margin = Number(t.total || 0) - Number(t.costo_total || 0);
    $('tdTitle').textContent = 'Detalle ' + t.ticket;
    $('tdContent').innerHTML = `
      <div style="display:flex; justify-content:space-between; gap:12px; margin-bottom:12px; color:var(--text-secondary); flex-wrap:wrap;">
        <span>Cliente: <strong style="color:var(--text-primary);">${C.escapeHtml(t.cliente || 'Consumidor Final')}</strong></span>
        <span>${C.escapeHtml(t.fecha)} ${C.escapeHtml(t.hora || '')}</span>
      </div>
      <div style="border-top:1px solid var(--border-color); border-bottom:1px solid var(--border-color); padding:10px 0; margin-bottom:12px;">
        ${items.map((i) => `
          <div style="display:flex; justify-content:space-between; gap:12px; padding:4px 0;">
            <span>${i.cantidad}x ${C.escapeHtml(i.producto)}</span>
            <strong>${C.formatMoney(Number(i.precio_unitario) * Number(i.cantidad))}</strong>
          </div>`).join('') || '<div class="empty-state">Sin detalle.</div>'}
      </div>
      <div style="display:flex; justify-content:space-between; gap:10px; flex-wrap:wrap; align-items:center;">
        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
          <span class="badge badge-gray">${C.escapeHtml(t.pago || '')}</span>
          ${statusBadge(t.estado)}
          <span style="font-size:12px; color:var(--text-secondary);">Margen: <strong style="color:var(--accent-green);">${C.formatMoney(margin)}</strong></span>
        </div>
        <span style="font-size:16px; font-weight:700;">Total: ${C.formatMoney(t.total)}</span>
      </div>
      ${t.estado === 'Anulado' ? `<div class="form-note" style="margin-top:10px;">Anulado: ${C.escapeHtml(t.anulado_en || '')}</div>` : ''}`;
    const voidBtn = $('voidTicketBtn');
    voidBtn.style.display = t.estado === 'Anulado' ? 'none' : 'inline-flex';
    voidBtn.onclick = () => voidTicket(t.ticket);
    $('printTicketBtn').onclick = () => printTicket(t.ticket);
    openModal('ticketDetailModal');
  }

  function printTicket(ticketId) {
    const t = state.sales.find((s) => s.ticket === ticketId);
    if (!t) return;
    const items = state.details.filter((d) => d.ticket === ticketId);
    const business = (window.APP_CONFIG && window.APP_CONFIG.businessName) || 'CRM Demo';
    const win = window.open('', '_blank', 'width=480,height=720');
    if (!win) { toast('Permití las ventanas emergentes para descargar el PDF.', 'error'); return; }
    const rows = items.map((i) => `
      <tr>
        <td style="padding:6px 0;">${C.escapeHtml(i.producto)}</td>
        <td style="padding:6px 0; text-align:center;">${i.cantidad}</td>
        <td style="padding:6px 0; text-align:right;">${C.formatMoney(i.precio_unitario)}</td>
        <td style="padding:6px 0; text-align:right; font-weight:600;">${C.formatMoney(Number(i.precio_unitario) * Number(i.cantidad))}</td>
      </tr>`).join('');
    const status = t.estado === 'Anulado' ? `<div style="margin-top:12px; padding:8px 10px; border:1px solid #fecaca; background:#fef2f2; color:#dc2626; border-radius:8px; font-weight:700; text-align:center;">TICKET ANULADO</div>` : '';
    win.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>${C.escapeHtml(t.ticket)} - ${C.escapeHtml(business)}</title>
      <style>
        body{font-family:Inter,Arial,sans-serif;color:#141416;margin:0;padding:24px;}
        .ticket{max-width:420px;margin:0 auto;}
        h1{font-size:20px;margin:0;} .muted{color:#6b7280;font-size:12px;}
        .head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:16px;padding-bottom:14px;border-bottom:2px solid #141416;}
        .meta{display:grid;grid-template-columns:1fr 1fr;gap:6px 12px;margin-bottom:14px;font-size:13px;}
        table{width:100%;border-collapse:collapse;font-size:13px;}
        th{text-align:left;font-size:11px;color:#6b7280;border-bottom:1px solid #eaecf0;padding:6px 0;}
        .totals{margin-top:14px;border-top:2px solid #141416;padding-top:10px;}
        .total-row{display:flex;justify-content:space-between;padding:4px 0;font-size:13px;}
        .grand{font-size:18px;font-weight:700;padding-top:8px;}
        .foot{margin-top:18px;font-size:11px;color:#6b7280;text-align:center;}
        @media print{body{padding:0;} .no-print{display:none;}}
      </style></head><body>
      <div class="ticket">
        <div class="head">
          <div><h1>${C.escapeHtml(business)}</h1><div class="muted">Comprobante de venta</div></div>
          <div style="text-align:right;"><div style="font-size:18px;font-weight:700;">${C.escapeHtml(t.ticket)}</div><div class="muted">${C.escapeHtml(t.fecha)} ${C.escapeHtml(t.hora || '')}</div></div>
        </div>
        <div class="meta">
          <div><span class="muted">Cliente</span><br><strong>${C.escapeHtml(t.cliente || 'Consumidor Final')}</strong></div>
          <div><span class="muted">Pago</span><br><strong>${C.escapeHtml(t.pago || '')}</strong></div>
        </div>
        <table>
          <thead><tr><th>Producto</th><th style="text-align:center;">Cant.</th><th style="text-align:right;">Precio</th><th style="text-align:right;">Subtotal</th></tr></thead>
          <tbody>${rows || '<tr><td colspan="4" class="muted">Sin detalle</td></tr>'}</tbody>
        </table>
        <div class="totals">
          <div class="total-row grand"><span>Total</span><span>${C.formatMoney(t.total)}</span></div>
        </div>
        ${status}
        <div class="foot">Documento interno de control — ${C.escapeHtml(business)}</div>
      </div>
      </body></html>`);
    win.document.close();
    win.focus();
    win.print();
  }

  async function voidTicket(ticket) {
    if (!confirm('¿Anular el ticket ' + ticket + '? Se va a devolver el stock.')) return;
    try {
      await Api.voidSale(ticket);
      closeModal('ticketDetailModal');
      await refresh('Ticket ' + ticket + ' anulado.');
    } catch (err) {
      toast(err.message || 'No se pudo anular el ticket.', 'error');
    }
  }
  /* ================= GASTOS ================= */
  function renderGastos() {
    const date = state.gastoDate;
    const cat = state.gastoCategoria;
    const list = state.gastos.filter((g) => String(g.fecha) === String(date));
    const visible = cat === 'ALL' ? list : list.filter((g) => g.categoria === cat);
    const active = list.filter((g) => String(g.estado || 'Activo') !== 'Anulado');
    const total = active.reduce((s, g) => s + Number(g.monto || 0), 0);
    const afecta = active.filter((g) => String(g.afecta_caja || 'SI').toUpperCase() === 'SI').reduce((s, g) => s + Number(g.monto || 0), 0);
    const noAfecta = total - afecta;
    $('gastoDayTotal').textContent = C.formatMoney(total);
    $('gastoDayCount').textContent = active.length + (active.length === 1 ? ' registro' : ' registros');
    $('gastoDayCaja').textContent = C.formatMoney(afecta);
    $('gastoDayNoCaja').textContent = C.formatMoney(noAfecta);

    const el = $('gastosTableBody');
    if (!visible.length) {
      el.innerHTML = '<tr><td colspan="9" class="empty-state">No hay gastos para este filtro.</td></tr>';
      return;
    }
    el.innerHTML = visible.map((g) => {
      const anulado = String(g.estado) === 'Anulado';
      const afectaCaja = String(g.afecta_caja || 'SI').toUpperCase() === 'SI';
      return `
        <tr class="${anulado ? 'row-muted' : ''}">
          <td>${C.escapeHtml(g.fecha || '')}</td>
          <td>${C.escapeHtml(g.categoria || '')}</td>
          <td style="font-weight:500;">${C.escapeHtml(g.descripcion || '-')}</td>
          <td>${C.escapeHtml(g.medio_pago || '')}</td>
          <td style="font-weight:700;">${C.formatMoney(g.monto)}</td>
          <td>${afectaCaja ? '<span class="badge badge-amber">Afecta caja</span>' : '<span class="badge badge-gray">A cuenta</span>'}</td>
          <td style="color:var(--text-secondary);">${C.escapeHtml(g.comprobante || '')}${g.observaciones ? '<div style="font-size:11px;color:var(--text-muted);">' + C.escapeHtml(g.observaciones) + '</div>' : ''}</td>
          <td>${anulado ? '<span class="badge badge-red">Anulado</span>' : '<span class="badge badge-green">Activo</span>'}</td>
          <td>${anulado ? '' : `<button class="btn btn-sm" data-void-gasto="${C.escapeHtml(g.id)}">Anular</button>`}</td>
        </tr>`;
    }).join('');
  }

  async function saveGasto() {
    const payload = {
      fecha: $('gFecha').value || C.toISODate(new Date()),
      categoria: $('gCategoria').value,
      descripcion: $('gDescripcion').value.trim(),
      monto: Number($('gMonto').value || 0),
      medio_pago: $('gMedio').value,
      comprobante: $('gComprobante').value.trim(),
      observaciones: $('gNota').value.trim(),
      afecta_caja: $('gAfectaCaja').value,
    };
    if (!(payload.monto > 0)) { toast('Ingresá un monto mayor a 0.', 'error'); return; }
    $('saveGastoBtn').disabled = true;
    try {
      await Api.createGasto(payload);
      closeModal('newGastoModal');
      ['gDescripcion','gMonto','gComprobante','gNota'].forEach((id) => ($(id).value = ''));
      $('gAfectaCaja').value = 'SI';
      await refresh('Gasto registrado.');
    } catch (err) {
      toast(err.message || 'No se pudo guardar el gasto.', 'error');
    } finally {
      $('saveGastoBtn').disabled = false;
    }
  }

  async function voidGasto(id) {
    if (!confirm('¿Anular este gasto?')) return;
    try {
      await Api.voidGasto(id);
      await refresh('Gasto anulado.');
    } catch (err) {
      toast(err.message || 'No se pudo anular el gasto.', 'error');
    }
  }

  /* ================= CAJA ================= */
  function renderCaja() {
    const day = C.summarizeDay({ sales: state.sales, details: state.details, gastos: state.gastos, date: state.cajaDate });
    const method = state.cajaMethod;
    const visibleList = method === 'ALL' ? day.list : day.list.filter((t) => t.pago === method);
    const visibleTotal = visibleList.reduce((s, t) => s + Number(t.total || 0), 0);

    $('cajaTotal').textContent = C.formatMoney(day.total);
    $('cajaTickets').textContent = day.tickets + (day.tickets === 1 ? ' ticket' : ' tickets');
    $('cajaEfectivo').textContent = C.formatMoney(day.byMethod.Efectivo);
    $('cajaMp').textContent = C.formatMoney(day.byMethod.MercadoPago);
    $('cajaMargen').textContent = C.formatMoney(day.margin);
    $('cajaOtros').textContent = `Transf. ${C.formatMoney(day.byMethod.Transferencia)} · Tarjeta ${C.formatMoney(day.byMethod.Tarjeta)}`;

    const efContado = Number($('cajaEfectivoContado').value || 0);
    const mpContado = Number($('cajaMpContado').value || 0);
    const cierre = C.cierreTotals(day, { efectivoContado: efContado, mpContado });
    paintDiff('cajaDifEfectivo', cierre.efectivoDiferencia);
    paintDiff('cajaDifMp', cierre.mpDiferencia);

    // Mostrar impacto de gastos en caja
    const info = $('cajaGastosInfo');
    if (info) {
      info.innerHTML = `Gastos que afectan caja: <strong>${C.formatMoney(day.gastosAfectanCaja)}</strong> · A cuenta: <strong>${C.formatMoney(day.gastosNoAfectanCaja)}</strong> · <strong>Neto: ${C.formatMoney(cierre.neto)}</strong>`;
    }

    $('cajaTicketsTable').innerHTML = visibleList.length ? visibleList.map((t) => `
      <tr class="${t.estado === 'Anulado' ? 'row-muted' : ''}">
        <td>${C.escapeHtml(t.hora || '')}</td>
        <td style="font-weight:600;">${C.escapeHtml(t.ticket)}</td>
        <td>${C.escapeHtml(t.pago || '')}</td>
        <td style="font-weight:600;">${C.formatMoney(t.total)}</td>
        <td>${statusBadge('Completado')}</td>
      </tr>`).join('') : '<tr><td colspan="5" class="empty-state">No hay tickets para este filtro.</td></tr>';

    // Hint de cierre existente
    const existing = state.cierres.find((c) => c.fecha === state.cajaDate);
    $('cierreWarn').textContent = existing
      ? 'Ya hay un cierre guardado para esta fecha (' + existing.hora + '). Si guardás otro, quedará como un registro más.'
      : '';

    renderCierresHistory();
    // Mantener filtro visual (solo afecta lista)
    $('cajaTotal').title = method === 'ALL' ? '' : 'Filtro activo: mostrando ' + C.formatMoney(visibleTotal) + ' en ' + method;
  }

  function paintDiff(id, value) {
    const el = $(id);
    const n = Number(value || 0);
    el.textContent = (n > 0 ? '+' : '') + C.formatMoney(n).replace('$-', '-$');
    el.className = 'diff-box' + (n > 0 ? ' pos' : n < 0 ? ' neg' : '');
  }

  async function saveCierre() {
    const day = C.summarizeDay({ sales: state.sales, details: state.details, gastos: state.gastos, date: state.cajaDate });
    const payload = {
      fecha: state.cajaDate,
      efectivoContado: Number($('cajaEfectivoContado').value || 0),
      mpContado: Number($('cajaMpContado').value || 0),
      observaciones: $('cajaObs').value.trim(),
      ...C.cierreTotals(day, {
        efectivoContado: Number($('cajaEfectivoContado').value || 0),
        mpContado: Number($('cajaMpContado').value || 0),
      }),
    };
    const existing = state.cierres.find((c) => c.fecha === state.cajaDate);
    if (existing && !confirm('Ya existe un cierre para ' + state.cajaDate + '. ¿Guardar otro registro igual?')) return;

    $('saveCierreBtn').disabled = true;
    try {
      await Api.saveCierre(payload);
      $('cajaObs').value = '';
      await refresh('Cierre de caja guardado.');
    } catch (err) {
      toast(err.message || 'No se pudo guardar el cierre.', 'error');
    } finally {
      $('saveCierreBtn').disabled = false;
    }
  }

  function renderCierresHistory() {
    const el = $('cierresTableBody');
    if (!state.cierres.length) {
      el.innerHTML = '<tr><td colspan="9" class="empty-state">Todavía no hay cierres guardados.</td></tr>';
      return;
    }
    el.innerHTML = state.cierres.slice(0, 30).map((c) => `
      <tr>
        <td style="font-weight:600;">${C.escapeHtml(c.fecha || '')}</td>
        <td>${C.escapeHtml(c.hora || '')}</td>
        <td>${c.tickets || 0}</td>
        <td style="font-weight:600;">${C.formatMoney(c.total)}</td>
        <td>${C.formatMoney(c.efectivo_contado)}</td>
        <td style="color:${Number(c.efectivo_diferencia) < 0 ? 'var(--accent-red)' : Number(c.efectivo_diferencia) > 0 ? 'var(--accent-green)' : 'inherit'}; font-weight:600;">${C.formatMoney(c.efectivo_diferencia)}</td>
        <td>${C.formatMoney(c.mp_contado)}</td>
        <td style="color:${Number(c.mp_diferencia) < 0 ? 'var(--accent-red)' : Number(c.mp_diferencia) > 0 ? 'var(--accent-green)' : 'inherit'}; font-weight:600;">${C.formatMoney(c.mp_diferencia)}</td>
        <td style="color:var(--text-secondary); max-width:220px;">${C.escapeHtml(c.observaciones || '')}</td>
      </tr>`).join('');
  }
  /* ================= EXPORT / MODALS / EVENTS ================= */
  function downloadCSV(filename, rows) {
    const csv = rows.map((r) => r.map(C.csvCell).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportSummary() {
    const rows = [['Ticket', 'Fecha', 'Hora', 'Cliente', 'Pago', 'Total', 'Costo', 'Margen', 'Estado']];
    state.sales.forEach((t) => rows.push([t.ticket, t.fecha, t.hora, t.cliente, t.pago, t.total, t.costo_total, Number(t.total||0)-Number(t.costo_total||0), t.estado]));
    downloadCSV('resumen_ventas_demo.csv', rows);
  }

  function exportTickets() {
    const rows = [['Ticket', 'Fecha', 'Hora', 'Cliente', 'Pago', 'Total', 'Estado']];
    state.sales.forEach((t) => rows.push([t.ticket, t.fecha, t.hora, t.cliente, t.pago, t.total, t.estado]));
    downloadCSV('tickets_demo.csv', rows);
  }

  function exportCierres() {
    const rows = [['Fecha','Hora','Usuario','Tickets','Total','Margen','Efectivo esperado','Efectivo contado','Dif. efectivo','MP esperado','MP contado','Dif. MP','Transferencia','Tarjeta','Observaciones']];
    state.cierres.forEach((c) => rows.push([c.fecha,c.hora,c.usuario,c.tickets,c.total,c.margen,c.efectivo_esperado,c.efectivo_contado,c.efectivo_diferencia,c.mp_esperado,c.mp_contado,c.mp_diferencia,c.transferencia,c.tarjeta,c.observaciones]));
    downloadCSV('cierres_caja_demo.csv', rows);
  }

  function openModal(id) { $(id).classList.add('open'); }
  function closeModal(id) { $(id).classList.remove('open'); }

  function bindEvents() {
    $('loginForm').addEventListener('submit', handleLogin);
    $('logoutBtn').addEventListener('click', handleLogout);
    const resetBtn = $('resetDemoBtn');
    if (resetBtn) resetBtn.addEventListener('click', () => {
      if (!confirm('?Restablecer la demo? Se van a borrar los datos de ejemplo de este navegador y volver al estado inicial.')) return;
      if (window.MockStore && typeof window.MockStore.reset === 'function') window.MockStore.reset();
      ['buffet_session', 'buffet_demo_session', 'crm_demo_session', 'crm_demo_state_v1'].forEach((k) => localStorage.removeItem(k));
      location.reload();
    });
    $('changePassBtn').addEventListener('click', () => {
      ['cpCurrent', 'cpNew', 'cpRepeat'].forEach((id) => { $(id).value = ''; });
      openModal('changePassModal');
      $('cpCurrent').focus();
    });
    $('savePassBtn').addEventListener('click', handleChangePassword);
    $('quickOrderBtn').addEventListener('click', () => switchView('pedidos'));

    $$('#sidebarNav .nav-item').forEach((item) => item.addEventListener('click', () => switchView(item.dataset.view)));
    $$('[data-go]').forEach((btn) => btn.addEventListener('click', () => switchView(btn.dataset.go)));

    $('globalSearch').addEventListener('input', (e) => {
      state.search = e.target.value.trim();
      renderCatalog();
      renderStockTable();
      renderTicketsTable();
    });
    $('catalogSearch').addEventListener('input', renderCatalog);

    $('clearCartBtn').addEventListener('click', () => { state.cart = []; renderCart(); });
    $('submitOrderBtn').addEventListener('click', submitOrder);

    $('orderCatalogGrid').addEventListener('click', (e) => {
      const add = e.target.closest('[data-add]');
      if (add) addToCart(add.dataset.add);
    });
    $('orderCartList').addEventListener('click', (e) => {
      const dec = e.target.closest('[data-cart-dec]');
      const inc = e.target.closest('[data-cart-inc]');
      if (dec) changeCartQty(dec.dataset.cartDec, -1);
      if (inc) changeCartQty(inc.dataset.cartInc, 1);
    });

    $('btnFilterLowStock').addEventListener('click', () => {
      state.stockOnlyLow = !state.stockOnlyLow;
      $('btnFilterLowStock').classList.toggle('btn-primary', state.stockOnlyLow);
      renderStockTable();
    });
    $('stockTableBody').addEventListener('click', (e) => {
      const dec = e.target.closest('[data-stock-dec]');
      const inc = e.target.closest('[data-stock-inc]');
      if (dec) adjustStock(dec.dataset.stockDec, -1);
      if (inc) adjustStock(inc.dataset.stockInc, 1);
    });
    $('btnNewProduct').addEventListener('click', () => {
      const dl = $('categoryList');
      const cats = [...new Set(state.products.map((p) => p.categoria).filter(Boolean))];
      dl.innerHTML = cats.map((c) => `<option value="${C.escapeHtml(c)}"></option>`).join('');
      openModal('newProductModal');
    });
    $('saveProductBtn').addEventListener('click', saveNewProduct);

    $('ticketsPaymentFilter').addEventListener('change', (e) => { state.ticketsPayment = e.target.value; renderTicketsTable(); });
    $('ticketsTableBody').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ticket]');
      if (btn) openTicket(btn.dataset.ticket);
    });

    $('cajaDate').addEventListener('change', (e) => { state.cajaDate = e.target.value; renderCaja(); });
    $('cajaMethodFilter').addEventListener('change', (e) => { state.cajaMethod = e.target.value; renderCaja(); });
    $('cajaEfectivoContado').addEventListener('input', renderCaja);
    $('cajaMpContado').addEventListener('input', renderCaja);
    $('saveCierreBtn').addEventListener('click', saveCierre);

    $('btnNewGasto').addEventListener('click', () => { $('gFecha').value = state.gastoDate || C.toISODate(new Date()); openModal('newGastoModal'); });
    $('saveGastoBtn').addEventListener('click', saveGasto);
    $('gastoFilterDate').addEventListener('change', (e) => { state.gastoDate = e.target.value; renderGastos(); });
    $('gastoFilterCategoria').addEventListener('change', (e) => { state.gastoCategoria = e.target.value; renderGastos(); });
    $('gastosTableBody').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-void-gasto]');
      if (btn) voidGasto(btn.dataset.voidGasto);
    });

    $('exportSummaryBtn').addEventListener('click', exportSummary);
    $('exportTicketsBtn').addEventListener('click', exportTickets);
    $('exportCierresBtn').addEventListener('click', exportCierres);

    $$('[data-close]').forEach((btn) => btn.addEventListener('click', () => closeModal(btn.dataset.close)));
    $$('.modal-backdrop').forEach((modal) => {
      modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('open'); });
    });

    $('lowStockList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-restock]');
      if (btn) adjustStock(btn.dataset.restock, 10);
    });

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && state.user) refresh();
    });
  }

  async function boot() {
    bindEvents();
    $('cajaDate').value = state.cajaDate;
    $('gastoFilterDate').value = state.gastoDate;
    const session = Api.loadSession();
    if (session) {
      state.user = session.user;
      showApp();
      await refresh();
      startPolling();
    } else {
      showLogin('');
    }
  }

  boot();
})();
