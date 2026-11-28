import express from 'express';
import { protect } from '../middlewares/auth.middleware.js';
import { validateInviteMember } from '../middlewares/invitationValidation.middleware.js';
import { inviteMember } from '../controllers/invitation.controller.js';
import {
  createFamily,
  getFamilyById,
  getMyFamilies,
  updateFamily,
  deleteFamily,
  removeMember,
  updateFamilyMember,
  uploadMemberAvatar,
  createDependentProfile,
  nudgeFamilyMember,
} from '../controllers/family.controller.js';
import { upload } from '../middlewares/upload.middleware.js';
import {
  getFamilySharingPolicies,
  updateFamilySharingPolicies,
} from '../controllers/policy.controller.js';
import { validateUpdatePolicy } from '../middlewares/policyValidation.middleware.js';
import { healthAccessControl } from '../middlewares/healthAccessControl.js';
import { getFamilyMemberHealthRecords, getFamilyMemberHealthOverview } from '../controllers/healthRecord.controller.js';

const router = express.Router();

// Yêu cầu đăng nhập cho toàn bộ routes family
router.use(protect);

router.route('/')
  .post(createFamily)
  .get(getMyFamilies);

router.route('/:id')
  .get(getFamilyById)
  .put(updateFamily)
  .delete(deleteFamily);

// Cập nhật tên gọi, vai trò, ảnh đại diện & Xóa thành viên (SCRUM-34)
router.put('/:id/members/:memberId', updateFamilyMember);
router.post('/:id/members/:memberId/avatar', upload.single('avatar'), uploadMemberAvatar);
router.delete('/:id/members/:memberId', removeMember);

// Caregiver Features: Hồ sơ phụ thuộc (Ông bà / Trẻ nhỏ) & Gửi lời nhắc yêu thương
router.post('/:id/dependents', createDependentProfile);
router.post('/:familyId/members/:memberId/nudge', nudgeFamilyMember);

// Endpoint gửi lời mời theo ticket SCRUM-38
router.post('/:id/invite', validateInviteMember, inviteMember);

// Endpoint lấy và cập nhật chính sách chia sẻ dữ liệu sức khỏe (Jira SCRUM-43)
router.route('/:familyId/policies')
  .get(getFamilySharingPolicies)
  .put(validateUpdatePolicy, updateFamilySharingPolicies);

// Endpoint lấy dữ liệu sức khỏe của thành viên có kiểm soát quyền SharingPolicy (Jira SCRUM-46)
router.get(
  '/:familyId/members/:memberId/health-records',
  healthAccessControl,
  getFamilyMemberHealthRecords
);

// Endpoint lấy tổng quan chỉ số sức khỏe của thành viên có kiểm soát quyền SharingPolicy & Đánh giá ngưỡng y khoa (Jira SCRUM-50 / SCRUM-52)
router.get(
  '/:familyId/members/:memberId/health-overview',
  healthAccessControl,
  getFamilyMemberHealthOverview
);

export default router;
