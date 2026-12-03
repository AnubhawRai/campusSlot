const prisma = require('../config/db');
const ApiError = require('../utils/apiError');

async function getUserNotifications(userId) {
  const notifications = await prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  return { notifications, unreadCount };
}

async function markNotificationRead(notificationId, userId) {
  const result = await prisma.notification.updateMany({
    where: { id: notificationId, userId },
    data: { isRead: true },
  });

  if (result.count === 0) {
    throw new ApiError(404, 'Notification not found', 'NOT_FOUND');
  }

  return { updated: true };
}

async function markAllNotificationsRead(userId) {
  const result = await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true },
  });

  return { updatedCount: result.count };
}

module.exports = {
  getUserNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
