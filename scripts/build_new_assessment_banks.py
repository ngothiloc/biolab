"""Build four graded exams for each newly added topic from its Word sources."""
import json
import re
import unicodedata
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile

W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
A = '{http://schemas.openxmlformats.org/drawingml/2006/main}'
ROOT = Path('data/test')
TOPICS = {
    'respiration': ('HO HAP', 'ĐỀ+ HDG CÂU', 'ĐÚNG SAI', 'TRẢ LỜI NGẮN'),
    'circulation': ('TUAN HOAN', 'HDG HỆ TUẦN', 'ĐÚNG SAI', 'TRẢ LỜI NGẮN'),
    'immunity': ('MIEN DICH', 'TRẮC NGHIỆM MD', 'ĐÚNG SAI', 'CÂU HỎI NGẮN'),
}

def plain(value):
    value = unicodedata.normalize('NFD', value).replace('Đ', 'D').replace('đ', 'd')
    return ''.join(char for char in value if unicodedata.category(char) != 'Mn').upper()

def choose(folder, fragment):
    matches = [path for path in folder.rglob('*.docx') if plain(fragment) in plain(path.name)]
    assert len(matches) == 1, (folder, fragment, matches)
    return matches[0]

def text(node):
    return ''.join(part.text or '' for part in node.findall('.//' + W + 't')).strip().replace('\xa0', ' ')

def groups(path):
    with ZipFile(path) as archive:
        body = ET.fromstring(archive.read('word/document.xml')).find(W + 'body')
    result = {}
    number = None
    for element in body:
        if element.tag == W + 'p':
            match = re.match(r'^Câu\s+(\d+)\.', text(element), re.I)
            if match:
                number = int(match.group(1))
                result.setdefault(number, [])
        if number is not None:
            result[number].append(element)
    return result

def multiple_choice(path):
    result = []
    for number, elements in groups(path).items():
        if any(element.tag == W + 'tbl' or element.findall('.//' + A + 'blip') for element in elements):
            continue
        lines = [text(element) for element in elements if element.tag == W + 'p' and text(element)]
        guide = next((index for index, line in enumerate(lines) if line.startswith('Hướng dẫn giải')), len(lines))
        source = ' '.join(lines[:guide])
        marks = list(re.finditer(r'(?<![A-Za-z])[ABCD]\.', source))
        answer = re.search(r'Đáp án\s*[#:]?\s*([ABCD])\b', ' '.join(lines), re.I)
        if len(marks) != 4 or not answer:
            continue
        question = re.sub(r'^Câu\s+\d+\.\s*', '', source[:marks[0].start()]).strip()
        options = [source[mark.end():marks[index + 1].start() if index < 3 else None].strip() for index, mark in enumerate(marks)]
        if question and all(options):
            result.append({'id': f'mc-{number}', 'type': 'multiple', 'sourceNumber': number, 'question': question, 'options': options, 'answer': 'ABCD'.index(answer.group(1).upper())})
    assert len(result) >= 20, (path, len(result))
    return result[:20]

def true_false(path):
    result = []
    for number, elements in groups(path).items():
        if any(element.findall('.//' + A + 'blip') for element in elements):
            continue
        tables = [element for element in elements if element.tag == W + 'tbl']
        if len(tables) != 1:
            continue
        rows = [[text(cell) for cell in row.findall(W + 'tc')] for row in tables[0].findall(W + 'tr')]
        if len(rows) != 5 or len(rows[0]) not in (3, 4):
            continue
        statements = []
        for row in rows[1:]:
            content = row[1] if len(row) == 4 else row[0]
            correct = row[2] if len(row) == 4 else row[1]
            incorrect = row[3] if len(row) == 4 else row[2]
            if bool(correct.strip()) == bool(incorrect.strip()) or not content.strip():
                break
            statements.append({'text': re.sub(r'^[a-d]\.\s*', '', content).strip(), 'answer': bool(correct.strip())})
        if len(statements) != 4:
            continue
        question_line = next((text(el) for el in elements if el.tag == W + 'p' and re.match(r'^Câu\s+\d+\.', text(el))), '')
        question = re.sub(r'^Câu\s+\d+\.\s*', '', question_line).strip()
        result.append({'id': f'tf-{number}', 'type': 'truefalse', 'sourceNumber': number, 'question': question, 'statements': statements})
        if len(result) == 4:
            break
    assert len(result) == 4, (path, len(result))
    return result

def short_answers(path):
    with ZipFile(path) as archive:
        body = ET.fromstring(archive.read('word/document.xml')).find(W + 'body')
    questions = {}
    answers = {}
    number = None
    for element in body:
        if element.tag != W + 'p':
            continue
        line = text(element)
        if not line:
            continue
        match = re.match(r'^Câu\s+(\d+)\.', line, re.I)
        if match:
            number = int(match.group(1))
            questions.setdefault(number, re.sub(r'^Câu\s+\d+\.\s*', '', line).strip())
        elif number is not None and line.startswith('Đáp án'):
            match = re.search(r'Đáp án\s*(?:là\s*)?:?\s*(-?\d+(?:[,.]\d+)?)', line, re.I)
            if match:
                answers[number] = match.group(1).replace(',', '.')
    selected = [number for number in questions if number in answers][:8]
    assert len(selected) == 8, (path, selected)
    return [{'id': f'short-{number}', 'type': 'short', 'sourceNumber': number, 'question': questions[number], 'answer': answers[number]} for number in selected]

for key, (folder_name, mc_name, tf_name, short_name) in TOPICS.items():
    folders = [path for path in ROOT.iterdir() if path.is_dir() and plain(folder_name) in plain(path.name)]
    assert len(folders) == 1, (key, folders)
    folder = folders[0]
    bank = {'multiple': multiple_choice(choose(folder, mc_name)), 'truefalse': true_false(choose(folder, tf_name)), 'short': short_answers(choose(folder, short_name))}
    target = Path(f'src/data/{key}Bank.json')
    target.write_text(json.dumps(bank, ensure_ascii=False, indent=2) + '\n')
    print(key, {name: len(items) for name, items in bank.items()})
