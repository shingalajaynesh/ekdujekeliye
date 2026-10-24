import sys
import json
import openpyxl

if sys.stdout.encoding != 'utf-8':
    sys.stdout.reconfigure(encoding='utf-8')

def main():
    path = sys.argv[1] if len(sys.argv) > 1 else r"C:\Users\jayne\Downloads\Ek_Duje_Ke_Liye_Confirmed_Tickets.xlsx"
    wb = openpyxl.load_workbook(path, data_only=False)
    sheet_name = 'Confirmed Tickets' if 'Confirmed Tickets' in wb.sheetnames else wb.sheetnames[0]
    ws = wb[sheet_name]
    rows = list(ws.iter_rows(values_only=False))

    header_idx = 3
    for idx, r in enumerate(rows[:10]):
        vals = [str(c.value).strip() for c in r if c.value is not None]
        if ('#' in vals or 'Sr No' in vals or 'Sr. No' in vals) and any(v in vals for v in ['Guest Name', 'Ticket Number', 'husbandName', 'Attendee Name']):
            header_idx = idx
            break
        elif any(v in vals for v in ['Ticket Number', 'ticketNumber', 'husbandName']):
            header_idx = idx
            break

    header = [str(c.value).strip() if c.value is not None else '' for c in rows[header_idx]]

    records = []
    for r in rows[header_idx + 1:]:
        val_row = [c.value for c in r]
        if not val_row or not val_row[0] or 'total' in str(val_row[0]).lower() or str(val_row[0]).strip() == '':
            continue
        rec = {}
        for h, c in zip(header, r):
            if not h:
                continue
            val = c.value
            link = c.hyperlink.target if getattr(c, 'hyperlink', None) else None
            if 'Photo' in h or 'photo' in h:
                rec[h] = link or (str(val).strip() if val is not None else '')
            else:
                rec[h] = str(val).strip() if val is not None else ''
        records.append(rec)

    print(json.dumps(records, ensure_ascii=False))

if __name__ == '__main__':
    main()
