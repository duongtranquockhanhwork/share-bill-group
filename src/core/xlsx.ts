/** Numbers are đồng and get thousands separators. A day is written as a real Excel date, so it can be sorted. */
export type Cell = string | number | { day: string } | null

export interface Sheet {
  name: string
  /** The first row, in bold. It stays in place while the sheet scrolls. */
  head: string[]
  rows: Cell[][]
  /** Totals under the rows, in bold. */
  foot?: Cell[][]
}

const HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006'
const TYPES = 'application/vnd.openxmlformats-officedocument.spreadsheetml'

/** Positions in <cellXfs> below. */
const STYLE = { text: 0, bold: 1, money: 2, boldMoney: 3, day: 4 }
const STYLES = `<styleSheet xmlns="${MAIN}">
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="5">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="3" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/>
<xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`

/**
 * The parts of an Excel workbook, by path. An .xlsx file is a zip of these. CSV would be simpler, but Excel
 * guesses its separator from the computer's region, and a Vietnamese one expects ";" instead of ",".
 */
export function xlsxParts(sheets: Sheet[]): Record<string, string> {
  const each = (part: (sheet: Sheet, number: number) => string) =>
    sheets.map((sheet, index) => part(sheet, index + 1)).join('')
  const parts: Record<string, string> = {
    '[Content_Types].xml': `<Types xmlns="${PACKAGE}/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="${TYPES}.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="${TYPES}.styles+xml"/>
${each((_, n) => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="${TYPES}.worksheet+xml"/>`)}
</Types>`,
    '_rels/.rels': `<Relationships xmlns="${PACKAGE}/relationships">
<Relationship Id="rId1" Type="${OFFICE}/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${MAIN}" xmlns:r="${OFFICE}"><bookViews><workbookView/></bookViews>
<sheets>${each((sheet, n) => `<sheet name="${xmlText(sheet.name)}" sheetId="${n}" r:id="rId${n}"/>`)}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${PACKAGE}/relationships">
${each((_, n) => `<Relationship Id="rId${n}" Type="${OFFICE}/worksheet" Target="worksheets/sheet${n}.xml"/>`)}
<Relationship Id="rId${sheets.length + 1}" Type="${OFFICE}/styles" Target="styles.xml"/>
</Relationships>`,
    'xl/styles.xml': STYLES,
  }
  sheets.forEach((sheet, index) => {
    parts[`xl/worksheets/sheet${index + 1}.xml`] = worksheet(sheet)
  })
  return Object.fromEntries(Object.entries(parts).map(([path, xml]) => [path, HEADER + xml]))
}

function worksheet({ head, rows, foot = [] }: Sheet): string {
  const all = [
    ...[head, ...rows].map((cells, index) => ({ cells, bold: index === 0 })),
    ...foot.map((cells) => ({ cells, bold: true })),
  ]
  const widths = head.map((_, column) => {
    const longest = Math.max(...all.map(({ cells }) => textLength(cells[column] ?? null)))
    return Math.min(Math.max(longest + 2, 10), 50)
  })
  const columns = widths.map(
    (width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`,
  )
  const lines = all.map(({ cells, bold }, row) => {
    const content = cells.map((cell, column) => cellXml(cell, `${columnName(column)}${row + 1}`, bold)).join('')
    return `<row r="${row + 1}">${content}</row>`
  })
  return `<worksheet xmlns="${MAIN}">
<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${columns.join('')}</cols>
<sheetData>
${lines.join('\n')}
</sheetData></worksheet>`
}

function cellXml(cell: Cell, at: string, bold: boolean): string {
  if (cell === null) return ''
  if (typeof cell === 'number') return `<c r="${at}" s="${bold ? STYLE.boldMoney : STYLE.money}"><v>${cell}</v></c>`
  // Text is marked as text, so a title such as "=1+1" is shown and never calculated.
  if (typeof cell === 'string')
    return `<c r="${at}" s="${bold ? STYLE.bold : STYLE.text}" t="inlineStr"><is><t xml:space="preserve">${xmlText(cell)}</t></is></c>`
  return `<c r="${at}" s="${STYLE.day}"><v>${excelDay(cell.day)}</v></c>`
}

function textLength(cell: Cell): number {
  if (typeof cell === 'number') return String(cell).length * 1.35
  return typeof cell === 'string' ? cell.length : 10
}

/** Excel counts days from the end of 1899. */
function excelDay(day: string): number {
  return (Date.parse(`${day}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86_400_000
}

/** 0 → A, 25 → Z, 26 → AA. */
export function columnName(index: number): string {
  const letter = String.fromCharCode(65 + (index % 26))
  return index < 26 ? letter : columnName(Math.floor(index / 26) - 1) + letter
}

/** XML cannot contain most control characters even when escaped, and Excel calls the whole file damaged if it finds one. */
function xmlText(text: string): string {
  return text
    .toWellFormed()
    .replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}
