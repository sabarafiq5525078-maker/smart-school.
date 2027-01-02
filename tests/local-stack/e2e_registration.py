import json, re, sys, time, urllib.request
from playwright.sync_api import sync_playwright, expect
from PIL import Image
BASE='http://127.0.0.1:3000'; GW='http://127.0.0.1:54321'
Image.new('RGB',(240,240),(37,99,235)).save('/tmp/logo.png'); Image.new('RGB',(200,260),(212,175,55)).save('/tmp/kid.png'); open('/tmp/notimg.txt','w').write('hello')
res=[]
def ok(name, cond, detail=''): res.append((name, bool(cond), detail)); print(('PASS ' if cond else 'FAIL ')+name+('' if cond else '   <-- '+str(detail)), flush=True)
def get(path): return json.loads(urllib.request.urlopen(GW+path, timeout=5).read())

with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':1366,'height':900}); pg=ctx.new_page()
    errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' and 'favicon' not in m.text and '404' not in m.text and 'status of 400' not in m.text and 'status of 401' not in m.text else None)

    # ---------- STEP 1: Register Your School ----------
    pg.goto(BASE+'/register'); pg.wait_for_selector('#school_name')
    pg.screenshot(path='/tmp/shots/01_register.png', full_page=True)
    pg.click('button:has-text("Register Your School")')
    ok('S1 empty submit shows field errors', pg.locator('[role=alert]').count()>=6, pg.locator('[role=alert]').count())
    pg.fill('#school_name','Al-Noor Grammar School'); pg.fill('#principal_name','Mr. Tariq Mehmood'); pg.fill('#email','office@alnoor.test'); pg.fill('#phone','0300-1234567')
    pg.fill('#city','Mardan'); pg.fill('#address','Main Bazar Road, Mardan, KPK'); pg.fill('#username','Alnoor-School')
    pg.wait_for_selector('text=Available', timeout=5000); ok('S1 live username availability = Available', True)
    pg.fill('input[type=password] >> nth=0','Strong#Pass2026'); pg.fill('#confirm','Strong#Pass2026')
    pg.set_input_files('#logo','/tmp/notimg.txt'); ok('S1 non-image logo rejected in browser', pg.locator('text=PNG, JPG or WebP').count()>=1)
    pg.set_input_files('#logo','/tmp/logo.png')
    pg.click('button:has-text("Register Your School")'); pg.wait_for_selector('text=School registered!', timeout=15000)
    ok('S1 school registered (success screen)', True); txt=pg.inner_text('body'); m=re.search(r'SS-[A-Z0-9]+',txt); code=m.group(0) if m else ''
    ok('S1 school code generated', bool(code), txt[:200]); ok('S1 shows verify-email message', 'verification link' in txt)
    pg.screenshot(path='/tmp/shots/02_registered.png', full_page=True)
    ok('S1 verification mail queued', any(x['to']=='office@alnoor.test' for x in get('/_test/mails')))

    # duplicates (second attempt, same email / username / school+address)
    pg.goto(BASE+'/register'); pg.wait_for_selector('#school_name')
    pg.fill('#school_name','AL-NOOR grammar school'); pg.fill('#principal_name','Other'); pg.fill('#email','OFFICE@alnoor.test'); pg.fill('#phone','0300-7654321')
    pg.fill('#address','main bazar road, mardan, kpk'); pg.fill('#username','alnoor-school'); pg.fill('input[type=password] >> nth=0','Strong#Pass2026'); pg.fill('#confirm','Strong#Pass2026'); pg.set_input_files('#logo','/tmp/logo.png')
    pg.wait_for_selector('text=Taken', timeout=5000); ok('S1 live username shows Taken', True)
    pg.click('button:has-text("Register Your School")'); time.sleep(1.5)
    body=pg.inner_text('body'); ok('S1 duplicate school blocked with message', 'already' in body.lower(), body[-300:])

    # ---------- verify e-mail + LOGIN ----------
    urllib.request.urlopen(GW+'/_test/confirm?email=office@alnoor.test', timeout=5).read()
    def login(email, pw, via_username=False):
        pg.goto(BASE+'/login'); pg.wait_for_selector('text=Al-Noor Grammar School'); pg.click('text=Al-Noor Grammar School'); pg.wait_for_selector('input[type=password]')
        pg.fill('input:not([type=password])[required]', email); pg.fill('input[type=password]', pw); pg.click('button:has-text("Login")')
    login('office@alnoor.test','wrong-password'); pg.wait_for_selector('[role=alert]', timeout=8000); ok('LOGIN wrong password rejected', True)
    login('alnoor-school','Strong#Pass2026'); pg.wait_for_url('**/dashboard**', timeout=15000); ok('LOGIN with School Username + password works', True)
    pg.wait_for_url('**/dashboard/registration', timeout=15000); ok('New school is taken to the registration hub', True)
    pg.wait_for_selector('text=Register Your Students'); time.sleep(1.2)
    t=pg.inner_text('body'); tl=t.lower(); ok('HUB shows 33% / step 1 completed, step 2 next', '33% complete' in tl and 'completed' in tl and 'next step' in tl, t[-400:])
    ok('HUB step 3 is locked', pg.locator('button:has-text("Register Your Students")[disabled]').count()==1)
    pg.screenshot(path='/tmp/shots/03_hub_empty.png', full_page=True)

    # ---------- STEP 2: classes ----------
    pg.click('a:has-text("Register Your Class")'); pg.wait_for_selector('#cls-name')
    def add_class(name, sec, teacher, year=None, cap='2'):
        pg.fill('#cls-name', name)
        if sec: pg.click(f'button[aria-pressed]:text-is("{sec}")')
        pg.fill('#cls-teacher', teacher); pg.fill('#cls-cap', cap); pg.click('button:has-text("Register class")')
    pg.click('button:has-text("Register class")'); ok('S2 empty class form shows errors', pg.locator('[role=alert]').count()>=3)
    add_class('Class 1','A','Mrs. Fatima Khan'); pg.wait_for_selector('[role=status]:has-text("Class 1 – Section A registered")', timeout=8000); ok('S2 Class 1 / A registered', True)
    ok('S2 next free section preselected (B)', pg.locator('button[aria-pressed=true]:text-is("B")').count()==1)
    pg.fill('#cls-teacher','Mr. Imran Ali'); pg.click('button:has-text("Register class")'); pg.wait_for_selector('[role=status]:has-text("Section B")', timeout=8000); ok('S2 Class 1 / B registered (multiple sections)', True)
    add_class('Class 2','A','Ms. Sana Gul','', '30'); pg.wait_for_selector('[role=status]:has-text("Class 2")', timeout=8000); ok('S2 Class 2 / A registered', True)
    pg.wait_for_selector('table >> text=Class 1 – Section B'); rows=pg.locator('table tbody tr').count(); ok('S2 list shows 3 classes linked to this school', rows==3, rows)
    pg.screenshot(path='/tmp/shots/04_class.png', full_page=True)
    # duplicate: same class + section typed in a different case through the free-text section box
    pg.fill('#cls-name','class 1'); pg.fill('input[aria-label="Other section"]','a'); pg.fill('#cls-teacher','X'); pg.click('button:has-text("Register class")')
    pg.wait_for_selector('text=already registered', timeout=8000); ok('S2 duplicate class (different case) blocked with message', True)
    ok('S2 list still shows 3 classes', pg.locator('table tbody tr').count()==3)

    # ---------- STEP 3: students ----------
    pg.goto(BASE+'/dashboard/registration/students'); pg.wait_for_selector('#sel-class')
    ok('S3 form hidden until class + section chosen', pg.locator('#full_name').count()==0)
    ok('S3 school shown locked', pg.locator('text=Al-Noor Grammar School').count()>=1)
    pg.select_option('#sel-class','Class 1'); pg.select_option('#sel-section', index=1); pg.wait_for_selector('#full_name'); ok('S3 form opens after school > class > section', True)
    pg.click('button:has-text("Register Student")'); ok('S3 empty form shows errors', pg.locator('[role=alert]').count()>=6)
    def fill_student(name, father, adm, email='parent@mail.test'):
        pg.fill('#full_name',name); pg.fill('#father_name',father); pg.set_input_files('#photo','/tmp/kid.png'); pg.fill('#dob','2016-05-10'); pg.click('button[role=radio]:text-is("Male")')
        pg.fill('#admission_no',adm); pg.fill('#parent_contact','0311-2223334'); pg.fill('#parent_email',email); pg.fill('#address','House 5, Street 2, Mardan'); pg.fill('#previous_school','City School')
    fill_student('Ahmed Raza','Raza Khan','ADM-001'); pg.screenshot(path='/tmp/shots/05_student_form.png', full_page=True)
    pg.click('button:has-text("Register Student")'); pg.wait_for_selector('text=is registered', timeout=12000); ok('S3 student 1 registered', True)
    ok('S3 shows student ID', re.search(r'STU-\d{4}-\d+', pg.inner_text('body')) is not None, pg.inner_text('body')[:400])
    pg.screenshot(path='/tmp/shots/06_student_saved.png', full_page=True)
    fill_student('Bilal Nawaz','Nawaz Ali','adm-001'); pg.click('button:has-text("Register Student")'); pg.wait_for_selector('text=already used by Ahmed Raza', timeout=8000); ok('S3 duplicate admission number blocked (case-insensitive)', True)
    pg.fill('#admission_no','ADM-002'); pg.fill('#full_name','Sana Malik'); pg.click('button[role=radio]:text-is("Female")'); pg.click('button:has-text("Register Student")'); pg.wait_for_selector('text=Sana Malik is registered', timeout=12000); ok('S3 student 2 registered', True)
    pg.wait_for_selector('button:has-text("Register Student")[disabled]', timeout=8000); t=pg.inner_text('body')
    ok('S3 capacity enforced: class shows full + submit disabled', 'is full' in t.lower(), t[-300:])
    # other section of the same class (B) still accepts students
    pg.select_option('#sel-section', index=2); pg.wait_for_selector('button:has-text("Register Student"):not([disabled])'); fill_student('Third Child','Dad','ADM-003'); pg.click('button:has-text("Register Student")')
    pg.wait_for_selector('text=Third Child is registered', timeout=12000); ok('S3 student saved into the other section (Class 1 - B)', True)

    # ---------- DB truth check (service role view) ----------
    import subprocess
    def sql(q): return subprocess.run(['su','postgres','-c',f"psql -d smartschool -tAc \"{q}\""],capture_output=True,text=True).stdout.strip()
    ok('DB: 1 school with principal+username', sql("select principal_name||'/'||username from schools")=='Mr. Tariq Mehmood/alnoor-school', sql("select principal_name||'/'||username from schools"))
    ok('DB: school logo saved', sql("select logo_path is not null from schools")=='t')
    ok('DB: 3 classes all in that school', sql("select count(*) from classes where school_id=(select id from schools)")=='3')
    ok('DB: 3 students with class link + parent email + photo', sql("select count(*) from students s join classes c on c.id=s.class_id where s.school_id=c.school_id and s.parent_email is not null and s.photo_path is not null")=='3', sql("select count(*), count(photo_path) from students"))
    ok('DB: class fields saved (teacher/year/capacity)', sql("select count(*) from classes where class_teacher_name is not null and academic_year is not null and capacity is not null")=='3')

    # hub after data
    pg.goto(BASE+'/dashboard/registration'); pg.wait_for_selector('text=Your classes'); time.sleep(1.4)
    t=pg.inner_text('body'); ok('HUB 100% after all three steps', '100% complete' in t, t[:300])
    pg.screenshot(path='/tmp/shots/07_hub_done.png', full_page=True)
    pg.goto(BASE+'/dashboard'); time.sleep(2); pg.screenshot(path='/tmp/shots/08_dashboard.png', full_page=True)
    ok('no JS errors during flow', not errs, errs[:3])
    b.close()
bad=[r for r in res if not r[1]]; print(f'\n{len(res)-len(bad)} passed, {len(bad)} failed')
