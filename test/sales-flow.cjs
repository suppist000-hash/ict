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
    const ownerProfile = await expect(200, '/auth/me', { token: owner });
    assert.equal(ownerProfile.role, 'Owner');
    const post = (status, path, token, body) => expect(status, path, { method: 'POST', token, body });
    await post(201, '/auth/staff', owner, staffAccount);
    const staff = await login(staffAccount);
    const staffProfile = await expect(200, '/auth/me', { token: staff });
    assert.equal(staffProfile.role, 'Staff');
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
    await post(400, '/customers', staff, { name: 'Missing phone' });
    await post(400, '/customers', staff, { name: '  ', phone: '0903' });
    const second = await post(201, '/customers', staff, { name: 'Customer Two', phone: '0901' });
    assert.equal(second.warnings[0].code, 'DUPLICATE_PHONE');
    const edited = await expect(200, '/customers/' + second._id, {
      method: 'PATCH', token: staff, body: { phone: '0902' },
    });
    assert.equal(edited.phone, '0902');
    assert.equal((await expect(200, '/customers/' + second._id, { token: staff })).phone, '0902');
    assert.equal((await expect(200, '/customers?search=customer%20two', { token: staff }))[0]._id, second._id);
    assert.equal((await expect(200, '/customers?search=090', { token: staff })).length, 2);
    assert.deepEqual(await expect(200, '/customers?search=nonexistent', { token: staff }), []);

    await post(400, '/orders', staff, { items: [] });
    const rejected = await post(409, '/orders', staff, { items: [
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
      await assert.rejects(app.get(OrdersService).create({ items: [{ productId: id, quantity: 1 }] }, staffProfile.id), { code: 121 });
      assert.equal(await db.collection('orders').countDocuments(), 0);
      assert.equal((await expect(200, '/products/' + id, { token: staff })).quantity, 5);
      assert.equal(await db.collection('stockmovements').countDocuments({ type: 'sale' }), 0);
    } finally {
      await db.command({ collMod: 'orders', validator: {} });
    }

    const order = await post(201, '/orders', staff, { customerId: customer._id, items: [{ productId: id, quantity: 2 }] });
    assert.equal(order.total, 39.98);
    assert.equal(order.items[0].lineTotal, 39.98);
    const checkout = { method: 'POST', token: staff, body: { items: [
      { productId: id, quantity: 1 }, { productId: id, quantity: 1 },
    ] } };
    const concurrent = await Promise.all([request('/orders', checkout), request('/orders', checkout)]);
    assert.deepEqual(concurrent.map(r => r.status).sort(), [201, 409]);
    const walkIn = concurrent.find(r => r.status === 201).data;
    assert.equal(walkIn.customerId, null);
    assert.notEqual(walkIn.orderNumber, order.orderNumber);
    assert.equal((await expect(200, '/products/' + id, { token: staff })).quantity, 1);
    const latest = await post(201, '/orders', staff, {
      customerId: customer._id, items: [{ productId: legacyProduct.toString(), quantity: 1 }],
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
    await post(409, '/orders', staff, { items: [{ productId: id, quantity: 1 }] });
    await expect(403, '/orders/customer/' + customer._id, { token: staff });
    const history = await expect(200, '/orders/customer/' + customer._id, { token: owner });
    assert.deepEqual(history.map(entry => entry.orderNumber), [latest.orderNumber, order.orderNumber]);
    assert.equal(history[1].items[0].name, 'Renamed keyboard [XL]');
    assert.equal(history[1].total, 39.98);
    assert.ok(history.every(entry => entry.createdAt));

    const date = new Date().toISOString().slice(0, 10);
    const movements = await expect(200, stock + '/movements?from=' + date + '&to=' + date, { token: owner });
    assert.deepEqual(movements.map(m => m.type), ['sale', 'sale', 'adjustment', 'in', 'in']);
    assert.equal(movements[2].reason, 'Damage');
    assert.deepEqual(movements.map(m => m.quantity), [-2, -2, -1, 4, 2]);
    assert.deepEqual(movements.map(m => m.userId), [staffProfile.id, staffProfile.id, ownerProfile.id, staffProfile.id, ownerProfile.id]);
    assert.ok(movements.every((m, i) => m.date && (!i || movements[i - 1].date >= m.date)));
    assert.deepEqual(await expect(200, stock + '/movements?to=2000-01-01', { token: owner }), []);
    await expect(403, stock + '/movements', { token: staff });
    await post(204, '/auth/logout', staff);
    await expect(401, '/auth/me', { token: staff });
    await expect(200, '/auth/me', { token: owner });
    console.log('PASS: role and logout, catalogue, customers, stock movement, rollback and concurrent checkout');
  } finally {
    if (app) await app.close();
    await db.dropDatabase();
    await client.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
