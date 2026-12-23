/* BLASY QUEST — daily chemistry + intelligence competition */
(function(){
  "use strict";
  const state={data:null,loading:false,error:"",busy:false};
  const $=s=>document.querySelector(s);
  const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const client=()=>window.ABCloud?.client;
  async function load(){
    if(typeof demoMode!=="undefined"&&demoMode)return;
    const c=client();
    if(!c||typeof userRole==="undefined"||userRole!=="student")return;
    state.loading=true;state.error="";
    try{
      const {data,error}=await c.rpc("get_blasy_quest_today");
      if(error)throw error;
      state.data=data||null;
      if(!state.data)throw Error("لم يتم تجهيز مغامرة اليوم بعد.");
    }catch(e){state.error=e?.message||"تعذر تحميل المسابقة";console.warn("BLASY QUEST load failed",e)}
    finally{state.loading=false;if(typeof render==="function"&&!dirty)render()}
  }
  function leaderboardHtml(){
    const rows=state.data?.leaderboard||[];
    if(!rows.length)return '<div class="s" style="padding:8px 0">لسه مفيش نتائج اليوم. كن أول بطل يسجل اسمه!</div>';
    return '<div class="list">'+rows.map((r,i)=>'<div class="row" style="padding:9px 11px"><div class="av">'+(i===0?'🥇':i===1?'🥈':i===2?'🥉':String(i+1))+'</div><div class="grow"><div class="t">'+esc(r.name||"طالب")+'</div><div class="s">المركز '+(i+1)+'</div></div><b class="mono">'+Number(r.score||0)+' / '+Number(r.max_score||100)+'</b></div>').join("")+'</div>';
  }
  function section(){
    const d=state.data,attempt=d?.attempt;
    const count=d?.questions?.length||5;
    return '<section class="card" style="border:1px solid #c69b42;background:linear-gradient(145deg,var(--surface),var(--warn-soft));padding:15px">'+
      '<div style="display:flex;align-items:center;gap:12px"><div style="width:48px;height:48px;flex:none;border-radius:15px;background:linear-gradient(145deg,#102c3b,#17646a);color:#fff;display:grid;place-items:center;font-size:25px">🧠</div><div class="grow"><div class="t" style="font-size:18px">BLASY QUEST · مغامرة العقل</div><div class="s">كيمياء + ذكاء · تحدٍ جديد كل يوم</div></div><span class="chip '+(attempt?'ok':'warn')+'">'+(attempt?'تم الحل':'تحدي اليوم')+'</span></div>'+
      '<div class="two" style="margin:13px 0"><div class="stat"><b>'+count+'</b><span>أسئلة اليوم</span></div><div class="stat"><b>'+(attempt?Number(attempt.score):'100')+'</b><span>'+(attempt?'نقاطك اليوم':'أقصى نقاط')+'</span></div></div>'+
      (state.loading?'<div class="s">جاري تجهيز مغامرتك…</div>':state.error?'<div class="s" style="color:var(--bad)">'+esc(state.error)+'</div>':'')+
      '<button class="btn" style="width:100%" data-act="blasyQuestOpen">'+(attempt?'عرض نتيجتك':'ابدأ مغامرة اليوم')+'</button>'+
      '<div class="sec" style="margin-top:17px"><h3>🏆 أعلى سكور اليوم</h3><span class="chip">أفضل 10</span></div>'+
      leaderboardHtml()+
      '<div class="s" style="margin-top:8px">النتائج المعروضة هي الاسم والسكور فقط، بدون إجابات أو تفاصيل المحاولات.</div></section>';
  }
  function open(){
    const d=state.data;
    if(!d?.questions?.length){openSheet('<h2>BLASY QUEST</h2><div class="card s">'+esc(state.error||"مغامرة اليوم غير متاحة حاليًا.")+'</div><button class="btn" data-act="blasyQuestRefresh">إعادة المحاولة</button>');return}
    if(d.attempt){
      openSheet('<div style="text-align:center;padding:12px 0"><div style="font-size:42px">🏆</div><h2>نتيجتك في مغامرة اليوم</h2><div style="font-size:36px;font-weight:900;color:var(--accent)">'+Number(d.attempt.score)+' / '+Number(d.attempt.max_score)+'</div><p class="s">تم تسجيل نتيجتك. تقدر تتابع ترتيبك في لوحة المتصدرين.</p></div><button class="btn" data-act="close">إغلاق</button>');
      return;
    }
    const html='<div class="sec"><h2>🧠 BLASY QUEST</h2><span class="chip warn">مغامرة اليوم</span></div><p class="s">جاوب على أسئلة الكيمياء والذكاء. عندك محاولة واحدة يوميًا، والنتيجة بتظهر في لوحة المتصدرين.</p>'+
      d.questions.map((q,i)=>'<div class="card" style="margin:10px 0"><div class="s">'+(q.category==="chemistry"?'🧪 كيمياء':'🧩 ذكاء')+' · السؤال '+(i+1)+' · '+Number(q.points||10)+' نقاط</div><div class="t" style="margin:8px 0 12px;line-height:1.8">'+esc(q.prompt)+'</div><div class="list">'+(q.options||[]).map(o=>'<label class="row" style="cursor:pointer"><input type="radio" name="blasyq_'+q.id+'" value="'+esc(o.id)+'" style="accent-color:var(--accent);width:18px;height:18px;flex:none"><span class="grow">'+esc(o.text)+'</span></label>').join("")+'</div></div>').join("")+
      '<div class="acts"><button class="btn" style="flex:1" data-act="blasyQuestSubmit">تسليم الإجابات وحساب السكور</button><button class="btn line" data-act="close">إلغاء</button></div>';
    openSheet(html);
  }
  async function submit(){
    if(typeof demoMode!=="undefined"&&demoMode)return toast("مغامرة بلاسي التنافسية غير متاحة في الحساب الاستعراضي");
    if(state.busy)return;
    const d=state.data,c=client();if(!d?.questions?.length||!c)return;
    const answers={};
    for(const q of d.questions){
      const picked=document.querySelector('input[name="blasyq_'+q.id+'"]:checked');
      if(!picked){toast("جاوب على كل الأسئلة قبل التسليم");return}
      answers[String(q.id)]=picked.value;
    }
    state.busy=true;
    const b=document.querySelector('[data-act="blasyQuestSubmit"]');if(b){b.disabled=true;b.textContent="جاري حساب النتيجة…"}
    try{
      const {data,error}=await c.rpc("submit_blasy_quest",{p_answers:answers});
      if(error)throw error;
      await load();
      const score=Number(data?.score??state.data?.attempt?.score??0),max=Number(data?.max_score??state.data?.attempt?.max_score??100);
      openSheet('<div style="text-align:center;padding:12px 0"><div style="font-size:44px">🎉</div><h2>'+(data?.already_submitted?'نتيجتك المسجلة':'أحسنت! خلصت المغامرة')+'</h2><div style="font-size:38px;font-weight:900;color:var(--accent)">'+score+' / '+max+'</div><p class="s">تم تسجيل نتيجتك في لوحة المتصدرين. ارجع تابع ترتيبك بين أبطال الأكاديمية!</p></div><button class="btn" data-act="close">عرض لوحة المتصدرين</button>');
    }catch(e){toast(e?.message?.includes("duplicate")?"تم تسجيل محاولتك بالفعل":("تعذر تسليم الإجابات: "+(e?.message||"حاول مرة أخرى")));console.error("BLASY QUEST submit failed",e)}
    finally{state.busy=false}
  }
  document.addEventListener("click",e=>{
    const b=e.target.closest("[data-act]");if(!b)return;
    if(b.dataset.act==="blasyQuestOpen"){e.preventDefault();open()}
    if(b.dataset.act==="blasyQuestSubmit"){e.preventDefault();submit()}
    if(b.dataset.act==="blasyQuestRefresh"){e.preventDefault();load().then(open)}
  });
  window.blasyQuestSection=section;
  window.blasyQuestLoad=load;
  window.addEventListener("ab-student-ready",()=>load());
  window.addEventListener("focus",()=>{if(typeof userRole!=="undefined"&&userRole==="student"&&!(typeof demoMode!=="undefined"&&demoMode))load()});
  setInterval(()=>{if(typeof userRole!=="undefined"&&userRole==="student"&&!(typeof demoMode!=="undefined"&&demoMode)&&document.visibilityState==="visible")load()},60000);
  if(typeof userRole!=="undefined"&&userRole==="student"&&!(typeof demoMode!=="undefined"&&demoMode))load();
})();
