export const formatTime = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat("vi-VN", { timeZone, timeStyle: "medium", hourCycle: "h23" }).format(new Date(iso));
