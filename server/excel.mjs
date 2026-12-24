import ExcelJS from 'exceljs';

const safeCell = value => typeof value === 'string' && /^[\s]*[=+\-@]/.test(value) ? `'${value}` : value;

export async function sendWorkbook(res, filename, sheets) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'BIO LAB AI';
  for (const {name, columns, rows} of sheets) {
    const sheet = workbook.addWorksheet(name);
    sheet.columns = columns.map(([header,key,width]) => ({header,key,width}));
    sheet.getRow(1).font = {bold:true,color:{argb:'FFFFFFFF'}};
    sheet.getRow(1).fill = {type:'pattern',pattern:'solid',fgColor:{argb:'FF17633A'}};
    sheet.views = [{state:'frozen',ySplit:1}];
    sheet.autoFilter = {from:{row:1,column:1},to:{row:1,column:columns.length}};
    for (const row of rows) sheet.addRow(Object.fromEntries(Object.entries(row).map(([key,value]) => [key,safeCell(value)])));
  }
  const buffer = await workbook.xlsx.writeBuffer();
  res.writeHead(200,{
    'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition':`attachment; filename="${filename}"`,
    'Content-Length':buffer.length,
    'Cache-Control':'no-store'
  });
  res.end(Buffer.from(buffer));
}
