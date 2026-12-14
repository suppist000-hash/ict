import { action, api, choice, dateTime, field, form, liveFilter, money, node, note, notify, owner, panel, paymentNames, post, query, renderTable, safe, table } from './ui.js';
import { customerForm } from './inventory.js';

const paymentOptions = [['', 'Chọn phương thức'], ...Object.entries(paymentNames)];
const payment = value => paymentNames[value] ?? 'Chưa ghi nhận';
const lineTable = order => table(['Mặt hàng', 'SL', 'Đơn giá', 'Thành tiền'], order.items.map(item =>
  [item.name, money(item.quantity), money(item.price), money(item.lineTotal)]));

function orderDetails(order) {
  return [note(order.orderNumber + ' · ' + dateTime(order.createdAt)),
    note('Khách: ' + (order.customerName ?? (order.customerId ? 'Khách đã lưu' : 'Vãng lai'))),
    note('Trạng thái: ' + (order.status === 'CANCELLED' ? 'Đã hủy' : 'Hoàn tất')),
    ...(order.status === 'CANCELLED' && order.cancellationReason ? [note('Lý do hủy: ' + order.cancellationReason)] : []),
    note('Thanh toán: ' + payment(order.paymentMethod)), lineTable(order),
    node('p', {}, node('strong', {}, 'Tổng: ' + money(order.total)))];
}

async function printInvoice(id, kind) {
  const bill = await api('/orders/' + id + '/invoice');
  const area = document.getElementById('print-area');
  area.className = kind;
  area.replaceChildren(node('article', { className: 'invoice' }, node('h2', {}, bill.storeName),
    note(bill.orderNumber + ' · ' + dateTime(bill.createdAt)), note('Thanh toán: ' + payment(bill.paymentMethod)),
    lineTable(bill), node('p', {}, node('strong', {}, 'Tổng: ' + money(bill.total)))));
  const styles = node('link', { rel: 'stylesheet', media: 'print', href: kind === 'receipt' ? './print-receipt.css' : './print-a4.css' });
  const ready = new Promise((resolve, reject) => {
    styles.addEventListener('load', resolve, { once: true });
    styles.addEventListener('error', () => reject(new Error('Không tải được định dạng in.')), { once: true });
  });
  document.head.append(styles);
  try {
    await ready;
    area.hidden = false;
    window.print();
  } finally {
    area.hidden = true;
    styles.remove();
    area.replaceChildren();
  }
}

function invoiceButtons(order) {
  if (order.status === 'CANCELLED') return null;
  return node('div', { className: 'actions' },
    action('In A4', () => printInvoice(order._id, 'a4')),
    action('In khổ 80 mm', () => printInvoice(order._id, 'receipt')));
}

export async function checkout() {
  let products = [];
  let customer = null;
  let searchTimeout;
  let searching;
  const cart = new Map();
  const result = node('div', { className: 'search-results', 'aria-live': 'polite' });
  const selected = node('p', {}, 'Khách vãng lai');
  const search = field('Tên hoặc điện thoại khách', 'search', { maxlength: 120, autocomplete: 'off' });
  const input = search.querySelector('input');
  const lines = node('div');
  const receipt = node('div', { id: 'saved-order' });
  const productPicker = choice('Sản phẩm', 'product', []);
  const productSelect = productPicker.querySelector('select');
  const paymentPicker = choice('Phương thức thanh toán', 'paymentMethod', paymentOptions);
  paymentPicker.querySelector('select').required = true;

  function chooseCustomer(record) {
    customer = record;
    selected.textContent = record ? 'Khách: ' + record.name : 'Khách vãng lai';
    input.value = '';
    result.replaceChildren();
    clearTimeout(searchTimeout);
    searching?.abort();
  }

  input.addEventListener('input', () => {
    clearTimeout(searchTimeout);
    searching?.abort();
    const term = input.value.trim();
    result.replaceChildren();
    if (!term) return;
    const controller = new AbortController();
    searching = controller;
    searchTimeout = setTimeout(safe(async () => {
      const customers = await api('/customers' + query({ search: term }), { signal: controller.signal });
      if (controller.signal.aborted || !result.isConnected) return;
      result.replaceChildren(...customers.map(record => action(record.name + ' · ' + record.phone, () => chooseCustomer(record))));
      if (!customers.length) result.append(note('Không tìm thấy khách.'), action('Thêm khách hàng', () => {
        const suggested = /^\+?\d/.test(term) ? { phone: term } : { name: term };
        const editor = customerForm(suggested, chooseCustomer);
        result.replaceChildren(editor);
        editor.querySelector('input').focus();
      }));
    }), 220);
  });

  const reloadProducts = async () => {
    products = (await api('/products')).filter(product => product.quantity > 0);
    productSelect.replaceChildren(...products.map(product => node('option', { value: product._id }, product.name + ' · ' + money(product.price))));
    add.disabled = !products.length;
  };
  const estimate = node('p', {}, 'Tổng dự kiến: 0');
  const refreshTotal = () => {
    const cents = [...cart.values()].reduce((total, line) => total + Math.round(line.product.price * (line.quantity || 0) * 100), 0);
    estimate.textContent = 'Tổng dự kiến: ' + money(cents / 100);
    submit.disabled = !cart.size;
    submit.dataset.disabled = String(!cart.size);
  };
  function showLines() {
    lines.replaceChildren(...[...cart.values()].map(line => {
      const quantity = field('Số lượng · ' + line.product.name, 'quantity', { type: 'number', min: 1, required: true, value: line.quantity });
      quantity.querySelector('input').addEventListener('input', event => {
        line.quantity = event.target.valueAsNumber;
        refreshTotal();
      });
      return node('div', { className: 'controls' }, quantity, action('Bỏ dòng', () => {
        cart.delete(line.product._id);
        showLines();
      }));
    }));
    refreshTotal();
  }

  const sale = form([lines, estimate, paymentPicker], 'Hoàn tất đơn', async ({ paymentMethod }, editor) => {
    if (!cart.size) return;
    const items = [...cart.values()].map(line => ({ productId: line.product._id, quantity: line.quantity }));
    const order = await post('/orders', { customerId: customer?._id ?? null, items, paymentMethod });
    receipt.replaceChildren(node('h3', {}, 'Đã lưu đơn'), ...orderDetails(order), invoiceButtons(order));
    chooseCustomer(null);
    cart.clear();
    editor.reset();
    showLines();
    await reloadProducts();
    notify('Đã tạo đơn ' + order.orderNumber);
  });
  const submit = sale.querySelector('[type=submit]');
  const add = action('Thêm sản phẩm vào đơn', () => {
    const product = products.find(row => row._id === productSelect.value);
    if (!product) return;
    const current = cart.get(product._id);
    cart.set(product._id, { product, quantity: current ? (current.quantity || 0) + 1 : 1 });
    showLines();
  });

  await reloadProducts();
  showLines();
  return panel('Tạo đơn bán hàng', search, result, selected, action('Khách vãng lai', () => chooseCustomer(null)),
    node('div', { className: 'controls' }, productPicker, add), sale, receipt);
}

async function orderEditor(order, onSaved) {
  const [customerResult, products] = await Promise.all([
    api('/customers?page=1&limit=100&active=true'), api('/products'),
  ]);
  const lines = order.items.map(item => ({ productId: item.productId, name: item.name, sku: item.sku, price: item.price, quantity: item.quantity }));
  const customerOptions = [['__keep__', order.customerId ? `Giữ khách hiện tại · ${order.customerName || 'Khách đã lưu'}` : 'Giữ khách vãng lai'], ['', 'Khách vãng lai'], ...customerResult.items.map(customer => [customer._id, customer.name + ' · ' + customer.phone])];
  const customerPicker = choice('Khách hàng', 'customerId', customerOptions, '__keep__');
  const paymentPicker = choice('Phương thức thanh toán', 'paymentMethod', Object.entries(paymentNames), order.paymentMethod);
  const lineRows = node('div');
  const productPicker = choice('Thêm sản phẩm', 'newProduct', [['', 'Chọn sản phẩm'], ...products.filter(product => product.active !== false).map(product => [product._id, product.name + ' · ' + product.sku])]);
  function renderLines() {
    lineRows.replaceChildren(...lines.map((item, index) => {
      const qty = field(item.name + ' · ' + item.sku + ' (0 để bỏ dòng)', 'quantity_' + index, { type: 'number', min: 0, step: 1, required: true, value: item.quantity });
      return node('div', { className: 'controls' }, qty, action('Bỏ dòng', () => { lines.splice(index, 1); renderLines(); }));
    }));
  }
  renderLines();
  const addProduct = action('Thêm mặt hàng', () => {
    const product = products.find(item => item._id === productPicker.querySelector('select').value);
    if (!product) return;
    const line = lines.find(item => item.productId === product._id);
    if (line) line.quantity += 1;
    else lines.push({ productId: product._id, name: product.name, sku: product.sku, price: product.price, quantity: 1 });
    renderLines();
  });
  return form([customerPicker, paymentPicker, lineRows, node('div', { className: 'controls' }, productPicker, addProduct)], 'Lưu thay đổi', async (data, editor) => {
    const items = lines.map((item, index) => ({ productId: item.productId, quantity: Number(data['quantity_' + index]) })).filter(item => item.quantity > 0);
    if (!items.length) throw new Error('Đơn cần ít nhất một mặt hàng.');
    const body = { paymentMethod: data.paymentMethod, items };
    if (data.customerId !== '__keep__') body.customerId = data.customerId || null;
    await api('/orders/' + order._id, { method: 'PATCH', body });
    await onSaved();
  });
}

export async function orders() {
  const list = node('div');
  const pager = node('div', { className: 'actions' });
  const details = node('section', { id: 'order-details' });
  let filters = {};
  let currentPage = 1;
  let version = 0;
  let detailsVersion = 0;

  async function showDetails(id) {
    const current = ++detailsVersion;
    const order = await api('/orders/' + id);
    if (current !== detailsVersion) return;
    const cancelled = order.status === 'CANCELLED';
    const actions = cancelled ? [] : [invoiceButtons(order)];
    if (owner() && !cancelled) {
      actions.push(action('Sửa đơn', async () => {
        details.replaceChildren(node('h3', {}, 'Sửa đơn ' + order.orderNumber), await orderEditor(order, async () => {
          await load(currentPage);
          await showDetails(id);
          notify('Đã cập nhật đơn và điều chỉnh tồn kho.');
        }));
      }), action('Hủy đơn', async () => {
        const reason = window.prompt('Lý do hủy đơn (có thể để trống):', '');
        if (reason === null) return;
        await api('/orders/' + id + '/cancel', { method: 'POST', body: { reason } });
        await load(currentPage);
        await showDetails(id);
        notify('Đã hủy đơn và hoàn tồn kho.');
      }));
    }
    details.replaceChildren(node('h3', {}, 'Chi tiết đơn'), ...orderDetails(order), ...actions);
  }

  async function load(page) {
    currentPage = page;
    const current = ++version;
    const data = await api('/orders' + query({ ...filters, page }));
    if (current !== version) return;
    list.replaceChildren(renderTable(['Mã đơn', 'Ngày', 'Khách', 'Thanh toán', 'Tổng'], data.items.map(order => [
      action(order.orderNumber, () => showDetails(order._id)),
      dateTime(order.createdAt), order.customerName ?? (order.customerId ? 'Khách đã lưu' : 'Vãng lai'),
      payment(order.paymentMethod), money(order.total),
    ]), 'Không tìm thấy đơn.'));
    const pages = Math.min(10000, Math.max(1, Math.ceil(data.total / data.limit)));
    const controls = [note('Trang ' + data.page + ' / ' + pages + ' · ' + data.total + ' đơn'),
      data.page > 1 ? action('Trang trước', () => load(data.page - 1)) : null,
      data.page < pages ? action('Trang sau', () => load(data.page + 1)) : null];
    pager.replaceChildren(...controls.filter(Boolean));
  }
  async function applyFilters(data) {
    if (query(data) !== query(filters)) {
      detailsVersion++;
      details.replaceChildren();
    }
    filters = data;
    await load(1);
  }

  const search = form([field('Mã đơn', 'number', { maxlength: 80 }),
    field('Tên khách', 'customer', { maxlength: 120 }),
    field('Từ ngày', 'from', { type: 'date' }), field('Đến ngày', 'to', { type: 'date' }),
    choice('Trạng thái', 'status', [['all', 'Mọi trạng thái'], ['COMPLETED', 'Hoàn tất'], ['CANCELLED', 'Đã hủy']], 'all')], 'Tìm đơn', applyFilters);
  liveFilter(search, applyFilters);
  await load(1);
  return panel('Danh sách đơn hàng', search, list, pager, details);
}
