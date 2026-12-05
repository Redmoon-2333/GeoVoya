import glob,zipfile,xml.etree.ElementTree as E,datetime as dt,csv,math,statistics as s,os
N={'x':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
start=dt.datetime(2026,8,21); end=dt.datetime(2026,11,25); base=dt.datetime(1899,12,30)
expected={start+dt.timedelta(minutes=30*i) for i in range(4608)}
allrows=[]; audit=[]
for p in sorted(glob.glob(os.path.join(os.path.dirname(__file__),'223*.xlsx'))):
 id=int(os.path.basename(p)[6:8]); h={50:300,51:600,62:900,63:1200,69:1500}[id]
 with zipfile.ZipFile(p) as z:
  rows=E.fromstring(z.read('xl/worksheets/sheet1.xml')).findall('.//x:sheetData/x:row',N)[1:]
  raw=[]; missing=0
  for r in rows:
   vals=[c.findtext('x:v',namespaces=N) for c in r.findall('x:c',N)]
   if len(vals)!=5 or None in vals: missing+=1; continue
   i,d,t,rh,td=map(float,vals); time=base+dt.timedelta(seconds=round(d*86400)); raw.append((time,t,rh,td,int(i)))
  valid=[r for r in raw if start<=r[0]<end]; times=[r[0] for r in raw]; vt=[r[0] for r in valid]; bad=sum(not(0<r[2]<=100 and r[3]<=r[1]+0.01) for r in valid)
  print(id,len(raw),times[0],times[-1],len(valid),missing,len(times)-len(set(times)),sum((b-a).total_seconds()!=1800 for a,b in zip(times,times[1:])),len(expected-set(vt)),bad)
  print('ranges',[(min(r[j] for r in valid),max(r[j] for r in valid),s.mean(r[j] for r in valid)) for j in (1,2,3)])
  diffs=[]; jumps=[]; vp=[]
  for time,t,rh,td,i in valid:
   es=.6108*math.exp(17.27*t/(t+237.3)); ea=es*rh/100; g=math.log(rh/100)+17.27*t/(t+237.3); calc=237.3*g/(17.27-g); diffs.append(abs(calc-td)); vp.append(es-ea)
   allrows.append([id,h,time.isoformat(' '),i,t,rh,td,t-td,es,ea,es-ea,calc,td-calc,t-calc,int(td>t+0.01)])
  print('dew error max',max(diffs),'VPD',s.mean(vp),'RH95',sum(r[2]>=95 for r in valid)/len(valid),'max jump',max(abs(b[1]-a[1]) for a,b in zip(valid,valid[1:])))
  audit.append([id,h,len(raw),len(valid),len(raw)-len(valid),missing,len(times)-len(set(times)),len(expected-set(vt)),bad,max(diffs)])
for name,header,data in [('clean_data.csv',['station_id','elevation_m','time_CST','source_row_id','T_C','RH_pct','Td_original_C','T_minus_Td_C','es_kPa','ea_kPa','VPD_kPa','Td_calculated_C','Td_difference_C','T_minus_Td_calculated_C','flag_original_Td_above_T'],allrows),('qc_summary.csv',['station_id','elevation_m','raw_count','retained_count','excluded_count','missing_rows','duplicate_times','missing_expected_times','physical_flags','max_abs_dewpoint_difference_C'],audit)]:
 with open(os.path.join(os.path.dirname(__file__),name),'w',encoding='utf-8-sig',newline='') as f: w=csv.writer(f);w.writerow(header);w.writerows(data)
