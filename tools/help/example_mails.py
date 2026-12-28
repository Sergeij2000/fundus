import os, shutil, time, email.utils
from email.message import EmailMessage
B='/tmp/nc/mail/anna'; shutil.rmtree('/tmp/nc/mail',ignore_errors=True)
for f in ('','.Sent','.Trash','.Junk'):
    for s in ('cur','new','tmp'): os.makedirs(f'{B}/{f}/{s}'.replace('//','/'))
now=time.time()
def m(i,h,fr,sub,txt,html=None,att=None,seen=True,box='',to='anna@example.com'):
    e=EmailMessage(); e['From']=fr; e['To']=to; e['Subject']=sub; e['Date']=email.utils.formatdate(now-h*3600,localtime=True); e['Message-ID']=f'<m{i}@example.com>'; e.set_content(txt)
    if html: e.add_alternative(html,subtype='html')
    if att: e.add_attachment(open(att,'rb').read(),maintype='application',subtype='pdf',filename=os.path.basename(att))
    p=f'{B}/{box}/cur/{int(now-h*3600)}.{i}.host:2,{"S" if seen else ""}'.replace('//','/'); open(p,'wb').write(e.as_bytes()); os.utime(p,(now-h*3600,)*2)
D='/tmp/nc/files/Dokumente/'
H=lambda t,b,c: f'<html><body style="margin:0;background:#f3f4f6;font-family:Arial"><table width="600" align="center" style="background:#fff;margin:20px auto"><tr><td style="background:{c};color:#fff;padding:22px 28px;font-size:22px">{t}</td></tr><tr><td style="padding:24px 28px;font-size:15px;line-height:1.6;color:#333">{b}</td></tr></table></body></html>'
m(1,2,'Buchladen am Markt <bestellung@buchladen.example>','Ihre Bestellung ist unterwegs','Guten Tag Anna Beispiel,\n\nIhre Bestellung 88213 ist unterwegs.\n\n1 x Wanderführer Harz    14,90 EUR\n\nIhr Buchladen am Markt',H('Buchladen am Markt','Guten Tag Anna Beispiel,<br><br>Ihre Bestellung <b>88213</b> ist unterwegs.<br><br><table width="100%" style="border-top:1px solid #ddd;border-bottom:1px solid #ddd"><tr><td style="padding:10px 0">1 × Wanderführer Harz</td><td align="right">14,90 EUR</td></tr></table><br>Voraussichtliche Lieferung: Mittwoch<br><br>Ihr Buchladen am Markt','#7a4b2a'),seen=False)
m(2,6,'Elektro Muster GmbH <rechnung@elektro-muster.example>','Ihre Rechnung 2026-1187','Guten Tag,\n\nim Anhang finden Sie die Rechnung zu Ihrer Waschmaschine WM 700.\n\nMit freundlichen Grüßen\nElektro Muster GmbH',att=D+'Rechnung Elektro Muster.pdf')
m(3,9,'Jonas Weber <jonas@example.org>','Wanderung am Samstag','Hallo Anna,\n\nbleibt es bei 9 Uhr am Bahnhof? Ich bringe Tee mit.\n\nViele Grüße\nJonas',seen=False)
m(4,31,'Stadtwerke Musterstadt <service@stadtwerke.example>','Zählerstand bitte ablesen','Guten Tag Frau Beispiel,\n\nbitte lesen Sie bis zum 31.12.2026 Ihren Stromzähler ab.\n\nIhre Stadtwerke Musterstadt',seen=False)
m(5,55,'Hausverwaltung Muster <info@hv-muster.example>','Termin Heizungswartung','Sehr geehrte Mieterinnen und Mieter,\n\ndie Heizungswartung findet am 14.01.2027 zwischen 8 und 12 Uhr statt.\n\nHausverwaltung Muster')
m(6,80,'Gewinnzentrale <gewinn@spam.example>','SIE HABEN GEWONNEN!!!','Klicken Sie sofort hier und sichern Sie sich Ihren Gewinn.',seen=False)
m(7,120,'Musterbank eG <kundenservice@musterbank.example>','Ihr Kontoauszug ist da','Guten Tag,\n\nIhr neuer Kontoauszug liegt im Online-Banking bereit.\n\nIhre Musterbank')
m(8,8,'Anna Beispiel <anna@example.com>','Re: Wanderung am Samstag','Hallo Jonas,\n\nja, 9 Uhr, Gleis 2. Ich freue mich!\n\nAnna',box='.Sent',to='jonas@example.org')
open(B+'/subscriptions','w').write('Sent\nTrash\nJunk\n')
