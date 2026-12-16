export const session = { token: null, user: null };
export const money = value => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(value);
export const dateTime = value => value ? new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—';

export function node(tag, attrs = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined) continue;
    if (key in element && !key.startsWith('aria')) element[key] = value;
    else element.setAttribute(key, value);
  }
  element.append(...children.flat().filter(child => child !== null && child !== undefined));
  return element;
}

export function notify(message = '', isError = false) {
  const box = document.getElementById('message');
  box.textContent = message;
  box.classList.toggle('error', isError);
}

export function safe(action) {
  return async (...args) => {
    try { await action(...args); }
    catch (error) { if (error.name !== 'AbortError') notify(error.message, true); }
  };
}

export async function api(path, { method = 'GET', body, signal } = {}) {
  const headers = {};
  if (session.token) headers.Authorization = 'Bearer ' + session.token;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch('/api' + path, { method, headers, body: JSON.stringify(body), signal });
  if (response.status === 204) return;
  const result = await response.json();
  if (!response.ok) {
    if (result.code === 'DUPLICATE_PHONE') throw new Error('Số điện thoại này đã được dùng bởi khách hàng khác.');
    if (result.availableQuantity !== undefined) throw new Error('Không đủ hàng. Tồn hiện tại: ' + result.availableQuantity);
    if (response.status === 401 && !path.startsWith('/auth/change-password')) {
      if (session.token) document.dispatchEvent(new Event('session-ended'));
      throw new Error('Thông tin đăng nhập sai hoặc phiên đã hết hạn.');
    }
    const fields = result.errors?.map(error => error.field).join(', ');
    throw new Error(fields ? 'Kiểm tra dữ liệu tại: ' + fields : result.message || 'Yêu cầu không thành công.');
  }
  return result;
}

export const post = (path, body) => api(path, { method: 'POST', body });
export const query = data => '?' + new URLSearchParams(Object.entries(data).filter(([, value]) => value !== '' && value !== undefined));

export function action(label, handler, primary = false) {
  const button = node('button', { type: 'button', className: primary ? 'primary' : '' }, label);
  button.addEventListener('click', safe(async () => {
    button.disabled = true;
    try { await handler(); }
    finally { button.disabled = false; }
  }));
  return button;
}

export function field(label, name, attributes = {}) {
  const input = node('input', { name, ...attributes });
  if (attributes.type !== 'password') return node('label', {}, label, input);
  const toggle = node('button', { type: 'button', className: 'password-visibility', 'aria-label': 'Hiện mật khẩu', 'aria-pressed': 'false' }, 'Hiện');
  toggle.addEventListener('click', () => {
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    toggle.textContent = visible ? 'Ẩn' : 'Hiện';
    toggle.setAttribute('aria-label', visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
    toggle.setAttribute('aria-pressed', String(visible));
    input.focus();
  });
  return node('label', {}, label, node('span', { className: 'password-control' }, input, toggle));
}

export function choice(label, name, options, value) {
  const select = node('select', { name }, options.map(([id, title]) => node('option', { value: id }, title)));
  if (value !== undefined) select.value = value;
  return node('label', {}, label, select);
}

export function form(fields, label, onSubmit) {
  const submit = node('button', { type: 'submit', className: 'primary' }, label);
  const form = node('form', { className: 'controls' }, fields, submit);
  form.addEventListener('submit', safe(async event => {
    event.preventDefault();
    if (submit.disabled) return;
    notify();
    submit.disabled = true;
    try { await onSubmit(Object.fromEntries(new FormData(form)), form); }
    finally { submit.disabled = submit.dataset.disabled === 'true'; }
  }));
  return form;
}

export function liveFilter(form, onChange) {
  let timer;
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      try { await onChange(Object.fromEntries(new FormData(form))); }
      catch (error) { notify(error.message, true); }
    }, 100);
  };
  form.addEventListener('input', event => {
    if (event.target instanceof HTMLInputElement && !event.isComposing) schedule();
  });
  form.addEventListener('compositionstart', () => clearTimeout(timer));
  form.addEventListener('compositionend', schedule);
  form.addEventListener('change', schedule);
  form.addEventListener('submit', () => clearTimeout(timer), { capture: true });
}

export function table(headers, rows) {
  return node('div', { className: 'table-scroll' }, node('table', {},
    node('thead', {}, node('tr', {}, headers.map(title => node('th', { scope: 'col' }, title)))),
    node('tbody', {}, rows.map(row => {
      if (row instanceof HTMLTableRowElement) return row;
      return node('tr', {}, row.map(item => node('td', {}, item)));
    })),
  ));
}

export const panel = (title, ...children) => node('section', { className: 'panel' }, node('h2', {}, title), children);
export const note = message => node('p', { className: 'muted' }, message);
export const owner = () => session.user?.role === 'Owner';
export const renderTable = (headers, rows, empty = 'Không có dữ liệu.') => rows.length ? table(headers, rows) : note(empty);
export const paymentNames = { cash: 'Tiền mặt', card: 'Thẻ', bank_transfer: 'Chuyển khoản' };
