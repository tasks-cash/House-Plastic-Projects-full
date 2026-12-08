#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Fetch comparable historical ERA5 weather for Hassi Khalifa, El Oued.
Five agricultural seasons: Aug 10–Jun 30, 2021–22 ... 2025–26.
Requirements: Python 3.9+ and Internet access. Standard library only.
Exports UTF-8 BOM CSV, readable in Excel/LibreOffice.
Source: https://open-meteo.com/en/docs/historical-weather-api
These are OUTDOOR reanalysis estimates, not in-greenhouse measurements.
"""
import csv
import json
import statistics
import sys
import time
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

LAT = 33.6618
LON = 7.1132
BASE = "https://archive-api.open-meteo.com/v1/archive"
FIELDS = [
    "temperature_2m_max",
    "temperature_2m_min",
    "temperature_2m_mean",
    "precipitation_sum",
    "relative_humidity_2m_mean",
    "wind_speed_10m_max",
    "et0_fao_evapotranspiration",
]
DEST = Path(__file__).resolve().parent / "Hassi_Khalifa_Weather_Data"
DEST.mkdir(parents=True, exist_ok=True)

def phase_note(d):
    return {
        8:"تحضير الموسم: راقب حرارة التربة وتجهيز الري والتهوية.",
        9:"فترة الغرس غالبًا: تابع التجذير والحرارة حول الشتلات.",
        10:"النمو والعقد: تابع التلقيح وتوازن الري مع الجو.",
        11:"تكبير الثمار: حافظ على الأوراق الفعالة واستقرار رطوبة الجذور.",
        12:"إثمار/حصاد محتمل: راقب تكاثف الرطوبة والبرودة الليلية.",
        1:"الإنتاج الشتوي: راقب برودة الليل والتهوية والتكاثف.",
        2:"تابع وزن الثمار وجودة العقد وتوازن المجموع الخضري.",
        3:"تزداد حرارة النهار: راقب التهوية وتغير طلب الماء.",
        4:"راقب التبخر وEC والتسميد والري وفق القياس.",
        5:"ارتفاع الحرارة: احم الأزهار والثمار من الإجهاد الحراري.",
        6:"مرحلة حر محتملة: راقب التهوية والحصاد والتشقق.",
    }[d.month]

def request_season(start, end):
    params = {
        "latitude": LAT, "longitude": LON,
        "start_date": start.isoformat(), "end_date": end.isoformat(),
        "daily": ",".join(FIELDS),
        "timezone": "Africa/Algiers",
        "models": "era5",
        "wind_speed_unit": "kmh",
    }
    url = BASE + "?" + urlencode(params)
    last_error = None
    for attempt in range(3):
        try:
            req = Request(url, headers={"User-Agent": "AgroPulse-Research/1.0"})
            with urlopen(req, timeout=90) as resp:
                data = json.load(resp)
            if data.get("error"):
                raise RuntimeError(data.get("reason","API error"))
            daily = data.get("daily",{})
            dates = daily.get("time",[])
            if len(dates) != (end - start).days + 1:
                raise ValueError(f"Expected {(end-start).days+1} daily records, got {len(dates)}")
            for field in FIELDS:
                if field not in daily or len(daily[field]) != len(dates):
                    raise ValueError(f"Missing/mismatched daily field: {field}")
            return daily,url
        except Exception as exc:
            last_error = exc
            if attempt < 2:
                print(f"Retry {attempt+1}/2: {exc}", file=sys.stderr)
                time.sleep(3*(attempt+1))
    raise RuntimeError(f"Historical API download failed for {start}–{end}: {last_error}")

def num(vals, fn=statistics.mean, dec=1):
    vals=[float(v) for v in vals if v is not None]
    return round(fn(vals),dec) if vals else ""
def total(vals):
    vals=[float(v) for v in vals if v is not None]
    return round(sum(vals),1) if vals else ""
def note(heat,cold,wind,rain):
    items=[]
    if heat: items.append("أيام حر خارجية ≥35°؛ راقب حرارة البيت والتهوية")
    if cold: items.append("ليالٍ خارجية ≤10°؛ راقب التكاثف والبرودة")
    if wind != "" and wind>=40: items.append("رياح قوية؛ راجع تثبيت الغطاء")
    if rain != "" and rain>=5: items.append("أمطار ملحوظة؛ افحص التسرب ومحيط البيت")
    return "؛ ".join(items) if items else "لا توجد إشارات من العتبات المحددة؛ راقب قياسات داخل البيت"

weekly=[]
daily_records=[]
for y in range(2021,2026):
    s = date(y,8,10)
    e = date(y+1,6,30)
    season=f"{y}–{y+1}"
    print(f"Downloading {season}: {s} – {e} ...",flush=True)
    daily,url=request_season(s,e)
    ds = []
    for i,ds_iso in enumerate(daily["time"]):
        row={"التاريخ":ds_iso,"الموسم":season,"المصدر":url}
        for key in FIELDS:
            row[key]=daily[key][i]
        ds.append(row)
        daily_records.append(row)
    pos=0
    week=0
    while pos < len(ds):
        chunk=ds[pos:pos+7]
        week += 1
        d0=date.fromisoformat(chunk[0]["التاريخ"])
        d1=date.fromisoformat(chunk[-1]["التاريخ"])
        vals=lambda k:[r[k] for r in chunk]
        tmax=num(vals("temperature_2m_max"))
        tmin=num(vals("temperature_2m_min"))
        tm=num(vals("temperature_2m_mean"))
        rain=total(vals("precipitation_sum"))
        rh=num(vals("relative_humidity_2m_mean"))
        wind=num(vals("wind_speed_10m_max"),max)
        et=total(vals("et0_fao_evapotranspiration"))
        heat=sum(v is not None and float(v)>=35 for v in vals("temperature_2m_max"))
        cold=sum(v is not None and float(v)<=10 for v in vals("temperature_2m_min"))
        weekly.append([
            season,week,d0.isoformat(),d1.isoformat(),len(chunk),
            tmax,tmin,tm,rain,rh,wind,et,heat,cold,
            note(heat,cold,wind,rain),phase_note(d0),"",url
        ])
        pos += 7

HEADERS=["الموسم","الأسبوع","بداية الفترة","نهاية الفترة","عدد الأيام",
         "متوسط العظمى °C","متوسط الصغرى °C","متوسط الحرارة °C",
         "مجموع الأمطار mm","متوسط الرطوبة %","أقصى الرياح km/h",
         "ET₀ mm","أيام ≥35°C","ليالٍ ≤10°C",
         "ملاحظة مناخية","ملاحظة زراعية أسبوعية","ملاحظاتك الميدانية","المصدر"]
def csv_out(fname,header,rows):
    path=DEST/fname
    with path.open("w",encoding="utf-8-sig",newline="") as f:
        writer=csv.writer(f)
        writer.writerow(header)
        writer.writerows(rows)
    print("Saved:",path)

csv_out("01_235_Weekly_Periods_With_Notes.csv",HEADERS,weekly)
daily_headers=["التاريخ","الموسم"]+FIELDS+["المصدر"]
csv_out("02_Daily_Weather.csv",daily_headers,[[r.get(k,"") for k in daily_headers] for r in daily_records])
summary=[]
by_season=defaultdict(list)
by_week=defaultdict(dict)
for row in weekly:
    by_season[row[0]].append(row)
    by_week[row[1]][row[0]]=row
for season,rws in by_season.items():
    ss=int(season.split("–")[0])
    dayrows=[r for r in daily_records if r["الموسم"]==season]
    v=lambda key:[r[key] for r in dayrows]
    summary.append([
        season,f"{ss}-08-10",f"{ss+1}-06-30",
        num(v("temperature_2m_max")),num(v("temperature_2m_min")),
        total(v("precipitation_sum")),
        num(v("relative_humidity_2m_mean")),
        num(v("wind_speed_10m_max"),max),
        total(v("et0_fao_evapotranspiration")),
        sum(x is not None and x>=35 for x in v("temperature_2m_max")),
        sum(x is not None and x<=10 for x in v("temperature_2m_min")),
    ])
csv_out("03_Five_Season_Summary.csv",
        ["الموسم","من","إلى","متوسط العظمى °C","متوسط الصغرى °C",
         "الأمطار mm","متوسط الرطوبة %","أعلى رياح km/h","مجموع ET₀ mm",
         "الأيام الحارة ≥35","الليالي الباردة ≤10"],summary)
headers=["الأسبوع"]+[f"متوسط العظمى {y}–{y+1}" for y in range(2021,2026)]+[f"الأمطار {y}–{y+1}" for y in range(2021,2026)]
comparison=[]
for week in range(1,48):
    r=[week]
    for idx in (5,8):
        for y in range(2021,2026):
            r.append(by_week[week].get(f"{y}–{y+1}",[""]*18)[idx])
    comparison.append(r)
csv_out("04_Compare_Same_Week_Across_Years.csv",headers,comparison)
print("\nSuccess: 5 seasons, 235 weekly rows, 4 CSV files. These are modeled OUTDOOR values (ERA5).")
