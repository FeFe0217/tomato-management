"""Extract observed daily weather without assigning a light conversion."""
import argparse
import csv
from datetime import date, datetime, timedelta
from pathlib import Path

from openpyxl import load_workbook


def extract(source, target):
    workbook = load_workbook(source, read_only=True, data_only=True)
    try:
        rows = iter(workbook['日均统计'].values)
        header = next(rows)
        names = ('日期', '温度均值（℃）', '光照均值（lx）')
        columns = [header.index(name) for name in names]
        observed = {}
        for row_number, row in enumerate(rows, 2):
            stamp, temperature, illuminance = (row[i] for i in columns)
            if stamp is None:
                continue
            day = datetime.fromisoformat(str(stamp)).date()
            if day in observed:
                raise ValueError(f'Duplicate date at source row {row_number}: {day}')
            observed[day] = temperature, illuminance, row_number
    finally:
        workbook.close()
    if not observed:
        raise ValueError('No daily weather records')
    with target.open('w', newline='', encoding='utf-8-sig') as stream:
        writer = csv.writer(stream)
        writer.writerow(('date', 'mean_temp_c', 'mean_illuminance_lx', 'source_row'))
        writer.writerows((day, *observed[day]) for day in sorted(observed))
    start, end = min(observed), max(observed)
    missing = [start + timedelta(days=i) for i in range((end-start).days+1)
               if start + timedelta(days=i) not in observed]
    print(f'{target}: {len(observed)} dates, {start} through {end}; missing {len(missing)}')
    if missing:
        print(', '.join(day.isoformat() for day in missing))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('target', type=Path)
    args = parser.parse_args()
    extract(args.source, args.target)
