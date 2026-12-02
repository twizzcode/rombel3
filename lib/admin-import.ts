import { parse } from 'csv-parse/sync'
import { z } from 'zod'
import { nimSchema } from './credentials'

const optionalText = z.string().trim().max(150).transform(value => value || null)
export const memberInput = z.object({
  nim: nimSchema,
  name: z.string().trim().min(1).max(150),
  studyProgram: optionalText,
  cohort: optionalText,
  isActive: z.boolean(),
})
export type ImportPreview = { rows: (z.output<typeof memberInput> & { line: number })[]; errors: string[] }

export function parseMemberImport(raw: string, format: 'csv' | 'json'): ImportPreview {
  const rows: ImportPreview['rows'] = []
  const errors: string[] = []
  if (typeof raw !== 'string' || Buffer.byteLength(raw) > 128_000) return { rows, errors: ['Ukuran data maksimal 128 KB.'] }
  let records: unknown
  try {
    if (format === 'json') records = JSON.parse(raw.replace(/^\uFEFF/, ''))
    else if (format === 'csv') records = parse(raw, { columns: true, bom: true, skip_empty_lines: true, trim: true })
  } catch {
    return { rows, errors: ['Format CSV/JSON tidak valid. Periksa header CSV atau sintaks JSON.'] }
  }
  if (!Array.isArray(records)) return { rows, errors: ['JSON harus berupa daftar objek.'] }
  // ponytail: small synchronous imports; use a background job for larger batches.
  if (records.length > 100) return { rows, errors: ['Maksimal 100 anggota per impor.'] }
  const seen = new Set<string>()
  records.forEach((record, index) => {
    const line = index + (format === 'csv' ? 2 : 1)
    if (!record || typeof record !== 'object' || Array.isArray(record)) {
      errors.push(`Baris ${line}: data anggota harus berupa objek.`)
      return
    }
    const { nim, name, studyProgram = '', cohort = '', isActive = true } = record
    const result = memberInput.safeParse({ nim, name, studyProgram, cohort, isActive: isActive === 'true' ? true : isActive === 'false' ? false : isActive })
    if (!result.success) {
      errors.push(`Baris ${line}: kolom tidak valid (${result.error.issues.map(issue => issue.path.join('.')).join(', ')}).`)
      return
    }
    if (seen.has(result.data.nim)) {
      errors.push(`Baris ${line}: NIM ${result.data.nim} berulang dan dilewati.`)
      return
    }
    seen.add(result.data.nim)
    rows.push({ ...result.data, line })
  })
  if (!records.length) errors.push('Tidak ada baris data.')
  return { rows, errors }
}
