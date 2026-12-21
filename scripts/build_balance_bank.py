"""Build the Bài tiết và cân bằng nội môi question bank from its DOCX files."""
import glob,json,re,zipfile
from pathlib import Path
from xml.etree import ElementTree as ET
W='{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
A='{http://schemas.openxmlformats.org/drawingml/2006/main}'
R='{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
REL='{http://schemas.openxmlformats.org/package/2006/relationships}'
root=next(Path('data/test').glob('BÀI TIẾT*'))

def doc(fragment):
 path=next(root.rglob(f'*{fragment}*.docx'))
 z=zipfile.ZipFile(path)
 body=ET.fromstring(z.read('word/document.xml')).find(W+'body')
 relroot=ET.fromstring(z.read('word/_rels/document.xml.rels'))
 rels={r.attrib['Id']:r.attrib['Target'] for r in relroot.findall(REL+'Relationship')}
 return z,body,rels

def text(el):return ''.join(x.text or '' for x in el.findall('.//'+W+'t')).strip().replace('\xa0',' ')
def blocks(body):
 result={};n=0
 for el in body:
  if el.tag==W+'p':
   m=re.match(r'Câu (\d+)\.',text(el))
   if m:n=int(m.group(1));result[n]=[]
  if n:result[n].append(el)
 return result

def images(elements,z,rels,stem):
 found=[];out=Path('public/assessment');out.mkdir(parents=True,exist_ok=True)
 for el in elements:
  for blip in el.findall('.//'+A+'blip'):
   rid=blip.attrib.get(R+'embed')
   if rid not in rels:continue
   target=rels[rid].lstrip('/')
   entry=target if target.startswith('word/') else 'word/'+target
   path=out/f'{stem}-{len(found)+1}{Path(entry).suffix}'
   path.write_bytes(z.read(entry));found.append('/assessment/'+path.name)
 return found

z,body,rels=doc('TRẮC NGHIỆM CÂN BẰNG');groups=blocks(body)
selected=[1,2,3,7,*range(10,26)]
assert len(selected)==20
multiple=[]
for n in selected:
 lines=[text(el) for el in groups[n] if el.tag==W+'p' and text(el)]
 answer_match=next((re.search(r'Đáp án\s*([ABCD])',line,re.I) for line in lines if 'Đáp án' in line),None)
 assert answer_match and answer_match.group(1),(n,lines)
 answer=answer_match.group(1).upper()
 before=[]
 for line in lines:
  if line.startswith('Hướng dẫn giải'):break
  before.append(line)
 source=' '.join(before)
 marks=list(re.finditer(r'[ABCD]\.',source))
 assert len(marks)==4,(n,source)
 question=source[:marks[0].start()].removeprefix(f'Câu {n}. ').strip()
 options=[source[m.end():marks[i+1].start() if i<3 else None].strip() for i,m in enumerate(marks)]
 multiple.append({'id':f'mc-{n}','type':'multiple','sourceNumber':n,'question':question,'options':options,'answer':'ABCD'.index(answer)})
z.close()

z,body,rels=doc('ĐÚNG SAI BÀI TIẾT');groups=blocks(body)
truefalse=[]
for n in [1,4,8,9]:
 elements=groups[n]
 question=next(text(el).removeprefix(f'Câu {n}. ').strip() for el in elements if el.tag==W+'p' and text(el).startswith(f'Câu {n}.'))
 tables=[]
 for el in elements:
  if el.tag!=W+'tbl':continue
  rows=[[text(cell) for cell in row.findall(W+'tc')] for row in el.findall(W+'tr')]
  if len(rows)>=5 and len(rows[0])>=4 and rows[0][1].lower() in ('mệnh đề','nội dung'):tables.append(rows)
 assert len(tables)==1,(n,tables)
 statements=[{'text':row[1],'answer':bool(row[2].strip())} for row in tables[0][1:5]]
 pics=images(elements,z,rels,f'balance-tf-{n}')
 if n!=1:assert pics,n
 truefalse.append({'id':f'tf-{n}','type':'truefalse','sourceNumber':n,'question':question,'statements':statements,'images':pics})
z.close()

z,body,rels=doc('NGẮN CÂN BẰNG');groups=blocks(body)
short=[]
for n in range(1,9):
 lines=[text(el) for el in groups[n] if el.tag==W+'p' and text(el)]
 index=next(i for i,line in enumerate(lines) if line.startswith('Đáp án'))
 match=re.search(r'\d+',lines[index]);assert match,(n,lines)
 question='\n'.join([lines[0].removeprefix(f'Câu {n}. ').strip(),*lines[1:index]])
 short.append({'id':f'short-{n}','type':'short','sourceNumber':n,'question':question,'answer':match.group(0)})
z.close()
Path('src/data/balanceBank.json').write_text(json.dumps({'multiple':multiple,'truefalse':truefalse,'short':short},ensure_ascii=False,indent=2)+'\n')
print('Balance bank:',len(multiple),'multiple,',len(truefalse),'true/false,',len(short),'short; image files:',sum(len(q['images']) for q in truefalse))
