from pathlib import Path
import pandas as pd
import numpy as np
p=Path(__file__).parent
d=pd.read_csv(p/'clean_data.csv',parse_dates=['time_CST']); d['day']=d.time_CST.dt.date; d['month']=d.time_CST.dt.strftime('%Y-%m'); d['hour']=d.time_CST.dt.hour+d.time_CST.dt.minute/60
x=d.pivot(index='time_CST',columns='elevation_m',values='T_C'); assert x.shape==(4608,5) and not x.isna().any().any()
a=x.resample('D').agg(['mean','min','max']); daily=x.resample('D').mean(); s=pd.DataFrame({'mean':x.mean(),'min':x.min(),'max':x.max(),'below0_hours':(x<0).sum()/2,'below5_hours':(x<5).sum()/2,'below10_hours':(x<10).sum()/2,'frost_days':(x.resample('D').min()<0).sum(),'mean_daily_range':(x.resample('D').max()-x.resample('D').min()).mean(),'active_sum10':daily.where(daily>=10,0).sum(),'GDD10':(daily-10).clip(lower=0).sum()}); m=x.groupby(x.index.strftime('%Y-%m')).mean(); grad=pd.DataFrame({f'{lo}-{hi}':(x[lo]-x[hi])/3 for lo,hi in zip(x.columns[:-1],x.columns[1:])}); g=pd.DataFrame({'mean':grad.mean(),'median':grad.median(),'inversion_pct':(grad<0).mean()*100,'day_mean':grad.between_time('10:00','15:30').mean(),'night_mean':grad.between_time('00:00','05:30').mean()}); gm=grad.groupby(grad.index.strftime('%Y-%m')).mean(); slope=-(x.to_numpy()@ (x.columns.to_numpy()-900))/((x.columns.to_numpy()-900)**2).sum()*100
for name,df in [('thermal_summary',s),('thermal_monthly',m),('thermal_gradient',g),('thermal_gradient_monthly',gm),('thermal_daily',daily)]:
 print(name,df.round(3).to_string() if name!='thermal_daily' else df.shape); df.to_csv(p/(name+'.csv'),encoding='utf-8-sig')
print('OLS',slope.mean(),np.quantile(slope,[.05,.5,.95])); print('daycounts',daily.groupby(daily.index.month).size()); print('cold dates',x.idxmin()); print('daynight',x.between_time('10:00','15:30').mean(),x.between_time('00:00','05:30').mean())
