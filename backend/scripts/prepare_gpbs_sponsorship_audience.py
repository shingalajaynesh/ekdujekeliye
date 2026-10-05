import zipfile, xml.etree.ElementTree as ET, re, json, os

excel_path = r'C:\Users\jayne\Downloads\Stall Details GPBS 2022.xlsx'
out_path = r'd:\WEBSITE DEVELOPMENT\ekdujekeliye\backend\CSV\gpbs_sponsorship_audience_462.json'

os.makedirs(os.path.dirname(out_path), exist_ok=True)

with zipfile.ZipFile(excel_path, 'r') as z:
    shared_strings = []
    if 'xl/sharedStrings.xml' in z.namelist():
        tree = ET.fromstring(z.read('xl/sharedStrings.xml'))
        for si in tree.findall('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}si'):
            texts = [t.text for t in si.iter('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t') if t.text]
            shared_strings.append(''.join(texts))

    sheet_tree = ET.fromstring(z.read('xl/worksheets/sheet1.xml'))
    rows = sheet_tree.findall('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}sheetData/{http://schemas.openxmlformats.org/spreadsheetml/2006/main}row')

    contacts = []
    seen_phones = set()

    for r in rows[1:]: # skip header
        cells = {}
        for c in r.findall('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}c'):
            ref = c.attrib.get('r', '')
            col_letter = re.sub(r'[0-9]', '', ref)
            v = c.find('{http://schemas.openxmlformats.org/spreadsheetml/2006/main}v')
            t = c.attrib.get('t')
            val = ''
            if v is not None:
                val = v.text
                if t == 's' and val.isdigit():
                    val = shared_strings[int(val)]
            cells[col_letter] = val.strip()

        name = cells.get('B', '').strip()
        email = cells.get('C', '').strip()
        raw_phone = cells.get('D', '').strip()
        company = cells.get('E', '').strip()
        stall = cells.get('F', '').strip()
        city = cells.get('G', '').strip()

        clean_p = re.sub(r'\D', '', raw_phone)
        if len(clean_p) == 10:
            full_p = '91' + clean_p
        elif len(clean_p) == 11 and clean_p.startswith('0'):
            full_p = '91' + clean_p[1:]
        elif len(clean_p) == 12 and clean_p.startswith('91'):
            full_p = clean_p
        else:
            continue

        if full_p in seen_phones:
            continue

        seen_phones.add(full_p)
        contacts.append({
            'phone': full_p,
            'contactName': name,
            'companyName': company,
            'email': email,
            'stallNo': stall,
            'city': city
        })

with open(out_path, 'w', encoding='utf-8') as f:
    json.dump({
        'source': 'Stall Details GPBS 2022.xlsx',
        'totalContacts': len(contacts),
        'contacts': contacts
    }, f, indent=2, ensure_ascii=False)

print(f'Successfully prepared audience: {len(contacts)} unique valid contacts saved to {out_path}')
