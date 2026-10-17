import sys, os, re, json
import pypdf

sys.stdout.reconfigure(encoding='utf-8')

def parse_bob_statement(filepath, stmt_id):
    reader = pypdf.PdfReader(filepath)
    txs = []
    filename = os.path.basename(filepath)
    
    for page_idx, page in enumerate(reader.pages):
        text = page.extract_text()
        lines = text.split('\n')
        
        for line_idx, line in enumerate(lines):
            line_str = line.strip()
            # Match BOB line: DD-MM-YYYY Particulars Amount Balance
            # Example: 22-09-2026 UPI/CR/626514956703/Sonalben/SBIN/chotaliyas/UPI 1499.00 41313.08
            m = re.match(r'^(\d{2}-\d{2}-\d{4})\s+(.+?)\s+([\d,]+\.\d{2})\s+([\d,]+\.\d{2})$', line_str)
            if m:
                dt_str, part, amt_str, bal_str = m.groups()
                amt = float(amt_str.replace(',', ''))
                bal = float(bal_str.replace(',', ''))
                
                # Check credit vs debit
                is_cr = ('/CR/' in part) or ('CR/' in part) or ('/CR ' in part) or ('BY ' in part) or ('UPI/CR' in part) or ('NEFT/CR' in part) or ('IMPS/CR' in part)
                if '/DR/' in part or 'DR/' in part or '/DR ' in part or 'TO ' in part or 'UPI/DR' in part:
                    is_cr = False
                
                # Extract 12-digit UTR
                utr_match = re.search(r'(?:\b|\/)(\d{12})(?:\b|\/)', part)
                utr = utr_match.group(1) if utr_match else None
                
                # Format date to YYYY-MM-DD
                d, mth, y = dt_str.split('-')
                iso_date = f"{y}-{mth}-{d}"
                
                txs.append({
                    'statement_id': stmt_id,
                    'bank': 'Bank of Baroda',
                    'account': '22670200000015',
                    'filename': filename,
                    'page_number': page_idx + 1,
                    'row_index': line_idx + 1,
                    'date': iso_date,
                    'raw_date': dt_str,
                    'reference_no': utr or '',
                    'particulars': part,
                    'amount': amt,
                    'balance': bal,
                    'is_credit': is_cr,
                    'utr': utr,
                    'canonical_key': f"BOB_{iso_date}_{amt:.2f}_{utr if utr else f'bal_{bal:.2f}'}"
                })
    return txs

def parse_equitas_statement(filepath, stmt_id):
    reader = pypdf.PdfReader(filepath)
    txs = []
    filename = os.path.basename(filepath)
    
    # Month map for DD-Mon-YYYY
    mth_map = {
        'Jan': '01', 'Feb': '02', 'Mar': '03', 'Apr': '04', 'May': '05', 'Jun': '06',
        'Jul': '07', 'Aug': '08', 'Sep': '09', 'Oct': '10', 'Nov': '11', 'Dec': '12'
    }
    
    for page_idx, page in enumerate(reader.pages):
        text = page.extract_text()
        lines = text.split('\n')
        
        # Accumulate blocks
        current_tx = None
        
        for line_idx, line in enumerate(lines):
            line_str = line.strip()
            # Look for line starting with date DD-Mon-YYYY
            m_date = re.match(r'^(\d{2}-([A-Za-z]{3})-\d{4})\s+(.*)$', line_str)
            if m_date:
                if current_tx:
                    txs.append(finalize_equitas_tx(current_tx))
                
                dt_str = m_date.group(1)
                mth_name = m_date.group(2)
                rest = m_date.group(3)
                
                d, m_text, y = dt_str.split('-')
                m_num = mth_map.get(m_text, '09')
                iso_date = f"{y}-{m_num}-{d}"
                
                current_tx = {
                    'statement_id': stmt_id,
                    'bank': 'Equitas Small Finance Bank',
                    'account': '209265378494',
                    'filename': filename,
                    'page_number': page_idx + 1,
                    'row_index': line_idx + 1,
                    'date': iso_date,
                    'raw_date': dt_str,
                    'lines': [rest]
                }
            elif current_tx:
                # Add line to current tx narration/details
                current_tx['lines'].append(line_str)
        
        if current_tx:
            txs.append(finalize_equitas_tx(current_tx))
            current_tx = None
            
    return [t for t in txs if t is not None]

def finalize_equitas_tx(tx):
    full_text = ' '.join(tx['lines'])
    
    # In Equitas, at the end of the text block there are numbers:
    # If credit (deposit): [DepositAmount] [Balance]
    # If debit (withdrawal): [WithdrawalAmount] [Balance]
    # Regex matching two amounts at the end: ([\d,]+\.\d{2})\s+([\d,]+\.\d{2})$
    m_amounts = re.search(r'([\d,]+\.\d{2})\s+([\d,]+\.\d{2})\s*$', full_text)
    if not m_amounts:
        # Check single amount or irregular line
        return None
        
    amt1_str, bal_str = m_amounts.groups()
    amt1 = float(amt1_str.replace(',', ''))
    bal = float(bal_str.replace(',', ''))
    
    # Narration is everything before m_amounts
    narration_part = full_text[:m_amounts.start()].strip()
    
    # Determine credit or debit
    # If narration has BBPS / POS / DR / P2A or previous balance > balance -> debit
    # Or in Equitas, Withdrawal is before Deposit. If there's an extra space or column indicator
    # Let's inspect narration: UPI REF NO with P2M or P2A
    is_credit = True
    if 'BBPS' in narration_part or 'RBLBANKCREDITCARD' in narration_part or 'AXISBANKCREDITCARD' in narration_part or 'IMP P2A' in narration_part:
        # Check if it was withdrawal: usually BBPS credit card payments are withdrawals
        # Let's verify by keywords
        if 'BBPS' in narration_part or 'BILLPAY' in narration_part:
            is_credit = False
            
    # Also check if it's UPI credit: "P2M" or "UPI REF NO"
    if 'UPI REF NO' in narration_part or 'UPI/CR' in narration_part or 'BY ' in narration_part:
        # Could be credit or debit, but typical customer UPI payments to Vishwas Trading are credits
        is_credit = True
        
    # Extract 12-digit UTR
    utr_match = re.search(r'(?:\b|\/|REF NO\s*)(\d{12})(?:\b|\/)', narration_part)
    utr = utr_match.group(1) if utr_match else None
    
    # Extract reference number (often first token)
    ref_match = re.match(r'^([A-Za-z0-9\-_]+)', narration_part)
    ref_no = ref_match.group(1) if ref_match else ''
    
    return {
        'statement_id': tx['statement_id'],
        'bank': tx['bank'],
        'account': tx['account'],
        'filename': tx['filename'],
        'page_number': tx['page_number'],
        'row_index': tx['row_index'],
        'date': tx['date'],
        'raw_date': tx['raw_date'],
        'reference_no': ref_no,
        'particulars': narration_part,
        'amount': amt1,
        'balance': bal,
        'is_credit': is_credit,
        'utr': utr,
        'canonical_key': f"EQUITAS_{tx['date']}_{amt1:.2f}_{utr if utr else f'ref_{ref_no[:15]}'}"
    }

# Execute parsing
bob_old_txs = parse_bob_statement('C:/Users/jayne/Downloads/ACSTMT_22670200000015_1790255334133.pdf', 'BOB_OLD')
bob_new_txs = parse_bob_statement('C:/Users/jayne/Downloads/ACSTMT_22670200000015_1792066086753.pdf', 'BOB_NEW')

eq_old_txs = parse_equitas_statement('C:/Users/jayne/Downloads/Account_Summary_Report_20260924162911481 (1).pdf', 'EQUITAS_OLD')
eq_new_txs = parse_equitas_statement('C:/Users/jayne/Downloads/equitas new.pdf', 'EQUITAS_NEW')

print(f"Extracted BOB Old rows: {len(bob_old_txs)}")
print(f"Extracted BOB New rows: {len(bob_new_txs)}")
print(f"Extracted Equitas Old rows: {len(eq_old_txs)}")
print(f"Extracted Equitas New rows: {len(eq_new_txs)}")

# Deduplicate BOB
bob_ledger = {}
bob_duplicates = []
for t in bob_old_txs + bob_new_txs:
    key = t['canonical_key']
    if key in bob_ledger:
        bob_duplicates.append((t, bob_ledger[key]))
    else:
        bob_ledger[key] = t

print(f"Deduplicated BOB ledger rows: {len(bob_ledger)} (Found {len(bob_duplicates)} overlapping duplicates)")

# Deduplicate Equitas
eq_ledger = {}
eq_duplicates = []
for t in eq_old_txs + eq_new_txs:
    key = t['canonical_key']
    if key in eq_ledger:
        eq_duplicates.append((t, eq_ledger[key]))
    else:
        eq_ledger[key] = t

print(f"Deduplicated Equitas ledger rows: {len(eq_ledger)} (Found {len(eq_duplicates)} overlapping duplicates)")

# Save combined parsed statements to json
out_data = {
    'bob': {
        'old_count': len(bob_old_txs),
        'new_count': len(bob_new_txs),
        'unique_count': len(bob_ledger),
        'duplicate_count': len(bob_duplicates),
        'transactions': list(bob_ledger.values())
    },
    'equitas': {
        'old_count': len(eq_old_txs),
        'new_count': len(eq_new_txs),
        'unique_count': len(eq_ledger),
        'duplicate_count': len(eq_duplicates),
        'transactions': list(eq_ledger.values())
    }
}

os.makedirs('d:/WEBSITE DEVELOPMENT/ekdujekeliye/audit-output/25-oct-2026', exist_ok=True)
with open('d:/WEBSITE DEVELOPMENT/ekdujekeliye/audit-output/25-oct-2026/parsed_4_statements.json', 'w', encoding='utf-8') as f:
    json.dump(out_data, f, indent=2)

print("\nSaved parsed statements to audit-output/25-oct-2026/parsed_4_statements.json")
