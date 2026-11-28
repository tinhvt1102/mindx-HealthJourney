import express from 'express';
import { protect } from '../middlewares/auth.middleware.js';
import { summarizeTrends, evaluateHabits } from '../controllers/ai.controller.js';

const router = express.Router();

/**
 * @route   POST /api/ai/summarize-trends
 * @desc    Tóm tắt xu hướng sức khỏe bằng Gemini AI (Jira SCRUM-54/55/56/57)
 * @access  Private (yêu cầu Bearer token)
 * @body    { targetUserId?: string, memberId?: string, familyId?: string, forceRefresh?: boolean }
 */
router.post('/summarize-trends', protect, summarizeTrends);

/**
 * @route   POST /api/ai/evaluate-habits
 * @desc    Đánh giá lối sống & thói quen (ăn uống, sinh hoạt, tập luyện) không cần đo chỉ số y tế
 * @access  Private
 */
router.post('/evaluate-habits', protect, evaluateHabits);

export default router;
