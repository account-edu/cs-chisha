import { strToU8, zipSync } from 'fflate';
import { columns, workbookVersion } from '../server/menu-workbook.js';

const bookNS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const relNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export function workbook(rows) {
  const xml = [columns, ...rows].map((row, index) => {
    const r = index + 1;
    const cells = row.map((value, column) => {
      if (value == null) return '';
      const address = String.fromCharCode(65 + column) + r;
      if (typeof value === 'number') return '<c r="' + address + '"><v>' + value + '</v></c>';
      if (typeof value === 'object') return '<c r="' + address + '"><f>' + escape(value.formula) + '</f><v>1</v></c>';
      return '<c r="' + address + '" t="inlineStr"><is><t>' + escape(value) + '</t></is></c>';
    }).join('');
    return '<row r="' + r + '">' + cells + '</row>';
  }).join('');
  return zipSync({
    '[Content_Types].xml': strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/></Types>'),
    'xl/workbook.xml': strToU8('<workbook xmlns="' + bookNS + '" xmlns:r="' + relNS +
      '"><sheets><sheet name="菜品录入" r:id="rId1" sheetId="1"/></sheets></workbook>'),
    'xl/_rels/workbook.xml.rels': strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="' + relNS + '/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'),
    'xl/worksheets/sheet1.xml': strToU8('<worksheet xmlns="' + bookNS + '"><sheetData>' + xml + '</sheetData></worksheet>'),
  });
}

export function menuForm(rows) {
  const form = new FormData();
  form.set('schemaVersion', workbookVersion);
  form.set('file', new Blob([workbook(rows)]), 'isolated-menu.xlsx');
  return form;
}
