import re,html,json,subprocess,datetime,pathlib,time
from zoneinfo import ZoneInfo

def result_update(previous,games):
    def scores(rows):
        return {str(g['id']):(g['g'],g['b']) for g in rows}
    if scores(previous['games'])!=scores(games):
        return datetime.datetime.now(ZoneInfo('America/Los_Angeles')).strftime('%m/%d')
    return previous.get('resultsUpdated')

file=pathlib.Path('season.js')
old=json.loads(file.read_text().split('=',1)[1].rstrip(';\n'))
def get(page,query='Filter=345376'):
    url='https://secure.sportability.com/spx/Leagues/'+page+'.asp?LgID=51133&'+query
    return subprocess.check_output(['curl','-fsSL','--max-time','35','--retry','2',url]).decode('cp1252','replace')
def clean(s):
    return ' '.join(html.unescape(re.sub('<[^>]*>','',s)).split())
def rows(s):
    for row in re.split(r'<tr\b',s,flags=re.I)[1:]:
        yield [clean(c) for c in re.findall(r'<td\b[^>]*>(.*?)</td>',row,re.I|re.S)]
def key(s):return re.sub('[^a-z]','',s.lower())
def name(s):return ' '.join(s.split(', ')[::-1])
def schedule(s):
    ids=re.findall(r'Game.asp\?LgID=\d+&GID=(\d+)',s,re.I)
    games=[r for r in rows(s) if len(r)>=5 and 'Seattle Prep' in r[2]]
    assert len(ids)==len(games)==len(set(ids)) and len(ids)>=14
    for gid,r in zip(ids,games):
        d=datetime.datetime.strptime(r[0].split()[-1],'%m/%d/%Y')
        assert d.year==2027
        txt=r[2].replace("O'Dea","O’Dea")
        kind='Nonleague' if '(NL)' in txt else 'Playoffs' if '(Pla)' in txt else 'Exhibition' if '(Exh)' in txt else 'League'
        a,b=re.sub(r'^\(\w+\) ','',txt).split(' at ',1)
        away=a.startswith('Seattle Prep')
        us,them=(a,b) if away else (b,a)
        final=re.match(r'Seattle Prep (\d+)',us)
        if final:
            opp=re.match(r'(.+?) (\d+)\b',them)
            them=opp[1]
        g=dict(d=d.strftime('%b %-d'),o=('at ' if away else '')+them,id=gid,t=kind,v=r[4])
        if final:
            g.update(g=int(final[1]),b=int(opp[2]),z={},tag='OT' if 'Overtime' in txt else 'Forfeit' if 'Forfeit' in txt else '')
        else:g['time']=re.sub('([ap])$',lambda m:' '+m[1].upper()+'M',r[1]) or 'TBD'
        yield g
def roster(s):
    hist=json.JSONDecoder().raw_decode(pathlib.Path('index.html').read_text().split('const db=',1)[1])[0]
    prev={key(p[1]):p for p in hist['2026'][0]}
    players={}
    for r in rows(s):
        if len(r)<7 or not r[1] or r[1]=='Player':continue
        _,n,_,cl,num,pos,notes=r[:7]
        n=name(n)
        k=key(n)
        assert k and k not in players
        year={'Senior':2027,'Junior':2028,'Sophomore':2029,'Freshman':2030}.get(cl.split(',')[0])
        last=prev.get(k)
        uid=last[5] if last and year and year==last[3] else k+'-'+str(year or 'unknown2027')
        players[k]=[num or '—',n,pos or '—',year,{},uid]
    order=[key(p[1]) for p in old['players']]
    assert all(k in players for k in order)
    return [players[k] for k in dict.fromkeys(order+list(players))]
def box(s,g,P):
    a=list(rows(s))
    assert any(r and r[0]=='Result' for r in a)
    ids={key(p[1]):i for i,p in enumerate(P)}
    i=g['i']
    for label,cols in [('Players','G A GB'),('Goalies','Saves Shots Min')]:
        at=next((j for j,r in enumerate(a) if r and r[0]=='Seattle Prep '+label),None)
        if at is None:continue
        for r in a[at+1:]:
            if not r or not r[0]:continue
            data=dict(zip(a[at],r))
            if 'Totals:' in r[0] or 'GP' not in data or r[0].endswith((' Players',' Goalies')):break
            if data['GP']!='1':continue
            j=ids[key(name(r[0]))]
            vals=[int(data[k] or 0) for k in cols.split()]
            if label=='Players':P[j][4][i]=vals
            else:
                g['z'][j]=vals
                P[j][4].setdefault(i,[0,0,0])
    g['missing']=not any(i in p[4] for p in P)
    g['diff']=sum(p[4].get(i,[0])[0] for p in P)-g['g']
def main():
    games=list(schedule(get('schedule')))
    G=[g for g in games if 'g' in g]
    P=roster(get('Rosters')) if G else []
    standings=[]
    try:
        for r in rows(get('Standings')):
            if r==['Region 3: Metro PV']:standings=['start']
            elif standings:
                if len(r)!=10:break
                standings.append([r[0] if r[2] else '—',r[1],r[3].split()[0],r[4] if r[2] else '—'])
    except (subprocess.CalledProcessError,IndexError):
        standings=[]
    standings=standings[1:]
    if not any(r[1]=='Seattle Prep' for r in standings):standings=old.get('standings',[])
    assert [g['id'] for g in G[:len(old['games'])]]==[g['id'] for g in old['games']]
    for i,g in enumerate(G):
        g['i']=i
        time.sleep(.5)
        box(get('Game','GID='+g['id']),g,P)
        if i<len(old['games']):
            assert not g['missing'] or old['games'][i]['missing']
            assert old['games'][i]['z']=={} or g['z']
    out=dict(standings=standings,players=P,games=G,next=[g for g in games if 'time' in g])
    updated=result_update(old,G)
    if updated:out['resultsUpdated']=updated
    assert not re.search('[<>]',json.dumps(out))
    file.write_text('window.varsity='+json.dumps(out,ensure_ascii=False)+';\n')
if __name__=='__main__':main()
