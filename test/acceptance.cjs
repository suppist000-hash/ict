const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { randomBytes, randomUUID } = require('node:crypto');
const { MongoClient, ObjectId } = require('mongodb');

async function run() {
  const mode = process.argv[2];
  assert.ok(['postman', 'e2e'].includes(mode), 'Specify postman or e2e');
  const uri = new URL(process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/?directConnection=true');
  const dbName = 'ict_acceptance_' + randomUUID().replaceAll('-', '');
  uri.pathname = '/' + dbName;
  process.env.MONGO_URI = uri.toString();
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  process.env.STORE_NAME = 'Cửa hàng ICT';
  const client = new MongoClient(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  let app;
  await client.connect();
  const database = client.db(dbName);
  try {
    const { createApp } = require('../dist/main');
    app = await createApp(false);
    if (mode === 'e2e') {
      app.useStaticAssets(resolve(__dirname, '../frontend'), { prefix: '/salesflow-test/' });
    }
    await app.listen(0, '127.0.0.1');
    const baseUrl = await app.getUrl();

    async function post(path, body, token, status = 201) {
      const headers = { 'content-type': 'application/json' };
      if (token) headers.authorization = 'Bearer ' + token;
      const response = await fetch(baseUrl + '/api' + path, {
        method: 'POST', body: JSON.stringify(body), headers, signal: AbortSignal.timeout(15000),
      });
      assert.equal(response.status, status, path);
      return status === 204 ? undefined : response.json();
    }

    const owner = { name: 'Demo Owner', email: 'owner@example.test', password: randomBytes(12).toString('hex') };
    const staff = { name: 'Demo Staff', email: 'staff@example.test', password: randomBytes(12).toString('hex') };
    const login = async ({ email, password }) => (await post('/auth/login', { email, password })).accessToken;
    await post('/auth/register', owner);
    const ownerToken = await login(owner);
    await post('/auth/staff', staff, ownerToken);
    const temporaryToken = await login(staff);
    const permanent = randomBytes(12).toString('hex');
    await post('/auth/change-password', { currentPassword: staff.password, newPassword: permanent }, temporaryToken, 204);
    staff.password = permanent;
    const staffToken = await login(staff);
    await post('/categories', { name: 'Thiết bị' }, ownerToken);
    const product = await post('/products', {
      name: mode === 'e2e' ? 'Cypress Keyboard' : 'Postman Keyboard', sku: 'ICT-DEMO',
      category: 'Thiết bị', price: 25000, quantity: 5,
    }, ownerToken);

    if (mode === 'postman') {
      const customer = await post('/customers', { name: 'Postman Customer', phone: '0900000123' }, staffToken);
      const newman = require('newman');
      const result = await new Promise((resolve, reject) => {
        newman.run({
          collection: require('./postman/ict-sales.postman_collection.json'),
          envVar: Object.entries({ baseUrl, ownerToken, staffToken, customerId: customer._id, productId: product._id })
            .map(([key, value]) => ({ key, value })),
          reporters: ['cli'], timeoutRequest: 15000, bail: 'failure',
        }, (error, summary) => error ? reject(error) : resolve(summary));
      });
      assert.equal(result.run.failures.length, 0);
      return;
    }

    const sample = Array.from({ length: 200 }, (_, i) => ({
      _id: new ObjectId(), name: 'Sản phẩm mẫu ' + i, sku: 'SAMPLE-' + i, category: 'Thiết bị',
      price: 1000 + i, quantity: i % 27, lowStockThreshold: 5, active: true,
    }));
    await database.collection('products').insertMany(sample);
    const orders = Array.from({ length: 5000 }, (_, i) => {
      const source = sample[i % sample.length];
      const quantity = 1 + i % 4;
      const total = quantity * source.price;
      const _id = new ObjectId();
      return {
        _id, orderNumber: 'SAMPLE-' + _id, customerId: null, status: 'COMPLETED', paymentMethod: 'cash', total,
        createdAt: new Date(Date.now() - (i % 29) * 86400000), createdBy: 'fixture',
        items: [{ productId: source._id.toString(), name: source.name, sku: source.sku, quantity, price: source.price, lineTotal: total }],
      };
    });
    await database.collection('orders').insertMany(orders);
    // Some Electron-based editors pass this flag to terminal processes.
    delete process.env.ELECTRON_RUN_AS_NODE;
    const result = await require('cypress').run({
      config: { baseUrl }, env: { owner, staff }, browser: process.env.TEST_BROWSER || 'electron',
    });
    assert.ok(!result.failures, result.message);
    assert.equal(result.totalFailed, 0);
    assert.equal(result.totalPassed, 4);
  } finally {
    try { if (app) await app.close(); }
    finally {
      try { await database.dropDatabase(); }
      finally { await client.close(); }
    }
  }
}

run().catch(error => { console.error(error.message); process.exitCode = 1; });
