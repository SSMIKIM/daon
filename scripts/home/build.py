"""
메인 홈페이지(Claude에서 만든 시안)를 실제 사이트용으로 바꿔 app/home-html.ts 로 만들어요.
  python3 scripts/home/build.py
- 시안 원본: scripts/home/source.html  (사진·3D 파일은 public/home/ 에 있음)
- 바뀌는 것: 흰색 테마 고정, 미리보기 도구 숨김, 사진 경로(/home/...), 봉제 공장 링크(/factory),
  제품 정보는 Supabase(관리자 페이지 /msg 에서 고치는 데이터)에서 불러오기
"""
import json, re, pathlib
root = pathlib.Path(__file__).resolve().parents[2]
s = (root / "scripts/home/source.html").read_text(encoding="utf-8")

def rep(a, b, count=None):
    global s
    if a not in s:
        raise SystemExit(f"못 찾음: {a[:60]}")
    s = s.replace(a, b) if count is None else s.replace(a, b, count)

# 1) 흰색 테마 고정
rep('<html lang="ko">', '<html lang="ko" data-theme="light">')
s = re.sub(r'<meta name="claude:search"[^>]*>\n?', '', s)
# 2) 미리보기 도구(모바일·태블릿·웹 버튼) 숨김
rep('</style>\n</head>', '.pv{display:none!important}\n</style>\n<meta name="description" content="자동 재봉기, 자동 재단기, 자동화 시스템 전문 다온쏘잉시스템">\n<link rel="icon" href="/home/logo.png">\n</head>', 1)
# 3) 파일 경로를 /home/ 아래로
s = s.replace('src="logo.png"', 'src="/home/logo.png"').replace('src="logo-t.png"', 'src="/home/logo-t.png"')
s = s.replace('src="viewer3d.js"', 'src="/home/viewer3d.js"')
s = s.replace('src="img/', 'src="/home/img/').replace('"img/prod/', '"/home/img/prod/').replace('`img/', '`/home/img/').replace("'img/", "'/home/img/")
# 사진 주소: 실제 사이트에서는 Supabase·홈페이지의 https 주소도 허용
OLD_SAFE = r"""const safeImg=u=>typeof u==='string'&&/^[\w\-./]+\.(jpe?g|png|webp)$/i.test(u)&&!u.includes('..')?u:'';"""
NEW_SAFE = r"""const safeImg=u=>typeof u==='string'&&(/^https:\/\/[\w.-]+\/[^\s"'<>]+$/i.test(u)||/^[\w\-./]+\.(jpe?g|png|webp)$/i.test(u))&&!u.includes('..')?u:'';"""
rep(OLD_SAFE, NEW_SAFE)
# 4) 봉제 공장은 실제 페이지로
s = s.replace('href="#factory"', 'href="/factory"')
# 5) 제품 정보: Supabase에서 불러오기 (Claude 시안 전용 저장소 대신)
start = s.index('/* ================= 데이터베이스 연결 ================= */')
end = s.index('})();', start) + len('})();')
s = s[:start] + '''/* ================= 제품 정보: Supabase에서 불러오기 ================= */
(async()=>{
  try{
    const U='https://dqqubjjpasucjacloftr.supabase.co',K='sb_publishable_C-8TtZDflHrevptsQsb5pQ_2D-WpRyk';
    const r=await fetch(U+'/rest/v1/products?select=*&order=sort_order.asc,id.asc',{headers:{apikey:K,Authorization:'Bearer '+K},cache:'no-store'});
    if(!r.ok)throw new Error('HTTP '+r.status);
    const rows=await r.json();
    if(rows.length){
      PRODUCTS=rows.map(p=>({cat1:p.cat1,cat2:p.cat2||'',name:p.name,model:p.model||'',img:p.img||'',desc:p.description||'',link:p.link||'',youtube:p.youtube||'',specs:p.specs||[],details:p.details||[],dims:p.dims||'',sheet:p.sheet||[],name_en:p.name_en||'',highlights:p.highlights||[],gallery:p.gallery||[],dimfig:p.dimfig||{},yt_title:p.yt_title||'',yt_text:p.yt_text||'',qna:p.qna||[],preparing:p.preparing!==false}));
      renderCards();$('pNote').textContent='';
      if(/^#product-\\d+$/.test(location.hash))route();
    }
  }catch(e){console.warn('제품 정보를 불러오지 못해 기본 목록을 보여줘요',e)}
})();''' + s[end:]

# 6) 흰색 바탕으로 (시안의 검은 구역: 회사소개, 제품 정보, 제품 상세, 스크롤바)
WHITE = """<style id="white-theme">
body{background:#fff}
.about{background:#fff;color:#1d1d1f}
.slide p{color:#6e6e73}
.slide .intro{color:#3a3a3c}
.intro em{color:var(--blue)}
.segbox.dk.hk{--sb:#eceef2}
.prod{background:#f5f6f8;color:#1d1d1f}
.prod .sh p{color:#6e6e73}
.segbox.dk{--sb:#e6e8ee}
.segbox.dk .sa{color:#1d1d1f}
.seg.dk .ind{background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.12)}
.seg.dk button{color:#6e6e73}
.seg.dk button[aria-selected=true],.seg.dk button[aria-current=true]{color:#1d1d1f}
.pc{box-shadow:none}
/* 마우스를 올리면 오른쪽 아래로만 살짝 그림자 */
.pc:hover{box-shadow:6px 8px 14px -6px rgba(0,0,0,.22)}
.prod .ov,.about .ov{background:rgba(255,255,255,.85);color:#1d1d1f;box-shadow:0 2px 10px rgba(0,0,0,.12)}
@media (hover:hover){.about .hov .ov:hover,.prod .hov .ov:hover{background:#fff}}
#product{background:#fff;color:#1d1d1f}
.pd-back,.pd-model{color:var(--blue)}
.pd-cp{background:#eceef2;color:#1d1d1f}
.pd-cp:hover{background:#e0e3ea}
.pd-desc{color:#55555a}
.pd-img{background:#f5f6f8}
.pd-yt{background:#f0f1f4;border-color:#e3e5ea}
.pd-ytfb{color:#6e6e73}
.pd-ytfb a{color:var(--blue)}
.device{scrollbar-color:#c4c7ce #f0f1f4}
.device::-webkit-scrollbar-track,.device::-webkit-scrollbar-corner{background:#f0f1f4}
.device::-webkit-scrollbar-thumb{background:#c4c7ce;border-color:#f0f1f4}
</style>
"""
rep('</body>', WHITE + '</body>')

out = root / "app/home-html.ts"
out.write_text("// 자동 생성 파일 — scripts/home/build.py 로 만들어요. 직접 고치지 마세요.\nexport const HOME_HTML = " + json.dumps(s, ensure_ascii=False) + "\n", encoding="utf-8")
print("ok", len(s))
