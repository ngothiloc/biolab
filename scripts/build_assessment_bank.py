"""Extract the checked assessment subset from the three source DOCX files."""
import glob, json, re, zipfile
from pathlib import Path
from xml.etree import ElementTree as ET
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
A = '{http://schemas.openxmlformats.org/drawingml/2006/main}'
R = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
REL = '{http://schemas.openxmlformats.org/package/2006/relationships}'
paths = glob.glob('data/test/**/*.docx', recursive=True)

def body_for(fragment):
    path = next(p for p in paths if fragment in p)
    with zipfile.ZipFile(path) as archive:
        return ET.fromstring(archive.read('word/document.xml')).find(W + 'body')

def text(node):
    return ''.join(t.text or '' for t in node.findall('.//' + W + 't')).strip().replace('\xa0', ' ')

answers = {3:'C',4:'B',8:'C',9:'D',12:'A',29:'A',30:'B',31:'B',32:'A',33:'C',34:'C',35:'A',36:'B',37:'A',38:'B',39:'B',40:'C',42:'D',48:'C',49:'A'}
blocks={}; current=None
for item in body_for('TRẮC NGHIỆM'):
    if item.tag != W+'p': continue
    line=text(item)
    match=re.match(r'Câu (\d+)\.', line)
    if match: current=int(match.group(1)); blocks[current]=[]
    if current and line: blocks[current].append(line)
multiple=[]
for number,answer in answers.items():
    source=' '.join(blocks[number]); parts=re.split(r'(?<![A-Za-z])[ABCD]\.',source)
    # The DOCX frequently has adjacent choices without spaces: use the letter marker directly.
    marks=list(re.finditer(r'[ABCD]\.',source))
    assert len(marks)==4,(number,source)
    question=source[:marks[0].start()].removeprefix(f'Câu {number}. ').strip()
    question=re.sub(r'\s*(Từ/Cụm từ \(1\) là:|Các từ/cụm từ cần điền vào vị trí \(1\), \(2\) lần lượt là:)\s*$','',question).strip()
    choices=[source[m.end():marks[i+1].start() if i<3 else None].strip() for i,m in enumerate(marks)]
    multiple.append({'id':f'mc-{number}','type':'multiple','sourceNumber':number,'question':question,'options':choices,'answer':'ABCD'.index(answer)})

truth={}; current=None
for item in body_for('ĐÚNG SAI'):
    if item.tag==W+'p':
        match=re.match(r'Câu (\d+)\.',text(item))
        if match: current=int(match.group(1));truth[current]={'question':text(item).removeprefix(match.group(0)).strip(),'statements':[]}
    elif item.tag==W+'tbl' and current in [1,2,3,12]:
        rows=[]
        for row in item.findall(W+'tr'):
            rows.append([text(cell) for cell in row.findall(W+'tc')])
        if len(rows)>=5 and len(rows[0])>=4 and not truth[current]['statements']:
            truth[current]['statements']=[{'text':row[1], 'answer':bool(row[2].strip())} for row in rows[1:5]]
true_false=[{'id':f'tf-{n}','type':'truefalse','sourceNumber':n,**truth[n]} for n in [1,2,3,12]]

short_blocks={};current=None
for item in body_for('NGẮN'):
    if item.tag!=W+'p':continue
    line=text(item)
    match=re.match(r'Câu (\d+)\.',line)
    if match:current=int(match.group(1));short_blocks[current]=[]
    if current and line:short_blocks[current].append(line)
short=[]
for number in [1,3,5,7,8,9,12,14]:
    lines=short_blocks[number]
    answer_line=next(i for i,line in enumerate(lines) if line.startswith('Đáp án'))
    match=re.search(r'\d+',lines[answer_line]);assert match,(number,lines)
    question='\n'.join([lines[0].removeprefix(f'Câu {number}. ').strip(),*lines[1:answer_line]])
    question=re.sub(r'(?<=\w)(?=[1-6]\.)', '\n', question)
    short.append({'id':f'short-{number}','type':'short','sourceNumber':number,'question':question,'answer':match.group(0)})

# The fourth selected true/false group is illustrated in the source Word file.
source_path=next(p for p in paths if 'ĐÚNG SAI DINH' in p)
with zipfile.ZipFile(source_path) as archive:
    body=ET.fromstring(archive.read('word/document.xml')).find(W+'body')
    relroot=ET.fromstring(archive.read('word/_rels/document.xml.rels'))
    rels={rel.attrib['Id']:rel.attrib['Target'] for rel in relroot.findall(REL+'Relationship')}
    current=0;images=[]
    for item in body:
        if item.tag==W+'p':
            match=re.match(r'Câu (\d+)\.',text(item))
            if match:current=int(match.group(1))
        if current==12 and not images:
            for blip in item.findall('.//'+A+'blip'):
                rid=blip.attrib.get(R+'embed')
                if rid not in rels:continue
                target=rels[rid].lstrip('/')
                entry=target if target.startswith('word/') else 'word/'+target
                out=Path('public/assessment');out.mkdir(parents=True,exist_ok=True)
                path=out/f'digestion-tf-12-{len(images)+1}{Path(entry).suffix}'
                path.write_bytes(archive.read(entry));images.append('/assessment/'+path.name)
                break
    assert len(images)==1,images
    true_false[-1]['images']=images[:1]
bank={'multiple':multiple,'truefalse':true_false,'short':short}
Path('src/data/assessmentBank.json').write_text(json.dumps(bank,ensure_ascii=False,indent=2)+'\n')
print('Extracted',len(multiple),'multiple choice,',len(true_false),'true/false,',len(short),'short answer questions')
