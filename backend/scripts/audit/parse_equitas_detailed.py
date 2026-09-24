import pdfplumber, re, json

pdf_path = r'C:\Users\jayne\Downloads\Account_Summary_Report_20260924162911481 (1).pdf'

transactions = []
with pdfplumber.open(pdf_path) as pdf:
    for page_idx, page in enumerate(pdf.pages):
        text = page.extract_text()
        lines = text.split('\n')
        i = 0
        while i < len(lines):
            line = lines[i].strip()
            m_date = re.match(r'^(\d{2}-[A-Za-z]{3}-\d{4})\s+(.+)', line)
            if m_date:
                tx_date = m_date.group(1)
                rest = m_date.group(2)
                
                full_narration = rest
                j = i + 1
                while j < len(lines) and not re.match(r'^\d{2}-[A-Za-z]{3}-\d{4}', lines[j].strip()) and not 'Statement for the Period' in lines[j] and not 'Account Statement' in lines[j] and not 'Page ' in lines[j]:
                    full_narration += ' ' + lines[j].strip()
                    j += 1
                i = j - 1
                
                transactions.append({
                    'page': page_idx + 1,
                    'date': tx_date,
                    'raw': full_narration
                })
            i += 1

print(f"Extracted {len(transactions)} transactions.")

parsed_records = []
for idx, tx in enumerate(transactions):
    raw = tx['raw']
    # Find all float amounts with two decimals
    amounts = re.findall(r'\b\d+\.\d{2}\b', raw)
    # Find 12-digit UTR
    utr_match = re.search(r'\b(\d{12})\b', raw)
    utr = utr_match.group(1) if utr_match else None
    
    # Usually the last two numbers are (Txn Amount, Closing Balance)
    # or if table columns: Withdrawal Deposit ClosingBalance
    if len(amounts) >= 2:
        txn_amt = float(amounts[-2])
        closing_bal = float(amounts[-1])
    elif len(amounts) == 1:
        txn_amt = float(amounts[0])
        closing_bal = None
    else:
        txn_amt = 0.0
        closing_bal = None

    parsed_records.append({
        'index': idx + 1,
        'date': tx['date'],
        'txn_amount': txn_amt,
        'closing_balance': closing_bal,
        'utr': utr,
        'raw': raw
    })

# Now determine debit/credit by comparing running balance with previous
# Let's inspect balance progression
for i in range(len(parsed_records)):
    cur = parsed_records[i]
    if i > 0 and cur['closing_balance'] is not None and parsed_records[i-1]['closing_balance'] is not None:
        prev_bal = parsed_records[i-1]['closing_balance']
        diff = round(cur['closing_balance'] - prev_bal, 2)
        if abs(diff - cur['txn_amount']) < 0.05:
            cur['type'] = 'CREDIT'
        elif abs(diff + cur['txn_amount']) < 0.05:
            cur['type'] = 'DEBIT'
        else:
            # Check diff directly
            cur['type'] = 'CREDIT' if diff > 0 else 'DEBIT'
            cur['diff'] = diff
    else:
        # For first record, check if balance > txn_amount or keywords
        if 'BBPS' in cur['raw'] or 'WITHDRAWAL' in cur['raw'] or 'DEBIT' in cur['raw']:
            cur['type'] = 'DEBIT'
        else:
            cur['type'] = 'CREDIT'

with open('C:/Users/jayne/.gemini/antigravity-ide/brain/58d4ac0c-fe72-4e1b-8520-71be6430cf86/scratch/equitas_parsed.json', 'w') as f:
    json.dump(parsed_records, f, indent=2)

print("Saved parsed Equitas records.")

# Find all credits matching event amounts: 999, 1499, 1500, 2999, 3000, 3499, 3500, 4999, 5000, 6999, 7000
tier_credits = [r for r in parsed_records if r.get('type') == 'CREDIT' and any(abs(r['txn_amount'] - tier) <= 1 for tier in [999, 1499, 1500, 2999, 3000, 3499, 3500, 4999, 5000, 6999, 7000])]
print(f"\nTotal Equitas tier-matching credits found: {len(tier_credits)}")
for tc in tier_credits:
    print(f"Date: {tc['date']} | Amount: ₹{tc['txn_amount']} | UTR: {tc['utr']} | Raw: {tc['raw'][:100]}")
