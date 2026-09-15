import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/server/app.js';
import { getDatabase } from '../../src/server/db/index.js';

describe('Settings track_quantities endpoint', () => {
  const app = createApp();

  beforeEach(() => {
    const db = getDatabase(':memory:');
    db.prepare("DELETE FROM settings WHERE key = 'track_quantities'").run();
  });

  it('allows saving and retrieving track_quantities setting', async () => {
    // 1. Initial default check
    const initialGet = await request(app).get('/api/settings');
    expect(initialGet.status).toBe(200);
    expect(initialGet.body.track_quantities).toBe('true');

    // 2. Save setting to 'false'
    const updateRes = await request(app)
      .put('/api/settings')
      .send({ track_quantities: 'false' });
    expect(updateRes.status).toBe(200);

    // 3. Retrieve setting
    const getRes = await request(app).get('/api/settings');
    expect(getRes.status).toBe(200);
    expect(getRes.body.track_quantities).toBe('false');

    // 4. Save setting back to 'true'
    const updateRes2 = await request(app)
      .put('/api/settings')
      .send({ track_quantities: 'true' });
    expect(updateRes2.status).toBe(200);

    const getRes2 = await request(app).get('/api/settings');
    expect(getRes2.status).toBe(200);
    expect(getRes2.body.track_quantities).toBe('true');
  });
});
