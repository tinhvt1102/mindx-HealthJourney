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
import { Family } from '../src/models/Family.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();
process.env.NODE_ENV = 'test';

const JWT_SECRET = process.env.JWT_SECRET || 'healthjourney_jwt_secret_test';

describe('Integration Test: Family Member Role, Nickname & Avatar Management', () => {
  const adminEmail = 'admin_fam_manage_test@example.com';
  const memberEmail = 'member_fam_manage_test@example.com';
  let adminToken;
  let memberToken;
  let adminUser;
  let normalMember;
  let familyDoc;

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGODB_URI);
    }

    const oldUsers = await User.find({ email: { $in: [adminEmail, memberEmail] } }).select('_id');
    const oldIds = oldUsers.map((u) => u._id);
    if (oldIds.length > 0) {
      await Family.deleteMany({ createdBy: { $in: oldIds } });
    }
    await User.deleteMany({ email: { $in: [adminEmail, memberEmail] } });

    adminUser = await User.create({
      email: adminEmail,
      password: 'Password123!',
      fullName: 'Trưởng Nhóm Test',
      isVerified: true,
    });

    normalMember = await User.create({
      email: memberEmail,
      password: 'Password123!',
      fullName: 'Thành Viên Test',
      isVerified: true,
    });

    familyDoc = await Family.create({
      name: 'Gia Đình Test Manage',
      createdBy: adminUser._id,
      members: [
        { userId: adminUser._id, role: 'ADMIN' },
        { userId: normalMember._id, role: 'MEMBER' },
      ],
    });

    adminToken = jwt.sign({ id: adminUser._id }, JWT_SECRET, { expiresIn: '1h' });
    memberToken = jwt.sign({ id: normalMember._id }, JWT_SECRET, { expiresIn: '1h' });
  });

  after(async () => {
    if (mongoose.connection.readyState !== 0) {
      if (familyDoc?._id) await Family.deleteOne({ _id: familyDoc._id });
      await User.deleteMany({ email: { $in: [adminEmail, memberEmail] } });
      await mongoose.disconnect();
    }
  });

  it('1.1 Member thường không được phép thay đổi vai trò trong nhóm (403)', async () => {
    const res = await request(app)
      .put(`/api/families/${familyDoc._id}/members/${adminUser._id}`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ role: 'MEMBER' });

    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
  });

  it('1.2 Admin đặt tên (nickname) & nâng quyền ADMIN cho thành viên thành công', async () => {
    const res = await request(app)
      .put(`/api/families/${familyDoc._id}/members/${normalMember._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ nickname: 'Bố Hùng', role: 'ADMIN' });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);

    const updatedMember = res.body.family.members.find(
      (m) => m.userId._id === normalMember._id.toString()
    );
    assert.equal(updatedMember.nickname, 'Bố Hùng');
    assert.equal(updatedMember.role, 'ADMIN');
  });

  it('1.3 Cập nhật ảnh đại diện thành viên trong nhóm gia đình thành công', async () => {
    const fakePng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64'
    );
    const res = await request(app)
      .post(`/api/families/${familyDoc._id}/members/${normalMember._id}/avatar`)
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('avatar', fakePng, 'avatar.png');

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.avatarUrl);
  });
});
