import sys
import json
import openpyxl

def main():
    path = sys.argv[1] if len(sys.argv) > 1 else r"C:\Users\jayne\Downloads\Ek_Duje_Ke_Liye_Confirmed_Tickets.xlsx"
    wb = openpyxl.load_workbook(path, data_only=False)
    ws = wb['Confirmed Tickets']
    rows = list(ws.iter_rows(values_only=False))
    header = [str(c.value).strip() if c.value is not None else '' for c in rows[3]]

    records = []
    for r in rows[4:]:
        val_row = [c.value for c in r]
        if not val_row[0]:
            continue
        rec = {}
        for h, c in zip(header, r):
            val = c.value
            link = c.hyperlink.target if c.hyperlink else None
            if 'Photo' in h:
                rec[h] = link or val
            else:
                rec[h] = str(val).strip() if val is not None else ''
        records.append(rec)

    print(json.dumps(records))

if __name__ == '__main__':
    main()
