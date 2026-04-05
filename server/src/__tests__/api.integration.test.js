const mongoose = require('mongoose');
const request = require('supertest');

jest.setTimeout(30000);

const TEST_DB =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/rrcloud-accounting-test';

const describeIntegration =
  process.env.TEST_MONGODB_URI || process.env.RUN_INTEGRATION_TESTS === '1'
    ? describe
    : describe.skip;

describeIntegration('API integration (requires MongoDB)', () => {
  let app;

  beforeAll(async () => {
    process.env.MONGODB_URI = TEST_DB;
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-ci';
    app = require('../app');
    await mongoose.connect(TEST_DB, { serverSelectionTimeoutMS: 10000 });
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  afterEach(async () => {
    const { collections } = mongoose.connection;
    for (const key of Object.keys(collections)) {
      await collections[key].deleteMany({});
    }
  });

  it('registers and logs in', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Test User',
      email: 'user@example.com',
      password: 'password1',
    });
    expect(reg.status).toBe(201);
    expect(reg.body.token).toBeTruthy();

    const login = await request(app).post('/api/auth/login').send({
      email: 'user@example.com',
      password: 'password1',
    });
    expect(login.status).toBe(200);
    expect(login.body.token).toBeTruthy();
  });

  it('creates, lists, updates, and deletes a transaction', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'T',
      email: `tx${Date.now()}@t.com`,
      password: 'password1',
    });
    const token = reg.body.token;

    const create = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        date: new Date().toISOString(),
        description: 'Test sale',
        amount: 50,
        type: 'credit',
        category: 'sales',
      });
    expect(create.status).toBe(201);
    const id = create.body.id;

    const list = await request(app)
      .get('/api/transactions')
      .set('Authorization', `Bearer ${token}`);
    expect(list.status).toBe(200);
    expect(list.body.items).toHaveLength(1);

    const update = await request(app)
      .put(`/api/transactions/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 75 });
    expect(update.status).toBe(200);
    expect(update.body.amount).toBe(75);

    const del = await request(app)
      .delete(`/api/transactions/${id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(del.status).toBe(204);

    const list2 = await request(app)
      .get('/api/transactions')
      .set('Authorization', `Bearer ${token}`);
    expect(list2.body.items).toHaveLength(0);
  });
});
