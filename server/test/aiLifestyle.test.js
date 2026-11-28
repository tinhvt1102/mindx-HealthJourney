import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import app from '../src/app.js';
import { User } from '../src/models/User.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();
process.env.NODE_ENV = 'test';

const JWT_SECRET = process.env.JWT_SECRET || 'healthjourney_jwt_secret_test';

describe('Integration Test: AI Lifestyle & Habit Evaluation (No Health Records Required)', () => {
  let testUser, userToken;
  const testEmail = 'lifestyle_ai_test@example.com';

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGODB_URI);
    }
    await User.deleteMany({ email: testEmail });
    testUser = await User.create({
      email: testEmail,
      password: 'password123',
      fullName: 'Young User Lifestyle',
    });
    userToken = jwt.sign({ id: testUser._id }, JWT_SECRET, { expiresIn: '1d' });
  });

  after(async () => {
    if (mongoose.connection.readyState !== 0) {
      await User.deleteMany({ email: testEmail });
      await mongoose.disconnect();
    }
  });

  it('1.1 POST /api/ai/evaluate-habits -> Trả về 401 khi thiếu token', async () => {
    const res = await request(app).post('/api/ai/evaluate-habits').send({ dietHabit: 'Ăn sáng' });
    assert.strictEqual(res.status, 401);
  });

  it('1.2 POST /api/ai/evaluate-habits -> Trả về 400 nếu không nhập thói quen nào', async () => {
    const res = await request(app)
      .post('/api/ai/evaluate-habits')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ dietHabit: '   ', lifestyleHabit: '', workoutHabit: '' });

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.success, false);
  });

  it('1.3 Hoạt động bình thường với 0 bản ghi đo chỉ số: phát hiện vấn đề & gợi ý giải pháp', async () => {
    const res = await request(app)
      .post('/api/ai/evaluate-habits')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        dietHabit: 'Hay bỏ bữa sáng, thích uống trà sữa buổi chiều và ăn khuya sau 22h',
        lifestyleHabit: 'Thức khuya tới 2h sáng, dùng điện thoại trước khi ngủ',
        workoutHabit: 'Ngồi làm việc 9 tiếng, hầu như không tập thể dục',
      });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.success, true);

    const data = res.body.data;
    assert(data.lifestyleScore < 60, `Expected low score for risky habits, got ${data.lifestyleScore}`);
    assert(['WARNING', 'NEEDS_IMPROVEMENT'].includes(data.overallStatus));
    assert(Array.isArray(data.issues) && data.issues.length >= 3, 'Phải chỉ ra nhiều vấn đề chưa ổn');
    assert(Array.isArray(data.solutions) && data.solutions.length >= 3, 'Phải đưa ra nhiều giải pháp cải thiện');
    assert(data.disclaimer, 'Phải có disclaimer an toàn y tế');
  });

  it('1.4 Ghi nhận tích cực cho lối sống lành mạnh', async () => {
    const res = await request(app)
      .post('/api/ai/evaluate-habits')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        dietHabit: 'Ăn đủ rau xanh, tự nấu và uống đủ 2 lít nước mỗi ngày',
        lifestyleHabit: 'Ngủ sớm trước 23h, ngủ đủ 7-8 tiếng',
        workoutHabit: 'Chạy bộ và tập gym 3 buổi/tuần',
      });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.data.overallStatus, 'GOOD');
    assert(res.body.data.lifestyleScore >= 80);
    assert(res.body.data.solutions.length >= 1);
  });
});
