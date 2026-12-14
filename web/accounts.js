import { action, api, field, form, node, note, notify, panel, post, renderTable } from './ui.js';

const passwordField = (label, name, attributes = {}) => field(label, name, {
  type: 'password', required: true, maxlength: 256, ...attributes,
});

export function password({ logout }) {
  return panel('Đổi mật khẩu', note('Mật khẩu mới có ít nhất 8 ký tự. Sau khi đổi, hãy đăng nhập lại.'), form([
    passwordField('Mật khẩu hiện tại', 'currentPassword', { autocomplete: 'current-password' }),
    passwordField('Mật khẩu mới', 'newPassword', { minlength: 8, autocomplete: 'new-password' }),
  ], 'Lưu mật khẩu', async data => {
    await post('/auth/change-password', data);
    logout();
    notify('Đã đổi mật khẩu. Hãy đăng nhập lại.');
  }));
}

export async function staff() {
  const list = node('div');
  const edit = node('div');
  async function refresh() {
    const users = await api('/auth/staff');
    list.replaceChildren(renderTable(['Nhân viên', 'Email', 'Trạng thái', 'Thao tác'], users.map(user => [
      user.name, user.email, !user.active ? 'Đã vô hiệu hóa' : user.mustChangePassword ? 'Chờ đổi mật khẩu' : 'Đang hoạt động',
      node('div', { className: 'actions' },
        user.active ? action('Đặt lại mật khẩu', () => {
          edit.replaceChildren(form([
            passwordField('Mật khẩu tạm mới cho ' + user.name, 'temporaryPassword', { minlength: 8, autocomplete: 'new-password' }),
          ], 'Lưu mật khẩu tạm', async data => {
            await post('/auth/staff/' + user._id + '/reset-password', data);
            edit.replaceChildren();
            await refresh();
            notify('Đã đặt lại mật khẩu.');
          }));
          edit.querySelector('input').focus();
        }) : null,
        user.active ? action('Vô hiệu hóa', async () => {
          if (!window.confirm('Vô hiệu hóa tài khoản ' + user.name + '? Phiên đăng nhập hiện tại sẽ bị thu hồi.')) return;
          await post('/auth/staff/' + user._id + '/deactivate');
          edit.replaceChildren();
          await refresh();
          notify('Đã vô hiệu hóa tài khoản nhân viên.');
        }) : null),
    ])));
  }
  const create = form([
    field('Tên nhân viên', 'name', { minlength: 2, required: true }),
    field('Email nhân viên', 'email', { type: 'email', required: true }),
    passwordField('Mật khẩu tạm', 'password', { minlength: 8, autocomplete: 'new-password' }),
  ], 'Tạo nhân viên', async (data, form) => {
    await post('/auth/staff', data);
    form.reset();
    await refresh();
    notify('Đã tạo nhân viên. Nhân viên cần đổi mật khẩu ở lần đăng nhập đầu.');
  });
  await refresh();
  return panel('Quản lý nhân viên', create, edit, list);
}
