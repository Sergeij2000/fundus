import os, shutil, random, math, subprocess, datetime, numpy as np
from PIL import TiffImagePlugin, Image, ImageDraw, ImageFilter, ImageFont
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
F='/tmp/nc/files'
def d(p): os.makedirs(F+'/'+p,exist_ok=True); return F+'/'+p+'/'
FB='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'; FN='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
# ---- papers
def pdf(path, blocks, title=None, pages=1):
    c=canvas.Canvas(path,pagesize=A4)
    if title: c.setTitle(title)
    for pg in range(pages):
        y=780
        for size,txt in (blocks if pg==0 else blocks[pg] if isinstance(blocks,dict) else blocks):
            c.setFont('Helvetica-Bold' if size>11 else 'Helvetica',size); c.drawString(70,y,txt); y-=size+9
            if txt=='-': pass
        c.showPage()
    c.save()
D=d('Dokumente')
me=(11,'Anna Beispiel, Musterweg 5, 12345 Musterstadt')
pdf(D+'Rechnung Stadtwerke 2026.pdf',[(16,'Stadtwerke Musterstadt GmbH'),(11,'Am Kraftwerk 2, 12345 Musterstadt'),(11,''),me,(11,''),(14,'Rechnung Strom 2026'),(11,'Rechnungsnummer: 260815-4471'),(11,'Datum: 15.08.2026'),(11,'Zählernummer: 1EMH0012345678'),(11,''),(11,'Verbrauch 2.150 kWh             688,00 EUR'),(11,'Grundpreis                       120,00 EUR'),(12,'Gesamtbetrag                     808,00 EUR'),(11,'Der Betrag wird am 01.09.2026 von Ihrem Konto abgebucht.')])
pdf(D+'Rechnung Dachdecker Neumann.pdf',[(16,'Dachdecker Neumann GmbH'),(11,'Handwerkerhof 7, 12345 Musterstadt'),(11,''),me,(11,''),(14,'Rechnung'),(11,'Rechnungsnummer: 2026-0318'),(11,'Datum: 02.10.2026'),(11,''),(11,'Dachrinne erneuern, 12 m         640,00 EUR'),(11,'Arbeitszeit 4 Stunden            220,00 EUR'),(12,'Gesamtbetrag                     860,00 EUR')])
pdf(D+'Angebot Dachdecker Neumann.pdf',[(16,'Dachdecker Neumann GmbH'),(11,'Handwerkerhof 7, 12345 Musterstadt'),(11,''),me,(11,''),(14,'Angebot'),(11,'Angebotsnummer: A-2026-0291'),(11,'Datum: 10.09.2026'),(11,''),(11,'Dachrinne erneuern, 12 m         640,00 EUR'),(11,'Arbeitszeit etwa 4 Stunden       220,00 EUR')])
K=d('Auto')
pdf(K+'Rechnung Autohaus Inspektion.pdf',[(16,'Autohaus Beispiel GmbH'),(11,'Ringstraße 40, 12345 Musterstadt'),(11,''),me,(11,''),(14,'Rechnung Inspektion'),(11,'Rechnungsnummer: 77120'),(11,'Datum: 20.05.2026'),(11,'Kennzeichen: B-MU 1234   Kilometerstand 48.200'),(11,''),(11,'Inspektion mit Ölwechsel         312,40 EUR'),(12,'Gesamtbetrag                     312,40 EUR')])
pdf(K+'Kfz-Versicherung 2026.pdf',[(16,'Muster Versicherung AG'),(11,''),me,(11,''),(14,'Versicherungsschein Kfz-Versicherung'),(11,'Versicherungsnummer: KF 8820 1177'),(11,'Kennzeichen: B-MU 1234'),(11,'Beginn: 01.01.2026'),(11,'Haftpflicht und Teilkasko, Jahresbeitrag 412,00 EUR')])
pdf(K+'TÜV-Bericht.pdf',[(16,'Prüfstelle Musterstadt'),(14,'Hauptuntersuchung'),(11,'Fahrzeug: Kennzeichen B-MU 1234'),(11,'Datum: 03.06.2026'),(11,'Ergebnis: ohne festgestellte Mängel'),(11,'Nächste Hauptuntersuchung: 06/2028')])
# a longer manual with several pages
H=d('Handbücher'); c=canvas.Canvas(H+'Bedienungsanleitung WM 700.pdf',pagesize=A4); c.setTitle('Bedienungsanleitung Waschmaschine WM 700')
ch=[('Bedienungsanleitung Waschmaschine WM 700',['Lesen Sie diese Anleitung vor dem ersten Gebrauch.','Bewahren Sie die Anleitung auf.']),('Aufstellen und Anschließen',['Transportsicherung entfernen.','Wasserhahn öffnen, Schlauch auf Dichtheit prüfen.','Die Maschine mit den Füßen waagerecht ausrichten.']),('Waschen',['Wäsche einfüllen und Tür schließen.','Waschmittel in das linke Fach geben.','Programm wählen und Start drücken.']),('Reinigen',['Das Flusensieb alle drei Monate reinigen.','Vorher den Netzstecker ziehen.','Restwasser in eine flache Schale ablaufen lassen.','Sieb unter Wasser ausspülen und wieder einsetzen.']),('Fehler beheben',['E18: Flusensieb reinigen, Ablaufschlauch prüfen.','E23: Wasserhahn schließen, Kundendienst rufen.'])]
for i,(h,ls) in enumerate(ch):
    c.setFont('Helvetica-Bold',20); c.drawString(70,770,h); c.setFont('Helvetica',12); y=730
    for l in ls: c.drawString(70,y,l); y-=22
    c.setStrokeColorRGB(.4,.5,.6); c.setFillColorRGB(.92,.94,.96); c.rect(190,330,200,240,fill=1); c.setFillColorRGB(1,1,1); c.circle(290,440,70,fill=1); c.setFillColorRGB(.75,.83,.9); c.circle(290,440,54,fill=1); c.setFillColorRGB(1,1,1); c.rect(200,530,70,28,fill=1); c.circle(350,544,10,fill=1); c.setFillColorRGB(0,0,0)
    c.setFont('Helvetica',10); c.drawString(290,40,str(i+1)); c.showPage()
c.save()
# ---- office
import docx, openpyxl
x=docx.Document(); x.add_heading('Kündigung Fitnessstudio',1); x.add_paragraph('Anna Beispiel, Musterweg 5, 12345 Musterstadt'); x.add_paragraph('Sehr geehrte Damen und Herren, hiermit kündige ich meinen Vertrag zum nächstmöglichen Termin.'); x.save(D+'Kündigung Fitnessstudio.docx')
w=openpyxl.Workbook(); s=w.active; s.append(['Monat','Strom','Wasser']); [s.append([m,a,b]) for m,a,b in [('Januar',190,11),('Februar',175,10),('März',168,10)]]; w.save(D+'Zählerstände.xlsx')
# ---- scans: pictures only
def scan(name, lines, rot=0):
    im=Image.new('L',(1654,2339),248); dr=ImageDraw.Draw(im); y=200
    for size,t in lines: dr.text((180,y),t,font=ImageFont.truetype(FB if size>40 else FN,size),fill=30); y+=int(size*1.9)
    a=np.asarray(im).astype(float)+np.random.default_rng(3).normal(0,5,(2339,1654)); im=Image.fromarray(a.clip(0,255).astype('uint8')).rotate(.4,fillcolor=246); im.save(d('Scans')+name,resolution=200)
scan('Scan_0001.pdf',[(56,'Heizung Kluge GmbH'),(34,'Kesselweg 3, 12345 Musterstadt'),(34,''),(34,'Anna Beispiel, Musterweg 5, 12345 Musterstadt'),(34,''),(48,'Rechnung'),(34,'Rechnungsnummer: 2026-5502'),(34,'Datum: 11.11.2026'),(34,''),(34,'Wartung der Gasheizung    145,00 EUR'),(34,'Gesamtbetrag              145,00 EUR')])
scan('Scan_0002.pdf',[(56,'Stadtbibliothek Musterstadt'),(34,'Am Markt 1'),(34,''),(48,'Benutzerausweis'),(34,'Anna Beispiel'),(34,'Gültig bis 31.12.2027'),(34,'Die Ausleihe von Büchern ist kostenlos.')])
# ---- photos
def ridge(n,base,amp,seed,rough=.55):
    r=np.random.default_rng(seed); p=np.zeros(n); f=2; a=amp
    while f<n/6 and a>.6:
        xs=np.linspace(0,1,f+1); p+=np.interp(np.linspace(0,1,n),xs,r.uniform(-a,a,f+1)); f*=2; a*=rough
    return base+p
def land(name, sky, hills, seed, sun=None, water=None, when='2026:10:04 16:22:10', gps=None):
    W,H=2400,1600; t=np.linspace(0,1,H)[:,None,None]; top,bot=np.array(sky[0]),np.array(sky[1]); a=(top*(1-t)+bot*t)*np.ones((H,W,1)); yy,xx=np.mgrid[0:H,0:W]
    if sun:
        sx,sy,sr=sun; dist=np.hypot(xx-sx,yy-sy); g=np.exp(-(dist/(sr*4.5))**2)[...,None]; a=a*(1-.6*g)+np.array([255,232,190])*.6*g; a[dist<sr]=(255,244,214)
    k=len(hills)
    for i,(b,am,col) in enumerate(hills):
        r=ridge(W,b,am,seed+i); m=yy>r[None,:]; sh=np.clip((yy-r[None,:])/500,0,1)[...,None]; c=np.array(col)*(1-.35*sh)+np.random.default_rng(seed+i).normal(0,3,(H,W,1)); a=np.where(m[...,None],c,a)
    if water:
        wy=water; m=yy>wy; src=np.clip((2*wy-yy+ (np.sin(yy/7.)*4)).astype(int),0,H-1); refl=a[src,np.clip((xx+np.sin(yy/5.)*5).astype(int),0,W-1)]; a=np.where(m[...,None],refl*.72+np.array([20,50,75])*.28,a)
    im=Image.fromarray(a.clip(0,255).astype('uint8')).filter(ImageFilter.GaussianBlur(.8)); ex=Image.Exif(); ex[271]='Musterkamera'; ex[272]='M 100'; ex[306]=when
    e=ex.get_ifd(0x8769); e[36867]=when; R=TiffImagePlugin.IFDRational; e[33434]=R(1,250); e[33437]=R(56,10); e[34855]=200; e[37386]=R(35,1)
    if gps:
        def dm(v): v=abs(v); a1=int(v); b1=int((v-a1)*60); return (a1,b1,round((v-a1-b1/60)*3600,2))
        g=ex.get_ifd(0x8825); g[1]='N'; g[2]=dm(gps[0]); g[3]='E'; g[4]=dm(gps[1])
    im.save(d('Fotos')+name,quality=88,exif=ex)
land('Bergsee.jpg',([88,150,205],[205,226,236]),[(620,150,[150,170,190]),(800,120,[92,122,132]),(930,70,[48,88,72])],11,(1700,360,60),1020,'2026:08:14 10:12:33',(47.5895,12.9890))
land('Abendrot.jpg',([62,52,104],[250,150,88]),[(900,110,[120,70,96]),(1060,90,[72,42,70]),(1240,60,[34,24,44])],27,(1150,820,80),None,'2026:09:20 19:02:51',(51.7986,10.6157))
land('Herbstwald.jpg',([150,180,200],[232,224,204]),[(700,120,[176,142,96]),(900,110,[186,104,44]),(1130,90,[128,72,30]),(1360,50,[74,52,28])],41,None,None,'2026:10:18 14:31:08',(51.8415,10.7866))
land('Küste.jpg',([70,140,200],[214,232,238]),[(1000,14,[60,110,140]),(1230,40,[214,190,144])],63,(520,330,55),None,'2026:07:05 12:45:20',(54.4387,12.5650))
land('Winterberge.jpg',([96,140,190],[226,234,242]),[(560,220,[214,224,236]),(860,130,[176,194,214]),(1160,70,[236,240,246])],85,None,None,'2026:01:24 11:20:00',(47.4210,10.9850))
for o in ('See.jpg','Abend.jpg','Wald.jpg'):
    if os.path.exists(F+'/Fotos/'+o): os.remove(F+'/Fotos/'+o)
shutil.copy(F+'/Fotos/Bergsee.jpg',F+'/Fotos/IMG_20261010_00_002.insp')
# ---- a video from a photo, moving
subprocess.run(['ffmpeg','-y','-loglevel','error','-loop','1','-i',F+'/Fotos/Küste.jpg','-vf',"zoompan=z='1+0.001*on':d=200:s=1280x720:fps=25",'-t','8','-c:v','libx264','-pix_fmt','yuv420p',F+'/Videos/Ausflug ans Meer.mp4'],check=True)
if os.path.exists(F+'/Videos/Ausflug.mp4'): os.remove(F+'/Videos/Ausflug.mp4')
# ---- music: invented artists, plain tones
def cover(p,kind,c1,c2,title,artist):
    im=Image.new('RGB',(800,800),c1); dr=ImageDraw.Draw(im)
    if kind==0:
        for i in range(9): x0=40+i*84; h=random.Random(i).randint(160,430); dr.rectangle([x0,560-h,x0+70,560],fill=c2); [dr.rectangle([x0+12+j*28,590-h+k*46,x0+26+j*28,612-h+k*46],fill=c1) for j in range(2) for k in range(max(1,h//46-1))]
        dr.rectangle([0,560,800,600],fill=(240,214,150))
    elif kind==1:
        dr.ellipse([470,110,650,290],fill=(250,240,214)); dr.polygon([(260,540),(400,150),(400,540)],fill=c2); dr.polygon([(420,540),(420,240),(560,540)],fill=(250,240,214)); dr.polygon([(200,560),(600,560),(540,620),(260,620)],fill=(60,40,34))
    else:
        for i in range(10): dr.line([(400,330),(-200+i*160,800)],fill=c2,width=10)
        dr.ellipse([250,150,550,450],fill=(252,206,120)); dr.rectangle([0,330,800,342],fill=c2)
    dr.rectangle([0,640,800,800],fill=(20,22,28)); dr.text((36,660),title,font=ImageFont.truetype(FB,46),fill='white'); dr.text((36,728),artist,font=ImageFont.truetype(FN,32),fill=(210,210,210)); im.save(p,quality=90)
al=[('Die Nachtlichter','Stadt am Fluss',2021,0,(28,40,74),(82,110,170),['Erste Straßenbahn','Brücken im Regen','Leuchtreklame','Letzter Zug']),('Elbsegler Trio','Windstille',2019,1,(44,120,140),(220,110,70),['Ablegen','Windstille','Möwen','Heimathafen']),('Klara Morgen','Frühe Züge',2024,2,(170,70,60),(110,40,44),['Bahnsteig 9','Kaffee im Pappbecher','Frühe Züge','Ankunft'])]
for n,(ar,ab,yr,k,c1,c2,ts) in enumerate(al):
    p=d(f'Musik/{ar}/{ab}'); cv=f'/tmp/nc/gen/c{n}.jpg'; cover(cv,k,c1,c2,ab,ar)
    for i,t in enumerate(ts):
        subprocess.run(['ffmpeg','-y','-loglevel','error','-f','lavfi','-i',f'sine=frequency={220+40*i+15*n}:duration={150+17*i+9*n}','-i',cv,'-map','0','-map','1','-c:a','libmp3lame','-b:a','64k','-c:v','copy','-id3v2_version','3','-metadata',f'title={t}','-metadata',f'artist={ar}','-metadata',f'album={ab}','-metadata',f'date={yr}','-metadata',f'track={i+1}/4','-disposition:v','attached_pic',p+f'{i+1:02d} {t}.mp3'],check=True)
# ---- notes, code, private
N=d('Notizen')
open(N+'Wanderung im Herbst.md','w').write('---\ntags: [Wandern, Harz]\n---\n# Wanderung im Herbst\n\nTreffpunkt **9 Uhr** am Bahnhof, Gleis 2.\n\n## Mitnehmen\n\n- [x] Karte\n- [ ] Regenjacke\n- [ ] Brote und Tee\n\n## Strecke\n\n| Abschnitt | Länge |\n|---|---|\n| Bahnhof – Aussichtsturm | 6 km |\n| Turm – Waldgaststätte | 4 km |\n| Gaststätte – Bahnhof | 5 km |\n\n> Bei Regen treffen wir uns im Museum.\n')
open(N+'Einkauf.md','w').write('# Einkauf\n\n- Brot\n- Käse\n- Olivenöl\n')
open(d('Programme')+'temperatur.py','w').write('"""Rechnet Fahrenheit in Celsius um."""\n\n\ndef celsius(fahrenheit: float) -> float:\n    return round((fahrenheit - 32) * 5 / 9, 1)\n\n\nif __name__ == "__main__":\n    for f in (32, 68, 100):\n        print(f"{f} °F = {celsius(f)} °C")\n')
pdf(d('Privat')+'Tagebuch 2026.pdf',[(16,'Tagebuch 2026'),(11,'Nur für mich.')],'Tagebuch 2026')
# spread the dates
import glob
now=datetime.datetime(2026,12,22,8,0).timestamp(); fs=sorted(f for f in glob.glob(F+'/**',recursive=True) if os.path.isfile(f)); r=random.Random(5)
for f in fs: os.utime(f,(0,now-86400*r.randint(3,300)))
for f,h in (('Dokumente/Rechnung Elektro Muster.pdf',5),('Notizen/Wanderung im Herbst.md',9),('Fotos/Bergsee.jpg',26),('Dokumente/Rechnung Dachdecker Neumann.pdf',30),('Auto/Rechnung Autohaus Inspektion.pdf',50),('Scans/Scan_0001.pdf',52)): os.utime(F+'/'+f,(0,now-3600*h))
import pypdf
for f in glob.glob(F+'/**/*.pdf',recursive=True):
    st=os.stat(f); w=pypdf.PdfWriter(clone_from=f); t=(pypdf.PdfReader(f).metadata or {}).get('/Title','') ; w.metadata=None
    if t and 'untitled' not in t: w.add_metadata({'/Title':t})
    w.write(f); os.utime(f,(0,st.st_mtime))
for p,ds,_ in os.walk(F,topdown=False): os.utime(p,(0,now-86400*330))
