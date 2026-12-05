from pathlib import Path
import pandas as pd, numpy as np, matplotlib.pyplot as plt
from matplotlib import font_manager
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.oxml.ns import qn
p=Path(__file__).parent; out=p/'research_figures'; out.mkdir(exist_ok=True)
font_manager.fontManager.addfont('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'); plt.rcParams.update({'font.family':'Noto Sans CJK JP','axes.unicode_minus':False,'font.size':10,'axes.spines.top':False,'axes.spines.right':False})
d=pd.read_csv(p/'clean_data.csv',parse_dates=['time_CST']); h=np.array([300,600,900,1200,1500]); colors=plt.cm.viridis(np.linspace(.1,.9,5)); w={c:d.pivot(index='time_CST',columns='elevation_m',values=c) for c in ['T_C','RH_pct','ea_kPa','VPD_kPa']}; t=w['T_C']; r=w['RH_pct']; v=w['VPD_kPa']; e=w['ea_kPa']; daily=t.resample('D').mean(); cold=(t<0).sum()/2; gdd=(daily-10).clip(lower=0).sum(); slope=np.polyfit(h,t.mean(),1)[0]*100

def save(fig,n):
 fig.tight_layout(); fig.savefig(out/f'Fig{n}.png',dpi=300,bbox_inches='tight'); fig.savefig(out/f'Fig{n}.svg',bbox_inches='tight'); plt.close(fig)
def bands(ax):
 for lo,hi,c,lab in [(300,700,'#47865a','常绿阔叶林'),(700,850,'#bdbdbd','未明确'),(850,1100,'#9eaf68','常绿—落叶混交林'),(1100,1380,'#c4a66b','落叶阔叶林'),(1380,1506,'#a78670','落叶矮林')]:
  ax.axhspan(lo,hi,color=c,alpha=.32); ax.text(.5,(lo+hi)/2,lab,ha='center',va='center',fontsize=9)
 ax.set(xlim=(0,1),ylim=(280,1530),xticks=[],ylabel='名义海拔（m）'); ax.set_yticks([300,600,900,1200,1500])
fig,ax=plt.subplots(figsize=(6.5,3.6)); bands(ax); ax.scatter([.95]*5,h,c=colors,zorder=4); save(fig,1)
fig,axs=plt.subplots(2,1,figsize=(7,4.7),sharex=True)
for ax,x,lab in zip(axs,[t,r],['日平均气温（℃）','日平均RH（%）']):
 for z,c in zip(h,colors): ax.plot(x[z].resample('D').mean(),color=c,label=f'{z} m',lw=1)
 ax.set_ylabel(lab); ax.grid(alpha=.2)
axs[0].legend(ncol=5,fontsize=8,loc='upper right'); fig.autofmt_xdate(); save(fig,2)
fig,axs=plt.subplots(1,3,figsize=(7,3));
for ax,x,lab in zip(axs,[t.mean(),cold,gdd],['平均气温（℃）','零下暴露（h）','GDD₁₀（℃·d）']): ax.plot(x,h,'o-',color='#426e86'); ax.set(xlabel=lab,yticks=h); ax.grid(alpha=.2)
axs[0].set_ylabel('名义海拔（m）'); save(fig,3)
fig,axs=plt.subplots(1,3,figsize=(7,3));
for ax,x,lab in zip(axs,[r.mean(),e.mean(),v.mean()],['RH（%）','实际水汽压（kPa）','VPD（kPa）']): ax.plot(x,h,'o-',color='#43816e'); ax.set(xlabel=lab,yticks=h); ax.grid(alpha=.2)
axs[0].set_ylabel('名义海拔（m）'); save(fig,4)
fig,axs=plt.subplots(1,2,figsize=(7,3));
for ax,x,lab in zip(axs,[r,v],['RH（%）','VPD（kPa）']):
 for z,c in zip(h,colors): ax.plot([8,9,10,11],x[z].groupby(x.index.month).mean(), 'o-',color=c,label=f'{z} m')
 ax.set(xlabel='月份',ylabel=lab,xticks=[8,9,10,11]); ax.grid(alpha=.2)
axs[1].legend(fontsize=7); save(fig,5)
fig,axs=plt.subplots(1,2,figsize=(7,3.2)); ax=axs[0]; ax.plot(t.mean(),v.mean(),'--',color='gray');
for z,c in zip(h,colors): ax.scatter(t[z].mean(),v[z].mean(),color=c); ax.annotate(str(z),(t[z].mean(),v[z].mean()),xytext=(3,5),textcoords='offset points',fontsize=8)
ax.set(xlabel='平均气温（℃）',ylabel='平均VPD（kPa）'); ax=axs[1]; left=np.zeros(5)
for mask,lab,c in [((t>=10)&(r>=95),'较暖高湿','#578a6c'),((t>=10)&(r<95),'较暖非高湿','#c6a56f'),((t<10)&(r>=95),'低温高湿','#608eac'),((t<10)&(r<95),'低温非高湿','#b3bdc5')]:
 a=mask.mean().values*100; ax.barh(h,a,left=left,height=180,label=lab,color=c); left+=a
ax.set(xlabel='观测频率（%）',yticks=h); ax.legend(fontsize=7,loc='lower center',bbox_to_anchor=(.5,-.43),ncol=2); save(fig,6)
fig,axs=plt.subplots(1,3,figsize=(7,3)); s=pd.read_csv(p/'hydrothermal_sensitivity.csv')
for ax,col,lab in zip(axs,['T_C','RH_pct','VPD_kPa'],['气温（℃）','RH（%）','VPD（kPa）']):
 for (name,g),label in zip(s.groupby('scenario',sort=False),['全部','排除突变','排除极高湿','同时排除']): ax.plot(g[col],g.elevation,'o-',ms=3,label=label)
 ax.set(xlabel=lab,yticks=h); ax.grid(alpha=.2)
axs[0].legend(fontsize=7); save(fig,7)
fig,axs=plt.subplots(1,4,figsize=(7,3.8),sharey=True,gridspec_kw={'width_ratios':[1.6,1,1,1]}); bands(axs[0]);
for ax,x,lab in zip(axs[1:],[t.mean(),cold,v.mean()],['气温（℃）','零下时长（h）','VPD（kPa）']): ax.plot(x,h,'o-',color='#426e86'); ax.set_xlabel(lab,fontsize=9); ax.grid(alpha=.2)
save(fig,8)
D=Document(); sec=D.sections[0]; sec.top_margin=sec.bottom_margin=Inches(.75); sec.left_margin=sec.right_margin=Inches(.8)
for name in ['Normal','Title','Heading 1','Heading 2','Caption']:
 st=D.styles[name]; st.font.name='Noto Sans CJK SC'; st._element.get_or_add_rPr().rFonts.set(qn('w:eastAsia'),'Noto Sans CJK SC'); st.font.size=Pt(11 if name=='Normal' else 16 if name=='Heading 1' else 10 if name=='Caption' else 20); st.font.color.rgb=RGBColor.from_string('203C43')
D.styles['Normal'].paragraph_format.space_after=Pt(7)
def para(x): D.add_paragraph(x)
def heading(x): D.add_heading(x,1)
def pic(n,cap): D.add_picture(str(out/f'Fig{n}.png'),width=Inches(5.7)); D.add_paragraph(f'图{n}  {cap}',style='Caption')
def page(): D.add_page_break()
D.add_heading('西天目山阳坡森林微气候的垂直分异特征及其与植被垂直带谱的关系',0); para('阶段性研究报告｜2026年12月｜导师审阅稿'); heading('摘要'); para(f'基于2026年8月21日至11月24日五个名义海拔站点的30分钟温湿度观测，分析热量、空气湿润程度及大气蒸发需求的垂直分异。共同监测期96天，共23040条记录。五站平均气温由18.52℃降至13.15℃，拟合递减率为{-slope:.3f}℃/100 m；零下气温暴露由0增至76.5 h。实际水汽压随海拔下降，600 m和1200 m站点RH呈局部高值、VPD呈局部低值。同步配对及筛选敏感性分析支持上述站点差异。结果为历史植被带谱提供阶段性环境背景，但不足以修订具体带界。'); para('关键词：西天目山；森林微气候；垂直地带性；水汽压亏缺；植被带谱'); heading('1 研究背景与目标'); para('山地植被分异与热量、水分、地形及群落历史共同相关。本研究以五站连续监测为基础，描述环境梯度，检验历史带谱与站点环境的空间对应关系，并识别后续群落调查的优先区间。历史带谱来自项目提供的表1-1，原始出版信息待补。'); pic(1,'历史植被带谱及五个监测站点（非实测群落分类）'); page(); heading('2 数据与方法'); para('600 m仪器于8月19日安装，其余四站于8月20日安装。统一截取8月21日00:00至11月24日23:30（北京时间），排除安装前及不完整日期。原始23908条，共同窗口23040条，五站均无缺测或重复。'); table=D.add_table(rows=1,cols=4); table.style='Light Shading Accent 1';
for c,x in zip(table.rows[0].cells,['海拔/m','仪器尾号','原始条数','纳入条数']): c.text=x
for z,i,n in zip(h,[50,51,62,63,69],[4786,4785,4782,4779,4776]):
 for c,x in zip(table.add_row().cells,[z,i,n,4608]): c.text=str(x)
para('饱和水汽压 es=0.6108 exp[17.27T/(T+237.3)]（kPa），实际水汽压 ea=es×RH/100，VPD=es−ea。露点采用同一公式反解。600 m有548条原始露点高于气温超过0.01℃的记录；统一重算露点但保留原始温湿度。GDD₁₀为逐日 max(日平均气温−10, 0) 的总和；零下暴露按记录数×0.5 h估算，不等同实际霜冻。RH≥95%为操作性近饱和阈值，不等同云雾。'); para('相邻站点按同一时间配对，计算日均差及方向一致性。敏感性检验同步排除任一站30分钟气温变化超过5℃的两端时刻，或任一站RH≥99.9%的时刻。五站仅各一台仪器，不将时间重复当作空间重复。'); pic(2,'五站日平均气温及RH时间序列'); page(); heading('3 研究结果：热量与水分'); pic(3,'热量条件垂直分异'); para(f'五站平均气温近线性递减（拟合斜率{slope:.3f}℃/100 m）。900 m及以上出现零下气温；1200—1500 m零下暴露增加56 h。该指标仅代表监测期。'); pic(4,'空气水分条件垂直分异'); para('实际水汽压连续下降；600 m、1200 m平均RH分别为91.26%、89.88%，平均VPD分别为0.168、0.156 kPa。RH、露点与VPD均由温湿度关联计算，不构成独立证据。'); page(); heading('4 水热联合特征与稳健性'); pic(5,'月际变化（8月、11月为不完整月份）'); para('600 m各分月时段RH均超过90%；1500 m从8月下旬94.47%降至11月82.40%。不能外推为完整季节或全年规律。'); pic(6,'站点水热组合及联合频率（阈值10℃、95%RH）'); para('600 m较暖高湿组合占41.02%。600—900 m日均气温、RH及实际水汽压在96天均下降，VPD在92天回升。'); page(); heading('5 敏感性检验与植被带谱讨论'); pic(7,'同步筛选敏感性检验'); para('四种情景每站分别保留4608、4596、4049、4037条记录。气温排序、RH局部高值和VPD局部低值保持不变；该检验不能排除仪器系统偏差或安装环境混杂。'); pic(8,'历史带谱与实测水热环境综合剖面'); para('600—900 m优先检验水热环境与常绿—落叶树种更替的关系；900—1200 m优先检验热量限制；1200—1500 m重点检验低温、风力、土层与植被矮化的关系。历史带谱700—850 m未明确，不将其认定为独立植被带。'); page(); heading('6 结论与后续工作'); para('（1）监测期五站气温连续递减，低温暴露随海拔非线性增强。（2）实际水汽压连续下降，而相对湿度和VPD呈非单调变化。（3）600—900 m水热差异方向较稳定，1200—1500 m低温暴露差异突出。（4）暂时保留历史带界，优先调查650—850、1000—1200及1300—1450 m区间。'); para('建议设置重复植被样方，记录树种、胸径、树高、常绿与落叶树种断面积占比、林冠、坡向坡位、土壤及干扰。回收仪器后开展并置比对；如获得连续完整12个月，再计算最冷月气温、年度积温和温暖/寒冷指数。单一观测年度不代表多年气候平均。'); heading('7 局限性'); para('名义海拔尚需实测核验；900 m坐标存在两个版本，坐标系未确认；安装高度、辐射防护及林冠条件缺乏统一记录。每海拔仅一站，无法分离海拔与局地环境效应。缺少完整冬春监测、群落样方、土壤水分、风速及实际云雾观测。本文不推断实际云底高度、不确定植物胁迫阈值、不进行带界插值。'); heading('参考资料与文献核验状态'); para('项目原始资料：五份2026年11月25日导出的温湿度Excel文件；项目提供的《天目山土壤带与植被带的垂直分布》表1-1（出处待补）；现场安装日期记录。'); para('方法参考：Allen R G, Pereira L S, Raes D, Smith M. Crop evapotranspiration: Guidelines for computing crop water requirements. FAO Irrigation and Drainage Paper 56, 1998（饱和水汽压公式；正式提交前核对原文）。植被生态学专题文献尚未完成外部核验，不虚列参考文献。'); D.save(p/'西天目山微气候阶段性研究报告.docx')
