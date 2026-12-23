export const desktopPermission = (): NotificationPermission =>
  ('Notification' in window ? Notification.permission : 'denied')
