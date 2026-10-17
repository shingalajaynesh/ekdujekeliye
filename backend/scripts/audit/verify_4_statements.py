import sys, os, re, json, hashlib
import pypdf

sys.stdout.reconfigure(encoding='utf-8')

def hash_file(filepath):
    h = hashlib.sha256()
    with open(filepath, 'rb') as f:
        while chunk := f.read(8192):
            h.update(chunk)
    return h.hexdigest()

statements = [
    {
        'id': 'BOB_OLD',
        'bank': 'Bank of Baroda',
        'account': '22670200000015',
        'path': 'C:/Users/jayne/Downloads/ACSTMT_22670200000015_1790255334133.pdf',
        'type': 'BOB'
    },
    {
        'id': 'BOB_NEW',
        'bank': 'Bank of Baroda',
        'account': '22670200000015',
        'path': 'C:/Users/jayne/Downloads/ACSTMT_22670200000015_1792066086753.pdf',
        'type': 'BOB'
    },
    {
        'id': 'EQUITAS_OLD',
        'bank': 'Equitas Small Finance Bank',
        'account': '209265378494',
        'path': 'C:/Users/jayne/Downloads/Account_Summary_Report_20260924162911481 (1).pdf',
        'type': 'EQUITAS'
    },
    {
        'id': 'EQUITAS_NEW',
        'bank': 'Equitas Small Finance Bank',
        'account': '209265378494',
        'path': 'C:/Users/jayne/Downloads/equitas new.pdf',
        'type': 'EQUITAS'
    }
]

inventory = []

for s in statements:
    fhash = hash_file(s['path'])
    fsize = os.path.getsize(s['path'])
    reader = pypdf.PdfReader(s['path'])
    page_count = len(reader.pages)
    
    print(f"[{s['id']}] {s['path']}")
    print(f"  Size: {fsize} bytes | Pages: {page_count} | SHA256: {fhash[:16]}...")
    
    inventory.append({
        'id': s['id'],
        'bank': s['bank'],
        'account': s['account'],
        'filename': os.path.basename(s['path']),
        'path': s['path'],
        'size_bytes': fsize,
        'page_count': page_count,
        'sha256': fhash
    })

print(f"\nAll 4 statement files verified.")
