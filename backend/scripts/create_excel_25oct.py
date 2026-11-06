import json
import re
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

# Load the 2,608 approved records
with open('output_25oct_approved.json', 'r', encoding='utf-8') as f:
    records = json.load(f)

print(f"Loaded {len(records)} records from JSON.")

# Sorting function:
# Rank: 1 for English A-Z, 2 for Gujarati / non-ASCII, 3 for digits/other
def get_sort_key(r):
    wife = (r.get('wife') or '').strip()
    husband = (r.get('husband') or '').strip()
    surname = (r.get('surname') or '').strip()
    
    first_char = wife[0] if wife else ''
    if re.match(r'[a-zA-Z]', first_char):
        rank = 1
    elif re.match(r'[\u0A80-\u0AFF]', first_char):
        rank = 2
    else:
        rank = 3
        
    return (rank, wife.lower(), husband.lower(), surname.lower())

sorted_records = sorted(records, key=get_sort_key)

# Create Workbook
wb = openpyxl.Workbook()
ws = wb.active
ws.title = "Approved Attendees"

# Ensure grid lines are visible
ws.views.sheetView[0].showGridLines = True

# Headers
headers = ["Wife Name", "Husband Name", "Surname", "Mobile Number"]
ws.append(headers)

# Styling definitions
header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
header_fill = PatternFill(start_color="1E293B", end_color="1E293B", fill_type="solid") # Dark slate
header_align = Alignment(horizontal="left", vertical="center", wrap_text=False)
header_align_center = Alignment(horizontal="center", vertical="center", wrap_text=False)

data_font = Font(name="Calibri", size=11, color="000000")
data_align_left = Alignment(horizontal="left", vertical="center")
data_align_center = Alignment(horizontal="center", vertical="center")

thin_border = Border(
    left=Side(style='thin', color='E2E8F0'),
    right=Side(style='thin', color='E2E8F0'),
    top=Side(style='thin', color='E2E8F0'),
    bottom=Side(style='thin', color='E2E8F0')
)

# Style Header Row
ws.row_dimensions[1].height = 26
for col_idx in range(1, 5):
    cell = ws.cell(row=1, column=col_idx)
    cell.font = header_font
    cell.fill = header_fill
    cell.alignment = header_align_center if col_idx == 4 else header_align

# Append Data Rows
for r_idx, r in enumerate(sorted_records, start=2):
    ws.row_dimensions[r_idx].height = 20
    
    wife_val = r.get('wife') or ''
    husband_val = r.get('husband') or ''
    surname_val = r.get('surname') or '-'
    phone_val = str(r.get('phone') or '').strip()
    
    c1 = ws.cell(row=r_idx, column=1, value=wife_val)
    c2 = ws.cell(row=r_idx, column=2, value=husband_val)
    c3 = ws.cell(row=r_idx, column=3, value=surname_val)
    c4 = ws.cell(row=r_idx, column=4, value=phone_val)
    
    # Force mobile number as text to prevent scientific notation or truncation
    c4.number_format = '@'
    
    for c in [c1, c2, c3, c4]:
        c.font = data_font
        c.border = thin_border
        
    c1.alignment = data_align_left
    c2.alignment = data_align_left
    c3.alignment = data_align_left
    c4.alignment = data_align_center

# Column Widths
col_widths = {
    1: 30, # Wife Name
    2: 30, # Husband Name
    3: 24, # Surname
    4: 18  # Mobile Number
}
for col_idx, width in col_widths.items():
    ws.column_dimensions[get_column_letter(col_idx)].width = width

# Freeze panes on header row
ws.freeze_panes = "A2"

# Enable auto-filter
ws.auto_filter.ref = f"A1:D{len(sorted_records) + 1}"

# Save files
excel_path = "Ek_Duje_Ke_Liye_All_Approved_25Oct2026.xlsx"
wb.save(excel_path)
print(f"Successfully generated: {excel_path}")

# Also save copy in CSV folder
csv_folder_path = "CSV/Ek_Duje_Ke_Liye_All_Approved_25Oct2026.xlsx"
wb.save(csv_folder_path)
print(f"Successfully saved copy to: {csv_folder_path}")
