import { HabitPlan } from '../models/HabitPlan.js';
import { HabitLog } from '../models/HabitLog.js';
import { Family } from '../models/Family.js';
import crypto from 'crypto';

/**
 * Trả về ngày Thứ Hai (chuẩn YYYY-MM-DD) của tuần chứa ngày d
 */
export function getMondayOfWeek(inputDate = new Date()) {
  const d = new Date(inputDate);
  const day = d.getDay(); // 0: Sun, 1: Mon, ...
  const diff = day === 0 ? -6 : 1 - day;
  const monday = new Date(d);
  monday.setDate(d.getDate() + diff);
  return monday.toISOString().split('T')[0];
}

/**
 * Lấy danh sách 7 ngày trong tuần dạng YYYY-MM-DD bắt đầu từ Thứ Hai
 */
export function getWeekDateList(mondayStr) {
  const dates = [];
  const monday = new Date(mondayStr + 'T00:00:00Z');
  for (let i = 0; i < 7; i++) {
    const cur = new Date(monday);
    cur.setUTCDate(cur.getUTCDate() + i);
    dates.push(cur.toISOString().split('T')[0]);
  }
  return dates;
}

/**
 * Tính chuỗi ngày liên tiếp (Habit Streak) có hoàn thành ít nhất 1 mục
 */
export async function calculateHabitStreak(userId) {
  const logs = await HabitLog.find({
    userId,
    'completedItemIds.0': { $exists: true },
  }).select('date').sort({ date: -1 });

  if (!logs || logs.length === 0) {
    return { currentStreak: 0, longestStreak: 0, totalDaysLogged: 0 };
  }

  const dateSet = new Set(logs.map((l) => l.date));
  const totalDaysLogged = dateSet.size;

  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

  // Tính current streak
  let currentStreak = 0;
  let checkDate = dateSet.has(today) ? new Date(today + 'T00:00:00Z') : (dateSet.has(yesterday) ? new Date(yesterday + 'T00:00:00Z') : null);

  if (checkDate) {
    while (true) {
      const dateStr = checkDate.toISOString().split('T')[0];
      if (dateSet.has(dateStr)) {
        currentStreak++;
        checkDate.setUTCDate(checkDate.getUTCDate() - 1);
      } else {
        break;
      }
    }
  }

  // Tính longest streak
  const sortedDates = Array.from(dateSet).sort();
  let longestStreak = 0;
  let tempStreak = 1;

  for (let i = 1; i < sortedDates.length; i++) {
    const prev = new Date(sortedDates[i - 1] + 'T00:00:00Z');
    const curr = new Date(sortedDates[i] + 'T00:00:00Z');
    const diffDays = Math.round((curr - prev) / 86400000);

    if (diffDays === 1) {
      tempStreak++;
    } else {
      longestStreak = Math.max(longestStreak, tempStreak);
      tempStreak = 1;
    }
  }
  longestStreak = Math.max(longestStreak, tempStreak);

  return { currentStreak, longestStreak, totalDaysLogged };
}

/**
 * @desc Lấy kế hoạch tuần và log tick của tuần đó
 * @route GET /api/habits/week?date=YYYY-MM-DD
 */
export const getWeekPlan = async (req, res) => {
  try {
    const userId = req.user._id;
    const queryDate = req.query.date || new Date().toISOString().split('T')[0];
    const weekStart = getMondayOfWeek(queryDate);
    const weekDates = getWeekDateList(weekStart);

    // Tìm kế hoạch của tuần này, nếu chưa có thì lấy kế hoạch gần nhất để kế thừa
    let plan = await HabitPlan.findOne({ userId, weekStart });
    if (!plan) {
      const latestPlan = await HabitPlan.findOne({ userId, isActive: true }).sort({ weekStart: -1 });
      if (latestPlan && latestPlan.items && latestPlan.items.length > 0) {
        // Tự động sao chép các mục thói quen sang tuần mới
        plan = await HabitPlan.create({
          userId,
          weekStart,
          items: latestPlan.items,
          sourceHash: latestPlan.sourceHash,
          isActive: true,
        });
      }
    }

    // Lấy log hoàn thành của 7 ngày trong tuần
    const logs = await HabitLog.find({
      userId,
      date: { $in: weekDates },
    });

    const streak = await calculateHabitStreak(userId);

    return res.status(200).json({
      success: true,
      weekStart,
      weekDates,
      plan: plan || null,
      logs: logs || [],
      streak,
    });
  } catch (error) {
    console.error('[getWeekPlan Error]:', error);
    return res.status(500).json({ success: false, message: 'Lỗi server khi lấy kế hoạch tuần', error: error.message });
  }
};

/**
 * @desc Lưu hoặc cập nhật kế hoạch tuần
 * @route POST /api/habits/plan
 */
export const savePlan = async (req, res) => {
  try {
    const userId = req.user._id;
    const { weekStart, items } = req.body;

    if (!weekStart) {
      return res.status(400).json({ success: false, message: 'weekStart là bắt buộc' });
    }

    const normalizedWeekStart = getMondayOfWeek(weekStart);

    let plan = await HabitPlan.findOne({ userId, weekStart: normalizedWeekStart });
    if (plan) {
      plan.items = items || [];
      await plan.save();
    } else {
      plan = await HabitPlan.create({
        userId,
        weekStart: normalizedWeekStart,
        items: items || [],
        isActive: true,
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Lưu kế hoạch tuần thành công',
      plan,
    });
  } catch (error) {
    console.error('[savePlan Error]:', error);
    return res.status(500).json({ success: false, message: 'Lỗi server khi lưu kế hoạch', error: error.message });
  }
};

/**
 * @desc Đánh dấu hoặc bỏ đánh dấu hoàn thành 1 mục thói quen theo ngày
 * @route POST /api/habits/log
 */
export const toggleHabit = async (req, res) => {
  try {
    const userId = req.user._id;
    const { date, itemId, completed } = req.body;

    if (!date || !itemId) {
      return res.status(400).json({ success: false, message: 'date và itemId là bắt buộc' });
    }

    const update = completed
      ? { $addToSet: { completedItemIds: itemId } }
      : { $pull: { completedItemIds: itemId } };

    const log = await HabitLog.findOneAndUpdate(
      { userId, date },
      update,
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    const streak = await calculateHabitStreak(userId);

    return res.status(200).json({
      success: true,
      log,
      streak,
    });
  } catch (error) {
    console.error('[toggleHabit Error]:', error);
    return res.status(500).json({ success: false, message: 'Lỗi server khi cập nhật trạng thái', error: error.message });
  }
};

/**
 * @desc Tự động đồng bộ và chuyển đổi text tóm tắt AI thành các mục checklist
 * @route POST /api/habits/sync-ai
 */
export const syncFromAi = async (req, res) => {
  try {
    const userId = req.user._id;
    const { summaryText, weekStart } = req.body;

    if (!summaryText) {
      return res.status(400).json({ success: false, message: 'summaryText là bắt buộc' });
    }

    const normalizedWeekStart = getMondayOfWeek(weekStart || new Date());
    const items = [];

    // Phân tích markdown theo các mục
    const lines = summaryText.split('\n');
    let currentCategory = null;
    let order = 0;

    let workoutIndex = 0;
    const WORKOUT_SCHEDULES = [
      [1, 3, 5], // Thứ 2, Thứ 4, Thứ 6
      [2, 4, 0], // Thứ 3, Thứ 5, Chủ nhật
      [6, 0],    // Thứ 7, Chủ nhật
    ];

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      // Chỉ chuyển đổi danh mục khi gặp tiêu đề phần (Header bắt đầu bằng ### hoặc Quy trình...)
      const isHeader = line.startsWith('#') || /^(###|\d+\.|\*\*Quy trình)/i.test(line);
      if (isHeader) {
        const lower = line.toLowerCase();
        if (lower.includes('ăn uống') || lower.includes('dinh dưỡng')) {
          currentCategory = 'diet';
          continue;
        }
        if (lower.includes('tập luyện') || lower.includes('vận động')) {
          currentCategory = 'workout';
          continue;
        }
        if (line.startsWith('#')) {
          currentCategory = null;
          continue;
        }
      }

      if (!currentCategory) continue;

      // Nhận diện bullet points và bóc tách Tiêu đề ngắn gọn + Chi tiết hành động
      let title = '';
      let detail = '';

      const boldMatch = line.match(/^[-*•\d.]+\s*\*\*(.+?)\*\*[:\s-]*(.*)/);
      if (boldMatch) {
        title = boldMatch[1].trim();
        detail = boldMatch[2].replace(/\*\*/g, '').trim();
      } else {
        const bulletMatch = line.match(/^[-*•\d.]+\s*(.+)/);
        if (bulletMatch) {
          const rawText = bulletMatch[1].replace(/\*\*/g, '').trim();
          const splitIdx = rawText.indexOf(':');
          if (splitIdx > 0 && splitIdx <= 40) {
            title = rawText.slice(0, splitIdx).trim();
            detail = rawText.slice(splitIdx + 1).trim();
          } else {
            title = rawText;
            detail = '';
          }
        }
      }

      if (title && title.length > 2) {
        const id = `ai_${currentCategory}_${Date.now()}_${order}`;
        // Smart Weekly Split: các bài tập xen kẽ ngày trong tuần để tránh lặp lại 7/7 giống nhau
        let targetDays = [];
        if (currentCategory === 'workout' && !title.toLowerCase().includes('nghỉ ngơi')) {
          targetDays = WORKOUT_SCHEDULES[workoutIndex % WORKOUT_SCHEDULES.length];
          workoutIndex++;
        }

        items.push({
          id,
          category: currentCategory,
          title,
          detail,
          targetDays,
          order: order++,
        });
      }
    }

    if (items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Không tìm thấy mục ăn uống hoặc tập luyện nào trong văn bản AI.',
      });
    }

    const sourceHash = crypto.createHash('md5').update(summaryText).digest('hex');

    let plan = await HabitPlan.findOne({ userId, weekStart: normalizedWeekStart });
    if (plan) {
      plan.items = items;
      plan.sourceHash = sourceHash;
      await plan.save();
    } else {
      plan = await HabitPlan.create({
        userId,
        weekStart: normalizedWeekStart,
        items,
        sourceHash,
        isActive: true,
      });
    }

    return res.status(200).json({
      success: true,
      message: `Đã tạo ${items.length} mục kế hoạch thói quen từ phân tích AI`,
      plan,
    });
  } catch (error) {
    console.error('[syncFromAi Error]:', error);
    return res.status(500).json({ success: false, message: 'Lỗi server khi đồng bộ từ AI', error: error.message });
  }
};

/**
 * @desc Đánh dấu hoàn thành tất cả các mục thói quen được lên lịch trong ngày
 * @route POST /api/habits/complete-today
 */
export const completeToday = async (req, res) => {
  try {
    const userId = req.user._id;
    const { date, itemIds } = req.body;
    const targetDate = date || new Date().toISOString().split('T')[0];

    if (!Array.isArray(itemIds) || itemIds.length === 0) {
      return res.status(400).json({ success: false, message: 'Danh sách itemIds không được để trống' });
    }

    const log = await HabitLog.findOneAndUpdate(
      { userId, date: targetDate },
      { $addToSet: { completedItemIds: { $each: itemIds } } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    const streak = await calculateHabitStreak(userId);

    return res.status(200).json({
      success: true,
      message: 'Đã hoàn thành tất cả mục tiêu hôm nay!',
      log,
      streak,
    });
  } catch (error) {
    console.error('[completeToday Error]:', error);
    return res.status(500).json({ success: false, message: 'Lỗi server khi hoàn thành mục tiêu hôm nay', error: error.message });
  }
};

/**
 * @desc Lấy % hoàn thành kế hoạch tuần của các thành viên trong gia đình (Thi đua Gia đình)
 * @route GET /api/habits/family-progress?date=YYYY-MM-DD
 */
export const getFamilyHabitProgress = async (req, res) => {
  try {
    const userId = req.user._id;
    const queryDate = req.query.date || new Date().toISOString().split('T')[0];
    const weekStart = getMondayOfWeek(queryDate);
    const weekDates = getWeekDateList(weekStart);

    const family = await Family.findOne({ 'members.userId': userId }).populate(
      'members.userId',
      'fullName name email avatar avatarUrl isDependent'
    );

    if (!family || !family.members?.length) {
      return res.status(200).json({
        success: true,
        familyName: null,
        members: [],
      });
    }

    const memberIds = family.members
      .map((m) => m.userId?._id || m.userId)
      .filter(Boolean);

    const [plans, logs] = await Promise.all([
      HabitPlan.find({ userId: { $in: memberIds }, weekStart }),
      HabitLog.find({ userId: { $in: memberIds }, date: { $in: weekDates } }),
    ]);

    const planByUser = new Map(plans.map((p) => [p.userId.toString(), p]));
    const logsByUser = new Map();
    logs.forEach((l) => {
      const uid = l.userId.toString();
      if (!logsByUser.has(uid)) logsByUser.set(uid, []);
      logsByUser.get(uid).push(l);
    });

    const progressList = await Promise.all(
      family.members.slice(0, 6).map(async (m) => {
        const u = m.userId || {};
        const uid = (u._id || m.userId).toString();
        const plan = planByUser.get(uid);
        const userLogs = logsByUser.get(uid) || [];

        let totalScheduled = 0;
        let totalCompleted = 0;

        if (plan && plan.items?.length) {
          const logMap = new Map(userLogs.map((l) => [l.date, new Set(l.completedItemIds || [])]));
          weekDates.forEach((dateStr) => {
            const dow = new Date(dateStr + 'T00:00:00Z').getUTCDay();
            const doneSet = logMap.get(dateStr) || new Set();
            plan.items.forEach((item) => {
              const scheduled = !item.targetDays?.length || item.targetDays.includes(dow);
              if (scheduled) {
                totalScheduled += 1;
                if (doneSet.has(item.id)) totalCompleted += 1;
              }
            });
          });
        }

        const percentage = totalScheduled > 0 ? Math.round((totalCompleted / totalScheduled) * 100) : 0;
        const streak = await calculateHabitStreak(uid);

        return {
          userId: uid,
          name: u.fullName || u.name || u.email || 'Thành viên',
          avatar: u.avatar || u.avatarUrl || '',
          isSelf: uid === userId.toString(),
          isDependent: Boolean(u.isDependent),
          percentage,
          currentStreak: streak.currentStreak || 0,
          hasPlan: Boolean(plan && plan.items?.length),
        };
      })
    );

    progressList.sort((a, b) => b.percentage - a.percentage);

    return res.status(200).json({
      success: true,
      familyName: family.name,
      members: progressList,
    });
  } catch (error) {
    console.error('[getFamilyHabitProgress Error]:', error);
    return res.status(500).json({ success: false, message: 'Lỗi server khi lấy tiến độ gia đình', error: error.message });
  }
};
