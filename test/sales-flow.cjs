const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
require('reflect-metadata');
const { MongoClient, ObjectId } = require('mongodb');
const { NestFactory } = require('@nestjs/core');
const { SwaggerModule, DocumentBuilder } = require('@nestjs/swagger');

async function run() {
  const uri = new URL(process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/?directConnection=true');
  const dbName = 'sales_order_test_' + randomUUID().replaceAll('-', '');
  uri.pathname = '/' + dbName;
  process.env.MONGO_URI = uri.toString();
  process.env.JWT_SECRET = randomUUID();

  const client = new MongoClient(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  let app;
  await client.connect();
  const db = client.db(dbName);
  try {
    const legacyProduct = new ObjectId();
    await db.collection('products').insertOne({
      _id: legacyProduct, sku: 'LEGACY', name: 'Legacy', category: 'Imported',
      price: 3, quantity: 1, lowStockThreshold: 2,
    });
    await db.collection('customers').createIndex({ email: 1 }, { unique: true });
    await db.collection('customers').insertOne({ name: 'Legacy contact', phone: '0800', active: true });
    const { AppModule } = require('../dist/app.module');
    const { appValidationPipe } = require('../dist/common/validation/validation');
    app = await NestFactory.create(AppModule, { logger: ['error'], abortOnError: false });
    app.setGlobalPrefix('api');
    app.useGlobalPipes(appValidationPipe);
    const spec = SwaggerModule.createDocument(app, new DocumentBuilder().addBearerAuth().build());
    assert.ok(spec.paths['/api/products/{id}/stock/movements'].get);
    assert.ok(spec.paths['/api/products'].get.parameters.some(p => p.name === 'status'));
    await app.listen(0, '127.0.0.1');
    const url = await app.getUrl();

    const request = async (path, { method = 'GET', token, body } = {}) => {
      const headers = body ? { 'content-type': 'application/json' } : {};
      if (token) headers.authorization = 'Bearer ' + token;
      const res = await fetch(url + '/api' + path, {
        method, headers, body: JSON.stringify(body), signal: AbortSignal.timeout(15000),
      });
      return { status: res.status, data: res.status === 204 ? null : await res.json() };
    };
    const expect = async (status, path, options) => {
      const result = await request(path, options);
      assert.equal(result.status, status, path + ' ' + JSON.stringify(result.data));
      return result.data;
    };
    const ownerAccount = { name: 'Owner', email: 'owner@example.com', password: 'test-password' };
    const staffAccount = { ...ownerAccount, name: 'Staff', email: 'staff@example.com' };
    await expect(201, '/auth/register', { method: 'POST', body: ownerAccount });
    await expect(409, '/auth/register', { method: 'POST', body: staffAccount });
    await expect(401, '/auth/login', { method: 'POST', body: {
      email: ownerAccount.email, password: 'wrong-password',
    } });
    const login = async (account) => (await expect(201, '/auth/login', {
      method: 'POST', body: { email: account.email, password: account.password },
    })).accessToken;
    const owner = await login(ownerAccount);
    const claims = JSON.parse(Buffer.from(owner.split('.')[1], 'base64url').toString('utf8'));
    assert.ok(!('email' in claims) && !('password' in claims));
    const ownerProfile = await expect(200, '/auth/me', { token: owner });
    assert.equal(ownerProfile.role, 'Owner');
    const post = (status, path, token, body) => expect(status, path, { method: 'POST', token, body });
    const staffRecord = await post(201, '/auth/staff', owner, staffAccount);
    for (const key of ['password', 'passwordHash', 'passwordSalt']) assert.ok(!(key in staffRecord));
    const temporaryToken = await login(staffAccount);
    const temporaryProfile = await expect(200, '/auth/me', { token: temporaryToken });
    assert.equal(temporaryProfile.mustChangePassword, true);
    await expect(403, '/products', { token: temporaryToken });
    await post(400, '/auth/change-password', temporaryToken, { newPassword: 'changed-password' });
    await post(400, '/auth/change-password', temporaryToken, { currentPassword: staffAccount.password, newPassword: 'short' });
    await post(401, '/auth/change-password', temporaryToken, { currentPassword: 'incorrect', newPassword: 'changed-password' });
    await post(204, '/auth/change-password', temporaryToken, { currentPassword: staffAccount.password, newPassword: 'changed-password' });
    await expect(401, '/auth/me', { token: temporaryToken });
    await post(401, '/auth/login', undefined, { email: staffAccount.email, password: staffAccount.password });
    staffAccount.password = 'changed-password';
    const staff = await login(staffAccount);
    const staffProfile = await expect(200, '/auth/me', { token: staff });
    assert.equal(staffProfile.role, 'Staff');
    await expect(403, '/auth/staff', { token: staff });
    await post(403, '/auth/staff/' + staffRecord._id + '/reset-password', staff, { temporaryPassword: 'bad-attempt' });
    assert.ok((await expect(200, '/categories', { token: staff })).some(c => c.name === 'Imported'));
    await post(403, '/categories', staff, { name: 'Hardware' });
    const category = await post(201, '/categories', owner, { name: 'Hardware' });
    await post(409, '/categories', owner, { name: 'hardware' });
    const draft = { name: 'Keyboard [XL]', category: 'Hardware', sku: 'KB-1', price: 19.99, quantity: 2 };
    await post(400, '/products', owner, { ...draft, sku: '' });
    await post(403, '/products', staff, draft);
    const product = await post(201, '/products', owner, draft);
    await post(409, '/products', owner, draft);
    const id = product._id;
    const stock = '/products/' + id + '/stock';
    const matches = await expect(200, '/products?search=%5BXL%5D&category=Hardware&status=Low', { token: staff });
    assert.deepEqual(matches.map(item => item._id), [id]);
    assert.equal(matches[0].lowStockAlert, true);
    assert.equal(matches[0].price, 19.99);
    const patchProduct = (status, token, body) => expect(status, '/products/' + id, { method: 'PATCH', token, body });
    await patchProduct(403, staff, { name: 'Renamed keyboard' });
    await patchProduct(200, owner, { name: 'Renamed keyboard [XL]' });
    const bySku = await expect(200, '/products?search=kb-1&category=Hardware', { token: staff });
    assert.equal(bySku[0].name, 'Renamed keyboard [XL]');
    assert.equal(bySku[0].quantity, 2);
    assert.deepEqual(await expect(200, '/products?search=kb-1&category=Imported', { token: staff }), []);

    await post(400, stock + '/receive', staff, { quantity: 0 });
    const received = await post(201, stock + '/receive', staff, { quantity: 4 });
    assert.equal(received.quantity, 6);
    assert.equal(received.status, 'Current');
    assert.equal(received.lowStockAlert, false);
    await post(403, stock + '/adjust', staff, { quantity: -1, reason: 'Damage' });
    await post(400, stock + '/adjust', owner, { quantity: -1, reason: '  ' });
    await post(409, stock + '/adjust', owner, { quantity: -7, reason: 'Damage' });
    await post(201, stock + '/adjust', owner, { quantity: -1, reason: 'Damage' });

    const customer = await post(201, '/customers', staff, { name: 'Customer One', phone: '0901' });
    assert.ok(!('phoneUnique' in customer));
    await post(400, '/customers', staff, { name: 'Missing phone' });
    await post(400, '/customers', staff, { name: 'Invalid phone', phone: 'abc123' });
    await expect(400, '/customers/' + customer._id, { method: 'PATCH', token: staff, body: { phone: '12-34' } });
    await post(400, '/customers', staff, { name: '  ', phone: '0903' });
    const duplicate = await post(409, '/customers', staff, { name: 'Customer Two', phone: ' 0901 ' });
    assert.equal(duplicate.code, 'DUPLICATE_PHONE');
    await post(409, '/customers', owner, { name: 'New contact', phone: '0800' });
    const second = await post(201, '/customers', staff, { name: 'Customer Two', phone: '0903' });
    const conflict = await expect(409, '/customers/' + second._id, {
      method: 'PATCH', token: staff, body: { phone: '0901', name: 'Rejected change' },
    });
    assert.equal(conflict.code, 'DUPLICATE_PHONE');
    assert.equal((await expect(200, '/customers/' + second._id, { token: staff })).phone, '0903');
    await expect(200, '/customers/' + second._id, {
      method: 'PATCH', token: staff, body: { phone: '0903', email: 'two@example.test' },
    });
    await post(409, '/customers', staff, { name: 'Another', phone: '0904', email: 'two@example.test' });
    const edited = await expect(200, '/customers/' + second._id, {
      method: 'PATCH', token: staff, body: { phone: '0902' },
    });
    assert.equal(edited.phone, '0902');
    assert.ok(!('phoneUnique' in edited));
    assert.equal((await expect(200, '/customers/' + second._id, { token: staff })).phone, '0902');
    assert.equal((await expect(200, '/customers?search=customer%20two', { token: staff }))[0]._id, second._id);
    assert.equal((await expect(200, '/customers?search=090', { token: staff })).length, 2);
    assert.deepEqual(await expect(200, '/customers?search=nonexistent', { token: staff }), []);

    // Concurrent requests for the now released number must produce only one record.
    const attempts = await Promise.all([owner, staff].map(token => request('/customers', {
      method: 'POST', token, body: { name: 'Concurrent contact', phone: '0903' },
    })));
    assert.deepEqual(attempts.map(result => result.status).sort(), [201, 409]);
    assert.equal(attempts.find(result => result.status === 409).data.code, 'DUPLICATE_PHONE');
    assert.equal(await db.collection('customers').countDocuments({ phone: '0903' }), 1);

    await post(400, '/orders', staff, { paymentMethod: 'cash', items: [] });
    await post(400, '/orders', staff, { items: [{ productId: id, quantity: 1 }] });
    await post(400, '/orders', staff, { paymentMethod: 'invalid', items: [{ productId: id, quantity: 1 }] });
    const rejected = await post(409, '/orders', staff, { paymentMethod: 'cash', items: [
      { productId: id, quantity: 1 }, { productId: legacyProduct.toString(), quantity: 2 },
    ] });
    assert.equal(rejected.availableQuantity, 1);
    assert.equal(await db.collection('orders').countDocuments(), 0);
    assert.equal((await expect(200, '/products/' + id, { token: staff })).quantity, 5);
    assert.equal(await db.collection('stockmovements').countDocuments({ type: 'sale' }), 0);

    // Force a database failure after stock has been deducted and the movement written.
    const { OrdersService } = require('../dist/orders/orders.service');
    await db.command({ collMod: 'orders', validator: { $jsonSchema: { required: ['testOnlyRequiredField'] } } });
    try {
      await assert.rejects(app.get(OrdersService).create({ paymentMethod: 'cash', items: [{ productId: id, quantity: 1 }] }, staffProfile.id), { code: 121 });
      assert.equal(await db.collection('orders').countDocuments(), 0);
      assert.equal((await expect(200, '/products/' + id, { token: staff })).quantity, 5);
      assert.equal(await db.collection('stockmovements').countDocuments({ type: 'sale' }), 0);
    } finally {
      await db.command({ collMod: 'orders', validator: {} });
    }

    const order = await post(201, '/orders', staff, { paymentMethod: 'card', customerId: customer._id, items: [{ productId: id, quantity: 2 }] });
    assert.equal(order.total, 39.98);
    assert.equal(order.items[0].lineTotal, 39.98);
    const checkout = { method: 'POST', token: staff, body: { paymentMethod: 'cash', items: [
      { productId: id, quantity: 1 }, { productId: id, quantity: 1 },
    ] } };
    const concurrent = await Promise.all([request('/orders', checkout), request('/orders', checkout)]);
    assert.deepEqual(concurrent.map(r => r.status).sort(), [201, 409]);
    const walkIn = concurrent.find(r => r.status === 201).data;
    assert.equal(walkIn.customerId, null);
    assert.notEqual(walkIn.orderNumber, order.orderNumber);
    assert.equal((await expect(200, '/products/' + id, { token: staff })).quantity, 1);
    const latest = await post(201, '/orders', staff, {
      paymentMethod: 'bank_transfer', customerId: customer._id, items: [{ productId: legacyProduct.toString(), quantity: 1 }],
    });
    const out = await expect(200, '/products?status=Out', { token: staff });
    assert.ok(out.some(product => product._id === legacyProduct.toString() && product.status === 'Out'));

    await expect(409, '/categories/' + category._id, { method: 'DELETE', token: owner });
    await expect(200, '/categories/' + category._id, { method: 'PATCH', token: owner, body: { name: 'Equipment' } });
    assert.equal((await expect(200, '/products/' + id, { token: staff })).category, 'Equipment');
    assert.ok((await expect(200, '/categories', { token: staff })).some(c => c.name === 'Equipment'));
    assert.deepEqual(await expect(200, '/products?category=Hardware', { token: staff }), []);
    assert.equal((await expect(200, '/products?category=Equipment', { token: staff }))[0]._id, id);
    const emptyCategory = await post(201, '/categories', owner, { name: 'Empty' });
    await expect(204, '/categories/' + emptyCategory._id, { method: 'DELETE', token: owner });
    await expect(200, '/products/' + id, { method: 'DELETE', token: owner });
    await post(404, '/orders', staff, { paymentMethod: 'cash', items: [{ productId: id, quantity: 1 }] });
    await expect(403, '/orders/customer/' + customer._id, { token: staff });
    const history = await expect(200, '/orders/customer/' + customer._id, { token: owner });
    assert.deepEqual(history.map(entry => entry.orderNumber), [latest.orderNumber, order.orderNumber]);
    assert.equal(history[1].items[0].name, 'Renamed keyboard [XL]');
    assert.equal(history[1].total, 39.98);
    assert.ok(history.every(entry => entry.createdAt));

    const list = await expect(200, '/orders?limit=1&page=2', { token: staff });
    assert.equal(list.total, 3);
    assert.equal(list.items[0]._id, walkIn._id);
    const found = await expect(200, '/orders?number=' + order.orderNumber + '&customer=Customer%20One', { token: staff });
    assert.deepEqual(found.items.map(row => row.paymentMethod), ['card']);
    const invoice = await expect(200, '/orders/' + order._id + '/invoice', { token: staff });
    assert.equal(invoice.paymentMethod, 'card');
    assert.equal(invoice.total, order.total);
    assert.ok(invoice.storeName && invoice.orderNumber && invoice.createdAt && invoice.items[0].name);
    assert.ok(!('customerId' in invoice) && !('createdBy' in invoice));
    await expect(400, '/orders?page=0', { token: staff });

    const customerStatus = '/customers/' + customer._id + '/status';
    const hideCustomer = { method: 'PATCH', body: { active: false } };
    await expect(403, customerStatus, { ...hideCustomer, token: staff });
    assert.equal((await expect(200, customerStatus, { ...hideCustomer, token: owner })).active, false);
    assert.equal((await expect(200, '/customers?active=false', { token: owner }))[0]._id, customer._id);
    assert.deepEqual(await expect(200, '/customers?search=Customer%20One', { token: staff }), []);
    await post(409, '/customers', staff, { name: 'Hidden number', phone: '0901' });
    assert.equal((await expect(200, '/orders/customer/' + customer._id, { token: owner })).length, 2);
    await post(409, '/orders', staff, { paymentMethod: 'cash', customerId: customer._id,
      items: [{ productId: id, quantity: 1 }] });
    await expect(200, customerStatus, { method: 'PATCH', token: owner, body: { active: true } });
    assert.equal((await expect(200, '/customers?search=Customer%20One', { token: staff }))[0]._id, customer._id);

    const customerOrders = await expect(200, '/orders?search=Customer%20One&limit=1', { token: staff });
    assert.equal(customerOrders.totalPages, 2);
    assert.equal(customerOrders.items[0].customerName, 'Customer One');
    const byNumber = await expect(200, '/orders?search=' + order.orderNumber, { token: staff });
    assert.equal(byNumber.items[0]._id, order._id);

    await expect(403, '/customers/' + customer._id, { method: 'DELETE', token: staff });
    await expect(200, '/customers/' + customer._id, { method: 'DELETE', token: owner });
    await expect(404, '/customers/' + customer._id, { token: owner });
    await post(201, '/customers', staff, { name: 'Reassigned number', phone: '0901' });
    assert.deepEqual(await expect(200, '/customers?search=Customer%20One', { token: staff }), []);
    assert.deepEqual(await expect(200, '/customers?active=false', { token: owner }), []);
    assert.equal((await expect(200, '/orders/customer/' + customer._id, { token: owner })).length, 2);
    assert.equal((await expect(200, '/orders/' + order._id, { token: staff })).customerName, 'Customer One');
    await post(404, '/orders', staff, { paymentMethod: 'cash', customerId: customer._id,
      items: [{ productId: id, quantity: 1 }] });

    const today = (await expect(200, '/reports/dashboard', { token: owner })).date;
    const staffKpis = await expect(200, '/reports/dashboard', { token: staff });
    assert.ok(!('todaySales' in staffKpis) && !('totalRevenue' in staffKpis));
    assert.equal(staffKpis.totalProducts, 1);
    const trend = await expect(200, '/reports/sales-trend', { token: owner });
    assert.equal(trend.points.length, 7);
    assert.equal(trend.points.at(-1).date, today);
    assert.equal(trend.points.at(-1).amount, 82.96);
    assert.ok(trend.points.slice(0, 6).every(point => point.amount === 0));
    await expect(403, '/reports/sales-trend', { token: staff });
    await expect(403, '/reports/stock-by-category', { token: staff });
    await expect(401, '/reports/dashboard');
    const stockReport = await expect(200, '/reports/stock-by-category', { token: owner });
    assert.equal(stockReport.totalStock, 0);
    assert.ok(stockReport.categories.every(group => group.share === 0));
    const range = 'from=' + today + '&to=' + today;
    for (const period of ['day', 'week', 'month']) {
      const report = await expect(200, '/reports/revenue?' + range + '&period=' + period, { token: owner });
      assert.equal(report.totalRevenue, 82.96);
      assert.equal(report.totalOrders, 3);
    }
    await expect(403, '/reports/revenue?' + range, { token: staff });
    await expect(403, '/reports/revenue.csv?' + range, { token: staff });
    const csv = await fetch(url + '/api/reports/revenue.csv?' + range, { headers: { authorization: 'Bearer ' + owner } });
    assert.equal(csv.status, 200);
    const bytes = Buffer.from(await csv.arrayBuffer());
    assert.equal(bytes.subarray(0, 3).toString('hex'), 'efbbbf');
    assert.match(bytes.toString('utf8'), /Tổng,3,82\.96/);
    await expect(400, '/reports/revenue?from=2026-02-30&to=2026-03-01', { token: owner });
    for (const period of ['7d', '30d', 'custom&' + range]) {
      const top = await expect(200, '/reports/top-products?period=' + period, { token: owner });
      assert.equal(top.items[0].productId, id);
      assert.equal(top.items[0].unitsSold, 4);
      assert.equal(top.items[0].revenue, 79.96);
    }
    await expect(403, '/reports/top-products', { token: staff });
    await expect(400, '/reports/top-products?period=custom', { token: owner });

    const { dateBoundary } = require('../dist/common/local-date');
    const localMidnight = dateBoundary('2001-01-01');
    const outside = new Date(localMidnight.getTime() - 1);
    const fixtureProducts = Array.from({ length: 7 }, (_, i) => ({
      _id: new ObjectId(), name: 'Rank ' + i, price: 100, sku: 'RANK-' + i,
      category: i < 3 ? 'Group A' : 'Group B', quantity: 2, lowStockThreshold: 2, active: true,
    }));
    await db.collection('products').insertMany(fixtureProducts);
    const fixture = (product, quantity, createdAt, status = 'COMPLETED') => ({
      _id: new ObjectId(), customerId: null, status, createdAt, total: 100 * quantity,
      items: [{ productId: product._id, sku: product.sku, name: product.name, price: 100, quantity }],
    });
    await db.collection('orders').insertMany([
      ...fixtureProducts.slice(0, 6).map((product, i) => fixture(product, i + 1, localMidnight)),
      fixture(fixtureProducts[6], 90, outside),
      fixture(fixtureProducts[6], 90, localMidnight, 'CANCELLED'),
    ]);
    const sampleRange = 'from=2001-01-01&to=2001-01-01';
    const sampleReport = await expect(200, '/reports/revenue?period=week&' + sampleRange, { token: owner });
    assert.deepEqual(sampleReport.rows, [{ date: '2001-01-01', orders: 6, revenue: 2100 }]);
    const ranking = await expect(200, '/reports/top-products?period=custom&' + sampleRange, { token: owner });
    assert.deepEqual(ranking.items.map(item => item.unitsSold), [6, 5, 4, 3, 2]);
    assert.equal(ranking.items[0].revenue, 600);
    const stockSplit = await expect(200, '/reports/stock-by-category', { token: owner });
    assert.equal(stockSplit.totalStock, 14);
    assert.equal(stockSplit.categories.reduce((sum, row) => sum + row.quantity, 0), 14);
    assert.ok(Math.abs(stockSplit.categories.reduce((sum, row) => sum + row.share, 0) - 1) < 1e-12);
    const allHistorical = await expect(200, '/orders?' + sampleRange, { token: staff });
    assert.equal(allHistorical.total, 7);
    assert.equal(allHistorical.items.filter(item => item.status === 'CANCELLED').length, 1);
    const historicalOrders = await expect(200, '/orders?status=COMPLETED&' + sampleRange, { token: staff });
    assert.equal(historicalOrders.total, 6);
    assert.equal(historicalOrders.items[0].paymentMethod, null);
    const legacyId = historicalOrders.items[0]._id;
    const byLegacyNumber = await expect(200, '/orders?number=' + historicalOrders.items[0].orderNumber, { token: staff });
    assert.equal(byLegacyNumber.items[0]._id, legacyId);

    const date = new Date().toISOString().slice(0, 10);
    const movements = await expect(200, stock + '/movements?from=' + date + '&to=' + date, { token: owner });
    assert.deepEqual(movements.map(m => m.type), ['sale', 'sale', 'adjustment', 'in', 'in']);
    assert.equal(movements[2].reason, 'Damage');
    assert.deepEqual(movements.map(m => m.quantity), [-2, -2, -1, 4, 2]);
    assert.deepEqual(movements.map(m => m.userId), [staffProfile.id, staffProfile.id, ownerProfile.id, staffProfile.id, ownerProfile.id]);
    assert.ok(movements.every((m, i) => m.date && (!i || movements[i - 1].date >= m.date)));
    assert.deepEqual(await expect(200, stock + '/movements?to=2000-01-01', { token: owner }), []);
    await expect(403, stock + '/movements', { token: staff });
    await post(201, '/categories', owner, { name: 'Lifecycle' });
    const lifecycle = await post(201, '/products', owner, {
      name: 'Lifecycle product', sku: 'LIFECYCLE', category: 'Lifecycle', price: 25, quantity: 8,
    });
    const lifecycleItem = quantity => ({ productId: lifecycle._id, quantity });
    const lifecycleOrder = await post(201, '/orders', staff, { paymentMethod: 'cash', items: [lifecycleItem(2)] });
    const lifecyclePath = '/orders/' + lifecycleOrder._id;
    const updateOrder = { method: 'PATCH', body: { paymentMethod: 'card', items: [lifecycleItem(3)] } };
    await expect(403, lifecyclePath, { ...updateOrder, token: staff });
    const updatedOrder = await expect(200, lifecyclePath, { ...updateOrder, token: owner });
    assert.equal(updatedOrder.total, 75);
    assert.equal(updatedOrder.paymentMethod, 'card');
    await expect(409, lifecyclePath, { method: 'PATCH', token: owner, body: { items: [lifecycleItem(9)] } });
    assert.equal((await expect(200, '/products/' + lifecycle._id, { token: owner })).quantity, 5);

    await expect(200, '/products/' + lifecycle._id, { method: 'DELETE', token: owner });
    await post(403, lifecyclePath + '/cancel', staff, {});
    const cancelled = await post(201, lifecyclePath + '/cancel', owner, { reason: 'Returned' });
    assert.equal(cancelled.status, 'CANCELLED');
    await post(409, lifecyclePath + '/cancel', owner, {});
    const stockAfterCancel = await expect(200, '/products?recordStatus=DELETED', { token: owner });
    assert.equal(stockAfterCancel.find(product => product._id === lifecycle._id).quantity, 8);
    await expect(409, lifecyclePath + '/invoice', { token: owner });

    await post(204, '/auth/logout', staff);
    await expect(401, '/auth/me', { token: staff });
    await expect(200, '/auth/me', { token: owner });
    const oldStaffToken = await login(staffAccount);
    await post(204, '/auth/staff/' + staffRecord._id + '/reset-password', owner, { temporaryPassword: 'reset-password' });
    await expect(401, '/auth/me', { token: oldStaffToken });
    await post(401, '/auth/login', undefined, { email: staffAccount.email, password: staffAccount.password });
    const resetToken = await login({ ...staffAccount, password: 'reset-password' });
    await expect(403, '/orders', { token: resetToken });
    const deactivateStaff = '/auth/staff/' + staffRecord._id + '/deactivate';
    await post(403, deactivateStaff, resetToken, {});
    await post(204, deactivateStaff, owner, {});
    await expect(401, '/auth/me', { token: resetToken });
    const inactiveStaff = await expect(200, '/auth/staff', { token: owner });
    assert.equal(inactiveStaff[0].active, false);
    await expect(204, '/auth/staff/' + staffRecord._id, { method: 'DELETE', token: owner });
    await post(401, '/auth/login', undefined, { email: staffAccount.email, password: 'reset-password' });
    const staffList = await expect(200, '/auth/staff', { token: owner });
    assert.equal(staffList.length, 0);
    await post(204, '/auth/change-password', owner, { currentPassword: ownerAccount.password, newPassword: 'owner-new-password' });
    await expect(401, '/auth/me', { token: owner });
    const newOwner = await login({ ...ownerAccount, password: 'owner-new-password' });
    assert.equal((await expect(200, '/auth/me', { token: newOwner })).role, 'Owner');
    console.log('PASS: accounts, catalogue, customers, invoice, payments, reports, rollback and concurrent checkout');
  } finally {
    if (app) await app.close();
    await db.dropDatabase();
    await client.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
