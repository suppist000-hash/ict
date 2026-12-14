const API=localStorage.getItem('salesflow_api')||`http://${window.location.hostname||'localhost'}:3000/api`;
const state={ token: localStorage.getItem('salesflow_token'),user: JSON.parse(localStorage.getItem('salesflow_user')||'null'),page: 'dashboard',products: [],categories: [],customers: [],customerPage:1,customerLimit:20,customerTotal:0,customerTotalPages:0,customerQuery:'',customerState:'active',orders: [],recentOrders: [],orderPage:1,orderLimit:20,orderTotal:0,orderTotalPages:0,orderSearch:'',orderSummary:{total:0,completed:0,cancelled:0,revenue:0},reportDashboard:null,salesTrend:null,stockByCategory:null,revenueReport:null,topProductsReport:null,revenueFilters:{period:'day',from:'',to:''},topFilters:{period:'7d',from:'',to:''},reportLoading:false,orderCustomerOptions:[],orderCustomerSearch:'',orderEdit:null,query: '',category: 'all',stock: 'all',productState: 'active',orderFilter: 'all',cart: [],orderCustomer: '',detail: null,authMode: 'login' };
const app=document.querySelector('#app');
const esc=v => String(v??'').replace(/[&<>"']/g,c => ({ '&': '&amp;','<': '&lt;','>': '&gt;','"': '&quot;',"'": '&#39;' }[c]));
const idOf=x => x?._id||x?.id||'';
const searchKey=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase();
const money=n => new Intl.NumberFormat('vi-VN',{ style: 'currency',currency: 'VND',maximumFractionDigits: 0 }).format(Number(n)||0);
const date=v => v? new Intl.DateTimeFormat('vi-VN',{ dateStyle: 'medium' }).format(new Date(v)):'—';
const initials=s => (s||'?').split(/\s+/).slice(-2).map(x => x[0]).join('').toUpperCase();
const toast=(msg,centered=false) => { const t=document.querySelector('#toast'); t.innerHTML=`<span>${esc(msg)}</span><button class="toast-close" type="button" aria-label="Đóng thông báo">×</button>`; t.classList.toggle('centered',centered); t.classList.add('show'); t.querySelector('.toast-close').onclick=() => { t.classList.remove('show','centered'); clearTimeout(toast.timer); }; clearTimeout(toast.timer); toast.timer=setTimeout(() => { t.classList.remove('show','centered'); },3000); };
async function api(path,options={}) { const headers={ 'Content-Type': 'application/json',...(state.token? { Authorization: `Bearer ${state.token}` }:{}) }; let res; try { res=await fetch(`${API}${path}`,{ ...options,headers: { ...headers,...options.headers } }); } catch { throw new Error(`Không kết nối được API tại ${API}. Hãy kiểm tra backend và cấu hình CORS.`); } const data=await res.json().catch(() => ({})); if(!res.ok) throw new Error(Array.isArray(data.message)?data.message.join(', '):(data.message||`Yêu cầu thất bại (${res.status}).`)); return data; }
function renderLanding() {
  app.innerHTML=`<div class="landing"><header class="landing-nav"><div class="brand"><span class="brand-mark">S</span><span>salesflow</span></div><nav class="landing-actions"><button class="landing-login" id="landingLogin">Đăng nhập</button><button class="primary" id="landingRegister">Đăng ký</button></nav></header><main class="landing-main"><section class="landing-copy"><span class="landing-kicker"><i></i> QUẢN LÝ BÁN HÀNG DỄ DÀNG</span><h1>Mọi hoạt động bán hàng,<br><em>trong tầm tay.</em></h1><p>Theo dõi đơn hàng, sản phẩm và khách hàng trên một không gian làm việc rõ ràng. Tập trung vào việc phát triển cửa hàng của bạn.</p><div class="landing-cta"><button class="primary" id="heroRegister">Bắt đầu miễn phí <span>→</span></button><button class="landing-secondary" id="heroLogin">Tôi đã có tài khoản</button></div><div class="landing-proof"><div class="proof-avatars"><span>NA</span><span>MT</span><span>HL</span></div><span>Quản lý cửa hàng <b>gọn gàng hơn mỗi ngày</b></span></div></section><section class="landing-preview" aria-label="Minh họa bảng điều khiển Salesflow"><div class="preview-glow"></div><div class="preview-card"><div class="preview-top"><div><span class="preview-label">TỔNG QUAN CỬA HÀNG</span><h2>Chào mừng trở lại 👋</h2></div><span class="preview-dots">•••</span></div><div class="preview-stats"><article><span>Doanh thu</span><b>₫48.250.000</b><small>↗ 12,8% tháng này</small></article><article><span>Đơn hàng</span><b>128</b><small>↗ 8 đơn hôm nay</small></article></div><div class="preview-chart"><div class="chart-heading"><b>Hoạt động bán hàng</b><span>7 ngày qua</span></div><div class="chart-bars"><i style="--bar:38%"></i><i style="--bar:62%"></i><i style="--bar:48%"></i><i style="--bar:78%"></i><i style="--bar:56%"></i><i style="--bar:92%"></i><i style="--bar:70%"></i></div><div class="chart-days"><span>T2</span><span>T3</span><span>T4</span><span>T5</span><span>T6</span><span>T7</span><span>CN</span></div></div><div class="preview-bottom"><span><i></i> Đơn hàng mới</span><b>+ 24 đơn tuần này</b></div></div><div class="floating-note"><span>✓</span><div><b>Đơn hàng đã tạo</b><small>Cập nhật tồn kho tự động</small></div></div></section></main><footer class="landing-footer"><span>© Salesflow</span><span>Một không gian làm việc cho cửa hàng của bạn</span></footer></div>`;
  document.querySelector('#landingLogin').onclick=() => startAuth('login');
  document.querySelector('#landingRegister').onclick=() => startAuth('register');
  document.querySelector('#heroRegister').onclick=() => startAuth('register');
  document.querySelector('#heroLogin').onclick=() => startAuth('login');
}
function startAuth(mode='login') { state.authMode=mode; renderAuth(); }

function renderAuth() {  
const reg=state.authMode==='register'; app.innerHTML=`<div class="auth"><section class="auth-form"><div class="auth-box"><div class="brand"><span class="brand-mark">S</span><span>salesflow</span></div><h1>${reg? 'Tạo tài khoản':'Chào mừng trở lại'}</h1><p class="sub">${reg? 'Bắt đầu quản lý hoạt động bán hàng của bạn.':'Đăng nhập để tiếp tục vào không gian làm việc.'}</p><form id="authForm" novalidate>${reg? `<div class="field"><label>Họ và tên</label><input name="name" required minlength="2" placeholder="Nguyen Van A" /></div>`:''}<div class="field"><label>Email</label><input name="email" type="email" required placeholder="ban@email.com" /></div><div class="field"><label for="authPassword">Mật khẩu</label><div class="password-input"><input id="authPassword" name="password" type="password" required minlength="${reg? 6:1}" placeholder="${reg? 'Ít nhất 6 ký tự':'••••••••'}" /><button class="password-toggle" id="togglePassword" type="button" aria-label="Hiện mật khẩu" aria-pressed="false"><svg class="eye-open" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg><svg class="eye-closed" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.1 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7a10 10 0 0 0 4-.8"/></svg></button></div>${reg? '<p class="field-hint">Mật khẩu phải có ít nhất 6 ký tự.</p>':''}<p id="loginError" class="auth-error" role="alert" aria-live="polite" hidden></p></div><button class="primary wide" type="submit">${reg? 'Tạo tài khoản':'Đăng nhập'} <span>→</span></button></form><div class="auth-switch">${reg? 'Đã có tài khoản?':'Chưa có tài khoản?'} <button class="link-btn" id="switchAuth">${reg? 'Đăng nhập':'Đăng ký'}</button></div></div></section><aside class="auth-art"><div class="art-content"><div class="eyebrow">Salesflow · Quản lý bán hàng</div><h2>Mọi hoạt động bán hàng, trong tầm tay.</h2><p>Theo dõi đơn hàng, sản phẩm và khách hàng trên một không gian làm việc rõ ràng, gọn gàng.</p><div class="art-stats"><div class="art-stat"><b>Đơn hàng</b><span>Theo dõi tập trung</span></div><div class="art-stat"><b>Tồn kho</b><span>Cập nhật tức thì</span></div><div class="art-stat"><b>Khách hàng</b><span>Chăm sóc tốt hơn</span></div></div></div></aside></div>`;
  const password=document.querySelector('#authPassword'),togglePassword=document.querySelector('#togglePassword'); togglePassword.onclick=() => { const visible=password.type==='password'; password.type=visible?'text':'password'; togglePassword.setAttribute('aria-label',visible?'Ẩn mật khẩu':'Hiện mật khẩu'); togglePassword.setAttribute('aria-pressed',String(visible)); }; password.oninput=() => { const error=document.querySelector('#loginError'); if(error) { error.hidden=true; error.textContent=''; password.removeAttribute('aria-invalid'); } };
  document.querySelector('#switchAuth').onclick=() => startAuth(reg? 'login':'register'); document.querySelector('#authForm').onsubmit=async e => { e.preventDefault(); const fd=new FormData(e.currentTarget),body=Object.fromEntries(fd),loginError=document.querySelector('#loginError'); if(loginError) { loginError.hidden=true; loginError.textContent=''; } try { if(reg) { await api('/auth/register',{ method: 'POST',body: JSON.stringify(body) }); toast('Tạo tài khoản thành công. Hãy đăng nhập.'); startAuth('login'); } else { const out=await api('/auth/login',{ method: 'POST',body: JSON.stringify(body) }); state.token=out.accessToken; state.user=out.user; localStorage.setItem('salesflow_token',state.token); localStorage.setItem('salesflow_user',JSON.stringify(state.user)); await openWorkspace(); } } catch(err) { if(!reg&&loginError) { loginError.textContent=err.message; loginError.hidden=false; if(/email|password|mật khẩu|đăng nhập/i.test(err.message)) password.setAttribute('aria-invalid','true'); } else toast(err.message); } };
}
async function loadCurrentUser() { const current=await api('/auth/me'); state.user={...state.user,...current}; localStorage.setItem('salesflow_user',JSON.stringify(state.user)); }
let customerRequest = 0;
let orderRequest = 0;

async function loadCustomers() {
  const current = ++customerRequest;
  const active = { active: 'true', inactive: 'false', all: 'all' }[state.customerState];
  const filters = { page: state.customerPage, limit: state.customerLimit, active, search: state.customerQuery.trim() };
  const data = await api('/customers' + reportQuery(filters));
  if (current !== customerRequest) return;
  Object.assign(state, { customers: data.items, customerTotal: data.total, customerTotalPages: data.totalPages });
  refreshList('customers');
}

async function loadOrders() {
  const current = ++orderRequest;
  const filters = { page: state.orderPage, limit: state.orderLimit, status: state.orderFilter, search: state.orderSearch.trim() };
  const data = await api('/orders' + reportQuery(filters));
  if (current !== orderRequest) return;
  if (data.totalPages > 0 && state.orderPage > data.totalPages) {
    state.orderPage = data.totalPages;
    return loadOrders();
  }
  Object.assign(state, { orders: data.items, orderTotal: data.total, orderTotalPages: data.totalPages });
  refreshList('orders');
}

async function loadData() {
  const token = state.token;
  const owner = state.user?.role === 'Owner';
  const [active, inactive, deleted, categories, dashboard, trend, stock, recent, completed] = await Promise.all([
    api('/products'), owner ? api('/products?active=false') : [], owner ? api('/products?recordStatus=DELETED') : [],
    api('/categories'), api('/reports/dashboard'), owner ? api('/reports/sales-trend') : null,
    owner ? api('/reports/stock-by-category') : null, api('/orders?limit=6'), api('/orders?limit=1&status=COMPLETED'),
  ]);
  if (token !== state.token) return;
  Object.assign(state, {
    products: [...active, ...inactive, ...deleted], categories, reportDashboard: dashboard,
    salesTrend: trend, stockByCategory: stock, recentOrders: recent.items,
    orderSummary: { total: recent.total, completed: completed.total, cancelled: Math.max(0, recent.total - completed.total),
      revenue: dashboard.totalRevenue ?? null },
  });
  await Promise.all([loadCustomers(), loadOrders()]);
}

function refreshList(page) {
  if (state.page !== page) return;
  const toolbar = document.querySelector('#content .toolbar');
  if (!toolbar) return;
  const renderList = { products: productsPage, customers: customersPage, orders: ordersPage }[page];
  const template = document.createElement('template');
  template.innerHTML = renderList();
  const nextToolbar = template.content.querySelector('.toolbar');
  const currentCards = document.querySelector('#content .cards');
  if (currentCards) currentCards.replaceWith(template.content.querySelector('.cards'));
  toolbar.lastElementChild.textContent = nextToolbar.lastElementChild.textContent;
  while (toolbar.nextSibling) toolbar.nextSibling.remove();
  while (nextToolbar.nextSibling) toolbar.parentNode.append(nextToolbar.nextSibling);
}

function liveSearch(input, apply, delay = 0, invalidate = () => {}) {
  if (!input) return;
  let timer;
  const cancel = () => { clearTimeout(timer); invalidate(); };
  const schedule = () => {
    cancel();
    timer = setTimeout(async () => {
      if (!input.isConnected) return;
      try { await apply(input.value); }
      catch (error) { if (input.isConnected) toast(error.message); }
    }, delay);
  };
  input.addEventListener('compositionstart', cancel);
  input.addEventListener('compositionend', schedule);
  input.addEventListener('input', event => { if (!event.isComposing) schedule(); });
}

window.changeCustomerPage = async delta => {
  state.customerPage = Math.max(1, Math.min(state.customerTotalPages || 1, state.customerPage + delta));
  try { await loadCustomers(); }
  catch (error) { toast(error.message); }
};

window.changeOrderPage = async delta => {
  state.orderPage = Math.max(1, Math.min(state.orderTotalPages || 1, state.orderPage + delta));
  try { await loadOrders(); }
  catch (error) { toast(error.message); }
};
function shell() { const pages=[['dashboard','▦','Tổng quan'],['orders','▣','Đơn hàng'],['products','◇','Sản phẩm'],['customers','♙','Khách hàng'],...(state.user?.role==='Owner'?[['reports','▤','Báo cáo']]:[])]; return `<div class="shell"><aside class="sidebar"><div class="brand"><span class="brand-mark">S</span><span class="brand-name">salesflow</span></div><div class="nav-label">Không gian làm việc</div><nav class="nav">${pages.map(([key,ico,label]) => `<button data-page="${key}" class="${state.page===key? 'active':''}"><span class="nav-ico">${ico}</span><span class="nav-text">${label}</span></button>`).join('')}</nav><div class="side-bottom"><button type="button" class="account-trigger" id="accountMenuTrigger" aria-haspopup="dialog"><span class="avatar">${esc(initials(state.user?.name||state.user?.email))}</span><span class="account"><b>${esc(state.user?.name||'Chủ cửa hàng')}</b><span class="role-badge">${state.user?.role==='Owner'?'Owner':'Staff'}</span></span><span class="account-caret">⌃</span></button></div></aside><main class="main"><header class="topbar"><div class="top-actions">${state.user?.role==='Owner'? '<button class="secondary" id="newStaff">Quản lý nhân viên</button>':''}${!['dashboard','orders'].includes(state.page)?'<button class="primary" id="newOrder">＋ Tạo đơn</button>':''}<span class="top-user">${esc(state.user?.name||'')}</span></div></header><section class="content" id="content"></section></main></div>`; }
function statCard(label,value,icon,help) { return `<div class="stat-card"><div class="stat-top"><span>${label}</span><span class="stat-symbol">${icon}</span></div><strong>${value}</strong><small>${help}</small></div>`; }
function header(title,sub,button='') { return `<div class="page-head"><div><h1>${title}</h1><p>${sub}</p></div>${button}</div>`; }
function dashboard() { const products=state.products.filter(p=>p.recordStatus!=='DELETED'&&p.active!==false),report=state.reportDashboard||{},low=report.lowStockItems??products.filter(p=>p.quantity>0&&p.quantity<=(p.lowStockThreshold??5)).length,attention=products.filter(p=>p.quantity<=(p.lowStockThreshold??5)).sort((a,b)=>a.quantity-b.quantity),owner=state.user?.role==='Owner'; return `${header('Tổng quan','Chào mừng trở lại. Đây là tình hình cửa hàng của bạn hôm nay.',`<button class="primary" onclick="openOrder()">＋ Tạo đơn hàng</button>`)}<div class="cards">${owner?statCard('Doanh số hôm nay',money(report.todaySales??0),'↗',report.date||'') : ''}${owner?statCard('Tổng doanh thu',money(report.totalRevenue??0),'↗','Đơn hoàn tất') : ''}${statCard('Sản phẩm',report.totalProducts??products.length,'◇','Đang kinh doanh')}${statCard('Sản phẩm tồn thấp',low,'!','Cần kiểm tra')}</div>${owner?reportsOverview() : ''}<div class="panel"><div class="panel-head"><h3>Đơn hàng gần đây</h3><button class="link-btn" onclick="go('orders')">Xem tất cả →</button></div>${orderTable(state.recentOrders)}</div><div class="panel"><div class="panel-head"><h3>Tồn kho cần chú ý</h3><span>${attention.length} sản phẩm</span></div>${productTable(attention.slice(0,5))}</div>`; }
function reportsOverview() { const points=state.salesTrend?.points||[],max=Math.max(1,...points.map(point=>point.amount)); const bars=points.map(point=>`<div class="report-bar-wrap" title="${esc(point.date)} · ${esc(money(point.amount))}" tabindex="0"><div class="report-bar" style="height:calc(${Math.max(2,point.amount/max*100)}% - ${Math.min(20,point.amount/max*20)}px)"></div><small>${esc(point.date.slice(5))}</small></div>`).join(''); const categories=state.stockByCategory?.categories||[]; return `<div class="report-grid"><section class="panel"><div class="panel-head"><h3>Doanh số 7 ngày</h3><button class="link-btn" onclick="go('reports')">Xem báo cáo →</button></div><div class="report-bars">${bars||'<p class="muted">Chưa có dữ liệu.</p>'}</div></section><section class="panel"><div class="panel-head"><h3>Tồn kho theo danh mục</h3><span>${Number(state.stockByCategory?.totalStock||0).toLocaleString('vi-VN')} đơn vị</span></div>${categories.length?`<div class="category-report">${categories.map(item=>`<div><span>${esc(item.category)}</span><b>${item.quantity} · ${(item.share*100).toFixed(1)}%</b><i><span style="width:${Math.max(0,Math.min(100,item.share*100))}%"></span></i></div>`).join('')}</div>`:'<p class="muted">Chưa có dữ liệu tồn kho.</p>'}</section></div>`; }
function productStatus(p) { return p.quantity<=0? '<span class="badge danger">Hết hàng</span>':p.quantity<=(p.lowStockThreshold??5)? '<span class="badge warn">Sắp hết</span>':'<span class="badge">Còn hàng</span>'; }
function productTable(rows) { if(!rows.length) return '<div class="empty">Không có sản phẩm phù hợp.</div>'; const owner=state.user?.role==='Owner'; return `<div class="table-wrap"><table class="data"><thead><tr><th>Sản phẩm</th><th>Danh mục</th><th>SKU</th><th>Giá bán</th><th>Tồn kho</th><th>Trạng thái</th><th></th></tr></thead><tbody>${rows.map(p => { const active=p.active!==false,deleted=p.recordStatus==='DELETED'; return `<tr class="${active&&!deleted?'':'row-inactive'}"><td><div class="product-name"><span class="product-icon">◇</span><b>${esc(p.name)}</b></div></td><td>${esc(p.category)}</td><td>${esc(p.sku)}</td><td class="numeric">${money(p.price)}</td><td class="numeric">${p.quantity??0}</td><td>${deleted?'<span class="badge danger">Đã xóa</span>':active?productStatus(p):'<span class="badge neutral">Ngừng bán</span>'}</td><td><div class="row-actions">${active&&!deleted?`<button onclick="stockModal('${idOf(p)}')">Kho</button>`:''}${owner? deleted?`<button onclick="restoreProduct('${idOf(p)}')">Khôi phục</button>`:active?`<button onclick="editProduct('${idOf(p)}')">Sửa</button>`:`<button onclick="activateProduct('${idOf(p)}')">Khôi phục</button>`:''}</div></td></tr>`; }).join('')}</tbody></table></div>`; }
function productsPage() { const owner=state.user?.role==='Owner',active=state.products.filter(p=>p.recordStatus!=='DELETED'&&p.active!==false),view=state.productState==='deleted'?state.products.filter(p=>p.recordStatus==='DELETED'):state.productState==='all'?state.products.filter(p=>p.recordStatus!=='DELETED'):active,q=searchKey(state.query); let rows=view.filter(p=>searchKey(`${p.name} ${p.sku} ${p.category}`).includes(q)); if(state.category!=='all') rows=rows.filter(p=>p.category===state.category); if(state.stock==='available') rows=rows.filter(p=>p.quantity>0); if(state.stock==='low') rows=rows.filter(p=>p.quantity>0&&p.quantity<=(p.lowStockThreshold??5)); if(state.stock==='out') rows=rows.filter(p=>p.quantity<=0); const buttons=owner?`<div class="product-header-actions"><button class="secondary" onclick="categoryModal()">Quản lý danh mục</button><button class="primary" onclick="productDrawer()">＋ Thêm sản phẩm</button></div>`:''; return `${header('Sản phẩm','Quản lý thông tin sản phẩm và theo dõi tồn kho.',buttons)}<div class="cards">${statCard('Đang kinh doanh',active.length,'◇','Sản phẩm đang bán')}${statCard('Còn hàng',active.filter(p=>p.quantity>0).length,'✓','Có thể tạo đơn')}${statCard('Sắp hết',active.filter(p=>p.quantity>0&&p.quantity<=(p.lowStockThreshold??5)).length,'!','Cần bổ sung hàng')}${statCard('Hết hàng',active.filter(p=>p.quantity<=0).length,'×','Không còn tồn kho')}</div><div class="toolbar"><input id="productSearch" placeholder="Tìm theo tên hoặc SKU…" value="${esc(state.query)}"><select id="categoryFilter"><option value="all">Tất cả danh mục</option>${state.categories.map(c=>`<option value="${esc(c.name)}" ${state.category===c.name?'selected':''}>${esc(c.name)}</option>`).join('')}</select><select id="stockFilter"><option value="all">Mọi trạng thái kho</option><option value="available" ${state.stock==='available'?'selected':''}>Còn hàng</option><option value="low" ${state.stock==='low'?'selected':''}>Sắp hết</option><option value="out" ${state.stock==='out'?'selected':''}>Hết hàng</option></select>${owner?`<select id="productState"><option value="active" ${state.productState==='active'?'selected':''}>Đang kinh doanh</option><option value="all" ${state.productState==='all'?'selected':''}>Tất cả sản phẩm</option><option value="deleted" ${state.productState==='deleted'?'selected':''}>Đã xóa</option></select>`:''}<span class="grow"></span><span class="muted">${rows.length} sản phẩm</span></div>${productTable(rows)}`; }
function customerTable(rows) { if(!rows.length) return '<div class="empty">Không tìm thấy khách hàng.</div>'; const owner=state.user?.role==='Owner'; return `<div class="table-wrap"><table class="data"><thead><tr><th>Khách hàng</th><th>Số điện thoại</th><th>Email</th><th>Địa chỉ</th><th>Trạng thái</th><th></th></tr></thead><tbody>${rows.map(c => { const active=c.active!==false; return `<tr class="${active?'':'row-inactive'}"><td><b>${esc(c.name)}</b></td><td>${esc(c.phone)}</td><td>${esc(c.email||'—')}</td><td>${esc(c.address||'—')}</td><td>${active?'<span class="badge">Đang hoạt động</span>':'<span class="badge neutral">Đã ngừng</span>'}</td><td><div class="row-actions"><button onclick="customerDetail('${idOf(c)}')">Lịch sử</button><button onclick="editCustomer('${idOf(c)}')">Sửa</button>${owner?`<button onclick="deleteCustomer('${idOf(c)}')">Xóa</button>`:''}</div></td></tr>`; }).join('')}</tbody></table></div>`; }
function customersPage() { const start=state.customerTotal?((state.customerPage-1)*state.customerLimit+1):0,end=Math.min(state.customerPage*state.customerLimit,state.customerTotal),owner=state.user?.role==='Owner'; return `${header('Khách hàng','Thông tin khách và lịch sử mua hàng.',`<button class="primary" onclick="customerModal()">＋ Thêm khách hàng</button>`)}<div class="cards">${statCard('Tổng khách hàng',state.customerTotal,'♙','Theo bộ lọc hiện tại')}${statCard('Đơn theo khách',state.orderSummary.total,'▣','Lịch sử đã tải')}${statCard('Doanh thu theo khách',state.orderSummary.revenue === null ? '—' : money(state.orderSummary.revenue),'↗','Lịch sử đã tải')}</div><div class="toolbar"><input id="customerSearch" placeholder="Tìm tên, email, số điện thoại…" value="${esc(state.customerQuery)}"><select id="customerState" ${owner?'':'hidden'}><option value="active" ${state.customerState==='active'?'selected':''}>Đang hoạt động</option><option value="inactive" ${state.customerState==='inactive'?'selected':''}>Đã ngừng</option><option value="all" ${state.customerState==='all'?'selected':''}>Tất cả</option></select><span class="grow"></span><span class="muted">${start}–${end} / ${state.customerTotal}</span></div>${customerTable(state.customers)}<div class="pagination"><button class="secondary" ${state.customerPage<=1?'disabled':''} onclick="changeCustomerPage(-1)">← Trước</button><span>Trang ${state.customerPage} / ${Math.max(1,state.customerTotalPages)}</span><button class="secondary" ${state.customerPage>=state.customerTotalPages?'disabled':''} onclick="changeCustomerPage(1)">Sau →</button></div>`; }
function orderTable(rows) { if(!rows.length) return '<div class="empty">Không có đơn hàng phù hợp.</div>'; return `<div class="table-wrap"><table class="data"><thead><tr><th>Mã đơn</th><th>Khách hàng</th><th>Mặt hàng</th><th>Ngày tạo</th><th>Tổng tiền</th><th>Trạng thái</th><th></th></tr></thead><tbody>${rows.map(o=>`<tr><td><b>${esc(o.orderNumber||'#'+String(idOf(o)).slice(-7).toUpperCase())}</b></td><td>${esc(o.customerName||'Khách vãng lai')}</td><td>${o.itemCount??'—'}</td><td>${date(o.createdAt)}</td><td class="numeric"><b>${money(o.total)}</b></td><td><span class="badge ${o.status==='CANCELLED'?'danger':'neutral'}">${o.status==='CANCELLED'?'Đã hủy':'Hoàn tất'}</span></td><td><div class="row-actions"><button onclick="orderDetail('${idOf(o)}')">Chi tiết</button></div></td></tr>`).join('')}</tbody></table></div>`; }
function ordersPage() { const total=state.orderTotal,pages=Math.max(1,state.orderTotalPages),start=total?((state.orderPage-1)*state.orderLimit+1):0,end=Math.min(state.orderPage*state.orderLimit,total),rows=state.orders; return `${header('Đơn hàng','Danh sách đơn hàng, bao gồm khách vãng lai.',`<button class="primary" onclick="openOrder()">＋ Tạo đơn hàng</button>`)}<div class="cards">${statCard('Tổng đơn',state.orderSummary.total,'▣','Đơn đã ghi nhận')}${statCard('Đơn hoàn tất',state.orderSummary.completed,'✓','')}${statCard('Đơn đã hủy',state.orderSummary.cancelled,'×','')}${statCard('Doanh thu',state.orderSummary.revenue === null ? '—' : money(state.orderSummary.revenue),'↗','Chỉ tính đơn hoàn tất')}</div><div class="toolbar"><input id="orderSearch" placeholder="Tìm mã đơn hoặc tên khách…" value="${esc(state.orderSearch)}"><select id="orderStatus"><option value="all" ${state.orderFilter==='all'?'selected':''}>Mọi trạng thái</option><option value="COMPLETED" ${state.orderFilter==='COMPLETED'?'selected':''}>Hoàn tất</option><option value="CANCELLED" ${state.orderFilter==='CANCELLED'?'selected':''}>Đã hủy</option></select><span class="grow"></span><span class="muted">${start}–${end} / ${total}</span></div>${orderTable(rows)}<div class="pagination"><button class="secondary" ${state.orderPage<=1?'disabled':''} onclick="changeOrderPage(-1)">← Trước</button><span>Trang ${state.orderPage} / ${pages}</span><button class="secondary" ${state.orderPage>=pages?'disabled':''} onclick="changeOrderPage(1)">Sau →</button></div>`; }
function reportsPage() { const revenue=state.revenueReport,top=state.topProductsReport,range=state.revenueFilters,topRange=state.topFilters; return `${header('Báo cáo','Theo dõi doanh thu và hiệu quả bán hàng.')}${state.reportLoading?'<div class="panel muted">Đang tải dữ liệu báo cáo…</div>':''}<section class="panel"><div class="panel-head"><h2>Doanh thu</h2>${revenue?`<button class="secondary" id="downloadRevenueCsv">Tải CSV</button>`:''}</div><form id="revenueReportForm" class="report-filters"><label class="field"><span>Theo kỳ</span><select name="period"><option value="day" ${range.period==='day'?'selected':''}>Ngày</option><option value="week" ${range.period==='week'?'selected':''}>Tuần</option><option value="month" ${range.period==='month'?'selected':''}>Tháng</option></select></label><label class="field"><span>Từ ngày</span><input name="from" type="date" value="${esc(range.from)}"></label><label class="field"><span>Đến ngày</span><input name="to" type="date" value="${esc(range.to)}"></label><button class="primary" type="submit">Xem doanh thu</button></form>${revenue?`<div class="report-summary"><span>${esc(revenue.from)} → ${esc(revenue.to)}</span><b>${revenue.totalOrders} đơn</b><strong>${money(revenue.totalRevenue)}</strong></div>${revenue.rows.length?`<div class="table-wrap"><table class="data"><thead><tr><th>Ngày bắt đầu kỳ</th><th>Số đơn</th><th>Doanh thu</th></tr></thead><tbody>${revenue.rows.map(row=>`<tr><td>${esc(row.date)}</td><td>${row.orders}</td><td class="numeric">${money(row.revenue)}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Không có doanh thu trong khoảng thời gian này.</div>'}`:'<div class="empty">Chọn khoảng thời gian để xem doanh thu.</div>'}</section><section class="panel"><div class="panel-head"><h2>Top 5 sản phẩm bán chạy</h2></div><form id="topProductsForm" class="report-filters"><label class="field"><span>Phạm vi</span><select name="period"><option value="7d" ${topRange.period==='7d'?'selected':''}>7 ngày</option><option value="30d" ${topRange.period==='30d'?'selected':''}>30 ngày</option><option value="custom" ${topRange.period==='custom'?'selected':''}>Tùy chỉnh</option></select></label><label class="field" data-custom-range><span>Từ ngày</span><input name="from" type="date" value="${esc(topRange.from)}" ${topRange.period==='custom'?'required':''} ${topRange.period==='custom'?'':'disabled'}></label><label class="field" data-custom-range><span>Đến ngày</span><input name="to" type="date" value="${esc(topRange.to)}" ${topRange.period==='custom'?'required':''} ${topRange.period==='custom'?'':'disabled'}></label><button class="primary" type="submit">Xem sản phẩm</button></form>${top?`<p class="muted">${esc(top.from)} → ${esc(top.to)}</p>${top.items.length?`<div class="table-wrap"><table class="data"><thead><tr><th>Sản phẩm</th><th>Đã bán</th><th>Doanh thu</th></tr></thead><tbody>${top.items.map(item=>`<tr><td>${esc(item.product)} · ${esc(item.sku)}</td><td>${item.unitsSold}</td><td class="numeric">${money(item.revenue)}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Chưa có sản phẩm được bán trong khoảng thời gian này.</div>'}`:'<div class="empty">Chọn phạm vi để xem sản phẩm bán chạy.</div>'}</section>`; }
function filteredContent() { if(state.page==='dashboard') return dashboard(); if(state.page==='reports'&&state.user?.role==='Owner') return reportsPage(); if(state.page==='products') return productsPage(); if(state.page==='customers') return customersPage(); return ordersPage(); }
function render() { if(!state.token) { renderLanding(); return; } app.innerHTML=shell(); document.querySelector('#content').innerHTML=filteredContent(); document.querySelectorAll('[data-page]').forEach(b => b.onclick=() => go(b.dataset.page)); document.querySelector('#accountMenuTrigger').onclick=accountModal; document.querySelector('#newOrder')?.addEventListener('click',openOrder); document.querySelector('#newStaff')?.addEventListener('click',staffModal); bindContent(); }
function renderContent() { const el=document.querySelector('#content'); if(el) { el.innerHTML=filteredContent(); bindContent(); } }
function bindContent() {
  const element = id => document.getElementById(id);
  liveSearch(element('productSearch'), value => {
    state.query = value;
    refreshList('products');
  });
  liveSearch(element('customerSearch'), value => {
    state.customerQuery = value;
    state.customerPage = 1;
    return loadCustomers();
  }, 180, () => { customerRequest++; });
  liveSearch(element('orderSearch'), value => {
    state.orderSearch = value;
    state.orderPage = 1;
    return loadOrders();
  }, 180, () => { orderRequest++; });

  const change = (id, apply) => {
    element(id)?.addEventListener('change', async event => {
      try { await apply(event.target.value); }
      catch (error) { toast(error.message); }
    });
  };
  change('orderStatus', value => { state.orderFilter = value; state.orderPage = 1; return loadOrders(); });
  change('customerState', value => { state.customerState = value; state.customerPage = 1; return loadCustomers(); });
  change('categoryFilter', value => { state.category = value; refreshList('products'); });
  change('stockFilter', value => { state.stock = value; refreshList('products'); });
  change('productState', value => { state.productState = value; refreshList('products'); });
  bindReportForms();
}

function bindReportForms() {
  const revenue = document.getElementById('revenueReportForm');
  const top = document.getElementById('topProductsForm');
  if (revenue) {
    revenue.onsubmit = event => { event.preventDefault(); void loadReport(revenue, 'revenue'); };
    revenue.elements.period.onchange = () => loadReport(revenue, 'revenue');
  }
  if (top) {
    const syncRange = () => {
      const custom = top.elements.period.value === 'custom';
      top.querySelectorAll('[data-custom-range]').forEach(field => {
        field.hidden = !custom;
        const input = field.querySelector('input');
        input.disabled = !custom;
        input.required = custom;
      });
      return custom;
    };
    syncRange();
    top.onsubmit = event => { event.preventDefault(); void loadReport(top, 'top-products'); };
    top.elements.period.onchange = () => {
      if (!syncRange() || top.checkValidity()) void loadReport(top, 'top-products');
    };
  }
  const download = document.getElementById('downloadRevenueCsv');
  if (download) download.onclick = downloadRevenueCsv;
}

const reportRequests = { revenue: 0, 'top-products': 0 };
async function loadReport(form, name) {
  const filters = Object.fromEntries(new FormData(form));
  if (Boolean(filters.from) !== Boolean(filters.to)) {
    toast('Hãy chọn cả ngày bắt đầu và ngày kết thúc.');
    return;
  }
  const version = ++reportRequests[name];
  try {
    const report = await api('/reports/' + name + reportQuery(filters));
    if (!form.isConnected || version !== reportRequests[name]) return;
    if (name === 'revenue') {
      state.revenueFilters = filters;
      state.revenueReport = report;
    } else {
      state.topFilters = filters;
      state.topProductsReport = report;
    }
    const template = document.createElement('template');
    template.innerHTML = reportsPage();
    form.closest('section').replaceWith(template.content.querySelector('#' + form.id).closest('section'));
    bindReportForms();
  } catch (error) {
    if (form.isConnected && version === reportRequests[name]) toast(error.message);
  }
}
function reportQuery(filters={}) { const query=new URLSearchParams();for(const [key,value] of Object.entries(filters))if(value)query.set(key,value);const text=query.toString();return text?'?'+text:''; }
async function loadReports() {
  if (state.user?.role !== 'Owner') return;
  const forms = [['revenueReportForm', 'revenue'], ['topProductsForm', 'top-products']];
  await Promise.all(forms.map(([id, name]) => loadReport(document.getElementById(id), name)));
}
async function downloadRevenueCsv() { try{const response=await fetch(`${API}/reports/revenue.csv${reportQuery({ period: state.revenueReport.period, from: state.revenueReport.from, to: state.revenueReport.to })}`,{headers:state.token?{Authorization:`Bearer ${state.token}`}:{}});if(!response.ok){const problem=await response.json().catch(()=>({}));throw new Error(problem.message||`Không tải được CSV (${response.status}).`);}const blob=await response.blob(),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='doanh-thu.csv';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(err){toast(err.message);} }
function go(page) { if(page==='reports'&&state.user?.role!=='Owner')return;state.page=page;state.query='';render();if(page==='reports')loadReports(); }
function clearSession() {
  closeOverlay();
  state.token = null;
  state.user = null;
  state.page = 'dashboard';
  customerRequest++;
  orderRequest++;
  Object.assign(state, {
    products: [], categories: [], customers: [], orders: [], recentOrders: [],
    customerPage: 1, customerTotal: 0, customerTotalPages: 0, customerQuery: '', customerState: 'active',
    orderPage: 1, orderTotal: 0, orderTotalPages: 0, orderSearch: '', orderFilter: 'all',
    orderSummary: { total: 0, completed: 0, cancelled: 0, revenue: null },
    reportDashboard: null, salesTrend: null, stockByCategory: null, revenueReport: null, topProductsReport: null,
    revenueFilters: { period: 'day', from: '', to: '' }, topFilters: { period: '7d', from: '', to: '' },
  });
  localStorage.removeItem('salesflow_token');
  localStorage.removeItem('salesflow_user');
}
async function logout() {
  try { await api('/auth/logout', { method: 'POST' }); }
  catch (error) { toast(error.message); }
  finally { clearSession(); renderLanding(); }
}
function productDrawer(product={}) {
  const editing=!!idOf(product),categories=state.categories;
  const fields=[['name','Tên sản phẩm','text',product.name||''],['sku','Mã SKU','text',product.sku||''],['price','Giá bán (VND)','text',product.price==null?'':new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2}).format(product.price)],...(!editing?[['quantity','Số lượng tồn ban đầu','number',0]]:[]),['lowStockThreshold','Ngưỡng sắp hết','number',product.lowStockThreshold??5]];
  overlay(`<div class="drawer-backdrop"><aside class="drawer"><div class="drawer-head"><h2>${editing?'Chỉnh sửa sản phẩm':'Thêm sản phẩm'}</h2><button class="close" onclick="closeOverlay()">×</button></div>${editing?'<p class="muted">Số lượng tồn được cập nhật trong mục Kho để lưu lịch sử biến động.</p>':''}${categories.length?'':'<p class="empty">Chưa có danh mục. Hãy tạo danh mục trước khi thêm sản phẩm.</p>'}<form id="productForm"><div class="field"><label>Danh mục</label><select name="category" required>${categories.map(c=>`<option value="${esc(c.name)}" ${product.category===c.name?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div>${fields.map(([n,l,t,v])=>`<div class="field"><label>${l}</label><input name="${n}" type="${t}" ${n==='price'?'inputmode="numeric"':t==='number'?'min="0" step="1"':''} value="${esc(v)}" required />${n==='quantity'?'<small id="initialQuantityWarning" class="field-error" role="status" hidden>Số lượng ban đầu không được là số âm.</small>':''}</div>`).join('')}<button class="primary wide" ${categories.length?'':'disabled'}>${editing?'Lưu thay đổi':'Tạo sản phẩm'}</button></form>${editing?`<section class="danger-zone"><button type="button" class="danger-action" onclick="deleteProduct('${idOf(product)}')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3"/></svg><span>Xóa sản phẩm</span></button></section>`:''}</aside></div>`);
  const priceInput=document.querySelector('#productForm [name=price]');
  priceInput.addEventListener('input',()=>{const digits=priceInput.value.replace(/\D/g,'');priceInput.value=digits?digits.replace(/\B(?=(\d{3})+(?!\d))/g,'.'):'';});
  const quantityInput=document.querySelector('#productForm [name=quantity]');
  quantityInput?.addEventListener('input',()=>{document.querySelector('#initialQuantityWarning').hidden=!(quantityInput.value!==''&&Number(quantityInput.value)<0);});
  document.querySelector('#productForm').onsubmit=async e=>{e.preventDefault();const raw=Object.fromEntries(new FormData(e.currentTarget));raw.price=Number(raw.price.replace(/\./g,''));for(const k of ['quantity','lowStockThreshold'])if(raw[k]!==undefined)raw[k]=Number(raw[k]);try{await api(`/products${editing?`/${idOf(product)}`:''}`,{method:editing?'PATCH':'POST',body:JSON.stringify(raw)});closeOverlay();await loadData();render();toast(editing?'Đã cập nhật sản phẩm.':'Đã tạo sản phẩm.');}catch(err){toast(err.message);}};
}
function categoryModal() {
  if(state.user?.role!=='Owner') return;
  const rows=state.categories.length?state.categories.map(c=>`<div class="category-row"><span>${esc(c.name)}</span><div class="row-actions"><button type="button" onclick="renameCategory('${idOf(c)}')">Đổi tên</button><button type="button" onclick="deleteCategory('${idOf(c)}')">Xóa</button></div></div>`).join(''):'<p class="empty">Chưa có danh mục.</p>';
  overlay(`<div class="modal-backdrop" onclick="if(event.target===this)closeOverlay()"><div class="modal"><div class="modal-head"><h2>Quản lý danh mục</h2><button class="close" onclick="closeOverlay()">×</button></div><form id="categoryForm"><div class="field"><label>Tên danh mục mới</label><input name="name" maxlength="120" required /></div><button class="primary">＋ Thêm danh mục</button></form><hr><h3>Danh mục hiện có</h3><div class="category-list">${rows}</div></div></div>`);
  document.querySelector('#categoryForm').onsubmit=async e=>{e.preventDefault();const name=new FormData(e.currentTarget).get('name').trim();try{await api('/categories',{method:'POST',body:JSON.stringify({name})});await loadData();categoryModal();toast('Đã thêm danh mục.');}catch(err){toast(err.message);}};
}
window.renameCategory=async id=>{const current=state.categories.find(c=>idOf(c)===id)?.name||'',name=prompt('Tên danh mục mới:',current);if(name===null||!name.trim())return;try{await api(`/categories/${id}`,{method:'PATCH',body:JSON.stringify({name:name.trim()})});await loadData();render();toast('Đã đổi tên danh mục.');}catch(err){toast(err.message);}};
window.deleteCategory=async id=>{if(!confirm('Xóa danh mục này? Danh mục đang có sản phẩm không thể xóa.'))return;try{await api(`/categories/${id}`,{method:'DELETE'});await loadData();render();toast('Đã xóa danh mục.');}catch(err){toast(err.message);}};
window.restoreProduct=async id=>{try{await api(`/products/${id}/restore`,{method:'PATCH'});await loadData();render();toast('Đã khôi phục sản phẩm đã xóa.');}catch(err){toast(err.message);}}; window.activateProduct=async id=>{try{await api(`/products/${id}/activate`,{method:'PATCH'});await loadData();render();toast('Đã khôi phục sản phẩm.');}catch(err){toast(err.message);}};

window.orderDetail=async id=>{try{const o=await api(`/orders/${id}`),owner=state.user?.role==='Owner',cancelled=o.status==='CANCELLED';overlay(`<div class="modal-backdrop" onclick="if(event.target===this)closeOverlay()"><div class="modal"><div class="modal-head"><div><h2>Đơn ${esc(o.orderNumber||'#'+String(id).slice(-7).toUpperCase())}</h2><span class="muted">${date(o.createdAt)} · ${cancelled?'Đã hủy':'Hoàn tất'}</span></div><button class="close" onclick="closeOverlay()">×</button></div><p><b>Khách hàng:</b> ${esc(o.customerName||'Khách vãng lai')}</p><p><b>Thanh toán:</b> ${esc(({cash:'Tiền mặt',card:'Thẻ',bank_transfer:'Chuyển khoản'})[o.paymentMethod]||'—')}</p>${cancelled?`<p class="muted">Lý do hủy: ${esc(o.cancellationReason||'—')}</p>`:''}<h3>Chi tiết sản phẩm</h3><div class="table-wrap"><table class="data"><thead><tr><th>Sản phẩm</th><th>SKU</th><th>Số lượng</th><th>Đơn giá</th><th>Thành tiền</th></tr></thead><tbody>${o.items.map(i=>`<tr><td>${esc(i.name)}</td><td>${esc(i.sku)}</td><td>${i.quantity}</td><td>${money(i.price)}</td><td>${money(i.lineTotal??i.price*i.quantity)}</td></tr>`).join('')}</tbody></table></div><p class="summary-total"><b>Tổng cộng: ${money(o.total)}</b></p><div class="modal-actions">${owner&&!cancelled?`<button class="secondary" onclick="editOrder('${id}')">Sửa đơn</button><button class="danger-action" onclick="cancelOrder('${id}')">Hủy đơn</button>`:''}<button class="secondary" onclick="printOrderInvoice('${id}')" ${cancelled?'disabled':''}>In hóa đơn</button></div></div></div>`);}catch(err){toast(err.message);}};
window.printOrderInvoice=async id=>{try{const invoice=await api(`/orders/${id}/invoice`);const lines=invoice.items.map(item=>`${item.name} × ${item.quantity} — ${money(item.lineTotal)}`).join('\n');const receipt=window.open('','_blank','width=800,height=900');if(!receipt)throw new Error('Trình duyệt đã chặn cửa sổ in.');receipt.document.write(`<title>${esc(invoice.orderNumber)}</title><main style="font:16px sans-serif;max-width:720px;margin:32px auto"><h1>${esc(invoice.storeName)}</h1><p>${esc(invoice.orderNumber)} · ${date(invoice.createdAt)}</p><p>Thanh toán: ${esc(invoice.paymentMethod)}</p><pre style="white-space:pre-wrap">${esc(lines)}</pre><h2>Tổng: ${money(invoice.total)}</h2></main>`);receipt.document.close();receipt.focus();receipt.print();}catch(err){toast(err.message);}};
window.cancelOrder=async id=>{const reason=prompt('Lý do hủy đơn (có thể để trống):','');if(reason===null)return;try{await api(`/orders/${id}/cancel`,{method:'POST',body:JSON.stringify({reason})});closeOverlay();await loadData();render();toast('Đã hủy đơn và hoàn tồn kho.');}catch(err){toast(err.message);}};
window.editOrder=async id=>{try{const order=await api(`/orders/${id}`),customers=await api('/customers?page=1&limit=100&active=true'),products=state.products.filter(p=>p.recordStatus!=='DELETED'&&p.active!==false);let lines=order.items.map(item=>({...item}));const renderEditor=()=>{const customerOptions=[['__keep__',order.customerId?`Giữ khách hiện tại · ${order.customerName||'Khách đã lưu'}`:'Giữ khách vãng lai'],['','Khách vãng lai'],...customers.items.map(c=>[idOf(c),`${c.name} · ${c.phone}`])];overlay(`<div class="modal-backdrop" onclick="if(event.target===this)closeOverlay()"><div class="modal" style="width:min(800px,100%)"><div class="modal-head"><h2>Sửa đơn ${esc(order.orderNumber)}</h2><button class="close" onclick="closeOverlay()">×</button></div><form id="editOrderForm"><div class="field"><label>Khách hàng</label><select name="customerId">${customerOptions.map(([value,label])=>`<option value="${esc(value)}" ${value==='__keep__'?'selected':''}>${esc(label)}</option>`).join('')}</select></div><div class="field"><label>Phương thức thanh toán</label><select name="paymentMethod"><option value="cash" ${order.paymentMethod==='cash'?'selected':''}>Tiền mặt</option><option value="card" ${order.paymentMethod==='card'?'selected':''}>Thẻ</option><option value="bank_transfer" ${order.paymentMethod==='bank_transfer'?'selected':''}>Chuyển khoản</option></select></div><h3>Mặt hàng (đặt số lượng 0 để bỏ dòng)</h3><div id="editOrderLines">${lines.map((item,index)=>`<div class="cart-item"><div><b>${esc(item.name)}</b><div class="muted">${esc(item.sku)} · ${money(item.price)}</div></div><input data-quantity="${index}" type="number" min="0" step="1" value="${item.quantity}" aria-label="Số lượng ${esc(item.name)}"><button type="button" class="secondary" data-remove="${index}">Bỏ dòng</button></div>`).join('')}</div><div class="field"><label>Thêm sản phẩm</label><select id="addOrderProduct"><option value="">Chọn sản phẩm</option>${products.map(p=>`<option value="${idOf(p)}">${esc(p.name)} · ${esc(p.sku)} · ${money(p.price)}</option>`).join('')}</select><button type="button" id="addOrderLine" class="secondary">＋ Thêm vào đơn</button></div><div class="modal-actions"><button type="button" class="secondary" onclick="closeOverlay()">Hủy</button><button class="primary">Lưu thay đổi</button></div></form></div></div>`);document.querySelectorAll('[data-remove]').forEach(button=>button.onclick=()=>{lines.splice(Number(button.dataset.remove),1);renderEditor();});document.querySelector('#addOrderLine').onclick=()=>{const product=products.find(p=>idOf(p)===document.querySelector('#addOrderProduct').value);if(!product)return;const existingLine=lines.find(item=>item.productId===idOf(product));if(existingLine)existingLine.quantity+=1;else lines.push({productId:idOf(product),sku:product.sku,name:product.name,price:product.price,quantity:1});renderEditor();};document.querySelector('#editOrderForm').onsubmit=async e=>{e.preventDefault();const form=new FormData(e.currentTarget),items=lines.map((item,index)=>({productId:item.productId,quantity:Number(document.querySelector(`[data-quantity="${index}"]`)?.value??item.quantity)})).filter(item=>item.quantity>0),customerValue=form.get('customerId'),body={items,paymentMethod:form.get('paymentMethod')};if(customerValue!=='__keep__')body.customerId=customerValue||null;if(!items.length){toast('Đơn cần ít nhất một mặt hàng.');return;}try{await api(`/orders/${id}`,{method:'PATCH',body:JSON.stringify(body)});closeOverlay();await loadData();render();toast('Đã cập nhật đơn và điều chỉnh tồn kho.');}catch(err){toast(err.message);}};};renderEditor();}catch(err){toast(err.message);}};

function stockModal(id) { const p=state.products.find(x=>idOf(x)===id); if(!p||p.active===false) return; const owner=state.user?.role==='Owner'; overlay(`<div class="modal-backdrop" onclick="if(event.target===this)closeOverlay()"><div class="modal"><div class="modal-head"><div><h2>Cập nhật tồn kho</h2><span class="muted">${esc(p.name)} · Hiện có ${p.quantity} sản phẩm</span></div><button class="close" onclick="closeOverlay()">×</button></div><form id="receiveStockForm"><h3>Nhận hàng</h3><p class="muted">Tăng số lượng tồn. Staff và Owner đều có thể nhận hàng.</p><div class="field"><label>Số lượng nhập</label><input name="quantity" type="number" min="1" step="1" required /></div><button class="primary">Ghi nhận nhập kho</button></form>${owner? `<hr><form id="adjustStockForm"><h3>Điều chỉnh tồn kho</h3><p class="muted">Nhập số dương để tăng, số âm để giảm. Bắt buộc ghi lý do.</p><div class="field"><label>Số lượng thay đổi (+/−)</label><input name="quantity" type="number" step="1" required /><small id="adjustQuantityWarning" class="field-error" role="status" hidden></small></div><div class="field"><label>Lý do</label><input name="reason" maxlength="500" required /></div><button class="secondary">Lưu điều chỉnh</button></form><section id="stockHistory" class="stock-history"><h3>Lịch sử biến động</h3><p class="muted">Đang tải…</p></section>`:''}</div></div>`);
  document.querySelector('#receiveStockForm').onsubmit=async e=>{e.preventDefault(); const quantity=Number(new FormData(e.currentTarget).get('quantity')); try { await api(`/products/${id}/stock/receive`,{method:'POST',body:JSON.stringify({quantity})}); closeOverlay(); await loadData(); render(); toast('Đã ghi nhận nhập kho.'); } catch(err){toast(err.message);} };
  if(owner) { const adjustForm=document.querySelector('#adjustStockForm'),adjustInput=adjustForm.elements.quantity,adjustWarning=document.querySelector('#adjustQuantityWarning'); const updateAdjustWarning=()=>{const delta=Number(adjustInput.value);adjustWarning.hidden=!(adjustInput.value!==''&&delta< -p.quantity);adjustWarning.textContent=`Mức giảm vượt tồn kho hiện tại (${p.quantity}).`;}; adjustInput.addEventListener('input',updateAdjustWarning); adjustForm.onsubmit=async e=>{e.preventDefault(); const form=new FormData(e.currentTarget),quantity=Number(form.get('quantity')); updateAdjustWarning(); if(quantity< -p.quantity)return; try { await api(`/products/${id}/stock/adjust`,{method:'POST',body:JSON.stringify({quantity,reason:form.get('reason')})}); closeOverlay(); await loadData(); render(); toast('Đã điều chỉnh tồn kho.'); } catch(err){if(/insufficient stock/i.test(err.message)){adjustWarning.textContent=`Mức giảm vượt tồn kho hiện tại (${p.quantity}).`;adjustWarning.hidden=false;}else toast(err.message);} }; api(`/products/${id}/stock/movements`).then(movements=>{const el=document.querySelector('#stockHistory'); if(!el)return; el.innerHTML=`<h3>Lịch sử biến động</h3>${movements.length? `<div class="stock-history-list">${movements.map(m=>`<div><span>${date(m.date)} · ${m.type==='in'?'Nhập kho':m.type==='sale'?'Bán hàng':'Điều chỉnh'}${m.reason?` · ${esc(m.reason)}`:''}</span><b>${m.quantity>0?'+':''}${m.quantity}</b></div>`).join('')}</div>`:'<p class="muted">Chưa có biến động kho.</p>'}`; }).catch(err=>{const el=document.querySelector('#stockHistory');if(el)el.innerHTML=`<h3>Lịch sử biến động</h3><p class="muted">${esc(err.message)}</p>`;}); }
}
function accountModal() { const role=state.user?.role==='Owner'?'Owner · Chủ cửa hàng':'Staff · Nhân viên'; overlay(`<div class="modal-backdrop account-backdrop" onclick="if(event.target===this)closeOverlay()"><section class="modal account-modal" role="dialog" aria-modal="true" aria-labelledby="accountModalTitle"><div class="modal-head"><div><h2 id="accountModalTitle" tabindex="-1">Thông tin tài khoản</h2><span class="muted">Tài khoản đang đăng nhập</span></div><button class="close" type="button" aria-label="Đóng" onclick="closeOverlay()">×</button></div><div class="account-profile"><div class="avatar account-profile-avatar">${esc(initials(state.user?.name||state.user?.email))}</div><dl><div><dt>Vai trò</dt><dd><span class="role-badge">${esc(role)}</span></dd></div><div><dt>Họ và tên</dt><dd>${esc(state.user?.name||'—')}</dd></div><div><dt>Email đăng nhập</dt><dd>${esc(state.user?.email||'—')}</dd></div></dl></div><div class="account-modal-actions"><button type="button" class="secondary" id="accountChangePassword">Đổi mật khẩu</button><button type="button" class="danger-action" id="accountLogout">Đăng xuất</button></div></section></div>`);document.querySelector('#accountChangePassword').onclick=()=>{closeOverlay();passwordModal(false);};document.querySelector('#accountLogout').onclick=()=>{closeOverlay();logout();};document.querySelector('#accountModalTitle')?.focus(); }
function passwordModal(required) { overlay(`<div class="modal-backdrop" ${required?'':'onclick="if(event.target===this)closeOverlay()"'}><div class="modal"><div class="modal-head"><div><h2>${required?'Đổi mật khẩu bắt buộc':'Đổi mật khẩu'}</h2><span class="muted">Mật khẩu mới cần ít nhất 8 ký tự. Sau khi đổi, hãy đăng nhập lại.</span></div>${required?'':'<button class="close" onclick="closeOverlay()">×</button>'}</div><form id="passwordForm"><div class="field"><label>Mật khẩu hiện tại</label><input name="currentPassword" type="password" maxlength="256" required autocomplete="current-password" /></div><div class="field"><label>Mật khẩu mới</label><input name="newPassword" type="password" minlength="8" maxlength="256" required autocomplete="new-password" /></div><div class="modal-actions">${required?'':'<button type="button" class="secondary" onclick="closeOverlay()">Hủy</button>'}<button class="primary">Lưu mật khẩu</button></div></form></div></div>`); document.querySelector('#passwordForm').onsubmit=async e=>{e.preventDefault();const body=Object.fromEntries(new FormData(e.currentTarget));try{await api('/auth/change-password',{method:'POST',body:JSON.stringify(body)});clearSession();startAuth('login');toast('Đã đổi mật khẩu. Hãy đăng nhập lại.');}catch(err){toast(err.message);}}; }
function staffModal() { if(state.user?.role!=='Owner') return; overlay(`<div class="modal-backdrop" onclick="if(event.target===this)closeOverlay()"><div class="modal" style="width:min(760px,100%)"><div class="modal-head"><div><h2>Quản lý nhân viên</h2><span class="muted">Tài khoản mới phải đổi mật khẩu ở lần đăng nhập đầu.</span></div><button class="close" onclick="closeOverlay()">×</button></div><form id="staffForm"><div class="field"><label>Họ và tên</label><input name="name" type="text" minlength="2" required autocomplete="name" /></div><div class="field"><label>Email</label><input name="email" type="email" required autocomplete="email" /></div><div class="field"><label>Mật khẩu tạm thời</label><input name="password" type="password" minlength="8" maxlength="256" required autocomplete="new-password" /><p class="field-hint">Ít nhất 8 ký tự.</p></div><div class="modal-actions"><button class="primary">＋ Tạo tài khoản</button></div></form><hr><div id="staffList"><p class="muted">Đang tải danh sách…</p></div></div></div>`); const refresh=async()=>{const staff=await api('/auth/staff'),el=document.querySelector('#staffList');if(!el)return;el.innerHTML=staff.length?`<div class="table-wrap"><table class="data"><thead><tr><th>Nhân viên</th><th>Email</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>${staff.map(user=>`<tr><td>${esc(user.name)}</td><td>${esc(user.email)}</td><td>${!user.active?'Đã vô hiệu hóa':user.mustChangePassword?'Chờ đổi mật khẩu':'Đang hoạt động'}</td><td>${user.active?`<button class="link-btn" data-reset-staff="${esc(user._id)}">Đặt lại mật khẩu</button>`:''}<button class="link-btn" data-delete-staff="${esc(user._id)}">Xóa</button></td></tr>`).join('')}</tbody></table></div>`:'<p class="empty">Chưa có tài khoản nhân viên.</p>';el.querySelectorAll('[data-reset-staff]').forEach(button=>button.onclick=()=>resetStaffPasswordModal(button.dataset.resetStaff));el.querySelectorAll('[data-delete-staff]').forEach(button=>button.onclick=async()=>{const user=staff.find(item=>item._id===button.dataset.deleteStaff);if(!confirm(`Xóa vĩnh viễn tài khoản ${user?.name||''}? Phiên đăng nhập của nhân viên sẽ bị thu hồi.`))return;try{await api(`/auth/staff/${button.dataset.deleteStaff}`,{method:'DELETE'});await refresh();toast('Đã xóa tài khoản nhân viên.');}catch(err){toast(err.message);}});};document.querySelector('#staffForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,body=Object.fromEntries(new FormData(form));try{await api('/auth/staff',{method:'POST',body:JSON.stringify(body)});form.reset();await refresh();toast('Đã tạo tài khoản Staff.');}catch(err){toast(err.message);}};refresh().catch(err=>{const el=document.querySelector('#staffList');if(el)el.innerHTML=`<p class="auth-error">${esc(err.message)}</p>`;}); }
function resetStaffPasswordModal(id) { overlay(`<div class="modal-backdrop" onclick="if(event.target===this)closeOverlay()"><div class="modal"><div class="modal-head"><h2>Đặt lại mật khẩu tạm</h2><button class="close" onclick="closeOverlay()">×</button></div><p class="muted">Nhân viên cần đổi mật khẩu khi đăng nhập.</p><form id="resetStaffPasswordForm"><div class="field"><label>Mật khẩu tạm mới</label><input name="temporaryPassword" type="password" minlength="8" maxlength="256" required autocomplete="new-password" /></div><div class="modal-actions"><button type="button" class="secondary" onclick="closeOverlay()">Hủy</button><button class="primary">Đặt lại mật khẩu</button></div></form></div></div>`);document.querySelector('#resetStaffPasswordForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,temporaryPassword=new FormData(form).get('temporaryPassword');try{await api(`/auth/staff/${id}/reset-password`,{method:'POST',body:JSON.stringify({temporaryPassword})});closeOverlay();staffModal();toast('Đã đặt lại mật khẩu. Nhân viên cần đổi mật khẩu khi đăng nhập.');}catch(err){toast(err.message);}}; }
function customerModal(customer={}) {
  const editing=!!idOf(customer);
  overlay(`<div class="modal-backdrop"><div class="modal"><div class="modal-head"><h2>${editing?'Chỉnh sửa khách hàng':'Thêm khách hàng'}</h2><button class="close" onclick="closeOverlay()">×</button></div><form id="customerForm" autocomplete="off">${[['name','Họ và tên','text'],['phone','Số điện thoại','tel'],['email','Email','email'],['address','Địa chỉ','text']].map(([name,label,type])=>{const inputName=name==='email'?'customerEmail':name;const check=name==='phone'?'phoneDuplicate':name==='email'?'emailDuplicate':'';return `<div class="field"><label>${label}</label><input name="${inputName}" type="${type}" ${name==='phone'?'inputmode="numeric" pattern="[0-9]*" maxlength="40"':''} ${name==='email'?'autocomplete="off"':''} value="${esc(customer[name]||'')}" ${name!=='email'&&name!=='address'?'required':''} ${check?`aria-describedby="${check}"`:''} />${check?`<small id="${check}" class="field-error" role="status" hidden></small>`:''}</div>`;}).join('')}<div class="modal-actions"><button type="button" class="secondary" onclick="closeOverlay()">Hủy</button><button class="primary">${editing?'Lưu thay đổi':'Tạo khách hàng'}</button></div></form></div></div>`);
  const form=document.querySelector('#customerForm');
  const contactFields={phone:{input:form.elements.phone,message:document.querySelector('#phoneDuplicate'),label:'Số điện thoại này'},email:{input:form.elements.customerEmail,message:document.querySelector('#emailDuplicate'),label:'Email này'}};
  const versions={phone:0,email:0},timers={};
  async function checkContact(kind) {
    const {input,message,label}=contactFields[kind],value=input.value.trim(),version=++versions[kind];
    if(!value){input.setCustomValidity('');input.removeAttribute('aria-invalid');message.hidden=true;message.textContent='';return false;}
    if(kind==='phone'&&!/^\d+$/.test(value)){const text='Số điện thoại chỉ được chứa chữ số.';input.setCustomValidity(text);input.setAttribute('aria-invalid','true');message.textContent=text;message.hidden=false;return false;}
    try {
      const matches=await api(`/customers?search=${encodeURIComponent(value)}`);
      const normalized=kind==='email'?value.toLowerCase():value;
      const duplicate=(Array.isArray(matches)?matches:matches.items||[]).find(record=>idOf(record)!==idOf(customer)&&(kind==='phone'?String(record.phone||'').trim()===normalized:String(record.email||'').trim().toLowerCase()===normalized));
      if(version!==versions[kind])return false;
      const text=duplicate?`${label} đã được dùng bởi khách hàng ${duplicate.name}.`:'';
      input.setCustomValidity(duplicate && kind === 'email' ? text : '');
      if(duplicate && kind === 'email')input.setAttribute('aria-invalid','true');else input.removeAttribute('aria-invalid');
      message.textContent=text;
      message.hidden=!text;
      return Boolean(duplicate);
    } catch {
      if(version===versions[kind]){input.setCustomValidity('');input.removeAttribute('aria-invalid');message.hidden=true;message.textContent='';}
      return false;
    }
  }
  for(const kind of ['phone','email']) {
    const {input,message}=contactFields[kind];
    input.addEventListener('input',()=>{versions[kind]++;clearTimeout(timers[kind]);input.setCustomValidity('');input.removeAttribute('aria-invalid');message.hidden=true;message.textContent='';if(kind==='phone'&&input.value.trim()&&!/^\d+$/.test(input.value.trim())){const warning='Số điện thoại chỉ được chứa chữ số.';input.setCustomValidity(warning);input.setAttribute('aria-invalid','true');message.textContent=warning;message.hidden=false;}timers[kind]=setTimeout(()=>checkContact(kind),250);});
    input.addEventListener('blur',()=>{clearTimeout(timers[kind]);checkContact(kind);});
  }
  form.onsubmit=async e=>{e.preventDefault();const phone=contactFields.phone.input;if(!/^\d+$/.test(phone.value.trim())){checkContact('phone');phone.reportValidity();return;}const duplicates=await Promise.all(['phone','email'].map(async kind=>({kind,duplicate:await checkContact(kind)})));const firstDuplicate=duplicates.find(item=>item.kind==='email'&&item.duplicate);if(firstDuplicate){contactFields[firstDuplicate.kind].input.reportValidity();return;}const formData=Object.fromEntries(new FormData(form));formData.email=formData.customerEmail?.trim()||null;delete formData.customerEmail;try{const record=await api(`/customers${editing?`/${idOf(customer)}`:''}`,{method:editing?'PATCH':'POST',body:JSON.stringify(formData)});closeOverlay();await loadCustomers();toast(record.warnings?.length?'Đã lưu. Số điện thoại đã được dùng bởi khách khác.':editing?'Đã cập nhật khách hàng.':'Đã thêm khách hàng.');}catch(err){toast(err.message);}};
}
function enablePasswordVisibility(root) { root.querySelectorAll('input[type="password"]').forEach(input=>{if(input.closest('.password-input'))return;const wrapper=document.createElement('div');wrapper.className='password-input';input.parentNode.insertBefore(wrapper,input);wrapper.append(input);const button=document.createElement('button');button.type='button';button.className='password-toggle';button.setAttribute('aria-label','Hiện mật khẩu');button.setAttribute('aria-pressed','false');button.innerHTML='<svg class="eye-open" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg><svg class="eye-closed" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7s-3.6 7-10 7a10 10 0 0 1-4-.8"/></svg>';button.addEventListener('click',()=>{const visible=input.type==='password';input.type=visible?'text':'password';button.setAttribute('aria-label',visible?'Ẩn mật khẩu':'Hiện mật khẩu');button.setAttribute('aria-pressed',String(visible));input.focus();});wrapper.append(button);}); }
function overlay(html) { document.querySelector('#overlay')?.remove(); document.body.insertAdjacentHTML('beforeend',`<div id="overlay">${html}</div>`); enablePasswordVisibility(document.querySelector('#overlay')); } function closeOverlay() { document.querySelector('#overlay')?.remove(); }
window.productDrawer=productDrawer; window.stockModal=stockModal; window.categoryModal=categoryModal; window.customerModal=customerModal; window.editProduct=id => productDrawer(state.products.find(p => idOf(p)===id)); window.editCustomer=id => customerModal(state.customers.find(c => idOf(c)===id));
window.deleteProduct=async id => { const product=state.products.find(p=>idOf(p)===id); if(!confirm(`Chuyển sản phẩm "${product?.name||''}" vào danh sách đã xóa? Có thể khôi phục sau.`)) return; try { await api(`/products/${id}`,{ method: 'DELETE' }); closeOverlay(); await loadData(); render(); toast('Đã chuyển sản phẩm vào danh sách đã xóa.'); } catch(e) { toast(e.message); } }; window.deleteCustomer=async id => { if(state.user?.role!=='Owner')return; const customer=state.customers.find(c=>idOf(c)===id); if(!confirm(`Xóa vĩnh viễn hồ sơ khách hàng "${customer?.name||''}"? Đơn hàng cũ và tên khách đã lưu trong đơn vẫn được giữ.`)) return; try { await api(`/customers/${id}`,{ method: 'DELETE' }); await loadData(); render(); toast('Đã xóa hồ sơ khách hàng.'); } catch(e) { toast(e.message); } };
window.customerDetail=async id => { const c=state.customers.find(x=>idOf(x)===id); try { const orders=state.user?.role==='Owner'?await api('/orders/customer/'+id):[]; overlay(`<div class="modal-backdrop" onclick="if(event.target===this)closeOverlay()"><div class="modal"><div class="modal-head"><h2>Thông tin khách hàng</h2><button class="close" onclick="closeOverlay()">×</button></div><div class="customer-detail"><div class="avatar">${esc(initials(c?.name))}</div><div><b>${esc(c?.name||'Khách hàng')}</b><div class="muted">${esc(c?.email||'')}</div></div></div><p class="muted">☎ ${esc(c?.phone)}<br><br>⌖ ${esc(c?.address||'Chưa cập nhật địa chỉ')}</p><div class="panel-head"><h3>Lịch sử mua hàng</h3><span>${orders.length} đơn</span></div>${state.user?.role==='Owner'?orderTable(orders):'<p class=\"muted\">Lịch sử đơn hàng hiện chỉ dành cho Owner.</p>'}</div></div>`); } catch(err){toast(err.message);} };
async function findOrderCustomers(search) {
  const result = await api('/customers' + reportQuery({ page: 1, limit: 30, active: 'true', search: search.trim() }));
  return result.items;
}

window.openOrder = async () => {
  state.cart = [];
  state.orderCustomer = '';
  state.orderCustomerSearch = '';
  try {
    state.orderCustomerOptions = await findOrderCustomers('');
    renderOrderForm();
  } catch (error) { toast(error.message); }
};

function orderCartRows() {
  if (!state.cart.length) return '<div class="empty">Chọn sản phẩm để thêm vào đơn hàng.</div>';
  return state.cart.map((item, index) => `<div class="cart-item"><div><b>${esc(item.name)}</b>
    <div class="muted">${money(item.price)} / sản phẩm</div></div>
    <div class="qty"><button data-line="${index}" data-delta="-1">−</button><b>${item.quantity}</b>
      <button data-line="${index}" data-delta="1">+</button></div>
    <b>${money(item.price * item.quantity)}</b></div>`).join('');
}

function orderTotal() {
  return state.cart.reduce((total, item) => total + item.price * item.quantity, 0);
}

function renderOrderForm() {
  const subtotal = orderTotal();
  overlay(`<div class="modal-backdrop"><div id="checkoutModal" class="modal" style="width:min(1000px,100%);padding:26px"><div class="modal-head"><div><h2>Tạo đơn hàng mới</h2><span class="muted">Chọn khách hàng và thêm các mặt hàng</span></div><button class="close" onclick="closeOverlay()">×</button></div><div class="order-layout"><section><div class="panel"><div class="panel-head"><h3>1. Khách hàng</h3></div><input id="orderCustomerSearch" placeholder="Tìm tên, email hoặc số điện thoại…" value="${esc(state.orderCustomerSearch)}"><select id="orderCustomer" class="field" style="width:100%;padding:11px;border:1px solid var(--line);border-radius:8px"><option value="">Khách vãng lai</option>${state.orderCustomerOptions.map(c=>`<option value="${idOf(c)}" ${state.orderCustomer===idOf(c)?'selected':''}>${esc(c.name)} · ${esc(c.phone)}</option>`).join('')}</select><p id="orderCustomerEmpty" class="muted" ${state.orderCustomerOptions.length ? 'hidden' : ''}>Không tìm thấy khách. Có thể tiếp tục dưới dạng khách vãng lai.</p></div><div class="panel"><div class="panel-head"><h3>2. Thanh toán</h3></div><select id="orderPaymentMethod" class="field"><option value="cash">Tiền mặt</option><option value="card">Thẻ</option><option value="bank_transfer">Chuyển khoản</option></select></div><div class="panel"><div class="panel-head"><h3>3. Sản phẩm</h3><span>${state.products.filter(p=>p.recordStatus!=='DELETED'&&p.active!==false&&p.quantity>0).length} mặt hàng còn kho</span></div><div class="toolbar"><input id="orderProductSearch" placeholder="Tìm sản phẩm…"></div><div id="orderProductList">${orderProductList('')}</div></div><div id="checkoutCart" class="panel"><div class="panel-head"><h3>Giỏ hàng</h3><span>${state.cart.length} mặt hàng</span></div>${orderCartRows()}</div></section><aside class="panel summary"><div class="panel-head"><h3>Tóm tắt đơn hàng</h3></div><div class="summary-line"><span>Tạm tính</span><b data-order-total>${money(subtotal)}</b></div><div class="summary-line"><span>Thuế và giảm giá</span><span>Chưa hỗ trợ</span></div><div class="summary-line summary-total"><span>Tổng cộng</span><b data-order-total>${money(subtotal)}</b></div><button id="submitOrder" class="primary wide" ${!state.cart.length?'disabled':''}>Tạo đơn hàng</button><p class="muted" style="font-size:11px;line-height:1.6">Tồn kho được cập nhật tự động sau khi đơn hàng tạo thành công.</p></aside></div></div></div>`);
  const modal = document.getElementById('checkoutModal');
  const search = document.getElementById('orderCustomerSearch');
  const customers = document.getElementById('orderCustomer');
  const products = document.getElementById('orderProductList');
  const productSearch = document.getElementById('orderProductSearch');
  const cart = document.getElementById('checkoutCart');
  const submit = document.getElementById('submitOrder');
  let request = 0;
  let saving = false;

  function updateCart() {
    const header = cart.firstElementChild;
    header.querySelector('span').textContent = state.cart.length + ' mặt hàng';
    while (header.nextSibling) header.nextSibling.remove();
    header.insertAdjacentHTML('afterend', orderCartRows());
    modal.querySelectorAll('[data-order-total]').forEach(total => { total.textContent = money(orderTotal()); });
    submit.disabled = saving || !state.cart.length;
  }

  function changeQuantity(productId, delta) {
    if (saving) return;
    const product = state.products.find(item => idOf(item) === productId);
    if (!product) return;
    const index = state.cart.findIndex(item => idOf(item) === productId);
    const quantity = (state.cart[index]?.quantity ?? 0) + delta;
    if (quantity > product.quantity) {
      toast('Số lượng vượt tồn kho.');
      return;
    }
    if (!quantity && index >= 0) state.cart.splice(index, 1);
    else if (index >= 0) state.cart[index].quantity = quantity;
    else if (quantity > 0) state.cart.push({ ...product, quantity });
    updateCart();
  }

  async function searchCustomers(value) {
    const current = ++request;
    const matches = await findOrderCustomers(value);
    if (!modal.isConnected || current !== request) return;
    const selected = state.orderCustomerOptions.find(customer => idOf(customer) === state.orderCustomer);
    state.orderCustomerOptions = selected && !matches.some(customer => idOf(customer) === state.orderCustomer)
      ? [selected, ...matches] : matches;
    customers.replaceChildren(new Option('Khách vãng lai', ''), ...state.orderCustomerOptions.map(customer =>
      new Option(customer.name + ' · ' + customer.phone, idOf(customer))));
    customers.value = state.orderCustomer;
    document.getElementById('orderCustomerEmpty').hidden = matches.length > 0;
  }

  customers.onchange = () => { state.orderCustomer = customers.value; };
  liveSearch(search, searchCustomers, 180, () => { request++; });
  search.onkeydown = event => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    searchCustomers(search.value).catch(error => toast(error.message));
  };
  productSearch.oninput = () => { products.innerHTML = orderProductList(productSearch.value); };
  products.onclick = event => {
    const button = event.target.closest('.add-product');
    if (button) changeQuantity(button.dataset.id, 1);
  };
  cart.onclick = event => {
    const button = event.target.closest('[data-line]');
    const item = button && state.cart[Number(button.dataset.line)];
    if (!item) return;
    changeQuantity(idOf(item), Number(button.dataset.delta));
    cart.querySelector(`[data-line="${button.dataset.line}"][data-delta="${button.dataset.delta}"]`)?.focus({ preventScroll: true });
  };
  submit.onclick = async () => {
    if (saving || !state.cart.length) return;
    saving = submit.disabled = true;
    try {
      await api('/orders', { method: 'POST', body: JSON.stringify({
        customerId: state.orderCustomer || null,
        paymentMethod: document.getElementById('orderPaymentMethod').value,
        items: state.cart.map(product => ({ productId: idOf(product), quantity: product.quantity })),
      }) });
      if (modal.isConnected) closeOverlay();
      toast('Đơn hàng đã được tạo.');
      await loadData();
      if (state.page === 'dashboard') renderContent();
      else refreshList('products');
    } catch (error) { toast(error.message); }
    finally {
      saving = false;
      if (modal.isConnected) submit.disabled = !state.cart.length;
    }
  };
}
function orderProductList(q) { const list=state.products.filter(p => p.recordStatus!=='DELETED'&&p.active!==false&&p.quantity>0&&searchKey(`${p.name} ${p.sku}`).includes(searchKey(q.trim()))); return list.length? list.map(p => `<div class="cart-item"><div><b>${esc(p.name)}</b><div class="muted">${esc(p.sku)} · Còn ${p.quantity}</div></div><b>${money(p.price)}</b><button class="secondary add-product" data-id="${idOf(p)}">＋ Thêm</button></div>`).join(''):'<div class="empty">Không có sản phẩm phù hợp hoặc còn hàng.</div>'; }
async function openWorkspace() {
  await loadCurrentUser();
  if (state.user.mustChangePassword) {
    render();
    passwordModal(true);
    return;
  }
  try { await loadData(); }
  catch (error) { toast(error.message); }
  render();
}
async function boot() {
  if (state.token) {
    try { await openWorkspace(); return; }
    catch { clearSession(); }
  }
  renderLanding();
}
boot();
