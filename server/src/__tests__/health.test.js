const request = require('supertest');
const app = require('../app');

describe('GET /api/health', () => {
  it('returns ok without database', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});
