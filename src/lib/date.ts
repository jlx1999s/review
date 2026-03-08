export const formatDateTime = (iso: string) => {
  const date = new Date(iso)
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export const addDays = (base: Date, days: number) => {
  const next = new Date(base)
  next.setDate(base.getDate() + days)
  return next
}

export const isDue = (iso: string) => new Date(iso).getTime() <= Date.now()
