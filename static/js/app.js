(() => {
  const STATIC_VERSION = '20251117-3';
  const $ = (id) => document.getElementById(id);
  const info = (...args) => console.info('[HDLS]', ...args);

  // simple input sanitization
  const sanitizeValue = (v, maxLen = 200) => (typeof v === 'string' ? v.trim().slice(0, maxLen) : v);
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch] || ch));

  // toast helpers
  function ensureToastRoot() {
    let root = document.querySelector('.toast-container');
    if (!root) {
      root = document.createElement('div');
      root.className = 'toast-container';
      document.body.appendChild(root);
    }
    return root;
  }
  function showToast(message, type = 'info', timeoutMs = 2400) {
    const root = ensureToastRoot();
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.textContent = message;
    root.appendChild(el);
    setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, timeoutMs);
  }
  function extractErrorMessage(e, fallback = '操作失败 / Operation failed') {
    if (!e) return fallback;
    const detail = typeof e === 'string'
      ? e
      : (e?.data?.detail || e?.data?.message || e?.message || '');
    if (detail && typeof detail === 'string') {
      return `操作失败：${detail} / Operation failed: ${detail}`;
    }
    if (e.status) {
      return `操作失败，状态码 ${e.status} / Operation failed with status ${e.status}`;
    }
    return fallback;
  }

  function getCookie(name) {
    const value = `; ${document.cookie}`;
    const parts = value.split(`; ${name}=`);
    if (parts.length === 2) return parts.pop().split(';').shift();
    return '';
  }

  async function apiFetch(path, opts = {}) {
    const method = (opts.method || 'GET').toUpperCase();
    const headers = opts.headers || {};
    const isWrite = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);

    if (isWrite) {
      headers['X-CSRFToken'] = getCookie('csrftoken');
      if (!('Content-Type' in headers)) headers['Content-Type'] = 'application/json';
    }
    headers['Accept'] = headers['Accept'] || 'application/json';
    const init = {
      method,
      credentials: 'include',
      headers,
    };
    if (opts.body) {
      init.body = typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body);
    }
    const res = await fetch(path, init);
    const text = await res.text();
    let json;
    try { json = text ? JSON.parse(text) : {}; } catch { json = { raw: text }; }
    if (!res.ok) throw { status: res.status, data: json };
    return json;
  }

  async function fetchJson(url, options = {}) {
    const init = Object.assign({
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    }, options);
    const res = await fetch(url, init);
    const text = await res.text();
    let json;
    try { json = text ? JSON.parse(text) : {}; } catch { json = { raw: text }; }
    if (!res.ok) throw { status: res.status, data: json };
    return json;
  }

  async function fetchAllRecords(endpoint) {
    let url = endpoint;
    let first = true;
    const results = [];
    while (url) {
      const data = first ? await apiFetch(url) : await fetchJson(url);
      const chunk = Array.isArray(data) ? data : data?.results || [];
      results.push(...chunk);
      if (Array.isArray(data) || !data?.next) break;
      url = data.next;
      first = false;
      if (results.length > 5000) break;
    }
    return results;
  }

  const cache = {
    drugs: null,
    categories: null,
    suppliers: null,
  };
  const searchCache = {
    patient: new Map(),
    doctor: new Map(),
    drug: new Map(),
    supplier: new Map(),
  };
  const clearSearchCache = (type) => {
    if (!type) {
      Object.values(searchCache).forEach((map) => map.clear());
      return;
    }
    if (searchCache[type]) searchCache[type].clear();
  };

  const state = {
    home: {
      loading: false,
      data: [],
      filtered: [],
      page: 1,
      pageSize: 10,
      search: '',
      prescription: 'all',
      category: 'all',
      categories: [],
    },
    prescriptions: {
      loading: false,
      data: [],
      filtered: [],
      page: 1,
      pageSize: 10,
      search: '',
      status: 'all',
      selected: null,
      permissions: {
        canCreate: false,
        canEdit: false,
        canDelete: false,
        canDispense: false,
        canCancel: false,
        doctorUserId: null,
        isPatient: false,
      },
    },
    inventory: {
      loading: false,
      data: [],
      filtered: [],
      page: 1,
      pageSize: 10,
      search: '',
      status: 'all',
      suppliers: new Map(),
      drugMap: new Map(),
    },
    users: {
      loading: false,
      data: [],
      filtered: [],
      groups: [],
      page: 1,
      pageSize: 10,
      search: '',
      status: 'all',
      selected: null,
    },
    patients: {
      loading: false,
      data: [],
      filtered: [],
      page: 1,
      pageSize: 10,
      search: '',
      selected: null,
      canReset: false,
    },
    profile: {
      loading: false,
      saving: false,
      patient: null,
    },
  };

  const numberFormatter = new Intl.NumberFormat('zh-CN');
  const dateFormatter = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' });
  const formatNumber = (value) => numberFormatter.format(value ?? 0);
  const formatDate = (value) => (value ? dateFormatter.format(new Date(value)) : '—');
  const formatDrugType = (isRx) => (isRx ? '处方药 / Prescription' : '非处方药 / Non-prescription');

  function debounce(fn, wait = 250) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), wait);
    };
  }

  const normalizeList = (payload) => (Array.isArray(payload) ? payload : payload?.results || []);

  async function getDrugs(force = false) {
    if (!cache.drugs || force) {
      cache.drugs = await fetchAllRecords('/api/catalog/drugs/');
    }
    return cache.drugs;
  }

  async function getDrugMap(force = false) {
    const drugs = await getDrugs(force);
    return new Map(drugs.map((d) => [d.id, d]));
  }

  async function getCategories(force = false) {
    if (!cache.categories || force) {
      cache.categories = await fetchAllRecords('/api/catalog/categories/');
    }
    return cache.categories;
  }

  async function getSuppliers(force = false) {
    if (!cache.suppliers || force) {
      cache.suppliers = await fetchAllRecords('/api/inventory/suppliers/');
    }
    return cache.suppliers;
  }

  async function fetchListSafe(url) {
    try {
      const data = await fetchJson(url);
      if (Array.isArray(data)) return data;
      if (data?.results) return data.results;
      return Array.isArray(data?.data) ? data.data : [];
    } catch (e) {
      if (e?.status && [401, 403, 404].includes(e.status)) return [];
      throw e;
    }
  }

  async function searchPatients(query = '') {
    const key = (query || '').toLowerCase();
    if (searchCache.patient.has(key)) return searchCache.patient.get(key);
    const url = `/api/prescriptions/patients/${key ? `?search=${encodeURIComponent(key)}` : ''}`;
    const list = await fetchListSafe(url);
    const mapped = list.slice(0, 12).map((item) => ({
      value: item.id,
      label: `${item.full_name || '—'} (${item.patient_number || item.id})`,
      description: [item.phone, item.email].filter(Boolean).join(' / '),
      raw: item,
    }));
    searchCache.patient.set(key, mapped);
    return mapped;
  }

  async function searchDoctors(query = '') {
    const key = (query || '').toLowerCase();
    if (searchCache.doctor.has(key)) return searchCache.doctor.get(key);
    const url = `/api/prescriptions/doctors/${key ? `?search=${encodeURIComponent(key)}` : ''}`;
    const list = await fetchListSafe(url);
    const mapped = list.slice(0, 12).map((item) => ({
      value: item.id,
      label: `${item.full_name || '—'} (${item.doctor_number || item.id})`,
      description: [item.department, item.specialization].filter(Boolean).join(' · '),
      raw: item,
    }));
    searchCache.doctor.set(key, mapped);
    return mapped;
  }

  async function searchDrugs(query = '') {
    const key = (query || '').toLowerCase();
    if (searchCache.drug.has(key)) return searchCache.drug.get(key);
    const url = `/api/catalog/drugs/${key ? `?search=${encodeURIComponent(key)}` : ''}`;
    const list = await fetchListSafe(url);
    const mapped = list.slice(0, 15).map((item) => ({
      value: item.id,
      label: `${item.drug_name || '—'} (${item.drug_code || item.id})`,
      description: [item.generic_name, item.manufacturer].filter(Boolean).join(' · '),
      raw: item,
    }));
    searchCache.drug.set(key, mapped);
    return mapped;
  }

  async function searchSuppliers(query = '') {
    const key = (query || '').toLowerCase();
    if (searchCache.supplier.has(key)) return searchCache.supplier.get(key);
    const url = `/api/inventory/suppliers/${key ? `?search=${encodeURIComponent(key)}` : ''}`;
    const list = await fetchListSafe(url);
    const mapped = list.slice(0, 12).map((item) => ({
      value: item.id,
      label: `${item.supplier_name || '—'} (${item.supplier_code || item.id})`,
      description: [item.contact_person, item.phone, item.email].filter(Boolean).join(' / '),
      raw: item,
    }));
    searchCache.supplier.set(key, mapped);
    return mapped;
  }

  function setupAutocomplete({
    inputId,
    panelId,
    hintId,
    fetchItems,
    emptyText = '无匹配结果 / No matches',
    onSelect,
  }) {
    const input = $(inputId);
    const panel = $(panelId);
    if (!input || !panel) return null;
    if (input.__autocomplete) return input.__autocomplete;
    const hint = hintId ? $(hintId) : null;
    const container = input.closest('.input-wrapper') || input.parentElement;
    const state = {
      open: false,
      loading: false,
      items: [],
      query: '',
    };

    const updateHint = (label) => {
      if (!hint) return;
      if (label) {
        hint.textContent = `已选择 / Selected: ${label}`;
        hint.classList.remove('hidden');
      } else {
        hint.textContent = '';
        hint.classList.add('hidden');
      }
    };

    const render = () => {
      if (!state.open) {
        panel.classList.add('hidden');
        return;
      }
      if (state.loading) {
        panel.innerHTML = '<div class="autocomplete-item muted">加载中… / Loading…</div>';
        panel.classList.remove('hidden');
        return;
      }
      if (!state.items.length) {
        panel.innerHTML = `<div class="autocomplete-item muted">${emptyText}</div>`;
        panel.classList.remove('hidden');
        return;
      }
      panel.innerHTML = state.items.map((item, idx) => {
        const desc = item.description ? `<div class="autocomplete-item-desc">${escapeHtml(item.description)}</div>` : '';
        return `<div class="autocomplete-item" data-index="${idx}">
          <div class="autocomplete-item-title">${escapeHtml(item.label)}</div>
          ${desc}
        </div>`;
      }).join('');
      panel.classList.remove('hidden');
    };

    const performFetch = async (query, { autoOpen = true } = {}) => {
      state.loading = true;
      state.query = query;
      if (autoOpen) {
        state.open = true;
        render();
      }
      try {
        const items = await fetchItems(query);
        state.items = Array.isArray(items) ? items : [];
      } catch (err) {
        console.error('Autocomplete fetch failed', err);
        state.items = [];
      } finally {
        state.loading = false;
        if (state.open) render();
      }
    };
    const debouncedFetch = debounce((value) => performFetch(value, { autoOpen: true }), 220);

    const isReadOnly = input.hasAttribute('readonly');
    if (!isReadOnly) {
      input.addEventListener('focus', () => {
        performFetch(sanitizeValue(input.value || '').toString(), { autoOpen: true });
      });
      input.addEventListener('input', (ev) => {
        const value = sanitizeValue(ev.target.value || '').toString();
        state.open = true;
        state.items = [];
        state.loading = true;
        updateHint('');
        input.dataset.value = '';
        input.dataset.label = '';
        input.title = '';
        debouncedFetch(value);
      });
      input.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape') {
          state.open = false;
          render();
          input.blur();
        }
      });
    }

    panel.addEventListener('click', (ev) => {
      const option = ev.target.closest('.autocomplete-item');
      if (!option || option.classList.contains('muted')) return;
      const index = Number(option.dataset.index);
      const item = Number.isInteger(index) ? state.items[index] : null;
      if (!item) return;
      input.value = item.label || '';
      input.dataset.value = item.value ?? '';
      input.dataset.label = item.label || '';
      input.title = item.label || '';
      updateHint(item.label || '');
      state.open = false;
      render();
      if (onSelect) onSelect(item);
    });

    document.addEventListener('click', (ev) => {
      if (!container.contains(ev.target) && state.open) {
        state.open = false;
        render();
      }
    });

    const api = {
      refresh(query = '') {
        performFetch(query, { autoOpen: false });
      },
      setValue(value, label) {
        input.value = label || '';
        input.dataset.value = value ?? '';
        input.dataset.label = label || '';
        input.title = label || '';
        updateHint(label || '');
        state.open = false;
        render();
      },
      getSelected() {
        return {
          value: input.value,
          label: input.dataset.label || '',
        };
      },
    };
    input.__autocomplete = api;
    return api;
  }

  async function getMyDoctorProfile(force = false) {
    if (!force && profileCache.doctor !== null) return profileCache.doctor;
    try {
      const data = await apiFetch('/api/prescriptions/doctors/mine/');
      profileCache.doctor = data && Object.keys(data).length ? data : null;
    } catch (e) {
      if (e.status && [204, 403, 404].includes(e.status)) {
        profileCache.doctor = null;
      } else {
        throw e;
      }
    }
    return profileCache.doctor;
  }

  async function getMyPatientProfile(force = false) {
    if (!force && profileCache.patient !== null) return profileCache.patient;
    try {
      const data = await apiFetch('/api/prescriptions/patients/mine/');
      profileCache.patient = data && Object.keys(data).length ? data : null;
    } catch (e) {
      if (e.status && [204, 403, 404].includes(e.status)) {
        profileCache.patient = null;
      } else {
        throw e;
      }
    }
    return profileCache.patient;
  }

  const statusLabels = {
    active: '在库 / Active',
    expired: '已过期 / Expired',
    recalled: '召回 / Recalled',
    damaged: '损坏 / Damaged',
  };
  const userStatusLabel = (isActive) => (isActive ? '启用 / Active' : '停用 / Inactive');
  const prescriptionStatusLabels = {
    pending: '待处理 / Pending',
    partially_filled: '部分发药 / Partially Filled',
    filled: '已完成 / Filled',
    cancelled: '已取消 / Cancelled',
  };

  // Router & RBAC
  let currentUser = null;
  const routeConfig = {
    login: { auth: 'guest' },
    register: { auth: 'guest' },
    home: { auth: 'user', roles: ['Admin', 'Doctor', 'Pharmacist'] },
    catalog: { auth: 'user', roles: ['Admin', 'Pharmacist'] },
    inventory: { auth: 'user', roles: ['Admin', 'Pharmacist'] },
    prescriptions: { auth: 'user', roles: ['Admin', 'Doctor', 'Pharmacist', 'Patient'] },
    patients: { auth: 'user', roles: ['Admin', 'Doctor'] },
    profile: { auth: 'user', roles: ['Patient'] },
    users: { auth: 'user', roles: ['Admin'] },
    '403': { auth: 'any' },
  };
  const navMenuConfig = [
    { route: 'home', label: '首页 / Home', roles: ['Admin', 'Doctor', 'Pharmacist'] },
    { route: 'catalog', label: '目录 / Catalog（Admin/Pharmacist）', roles: ['Admin', 'Pharmacist'] },
    { route: 'inventory', label: '库存 / Inventory（Admin/Pharmacist）', roles: ['Admin', 'Pharmacist'] },
    { route: 'prescriptions', label: '处方 / Prescriptions（Admin/Doctor/Pharmacist/Patient）', roles: ['Admin', 'Doctor', 'Pharmacist', 'Patient'] },
    { route: 'profile', label: '个人资料 / Profile（Patient）', roles: ['Patient'] },
    { route: 'patients', label: '患者 / Patients（Admin/Doctor）', roles: ['Admin', 'Doctor'] },
    { route: 'users', label: '用户 / Users（Admin）', roles: ['Admin'] },
  ];
  const profileCache = {
    doctor: null,
    patient: null,
  };

  function applyRoleVisibility(root, groups) {
    if (!root) return;
    const allowed = new Set(groups || []);
    root.querySelectorAll('[data-role]').forEach((node) => {
      const roles = (node.dataset.role || '')
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean);
      if (!roles.length || roles.some((role) => allowed.has(role))) {
        node.classList.remove('hidden');
      } else {
        node.classList.add('hidden');
      }
    });
  }
  const getGroups = () => (currentUser?.groups || []);
  const hasRole = (roles) => roles.some((r) => getGroups().includes(r));
  const normalizeRoute = (hash) => {
    if (!hash || hash === '#') return '';
    return hash.replace(/^#\/?/, '').split('?')[0];
  };
  const defaultRouteFor = (groups) => {
    if (groups.includes('Admin') || groups.includes('Pharmacist')) return 'catalog';
    if (groups.includes('Doctor')) return 'prescriptions';
    if (groups.includes('Patient')) return 'profile';
    return 'home';
  };
  function showOnly(_selectorToShow, opts = { showNav: true, showAuth: false }) {
    // 仅控制导航与认证可见性，页面内容由 renderPage 渲染到 #app
    if (opts.showNav) $('nav').classList.remove('hidden'); else $('nav').classList.add('hidden');
    const authSection = $('auth');
    if (opts.showAuth) {
      authSection?.classList.remove('hidden');
      if (authSection) authSection.style.display = '';
    } else {
      authSection?.classList.add('hidden');
      if (authSection) authSection.style.display = 'none';
    }
    const layout = $('app-layout');
    if (layout) {
      if (opts.showNav) layout.classList.remove('hidden'); else layout.classList.add('hidden');
    }
  }
  async function renderPage(name) {
    const container = $('app');
    container.innerHTML = '';
    try {
    const res = await fetch(`/static/pages/${name}.html?v=${STATIC_VERSION}`, { credentials: 'include', cache: 'no-store' });
      const html = await res.text();
      container.innerHTML = html;
      const init = pageInitializers[name];
      if (init) init();
    } catch (e) {
      container.innerHTML = '<p>加载页面失败 / Failed to load page.</p>';
    }
  }
  function generateTransaction(prefix = 'TX') {
    const now = new Date();
    const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
    const rand = Math.floor(Math.random() * 900 + 100);
    return `${prefix}-${stamp}-${rand}`;
  }

  async function ensureUserId() {
    if (!currentUser || !currentUser.id) {
      const infoData = await me({ requireAuth: true });
      if (!infoData) throw new Error('未登录 / Not signed in');
      currentUser = infoData;
    }
    return currentUser.id;
  }

  function populateHomeCategoryFilter(categories) {
    const select = $('drug-filter-category');
    if (!select) return;
    const currentValue = select.value;
    const options = ['<option value="all">全部分类 / All categories</option>'];
    categories.forEach((cat) => {
      const id = cat.id ?? cat.category_id ?? cat.categoryId;
      if (!id) return;
      const label = cat.category_name || cat.categoryName || cat.category_code || `ID ${id}`;
      options.push(`<option value="${id}">${label}</option>`);
    });
    select.innerHTML = options.join('');
    if (currentValue && Array.from(select.options).some((opt) => opt.value === currentValue)) {
      select.value = currentValue;
    } else {
      select.value = 'all';
    }
  }

  function applyHomeFilters() {
    const kw = state.home.search.trim().toLowerCase();
    let filtered = state.home.data.slice();
    if (state.home.prescription === 'rx') filtered = filtered.filter((item) => item.isPrescription);
    if (state.home.prescription === 'otc') filtered = filtered.filter((item) => !item.isPrescription);
    if (state.home.category !== 'all') filtered = filtered.filter((item) => String(item.categoryId) === state.home.category);
    if (kw) {
      filtered = filtered.filter((item) => [
        item.name,
        item.code,
        item.categoryName,
      ].some((field) => (field || '').toString().toLowerCase().includes(kw)));
    }
    state.home.filtered = filtered;
    const totalPages = Math.max(1, Math.ceil(filtered.length / state.home.pageSize));
    if (state.home.page > totalPages) state.home.page = totalPages;
    if (state.home.page < 1) state.home.page = 1;
    renderHomeTable();
    renderHomePagination();
  }

  function renderHomeTable() {
    const tbody = $('drug-table-body');
    if (!tbody) return;
    if (state.home.loading) {
      tbody.innerHTML = '<tr><td colspan="8">正在加载数据 / Loading data…</td></tr>';
      return;
    }
    if (!state.home.filtered.length) {
      tbody.innerHTML = '<tr><td colspan="8">暂无匹配数据 / No matching records</td></tr>';
      return;
    }
    const startIndex = (state.home.page - 1) * state.home.pageSize;
    const pageItems = state.home.filtered.slice(startIndex, startIndex + state.home.pageSize);
    const rows = pageItems.map((item) => (
      `<tr>
        <td>${item.id}</td>
        <td>${item.name || '—'}</td>
        <td>${item.code || '—'}</td>
        <td>${item.categoryName || '—'}</td>
        <td>${item.unit || '—'}</td>
        <td>${formatDrugType(item.isPrescription)}</td>
        <td>${formatNumber(item.totalStock)}</td>
        <td>${formatNumber(item.batches)}</td>
      </tr>`
    )).join('');
    tbody.innerHTML = rows;
  }

  function renderHomePagination() {
    const infoEl = $('drug-pagination-info');
    const prev = $('drug-prev');
    const next = $('drug-next');
    if (!infoEl || !prev || !next) return;
    const total = state.home.filtered.length;
    if (!total) {
      infoEl.textContent = '显示 0 条 / Showing 0 records';
      prev.disabled = true;
      next.disabled = true;
      return;
    }
    const start = (state.home.page - 1) * state.home.pageSize + 1;
    const end = Math.min(start + state.home.pageSize - 1, total);
    const totalPages = Math.max(1, Math.ceil(total / state.home.pageSize));
    infoEl.textContent = `显示 ${start}-${end} 条，共 ${total} 条 / Showing ${start}-${end} of ${total}`;
    prev.disabled = state.home.page <= 1;
    next.disabled = state.home.page >= totalPages;
  }

  async function loadHomeOverview(force = false) {
    const tbody = $('drug-table-body');
    if (!tbody) return;
    if (force) {
      cache.drugs = null;
      cache.categories = null;
    }
    state.home.loading = true;
    renderHomeTable();
    try {
      const [drugs, categories, inventory] = await Promise.all([
        getDrugs(force),
        getCategories(force),
        fetchAllRecords('/api/inventory/batches/'),
      ]);
      const stockMap = new Map();
      inventory.forEach((record) => {
        const id = record.drug;
        const entry = stockMap.get(id) || { total: 0, batches: 0 };
        entry.total += Number(record.quantity_in_stock || 0);
        entry.batches += 1;
        stockMap.set(id, entry);
      });
      state.home.data = drugs.map((drug) => {
        const stockInfo = stockMap.get(drug.id) || { total: 0, batches: 0 };
        return {
          id: drug.id,
          name: drug.drug_name || '',
          code: drug.drug_code || '',
          categoryId: drug.category?.id ?? drug.category ?? '',
          categoryName: drug.category?.category_name || '',
          unit: drug.unit || '',
          isPrescription: !!drug.is_prescription,
          totalStock: stockInfo.total,
          batches: stockInfo.batches,
        };
      });
      state.home.categories = categories;
      populateHomeCategoryFilter(categories);
      const categorySelect = $('drug-filter-category');
      if (categorySelect) state.home.category = categorySelect.value;
      const prescriptionSelect = $('drug-filter-prescription');
      if (prescriptionSelect) state.home.prescription = prescriptionSelect.value;
      state.home.page = 1;
      state.home.loading = false;
      applyHomeFilters();
    } catch (e) {
      state.home.loading = false;
      info('Load home overview failed', e);
      showToast(extractErrorMessage(e, '加载药品数据失败 / Failed to load drug data'), 'error');
    }
  }

  const getDrugLabel = (id) => {
    const drug = state.inventory.drugMap.get(id);
    if (!drug) return `ID ${id}`;
    const name = drug.drug_name || drug.name || `ID ${id}`;
    const code = drug.drug_code || drug.code;
    return code ? `${name} (${code})` : name;
  };

  const getSupplierName = (id) => state.inventory.suppliers.get(id) || `ID ${id}`;

  function applyInventoryFilters() {
    const kw = state.inventory.search.trim().toLowerCase();
    let filtered = state.inventory.data.slice();
    if (state.inventory.status !== 'all') filtered = filtered.filter((item) => item.status === state.inventory.status);
    if (kw) {
      filtered = filtered.filter((item) => {
        const drug = state.inventory.drugMap.get(item.drugId);
        const supplier = state.inventory.suppliers.get(item.supplierId) || '';
        return [
          item.batch,
          supplier,
          drug?.drug_name,
          drug?.drug_code,
        ].some((field) => (field || '').toString().toLowerCase().includes(kw));
      });
    }
    state.inventory.filtered = filtered;
    const totalPages = Math.max(1, Math.ceil(filtered.length / state.inventory.pageSize));
    if (state.inventory.page > totalPages) state.inventory.page = totalPages;
    if (state.inventory.page < 1) state.inventory.page = 1;
    renderInventoryTable();
    renderInventoryPagination();
  }

  function renderInventoryTable() {
    const tbody = $('inventory-table-body');
    if (!tbody) return;
    if (state.inventory.loading) {
      tbody.innerHTML = '<tr><td colspan="6">正在加载库存数据 / Loading inventory…</td></tr>';
      return;
    }
    if (!state.inventory.filtered.length) {
      tbody.innerHTML = '<tr><td colspan="6">暂无库存记录 / No inventory records</td></tr>';
      return;
    }
    const startIndex = (state.inventory.page - 1) * state.inventory.pageSize;
    const pageItems = state.inventory.filtered.slice(startIndex, startIndex + state.inventory.pageSize);
    const rows = pageItems.map((item) => {
      const statusLabel = statusLabels[item.status] || item.status;
      return `<tr>
        <td>${item.batch}</td>
        <td>${getDrugLabel(item.drugId)}</td>
        <td>${getSupplierName(item.supplierId)}</td>
        <td>${formatNumber(item.quantity)}</td>
        <td>${statusLabel}</td>
        <td>${formatDate(item.expiry)}</td>
      </tr>`;
    }).join('');
    tbody.innerHTML = rows;
  }

  function renderInventoryPagination() {
    const infoEl = $('inventory-pagination-info');
    const prev = $('inventory-prev');
    const next = $('inventory-next');
    if (!infoEl || !prev || !next) return;
    const total = state.inventory.filtered.length;
    if (!total) {
      infoEl.textContent = '显示 0 条 / Showing 0 records';
      prev.disabled = true;
      next.disabled = true;
      return;
    }
    const start = (state.inventory.page - 1) * state.inventory.pageSize + 1;
    const end = Math.min(start + state.inventory.pageSize - 1, total);
    const totalPages = Math.max(1, Math.ceil(total / state.inventory.pageSize));
    infoEl.textContent = `显示 ${start}-${end} 条，共 ${total} 条 / Showing ${start}-${end} of ${total}`;
    prev.disabled = state.inventory.page <= 1;
    next.disabled = state.inventory.page >= totalPages;
  }

  async function loadInventoryData(force = false) {
    const tbody = $('inventory-table-body');
    if (!tbody) return;
    if (force) {
      cache.suppliers = null;
      if (force === true) {
        // keep drugs cache unless explicitly cleared elsewhere
      }
    }
    state.inventory.loading = true;
    renderInventoryTable();
    try {
      const [batches, suppliersList, drugList] = await Promise.all([
        fetchAllRecords('/api/inventory/batches/'),
        getSuppliers(force),
        getDrugs(force),
      ]);
      const supplierMap = new Map();
      suppliersList.forEach((sup) => {
        supplierMap.set(sup.id, sup.supplier_name || sup.supplier_code || `ID ${sup.id}`);
      });
      const drugMap = new Map();
      drugList.forEach((drug) => {
        drugMap.set(drug.id, drug);
      });
      state.inventory.suppliers = supplierMap;
      state.inventory.drugMap = drugMap;
      state.inventory.data = batches.map((item) => ({
        id: item.id,
        batch: item.batch_number,
        drugId: item.drug,
        supplierId: item.supplier,
        quantity: Number(item.quantity_in_stock || 0),
        status: item.status || 'active',
        expiry: item.expiry_date,
      }));
      state.inventory.page = 1;
      state.inventory.loading = false;
      applyInventoryFilters();
    } catch (e) {
      state.inventory.loading = false;
      info('Load inventory failed', e);
      showToast(extractErrorMessage(e, '加载库存数据失败 / Failed to load inventory'), 'error');
    }
  }

  async function loadPrescriptionData(force = false) {
    const tbody = $('rx-table-body');
    if (!tbody) return;
    state.prescriptions.loading = true;
    renderPrescriptionTable();
    try {
      const prescriptions = await fetchAllRecords('/api/prescriptions/prescriptions/');
      state.prescriptions.data = prescriptions.map((p) => {
        const doctorPortal = p.doctor_portal_user ?? p.doctor?.portal_user ?? null;
        const patientPortal = p.patient_portal_user ?? p.patient?.portal_user ?? null;
        return {
          id: p.id,
          number: p.prescription_number,
          patient: p.patient?.full_name || p.patient?.patient_number || '—',
          patient_id: p.patient?.id || p.patient_id || null,
          patient_portal_user: patientPortal,
          doctor: p.doctor?.full_name || p.doctor?.doctor_number || '—',
          doctor_id: p.doctor?.id || p.doctor_id || null,
          doctor_portal_user: doctorPortal,
          status: p.status || 'pending',
          diagnosis: p.diagnosis || '',
          notes: p.notes || '',
          date: p.prescription_date,
          items: (p.items || []).map((item) => ({
            id: item.id,
            drug: item.drug?.drug_name || `ID ${item.drug?.id || ''}`,
            qty: item.quantity_prescribed,
            dispensed: item.quantity_dispensed,
            dosage: item.dosage_instructions,
          })),
        };
      });
      state.prescriptions.data.sort((a, b) => {
        const d1 = a.date ? new Date(a.date).getTime() : 0;
        const d2 = b.date ? new Date(b.date).getTime() : 0;
        return d2 - d1;
      });
      state.prescriptions.page = 1;
      state.prescriptions.selected = null;
      state.prescriptions.loading = false;
      applyPrescriptionFilters();
      populatePrescriptionForm(null);
    } catch (e) {
      state.prescriptions.loading = false;
      info('Load prescriptions failed', e);
      showToast(extractErrorMessage(e, '加载处方列表失败 / Failed to load prescriptions'), 'error');
    }
  }

  function applyPrescriptionFilters() {
    const kw = state.prescriptions.search.trim().toLowerCase();
    let filtered = state.prescriptions.data.slice();
    if (state.prescriptions.status !== 'all') filtered = filtered.filter((p) => p.status === state.prescriptions.status);
    if (kw) {
      filtered = filtered.filter((p) => [
        p.number,
        p.patient,
        p.doctor,
        p.diagnosis,
      ].some((field) => (field || '').toLowerCase().includes(kw)));
    }
    state.prescriptions.filtered = filtered;
    const totalPages = Math.max(1, Math.ceil(filtered.length / state.prescriptions.pageSize));
    if (state.prescriptions.page > totalPages) state.prescriptions.page = totalPages;
    if (state.prescriptions.page < 1) state.prescriptions.page = 1;
    renderPrescriptionTable();
    renderPrescriptionPagination();
  }

  function renderPrescriptionTable() {
    const tbody = $('rx-table-body');
    if (!tbody) return;
    if (state.prescriptions.loading) {
      tbody.innerHTML = '<tr><td colspan="6">正在加载处方数据 / Loading prescriptions…</td></tr>';
      return;
    }
    if (!state.prescriptions.filtered.length) {
      tbody.innerHTML = '<tr><td colspan="6">暂无处方记录 / No prescriptions found</td></tr>';
      return;
    }
    const perms = state.prescriptions.permissions || {};
    const startIndex = (state.prescriptions.page - 1) * state.prescriptions.pageSize;
    const pageItems = state.prescriptions.filtered.slice(startIndex, startIndex + state.prescriptions.pageSize);
    tbody.innerHTML = pageItems.map((p) => {
      const actions = [];
      const isFilled = p.status === 'filled';
      const isCancelled = p.status === 'cancelled';
      const isOwner = perms.doctorUserId && perms.doctorUserId === p.doctor_portal_user;
      if (perms.canEdit) {
        actions.push(`<button type="button" class="btn btn-link btn-sm" data-action="select-rx" data-rx-id="${p.id}">编辑 / Edit</button>`);
      }
      if (perms.canCancel && !isFilled && !isCancelled && (perms.canDelete || isOwner)) {
        actions.push(`<button type="button" class="btn btn-warning btn-sm" data-action="cancel-rx" data-rx-id="${p.id}">撤回 / Withdraw</button>`);
      }
      if (perms.canDelete) {
        actions.push(`<button type="button" class="btn btn-danger btn-sm" data-action="delete-rx" data-rx-id="${p.id}">删除 / Delete</button>`);
      }
      if (perms.canDispense && !isFilled && !isCancelled) {
        actions.push(`<button type="button" class="btn btn-primary btn-sm" data-action="dispense-rx" data-rx-id="${p.id}">发药 / Dispense</button>`);
      }
      const actionHtml = actions.length ? actions.join('') : '<span class="text-muted">无可用操作 / No actions</span>';
      return `
        <tr data-rx-id="${p.id}">
          <td>${p.number}</td>
          <td>${p.patient || '—'}</td>
          <td>${p.doctor || '—'}</td>
          <td>${prescriptionStatusLabels[p.status] || p.status}</td>
          <td>${formatDate(p.date)}</td>
          <td>${actionHtml}</td>
        </tr>
      `;
    }).join('');
  }

  function renderPrescriptionPagination() {
    const infoEl = $('rx-pagination-info');
    const prev = $('rx-prev');
    const next = $('rx-next');
    if (!infoEl || !prev || !next) return;
    const total = state.prescriptions.filtered.length;
    if (!total) {
      infoEl.textContent = '显示 0 条 / Showing 0 records';
      prev.disabled = true;
      next.disabled = true;
      return;
    }
    const start = (state.prescriptions.page - 1) * state.prescriptions.pageSize + 1;
    const end = Math.min(start + state.prescriptions.pageSize - 1, total);
    const totalPages = Math.max(1, Math.ceil(total / state.prescriptions.pageSize));
    infoEl.textContent = `显示 ${start}-${end} 条，共 ${total} 条 / Showing ${start}-${end} of ${total}`;
    prev.disabled = state.prescriptions.page <= 1;
    next.disabled = state.prescriptions.page >= totalPages;
  }

  function findPrescriptionById(id) {
    return state.prescriptions.data.find((p) => p.id === id) || null;
  }

  function populatePrescriptionForm(rx) {
    const hint = $('rx-form-hint');
    const numberField = $('rx-form-number');
    const patientField = $('rx-form-patient');
    const doctorField = $('rx-form-doctor');
    const statusField = $('rx-form-status');
    const diagnosisField = $('rx-form-diagnosis');
    const notesField = $('rx-form-notes');
    const itemsList = $('rx-form-items');
    if (!hint || !numberField || !patientField || !doctorField || !statusField || !diagnosisField || !notesField || !itemsList) return;
    if (!rx) {
      hint.textContent = '请选择一张处方进行编辑 / Select a prescription to edit';
      numberField.value = '';
      patientField.value = '';
      doctorField.value = '';
      statusField.value = 'pending';
      diagnosisField.value = '';
      notesField.value = '';
      itemsList.innerHTML = '<li>无处方明细 / No prescription items</li>';
      state.prescriptions.selected = null;
      return;
    }
    hint.textContent = `正在编辑处方：${rx.number} / Editing prescription ${rx.number}`;
    numberField.value = rx.number || '';
    patientField.value = rx.patient || '—';
    doctorField.value = rx.doctor || '—';
    statusField.value = rx.status || 'pending';
    diagnosisField.value = rx.diagnosis || '';
    notesField.value = rx.notes || '';
    if (rx.items && rx.items.length) {
      itemsList.innerHTML = rx.items.map((item) => `<li>${item.drug} × ${item.qty}（已发 ${item.dispensed || 0}）/ ${item.dosage || ''}</li>`).join('');
    } else {
      itemsList.innerHTML = '<li>无处方明细 / No prescription items</li>';
    }
    state.prescriptions.selected = rx.id;
  }

  async function saveSelectedPrescription() {
    const id = state.prescriptions.selected;
    if (!id) {
      showToast('请先选择一张处方 / Select a prescription first', 'error');
      return;
    }
    const status = $('rx-form-status')?.value || 'pending';
    const diagnosis = sanitizeValue($('rx-form-diagnosis').value);
    const notes = sanitizeValue($('rx-form-notes').value);
    try {
      await apiFetch(`/api/prescriptions/prescriptions/${id}/`, {
        method: 'PATCH',
        body: { status, diagnosis, notes },
      });
      showToast('处方信息已更新 / Prescription updated', 'success');
      await loadPrescriptionData(true);
    } catch (e) {
      info('Update prescription failed', e);
      showToast(extractErrorMessage(e, '更新处方失败 / Failed to update prescription'), 'error');
    }
  }

  async function deleteSelectedPrescription(id) {
    const rx = findPrescriptionById(id);
    if (!rx) {
      showToast('找不到处方 / Prescription not found', 'error');
      return;
    }
    if (!window.confirm(`确认删除处方 ${rx.number} 吗？ / Delete prescription ${rx.number}?`)) return;
    try {
      await apiFetch(`/api/prescriptions/prescriptions/${id}/`, { method: 'DELETE', body: {} });
      showToast(`已删除处方 ${rx.number} / Prescription ${rx.number} deleted`, 'success');
      await loadPrescriptionData(true);
    } catch (e) {
      info('Delete prescription failed', e);
      showToast(extractErrorMessage(e, '删除处方失败 / Failed to delete prescription'), 'error');
    }
  }

  async function cancelPrescription(id) {
    try {
      const res = await apiFetch(`/api/prescriptions/prescriptions/${id}/cancel/`, { method: 'POST', body: {} });
      info('Prescription cancelled', res);
      const number = res?.prescription_number || findPrescriptionById(id)?.number || id;
      showToast(`处方 ${number} 已撤回 / Prescription ${number} withdrawn`, 'success');
      await loadPrescriptionData(true);
    } catch (e) {
      info('Cancel prescription failed', e);
      showToast(extractErrorMessage(e, '撤回处方失败 / Failed to withdraw prescription'), 'error');
    }
  }

  async function dispensePrescription(id) {
    try {
      const res = await apiFetch(`/api/prescriptions/prescriptions/${id}/dispense/`, { method: 'POST', body: {} });
      info('Prescription dispensed', res);
      const number = findPrescriptionById(id)?.number || id;
      showToast(`处方 ${number} 已完成发药 / Prescription ${number} dispensed`, 'success');
      await loadPrescriptionData(true);
    } catch (e) {
      info('Dispense prescription failed', e);
      showToast(extractErrorMessage(e, '发药失败 / Failed to dispense prescription'), 'error');
    }
  }
  async function loadUserData(force = false) {
    const tbody = $('user-table-body');
    if (!tbody) return;
    state.users.loading = true;
    renderUsersTable();
    try {
      const [users, groups] = await Promise.all([
        fetchAllRecords('/api/accounts/users/'),
        fetchJson('/api/accounts/groups/'),
      ]);
      state.users.groups = groups || [];
      state.users.data = users.map((u) => ({
        id: u.id,
        username: u.username,
        email: u.email || '',
        first_name: u.first_name || '',
        last_name: u.last_name || '',
        name: [u.first_name, u.last_name].filter(Boolean).join(' ').trim() || u.username,
        groups: u.groups || [],
        is_active: !!u.is_active,
        is_staff: !!u.is_staff,
      }));
      state.users.page = 1;
      state.users.selected = null;
      state.users.loading = false;
      populateUserGroupOptions();
      populateUserForm(null);
      applyUserFilters();
    } catch (e) {
      state.users.loading = false;
      info('Load users failed', e);
      showToast(extractErrorMessage(e, '加载用户列表失败 / Failed to load users'), 'error');
    }
  }

  function populateUserGroupOptions() {
    const select = $('user-form-groups');
    if (!select) return;
    const selectedValues = new Set(Array.from(select.selectedOptions).map((opt) => opt.value));
    select.innerHTML = state.users.groups.map((name) => `<option value="${name}">${name}</option>`).join('');
    Array.from(select.options).forEach((opt) => {
      opt.selected = selectedValues.has(opt.value);
    });
  }

  function applyUserFilters() {
    const kw = state.users.search.trim().toLowerCase();
    let filtered = state.users.data.slice();
    if (state.users.status === 'active') filtered = filtered.filter((u) => u.is_active);
    if (state.users.status === 'inactive') filtered = filtered.filter((u) => !u.is_active);
    if (kw) {
      filtered = filtered.filter((u) => [
        u.username,
        u.email,
        u.name,
        (u.groups || []).join(','),
      ].some((field) => (field || '').toLowerCase().includes(kw)));
    }
    state.users.filtered = filtered;
    const totalPages = Math.max(1, Math.ceil(filtered.length / state.users.pageSize));
    if (state.users.page > totalPages) state.users.page = totalPages;
    if (state.users.page < 1) state.users.page = 1;
    renderUsersTable();
    renderUsersPagination();
  }

  function renderUsersTable() {
    const tbody = $('user-table-body');
    if (!tbody) return;
    if (state.users.loading) {
      tbody.innerHTML = '<tr><td colspan="6">正在加载用户数据 / Loading users…</td></tr>';
      return;
    }
    if (!state.users.filtered.length) {
      tbody.innerHTML = '<tr><td colspan="6">暂无用户数据 / No users found</td></tr>';
      return;
    }
    const startIndex = (state.users.page - 1) * state.users.pageSize;
    const pageItems = state.users.filtered.slice(startIndex, startIndex + state.users.pageSize);
    tbody.innerHTML = pageItems.map((u) => `
      <tr data-user-id="${u.id}">
        <td>${u.username}</td>
        <td>${u.name || '—'}</td>
        <td>${u.email || '—'}</td>
        <td>${(u.groups || []).join(', ') || '—'}</td>
        <td>${userStatusLabel(u.is_active)}</td>
        <td>
          <button type="button" class="btn btn-link btn-sm" data-action="select-user" data-user-id="${u.id}">编辑 / Edit</button>
          <button type="button" class="btn btn-danger btn-sm" data-action="delete-user" data-user-id="${u.id}">删除 / Delete</button>
        </td>
      </tr>
    `).join('');
  }

  function renderUsersPagination() {
    const infoEl = $('user-pagination-info');
    const prev = $('user-prev');
    const next = $('user-next');
    if (!infoEl || !prev || !next) return;
    const total = state.users.filtered.length;
    if (!total) {
      infoEl.textContent = '显示 0 条 / Showing 0 records';
      prev.disabled = true;
      next.disabled = true;
      return;
    }
    const start = (state.users.page - 1) * state.users.pageSize + 1;
    const end = Math.min(start + state.users.pageSize - 1, total);
    const totalPages = Math.max(1, Math.ceil(total / state.users.pageSize));
    infoEl.textContent = `显示 ${start}-${end} 条，共 ${total} 条 / Showing ${start}-${end} of ${total}`;
    prev.disabled = state.users.page <= 1;
    next.disabled = state.users.page >= totalPages;
  }

  function findUserById(id) {
    return state.users.data.find((u) => u.id === id) || null;
  }

  function populateUserForm(user) {
    const hint = $('user-form-hint');
    const username = $('user-form-username');
    const email = $('user-form-email');
    const firstName = $('user-form-first-name');
    const lastName = $('user-form-last-name');
    const groupsSelect = $('user-form-groups');
    const activeCheckbox = $('user-form-active');
    const password = $('user-form-password');
    if (!username || !email || !firstName || !lastName || !groupsSelect || !activeCheckbox || !password) return;
    if (!user) {
      hint.textContent = '请选择一名用户进行编辑 / Select a user to edit';
      username.value = '';
      email.value = '';
      firstName.value = '';
      lastName.value = '';
      Array.from(groupsSelect.options).forEach((opt) => { opt.selected = false; });
      activeCheckbox.checked = false;
      password.value = '';
      state.users.selected = null;
      return;
    }
    hint.textContent = `正在编辑：${user.username} / Editing: ${user.username}`;
    username.value = user.username;
    email.value = user.email || '';
    firstName.value = user.first_name || '';
    lastName.value = user.last_name || '';
    Array.from(groupsSelect.options).forEach((opt) => {
      opt.selected = user.groups.includes(opt.value);
    });
    activeCheckbox.checked = !!user.is_active;
    password.value = '';
    state.users.selected = user.id;
  }

  async function saveSelectedUser() {
    const id = state.users.selected;
    if (!id) {
      showToast('请先选择一个用户 / Select a user first', 'error');
      return;
    }
    const email = sanitizeValue($('user-form-email').value);
    const firstName = sanitizeValue($('user-form-first-name').value);
    const lastName = sanitizeValue($('user-form-last-name').value);
    const active = $('user-form-active').checked;
    const password = $('user-form-password').value;
    const groups = Array.from($('user-form-groups').selectedOptions).map((opt) => opt.value);
    try {
      await apiFetch(`/api/accounts/users/${id}/`, {
        method: 'PATCH',
        body: {
          email,
          first_name: firstName,
          last_name: lastName,
          is_active: active,
          groups,
          password: password || undefined,
        },
      });
      showToast('用户信息已更新 / User updated successfully', 'success');
      $('user-form-password').value = '';
      await loadUserData(true);
    } catch (e) {
      info('Update user failed', e);
      showToast(extractErrorMessage(e, '更新用户失败 / Failed to update user'), 'error');
    }
  }

  async function deleteSelectedUser(id) {
    const user = findUserById(id);
    if (!user) {
      showToast('找不到指定用户 / User not found', 'error');
      return;
    }
    if (currentUser && id === currentUser.id) {
      showToast('不能删除当前登录用户 / Cannot delete current user', 'error');
      return;
    }
    if (!window.confirm(`确认删除用户 ${user.username} 吗？ / Delete user ${user.username}?`)) {
      return;
    }
    try {
      await apiFetch(`/api/accounts/users/${id}/`, { method: 'DELETE', body: {} });
      showToast(`已删除用户 ${user.username} / User ${user.username} deleted`, 'success');
      await loadUserData(true);
    } catch (e) {
      info('Delete user failed', e);
      showToast(extractErrorMessage(e, '删除用户失败 / Failed to delete user'), 'error');
    }
  }

  function populateCatalogCategorySelect(categories) {
    const select = $('drug-category-id');
    if (!select) return;
    const current = select.value;
    const options = ['<option value="">请选择分类 / Select category</option>'];
    categories.forEach((cat) => {
      const id = cat.id ?? cat.category_id;
      if (!id) return;
      const label = cat.category_name || cat.category_code || `ID ${id}`;
      options.push(`<option value="${id}">${label}</option>`);
    });
    select.innerHTML = options.join('');
    if (current && Array.from(select.options).some((opt) => opt.value === current)) {
      select.value = current;
    }
  }

  async function loadCatalogCategories(force = false) {
    const select = $('drug-category-id');
    if (!select) return;
    if (force) select.innerHTML = '<option value="">正在刷新分类… / Refreshing categories…</option>';
    try {
      const categories = await getCategories(force);
      populateCatalogCategorySelect(categories);
    } catch (e) {
      info('Load catalog categories failed', e);
      showToast(extractErrorMessage(e, '加载分类失败 / Failed to load categories'), 'error');
      select.innerHTML = '<option value="">分类加载失败 / Failed to load</option>';
    }
  }

  async function submitSingleOutbound() {
    const drugField = $('outbound-drug-id');
    const drugId = Number(drugField?.dataset.value || drugField?.value);
    const quantity = Number($('outbound-qty')?.value);
    const dispensedTo = sanitizeValue($('outbound-dispensed-to')?.value, 120) || null;
    const department = sanitizeValue($('outbound-department')?.value, 120) || null;
    const reason = sanitizeValue($('outbound-reason')?.value, 120) || 'manual outbound';
    const notes = sanitizeValue($('outbound-notes')?.value, 200) || null;
    if (!Number.isInteger(drugId) || drugId <= 0) {
      showToast('请选择有效的药品 / Select a valid drug', 'error');
      drugField?.focus();
      return;
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      showToast('请填写有效的出库数量 / Provide valid quantity', 'error');
      return;
    }
    try {
      const userId = await ensureUserId();
      const txn = generateTransaction('OUT');
      await apiFetch('/api/inventory/outbound/', {
        method: 'POST',
        body: {
          transaction_number: txn,
          batch_number: `AUTO-${txn}`,
          drug: drugId,
          quantity,
          dispensed_by: userId,
          dispensed_to: dispensedTo,
          department,
          reason,
          notes,
        },
      });
    const drugLabel = drugField?.dataset.label || `ID ${drugId}`;
    showToast(`药品 ${drugLabel} 已出库 ${quantity} 件 / Drug ${drugLabel} outbound ${quantity}`, 'success');
      const drugAuto = drugField?.__autocomplete;
      drugAuto?.setValue('', '');
      drugAuto?.refresh('');
      const qtyInput = $('outbound-qty');
      if (qtyInput) qtyInput.value = '';
      const notesInput = $('outbound-notes');
      if (notesInput) notesInput.value = '';
      if (normalizeRoute(location.hash) === 'home') loadHomeOverview(true);
      await loadInventoryData(true);
    } catch (e) {
      info('Single outbound failed', e);
      showToast(extractErrorMessage(e, '出库失败 / Failed to create outbound record'), 'error');
    }
  }

  async function submitBulkOutbound() {
    const textarea = $('bulk-outbound-input');
    if (!textarea) return;
    const raw = textarea.value.trim();
    if (!raw) {
      showToast('请填写批量出库数据 / Provide bulk outbound instructions', 'error');
      return;
    }
    const lines = raw.split(/\n+/).map((line) => line.trim()).filter(Boolean);
    if (!lines.length) {
      showToast('无法解析有效的出库指令 / No valid outbound entries', 'error');
      return;
    }
    const parsed = [];
    const skipped = [];
    lines.forEach((line, idx) => {
      const parts = line.split(/[,，]/).map((p) => p.trim()).filter(Boolean);
      const drugId = Number(parts[0]);
      const qty = Number(parts[1]);
      const note = parts.slice(2).join('，') || null;
      if (!drugId || !qty || qty <= 0) {
        skipped.push(idx + 1);
        return;
      }
      parsed.push({ drugId, qty, note });
    });
    if (!parsed.length) {
      showToast('批量出库数据格式有误 / Bulk outbound format invalid', 'error');
      return;
    }
    if (skipped.length) {
      showToast(`第 ${skipped.join(', ')} 行格式无效，已跳过 / Lines ${skipped.join(', ')} skipped`, 'info', 3600);
    }
    let success = 0;
    const failures = [];
    try {
      const userId = await ensureUserId();
      for (const item of parsed) {
        const txn = generateTransaction('OUTB');
        try {
          await apiFetch('/api/inventory/outbound/', {
            method: 'POST',
            body: {
              transaction_number: txn,
              batch_number: `AUTO-${txn}`,
              drug: item.drugId,
              quantity: item.qty,
              dispensed_by: userId,
              reason: 'bulk_outbound',
              notes: item.note,
            },
          });
          success += 1;
        } catch (err) {
          failures.push(`药品${item.drugId}: ${extractErrorMessage(err)}`);
        }
      }
    } catch (e) {
      info('Bulk outbound aborted', e);
      showToast(extractErrorMessage(e, '批量出库失败 / Bulk outbound failed'), 'error');
      return;
    }
    if (success) {
      showToast(`批量出库成功处理 ${success} 条 / Processed ${success} outbound lines`, 'success', 4000);
      textarea.value = '';
      if (normalizeRoute(location.hash) === 'home') loadHomeOverview(true);
      await loadInventoryData(true);
    }
    if (failures.length) {
      console.warn('Bulk outbound errors', failures);
      showToast('部分出库失败，请查看控制台详情 / Some outbound entries failed, see console for details', 'error', 5000);
    }
  }

  const pageInitializers = {};
  async function renderAuthPage(name) {
    const container = document.getElementById('auth-extra');
    if (!container) return;
    container.innerHTML = '';
    try {
      const res = await fetch(`/static/pages/${name}.html?v=${STATIC_VERSION}`, { credentials: 'include', cache: 'no-store' });
      const html = await res.text();
      container.innerHTML = html;
      const init = authPageInitializers[name];
      if (init) init();
    } catch (e) {
      container.innerHTML = '<p>加载页面失败 / Failed to load page.</p>';
    }
  }
  const authPageInitializers = {};
  function navigate(route) {
    const name = route || normalizeRoute(location.hash) || '';
    if (!name || !(name in routeConfig)) {
      // decide default based on auth state
      if (currentUser) {
        const d = defaultRouteFor(getGroups());
        location.hash = `#/${d}`;
      } else {
        location.hash = '#/login';
      }
      return;
    }
    const cfg = routeConfig[name];
    if (name === 'login') {
      if (currentUser) {
        const d = defaultRouteFor(getGroups());
        location.hash = `#/${d}`;
        return;
      }
      showOnly(null, { showNav: false, showAuth: true });
      // 显示登录卡片，隐藏注册区
      const loginCard = document.getElementById('login-form')?.closest('.auth-card');
      const authExtra = document.getElementById('auth-extra');
      if (loginCard) loginCard.style.display = '';
      if (authExtra) { authExtra.innerHTML = ''; authExtra.style.display = 'none'; }
      return;
    }
    if (name === 'register') {
      if (currentUser) {
        const d = defaultRouteFor(getGroups());
        location.hash = `#/${d}`;
        return;
      }
      showOnly(null, { showNav: false, showAuth: true });
      // 隐藏登录卡片，渲染注册页到 auth-extra
      const loginCard = document.getElementById('login-form')?.closest('.auth-card');
      if (loginCard) loginCard.style.display = 'none';
      const authExtra = document.getElementById('auth-extra');
      if (authExtra) { authExtra.style.display = ''; }
      renderAuthPage('register');
      return;
    }
    if (cfg.auth === 'user' && !currentUser) {
      location.hash = '#/login';
      return;
    }
    if (cfg.roles && !hasRole(cfg.roles)) {
      showOnly(null, { showNav: true, showAuth: false });
      renderPage('403');
      return;
    }
    showOnly(null, { showNav: true, showAuth: false });
    renderPage(name);
    setActiveNav(name);
  }
  window.addEventListener('hashchange', () => navigate());

  function renderNavMenu(groups) {
    const menu = $('nav-menu');
    if (!menu) return;
    menu.innerHTML = '';
    if (!groups || !groups.length) return;
    const groupSet = new Set(groups);
    const fragment = document.createDocumentFragment();
    navMenuConfig.forEach((item) => {
      if (item.roles && !item.roles.some((r) => groupSet.has(r))) {
        return;
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'menu-item';
      btn.dataset.route = item.route;
      btn.textContent = item.label;
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        location.hash = `#/${item.route}`;
      });
      fragment.appendChild(btn);
    });
    menu.appendChild(fragment);
  }

  function setRoleUI(groups) {
    renderNavMenu(groups);
    setActiveNav(normalizeRoute(location.hash || '#/home'));
  }

  function setActiveNav(route) {
    document.querySelectorAll('#nav .menu-item').forEach((btn) => {
      if (!btn.dataset.route) return;
      if (btn.dataset.route === route) btn.classList.add('active');
      else btn.classList.remove('active');
    });
  }

  // 不再使用基于静态 tab 的切换，页面改为按路由动态加载

  // Auth
  async function login(username, password) {
    // login view在后端会设置 sessionid 与 csrftoken
    return apiFetch('/api/accounts/login/', {
      method: 'POST',
      body: { username: sanitizeValue(username, 100), password },
    });
  }

  async function logout() {
    return apiFetch('/api/accounts/logout/', { method: 'POST', body: {} });
  }

  async function me({ requireAuth = false } = {}) {
    try {
      const info = await apiFetch('/api/accounts/me/');
      if (info && (info.authenticated === false || info.id == null)) {
        return null;
      }
      return info;
    } catch (e) {
      if (!requireAuth && (e.status === 401 || e.status === 403)) {
        return null;
      }
      throw e;
    }
  }
  async function registerPatient({ username, password, full_name, patient_number }) {
    return apiFetch('/api/accounts/register_patient/', {
      method: 'POST',
      body: { username, password, full_name, patient_number }
    });
  }

  async function updateMeUI() {
    const info = await me();
    if (info && info.id) {
      profileCache.doctor = null;
      profileCache.patient = null;
      currentUser = info;
      $("user-info").textContent = `已登录/Logged in: ${info.username}  角色/Roles: ${(info.groups||[]).join(', ')}`;
      setRoleUI(getGroups());
      const lb = document.getElementById('logout-btn');
      if (lb) lb.classList.remove('hidden');
      return currentUser;
    }
    currentUser = null;
    profileCache.doctor = null;
    profileCache.patient = null;
    $("user-info").textContent = '未登录 / Not signed in';
    setRoleUI([]);
    const lb = document.getElementById('logout-btn');
    if (lb) lb.classList.add('hidden');
    return null;
  }

  // Event bindings
  $("login-form").addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const u = sanitizeValue($("login-username").value, 100);
    const p = $("login-password").value;
    if (!u || !p) {
      // 显示字段级错误
      const err = document.getElementById('login-error');
      if (err) { err.textContent = '用户名与密码不能为空 / Username and password are required'; err.classList.remove('hidden'); }
      const iu = document.getElementById('login-username'); const ip = document.getElementById('login-password');
      if (iu) iu.classList.toggle('input-error', !u);
      if (ip) ip.classList.toggle('input-error', !p);
      showToast('请输入用户名与密码 / Please enter username and password', 'error');
      return;
    }
    // 清除错误样式
    const err = document.getElementById('login-error');
    if (err) { err.textContent = ''; err.classList.add('hidden'); }
    document.getElementById('login-username')?.classList.remove('input-error');
    document.getElementById('login-password')?.classList.remove('input-error');
    const btn = ev.submitter || document.querySelector('#login-form .btn-primary');
    if (btn) { btn.disabled = true; btn.textContent = '登录中… / Logging in…'; }
    try {
      const res = await login(u, p);
      info('Login success', res);
      showToast('登录成功 / Login successful', 'success');
      await updateMeUI();
      const d = defaultRouteFor(getGroups());
      location.hash = `#/${d}`;
      navigate(d);
    } catch (e) {
      info('Login failed', e);
      showToast(extractErrorMessage(e, '登录失败 / Login failed'), 'error');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '登录 / Login'; }
    }
  });
  const loginBtn = document.getElementById('login-btn');
  if (loginBtn) {
    loginBtn.addEventListener('click', (ev) => {
      // 统一触发 submit 逻辑，确保按钮点击也一定走到上面的处理
      ev.preventDefault();
      const form = document.getElementById('login-form');
      if (form) {
        const submitEvent = new Event('submit', { bubbles: true, cancelable: true });
        form.dispatchEvent(submitEvent);
      }
    });
  }

  $("logout-btn").addEventListener('click', async () => {
    try { const r = await logout(); info('Logout success', r); showToast('已退出登录 / Logged out', 'success'); } catch (e) { info('Logout failed', e); showToast(extractErrorMessage(e, '退出失败 / Logout failed'), 'error'); }
    await updateMeUI();
    location.hash = '#/login';
    navigate('login');
  });
  const goReg = $("go-register");
  if (goReg) {
    goReg.addEventListener('click', () => { location.hash = '#/register'; });
  }

  // Catalog page initializer
  pageInitializers.catalog = () => {
    const catCodeInput = $('cat-code');
    if (catCodeInput) catCodeInput.placeholder = '分类编号 / Category Code';
    let categoryField = $('drug-category-id');
    if (categoryField && categoryField.tagName !== 'SELECT') {
      const select = document.createElement('select');
      select.id = 'drug-category-id';
      select.className = categoryField.className || '';
      select.innerHTML = '<option value="">请选择分类 / Select category</option>';
      categoryField.parentNode.replaceChild(select, categoryField);
      categoryField = select;
    }
    loadCatalogCategories();
    const btnCreateCategory = $('create-category');
    if (btnCreateCategory) {
      btnCreateCategory.addEventListener('click', async () => {
        const name = sanitizeValue($('cat-name').value);
        const code = sanitizeValue($('cat-code').value);
        if (!name || !code) {
          showToast('请填写分类名称与编号 / Category name and code required', 'error');
          return;
        }
        try {
          await apiFetch('/api/catalog/categories/', { method: 'POST', body: { category_name: name, category_code: code } });
          info('Category created', { name, code });
          showToast(`分类「${name}」创建成功 / Category "${name}" created successfully`, 'success');
          $('cat-name').value = '';
          $('cat-code').value = '';
          loadCatalogCategories(true);
          if (normalizeRoute(location.hash) === 'home') loadHomeOverview(true);
        } catch (e) {
          info('Category creation failed', e);
          showToast(extractErrorMessage(e, '分类创建失败 / Failed to create category'), 'error');
        }
      });
    }
    const btnCreateDrug = $('create-drug');
    if (btnCreateDrug) {
      btnCreateDrug.addEventListener('click', async () => {
        const name = sanitizeValue($('drug-name').value);
        const code = sanitizeValue($('drug-code').value);
        const categoryId = $('drug-category-id')?.value;
        const unit = sanitizeValue($('drug-unit').value) || '盒';
        const rx = $('drug-rx').checked;
        if (!name || !code || !categoryId) {
          showToast('请填写药品名称、编码并选择分类 / Provide drug name, code, and category', 'error');
          return;
        }
        try {
          await apiFetch('/api/catalog/drugs/', {
            method: 'POST',
            body: {
              drug_name: name,
              drug_code: code,
              category_id: Number(categoryId),
              unit,
              is_prescription: rx,
            },
          });
          info('Drug created', { name, code });
          showToast(`药品「${name}」创建成功 / Drug "${name}" created successfully`, 'success');
          $('drug-name').value = '';
          $('drug-code').value = '';
          $('drug-unit').value = '';
          $('drug-rx').checked = false;
          $('drug-category-id').value = '';
          cache.drugs = null;
          if (normalizeRoute(location.hash) === 'home') loadHomeOverview(true);
          loadInventoryData(true);
        } catch (e) {
          info('Drug creation failed', e);
          showToast(extractErrorMessage(e, '药品创建失败 / Failed to create drug'), 'error');
        }
      });
    }
  };

  // Inventory page initializer
  pageInitializers.inventory = () => {
    const supplierAuto = setupAutocomplete({
      inputId: 'in-supplier-id',
      panelId: 'in-supplier-panel',
      hintId: 'in-supplier-hint',
      fetchItems: searchSuppliers,
      emptyText: '没有匹配的供应商 / No matching suppliers',
    });
    const inboundDrugAuto = setupAutocomplete({
      inputId: 'in-drug-id',
      panelId: 'in-drug-panel',
      hintId: 'in-drug-hint',
      fetchItems: searchDrugs,
      emptyText: '没有匹配的药品 / No matching drugs',
    });
    const outboundDrugAuto = setupAutocomplete({
      inputId: 'outbound-drug-id',
      panelId: 'outbound-drug-panel',
      hintId: 'outbound-drug-hint',
      fetchItems: searchDrugs,
      emptyText: '没有匹配的药品 / No matching drugs',
    });
    supplierAuto?.refresh('');
    inboundDrugAuto?.refresh('');
    outboundDrugAuto?.refresh('');

    const btnCreateSupplier = $('create-supplier');
    if (btnCreateSupplier) {
      btnCreateSupplier.addEventListener('click', async () => {
        const name = sanitizeValue($('sup-name').value);
        const code = sanitizeValue($('sup-code').value);
        if (!name) {
          showToast('请填写供应商名称 / Supplier name required', 'error');
          return;
        }
        try {
          const r = await apiFetch('/api/inventory/suppliers/', { method: 'POST', body: { supplier_name: name, supplier_code: code || null } });
          info('Supplier created', r);
          const label = name || r?.supplier_name || code || r?.supplier_code || '';
          const cn = label ? `供应商「${label}」创建成功` : '已成功创建供应商';
          const en = label ? `Supplier "${label}" created successfully` : 'Supplier created successfully';
          showToast(`${cn} / ${en}`, 'success');
          cache.suppliers = null;
          clearSearchCache('supplier');
          $('sup-name').value = '';
          $('sup-code').value = '';
          const supplierLabel = r?.id ? `${r?.supplier_name || label || '—'} (${r?.supplier_code || r?.id})` : '';
          if (r?.id) supplierAuto?.setValue(r.id, supplierLabel);
          supplierAuto?.refresh('');
        } catch (e) {
          info('Supplier creation failed', e);
          showToast(extractErrorMessage(e, '供应商创建失败 / Failed to create supplier'), 'error');
        }
      });
    }
    const btnInbound = $('inbound');
    if (btnInbound) {
      btnInbound.addEventListener('click', async () => {
        const drugField = $('in-drug-id');
        const supplierField = $('in-supplier-id');
        const drug = Number(drugField?.dataset.value || drugField?.value);
        const supplier = Number(supplierField?.dataset.value || supplierField?.value);
        const batch = sanitizeValue($('in-batch').value);
        const qty = Number($('in-qty').value);
        const unitCost = sanitizeValue($('in-unit-cost').value);
        const totalCost = sanitizeValue($('in-total-cost').value);
        const mfg = sanitizeValue($('in-mfg').value) || null;
        const exp = sanitizeValue($('in-exp').value);
        if (!Number.isInteger(drug) || drug <= 0) {
          showToast('请选择有效的药品 / Select a valid drug', 'error');
          drugField?.focus();
          return;
        }
        if (!Number.isInteger(supplier) || supplier <= 0) {
          showToast('请选择有效的供应商 / Select a valid supplier', 'error');
          supplierField?.focus();
          return;
        }
        if (!batch || !exp || !Number.isFinite(qty) || qty <= 0) {
          showToast('请完整填写入库信息（药品、供应商、批次、数量、到期日）/ Please complete inbound fields', 'error');
          return;
        }
        try {
          const transNo = generateTransaction('IN');
          const meInfo = await me();
          await apiFetch('/api/inventory/inbound/', {
            method: 'POST',
            body: {
              transaction_number: transNo,
              drug,
              batch_number: batch,
              supplier,
              quantity: qty,
              unit_cost: unitCost,
              total_cost: totalCost,
              manufacturing_date: mfg,
              expiry_date: exp,
              received_by: meInfo?.id || 1,
              notes: 'web inbound',
            },
          });
          const cn = `入库完成：批次 ${batch} 数量 ${qty}`;
          const en = `Inbound completed: batch ${batch}, quantity ${qty}`;
          showToast(`${cn} / ${en}`, 'success');
          inboundDrugAuto?.setValue('', '');
          supplierAuto?.setValue('', '');
          ['in-batch', 'in-qty', 'in-unit-cost', 'in-total-cost', 'in-mfg', 'in-exp'].forEach((id) => {
            const el = $(id);
            if (el) el.value = '';
          });
          inboundDrugAuto?.refresh('');
          supplierAuto?.refresh('');
          if (normalizeRoute(location.hash) === 'home') loadHomeOverview(true);
          await loadInventoryData(true);
        } catch (e) {
          info('Inbound failed', e);
          showToast(extractErrorMessage(e, '入库失败 / Failed to record inbound'), 'error');
        }
      });
    }

    const outboundBtn = $('outbound-submit');
    if (outboundBtn) outboundBtn.addEventListener('click', submitSingleOutbound);
    const bulkBtn = $('bulk-outbound-btn');
    if (bulkBtn) bulkBtn.addEventListener('click', submitBulkOutbound);

    const searchInput = $('inventory-search');
    if (searchInput) {
      searchInput.addEventListener('input', debounce((ev) => {
        state.inventory.search = ev.target.value;
        state.inventory.page = 1;
        applyInventoryFilters();
      }, 200));
    }
    const statusSelect = $('inventory-status');
    if (statusSelect) {
      statusSelect.addEventListener('change', (ev) => {
        state.inventory.status = ev.target.value;
        state.inventory.page = 1;
        applyInventoryFilters();
      });
    }
    const pageSizeSelect = $('inventory-page-size');
    if (pageSizeSelect) {
      pageSizeSelect.addEventListener('change', (ev) => {
        state.inventory.pageSize = Number(ev.target.value) || 10;
        state.inventory.page = 1;
        applyInventoryFilters();
      });
    }
    const refreshBtn = $('inventory-refresh');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        showToast('正在刷新库存数据 / Refreshing inventory…', 'info', 1600);
        loadInventoryData(true);
      });
    }
    const prev = $('inventory-prev');
    if (prev) {
      prev.addEventListener('click', () => {
        if (state.inventory.page > 1) {
          state.inventory.page -= 1;
          renderInventoryTable();
          renderInventoryPagination();
        }
      });
    }
    const next = $('inventory-next');
    if (next) {
      next.addEventListener('click', () => {
        const totalPages = Math.max(1, Math.ceil(state.inventory.filtered.length / state.inventory.pageSize));
        if (state.inventory.page < totalPages) {
          state.inventory.page += 1;
          renderInventoryTable();
          renderInventoryPagination();
        }
      });
    }
    loadInventoryData();
  };

  // Users page initializer
  pageInitializers.users = () => {
    loadUserData();
    const searchInput = $('user-search');
    if (searchInput) {
      searchInput.addEventListener('input', debounce((ev) => {
        state.users.search = ev.target.value;
        state.users.page = 1;
        applyUserFilters();
      }, 200));
    }
    const statusSelect = $('user-status');
    if (statusSelect) {
      statusSelect.addEventListener('change', (ev) => {
        state.users.status = ev.target.value;
        state.users.page = 1;
        applyUserFilters();
      });
    }
    const pageSizeSelect = $('user-page-size');
    if (pageSizeSelect) {
      pageSizeSelect.addEventListener('change', (ev) => {
        state.users.pageSize = Number(ev.target.value) || 10;
        state.users.page = 1;
        applyUserFilters();
      });
    }
    const refreshBtn = $('user-refresh');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        showToast('正在刷新用户数据 / Refreshing users…', 'info', 1600);
        loadUserData(true);
      });
    }
    const prev = $('user-prev');
    if (prev) {
      prev.addEventListener('click', () => {
        if (state.users.page > 1) {
          state.users.page -= 1;
          renderUsersTable();
          renderUsersPagination();
        }
      });
    }
    const next = $('user-next');
    if (next) {
      next.addEventListener('click', () => {
        const totalPages = Math.max(1, Math.ceil(state.users.filtered.length / state.users.pageSize));
        if (state.users.page < totalPages) {
          state.users.page += 1;
          renderUsersTable();
          renderUsersPagination();
        }
      });
    }
    const tableBody = $('user-table-body');
    if (tableBody) {
      tableBody.addEventListener('click', (ev) => {
        const action = ev.target?.dataset?.action;
        const id = Number(ev.target?.dataset?.userId);
        if (!action || !id) return;
        if (action === 'select-user') {
          const user = findUserById(id);
          if (user) populateUserForm(user);
        }
        if (action === 'delete-user') {
          deleteSelectedUser(id);
        }
      });
    }
    const saveBtn = $('user-save');
    if (saveBtn) saveBtn.addEventListener('click', saveSelectedUser);
    const cancelBtn = $('user-cancel');
    if (cancelBtn) cancelBtn.addEventListener('click', () => populateUserForm(null));
    const deleteBtn = $('user-delete');
    if (deleteBtn) deleteBtn.addEventListener('click', () => {
      if (state.users.selected) deleteSelectedUser(state.users.selected);
      else showToast('请先选择一个用户 / Select a user first', 'error');
    });
  };

  // Home page initializer
  pageInitializers.home = () => {
    const searchInput = $('drug-search');
    if (searchInput) {
      searchInput.addEventListener('input', debounce((ev) => {
        state.home.search = ev.target.value;
        state.home.page = 1;
        applyHomeFilters();
      }, 200));
    }
    const prescriptionSelect = $('drug-filter-prescription');
    if (prescriptionSelect) {
      prescriptionSelect.addEventListener('change', (ev) => {
        state.home.prescription = ev.target.value;
        state.home.page = 1;
        applyHomeFilters();
      });
    }
    const categorySelect = $('drug-filter-category');
    if (categorySelect) {
      categorySelect.addEventListener('change', (ev) => {
        state.home.category = ev.target.value;
        state.home.page = 1;
        applyHomeFilters();
      });
    }
    const pageSizeSelect = $('drug-page-size');
    if (pageSizeSelect) {
      pageSizeSelect.addEventListener('change', (ev) => {
        state.home.pageSize = Number(ev.target.value) || 10;
        state.home.page = 1;
        applyHomeFilters();
      });
    }
    const refreshBtn = $('drug-refresh');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        showToast('正在刷新药品数据 / Refreshing drug data…', 'info', 1600);
        loadHomeOverview(true);
      });
    }
    const prev = $('drug-prev');
    if (prev) {
      prev.addEventListener('click', () => {
        if (state.home.page > 1) {
          state.home.page -= 1;
          renderHomeTable();
          renderHomePagination();
        }
      });
    }
    const next = $('drug-next');
    if (next) {
      next.addEventListener('click', () => {
        const totalPages = Math.max(1, Math.ceil(state.home.filtered.length / state.home.pageSize));
        if (state.home.page < totalPages) {
          state.home.page += 1;
          renderHomeTable();
          renderHomePagination();
        }
      });
    }
    loadHomeOverview();
  };

  function renderPatientDetail(patient) {
    const panel = $('patient-detail');
    if (!panel) return;
    if (!patient) {
      state.patients.selected = null;
      panel.classList.remove('has-data');
      panel.innerHTML = '<p>请选择患者以查看详情 / Select a patient to see details.</p>';
      return;
    }
    panel.classList.add('has-data');
    state.patients.selected = patient;
    const hasAccount = Boolean(patient.portal_username);
    const resetLabel = hasAccount ? '重置密码 / Reset Password' : '生成账号 / Create Account';
    const resetButton = state.patients.canReset
      ? `<div class="account-actions">
          <button type="button" class="btn btn-sm btn-secondary" data-action="reset-password" data-patient-id="${patient.id}">
            ${resetLabel}
          </button>
        </div>`
      : '';
    const accountBanner = hasAccount
      ? `<div class="account-banner">
          <div class="account-title">门户账号 / Portal Account</div>
          <div class="account-username">${patient.portal_username}</div>
          <div class="account-password">初始密码 / Initial Password：${patient.portal_initial_password || '123456'}</div>
          <div class="account-hint">请提醒患者首次登录后修改密码 / Please remind patient to change password on first login.</div>
          ${resetButton}
        </div>`
      : `<div class="account-banner muted">
          <div class="account-title">门户账号 / Portal Account</div>
          <div class="account-username">未分配 / Not assigned</div>
          <div class="account-hint">管理员可在创建患者时自动分配账号。</div>
          ${resetButton}
        </div>`;
    panel.innerHTML = `
      ${accountBanner}
      <div class="detail-grid">
        <div><strong>患者编号 / Patient No.</strong><span>${patient.patient_number || '—'}</span></div>
        <div><strong>姓名 / Full Name</strong><span>${patient.full_name || '—'}</span></div>
        <div><strong>性别 / Gender</strong><span>${patient.gender_label || '—'}</span></div>
        <div><strong>出生日期 / DOB</strong><span>${patient.date_of_birth ? formatDate(patient.date_of_birth) : '—'}</span></div>
        <div><strong>联系电话 / Phone</strong><span>${patient.phone || '—'}</span></div>
        <div><strong>邮箱 / Email</strong><span>${patient.email || '—'}</span></div>
        <div><strong>地址 / Address</strong><span>${patient.address || '—'}</span></div>
        <div><strong>保险号 / Insurance</strong><span>${patient.insurance_number || '—'}</span></div>
        <div><strong>紧急联系人 / Emergency Contact</strong><span>${patient.emergency_contact || '—'}</span></div>
        <div><strong>紧急电话 / Emergency Phone</strong><span>${patient.emergency_phone || '—'}</span></div>
        <div><strong>过敏史 / Allergies</strong><span>${patient.allergies || '—'}</span></div>
        <div><strong>病史 / Medical History</strong><span>${patient.medical_history || '—'}</span></div>
        <div><strong>状态 / Status</strong><span>${patient.is_active ? '启用 / Active' : '停用 / Inactive'}</span></div>
        <div><strong>创建时间 / Created</strong><span>${patient.created_at ? formatDate(patient.created_at) : '—'}</span></div>
      </div>
    `;
  }

  function applyPatientFilters() {
    const kw = (state.patients.search || '').trim().toLowerCase();
    let filtered = state.patients.data.slice();
    if (kw) {
      filtered = filtered.filter((p) => [
        p.patient_number,
        p.full_name,
        p.portal_username,
        p.phone,
        p.email,
        p.insurance_number,
      ].some((field) => (field || '').toString().toLowerCase().includes(kw)));
    }
    state.patients.filtered = filtered;
    const totalPages = Math.max(1, Math.ceil(filtered.length / state.patients.pageSize));
    if (state.patients.page > totalPages) state.patients.page = totalPages;
    if (state.patients.page < 1) state.patients.page = 1;
    renderPatientsTable();
    renderPatientsPagination();
  }

  function renderPatientsTable() {
    const tbody = $('patient-table-body');
    if (!tbody) return;
    if (state.patients.loading) {
      tbody.innerHTML = '<tr><td colspan="6">正在加载患者数据 / Loading patients…</td></tr>';
      return;
    }
    if (!state.patients.filtered.length) {
      tbody.innerHTML = '<tr><td colspan="6">暂无患者记录 / No patients found</td></tr>';
      return;
    }
    const startIndex = (state.patients.page - 1) * state.patients.pageSize;
    const pageItems = state.patients.filtered.slice(startIndex, startIndex + state.patients.pageSize);
    tbody.innerHTML = pageItems.map((p) => `
      <tr data-patient-id="${p.id}">
        <td>${p.patient_number || '—'}</td>
        <td>${p.full_name || '—'}</td>
        <td>${p.portal_username || '—'}</td>
        <td>${p.phone || '—'}</td>
        <td>${p.insurance_number || '—'}</td>
        <td><button type="button" class="btn btn-link btn-sm" data-action="view-patient" data-patient-id="${p.id}">查看详情 / View</button></td>
      </tr>
    `).join('');
  }

  function renderPatientsPagination() {
    const infoEl = $('patient-pagination-info');
    const prev = $('patient-prev');
    const next = $('patient-next');
    if (!infoEl || !prev || !next) return;
    const total = state.patients.filtered.length;
    if (!total) {
      infoEl.textContent = '显示 0 条 / Showing 0 records';
      prev.disabled = true;
      next.disabled = true;
      return;
    }
    const start = (state.patients.page - 1) * state.patients.pageSize + 1;
    const end = Math.min(start + state.patients.pageSize - 1, total);
    const totalPages = Math.max(1, Math.ceil(total / state.patients.pageSize));
    infoEl.textContent = `显示 ${start}-${end} 条，共 ${total} 条 / Showing ${start}-${end} of ${total}`;
    prev.disabled = state.patients.page <= 1;
    next.disabled = state.patients.page >= totalPages;
  }

  async function loadPatientData(force = false) {
    const tbody = $('patient-table-body');
    if (!tbody) return;
    state.patients.loading = true;
    renderPatientsTable();
    try {
      const patients = await fetchAllRecords('/api/prescriptions/patients/');
      state.patients.data = patients.map((p) => ({
        ...p,
        gender_label: ({ M: '男 / Male', F: '女 / Female', Other: '其他 / Other' })[p.gender] || p.gender || '—',
      }));
      state.patients.page = 1;
      state.patients.loading = false;
      state.patients.selected = null;
      applyPatientFilters();
      renderPatientDetail(null);
    } catch (e) {
      state.patients.loading = false;
      info('Load patients failed', e);
      showToast(extractErrorMessage(e, '加载患者信息失败 / Failed to load patients'), 'error');
    }
  }

  function populateProfileForm(patient) {
    const form = $('profile-form');
    const emptyPanel = $('profile-empty');
    const updatedAt = $('profile-updated-at');
    state.profile.patient = patient || null;
    if (!form || !emptyPanel) return;
    if (!patient) {
      form.classList.add('hidden');
      emptyPanel.classList.remove('hidden');
      if (updatedAt) updatedAt.textContent = '';
      return;
    }
    form.classList.remove('hidden');
    emptyPanel.classList.add('hidden');
    const map = {
      full_name: 'profile-full-name',
      patient_number: 'profile-number',
      phone: 'profile-phone',
      email: 'profile-email',
      address: 'profile-address',
      insurance_number: 'profile-insurance',
      emergency_contact: 'profile-emergency-contact',
      emergency_phone: 'profile-emergency-phone',
    };
    Object.entries(map).forEach(([field, id]) => {
      const el = $(id);
      if (!el) return;
      const value = patient[field] ?? '';
      el.value = value || '';
    });
    if (updatedAt) {
      updatedAt.textContent = patient.updated_at
        ? `最近更新：${formatDate(patient.updated_at)} / Last updated: ${formatDate(patient.updated_at)}`
        : '';
    }
  }

  async function loadPatientProfile(force = false) {
    state.profile.loading = true;
    try {
      const patient = await getMyPatientProfile(force);
      populateProfileForm(patient);
    } catch (err) {
      info('Load patient profile failed', err);
      populateProfileForm(null);
      showToast(extractErrorMessage(err, '无法加载个人资料 / Failed to load profile'), 'error');
    } finally {
      state.profile.loading = false;
    }
  }

  // Prescriptions page initializer
  pageInitializers.prescriptions = async () => {
    const groups = getGroups();
    const perms = state.prescriptions.permissions;
    perms.canCreate = groups.some((role) => ['Admin', 'Doctor'].includes(role));
    perms.canEdit = groups.includes('Admin');
    perms.canDelete = groups.includes('Admin');
    perms.canDispense = groups.includes('Admin') || groups.includes('Pharmacist');
    perms.canCancel = perms.canDelete || groups.includes('Doctor');
    perms.doctorUserId = groups.includes('Doctor') ? currentUser?.id || null : null;
    perms.isPatient = groups.includes('Patient');

    const root = document.querySelector('[data-page="prescriptions"]');
    applyRoleVisibility(root, groups);

    const roleHint = $('rx-role-hint');
    if (roleHint) {
      if (perms.isPatient) {
        roleHint.textContent = '当前仅显示您的处方，支持检索与查看详情。/ Only your prescriptions are shown.';
      } else if (perms.doctorUserId && !perms.canEdit) {
        roleHint.textContent = '您可以开具新的处方并撤回自己创建的处方。/ You can create and withdraw your own prescriptions.';
      } else if (perms.canDispense && !perms.canEdit) {
        roleHint.textContent = '您可以查看全部处方并执行发药操作。/ You may review and dispense prescriptions.';
      } else if (perms.canEdit) {
        roleHint.textContent = '管理员可完整管理所有处方记录。/ Administrators can manage all prescriptions.';
      } else {
        roleHint.textContent = '';
      }
    }

    if (perms.isPatient) {
      const patientProfile = await getMyPatientProfile();
      if (patientProfile && roleHint) {
        roleHint.textContent += ` 患者编号：${patientProfile.patient_number || ''} / Patient No.: ${patientProfile.patient_number || ''}`;
      }
    }

    let doctorProfile = null;
    const doctorFieldEl = $('rx-doctor-id');
    if (perms.canCreate && perms.doctorUserId && groups.includes('Doctor')) {
      doctorProfile = await getMyDoctorProfile();
      if (doctorProfile?.id && doctorFieldEl) {
        doctorFieldEl.value = doctorProfile.id;
        doctorFieldEl.setAttribute('readonly', 'readonly');
      }
    }

    const patientAuto = setupAutocomplete({
      inputId: 'rx-patient-id',
      panelId: 'rx-patient-panel',
      hintId: 'rx-patient-hint',
      fetchItems: searchPatients,
      emptyText: '没有匹配的患者 / No matching patients',
    });
    const doctorAuto = setupAutocomplete({
      inputId: 'rx-doctor-id',
      panelId: 'rx-doctor-panel',
      hintId: 'rx-doctor-hint',
      fetchItems: searchDoctors,
      emptyText: '没有匹配的医生 / No matching doctors',
    });
    const drugAuto = setupAutocomplete({
      inputId: 'rx-drug-id',
      panelId: 'rx-drug-panel',
      hintId: 'rx-drug-hint',
      fetchItems: searchDrugs,
      emptyText: '没有匹配的药品 / No matching drugs',
    });

    if (doctorProfile?.id) {
      const label = `${doctorProfile.full_name || '—'} (${doctorProfile.doctor_number || doctorProfile.id})`;
      doctorAuto?.setValue(doctorProfile.id, label);
      doctorFieldEl?.setAttribute('readonly', 'readonly');
    }
    patientAuto?.refresh('');
    doctorAuto?.refresh('');
    drugAuto?.refresh('');

    const btnCreatePatient = $("create-patient");
    if (btnCreatePatient && !btnCreatePatient.dataset.bound) {
      btnCreatePatient.dataset.bound = '1';
      btnCreatePatient.addEventListener('click', async () => {
        const no = sanitizeValue($("pat-no").value);
        const name = sanitizeValue($("pat-name").value);
        try {
          const r = await apiFetch('/api/prescriptions/patients/', { method: 'POST', body: { patient_number: no, full_name: name } });
          info('Patient created', r);
          const label = name || no || r?.full_name || r?.patient_number || '';
          const cn = label ? `患者「${label}」已创建` : '患者资料已创建';
          const en = label ? `Patient "${label}" created successfully` : 'Patient record created successfully';
          const acctCn = r?.portal_username ? ` 登录账号：${r.portal_username}（初始密码 123456）` : '';
          const acctEn = r?.portal_username ? ` Account: ${r.portal_username} (initial password 123456)` : '';
          showToast(`${cn}${acctCn} / ${en}${acctEn}`, 'success');
          clearSearchCache('patient');
          patientAuto?.refresh('');
          if (r?.id) {
            const autoLabel = `${r.full_name || label || '—'} (${r.patient_number || r.id})`;
            patientAuto?.setValue(r.id, autoLabel);
          }
          const fields = [$('pat-no'), $('pat-name')];
          fields.forEach((f) => { if (f) f.value = ''; });
        } catch (e) {
          info('Patient creation failed', e);
          showToast(extractErrorMessage(e, '创建患者失败 / Failed to create patient'), 'error');
        }
      });
    }
    const btnCreateDoctor = $("create-doctor");
    if (btnCreateDoctor && !btnCreateDoctor.dataset.bound) {
      btnCreateDoctor.dataset.bound = '1';
      btnCreateDoctor.addEventListener('click', async () => {
        const no = sanitizeValue($("doc-no").value);
        const name = sanitizeValue($("doc-name").value);
        try {
          const r = await apiFetch('/api/prescriptions/doctors/', { method: 'POST', body: { doctor_number: no, full_name: name } });
          info('Doctor created', r);
          const label = name || no || r?.full_name || r?.doctor_number || '';
          const cn = label ? `医生「${label}」已创建` : '医生资料已创建';
          const en = label ? `Doctor "${label}" created successfully` : 'Doctor record created successfully';
          showToast(`${cn} / ${en}`, 'success');
          clearSearchCache('doctor');
          doctorAuto?.refresh('');
          if (r?.id) {
            const autoLabel = `${r.full_name || label || '—'} (${r.doctor_number || r.id})`;
            doctorAuto?.setValue(r.id, autoLabel);
          }
          const fields = [$('doc-no'), $('doc-name')];
          fields.forEach((f) => { if (f) f.value = ''; });
        } catch (e) {
          info('Doctor creation failed', e);
          showToast(extractErrorMessage(e, '创建医生失败 / Failed to create doctor'), 'error');
        }
      });
    }
    const btnCreateRx = $("create-rx");
    if (btnCreateRx && !btnCreateRx.dataset.bound) {
      btnCreateRx.dataset.bound = '1';
      btnCreateRx.addEventListener('click', async () => {
        const patientField = $('rx-patient-id');
        const doctorField = $('rx-doctor-id');
        const drugField = $('rx-drug-id');
        const qtyField = $('rx-qty');
        const patient = Number(patientField?.dataset.value || patientField?.value);
        const doctor = Number(doctorField?.dataset.value || doctorField?.value);
        const drug = Number(drugField?.dataset.value || drugField?.value);
        const qty = Number(qtyField?.value);
        const diag = sanitizeValue($("rx-diag").value) || '诊断 Diagnosis';

        if (!Number.isInteger(patient) || patient <= 0) {
          showToast('请选择有效的患者 / Select a valid patient', 'error');
          patientField?.focus();
          return;
        }
        if (!Number.isInteger(doctor) || doctor <= 0) {
          showToast('请选择有效的医生 / Select a valid doctor', 'error');
          doctorField?.focus();
          return;
        }
        if (!Number.isInteger(drug) || drug <= 0) {
          showToast('请选择有效的药品 / Select a valid drug', 'error');
          drugField?.focus();
          return;
        }
        if (!Number.isFinite(qty) || qty <= 0) {
          showToast('请填写正确的数量 / Enter a valid quantity', 'error');
          qtyField?.focus();
          return;
        }
        try {
          const now = new Date();
          const num = `RX-${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}${String(now.getHours()).padStart(2,'0')}${String(now.getMinutes()).padStart(2,'0')}${String(now.getSeconds()).padStart(2,'0')}`;
          const r = await apiFetch('/api/prescriptions/prescriptions/', {
            method: 'POST',
            body: {
              prescription_number: num,
              patient_id: patient,
              doctor_id: doctor,
              diagnosis: diag,
              items: [{ drug_id: drug, quantity_prescribed: qty, dosage_instructions: 'BID' }]
            }
          });
          info('Prescription created', r);
          const number = r?.prescription_number || num;
          const cn = `处方 ${number} 已创建`;
          const en = `Prescription ${number} created successfully`;
          showToast(`${cn} / ${en}`, 'success');
          clearSearchCache('patient');
          clearSearchCache('drug');
          patientAuto?.refresh('');
          drugAuto?.refresh('');
          patientAuto?.setValue('', '');
          drugAuto?.setValue('', '');
          if (doctorField && !doctorField.hasAttribute('readonly')) {
            doctorAuto?.setValue('', '');
          } else if (doctorField?.hasAttribute('readonly') && doctorProfile?.id) {
            const docLabel = `${doctorProfile.full_name || '—'} (${doctorProfile.doctor_number || doctorProfile.id})`;
            doctorAuto?.setValue(doctorProfile.id, docLabel);
          }
          if (qtyField) qtyField.value = '';
          const diagField = $('rx-diag');
          if (diagField) diagField.value = '';
          patientField?.blur();
          doctorField?.blur();
          drugField?.blur();
          await loadPrescriptionData(true);
        } catch (e) {
          info('Prescription creation failed', e);
          showToast(extractErrorMessage(e, '创建处方失败 / Failed to create prescription'), 'error');
        }
      });
    }
    const btnDispense = $("dispense");
    if (btnDispense && !btnDispense.dataset.bound) {
      btnDispense.dataset.bound = '1';
      btnDispense.addEventListener('click', async () => {
        const rxId = Number($("dispense-rx-id").value);
        if (!rxId) {
          showToast('请输入需要发药的处方ID / Enter the prescription ID to dispense', 'error');
          return;
        }
        try {
          const r = await apiFetch(`/api/prescriptions/prescriptions/${rxId}/dispense/`, { method: 'POST', body: {} });
          info('Prescription dispensed', r);
          const cn = `处方 ${rxId} 已完成发药`;
          const en = `Prescription ${rxId} dispensed successfully`;
          showToast(`${cn} / ${en}`, 'success');
          await loadPrescriptionData(true);
        } catch (e) {
          info('Dispense failed', e);
          showToast(extractErrorMessage(e, '发药失败 / Failed to dispense prescription'), 'error');
        }
      });
    }

    const searchInput = $('rx-search');
    if (searchInput && !searchInput.dataset.bound) {
      searchInput.dataset.bound = '1';
      searchInput.addEventListener('input', debounce((ev) => {
        state.prescriptions.search = ev.target.value;
        state.prescriptions.page = 1;
        applyPrescriptionFilters();
      }, 200));
    }
    const statusSelect = $('rx-status');
    if (statusSelect && !statusSelect.dataset.bound) {
      statusSelect.dataset.bound = '1';
      statusSelect.addEventListener('change', (ev) => {
        state.prescriptions.status = ev.target.value;
        state.prescriptions.page = 1;
        applyPrescriptionFilters();
      });
    }
    const pageSizeSelect = $('rx-page-size');
    if (pageSizeSelect && !pageSizeSelect.dataset.bound) {
      pageSizeSelect.dataset.bound = '1';
      pageSizeSelect.addEventListener('change', (ev) => {
        state.prescriptions.pageSize = Number(ev.target.value) || 10;
        state.prescriptions.page = 1;
        applyPrescriptionFilters();
      });
    }
    const refreshBtn = $('rx-refresh');
    if (refreshBtn && !refreshBtn.dataset.bound) {
      refreshBtn.dataset.bound = '1';
      refreshBtn.addEventListener('click', () => {
        showToast('正在刷新处方数据 / Refreshing prescriptions…', 'info', 1600);
        loadPrescriptionData(true);
      });
    }
    const prev = $('rx-prev');
    if (prev && !prev.dataset.bound) {
      prev.dataset.bound = '1';
      prev.addEventListener('click', () => {
        if (state.prescriptions.page > 1) {
          state.prescriptions.page -= 1;
          renderPrescriptionTable();
          renderPrescriptionPagination();
        }
      });
    }
    const nextBtn = $('rx-next');
    if (nextBtn && !nextBtn.dataset.bound) {
      nextBtn.dataset.bound = '1';
      nextBtn.addEventListener('click', () => {
        const totalPages = Math.max(1, Math.ceil(state.prescriptions.filtered.length / state.prescriptions.pageSize));
        if (state.prescriptions.page < totalPages) {
          state.prescriptions.page += 1;
          renderPrescriptionTable();
          renderPrescriptionPagination();
        }
      });
    }
    const tableBody = $('rx-table-body');
    if (tableBody && !tableBody.dataset.bound) {
      tableBody.dataset.bound = '1';
      tableBody.addEventListener('click', async (ev) => {
        const action = ev.target?.dataset?.action;
        const id = Number(ev.target?.dataset?.rxId);
        if (!action || !id) return;
        if (action === 'select-rx') {
          if (!state.prescriptions.permissions.canEdit) {
            showToast('当前角色无权编辑处方 / You do not have permission to edit prescriptions', 'warning');
            return;
          }
          const rx = findPrescriptionById(id);
          if (rx) populatePrescriptionForm(rx);
          return;
        }
        if (action === 'delete-rx') {
          if (!state.prescriptions.permissions.canDelete) {
            showToast('仅管理员可删除处方 / Only admins may delete prescriptions', 'error');
            return;
          }
          deleteSelectedPrescription(id);
          return;
        }
        if (action === 'cancel-rx') {
          await cancelPrescription(id);
          return;
        }
        if (action === 'dispense-rx') {
          await dispensePrescription(id);
          return;
        }
      });
    }
    const saveBtn = $('rx-save');
    if (saveBtn && !saveBtn.dataset.bound) {
      saveBtn.dataset.bound = '1';
      saveBtn.addEventListener('click', saveSelectedPrescription);
    }
    const cancelBtn = $('rx-cancel');
    if (cancelBtn && !cancelBtn.dataset.bound) {
      cancelBtn.dataset.bound = '1';
      cancelBtn.addEventListener('click', () => populatePrescriptionForm(null));
    }
    const deleteBtn = $('rx-delete');
    if (deleteBtn && !deleteBtn.dataset.bound) {
      deleteBtn.dataset.bound = '1';
      deleteBtn.addEventListener('click', () => {
        if (state.prescriptions.selected) deleteSelectedPrescription(state.prescriptions.selected);
        else showToast('请先选择一张处方 / Select a prescription first', 'error');
      });
    }

    await loadPrescriptionData();
  };

  pageInitializers.profile = async () => {
    const groups = getGroups();
    if (!groups.includes('Patient')) {
      showToast('当前角色无权访问个人资料 / Profile page is restricted to patients', 'error');
      navigate('403');
      return;
    }

    await loadPatientProfile(true);

    const saveBtn = $('profile-save');
    if (saveBtn && !saveBtn.dataset.bound) {
      saveBtn.dataset.bound = '1';
      saveBtn.addEventListener('click', async () => {
        if (state.profile.saving) return;
        const patient = state.profile.patient;
        if (!patient || !patient.id) {
          showToast('未找到患者档案，无法保存 / Patient profile missing', 'error');
          return;
        }
        const fieldConfig = {
          full_name: { id: 'profile-full-name', max: 100 },
          phone: { id: 'profile-phone', max: 60 },
          email: { id: 'profile-email', max: 120 },
          address: { id: 'profile-address', max: 200 },
          insurance_number: { id: 'profile-insurance', max: 120 },
          emergency_contact: { id: 'profile-emergency-contact', max: 100 },
          emergency_phone: { id: 'profile-emergency-phone', max: 60 },
        };
        const payload = {};
        Object.entries(fieldConfig).forEach(([field, cfg]) => {
          const el = $(cfg.id);
          if (!el) return;
          let value = sanitizeValue(el.value || '', cfg.max);
          if (!value) value = null;
          const currentRaw = patient[field] ?? null;
          const normalizedCurrent = currentRaw === '' ? null : currentRaw;
          if ((value ?? null) !== (normalizedCurrent ?? null)) {
            payload[field] = value;
          }
        });
        if (!Object.keys(payload).length) {
          showToast('没有任何修改需要保存 / No changes detected', 'info');
          return;
        }
        const originalText = saveBtn.textContent;
        try {
          state.profile.saving = true;
          saveBtn.disabled = true;
          saveBtn.textContent = '保存中… / Saving…';
          await apiFetch(`/api/prescriptions/patients/${patient.id}/`, {
            method: 'PATCH',
            body: payload,
          });
          profileCache.patient = null;
          await loadPatientProfile(true);
          showToast('个人资料已更新 / Profile updated', 'success');
          saveBtn.textContent = originalText;
        } catch (err) {
          info('Update profile failed', err);
          showToast(extractErrorMessage(err, '更新个人资料失败 / Failed to update profile'), 'error');
        } finally {
          state.profile.saving = false;
          saveBtn.disabled = false;
          saveBtn.textContent = originalText;
        }
      });
    }

    const refreshBtn = $('profile-refresh');
    if (refreshBtn && !refreshBtn.dataset.bound) {
      refreshBtn.dataset.bound = '1';
      refreshBtn.addEventListener('click', async () => {
        profileCache.patient = null;
        showToast('正在刷新个人资料 / Refreshing profile…', 'info', 1200);
        await loadPatientProfile(true);
      });
    }
  };

  pageInitializers.patients = async () => {
    const groups = getGroups();
    const root = document.querySelector('[data-page="patients"]');
    applyRoleVisibility(root, groups);
    if (!groups.some((role) => ['Admin', 'Doctor'].includes(role))) {
      showToast('当前角色无权查看患者信息 / You do not have permission to view patient data', 'error');
      return;
    }
    state.patients.canReset = groups.includes('Admin');
    state.patients.selected = null;
    const searchInput = $('patient-search');
    if (searchInput && !searchInput.dataset.bound) {
      searchInput.dataset.bound = '1';
      searchInput.addEventListener('input', debounce((ev) => {
        state.patients.search = ev.target.value;
        state.patients.page = 1;
        applyPatientFilters();
      }, 200));
    }
    const pageSizeSelect = $('patient-page-size');
    if (pageSizeSelect && !pageSizeSelect.dataset.bound) {
      pageSizeSelect.dataset.bound = '1';
      pageSizeSelect.addEventListener('change', (ev) => {
        state.patients.pageSize = Number(ev.target.value) || 10;
        state.patients.page = 1;
        applyPatientFilters();
      });
    }
    const refreshBtn = $('patient-refresh');
    if (refreshBtn && !refreshBtn.dataset.bound) {
      refreshBtn.dataset.bound = '1';
      refreshBtn.addEventListener('click', () => {
        showToast('正在刷新患者数据 / Refreshing patients…', 'info', 1600);
        loadPatientData(true);
      });
    }
    const prev = $('patient-prev');
    if (prev && !prev.dataset.bound) {
      prev.dataset.bound = '1';
      prev.addEventListener('click', () => {
        if (state.patients.page > 1) {
          state.patients.page -= 1;
          renderPatientsTable();
          renderPatientsPagination();
        }
      });
    }
    const nextBtn = $('patient-next');
    if (nextBtn && !nextBtn.dataset.bound) {
      nextBtn.dataset.bound = '1';
      nextBtn.addEventListener('click', () => {
        const totalPages = Math.max(1, Math.ceil(state.patients.filtered.length / state.patients.pageSize));
        if (state.patients.page < totalPages) {
          state.patients.page += 1;
          renderPatientsTable();
          renderPatientsPagination();
        }
      });
    }
    const tableBody = $('patient-table-body');
    if (tableBody && !tableBody.dataset.bound) {
      tableBody.dataset.bound = '1';
      tableBody.addEventListener('click', (ev) => {
        const action = ev.target?.dataset?.action;
        const id = Number(ev.target?.dataset?.patientId);
        if (!action || !id) return;
        if (action === 'view-patient') {
          const patient = state.patients.data.find((p) => p.id === id);
          if (patient) {
            renderPatientDetail(patient);
          }
        }
      });
    }
    const detailPanel = $('patient-detail');
    if (detailPanel && !detailPanel.dataset.bound) {
      detailPanel.dataset.bound = '1';
      detailPanel.addEventListener('click', async (ev) => {
        const button = ev.target?.closest('[data-action="reset-password"]');
        if (!button) return;
        if (!state.patients.canReset) {
          showToast('仅管理员可重置患者密码 / Only admins may reset passwords', 'error');
          return;
        }
        const patientId = Number(button.dataset.patientId || state.patients.selected?.id);
        if (!patientId) {
          showToast('请先选择患者 / Select a patient first', 'error');
          return;
        }
        const originalLabel = button.innerHTML;
        try {
          button.disabled = true;
          button.innerHTML = '重置中… / Resetting…';
          const result = await apiFetch(`/api/prescriptions/patients/${patientId}/reset-password/`, {
            method: 'POST',
          });
          const { username, password, patient } = result || {};
          const showUser = username || patient?.portal_username || '该患者';
          const pwd = password || '123456';
          showToast(`账号 ${showUser} 密码已重置为 ${pwd} / Password reset to ${pwd}`, 'success');
          if (patient && patient.id) {
            const normalizedPatient = {
              ...patient,
              gender_label: patient.gender_label
                || patient.gender_display
                || ({ M: '男 / Male', F: '女 / Female', Other: '其他 / Other' })[patient.gender] || patient.gender || '—',
              portal_initial_password: patient.portal_initial_password || pwd,
            };
            state.patients.data = state.patients.data.map((item) => (item.id === patient.id ? { ...item, ...normalizedPatient } : item));
            state.patients.selected = normalizedPatient;
            applyPatientFilters();
            renderPatientDetail(normalizedPatient);
          } else if (state.patients.selected) {
            state.patients.selected.portal_username = username || state.patients.selected.portal_username;
            state.patients.selected.portal_initial_password = pwd;
            renderPatientDetail(state.patients.selected);
          }
        } catch (err) {
          info('Reset patient password failed', err);
          showToast(extractErrorMessage(err, '重置密码失败 / Failed to reset password'), 'error');
        } finally {
          button.disabled = false;
          button.innerHTML = originalLabel;
        }
      });
    }
    await loadPatientData();
  };

  // init
  (async () => {
    // 确保首个页面就获得 CSRF Cookie
    try { await fetch('/api/accounts/csrf/', { credentials: 'include' }); } catch {}
    await updateMeUI();
    navigate();
  })();

  // Register page initializer
  authPageInitializers.register = () => {
    const btnBack = document.getElementById('go-login');
    if (btnBack) {
      btnBack.addEventListener('click', () => { location.hash = '#/login'; });
    }
    const form = document.getElementById('register-form');
    if (form) {
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const username = sanitizeValue(document.getElementById('reg-username').value, 100);
        const password = document.getElementById('reg-password').value;
        const full_name = sanitizeValue(document.getElementById('reg-fullname').value, 100);
        const patient_number = sanitizeValue(document.getElementById('reg-number').value, 50) || null;
        try {
          const r = await registerPatient({ username, password, full_name, patient_number });
          showToast('注册成功 / Registration successful', 'success');
          await updateMeUI();
          const d = defaultRouteFor(getGroups());
          location.hash = `#/${d}`;
          navigate(d);
        } catch (e) {
          info('Patient self-registration failed', e);
          showToast(extractErrorMessage(e, '注册失败 / Registration failed'), 'error');
        }
      });
    }
  };
})();


