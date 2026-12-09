const $=s=>document.querySelector(s);
const icon=name=>'<i aria-hidden="true" data-icon="'+name+'"></i>';
const escapeHTML=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const apps={exam:['Web試験','recruit.madorica.local/exam'],chat:['メッセージ','talk.local/group/friends'],search:['検索','search.local'],mail:['メール','mail.local/inbox'],final:['大謎','recruit.madorica.local/final']};
const state={active:'exam',phase:'intro',answers:[],messages:[['ユイ','試験、今日だったよね？ わからない問題があったら聞いて！'],['レン','問題番号でもキーワードでも大丈夫だよ。']],draft:'',query:'',searched:null,company:false,mail:false,read:false,letter:false};
const historyList=['exam'];let position=0;
const scrollPositions={};
const page=$('#page'),viewport=$('#viewport'),dialog=$('#call');
function label(id){return icon(id==='final'?'house':id)+apps[id][0]+(id==='mail'&&state.mail&&!state.read?'<b class="badge">1</b>':'');}
function nav(){
  $('#dock').innerHTML=Object.keys(apps).map(id=>'<button class="dockbtn '+(state.active===id?'active':'')+'" aria-current="'+(state.active===id?'page':'false')+'" data-tab="'+id+'">'+label(id)+'</button>').join('');
  $('#shortcuts').innerHTML=Object.keys(apps).filter(id=>id!=='final').map(id=>'<button class="shortcut" data-tab="'+id+'">'+icon(id)+apps[id][0]+'</button>').join('');
}
function mast(){return '<div class="mast"><div class="brand">'+icon('house')+'マドリカ不動産</div><small>RECRUITMENT PORTAL</small></div>';}
function exam(){
 if(state.phase==='intro')return mast()+'<div class="home"><section class="hero"><div><span class="micro">RECRUITMENT EXAM</span><h1>Web採用試験</h1><p>マドリカ不動産の採用試験へようこそ。<br>受験案内を確認し、試験を開始してください。</p></div><canvas class="illustration" aria-label="ピンクの瓦屋根と縞模様のひさしがあるマドリカ不動産の店舗" role="img"></canvas></section><section class="guide"><div class="guide-title">'+icon('paper')+'受験案内</div><div class="guide-body"><p>企業理解や働き方に関する問題にお答えください。<br>各問の選択肢から1つずつ選び、すべての回答を送信してください。</p><div class="facts"><span>'+icon('exam')+'<em>出題数</em><b>全5問</b></span><span>'+icon('clock')+'<em>制限時間</em><b>なし</b></span><span>'+icon('paper')+'<em>回答形式</em><b>選択式</b></span></div></div></section><div class="cta-row"><button class="primary" data-action="start">試験を開始する<span>→</span></button></div></div>';
 if(state.phase==='exam')return mast()+'<div class="inner"><small class="micro">RECRUITMENT EXAM</small><h2>Web採用試験</h2><p class="muted" id="progress"></p><form id="examform">'+game.questions.map(([q,options],i)=>'<fieldset class="question"><legend>問 '+(i+1)+'</legend><p>'+q+'</p>'+options.map((v,j)=>'<label class="option"><input type="radio" required name="q'+i+'" data-question="'+i+'" value="'+j+'" '+(state.answers[i]===j?'checked':'')+'><b>'+String.fromCharCode(65+j)+'</b>'+v+'</label>').join('')+'</fieldset>').join('')+'<button class="primary">回答を送信する →</button></form></div>';
 return mast()+'<div class="inner"><small class="micro">RECRUITMENT EXAM</small><h2>回答を受け付けました</h2><p>受験結果をメールでお送りしました。</p><button class="primary" data-tab="mail">メールを確認する →</button></div>';
}
function chat(){return '<section class="chatwrap"><div class="apphead chathead">'+icon('chat')+'友だちグループ <small>（3人）</small></div><div class="messages" role="log">'+state.messages.map(([who,msg])=>'<div class="msg '+(who==='あなた'?'mine':'')+'"><b>'+who+'</b><p>'+escapeHTML(msg)+'</p></div>').join('')+'</div><form class="compose" id="chatform"><input id="chatinput" aria-label="友だちへの質問" placeholder="友だちに質問する…" value="'+escapeHTML(state.draft)+'" required><button class="primary">送信</button></form></section>';}
function search(){
 if(state.company)return mast()+'<div class="inner"><canvas class="illustration company" role="img" aria-label="マドリカ不動産の店舗"></canvas><small class="micro">COMPANY PROFILE</small><h2>会社案内</h2><p class="letter">物件探しからオバケ退治まで。<br>マドリカ不動産は、魔法のある暮らしをお手伝いします。</p><h3>企業理念</h3><p class="letter">企業とは、従業員個人の生活および人生そのもの。社員一人ひとりが経営方針と事業の執行に責任を負います。</p><button class="plain" data-action="results">← 検索結果へ</button></div>';
 const match=state.searched?.normalize('NFKC').replace(/\s/g,'').includes('マドリカ不動産');
 return '<div class="searchbox"><h2>'+icon('search')+' Web Search</h2><form id="searchform" class="searchform"><input id="searchinput" aria-label="検索キーワード" placeholder="キーワードを入力" value="'+escapeHTML(state.query)+'" required><button class="primary">検索</button></form>'+(state.searched===null?'':match?'<p class="muted">検索結果　1件</p><button class="result" data-action="company"><small>www.madorica.local</small><strong>マドリカ不動産｜公式ホームページ</strong>会社案内・企業理念をご紹介します。</button>':'<p class="muted">一致するページはありません。「マドリカ不動産」で検索してみましょう。</p>')+'</div>';
}
function mail(){return '<div class="apphead">'+icon('mail')+' Madorica Mail</div><div class="inner">'+(state.letter?'<button class="plain" data-action="inbox">← 受信トレイ</button><h2>採用試験 合格のお知らせ</h2><small>差出人　マドリカ不動産 採用担当</small><p class="letter">おめでとうございます。全5問正解、高得点での合格です。<br>社長から直接メッセージがございます。そのままお待ちください。</p>':'<h2>受信トレイ</h2>'+(state.mail?'<button class="mailrow" data-action="letter"><small>'+(!state.read?'● 未読　':'')+'マドリカ不動産 採用担当</small><strong>採用試験 合格のお知らせ</strong>おめでとうございます。全5問正解、高得点での合格です。</button>':'<p class="muted">受信したメールはありません。</p>'))+'</div>';}
function progress(){if($('#progress'))$('#progress').textContent='回答済み '+state.answers.filter(Number.isInteger).length+' / '+game.questions.length;}
function render(){
 nav();$('#url').textContent='https://'+(state.active==='search'&&state.company?'www.madorica.local/company':apps[state.active][1]);
 finalPuzzle.unmount();
 if(state.active==='final')finalPuzzle.mount(page);
 else page.innerHTML=({exam,chat,search,mail})[state.active]();
 document.querySelectorAll('[data-icon]').forEach(drawIcon);
 document.querySelectorAll('.illustration').forEach(drawOffice);
 $('#back').disabled=position===0;$('#forward').disabled=position===historyList.length-1;
 progress();viewport.scrollTop=scrollPositions[state.active]||0;
 if($('.messages'))$('.messages').scrollTop=$('.messages').scrollHeight;
}
function route(key,record=true){
 scrollPositions[state.active]=viewport.scrollTop;
 if(record&&historyList[position]!==key){historyList.splice(position+1);historyList.push(key);position++;}
 state.active=key==='company'?'search':key; if(state.active==='search')state.company=key==='company';
 render();
}
$('#back').onclick=()=>{if(position>0)route(historyList[--position],false);};
$('#forward').onclick=()=>{if(position<historyList.length-1)route(historyList[++position],false);};
document.addEventListener('input',e=>{
 if(e.target.id==='chatinput')state.draft=e.target.value;
 if(e.target.id==='searchinput')state.query=e.target.value;
 if(e.target.matches('[data-question]')){state.answers[Number(e.target.dataset.question)]=Number(e.target.value);progress();}
});
document.addEventListener('click',e=>{
 const btn=e.target.closest('button');if(!btn)return;
 if(btn.dataset.tab){const id=btn.dataset.tab;route(id==='search'&&state.company?'company':id);return;}
 switch(btn.dataset.action){
 case 'start':state.phase='exam';scrollPositions.exam=0;render();break;
 case 'company':route('company');break;
 case 'results':route('search');break;
 case 'letter':state.letter=true;state.read=true;render();break;
 case 'inbox':state.letter=false;render();break;
 case 'answer':answerCall();break;
 case 'finish':dialog.close();break;
 }
});
document.addEventListener('submit',e=>{
 e.preventDefault();
 if(e.target.id==='examform'&&state.phase==='exam'&&state.answers.filter(Number.isInteger).length===game.questions.length){
   state.phase='submitted';state.mail=true;scrollPositions.exam=0;render();$('#notice').textContent='採用担当からメールが届きました。';setTimeout(incomingCall,game.callDelay);
 }else if(e.target.id==='searchform'&&state.query.trim()){state.searched=state.query.trim();render();}
 else if(e.target.id==='chatform'&&state.draft.trim()){
   const message=state.draft.trim(),hint=game.hints.find(([pattern])=>pattern.test(message.normalize('NFKC')));
   state.messages.push(['あなた',message]);state.draft='';render();$('#chatinput').focus();
   setTimeout(()=>{state.messages.push(hint?hint.slice(1):['レン','何問目で困ってる？ 「問1」みたいに教えて。会社のことなら「マドリカ不動産」で検索してみて！']);if(state.active==='chat'){const focused=document.activeElement?.id==='chatinput';render();if(focused)$('#chatinput').focus();}},game.replyDelay);
 }
});
function phone(title,body){dialog.innerHTML='<div class="titlebar"><span>Madorica Phone</span></div><div class="phonebody"><div class="avatar">'+icon('house')+'</div><h2 id="phone-title">'+title+'</h2>'+body+'</div>';dialog.setAttribute('aria-labelledby','phone-title');drawIcon(dialog.querySelector('[data-icon]'));}
function incomingCall(){phone('社長からの着信','<p>マドリカ不動産<br>スマートフォンから転送中…</p><button class="primary" data-action="answer">通話に応答する</button>');dialog.showModal();}
dialog.addEventListener('cancel',e=>{if(state.phase!=='cleared')e.preventDefault();});
const voice=new Audio('assets/president.mp3');
function clearGame(){state.phase='cleared';phone('ゲームクリア','<p>マドリカ不動産の採用試験に合格しました。</p><button class="primary" data-action="finish">デスクトップに戻る</button>');}
voice.addEventListener('ended',clearGame);
function answerCall(){
 phone('社長と通話中','<p>'+game.callText+'</p>');
 voice.play().catch(()=>{dialog.querySelector('.phonebody').insertAdjacentHTML('beforeend','<p>音声を再生できませんでした。</p><button class="primary" id="endcall">通話を終える</button>');$('#endcall').onclick=clearGame;});
}
function clock(){const d=new Date();$('#clock').textContent=d.toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'});}
clock();setInterval(clock,10000);render();
