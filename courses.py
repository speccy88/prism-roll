import json,re,math
from shapely.geometry import Polygon,Point
from shapely.ops import unary_union
from shapely.affinity import affine_transform
d=json.load(open('dist/tracks.json'))
def coords(r):return [[round(x,3),round(y,3)] for x,y in list(r.coords)[:-1]]
out=[]
def save(start,tiles,goals):
 polys=[p for p,t in tiles]
 surface=unary_union(polys).buffer(1.9,join_style=2,mitre_limit=1.6).buffer(-1.85,join_style=2,mitre_limit=1.6).simplify(.35)
 parts=list(getattr(surface,'geoms',[surface]))
 p=next(a for a in parts if a.buffer(1).covers(Point(start)))
 print(len(out)+1,len(tiles),round(p.area/surface.area,4),[round(p.distance(Point(g)),2) for g in goals])
 assert all(p.distance(Point(g))<1 for g in goals)
 out.append(dict(start=start,goals=goals,tiles=[dict(poly=coords(q.exterior),**{k:t[k] for k in ['b','p','s','xy'] if k in t}) for q,t in tiles],rings=[coords(p.exterior)]+[coords(r) for r in p.interiors if Polygon(r).area>50]))
def modern(m):
 path=[]
 for (x,z),(u,v) in zip(m['pts'],m['pts'][1:]):
  while (x,z)!=(u,v):
   path.append((x,z));x+=(u>x)-(u<x);z+=(v>z)-(v<z)
 path.append((u,v));tiles=[]
 def project(x,z):return [60*(x-z),30*(x+z)+33*(max(0,min(1,x-.5))+max(0,min(1,z+1.5)))]
 for x,z in path:
  p=Polygon([project(x+i,z+j) for i,j in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]])
  t={}
  if x==1:t['s']='R'
  elif z==-1:t['s']='L'
  if len(out)>=14 and not t and len(tiles)>1 and len(tiles)<len(path)-2 and len(tiles)%7==3:
   t={'b':-1 if len(tiles)%2 else 1,'xy':project(x,z)}
  tiles.append((p,t))
 save(project(*path[0]),tiles,[project(*path[-1])])
for n,l in enumerate(d['levels']):
 tiles=[];goals=[]
 for t in l['tiles']:
  i,ms=t['paths'][0]
  if t.get('g'):goals.append([t['xy'][0]+1.2,t['xy'][1]+10.6]);continue
  s=d['shapes'][str(i)][0].split('M')[-1]
  vals=list(map(float,re.findall(r'-?[0-9]+(?:[.][0-9]+)?',s)))
  p=Polygon(list(zip(vals[::2],vals[1::2]))).buffer(0).simplify(.6)
  for a,b,c,e,x,y in reversed(ms):p=affine_transform(p,[a,c,b,e,x,y])
  tiles.append((p,t))
 save(l['start'],tiles,goals)
 if n<6:modern(json.load(open('modern.json'))[n])
for points in [
 [(0,0),(0,-3),(4,-3),(4,0),(7,0),(7,-6),(2,-6)],
 [(0,0),(-3,0),(-3,-5),(2,-5),(2,-2),(5,-2),(5,-7),(0,-7)],
 [(0,0),(3,0),(3,3),(6,3),(6,-3),(1,-3),(1,-6),(8,-6)],
 [(0,0),(0,4),(4,4),(4,-2),(-3,-2),(-3,-5),(7,-5),(7,1)],
 [(0,0),(-4,0),(-4,-6),(3,-6),(3,-3),(-1,-3),(-1,3),(6,3),(6,-5)],
 [(0,0),(0,-4),(4,-4),(4,0),(8,0),(8,-8),(-4,-8),(-4,4),(5,4)]
]: modern({'pts':points})
json.dump(out,open('dist/courses.json','w'),separators=(',',':'))
