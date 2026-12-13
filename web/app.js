import { action, api, field, form, node, note, notify, owner, panel, post, safe, session } from './ui.js?v=7';
import { dashboard, reports } from './reports.js';
import { checkout, orders } from './sales.js?v=7';
import { catalogue, categories, customers } from './inventory.js?v=7';
import { password, staff } from './accounts.js';

const view = document.getElementById('view');
const navigation = document.getElementById('navigation');
const sessionBox = document.getElementById('session');
let navigationVersion = 0;
const pages = [
  ['overview', 'Tổng quan', dashboard],
  ['checkout', 'Bán hàng', checkout],
  ['orders', 'Đơn hàng', orders],
  ['catalogue', 'Sản phẩm và kho', catalogue],
  ['customers', 'Khách hàng', customers],
  ['categories', 'Danh mục', categories, true],
  ['reports', 'Báo cáo', reports, true],
  ['staff', 'Nhân viên', staff, true],
  ['password', 'Đổi mật khẩu', password],
];

function login() {
  navigationVersion++;
  session.token = null;
  session.user = null;
  navigation.hidden = true;
  sessionBox.hidden = true;
  navigation.replaceChildren();
  sessionBox.replaceChildren();
  document.getElementById('print-area').replaceChildren();
  document.getElementById('print-area').hidden = true;
  const box = panel('Đăng nhập', form([
    field('Email', 'email', { type: 'email', required: true, autocomplete: 'username' }),
    field('Mật khẩu', 'password', { type: 'password', required: true, autocomplete: 'current-password' }),
  ], 'Đăng nhập', async data => {
    const result = await post('/auth/login', data);
    Object.assign(session, { token: result.accessToken, user: result.user });
    sessionBox.replaceChildren(node('span', {}, result.user.name + ' · ' + result.user.role),
      action('Đăng xuất', async () => { await post('/auth/logout'); login(); }));
    sessionBox.hidden = false;
    const accessible = pages.filter(([id, , , restricted]) =>
      (!restricted || owner()) && (!session.user.mustChangePassword || id === 'password'));
    navigation.replaceChildren(...accessible.map(([id, name]) => {
      const item = action(name, () => show(id));
      item.dataset.page = id;
      return item;
    }));
    navigation.hidden = false;
    await show(session.user.mustChangePassword ? 'password' : 'overview');
  }));
  box.classList.add('login');
  view.replaceChildren(box);
}

async function show(id) {
  if (!session.token) return;
  const selected = pages.find(page => page[0] === id);
  if (!selected || (selected[3] && !owner()) || (session.user.mustChangePassword && id !== 'password')) return;
  const version = ++navigationVersion;
  for (const item of navigation.children) {
    if (item.dataset.page === id) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  }
  notify();
  view.replaceChildren(note('Đang tải…'));
  try {
    const content = await selected[2]({ go: show, logout: login });
    if (version === navigationVersion) view.replaceChildren(...[content].flat());
  } catch (error) {
    if (version === navigationVersion) {
      view.replaceChildren(action('Thử lại', () => show(id)));
      notify(error.message, true);
    }
  }
}

document.addEventListener('session-ended', login);
login();
