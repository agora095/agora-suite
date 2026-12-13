/**
 * Agora Sheets formula engine.
 * Pure functions — no React, no DOM. Supports cell refs, ranges,
 * arithmetic, comparisons, string concat and common functions.
 */

export type CellError = string // '#DIV/0!' | '#REF!' | '#CYCLE!' | '#NAME?' | '#VALUE!'
type Value = number | string
type EvalResult = Value | CellError

const ERR = (code: string) => code.startsWith('#') && code.endsWith('!')

export function colToIndex(col: string): number {
  let n = 0
  for (const ch of col.replace(/\$/g, '').toUpperCase()) {
    n = n * 26 + (ch.charCodeAt(0) - 64)
  }
  return n - 1
}

export function indexToCol(index: number): string {
  let n = index + 1
  let out = ''
  while (n > 0) {
    const rem = (n - 1) % 26
    out = String.fromCharCode(65 + rem) + out
    n = Math.floor((n - 1) / 26)
  }
  return out
}

export function coordsToRef(row: number, col: number): string {
  return indexToCol(col) + (row + 1)
}

export function refToCoords(ref: string): { row: number; col: number } | null {
  const m = ref.match(/^\$?([A-Za-z]+)\$?(\d+)$/)
  if (!m) return null
  return { row: parseInt(m[2], 10) - 1, col: colToIndex(m[1]) }
}

// -----------------------------------------------------------------------------
// Tokenizer
// -----------------------------------------------------------------------------
type Token =
  | { type: 'num'; value: number }
  | { type: 'str'; value: string }
  | { type: 'ref'; value: string }
  | { type: 'range'; from: string; to: string }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: string }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'comma' }
  | { type: 'eof' }

const REF = /^\$?[A-Za-z]{1,3}\$?\d+/

function tokenize(input: string): Token[] {
  const tokens: Token[] = []
  let i = 0
  while (i < input.length) {
    const ch = input[i]
    if (/\s/.test(ch)) { i++; continue }
    if (ch === '(') { tokens.push({ type: 'lparen' }); i++; continue }
    if (ch === ')') { tokens.push({ type: 'rparen' }); i++; continue }
    if (ch === ',') { tokens.push({ type: 'comma' }); i++; continue }
    if (ch === '"' || ch === "'") {
      const quote = ch; i++
      let out = ''
      while (i < input.length && input[i] !== quote) {
        out += input[i]; i++
      }
      i++ // closing quote
      tokens.push({ type: 'str', value: out })
      continue
    }
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(input[i + 1] ?? ''))) {
      let raw = ''
      while (i < input.length && /[0-9.]/.test(input[i])) { raw += input[i]; i++ }
      // percentage suffix
      if (input[i] === '%') { tokens.push({ type: 'num', value: parseFloat(raw) / 100 }); i++; continue }
      tokens.push({ type: 'num', value: parseFloat(raw) })
      continue
    }
    if (/[A-Za-z_$]/.test(ch)) {
      const rest = input.slice(i)
      const refMatch = rest.match(REF)
      if (refMatch) {
        const from = refMatch[0]
        i += from.length
        if (input[i] === ':') {
          const after = input.slice(i + 1)
          const second = after.match(REF)
          if (second) {
            i += 1 + second[0].length
            tokens.push({ type: 'range', from, to: second[0] })
            continue
          }
        }
        tokens.push({ type: 'ref', value: from })
        continue
      }
      let ident = ''
      while (i < input.length && /[A-Za-z0-9_.]/.test(input[i])) { ident += input[i]; i++ }
      tokens.push({ type: 'ident', value: ident.toUpperCase() })
      continue
    }
    const two = input.slice(i, i + 2)
    if (['<=', '>=', '<>'].includes(two)) {
      tokens.push({ type: 'op', value: two }); i += 2; continue
    }
    if ('+-*/^&=<>%'.includes(ch)) {
      tokens.push({ type: 'op', value: ch }); i++; continue
    }
    // Unknown character
    tokens.push({ type: 'op', value: ch }); i++
  }
  tokens.push({ type: 'eof' })
  return tokens
}

// -----------------------------------------------------------------------------
// Parser (precedence climbing)
// -----------------------------------------------------------------------------
const PRECEDENCE: Record<string, number> = {
  '=': 1, '<>': 1, '<': 1, '>': 1, '<=': 1, '>=': 1,
  '&': 2,
  '+': 3, '-': 3,
  '*': 4, '/': 4,
  '^': 5,
}

class Parser {
  private pos = 0
  constructor(private tokens: Token[], private resolve: (ref: string) => EvalResult, private resolveRange: (from: string, to: string) => EvalResult[]) {}

  peek(): Token { return this.tokens[this.pos] }
  next(): Token { return this.tokens[this.pos++] }

  parse(): EvalResult {
    const value = this.expression(0)
    if (this.peek().type !== 'eof') return '#VALUE!'
    return value
  }

  expression(minPrec: number): EvalResult {
    let left = this.unary()
    while (true) {
      const tok = this.peek()
      if (tok.type !== 'op') break
      const prec = PRECEDENCE[tok.value]
      if (prec === undefined || prec < minPrec) break
      this.next()
      const right = this.expression(prec + 1)
      left = applyBinary(tok.value, left, right)
      if (isErr(left)) return left
    }
    return left
  }

  unary(): EvalResult {
    const tok = this.peek()
    if (tok.type === 'op' && (tok.value === '-' || tok.value === '+')) {
      this.next()
      const val = this.unary()
      if (isErr(val)) return val
      const num = toNumber(val)
      return tok.value === '-' ? -num : num
    }
    return this.primary()
  }

  primary(): EvalResult {
    const tok = this.next()
    switch (tok.type) {
      case 'num': return tok.value
      case 'str': return tok.value
      case 'ref': return this.resolve(tok.value)
      case 'range': return '#VALUE!'
      case 'lparen': {
        const v = this.expression(0)
        if (this.peek().type === 'rparen') this.next()
        return v
      }
      case 'ident': {
        if (this.peek().type === 'lparen') {
          this.next()
          return this.callFunction(tok.value)
        }
        // TRUE / FALSE
        if (tok.value === 'TRUE') return 1
        if (tok.value === 'FALSE') return 0
        return '#NAME?'
      }
      default:
        return '#VALUE!'
    }
  }

  callFunction(name: string): EvalResult {
    const args: EvalResult[][] = []
    let current: EvalResult[] = []
    if (this.peek().type === 'rparen') {
      this.next()
      return this.applyFunction(name, [])
    }
    while (true) {
      const tok = this.peek()
      if (tok.type === 'range') {
        this.next()
        current.push(...this.resolveRange(tok.from, tok.to))
      } else {
        const v = this.expression(0)
        if (isErr(v) && v !== '#VALUE!') {
          // still collect errors so IF can handle? collect and return
          current.push(v)
        } else {
          current.push(v)
        }
      }
      const sep = this.next()
      if (sep.type === 'comma') { args.push(current); current = []; continue }
      if (sep.type === 'rparen') { args.push(current); break }
      return '#VALUE!'
    }
    return this.applyFunction(name, args)
  }

  applyFunction(name: string, args: EvalResult[][]): EvalResult {
    const flat = args.flat()
    const nums = flat.map(toNumber).filter((n) => !isNaN(n))
    switch (name) {
      case 'SUM': return nums.reduce((a, b) => a + b, 0)
      case 'AVERAGE': return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : '#DIV/0!'
      case 'COUNT': return nums.length
      case 'COUNTA': return flat.filter((v) => v !== '').length
      case 'MIN': return nums.length ? Math.min(...nums) : 0
      case 'MAX': return nums.length ? Math.max(...nums) : 0
      case 'MEDIAN': {
        if (!nums.length) return '#DIV/0!'
        const sorted = [...nums].sort((a, b) => a - b)
        const mid = Math.floor(sorted.length / 2)
        return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
      }
      case 'ABS': return Math.abs(nums[0] ?? 0)
      case 'ROUND': {
        const value = nums[0] ?? 0
        const digits = nums[1] ?? 0
        const f = Math.pow(10, digits)
        return Math.round(value * f) / f
      }
      case 'INT': return Math.floor(nums[0] ?? 0)
      case 'MOD': return (nums[0] ?? 0) % (nums[1] ?? 1)
      case 'POWER': return Math.pow(nums[0] ?? 0, nums[1] ?? 0)
      case 'SQRT': return (nums[0] ?? 0) < 0 ? '#VALUE!' : Math.sqrt(nums[0] ?? 0)
      case 'COUNTIF': {
        const range = args[0] ?? []
        const crit = args[1]?.[0]
        return range.filter((v) => matchCriteria(v, crit)).length
      }
      case 'SUMIF': {
        const range = args[0] ?? []
        const crit = args[1]?.[0]
        const sumRange = args[2]?.length ? args[2] : range
        let total = 0
        range.forEach((v, i) => {
          if (matchCriteria(v, crit)) total += toNumber(sumRange[i] ?? 0) || 0
        })
        return total
      }
      case 'SUMIFS': {
        const sumRange = args[0] ?? []
        let total = 0
        for (let i = 0; i < sumRange.length; i++) {
          let ok = true
          for (let p = 1; p + 1 < args.length; p += 2) {
            if (!matchCriteria(args[p]?.[i], args[p + 1]?.[0])) { ok = false; break }
          }
          if (ok) total += toNumber(sumRange[i] ?? 0) || 0
        }
        return total
      }
      case 'COUNTIFS': {
        const length = args[0]?.length ?? 0
        let count = 0
        for (let i = 0; i < length; i++) {
          let ok = true
          for (let p = 0; p + 1 < args.length; p += 2) {
            if (!matchCriteria(args[p]?.[i], args[p + 1]?.[0])) { ok = false; break }
          }
          if (ok) count++
        }
        return count
      }
      case 'AVERAGEIF': {
        const range = args[0] ?? []
        const crit = args[1]?.[0]
        const avgRange = args[2]?.length ? args[2] : range
        const matched = range
          .map((v, i) => (matchCriteria(v, crit) ? toNumber(avgRange[i] ?? 0) : NaN))
          .filter((n) => !isNaN(n))
        return matched.length ? matched.reduce((a, b) => a + b, 0) / matched.length : '#DIV/0!'
      }
      case 'AVERAGEIFS': {
        const avgRange = args[0] ?? []
        const matched: number[] = []
        for (let i = 0; i < avgRange.length; i++) {
          let ok = true
          for (let p = 1; p + 1 < args.length; p += 2) {
            if (!matchCriteria(args[p]?.[i], args[p + 1]?.[0])) { ok = false; break }
          }
          if (ok) {
            const n = toNumber(avgRange[i] ?? 0)
            if (!isNaN(n)) matched.push(n)
          }
        }
        return matched.length ? matched.reduce((a, b) => a + b, 0) / matched.length : '#DIV/0!'
      }
      case 'ROUNDUP': {
        const value = nums[0] ?? 0
        const digits = nums[1] ?? 0
        const f = Math.pow(10, digits)
        return Math.ceil(value * f) / f
      }
      case 'ROUNDDOWN': {
        const value = nums[0] ?? 0
        const digits = nums[1] ?? 0
        const f = Math.pow(10, digits)
        return Math.floor(value * f) / f
      }
      case 'CEILING': {
        const value = nums[0] ?? 0
        const step = nums[1] ?? 1
        return step === 0 ? '#DIV/0!' : Math.ceil(value / step) * step
      }
      case 'FLOOR': {
        const value = nums[0] ?? 0
        const step = nums[1] ?? 1
        return step === 0 ? '#DIV/0!' : Math.floor(value / step) * step
      }
      case 'LEFT': {
        const text = String(flat[0] ?? '')
        return text.slice(0, Math.max(0, nums[1] ?? 1))
      }
      case 'RIGHT': {
        const text = String(flat[0] ?? '')
        const count = Math.max(0, nums[1] ?? 1)
        return count === 0 ? '' : text.slice(-count)
      }
      case 'MID': {
        const text = String(flat[0] ?? '')
        const start = Math.max(1, nums[1] ?? 1) - 1
        const count = Math.max(0, nums[2] ?? 1)
        return text.slice(start, start + count)
      }
      case 'SUBSTITUTE': {
        const text = String(flat[0] ?? '')
        const oldText = String(flat[1] ?? '')
        const newText = String(flat[2] ?? '')
        return oldText ? text.split(oldText).join(newText) : text
      }
      case 'SEARCH': {
        const find = String(flat[0] ?? '')
        const within = String(flat[1] ?? '')
        const index = within.toLowerCase().indexOf(find.toLowerCase())
        return index < 0 ? '#VALUE!' : index + 1
      }
      case 'ISBLANK': {
        const value = flat[0]
        return value === undefined || value === '' ? 1 : 0
      }
      case 'ISNUMBER': {
        const value = flat[0]
        return typeof value === 'number' ? 1 : 0
      }
      case 'ISTEXT': {
        const value = flat[0]
        return typeof value === 'string' && !isErr(value) && value !== '' ? 1 : 0
      }
      case 'IFERROR': {
        const value = flat[0]
        return isErr(value) ? (flat[1] ?? '') : value
      }
      case 'IF': {
        const cond = truthy(flat[0])
        return cond ? (flat[1] ?? '') : (flat[2] ?? '')
      }
      case 'AND': return flat.length > 0 && flat.every(truthy) ? 1 : 0
      case 'OR': return flat.some(truthy) ? 1 : 0
      case 'NOT': return truthy(flat[0]) ? 0 : 1
      case 'CONCAT':
      case 'CONCATENATE': return flat.map((v) => String(v)).join('')
      case 'LEN': return String(flat[0] ?? '').length
      case 'UPPER': return String(flat[0] ?? '').toUpperCase()
      case 'LOWER': return String(flat[0] ?? '').toLowerCase()
      case 'TRIM': return String(flat[0] ?? '').trim()
      default: return '#NAME?'
    }
  }
}

function isErr(v: EvalResult): v is CellError {
  return typeof v === 'string' && ERR(v)
}

function toNumber(v: EvalResult): number {
  if (typeof v === 'number') return v
  if (typeof v === 'string') {
    if (v.trim() === '') return NaN
    const n = Number(v.replace(/[₦,%\s]/g, ''))
    return isNaN(n) ? NaN : n
  }
  return NaN
}

function matchCriteria(value: EvalResult, crit: EvalResult | undefined): boolean {
  if (crit === undefined) return false
  const raw = String(crit)
  const m = raw.match(/^(>=|<=|<>|>|<|=)(.*)$/)
  if (m) {
    const target = m[2].trim()
    const vn = toNumber(value)
    const tn = Number(target.replace(/[₦,%\s]/g, ''))
    if (!isNaN(vn) && !isNaN(tn)) {
      switch (m[1]) {
        case '>=': return vn >= tn
        case '<=': return vn <= tn
        case '>': return vn > tn
        case '<': return vn < tn
        case '<>': return vn !== tn
        case '=': return vn === tn
      }
    }
    const a = String(value).toLowerCase()
    const b = target.toLowerCase()
    switch (m[1]) {
      case '=': return a === b
      case '<>': return a !== b
      case '>': return a > b
      case '<': return a < b
      case '>=': return a >= b
      case '<=': return a <= b
    }
  }
  if (raw.includes('*') || raw.includes('?')) {
    const pattern = new RegExp('^' + raw.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i')
    return pattern.test(String(value))
  }
  const vn = toNumber(value)
  const cn = Number(raw.replace(/[₦,%\s]/g, ''))
  if (!isNaN(vn) && !isNaN(cn)) return vn === cn
  return String(value).trim().toLowerCase() === raw.trim().toLowerCase()
}

/**
 * Shift relative cell references when a formula is copied/pasted.
 * Absolute refs ($A$1) are left untouched.
 */
export function shiftFormula(formula: string, dr: number, dc: number): string {
  if (!formula.startsWith('=') || (dr === 0 && dc === 0)) return formula
  let out = ''
  let inString = false
  let i = 0
  while (i < formula.length) {
    const ch = formula[i]
    if (ch === '"') { inString = !inString; out += ch; i++; continue }
    if (!inString) {
      const rest = formula.slice(i)
      const m = rest.match(/^(\$?)([A-Za-z]{1,3})(\$?)(\d+)/)
      const prev = i > 0 ? formula[i - 1] : ''
      if (m && !/[A-Za-z0-9_$]/.test(prev)) {
        const colLock = m[1] === '$'
        const rowLock = m[3] === '$'
        const col = colToIndex(m[2])
        const row = parseInt(m[4], 10) - 1
        const newCol = colLock ? col : col + dc
        const newRow = rowLock ? row : row + dr
        if (newCol >= 0 && newRow >= 0) {
          out += (colLock ? '$' : '') + indexToCol(newCol) + (rowLock ? '$' : '') + (newRow + 1)
          i += m[0].length
          continue
        }
      }
    }
    out += ch
    i++
  }
  return out
}

function truthy(v: EvalResult | undefined): boolean {
  if (v === undefined) return false
  if (typeof v === 'number') return v !== 0
  if (v === 'TRUE') return true
  if (v === 'FALSE') return false
  return v !== '' && !isErr(v)
}

function applyBinary(op: string, a: EvalResult, b: EvalResult): EvalResult {
  if (isErr(a)) return a
  if (isErr(b)) return b
  if (op === '&') return String(a) + String(b)
  if (['=', '<>', '<', '>', '<=', '>='].includes(op)) {
    let cmp: number
    const na = toNumber(a)
    const nb = toNumber(b)
    if (!isNaN(na) && !isNaN(nb)) cmp = na - nb
    else cmp = String(a).localeCompare(String(b))
    switch (op) {
      case '=': return cmp === 0 ? 1 : 0
      case '<>': return cmp !== 0 ? 1 : 0
      case '<': return cmp < 0 ? 1 : 0
      case '>': return cmp > 0 ? 1 : 0
      case '<=': return cmp <= 0 ? 1 : 0
      case '>=': return cmp >= 0 ? 1 : 0
    }
  }
  const x = toNumber(a)
  const y = toNumber(b)
  if (isNaN(x) || isNaN(y)) return '#VALUE!'
  switch (op) {
    case '+': return x + y
    case '-': return x - y
    case '*': return x * y
    case '/': return y === 0 ? '#DIV/0!' : x / y
    case '^': return Math.pow(x, y)
  }
  return '#VALUE!'
}

// -----------------------------------------------------------------------------
// Sheet evaluation with dependency tracking and cycle detection
// -----------------------------------------------------------------------------
export function evaluateSheet(cells: Record<string, string>): Record<string, EvalResult> {
  const memo = new Map<string, EvalResult>()
  const visiting = new Set<string>()

  function get(ref: string): EvalResult {
    const key = ref.replace(/\$/g, '').toUpperCase()
    if (memo.has(key)) return memo.get(key)!
    if (visiting.has(key)) return '#CYCLE!'
    const raw = cells[key] ?? ''
    if (!raw.startsWith('=')) {
      memo.set(key, raw)
      return raw
    }
    visiting.add(key)
    let result: EvalResult
    try {
      const parser = new Parser(
        tokenize(raw.slice(1)),
        (r) => get(r),
        (from, to) => expandRange(from, to).map(get),
      )
      result = parser.parse()
    } catch {
      result = '#VALUE!'
    }
    visiting.delete(key)
    memo.set(key, result)
    return result
  }

  const out: Record<string, EvalResult> = {}
  for (const key of Object.keys(cells)) {
    // normalize keys
    out[key.toUpperCase()] = get(key)
  }
  return out
}

export function expandRange(from: string, to: string): string[] {
  const a = refToCoords(from)
  const b = refToCoords(to)
  if (!a || !b) return []
  const refs: string[] = []
  const r1 = Math.min(a.row, b.row), r2 = Math.max(a.row, b.row)
  const c1 = Math.min(a.col, b.col), c2 = Math.max(a.col, b.col)
  // Guard against enormous ranges
  if ((r2 - r1 + 1) * (c2 - c1 + 1) > 5000) return []
  for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) refs.push(coordsToRef(r, c))
  }
  return refs
}

export function formatValue(value: EvalResult, format?: string): string {
  if (typeof value === 'string') return value
  if (isNaN(value)) return '#VALUE!'
  switch (format) {
    case 'currency': return '₦' + value.toLocaleString(undefined, { maximumFractionDigits: 2 })
    case 'percent': return (value * 100).toLocaleString(undefined, { maximumFractionDigits: 1 }) + '%'
    case 'number': return value.toLocaleString(undefined, { maximumFractionDigits: 2 })
    default:
      return Number.isInteger(value) ? String(value) : String(Math.round(value * 1e6) / 1e6)
  }
}

export function parseCSV(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++ }
        else inQuotes = false
      } else field += ch
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      row.push(field); field = ''
    } else if (ch === '\n') {
      row.push(field); rows.push(row); row = []; field = ''
    } else if (ch !== '\r') {
      field += ch
    }
  }
  if (field !== '' || row.length > 0) { row.push(field); rows.push(row) }
  return rows.filter((r) => r.some((v) => v.trim() !== ''))
}

export function toCSV(rows: string[][]): string {
  return rows
    .map((row) => row.map((field) => (/[",\n]/.test(field) ? `"${field.replace(/"/g, '""')}"` : field)).join(','))
    .join('\n')
}
