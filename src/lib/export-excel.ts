// Normalizes values to readable strings before exporting
const normalizeValue = (value: unknown): string | number => {
  if (value === null || value === undefined) return ''
  if (value instanceof Date) return value.toISOString()
  if (typeof value === 'string') {
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? value : date.toISOString()
  }
  return value as number | string
}

export const exportToXlsx = async (
  fileName: string,
  rows: Record<string, unknown>[],
  sheetName = 'Data'
): Promise<void> => {
  if (!rows || rows.length === 0) {
    throw new Error('Tidak ada data untuk diekspor')
  }

  const columns = Array.from(
    rows.reduce<Set<string>>((set, row) => {
      Object.keys(row).forEach((key) => set.add(key))
      return set
    }, new Set<string>())
  )

  const escapeCsv = (value: unknown) => {
    const text = String(normalizeValue(value))
    return `"${text.replace(/"/g, '""')}"`
  }

  const csv = [
    columns.map(escapeCsv).join(','),
    ...rows.map((row) => columns.map((key) => escapeCsv(row[key])).join(',')),
  ].join('\r\n')

  const blob = new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${fileName.trim() || sheetName.toLowerCase()}.csv`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}
