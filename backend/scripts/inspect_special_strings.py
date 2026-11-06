import json
import sys

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

with open('output_25oct_approved.json', 'r', encoding='utf-8') as f:
    records = json.load(f)

for r in records:
    for k in ['wife', 'husband', 'surname']:
        v = (r.get(k) or '').strip()
        if v.lower() in ['none', 'null', 'undefined', 'n/a', 'na', '-', '.', '..', '...']:
            print(f"Special string in {k}: '{v}' | inquiryId: {r.get('inquiryId')} | raw: '{r.get('raw' + k.capitalize())}'")

