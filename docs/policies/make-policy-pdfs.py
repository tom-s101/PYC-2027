# Rebuilds the four policy PDFs in public/. Terms and Refund come from terms-and-refund.html,
# Code of Conduct and Data Privacy from the other two HTML files here. Needs reportlab, fonttools, poppler and the Inter fonts.
import re,html,subprocess,sys
from html.parser import HTMLParser
from fontTools.ttLib import TTFont as FT,newTable
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import BaseDocTemplate,PageTemplate,Frame,Paragraph,Spacer,Table,TableStyle,KeepTogether
from reportlab.lib.styles import ParagraphStyle as PS
from reportlab.lib.colors import HexColor as C
def conv(src,dst):
    f=FT(src); gs=f.getGlyphSet(); order=f.getGlyphOrder(); g={}
    for n in order:
        p=TTGlyphPen(gs); gs[n].draw(Cu2QuPen(p,1.0,reverse_direction=True)); g[n]=p.glyph()
    f['loca']=newTable('loca'); t=f['glyf']=newTable('glyf'); t.glyphOrder=order; t.glyphs=g
    for n in order:
        gl=t[n]; gl.recalcBounds(t); f['hmtx'][n]=(f['hmtx'][n][0],getattr(gl,'xMin',0))
    m=f['maxp']; m.tableVersion=0x00010000
    for k in 'maxZones maxTwilightPoints maxStorage maxFunctionDefs maxInstructionDefs maxStackElements maxSizeOfInstructions maxComponentElements maxPoints maxContours maxCompositePoints maxCompositeContours maxComponentDepth'.split(): setattr(m,k,1 if k=='maxZones' else 0)
    po=f['post']; po.formatType=2.0; po.extraNames=[]; po.mapping={}
    for k in ('CFF ','VORG','GPOS','GSUB','GDEF'): 
        if k in f: del f[k]
    f.sfntVersion='\000\001\000\000'; f.save(dst)
import os; HERE=os.path.dirname(os.path.abspath(__file__)); R=HERE+'/../../public/'; os.chdir(__import__('tempfile').mkdtemp())
D='/usr/share/fonts/opentype/inter/'
for n,s in (('R','Inter-Regular'),('S','Inter-SemiBold'),('B','InterDisplay-Bold')): conv(D+s+'.otf',s+'.ttf'); pdfmetrics.registerFont(TTFont(n,s+'.ttf'))
W,H=396,612
INK,DIM,GOLD=C('#1d1d1f'),C('#6e6e73'),C('#946414')
body=PS('b',fontName='R',fontSize=12,leading=18,textColor=INK,spaceAfter=9)
h3=PS('h',fontName='S',fontSize=13.5,leading=18,textColor=GOLD,spaceBefore=10,spaceAfter=5,keepWithNext=1)
li=PS('l',parent=body,bulletFontName='R',bulletFontSize=12,leftIndent=20,bulletIndent=2,spaceAfter=6); note=PS('n',parent=body,fontSize=11,leading=16.5,textColor=C('#3a3a3c'),spaceAfter=0)
class P(HTMLParser):
    def __init__(s): super().__init__(); s.out=[]; s.buf=None; s.kind=None; s.n=None; s.skip=0; s.text=[]
    def start(s,k): s.flush(); s.kind=k; s.buf=''
    def flush(s):
        if s.buf and s.buf.strip():
            t=re.sub(r'\s+',' ',s.buf).strip(); b=None
            if s.kind=='li':
                b='\u2022'
                if s.n is not None: b=str(s.n)+'.'; s.n+=1
            s.out.append((s.kind,t,b))
        s.buf=None
    def handle_starttag(s,t,a):
        a=dict(a)
        if t=='div' and 'Prompt' in a.get('id','') or t=='button' or t=='h2': s.skip=1; s.flush()
        elif t in('p','h3','li'): s.start(t)
        elif t=='div' and a.get('class')=='note': s.start('note')
        elif t=='ol': s.n=int(a.get('start',1))
        elif t=='ul': s.n=None
        elif t=='strong' and s.buf is not None: s.buf+='<font name="S">'
        elif t=='br' and s.buf is not None: s.buf+='<br/>'
    def handle_endtag(s,t):
        if s.skip: 
            if t in('div','button','h2'): s.skip=0
            return
        if t=='strong' and s.buf is not None: s.buf+='</font>'
        elif t in('p','h3','li','div'): s.flush()
    def handle_data(s,d):
        if s.skip: return
        if s.buf is not None: s.buf+=html.escape(d,quote=False)
        if d.strip(): s.text.append(d)
def modal(src,mid):
    t=open(src,encoding='utf-8').read(); a=t.index('id="%s"'%mid); a=t.index('<h2>',a); e=t.rindex('</div>') if 'terms-and-refund' not in src else t.index('class="policy-modal-overlay"',a); 
    e=e if 'terms-and-refund' not in src else t.rfind('<',0,e); return re.search('<h2>(.*?)</h2>',t[a:]).group(1),t[a:e]
norm=lambda s:re.sub(r'[\s\u2022]+','',s)
def make(src,mid,out):
    title,frag=modal(src,mid); title=html.unescape(title); frag=frag.replace('&#8595; Scroll down to continue &#8595;','')
    p=P(); p.feed(frag); p.flush()
    st=[Paragraph(html.escape(title,quote=False),PS('t',fontName='B',fontSize=25,leading=30,textColor=INK,spaceAfter=4)),Paragraph('June 2\u20136, 2027 \u00b7 Davao, Mindanao \u00b7 Venue to be announced',PS('d',fontName='R',fontSize=10,leading=14,textColor=DIM,spaceAfter=14))]
    for k,t,b in p.out:
        if k=='note':
            tb=Table([[Paragraph(t,note)]],colWidths=[W-72]); tb.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,-1),C('#f5f5f7')),('LINEBEFORE',(0,0),(0,-1),3,C('#d4a556')),('LEFTPADDING',(0,0),(-1,-1),12),('RIGHTPADDING',(0,0),(-1,-1),10),('TOPPADDING',(0,0),(-1,-1),9),('BOTTOMPADDING',(0,0),(-1,-1),10)])); st+=[Spacer(1,3),tb,Spacer(1,9)]
        else: st.append(Paragraph(t,{'p':body,'h3':h3,'li':li}[k],bulletText=b))
    def page(c,d):
        first=d.page==1
        if first:
            c.setFillColor(C('#000000')); c.rect(0,H-84,W,84,stroke=0,fill=1); c.drawImage(R+'img/pyc-logo.png',36,H-66,width=104,height=48,mask='auto')
            c.setFillColor(C('#d4a556')); c.setFont('S',11); c.drawRightString(W-36,H-46,'PYC 2027')
        c.setFillColor(DIM); c.setFont('R',8.5); c.drawString(36,24,'Philippine Youth for Christ'); c.drawRightString(W-36,24,'Page %d'%d.page)
    from reportlab.platypus import NextPageTemplate
    doc=BaseDocTemplate(R+out,pagesize=(W,H),title='PYC 2027 '+title,author='Philippine Youth for Christ',subject=title)
    doc.addPageTemplates([PageTemplate('f',[Frame(36,44,W-72,H-84-44-16,0,0,0,0)],onPage=page,autoNextPageTemplate='n'),PageTemplate('n',[Frame(36,44,W-72,H-44-36,0,0,0,0)],onPage=page)])
    doc.build(st)
    txt=subprocess.run(['pdftotext','-raw',R+out,'-'],capture_output=True,text=True).stdout
    txt=re.sub(r'Philippine Youth for Christ\s+Page \d+|Page \d+','',txt); src_t=norm(''.join(p.text)); pdf_t=norm(re.sub(r'(?m)^\d\.\s(?=You|For|The org)(?!Your)','',txt)); i=0
    miss=[t for t in p.text if norm(t) not in pdf_t]
    print(out,'pieces',len(p.text),'missing',miss)
make(HERE+'/terms-and-refund.html','termsModal','terms-of-service.pdf'); make(HERE+'/terms-and-refund.html','refundModal','refund-policy.pdf')
make(HERE+'/code-of-conduct.html','conductModal','code-of-conduct.pdf'); make(HERE+'/data-privacy.html','privacyModal','data-privacy.pdf')
