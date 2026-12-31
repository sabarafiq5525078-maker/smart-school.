import time, json
from playwright.sync_api import sync_playwright
BASE='http://127.0.0.1:3000'
sizes={'mobile320':(320,640),'mobile390':(390,844),'tablet768':(768,1024),'laptop1280':(1280,800),'desktop1920':(1920,1080)}
pages=[('register','/register',False),('login','/login',False),('hub','/dashboard/registration',True),('class','/dashboard/registration/class',True),('students','/dashboard/registration/students',True),('dashboard','/dashboard',True),('exams','/dashboard/exams',True),('examres','/dashboard/exam-results',True),('settings','/dashboard/settings',True)]
bad=[]
with sync_playwright() as p:
    b=p.chromium.launch()
    for sname,(w,h) in sizes.items():
        ctx=b.new_context(viewport={'width':w,'height':h}); pg=ctx.new_page()
        pg.goto(BASE+'/login'); pg.wait_for_selector('text=Al-Noor Grammar School'); pg.click('text=Al-Noor Grammar School'); pg.wait_for_selector('input[type=password]')
        pg.fill('input:not([type=password])[required]','alnoor-school'); pg.fill('input[type=password]','Strong#Pass2026'); pg.click('button:has-text("Login")'); pg.wait_for_url('**/dashboard**', timeout=20000); time.sleep(2)
        for name,path,auth in pages:
            if not auth:
                ctx2=b.new_context(viewport={'width':w,'height':h}); q=ctx2.new_page(); q.goto(BASE+path); time.sleep(1.5)
            else:
                q=pg; q.goto(BASE+path); time.sleep(2.2)
            if name=='students':
                try: q.select_option('#sel-class','Class 1'); q.select_option('#sel-section',index=2); q.wait_for_selector('#full_name'); time.sleep(.6)
                except Exception as e: print('students select issue', e)
            ov=q.evaluate("document.documentElement.scrollWidth - window.innerWidth")
            # any element wider than viewport and not inside a scroll container?
            wide=q.evaluate("""()=>{const W=window.innerWidth;const out=[];document.querySelectorAll('body *').forEach(e=>{const r=e.getBoundingClientRect();if(r.width>0&&r.right>W+1){let p=e.parentElement,scroll=false;while(p){const s=getComputedStyle(p);if(/(auto|scroll)/.test(s.overflowX)){scroll=true;break}p=p.parentElement}if(!scroll&&getComputedStyle(e).position!=='fixed')out.push(e.tagName+'.'+String(e.className).slice(0,40))}});return out.slice(0,3)}""")
            flag = ov>1
            print(f"{sname:12} {name:10} overflowX={ov:>4} {'FAIL' if flag else 'ok'} {wide if flag else ''}", flush=True)
            if flag: bad.append((sname,name,ov,wide))
            if name in ('hub','students','register') and sname in ('mobile390','tablet768'): q.screenshot(path=f'/tmp/shots/r_{sname}_{name}.png', full_page=False)
        ctx.close()
    b.close()
print('overflow failures:', len(bad))
