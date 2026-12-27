"""Australian Department of Education, 2024 Section 2, Tables 2.5, 2.6, 2.10 and 2.12."""
from datetime import datetime, timezone
from pathlib import Path
from national_data import archive, save_json
from zipfile import ZipFile
import json
import xml.etree.ElementTree as ET

url = 'https://www.education.gov.au/download/19481/2024-section-2-all-students/41929/document/xlsx'
path = archive('au.xlsx', url, timeout=60)


def normalize(name):
    return name.casefold().removeprefix('the ').strip()


def table(index):
    sheet = ET.fromstring(book.read(f'xl/worksheets/sheet{index}.xml'))
    rows = []
    for row in sheet.iterfind('.//{*}row'):
        cells = {}
        for cell in row:
            value = cell.findtext('{*}v')
            if value:
                cells[cell.get('r').rstrip('0123456789')] = strings[int(value)] if cell.get('t') == 's' else value
        rows.append(cells)
    header = next(r for r in rows if r.get('B') == 'Institution')
    return header, {normalize(r['B']): r for r in rows if r.get('B') and r.get('A')}


with ZipFile(path) as book:
    strings = [''.join(e.itertext()) for e in ET.fromstring(book.read('xl/sharedStrings.xml'))]
    levels, totals = table(7)
    _, domestic = table(8)
    fields, subjects = table(12)
    categories, residence = table(14)
    if levels['I'] != 'Total' or levels['E'] != 'Bachelor' or 'overseas' not in categories['H']:
        raise ValueError('Unexpected table format')

universities = json.loads(Path('src/data/universities.json').read_text(encoding='utf8'))
institutions = {}
for uni in universities:
    name = normalize(uni['name'])
    if uni['alpha_two_code'] != 'AU' or name not in totals or uni['state-province'] != totals[name]['A']:
        continue
    row = totals[name]
    values = {k: int(row[col]) for k, col in [('students','I'), ('bachelor','E')] if row.get(col,'').isdigit()}
    if all(row.get(col,'').isdigit() for col in 'CD'):
        values['postgraduate'] = int(row['C']) + int(row['D'])
    local = domestic.get(name, {}).get('I','')
    overseas = residence.get(name, {})
    if local.isdigit():
        values['domestic'] = int(local)
        if all(overseas.get(col,'').isdigit() for col in 'GH'):
            count = int(overseas['G']) + int(overseas['H'])
            if count + int(local) == values.get('students'):
                values['international'] = count
    disciplines = [fields[col] for col in 'CDEFGHIJKLM' if subjects.get(name,{}).get(col,'').isdigit()
                   and int(subjects[name][col]) > 0]
    if disciplines:
        values['disciplines'] = disciplines
    institutions[uni['name']] = {'state':row['A'], 'domains':uni['domains'], 'values':values}

if not institutions:
    raise ValueError('No Australian matches')
result = {'year':2024, 'retrieved':datetime.fromtimestamp(path.stat().st_mtime, timezone.utc).date().isoformat(),
          'url':'https://www.education.gov.au/higher-education-statistics/resources/2024-section-2-all-students',
          'institutions':institutions}
save_json(Path('src/data/australia.json'), result)
print(len(institutions), 'Australian institutions')
