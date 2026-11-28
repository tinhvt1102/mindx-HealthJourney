import cloudinary from '../config/cloudinary.js';
import { User } from '../models/User.js';

/**
 * Helper upload buffer ảnh lên Cloudinary (hoặc fallback Data URI nếu chưa cấu hình Cloudinary ở môi trường dev)
 */
export const uploadImageBufferToAvatarUrl = async (file) => {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  const hasCloudinary =
    CLOUDINARY_CLOUD_NAME &&
    CLOUDINARY_API_KEY &&
    CLOUDINARY_API_SECRET &&
    CLOUDINARY_API_SECRET !== 'dien_api_secret_vao_day';

  if (!hasCloudinary) {
    const mime = file.mimetype || 'image/png';
    return `data:${mime};base64,${file.buffer.toString('base64')}`;
  }

  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
  });

  const result = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'healthjourney/avatars',
        transformation: [{ width: 400, height: 400, crop: 'fill', gravity: 'face' }],
      },
      (error, resData) => {
        if (error) return reject(error);
        resolve(resData);
      }
    );
    stream.end(file.buffer);
  });

  return result.secure_url;
};

/**
 * Upload Avatar và cập nhật trực tiếp vào tài khoản User hiện tại
 * @route POST /api/v1/upload/avatar
 * @access Private (yêu cầu Bearer Token)
 */
export const uploadAvatar = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng chọn 1 file hình ảnh để upload',
      });
    }

    const avatarUrl = await uploadImageBufferToAvatarUrl(req.file);

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { avatar: avatarUrl, avatarUrl },
      { new: true }
    );

    return res.status(200).json({
      success: true,
      message: 'Cập nhật ảnh đại diện thành công',
      avatarUrl,
      user,
    });
  } catch (error) {
    console.error('[Upload Avatar Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Lỗi server khi tải ảnh đại diện',
      error: error.message,
    });
  }
};
