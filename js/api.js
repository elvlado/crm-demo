// Cliente de datos. Usa Google Apps Script si hay apiUrl; si no, usa el mock local.
(function (root, factory) {
  const api = factory(root.APP_CONFIG, root.MockStore);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Api = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (config, mock) {
  const SESSION_KEY = 'buffet_session';
  let token = null;

  function isDemo() {
    if (config && config.demoMode) return true;
    if (typeof location !== 'undefined') {
      const params = new URLSearchParams(location.search);
      if (params.get('demo') === '1') return true;
    }
    return !(config && config.apiUrl);
  }

  function loadSession() {
    try {
      const raw = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      if (!raw || raw.exp < Date.now()) return null;
      token = raw.token;
      return raw;
    } catch (_) {
      return null;
    }
  }

  function saveSession(data) {
    token = data.token;
    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ token: data.token, user: data.user, exp: Date.now() + 6 * 3600 * 1000 })
    );
  }

  function clearSession() {
    token = null;
    localStorage.removeItem(SESSION_KEY);
  }

  async function request(action, payload) {
    if (isDemo()) return requestMock(action, payload);

    const body = JSON.stringify({ action, token, payload: payload || {} });
    const res = await fetch(config.apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body,
    });
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (_) {
      throw new Error('Respuesta inválida del servidor.');
    }
    if (!data.ok) {
      const err = new Error(data.error || 'Error del servidor.');
      err.code = data.code;
      throw err;
    }
    return data;
  }

  async function requestMock(action, payload) {
    // Simula latencia mínima para que la UI se comporte igual.
    await new Promise((resolve) => setTimeout(resolve, 80));
    let data;
    switch (action) {
      case 'login':
        data = mock.login(payload.user, payload.pass);
        break;
      case 'bootstrap':
        data = mock.bootstrap(token);
        break;
      case 'sale':
        data = mock.createSale(token, payload);
        break;
      case 'void':
        data = mock.voidSale(token, payload.ticket);
        break;
      case 'stock':
        data = mock.adjustStock(token, payload.codigo, payload.delta);
        break;
      case 'product':
        data = mock.createProduct(token, payload);
        break;
      case 'cierre':
        data = mock.saveCierre(token, payload);
        break;
      case 'gasto':
        data = mock.createGasto(token, payload);
        break;
      case 'void_gasto':
        data = mock.voidGasto(token, payload.id);
        break;
      case 'change_password':
        data = mock.changePassword(token, payload);
        break;
      default:
        data = { ok: false, error: 'Acción no soportada: ' + action };
    }
    if (!data.ok) {
      const err = new Error(data.error || 'Error.');
      err.code = data.code;
      throw err;
    }
    return data;
  }

  return {
    isDemo,
    loadSession,
    session() {
      return loadSession();
    },
    async login(user, pass) {
      if (isDemo()) {
        const data = await requestMock('login', { user, pass });
        saveSession(data);
        return data;
      }
      const data = await request('login', { user, pass });
      saveSession(data);
      return data;
    },
    logout() {
      clearSession();
      if (isDemo() && mock.logout) mock.logout();
    },
    bootstrap() {
      return request('bootstrap', {});
    },
    createSale(payload) {
      return request('sale', payload);
    },
    voidSale(ticket) {
      return request('void', { ticket });
    },
    adjustStock(codigo, delta) {
      return request('stock', { codigo, delta });
    },
    createProduct(payload) {
      return request('product', payload);
    },
    saveCierre(payload) {
      return request('cierre', payload);
    },
    createGasto(payload) {
      return request('gasto', payload);
    },
    voidGasto(id) {
      return request('void_gasto', { id });
    },
    changePassword(payload) {
      return request('change_password', payload);
    },
  };
});