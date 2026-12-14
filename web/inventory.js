import { action, api, choice, dateTime, field, form, liveFilter, money, node, note, notify, owner, panel, post, query, renderTable, table } from './ui.js';

export function customerForm(existing, onSave) {
  return form([
    field('Tên khách', 'name', { required: true, maxlength: 120, value: existing?.name ?? '' }),
    field('Số điện thoại', 'phone', { type: 'tel', inputmode: 'numeric', pattern: '[0-9]+', required: true, maxlength: 40, value: existing?.phone ?? '' }),
    field('Email khách', 'email', { type: 'email', value: existing?.email ?? '' }),
    field('Địa chỉ', 'address', { value: existing?.address ?? '' }),
  ], 'Lưu khách hàng', async (body, editor) => {
    if (!body.email) delete body.email;
    if (!existing && !body.address) delete body.address;
    const id = existing?._id;
    const customer = await api('/customers' + (id ? '/' + id : ''), { method: id ? 'PATCH' : 'POST', body });
    editor.reset();
    notify(customer.warnings?.length ? 'Đã lưu. Số điện thoại này đã có trong danh sách.' : 'Đã lưu khách hàng.');
    await onSave(customer);
  });
}

export async function customers() {
  const list = node('div');
  const editor = node('div');
  const history = node('div');
  let currentFilters = {};
  let refreshVersion = 0;
  async function refresh(filters = currentFilters) {
    currentFilters = filters;
    const version = ++refreshVersion;
    const records = await api('/customers' + query(filters));
    if (version !== refreshVersion) return;
    list.replaceChildren(renderTable(['Tên', 'Điện thoại', 'Thao tác'], records.map(customer => [
      customer.name, customer.phone,
      node('div', { className: 'actions' },
        customer.active === false ? null : action('Sửa khách', async () => {
          const record = await api('/customers/' + customer._id);
          editor.replaceChildren(node('h3', {}, 'Sửa hồ sơ khách'), customerForm(record, async () => {
            editor.replaceChildren();
            await refresh();
          }));
          editor.querySelector('input').focus();
        }),
        owner() ? action('Lịch sử mua hàng', async () => {
          const orders = await api('/orders/customer/' + customer._id);
          history.replaceChildren(node('h3', {}, 'Lịch sử · ' + customer.name),
            renderTable(['Ngày', 'Mã đơn', 'Mặt hàng', 'Tổng'], orders.map(order => [
              dateTime(order.createdAt), order.orderNumber,
              order.items.map(item => item.name + ' × ' + item.quantity).join(', '), money(order.total),
            ])));
        }) : null,
        owner() ? action(customer.active === false ? 'Hiện khi bán hàng' : 'Ẩn khỏi bán hàng', async () => {
          const active = customer.active === false;
          await api('/customers/' + customer._id + '/status', { method: 'PATCH', body: { active } });
          editor.replaceChildren();
          await refresh();
          notify(active ? 'Hồ sơ đã hiện lại khi bán hàng.' : 'Hồ sơ đã ẩn khỏi bán hàng.');
        }) : null),
    ])));
  }
  const filter = form([field('Tên hoặc số điện thoại', 'search', { maxlength: 120 }),
    ...(owner() ? [choice('Trạng thái hồ sơ', 'active', [['true', 'Hồ sơ đang dùng'], ['false', 'Đã ẩn khỏi bán hàng'], ['all', 'Tất cả hồ sơ']])] : [])],
  'Tìm khách', refresh);
  liveFilter(filter, data => refresh(data));
  const add = action('Thêm khách hàng', () => {
    editor.replaceChildren(node('h3', {}, 'Thêm khách hàng'), customerForm(null, async () => {
      editor.replaceChildren();
      filter.reset();
      await refresh({});
    }));
    editor.querySelector('input').focus();
  });
  await refresh();
  return panel('Khách hàng', filter, add, editor, list, history);
}

export async function categories() {
  const list = node('div');
  async function refresh() {
    const records = await api('/categories');
    list.replaceChildren(...records.map(category => node('div', { className: 'controls' },
      form([field('Tên danh mục', 'name', { value: category.name, maxlength: 120, required: true })],
        'Đổi tên', async data => {
          await api('/categories/' + category._id, { method: 'PATCH', body: data });
          await refresh();
          notify('Đã đổi tên danh mục.');
        }),
      action('Xóa danh mục', async () => {
        if (!window.confirm('Xóa danh mục ' + category.name + '?')) return;
        await api('/categories/' + category._id, { method: 'DELETE' });
        await refresh();
        notify('Đã xóa danh mục.');
      }))));
  }
  const create = form([field('Danh mục mới', 'name', { maxlength: 120, required: true })], 'Thêm danh mục', async (body, editor) => {
    await post('/categories', body);
    editor.reset();
    await refresh();
    notify('Đã thêm danh mục.');
  });
  await refresh();
  if (!list.children.length) list.append(note('Chưa có danh mục.'));
  return panel('Danh mục sản phẩm', create, list);
}

export async function catalogue() {
  let categories = await api('/categories');
  const list = node('div');
  const editor = node('div');
  const stockDetails = node('div');
  let filters = {};
  let refreshVersion = 0;
  const categoryOptions = () => categories.map(category => [category.name, category.name]);

  async function openEditor(product) {
    categories = await api('/categories');
    const selector = choice('Danh mục sản phẩm', 'category', [['', 'Chọn danh mục'], ...categoryOptions()], product?.category);
    selector.querySelector('select').required = true;
    editor.replaceChildren(node('h3', {}, product ? 'Sửa sản phẩm' : 'Thêm sản phẩm'), form([
      field('Tên sản phẩm', 'name', { required: true, value: product?.name ?? '' }),
      field('SKU', 'sku', { required: true, value: product?.sku ?? '' }),
      selector,
      field('Giá', 'price', { type: 'number', min: 0, step: '0.01', required: true, value: product?.price ?? '' }),
      field('Ngưỡng tồn thấp', 'lowStockThreshold', { type: 'number', min: 0, required: true, value: product?.lowStockThreshold ?? 5 }),
    ], 'Lưu sản phẩm', async body => {
      body.price = Number(body.price);
      body.lowStockThreshold = Number(body.lowStockThreshold);
      await api('/products' + (product ? '/' + product._id : ''), { method: product ? 'PATCH' : 'POST', body });
      editor.replaceChildren();
      await refresh();
      notify('Đã lưu sản phẩm.');
    }));
    editor.querySelector('input').focus();
  }

  async function showStock(product) {
    const path = '/products/' + product._id + '/stock';
    const movements = node('div');
    const updated = node('p', {}, 'Tồn hiện tại: ' + money(product.quantity));
    const history = async (filters = {}) => {
      const rows = await api(path + '/movements' + query(filters));
      movements.replaceChildren(renderTable(['Ngày', 'Loại', 'Số lượng', 'Lý do', 'Người thực hiện'], rows.map(item =>
        [dateTime(item.date), ({ in: 'Nhập kho', adjustment: 'Điều chỉnh', sale: 'Bán hàng' })[item.type] ?? item.type, money(item.quantity), item.reason ?? '—', item.userId])));
    };
    const change = operation => async (data, editor) => {
      const result = await post(path + '/' + operation, { ...data, quantity: Number(data.quantity) });
      updated.textContent = 'Tồn hiện tại: ' + money(result.quantity);
      editor.reset();
      await refresh();
      if (owner()) await history();
      notify('Đã cập nhật tồn kho.');
    };
    stockDetails.replaceChildren(node('h3', {}, 'Kho · ' + product.name), updated,
      form([field('Số lượng nhập', 'quantity', { type: 'number', min: 1, required: true })], 'Nhập kho', change('receive')));
    if (owner()) {
      stockDetails.append(
        form([field('Số lượng điều chỉnh (+/−)', 'quantity', { type: 'number', required: true }),
          field('Lý do', 'reason', { required: true, maxlength: 500 })], 'Điều chỉnh kho', change('adjust')),
        form([field('Từ ngày (UTC)', 'from', { type: 'date' }), field('Đến ngày (UTC)', 'to', { type: 'date' })], 'Lọc lịch sử kho', history),
        movements);
      await history();
    }
  }

  async function refresh(data = filters) {
    filters = data;
    const version = ++refreshVersion;
    const products = await api('/products' + query(data));
    if (version !== refreshVersion) return;
    const rows = products.map(product => {
      const deleted = product.recordStatus === 'DELETED';
      const actions = deleted ? [] : [action('Xem kho', () => showStock(product))];
      if (owner() && deleted) actions.push(action('Khôi phục', async () => {
        await api('/products/' + product._id + '/restore', { method: 'PATCH' });
        await refresh();
        notify('Đã khôi phục sản phẩm.');
      }));
      if (owner() && !deleted && product.active) actions.push(action('Sửa sản phẩm', () => openEditor(product)),
        action('Xóa', async () => {
          if (!window.confirm('Chuyển sản phẩm ' + product.name + ' vào danh sách đã xóa? Có thể khôi phục sau.')) return;
          await api('/products/' + product._id, { method: 'DELETE' });
          stockDetails.replaceChildren();
          await refresh();
        }));
      const fields = [product.name, product.sku, product.category, money(product.price),
        money(product.quantity), deleted ? 'Đã xóa' : product.lowStockAlert ? 'Low · Sắp hết' : product.status === 'Out' ? 'Out · Hết hàng' : product.status,
        node('div', { className: 'actions' }, actions)];
      return node('tr', { className: product.lowStockAlert || product.status === 'Out' ? 'low' : '' }, fields.map(value => node('td', {}, value)));
    });
    list.replaceChildren(rows.length ? table(['Sản phẩm', 'SKU', 'Danh mục', 'Giá', 'Tồn', 'Trạng thái', 'Thao tác'], rows) : note('Không tìm thấy sản phẩm.'));
  }

  const filter = form([field('Tên hoặc SKU', 'search', { maxlength: 120 }),
    choice('Danh mục lọc', 'category', [['', 'Tất cả'], ...categoryOptions()]),
    choice('Tồn kho', 'status', [['', 'Tất cả'], ['Current', 'Current'], ['Low', 'Low'], ['Out', 'Out']]),
    ...(owner() ? [choice('Trạng thái bản ghi', 'recordStatus', [['ACTIVE', 'Đang lưu'], ['DELETED', 'Đã xóa']])] : [])], 'Lọc sản phẩm', refresh);
  liveFilter(filter, data => refresh(data));
  await refresh();
  return panel('Sản phẩm và tồn kho', filter, owner() ? action('Thêm sản phẩm', () => openEditor()) : null, editor, list, stockDetails);
}
