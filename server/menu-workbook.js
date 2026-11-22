import { Unzip, UnzipInflate } from 'fflate';
import { SaxesParser } from 'saxes';

export const workbookVersion = 'menu.simple.v1';
export const sheetName = '菜品录入';
export const columns = ['食堂', '窗口', '菜名', '规格', '堂食价（元）', '供应状态', '餐次', '来源说明', '菜品编号'];
export const maxWorkbookBytes = 5 * 1024 * 1024;
const maxXmlBytes = 12 * 1024 * 1024;
const maxRows = 1000;
const excel = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const relationshipNS = 'http://schemas.openxmlformats.org/package/2006/relationships';
const mimeNS = 'http://schemas.openxmlformats.org/package/2006/content-types';

export const mealValues = new Map([['早餐', 'breakfast'], ['午餐', 'lunch'], ['晚餐', 'dinner'], ['加餐', 'snack']]);
export const supplyValues = new Map([['有供应', 'available'], ['售罄', 'sold_out'], ['停售', 'discontinued'], ['未知', 'unknown']]);

export function menuError(status, code, message, extra = {}) {
  return Object.assign(new Error(message), { status, code, ...extra });
}

function invalidWorkbook(message) {
  return menuError(422, 'invalid_workbook', message);
}

function unzipXml(bytes) {
  if (bytes.length > maxWorkbookBytes) throw menuError(413, 'file_too_large', '文件最多 5 MiB。');
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 3 || bytes[3] !== 4) {
    throw menuError(415, 'unsupported_file', '请上传有效的 .xlsx 文件。');
  }
  const entries = new Map();
  let size = 0;
  let files = 0;
  let pending = 0;
  const unzip = new Unzip(file => {
    if (++files > 100) throw menuError(413, 'workbook_limit', '工作簿内部文件过多。');
    if (/(?:externalLinks|embeddings|vbaProject|macrosheet|connections\.xml)/i.test(file.name)) {
      throw invalidWorkbook('工作簿不能包含宏、嵌入对象或外部数据。');
    }
    if (!/\.(?:xml|rels)$/i.test(file.name)) return;
    if (entries.has(file.name)) throw invalidWorkbook('工作簿包含重复的内部文件。');
    const chunks = [];
    entries.set(file.name, chunks);
    pending++;
    file.ondata = (error, data, final) => {
      if (error) throw invalidWorkbook('无法解压工作簿。');
      size += data.length;
      if (size > maxXmlBytes) throw menuError(413, 'workbook_limit', '工作簿解压后过大。');
      if (data.length) chunks.push(data);
      if (final) pending--;
    };
    file.start();
  });
  unzip.register(UnzipInflate);
  try {
    // Feed small chunks so the per-file inflate callback can enforce the output limit.
    for (let index = 0; index < bytes.length; index += 1024) {
      unzip.push(bytes.subarray(index, index + 1024), index + 1024 >= bytes.length);
    }
    if (pending) throw invalidWorkbook('工作簿不完整。');
  } catch (error) {
    if (error.status) throw error;
    throw invalidWorkbook('工作簿结构无法读取。');
  }
  return entries;
}

function parseXml(parts, open, close = () => {}, text = () => {}) {
  if (!parts) throw invalidWorkbook('工作簿缺少必要的文件。');
  const parser = new SaxesParser({ xmlns: true });
  parser.on('doctype', () => { throw invalidWorkbook('工作簿不能包含外部实体声明。'); });
  parser.on('error', () => { throw invalidWorkbook('工作簿内部 XML 无效。'); });
  parser.on('opentag', open);
  parser.on('closetag', close);
  parser.on('text', text);
  parser.on('cdata', text);
  const decoder = new TextDecoder('utf-8', { fatal: true });
  try {
    for (const part of parts) parser.write(decoder.decode(part, { stream: true }));
    parser.write(decoder.decode()).close();
  } catch (error) {
    if (error.status) throw error;
    throw invalidWorkbook('工作簿内部编码无效。');
  }
}

const attr = (tag, name) => tag.attributes[name]?.value;
const hasName = (tag, name) => tag.uri === excel && tag.local === name;

function workbookSheet(entries) {
  let mainType;
  let defaultXmlType;
  parseXml(entries.get('[Content_Types].xml'), tag => {
    if (tag.uri !== mimeNS) return;
    const type = attr(tag, 'ContentType');
    if (/macroEnabled|vbaProject|externalLink/i.test(type || '')) {
      throw invalidWorkbook('工作簿不能包含宏或外部工作簿链接。');
    }
    if (tag.local === 'Override' && attr(tag, 'PartName') === '/xl/workbook.xml') mainType = type;
    if (tag.local === 'Default' && attr(tag, 'Extension')?.toLowerCase() === 'xml') defaultXmlType = type;
  });
  if ((mainType ?? defaultXmlType) !== 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml') {
    throw invalidWorkbook('请使用标准 .xlsx 工作簿。');
  }
  const sheets = [];
  parseXml(entries.get('xl/workbook.xml'), tag => {
    if (hasName(tag, 'sheet')) {
      const id = Object.values(tag.attributes).find(attribute => attribute.uri === rel && attribute.local === 'id')?.value;
      sheets.push({ id, name: attr(tag, 'name') });
    }
    if (hasName(tag, 'externalReference')) throw invalidWorkbook('工作簿不能包含外部工作簿链接。');
  });
  if (sheets.length !== 1 || sheets[0].name !== sheetName || !sheets[0].id) {
    throw invalidWorkbook('工作簿必须只有一张名为「菜品录入」的工作表。');
  }
  let sheetPath;
  for (const [name, parts] of entries) {
    if (!name.endsWith('.rels')) continue;
    parseXml(parts, tag => {
      if (tag.uri !== relationshipNS || tag.local !== 'Relationship') return;
      // Plain HTTPS text and normal worksheet hyperlinks can be source notes.
      const type = attr(tag, 'Type');
      if (attr(tag, 'TargetMode') === 'External' && type !== rel + '/hyperlink') {
        throw invalidWorkbook('工作簿不能包含外部数据连接。');
      }
      if (name !== 'xl/_rels/workbook.xml.rels' || attr(tag, 'Id') !== sheets[0].id) return;
      const target = attr(tag, 'Target') || '';
      if (sheetPath || type !== rel + '/worksheet' ||
          !/^(?:\/xl\/)?worksheets\/[a-z0-9_.-]+\.xml$/i.test(target)) {
        throw invalidWorkbook('找不到有效的工作表。');
      }
      sheetPath = target.startsWith('/') ? target.slice(1) : 'xl/' + target;
    });
  }
  return entries.get(sheetPath);
}

function sharedStrings(parts) {
  if (!parts) return [];
  const strings = [];
  let value;
  let reading = false;
  parseXml(parts, tag => {
    if (hasName(tag, 'si')) value = '';
    if (hasName(tag, 't') && value !== undefined) reading = true;
  }, tag => {
    if (hasName(tag, 't')) reading = false;
    if (hasName(tag, 'si')) {
      strings.push(value);
      if (strings.length > 50000) throw menuError(413, 'workbook_limit', '工作簿文本项过多。');
      value = undefined;
    }
  }, segment => {
    if (reading) value = (value + segment).slice(0, 2049);
  });
  return strings;
}

function worksheetRows(parts, strings) {
  const rows = [];
  const errors = [];
  let row;
  let cell;
  let reading = false;
  let lastNumber = 0;
  parseXml(parts, tag => {
    if (hasName(tag, 'mergeCell')) throw invalidWorkbook('请取消工作表中的合并单元格。');
    if (hasName(tag, 'row')) {
      const number = Number(attr(tag, 'r') || lastNumber + 1);
      if (!Number.isInteger(number) || number <= lastNumber || number > 1048576) {
        throw invalidWorkbook('工作表的行号无效。');
      }
      lastNumber = number;
      row = { number, cells: new Map() };
    }
    if (hasName(tag, 'c')) {
      const address = (attr(tag, 'r') || '').match(/^([A-Z]{1,3})([1-9]\d*)$/);
      if (!row || !address || Number(address[2]) !== row.number || row.cells.has(address[1])) {
        throw invalidWorkbook('工作表的单元格坐标无效。');
      }
      cell = { letter: address[1], type: attr(tag, 't') || 'n', value: '' };
      row.cells.set(cell.letter, cell);
    }
    if (cell && hasName(tag, 'f')) {
      errors.push(cellProblem(row.number, cell.letter, 'formula_disallowed', '请填写值，不能使用公式。'));
    }
    if (cell && (hasName(tag, 'v') || (cell.type === 'inlineStr' && hasName(tag, 't')))) reading = true;
  }, tag => {
    if (hasName(tag, 'v') || hasName(tag, 't')) reading = false;
    if (hasName(tag, 'c')) {
      if (cell.type === 's') {
        const index = /^\d+$/.test(cell.value) ? Number(cell.value) : -1;
        if (strings[index] === undefined) throw invalidWorkbook('单元格的共享文本引用无效。');
        cell.value = strings[index];
      }
      cell.value = cell.value.trim();
      cell = undefined;
    }
    if (hasName(tag, 'row')) {
      if ([...row.cells.values()].some(item => item.value)) rows.push(row);
      if (rows.length > maxRows + 1 || errors.length > maxRows) {
        throw menuError(413, 'workbook_limit', '每次最多导入 1000 行菜品。');
      }
      row = undefined;
    }
  }, segment => {
    if (reading) cell.value = (cell.value + segment).slice(0, 2049);
  });
  return { rows, errors };
}

export function cellProblem(row, letter, code, message) {
  return { sheet: sheetName, row, column: columns[letter.charCodeAt(0) - 65] ?? letter, code, message };
}

const raw = (row, letter) => row.cells.get(letter)?.value || '';

function parseRow(row, errors) {
  const fail = (letter, code, message) => errors.push(cellProblem(row.number, letter, code, message));
  for (const cell of row.cells.values()) {
    if (!cell.value) continue;
    if (cell.letter.length !== 1 || !/^[A-I]$/.test(cell.letter)) {
      errors.push({ sheet: sheetName, row: row.number, column: cell.letter, code: 'unknown_column', message: '该列不在录入模板中。' });
      continue;
    }
    const validType = ['s', 'inlineStr', 'str'];
    if (cell.letter === 'E') validType.push('n');
    if (!validType.includes(cell.type)) fail(cell.letter, 'invalid_type', '请按模板填写文本或金额。');
  }
  for (const [letter, limit] of Object.entries({ A: 200, B: 250, C: 200, D: 100, E: 10, F: 8, G: 20, H: 500, I: 100 })) {
    if (raw(row, letter).length > limit) fail(letter, 'too_long', '内容超过允许的长度。');
    if (/^[ABC]$/.test(letter) && !raw(row, letter)) fail(letter, 'required', '此项必填。');
  }
  const amount = raw(row, 'E');
  let priceFen;
  if (amount) {
    if (!/^\d{1,6}(?:\.\d{1,2})?$/.test(amount)) fail('E', 'invalid_amount', '请输入非负金额，最多两位小数。');
    else {
      const [yuan, fen = ''] = amount.split('.');
      priceFen = Number(yuan) * 100 + Number(fen.padEnd(2, '0'));
    }
  }
  const supply = raw(row, 'F');
  if (supply && !supplyValues.has(supply)) fail('F', 'invalid_supply', '请填写有供应、售罄、停售或未知。');
  const meals = raw(row, 'G');
  const mealTypes = meals ? meals.split(/[、,，]/u).map(label => mealValues.get(label.trim())) : undefined;
  if (mealTypes?.includes(undefined)) fail('G', 'invalid_meal', '请填写早餐、午餐、晚餐或加餐，多项用顿号分隔。');
  const source = raw(row, 'H');
  if (source && /^(?:[a-z][a-z0-9+.-]*:|\/\/|www\.)/i.test(source)) {
    let url;
    try { url = new URL(source); } catch { /* reported below */ }
    if (url?.protocol !== 'https:' || url.username || url.password || /\s/.test(source)) {
      fail('H', 'invalid_source', '来源可填说明，链接必须是无登录凭据的 HTTPS 地址。');
    }
  }
  const dishId = raw(row, 'I');
  if (dishId && !/^[\w-]+$/.test(dishId)) fail('I', 'invalid_id', '请使用导出时的文本编号。');
  return {
    row: row.number, canteenName: raw(row, 'A'), stallName: raw(row, 'B'),
    name: raw(row, 'C'), spec: raw(row, 'D') || undefined, priceFen,
    supplyStatus: supplyValues.get(supply), mealTypes: mealTypes && [...new Set(mealTypes)],
    source: source || undefined, dishId: dishId || undefined,
  };
}

export function parseMenuWorkbook(bytes, schemaVersion) {
  if (schemaVersion !== workbookVersion) throw invalidWorkbook('请使用 menu.simple.v1 单表九栏模板。');
  const files = unzipXml(bytes);
  const sheet = workbookSheet(files);
  const { rows, errors } = worksheetRows(sheet, sharedStrings(files.get('xl/sharedStrings.xml')));
  const headers = rows[0];
  if (headers?.number !== 1 || columns.some((column, index) => raw(headers, String.fromCharCode(65 + index)) !== column) ||
      [...headers.cells.values()].some(cell => cell.value && !/^[A-I]$/.test(cell.letter))) {
    errors.push({ sheet: sheetName, row: 1, column: null, code: 'invalid_header', message: '首行必须是单表九栏模板表头。' });
  }
  const normalizedData = rows.filter(row => row.number !== 1).map(row => parseRow(row, errors));
  if (!normalizedData.length) errors.push({ sheet: sheetName, row: 2, column: null, code: 'empty_workbook', message: '文件中没有菜品行。' });
  return { normalizedData, errors, warnings: [] };
}
