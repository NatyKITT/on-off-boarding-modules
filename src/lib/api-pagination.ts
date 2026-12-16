const DEFAULT_LIMIT = 200
const MAX_LIMIT = 1000

export function parseLimit(searchParams: URLSearchParams) {
  const limitParam = Number(searchParams.get("limit"))

  return Number.isFinite(limitParam) && limitParam > 0
    ? Math.min(limitParam, MAX_LIMIT)
    : DEFAULT_LIMIT
}

export function parseCursor(searchParams: URLSearchParams) {
  const cursorParam = Number(searchParams.get("cursor"))

  return Number.isInteger(cursorParam) && cursorParam > 0
    ? cursorParam
    : undefined
}

export function parseDateParam(searchParams: URLSearchParams, key: string) {
  const raw = searchParams.get(key)
  if (!raw) {
    return { value: null, error: false }
  }

  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) {
    return { value: null, error: true }
  }

  return { value: date, error: false }
}
