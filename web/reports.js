import { action, api, choice, field, form, money, node, note, owner, panel, query, renderTable } from './ui.js';

function salesChart(points) {
  const width = 600, height = 160, marginX = width / 14, marginY = 15;
  const canvas = node('canvas', { width, height, 'aria-hidden': 'true' });
  const area = node('div', { className: 'chart' }, canvas);
  const ctx = canvas.getContext('2d');
  const max = Math.max(1, ...points.map(point => point.amount));
  const tip = node('p', { className: 'tooltip', role: 'status' }, 'Chọn một điểm để xem ngày và doanh thu.');
  const coords = points.map(({ amount }, index) => [
    marginX + index * (width / 7),
    height - marginY - (amount / max) * (height - 2 * marginY),
  ]);
  ctx.strokeStyle = '#dbe6e2';
  for (let i = 0; i < 4; i++) {
    const y = marginY + i * (height - 2 * marginY) / 3;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#176057';
  ctx.lineWidth = 3;
  ctx.beginPath();
  coords.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.stroke();
  points.forEach(({ date, amount }, index) => {
    const label = date + ' · ' + money(amount);
    const dot = node('button', { className: 'dot', type: 'button', title: label, 'aria-label': label });
    const [x, y] = coords[index];
    dot.style.left = (x / width * 100) + '%';
    dot.style.top = (y / height * 100) + '%';
    for (const event of ['focus', 'mouseenter', 'click']) dot.addEventListener(event, () => { tip.textContent = label; });
    area.append(dot);
  });
  return node('section', {}, node('h3', {}, 'Doanh số 7 ngày'), area,
    node('div', { className: 'chart-labels' }, points.map(point => node('span', {}, point.date.slice(5)))), tip);
}

function stockChart(report) {
  const palette = ['#176559', '#007cb5', '#b6522a', '#74529c', '#b47c0e', '#479578', '#46608e', '#a34864'];
  let start = 0;
  const gradient = [];
  const rows = report.categories.map(({ category, quantity, share }, i) => {
    const color = palette[i % palette.length];
    if (quantity > 0) {
      gradient.push(color + ' ' + start + '% ' + (start + share * 100) + '%');
      start += share * 100;
    }
    const swatch = node('span', { className: 'swatch' });
    swatch.style.backgroundColor = color;
    return node('li', {}, swatch, category + ' · ' + money(quantity) + ' · ' + (share * 100).toLocaleString('vi-VN', { maximumFractionDigits: 2 }) + '%');
  });
  const ring = node('div', { className: 'donut', 'aria-hidden': 'true' }, node('span', {}, money(report.totalStock) + ' đơn vị'));
  if (gradient.length) ring.style.background = 'conic-gradient(' + gradient.join(', ') + ')';
  return node('section', {}, node('h3', {}, 'Tồn kho theo danh mục'), ring, rows.length ? node('ul', {}, rows) : note('Chưa có tồn kho.'));
}

export async function dashboard() {
  const isOwner = owner();
  const [kpis, trend, stock] = await Promise.all([
    api('/reports/dashboard'), isOwner && api('/reports/sales-trend'), isOwner && api('/reports/stock-by-category'),
  ]);
  const cards = [['Tổng sản phẩm', kpis.totalProducts], ['Sản phẩm tồn thấp', kpis.lowStockItems]];
  if (isOwner) cards.push(['Doanh số hôm nay', kpis.todaySales], ['Tổng doanh thu', kpis.totalRevenue]);
  const counters = cards.map(([label, value]) => node('div', { className: 'kpi' }, label, node('strong', {}, money(value))));
  return panel('Tổng quan', node('div', { className: 'cards' }, counters),
    isOwner ? node('div', { className: 'grid' }, salesChart(trend.points), stockChart(stock)) : null);
}

function download(report) {
  const content = ['Ngày bắt đầu kỳ,Số đơn,Doanh thu',
    ...report.rows.map(row => [row.date, row.orders, row.revenue.toFixed(2)].join(',')),
    ['Tổng', report.totalOrders, report.totalRevenue.toFixed(2)].join(','),
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', content, '\r\n'], { type: 'text/csv;charset=utf-8' }));
  const link = node('a', { href: url, download: 'doanh-thu.csv' });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function reports() {
  const revenueResult = node('div', { id: 'revenue-result' });
  const topResult = node('div', { id: 'top-result' });
  const revenue = async (filters = {}) => {
    const report = await api('/reports/revenue' + query(filters));
    revenueResult.replaceChildren(
      note(report.from + ' → ' + report.to + ' · ' + report.totalOrders + ' đơn · Tổng ' + money(report.totalRevenue)),
      renderTable(['Ngày bắt đầu kỳ', 'Số đơn', 'Doanh thu'], report.rows.map(row => [row.date, String(row.orders), money(row.revenue)])),
      action('Tải CSV', () => download(report)),
    );
    revenueForm.elements.from.value = report.from;
    revenueForm.elements.to.value = report.to;
  };
  const top = async (filters = {}) => {
    const report = await api('/reports/top-products' + query(filters));
    topResult.replaceChildren(note(report.from + ' → ' + report.to),
      renderTable(['Sản phẩm', 'Đã bán', 'Doanh thu'], report.items.map(item => [item.product + ' · ' + item.sku, money(item.unitsSold), money(item.revenue)])));
  };
  const revenueForm = form([choice('Theo kỳ', 'period', [['day', 'Ngày'], ['week', 'Tuần'], ['month', 'Tháng']]),
    field('Từ ngày', 'from', { type: 'date' }), field('Đến ngày', 'to', { type: 'date' })], 'Xem doanh thu', revenue);
  const from = field('Từ ngày', 'from', { type: 'date' });
  const to = field('Đến ngày', 'to', { type: 'date' });
  const topForm = form([choice('Phạm vi', 'period', [['7d', '7 ngày'], ['30d', '30 ngày'], ['custom', 'Tùy chỉnh']]), from, to],
    'Xem sản phẩm bán chạy', top);
  const selectPeriod = () => {
    const custom = topForm.elements.period.value === 'custom';
    for (const label of [from, to]) {
      label.hidden = !custom;
      label.querySelector('input').disabled = !custom;
      label.querySelector('input').required = custom;
    }
  };
  topForm.elements.period.addEventListener('change', selectPeriod);
  selectPeriod();
  await Promise.all([revenue(), top()]);
  return [panel('Báo cáo doanh thu', revenueForm, revenueResult), panel('Top 5 sản phẩm bán chạy', topForm, topResult)];
}
