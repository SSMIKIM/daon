import json,re
d=json.load(open('adm/ver20261001/HangJeongDong_ver20261001.geojson'))
for f in d['features']:
    p=f['properties']
    nm=p['sggnm']
    m=re.match(r'^(.+?시)(.+구)$',nm)
    if m and p['sido']!='11': nm=m.group(1)   # 일반구 → 시
    p['sgg2']=nm
    p['key']=p['sido']+'|'+nm
    f['properties']={k:p[k] for k in ('sido','sidonm','sgg2','key')}
json.dump(d,open('dong.json','w'),ensure_ascii=False)
