const $=s=>document.querySelector(s);let page='test',mode='sim',socket=null,connected=false,lastFrame=null,lastAt=0,running=false,samples=[],first=null,second=null,isRetest=false,elapsed=0,timer=null,scenario='random',audio=null,master=null,mediaAudio=null,playing=false,seconds=0,track=0,kind='music',volume=.25;const tracks=[['纯音乐 1','舒缓纯音乐 · 本地音频',261.63],['纯音乐 2','舒缓纯音乐 · 本地音频',220],['纯音乐 3','舒缓纯音乐 · 本地音频',196],['纯音乐 4','舒缓纯音乐 · 本地音频',174.61]];const titles={test:['此刻，听见你的情绪','连接你的脑机设备，或先用模拟数据，开启一次情绪探索。'],result:['读懂此刻的自己','用一次小小的停顿，了解当前的状态。'],relax:['把这一刻，留给自己','选择喜欢的方式，让注意力慢慢回到当下。'],compare:['再感知一次，看看变化','在相同采集条件下，对比调节前后的指标。'],history:['回看你的情绪旅程','每一次测试与调节，都会成为了解自己的小小记录。'],ai:['让建议更贴近此刻','结合测试数据与主观感受，选择适合自己的调节方式。'],privacy:['掌握自己的数据','了解数据如何保存，并自主决定是否保留。'],plan:['让放松成为日常','根据最近的测试与使用记录，安排轻量的自我照顾计划。'],calendar:['记录每一天的状态','在日历中回看测试与调节的时间点。'],analytics:['看见自己的变化','用历史记录观察近期演示指标与调节习惯。'],calibration:['连接与校准设备','检查数据通道、连接状态与采集准备。'],profile:['认识自己的使用习惯','从主动记录中了解常用调节方式。'],feedback:['记录调节后的真实感受','用主观反馈完善下一次的个性化建议。'],reports:['回顾一段时间的体验','将已保存的测试与调节记录汇总成周期摘要。'],users:['管理课堂体验用户','管理本机演示昵称，不提供云端账号隔离。'],reminders:['安排适合自己的提醒','保存提醒偏好，帮助建立轻量的调节习惯。'],accessibility:['让界面更容易使用','根据阅读需求调整字体与对比度。']};function toast(t){$('#toast').textContent=t;$('#toast').style.display='block';setTimeout(()=>$('#toast').style.display='none',4000)}function go(p){if(running)return toast('请先完成或停止本次测试');stopAudio();playing=false;page=p;render()}document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>go(b.dataset.page));function applyPrefs(){let p={};try{p=JSON.parse(localStorage.getItem(PREF_KEY)||'{}')}catch(e){}document.body.classList.toggle('large-text',!!p.large);document.body.classList.toggle('high-contrast',!!p.contrast)}
const projectMenu = $('#projectMenu');
const closeProjectMenu = () => projectMenu.setAttribute('aria-expanded','false');
document.addEventListener('click',event=>{
 if(!event.target.closest('#projectNav, #projectMenu')) closeProjectMenu();
});
projectMenu.onclick = event => {
 const open = projectMenu.getAttribute('aria-expanded') === 'true';
 projectMenu.setAttribute('aria-expanded',String(!open));
 if(!open && event.detail===0) $('#projectNav button').focus({preventScroll:true});
};
document.addEventListener('keydown',event=>{
 if(event.key==='Escape' && projectMenu.getAttribute('aria-expanded')==='true'){
  closeProjectMenu();
  projectMenu.focus();
 }
});
$('#projectNav').addEventListener('click',event=>{
 if(event.target.closest('[data-page]') && projectMenu.getAttribute('aria-expanded')==='true'){
  closeProjectMenu();
  const title=$('#title');
  title.tabIndex=-1;
  title.focus({preventScroll:true});
 }
});
function render(){updateWelcome();document.querySelectorAll('.mobile-tabs [data-page]').forEach(button=>{
 if(button.dataset.page===page) button.setAttribute('aria-current','page');
 else button.removeAttribute('aria-current');
});document.querySelectorAll('[data-page]').forEach(b=>b.classList.toggle('active',b.dataset.page===page));$('#crumb').textContent=(document.querySelector(`#projectNav [data-page="${page}"] span`)?.textContent||"复测对比");$('#title').textContent=titles[page][0];$('#subtitle').textContent=titles[page][1];document.querySelectorAll('.steps span').forEach((e,i)=>e.classList.toggle('current',i===['test','result','relax','compare'].indexOf(page)));$('#content').innerHTML=page==='test'?testView():page==='result'?resultView():page==='relax'?relaxView():page==='history'?historyView():page==='ai'?aiView():page==='privacy'?privacyView():page==='plan'?planView():page==='calendar'?calendarView():page==='analytics'?analyticsView():page==='calibration'?calibrationView():page==='profile'?profileView():page==='feedback'?feedbackView():page==='reports'?reportsView():page==='users'?usersView():page==='reminders'?remindersView():page==='accessibility'?accessibilityView():compareView();bind();applyPrefs()}

const USER_KEY='neura_demo_users_v1', PREF_KEY='neura_ui_prefs_v1', REMIND_KEY='neura_reminders_v1', FEEDBACK_KEY='neura_feedback_v1';
function updateWelcome(){
 const card=$('#welcomeCard');
 card.hidden=page!=='test';
 if(card.hidden) return;
 const hour=new Date().getHours();
 const greetings=[
  {until:5,title:'夜深了',label:'GOOD NIGHT',message:'今天辛苦了，给自己留一点安静的时间。'},
  {until:12,title:'早上好',label:'GOOD MORNING',message:'新的一天，花一点时间感受此刻的自己。'},
  {until:18,title:'下午好',label:'GOOD AFTERNOON',message:'忙碌之中，也可以停一会儿，感受自己的节奏。'},
  {until:24,title:'晚上好',label:'GOOD EVENING',message:'今天过得怎么样？可以从一个感受聊起。'}
 ];
 const greeting=greetings.find(item=>hour<item.until);
 let users=[];
 try { users=JSON.parse(localStorage.getItem(USER_KEY)||'[]'); } catch {}
 const nickname=Array.isArray(users)&&users.length===1&&typeof users[0]==='string'?users[0].trim():'';
 $('#welcomeTitle').textContent=nickname?greeting.title+'，'+nickname:greeting.title;
 $('#welcomeTime').textContent=greeting.label;
 $('#welcomeMessage').textContent=greeting.message;
}

function homeView(){
 const records=getHistory(), tests=records.filter(x=>x.type==='test').length, sessions=records.filter(x=>x.type==='session').length;
 const centers=[
  {n:'01 情绪感知中心',d:'实时监测、EEG/HRV、测试报告与设备校准',icon:'◉',links:[['情绪测试','test'],['测试报告','result'],['设备校准','calibration']]},
  {n:'02 AI 智能中心',d:'本地 AI 建议、个性化计划与情绪画像',icon:'✦',links:[['AI 情绪助手','ai'],['个性化计划','plan'],['情绪画像','profile']]},
  {n:'03 情绪调节中心',d:'音乐、冥想、呼吸、护眼与效果反馈',icon:'♡',links:[['调节空间','relax'],['效果反馈','feedback']]},
  {n:'04 成长数据中心',d:'历史记录、情绪日历、趋势分析与周期报告',icon:'⌁',links:[['历史记录','history'],['情绪日历','calendar'],['趋势分析','analytics'],['周报月报','reports']]},
  {n:'05 个人管理中心',d:'隐私保护、用户管理、提醒与无障碍设置',icon:'◇',links:[['隐私中心','privacy'],['用户管理','users'],['个性化提醒','reminders'],['无障碍设置','accessibility']]}
 ];
 return `<section class="card home-hero"><div class="eyebrow">NEURA / EMOTION LAB</div><h2>把感知、理解与调节连接起来</h2><p>智能情绪感知与调节系统 · 五大功能中心</p><div class="home-stats"><div><b>${tests}</b><span>已保存测试</span></div><div><b>${sessions}</b><span>已保存调节</span></div><div><b>${records.length}</b><span>本机记录</span></div></div></section>
 <div class="center-grid">${centers.map(c=>`<section class="card center-card"><div class="center-card-head"><span class="center-icon">${c.icon}</span><div><h3>${c.n}</h3><p>${c.d}</p></div></div><div class="center-links">${c.links.map(l=>`<button data-go="${l[1]}">${l[0]} <span>→</span></button>`).join('')}</div></section>`).join('')}</div>
 <p class="privacy-note">演示提示：模拟数据仅用于功能体验；AI 建议为本地规则推荐，不构成医疗诊断。真实设备能力取决于已接入的硬件与数据网关。</p>`;
}
function calibrationView(){return `<section class="card"><div class="row"><h2>设备校准中心</h2><span class="tag">${mode==='sim'?'模拟体验模式':connected?'设备已连接':'等待设备'}</span></div><p>在正式采集前检查设备连接、信号质量与数据格式。</p><div class="calibration-grid"><div><small>连接方式</small><b>${mode==='sim'?'模拟信号源':'WebSocket 网关'}</b></div><div><small>连接状态</small><b>${mode==='sim'?'演示可用':connected?'已连接':'未连接'}</b></div><div><small>信号通道</small><b>EEG α / β / θ</b></div><div><small>采样要求</small><b>建议稳定采样 ≥ 20 秒</b></div></div><div class="hint">校准说明：当前页面提供连接状态与采集前检查入口。未连接真实设备时，请使用模拟模式演示，不要将模拟数据表述为真实生理测量。</div><div class="row lower"><button class="btn" data-go="test">进入情绪测试</button><button class="btn secondary" id="calibrateCheck">执行页面检查</button></div><p id="calibrateResult" class="hint">尚未执行检查。</p></section>`}
function profileView(){const items=getHistory(),sessions=items.filter(x=>x.type==='session'),counts={};sessions.forEach(x=>counts[x.label||'其他']=(counts[x.label||'其他']||0)+1);const fav=Object.entries(counts).sort((a,b)=>b[1]-a[1])[0];return `<section class="card"><div class="row"><h2>我的情绪画像</h2><span class="tag">基于本机记录</span></div><p>画像只总结你的使用习惯与主动反馈，不根据单次生理指标推断人格或心理特征。</p><div class="analytics-stats"><div class="metric"><span>保存记录</span><strong>${items.length}</strong></div><div class="metric"><span>调节次数</span><strong>${sessions.length}</strong></div><div class="metric"><span>常用方式</span><strong>${fav?fav[0]:'—'}</strong></div></div><div class="hint"><b>使用习惯观察</b><p>${fav?'你保存记录中较常使用的方式是「'+fav[0]+'」，共 '+fav[1]+' 次。':'还没有足够的调节记录。体验不同方式后，这里会总结你的使用偏好。'}</p></div><button class="btn secondary" data-go="history">查看我的记录</button></section>`}
function feedbackView(){return `<section class="feedback-shell">
 <div class="feedback-intro"><div><div class="eyebrow">A MOMENT FOR YOURSELF</div><h2>本次调节效果反馈</h2><p>花一点时间记录真实感受，让下一次的调节建议更贴近你。</p></div><div class="feedback-orb"><span>✦</span></div></div>
 <div class="feedback-columns"><div class="feedback-main">
  <div class="feedback-section"><div class="feedback-step">01</div><div class="feedback-section-content"><h3>调节前，你的状态更接近哪一种？</h3><p>回想开始练习前的感受</p><div class="feedback-choice-grid" id="fbBeforeChoices">${[['紧绷','⌁'],['烦躁','☁'],['疲惫','◒'],['平静','○'],['低落','☾'],['其他','＋']].map((x,i)=>`<button type="button" class="feedback-choice ${i===0?'selected':''}" data-fb-before="${x[0]}"><span>${x[1]}</span>${x[0]}</button>`).join('')}</div></div></div>
  <div class="feedback-divider"></div>
  <div class="feedback-section"><div class="feedback-step">02</div><div class="feedback-section-content"><h3>现在的你，感觉有什么变化？</h3><p>没有标准答案，选择最符合当下的一项</p><div class="feedback-choice-grid after" id="fbAfterChoices">${[['更放松','☀'],['变化不大','＝'],['更疲惫','◒'],['有些不适','△']].map((x,i)=>`<button type="button" class="feedback-choice ${i===0?'selected':''}" data-fb-after="${x[0]}"><span>${x[1]}</span>${x[0]}</button>`).join('')}</div></div></div>
  <div class="feedback-divider"></div>
  <div class="feedback-section"><div class="feedback-step">03</div><div class="feedback-section-content"><h3>给这次体验一个评价</h3><p>你的感受会帮助我们了解练习是否适合你</p><div class="rating-row" id="fbRatingChoices" aria-label="体验满意度">${[1,2,3,4,5].map(n=>`<button type="button" data-fb-rating="${n}" class="${n<=5?'active':''}" aria-label="${n}分">★</button>`).join('')}<span id="fbRatingText">很满意</span></div></div></div>
  <div class="feedback-divider"></div><label class="feedback-note-label" for="fbNote">还有什么想补充的吗？ <span>选填</span></label><textarea id="fbNote" rows="3" placeholder="例如：哪一个环节让你感觉更舒服？也可以记录暂时没有变化的原因……"></textarea>
  <select id="fbBefore" class="sr-only"><option selected>紧绷</option><option>烦躁</option><option>疲惫</option><option>平静</option><option>低落</option><option>其他</option></select><select id="fbAfter" class="sr-only"><option selected>更放松</option><option>变化不大</option><option>更疲惫</option><option>有些不适</option></select><select id="fbRating" class="sr-only"><option value="5" selected>5</option><option value="4">4</option><option value="3">3</option><option value="2">2</option><option value="1">1</option></select>
  <div class="feedback-actions"><p>反馈仅保存在本机，不用于医学判断。</p><button class="btn" id="saveFeedback">保存本次反馈 <span>→</span></button></div>
 </div><aside class="feedback-aside"><div class="feedback-aside-icon">✧</div><div class="eyebrow">YOUR FEELING MATTERS</div><h3>每一种感受<br>都值得被认真对待</h3><p>调节不一定每次都带来明显变化。真实记录，就是了解自己的第一步。</p><div class="feedback-mini-flow"><div><i>1</i><span>觉察当下</span></div><b>↓</b><div><i>2</i><span>记录变化</span></div><b>↓</b><div><i>3</i><span>优化建议</span></div></div><small>主观感受与设备指标分开记录</small></aside></div>
 </section>`}
function reportsView(){const items=getHistory(),tests=items.filter(x=>x.type==='test'),sessions=items.filter(x=>x.type==='session');return `<section class="card"><div class="row"><h2>周期总结</h2><span class="tag">本地记录统计</span></div><div class="analytics-stats"><div class="metric"><span>累计测试</span><strong>${tests.length}</strong></div><div class="metric"><span>累计调节</span><strong>${sessions.length}</strong></div><div class="metric"><span>调节总时长</span><strong>${fmt(sessions.reduce((s,x)=>s+(x.duration||0),0))}</strong></div></div><div class="hint">周报/月报目前基于已授权保存的记录生成统计摘要。若历史记录为空，请先在隐私中心开启保存并完成体验。不会推断心理疾病或健康改善。</div><button class="btn" id="exportSummary">导出周期摘要 JSON</button></section>`}
function usersView(){let users=[];try{users=JSON.parse(localStorage.getItem(USER_KEY)||'[]')}catch(e){}return `<section class="card"><h2>体验用户管理</h2><p>适用于课堂演示的本机用户标签管理，不提供账号认证或云端隔离。</p><div class="row"><input id="newUserName" placeholder="输入体验者昵称"><button class="btn" id="addUser">添加用户</button></div><div class="history-list">${users.map((u,i)=>`<div class="history-item"><b>${u}</b><button class="iconbtn" data-user-del="${i}">×</button></div>`).join('')||'<p class="hint">暂无体验用户</p>'}</div></section>`}
function remindersView(){let r={enabled:false,time:'15:00',frequency:'每天'};try{r=Object.assign(r,JSON.parse(localStorage.getItem(REMIND_KEY)||'{}'))}catch(e){}return `<section class="card"><h2>个性化提醒</h2><p>设置本机提醒偏好。当前为演示设置，不会在页面关闭后发送系统通知。</p><div class="privacy-row"><b>开启提醒偏好</b><input id="remEnabled" type="checkbox" ${r.enabled?'checked':''}></div><label>提醒时间</label><input id="remTime" type="time" value="${r.time}"><label>提醒频率</label><select id="remFrequency"><option ${r.frequency==='每天'?'selected':''}>每天</option><option ${r.frequency==='工作日'?'selected':''}>工作日</option><option ${r.frequency==='每周'?'selected':''}>每周</option></select><button class="btn lower" id="saveReminder">保存提醒设置</button></section>`}
function accessibilityView(){let p={large:false,contrast:false};try{p=Object.assign(p,JSON.parse(localStorage.getItem(PREF_KEY)||'{}'))}catch(e){}return `<section class="card"><h2>无障碍与显示设置</h2><p>根据阅读习惯调整页面显示。</p><div class="privacy-row"><div><b>大字体模式</b><p>放大正文和表单文字。</p></div><input type="checkbox" id="prefLarge" ${p.large?'checked':''}></div><div class="privacy-row"><div><b>高对比度模式</b><p>提高文字与背景的对比度。</p></div><input type="checkbox" id="prefContrast" ${p.contrast?'checked':''}></div><button class="btn lower" id="savePrefs">应用设置</button></section>`}
function testView(){return `<div class="grid"><section class="card"><div class="row"><h2>${isRetest?'再次感知':'脑机信号工作台'}</h2><span class="tag">${mode==='sim'?'模拟数据':'外部数据'}</span></div><div class="device"><div class="orb ${running?'sensing':''}"><span class="pulse-ring ring1"></span><span class="pulse-ring ring2"></span><span class="pulse-ring ring3"></span></div><span class="floatlabel">${mode==='sim'?(running?'DEMO · 感知中':'DEMO · 已就绪'):(running?'接口采集中':connected?'接口已连接':'等待设备连接')}</span><span class="device-label">NEURAL SIGNAL / EMOTION SENSING</span></div><div class="row"><div><h3>${mode==='sim'?'Neura 模拟信号源':'WebSocket 数据桥接'}</h3><p>${mode==='sim'?'无需设备，体验完整测试流程':'连接设备网关后接收标准 JSON 数据'}</p></div><span class="tag">${mode==='sim'?'模拟 · 1 Hz':connected?'已连接':'未连接'}</span></div><div class="statrow"><div>数据通道<b>α / β / θ</b></div><div>采集时长<b>20 秒</b></div><div>本次采集<b id="count">0 条</b></div><div>生理指标<b id="vitals">${mode==='real'?'等待数据':'—'}</b></div></div></section><section class="card"><h2>准备开始</h2><p>选择数据来源，然后开始一次测试。</p><div class="mode"><button id="sim" class="${mode==='sim'?'selected':''}" ${isRetest?'disabled':''}>模拟模式</button><button id="real" class="${mode==='real'?'selected':''}" ${isRetest?'disabled':''}>设备接入</button></div>${mode==='sim'?`<label for="scenario">模拟情绪场景</label><select id="scenario" ${isRetest?'disabled':''}><option value="random">随机状态</option><option value="high">高唤醒场景</option><option value="mid">中等唤醒场景</option><option value="low">低唤醒场景</option></select><p>每次独立生成数据，不保证复测改善。</p>`:`<label for="address">设备网关地址</label><input type="url" id="address" placeholder="wss://your-device-gateway/eeg"><button class="btn secondary wide" id="connect">${connected?'断开连接':'连接数据端口'}</button><details><summary>查看数据接入格式</summary><p>每秒发送一条频带功率（非负）与质量（0–100）。真实原始 EEG 需先在网关转换；此处仅作演示计算。</p><code>{"alpha":35,"beta":28,"theta":20,"quality":95}</code><p>HTTPS 页面使用 WSS。尚未适配具体设备和医学算法。</p></details>`}<div class="hint">保持舒适坐姿，自然呼吸。${isRetest?'复测沿用初测的数据来源与场景。':'模拟数据仅用于演示交互，不代表真实情绪。'}</div><button id="start" class="btn wide">${isRetest?'开始复测':'开始情绪测试'}　→</button><button id="cancel" class="btn secondary wide" hidden>停止测试</button><div class="progress"><div id="progress" style="width:0%"></div></div><div class="row"><p id="progressText">准备就绪</p><p id="remaining">20 秒</p></div></section></div><section class="card lower"><div class="row"><div><h2>实时信号</h2><p id="signalnote">${mode==='sim'?'等待测试 · 下方为模拟预览波形':'等待有效数据'}</p></div><span class="tag">α 紫色　β 浅紫　θ 灰紫</span></div><canvas class="signal" id="wave" width="1000" height="120" aria-label="实时信号波形"></canvas><div class="row" style="margin-top:18px"><div><h3>HRV 趋势</h3><p id="hrvnote">每秒刷新 · RMSSD (ms)</p></div><span class="tag" id="hrvtag">—</span></div><canvas class="signal" id="hrv" width="1000" height="90" aria-label="HRV 趋势曲线"></canvas></section>`}
function calculate(rows){const valid=rows.filter(x=>x.quality>=70);if(valid.length<12)throw Error('有效数据不足 12 条，请检查信号后重新测试。');const score=Math.round(valid.reduce((n,x)=>n+100*x.beta/(x.alpha+x.beta+x.theta),0)/valid.length);const hs=valid.map(x=>x.hr).filter(v=>typeof v==='number'&&isFinite(v));const rs=valid.map(x=>x.rmssd).filter(v=>typeof v==='number'&&isFinite(v));const hr=hs.length?Math.round(hs.reduce((a,b)=>a+b,0)/hs.length):null;const rmssd=rs.length?Math.round(rs.reduce((a,b)=>a+b,0)/rs.length):null;return{score,hr,rmssd,quality:Math.round(valid.reduce((n,x)=>n+x.quality,0)/valid.length),valid:valid.length,rows:rows.slice(),source:mode,time:new Date().toLocaleTimeString('zh-CN'),kind:score>=55?'music':score>=35?'meditation':'breath'}}

const PRIVACY_KEY='neura_privacy_v1';
function getPrivacy(){try{return Object.assign({saveHistory:false,privacyMode:false},JSON.parse(localStorage.getItem(PRIVACY_KEY)||'{}'))}catch(e){return{saveHistory:false,privacyMode:false}}}
function setPrivacy(p){try{localStorage.setItem(PRIVACY_KEY,JSON.stringify(p))}catch(e){toast('设置保存失败，请检查浏览器存储权限')}}
function masked(v){return getPrivacy().privacyMode?'已隐藏':(v==null?'—':v)}
function clearAllLocalData(){if(!confirm('确定清除本机保存的历史记录和隐私设置吗？当前测试结果也会重置。此操作无法撤销。'))return;localStorage.removeItem(HISTORY_KEY);localStorage.removeItem(PRIVACY_KEY);first=null;second=null;isRetest=false;toast('本机数据已清除');go('privacy')}
function privacyView(){const p=getPrivacy();return `<section class="card"><div class="row"><h2>隐私中心</h2><span class="tag">本地优先</span></div><p>Neura 演示版默认不向外部服务器上传情绪测试数据。测试与建议在当前浏览器页面内处理。</p>
<div class="privacy-row"><div><b>保存历史记录</b><p>允许在本机浏览器保存测试与调节记录，刷新后仍可查看。</p></div><label class="switch"><input id="saveConsent" type="checkbox" ${p.saveHistory?'checked':''}><span></span></label></div>
<div class="privacy-row"><div><b>隐私显示模式</b><p>在报告、对比和历史列表中隐藏数值型指标。</p></div><label class="switch"><input id="privacyMask" type="checkbox" ${p.privacyMode?'checked':''}><span></span></label></div>
<div class="hint">数据说明：模拟模式为程序生成数据；设备模式仅接收你连接的 WebSocket 网关数据。当前 AI 建议为本地规则推荐，不会调用云端 AI。</div>
<div class="row lower"><button class="btn secondary" id="privacyExport">导出本机历史数据</button><button class="btn secondary" id="privacyClear">清除本机数据</button></div></section>
<section class="card"><h2>你的数据，你来决定</h2><ul class="privacy-bullets"><li>未开启「保存历史记录」时，新测试和调节不会写入历史列表。</li><li>导出功能会生成 JSON 文件，保存位置由浏览器决定。</li><li>清除浏览器站点数据也会删除本地历史记录与设置。</li><li>请勿在公共电脑上保存可识别个人身份的信息。</li></ul></section>`}
function getAdvice(){const r=second||first;const p=getPrivacy();if(!r)return{title:'先完成一次情绪测试',body:'完成测试后，Neura 会结合演示指标生成调节建议。你也可以先选择自己此刻的感受。',kind:'meditation',why:'目前还没有可参考的测试结果。'};let k=r.kind||'meditation',title='',body='',why='';if(k==='music'){title='给自己一段安静的听觉空间';body='选择一首舒缓纯音乐，先把注意力从手头事务中移开。将音量调到舒适水平，听一会儿，再看看自己的感受是否变化。';why='当前演示唤醒指标落在系统设定的较高区间，因此优先提供音乐调节选项。'}else if(k==='meditation'){title='试试温和的觉察练习';body='找一个舒服的坐姿，感受身体与座椅的接触。注意呼吸自然进出，不需要强迫自己放空。';why='当前演示指标落在系统设定的中间区间，适合先进行短暂的觉察练习。'}else{title='让呼吸自然慢下来';body='放松肩膀与下颌，按照自己舒服的节奏自然呼吸。如果感到不适，请停止练习并恢复平常呼吸。';why='当前演示指标落在系统设定的较低区间，系统提供自然呼吸作为一种可选练习。'}return{title,body,why,kind:k,source:r.source,score:p.privacyMode?'已隐藏':r.score}}
function aiView(){const a=getAdvice();return `<section class="card"><div class="row"><div><div class="eyebrow">NEURA LOCAL ASSISTANT</div><h2>AI 情绪建议</h2></div><span class="tag">本地规则建议</span></div><div class="ai-hero"><div class="ai-spark">✦</div><div><h2>${a.title}</h2><p>${a.body}</p></div></div><div class="hint"><b>推荐依据</b><p>${a.why}</p>${a.source?`<small>数据来源：${a.source==='sim'?'模拟数据':'设备接入数据'} · 演示指标 ${masked(a.score)}</small>`:'<small>暂无测试数据</small>'}</div>
<h3 class="lower">此刻你的主观感受</h3><p>传感器指标不能替代你的真实感受。你可以选择一个更贴近自己的状态：</p><div class="mood-picks"><button data-mood="anxious">有些焦虑</button><button data-mood="tired">有些疲惫</button><button data-mood="busy">思绪很多</button><button data-mood="calm">想保持平静</button></div><p id="moodAdvice" class="hint">选择感受后，这里会显示更贴近你当下需要的建议。</p>
<div class="row lower"><button class="btn" id="aiStart">开始推荐练习 →</button><button class="btn secondary" data-go="test">重新测试</button></div></section><p class="privacy-note">说明：这是在本机运行的规则化演示助手，并非连接大语言模型的云端 AI，也不是医疗诊断。建议仅供日常放松参考。</p>`}
function resultView(){if(!first)return empty('先完成一次测试，了解当前状态。','前往测试','test');let r=second||first;return `<section class="card"><div class="row"><h2>本次测试报告</h2><span class="tag">${r.source==='sim'?'模拟结果':'外部数据 · 演示算法'} · ${r.time}</span></div><div class="resulthero lower"><div class="eyebrow">YOUR EMOTION SNAPSHOT</div><h2>${r.score>=55?'当前呈现较高唤醒':r.score>=35?'当前呈现中等唤醒':'当前呈现较低唤醒'}</h2><p>这是基于频带比例的演示标签，不能据此判断真实情绪或健康状态。</p></div><div class="metrics"><div class="metric"><span>演示唤醒指标</span><strong>${masked(r.score)}<small> /100</small></strong></div><div class="metric"><span>平均心率</span><strong>${masked(r.hr)}<small>${r.hr?' bpm':''}</small></strong></div><div class="metric"><span>RMSSD</span><strong>${masked(r.rmssd)}<small>${r.rmssd?' ms':''}</small></strong></div><div class="metric"><span>平均信号质量</span><strong>${masked(r.quality)}<small> %</small></strong></div><div class="metric"><span>有效采样</span><strong>${masked(r.valid)}<small> /20</small></strong></div></div><div class="row"><div><h3>本次推荐：${r.kind==='music'?'舒缓音乐':r.kind==='meditation'?'觉察冥想':'自然呼吸'}</h3><p>${r.kind==='music'?'给自己一段安静的听觉休息时间。':r.kind==='meditation'?'把注意力轻轻带回身体与当下。':'跟随舒适的节奏，留意自己的呼吸。'}</p></div><button class="btn" id="recommended">开始调节　→</button></div><details><summary>指标如何计算</summary><p>剔除质量低于 70 的样本，以 β / (α + β + θ) × 100 的均值作为演示指标。≥55 推荐音乐，35–54 推荐冥想，低于35推荐自然呼吸；这些阈值仅用于验证程序流程，未经临床验证。</p></details></section>${choices()}`}
function choices(){return `<div class="options"><button class="option ${kind==='music'?'chosen':''}" data-kind="music"><em>♫</em><h3>舒缓音乐</h3><p>放下一会儿，让柔和的声音留出一片安静</p><span class="tag">03 MIN · 沉浸式环境音乐</span></button><button class="option ${kind==='meditation'?'chosen':''}" data-kind="meditation"><em>◎</em><h3>觉察冥想</h3><p>把注意力放回身体，给纷乱的念头留一点空间</p><span class="tag">03 MIN · 环境声与文字引导</span></button><button class="option ${kind==='breath'?'chosen':''}" data-kind="breath"><em>≈</em><h3>自然呼吸</h3><p>不追赶节奏，让呼吸自然地来、自然地走</p><span class="tag">03 MIN · 呼吸节奏与自然声</span></button><button class="option ${kind==='eye'?'chosen':''}" data-kind="eye"><em>◉</em><h3>护眼放松</h3><p>暂时离开屏幕，让眼睛在远近之间慢慢舒展</p><span class="tag">03 MIN · 视线与闭眼引导</span></button></div>`}
function relaxView(){const practices={meditation:'<div class="hint">01 · 感受身体被稳稳托住<br><br>02 · 只是观察呼吸，不评价也不改变<br><br>03 · 思绪飘远时，温柔地回到此刻</div>',breath:'<div class="hint">01 · 松开肩膀与下颌<br><br>02 · 轻轻吸气，缓缓呼气<br><br>03 · 不必追赶节奏，以舒适为准</div>',eye:'<div class="hint">01 · 轻轻眨眼，放松眉心<br><br>02 · 看向远处，再缓慢移动视线<br><br>03 · 闭眼休息，不要按压眼球</div>'};const copy={meditation:['觉察冥想','把心带回此刻','先感受身体被座椅稳稳托住','不需要清空思绪，只需一次次温柔地回来。','任何不适都可以暂停，回到你原本的自然节奏。'],breath:['自然呼吸','让呼吸自然发生','松开肩膀，不必刻意调整呼吸','呼吸没有标准答案，舒服就是此刻最好的节奏。','任何不适都可以暂停，回到你原本的自然节奏。'],eye:['护眼放松','让眼睛休息片刻','播放眼保健操音频，跟随语音提示放松眼睛','跟随提示远眺、移动视线并闭眼休息；练习时不要按压眼球。','出现疼痛、眩晕或明显不适时，请立即停止。']}[kind];return `<div class="grid"><section class="card player" id="player"><span class="tag">${kind==='music'?'音乐调节':copy[0]}</span><div class="orb${kind==='breath'?' breath-orb':''}" aria-hidden="true"></div><h2 id="trackTitle">${kind==='music'?tracks[track][0]:copy[1]}</h2><p id="guide">${kind==='music'?'让柔和的音符，陪你慢慢停下来':copy[2]}</p><div class="progress"><div id="audioProgress" style="width:${seconds/(kind==='eye'?292:180)*100}%"></div></div><div class="row"><p id="audioTime">${fmt(seconds)}</p><p>${kind==='eye'?fmt(292):'03:00'}</p></div><div class="controls">${kind==='music'?'<button id="prev" aria-label="上一首">‹</button>':''}<button class="play" id="play" aria-label="播放或暂停">▶</button>${kind==='music'?'<button id="next" aria-label="下一首">›</button>':''}</div><div class="volume"><label for="volume">音量</label><input id="volume" type="range" min="0" max="1" step=".01" value=".25"></div>${kind==='music'?'':`<p>${copy[4]}</p>`}</section><section class="card"><h2>${kind==='music'?'选择你的声音':'给自己三分钟'}</h2><p>${kind==='music'?'选择本地纯音乐，陪伴你完成一段安静的情绪调节。':copy[3]}</p>${kind==='music'?tracks.map((t,i)=>`<button class="track ${track===i?'selected':''}" data-track="${i}"><span class="art">♫</span><span><b>${t[0]}</b><small>${t[1]}</small></span></button>`).join(''):practices[kind]}<div class="hint">${first?'调节结束后，用同样的采集方式再测一次。':'你可以先体验调节；完成初测后才能查看前后对比。'}</div><button class="btn wide" id="finish">${first?'结束调节并复测　→':'前往初次测试　→'}</button><p>可随时结束，不必等到计时完成。</p></section></div>${choices()}`}
function compareView(){if(!first||!second)return empty(first?'完成调节后，再做一次测试查看变化。':'还没有可对比的测试数据。',first?'开始复测':'前往测试',first?'retest':'test');const d=second.score-first.score;const mk=function(label,a,b,upIsGood,unit){if(typeof a!=='number'||typeof b!=='number')return '';const dv=b-a;const cls=dv===0?'flat':((upIsGood?dv>0:dv<0)?'good':'bad');return '<div class="delta '+cls+'"><span>'+label+'</span><b>'+(getPrivacy().privacyMode?'已隐藏':a+unit+' → '+b+unit)+'</b><em>'+(getPrivacy().privacyMode?'—':(dv===0?'持平':(dv>0?'↑':'↓')+Math.abs(dv)+unit))+'</em></div>'};const dl='<div class="deltas">'+mk('唤醒指标',first.score,second.score,false,'')+mk('心率',first.hr,second.hr,false,' bpm')+mk('RMSSD',first.rmssd,second.rmssd,true,' ms')+'</div>';return `<section class="card"><div class="row"><h2>本轮前后对比</h2><span class="tag">${first.source==='sim'?'模拟数据':'外部数据 · 演示算法'}</span></div><div class="comparison lower">${[first,second].map((r,i)=>`<div class="resulthero"><h3>${i?'调节后 · 复测':'调节前 · 初测'}</h3><div class="bigscore">${masked(r.score)}</div><p>演示唤醒指标 /100</p><div class="progress"><div style="width:${getPrivacy().privacyMode?0:r.score}%"></div></div><p>信号质量 ${masked(r.quality)}% · 有效采样 ${masked(r.valid)}/20</p>${r.hr?('<p>心率 '+r.hr+' bpm · RMSSD '+r.rmssd+' ms</p>'):''}<p>${r.time}</p></div>`).join('')}</div>${dl}<div class="hint">本次指标${getPrivacy().privacyMode?'已隐藏':(d>0?'上升':d<0?'下降':'未变化')+(d?` ${Math.abs(d)} 分`:'')}。${first.source==='sim'?'两次模拟数据独立生成，差异不代表调节效果。':'两次观测差异不能证明调节有效；真实情绪识别需要已验证算法。'}</div><div class="row lower"><button class="btn secondary" id="download">导出本轮数据</button><button class="btn" id="new">开始新一轮　→</button></div></section>`}

const HISTORY_KEY='neura_history_v1';
function getHistory(){try{return JSON.parse(localStorage.getItem(HISTORY_KEY)||'[]')}catch(e){return []}}
function saveHistory(items){try{localStorage.setItem(HISTORY_KEY,JSON.stringify(items.slice(0,100)))}catch(e){toast('本机存储空间不足，记录未能保存')}}
function addHistory(item){if(!getPrivacy().saveHistory)return;const items=getHistory();items.unshift({...item,id:Date.now()+'_'+Math.random().toString(16).slice(2),createdAt:new Date().toISOString()});saveHistory(items)}
function clearHistory(){if(!confirm('确定清空全部历史记录吗？此操作无法撤销。'))return;saveHistory([]);render();toast('历史记录已清空')}
function deleteHistory(id){if(!confirm('确定删除这条记录吗？'))return;saveHistory(getHistory().filter(x=>x.id!==id));render();toast('记录已删除')}
function historyView(){
 const items=getHistory();
 const tests=items.filter(x=>x.type==='test').length, sessions=items.filter(x=>x.type==='session').length;
 if(!items.length)return `<section class="card"><div class="row"><h2>历史记录</h2><span class="tag">本机保存</span></div><div class="empty"><div class="eyebrow">YOUR JOURNEY</div><h3>还没有历史记录</h3><p>请先在隐私中心开启「保存历史记录」，之后完成的测试与调节才会保存在这台设备中。</p><button class="btn" data-go="test">开始第一次测试 →</button></div></section>`;
 return `<section class="card"><div class="row"><div><h2>我的记录</h2><p>已保存 ${items.length} 条 · 测试 ${tests} 次 · 调节 ${sessions} 次</p></div><span class="tag">仅本机保存</span></div>
 <div class="history-list">${items.map(x=>`<article class="history-item"><div class="history-icon">${x.type==='test'?'◉':'♫'}</div><div class="history-main"><div class="row"><b>${x.type==='test'?'情绪测试':'调节练习'} · ${x.type==='test'?(x.label||'测试完成'):(x.label||'调节完成')}</b><span class="tag">${x.source==='sim'?'模拟数据':x.source==='real'?'设备数据':'练习记录'}</span></div><small>${new Date(x.createdAt).toLocaleString('zh-CN')}</small><p>${x.type==='test'?`唤醒指标 ${masked(x.score)}/100　信号质量 ${masked(x.quality)}%　${x.hr==null?'':'心率 '+masked(x.hr)+' bpm'}`:`练习时长 ${fmt(x.duration||0)}　${x.trackName||''}`}</p></div><button class="iconbtn" data-delete="${x.id}" aria-label="删除记录">×</button></article>`).join('')}</div>
 <div class="row lower"><button class="btn secondary" id="exportHistory">导出历史记录</button><button class="btn secondary" id="clearHistory">清空全部记录</button></div></section>`;
}

const PLAN_KEY='neura_daily_plan_v1';
function dayKey(d){const x=new Date(d);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')}
function dailyPlan(){const today=dayKey(new Date());let saved={};try{saved=JSON.parse(localStorage.getItem(PLAN_KEY)||'{}')}catch(e){}if(saved.date!==today){saved={date:today,done:[]};try{localStorage.setItem(PLAN_KEY,JSON.stringify(saved))}catch(e){}}return saved}
function planView(){
 const r=second||first, advice=getAdvice(), plan=dailyPlan();
 const tasks=[
  {id:'morning',time:'上午 · 3分钟',name:'舒缓音乐',desc:'给自己一段安静的听觉休息',kind:'music',icon:'♫',meta:'放松身心',tone:'music'},
  {id:'afternoon',time:'下午 · 3分钟',name:'自然呼吸',desc:'放松肩膀，按照舒适节奏呼吸',kind:'breath',icon:'〰',meta:'调整呼吸',tone:'breath'},
  {id:'evening',time:'晚上 · 5分钟',name:'觉察冥想',desc:'回顾一天，温和地把注意力带回当下',kind:'meditation',icon:'✧',meta:'提高专注',tone:'meditation'}
 ];
 const done=plan.done||[];
 return `<section class="card plan-card"><div class="plan-topline"><div><div class="eyebrow">YOUR DAILY RESET</div><h2>今日专属调节计划</h2><p>${new Date().toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric'})} · 可按自己的节奏调整</p></div><span class="tag">${done.length}/3 已完成</span></div>
 <div class="plan-welcome"><div class="plan-welcome-copy"><span class="plan-welcome-kicker">A LITTLE CARE, EVERY DAY</span><h3>给自己一点时间，<br>让放松慢慢成为习惯。</h3><p>不必一次做到完美，从一个轻松的小练习开始就好。</p><div class="plan-welcome-pills"><span>♡ 温和开始</span><span>◷ 灵活安排</span></div></div><div class="plan-mascot-wrap"><div class="mascot-spark spark-a">✦</div><div class="mascot-spark spark-b">✧</div><div class="plan-mascot"><div class="mascot-aura"></div><div class="mascot-ear left"></div><div class="mascot-ear right"></div><div class="mascot-head"><i class="mascot-eye eye-left"></i><i class="mascot-eye eye-right"></i><i class="mascot-smile"></i><span class="mascot-blush blush-left"></span><span class="mascot-blush blush-right"></span></div><div class="mascot-body"><span>✦</span></div></div><div class="mascot-ground"></div></div><div class="mascot-chat"><b>嗨，我是 Neura</b><p>${r?'我会结合你的近期状态，陪你找到适合自己的节奏。':'今天也可以从一次轻柔的呼吸开始。'}</p></div></div>
 <div class="plan-progress-head"><span>今日计划进度</span><b>${Math.round(done.length/3*100)}%</b></div><div class="plan-progress"><div style="width:${done.length/3*100}%"></div></div>
 <div class="plan-section-title"><div><h3>为你安排的轻量练习</h3><p>按自己的时间完成，不必有压力</p></div><span>DAILY ROUTINE</span></div>
 <div class="plan-list">${tasks.map((t,i)=>`<article class="plan-item plan-${t.tone} ${done.includes(t.id)?'is-done':''}"><div class="plan-check"><input type="checkbox" data-plan="${t.id}" ${done.includes(t.id)?'checked':''} aria-label="完成${t.name}"></div><div class="plan-art"><span>${t.icon}</span><small>0${i+1}</small></div><div class="plan-copy"><small>${t.time}</small><b>${t.name}</b><p>${t.desc}</p></div><div class="plan-meta"><span>${t.meta}</span><span>适合随时开始</span></div><button class="btn secondary small" data-plan-start="${t.kind}">开始练习 <b>→</b></button></article>`).join('')}</div>
 <div class="plan-bottom"><div class="plan-bottom-icon">✧</div><div class="plan-bottom-copy"><b>计划生成依据</b><p>${r?'参考最近一次测试建议：'+advice.title+'。':'当前还没有测试结果，先提供均衡的日常放松安排。'} 计划仅作日常自我照顾参考，不要求全部完成。</p></div><div class="plan-benefits"><span>♡ 缓解压力</span><span>✧ 情绪觉察</span><span>◎ 专注当下</span></div></div>
 <div class="plan-footer-actions"><span>每一次小小的坚持，都是对自己的照顾。</span><button class="btn secondary" id="resetPlan">重置今日计划</button></div></section>`;
}

let calendarMonth = new Date(), calendarDay = dayKey(new Date());
const calendarTypes = {
 test:{label:'情绪测试', symbol:'●'},
 session:{label:'调节练习', symbol:'◆'},
 feedback:{label:'效果反馈', symbol:'▲'}
};
function calendarType(item){
 return Object.hasOwn(calendarTypes,item.type) ? item.type : 'other';
}
function calendarView(){
 const year=calendarMonth.getFullYear(), month=calendarMonth.getMonth(), today=dayKey(new Date());
 const firstDay=new Date(year,month,1).getDay(), days=new Date(year,month+1,0).getDate();
 const monthKey=dayKey(new Date(year,month,1)).slice(0,-2);
 const byDay=new Map();
 for(const item of getHistory()){
  const key=dayKey(item.createdAt);
  if(!key.startsWith(monthKey)) continue;
  if(!byDay.has(key)) byDay.set(key,[]);
  byDay.get(key).push(item);
 }
 const cells=Array(firstDay).fill('<div class="cal-cell empty-cell" aria-hidden="true"></div>');
 for(let d=1;d<=days;d++){
  const key=dayKey(new Date(year,month,d)), rows=byDay.get(key)||[];
  const types=[...new Set(rows.map(calendarType))];
  const marks=types.map(type=>`<span class="journal-mark mark-${type}">${calendarTypes[type]?.symbol||'·'}</span>`).join('');
  cells.push(`<button class="cal-cell ${key===today?'today':''} ${rows.length?'has-record':''}" data-cal-day="${key}" aria-label="${month+1}月${d}日，${rows.length}条记录" aria-pressed="${key===calendarDay}" ${key===today?'aria-current="date"':''}><span>${d}</span><span class="journal-marks" aria-hidden="true">${marks}</span></button>`);
 }
 const monthCount=[...byDay.values()].reduce((count,rows)=>count+rows.length,0);
 return `<section class="card mood-journal">
 <div class="journal-banner">
  <div><h2>情绪日历</h2><span class="journal-month">${year}年${month+1}月</span><p>本月 ${byDay.size} 天有记录，共 ${monthCount} 条</p></div>
  <div class="journal-controls"><button data-cal-move="-1" aria-label="上个月">‹</button><button data-cal-move="today">今天</button><button data-cal-move="1" aria-label="下个月">›</button></div>
 </div>
 <div class="journal-layout">
  <div><div class="journal-legend">${Object.entries(calendarTypes).map(([type,entry])=>`<span><span class="journal-mark mark-${type}" aria-hidden="true">${entry.symbol}</span>${entry.label}</span>`).join('')}</div>
  <div class="calendar-grid">${['日','一','二','三','四','五','六'].map(x=>`<div class="cal-week">${x}</div>`).join('')}${cells.join('')}</div></div>
  <div id="calendarDetail" class="journal-detail" aria-live="polite"></div>
 </div>
 <div class="journal-footer"><button class="btn secondary" data-go="history">查看历史记录</button><button class="btn secondary" data-go="analytics">查看趋势分析</button></div>
 </section>`;
}
function updateCalendarDetail(){
 const box=$('#calendarDetail');
 const heading=document.createElement('h3');
 const [year,month,day]=calendarDay.split('-').map(Number);
 heading.textContent=`${month}月${day}日 · ${new Date(year,month-1,day).toLocaleDateString('zh-CN',{weekday:'long'})}`;
 box.replaceChildren(heading);
 const rows=getHistory().filter(item=>dayKey(item.createdAt)===calendarDay);
 if(!rows.length){
  const empty=document.createElement('p');
  empty.textContent='当天还没有保存记录。';
  box.append(empty);
  return;
 }
 const list=document.createElement('ul');
 for(const item of rows){
  const type=calendarType(item), entry=calendarTypes[type];
  const row=document.createElement('li');
  const mark=document.createElement('span');
  mark.className='journal-mark mark-'+type;
  mark.textContent=entry?.symbol||'·';
  mark.setAttribute('aria-hidden','true');
  const title=document.createElement('strong');
  title.textContent=item.label||entry?.label||'已保存记录';
  const meta=document.createElement('small');
  meta.textContent=(entry?.label||'其他记录')+' · '+new Date(item.createdAt).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'});
  row.append(mark,title,meta);
  list.append(row);
 }
 box.append(list);
}
function analyticsView(){
 const items=getHistory(), tests=items.filter(x=>x.type==='test'&&typeof x.score==='number');
 const days=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-(6-i));const key=dayKey(d);const rows=tests.filter(x=>dayKey(x.createdAt)===key);return{key,label:(d.getMonth()+1)+'/'+d.getDate(),avg:rows.length?Math.round(rows.reduce((s,x)=>s+x.score,0)/rows.length):null,count:rows.length}});
 const vals=tests.map(x=>x.score), avg=vals.length?Math.round(vals.reduce((a,b)=>a+b,0)/vals.length):null;
 const sessions=items.filter(x=>x.type==='session').length;
 const bars=days.map(d=>`<div class="trend-col"><div class="trend-bar-wrap"><div class="trend-bar" style="height:${d.avg==null?3:Math.max(5,d.avg)}%"></div></div><small>${d.label}</small><b>${d.avg==null?'—':masked(d.avg)}</b></div>`).join('');
 return `<section class="card"><div class="row"><div><div class="eyebrow">YOUR WEEKLY INSIGHT</div><h2>情绪变化趋势</h2><p>近7天测试记录概览</p></div><span class="tag">本地统计</span></div>
 <div class="analytics-stats"><div class="metric"><span>累计测试</span><strong>${tests.length}</strong></div><div class="metric"><span>累计调节</span><strong>${sessions}</strong></div><div class="metric"><span>平均演示指标</span><strong>${masked(avg)}${avg==null?'':'/100'}</strong></div></div>
 <h3 class="lower">每日演示唤醒指标</h3><div class="trend-chart">${bars}</div>
 <div class="hint">${tests.length?'图表仅统计已授权保存的测试记录。空白日期表示当天没有测试记录。':'目前还没有可分析的测试记录。请在隐私中心开启记录保存，再完成测试。'}<br>指标变化不等于情绪或健康状况改善，也不能用于医学判断。</div>
 <div class="row lower"><button class="btn secondary" data-go="calendar">打开情绪日历</button><button class="btn secondary" data-go="history">查看历史记录</button></div></section>`;
}
function empty(text,button,target){return `<section class="card empty"><div class="eyebrow">YOUR JOURNEY STARTS HERE</div><p>${text}</p><button class="btn" data-go="${target}">${button}　→</button></section>`}function fmt(n){return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')}
function bind(){const on=(id,fn)=>{if($(id))$(id).onclick=fn};
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));
on('#calibrateCheck',()=>{$('#calibrateResult').textContent='页面检查完成：导航可用；当前模式为'+(mode==='sim'?'模拟数据':'设备接口')+'。请确认真实设备数据源已连接后再开展正式采集。';});
document.querySelectorAll('[data-fb-before]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-fb-before]').forEach(x=>x.classList.toggle('selected',x===b));$('#fbBefore').value=b.dataset.fbBefore});
document.querySelectorAll('[data-fb-after]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-fb-after]').forEach(x=>x.classList.toggle('selected',x===b));$('#fbAfter').value=b.dataset.fbAfter});
const ratingLabels={1:'不太满意',2:'有待改善',3:'一般',4:'满意',5:'很满意'};
document.querySelectorAll('[data-fb-rating]').forEach(b=>b.onclick=()=>{const n=Number(b.dataset.fbRating);$('#fbRating').value=String(n);document.querySelectorAll('[data-fb-rating]').forEach(x=>x.classList.toggle('active',Number(x.dataset.fbRating)<=n));$('#fbRatingText').textContent=ratingLabels[n]});
on('#saveFeedback',()=>{const f={type:'feedback',label:'调节效果反馈',before:$('#fbBefore').value,after:$('#fbAfter').value,rating:Number($('#fbRating').value),note:$('#fbNote').value};if(getPrivacy().saveHistory){const a=getHistory();a.unshift({...f,id:Date.now()+'',createdAt:new Date().toISOString()});saveHistory(a);toast('反馈已保存在本机')}else{try{const a=JSON.parse(localStorage.getItem(FEEDBACK_KEY)||'[]');a.unshift({...f,createdAt:new Date().toISOString()});localStorage.setItem(FEEDBACK_KEY,JSON.stringify(a));toast('反馈已保存在本机偏好数据中')}catch(e){toast('保存失败')}}});
on('#addUser',()=>{const name=$('#newUserName').value.trim();if(!name)return toast('请先输入昵称');let a=[];try{a=JSON.parse(localStorage.getItem(USER_KEY)||'[]')}catch(e){}if(a.includes(name))return toast('该昵称已存在');a.push(name);localStorage.setItem(USER_KEY,JSON.stringify(a));render()});
document.querySelectorAll('[data-user-del]').forEach(b=>b.onclick=()=>{let a=JSON.parse(localStorage.getItem(USER_KEY)||'[]');a.splice(Number(b.dataset.userDel),1);localStorage.setItem(USER_KEY,JSON.stringify(a));render()});
on('#saveReminder',()=>{localStorage.setItem(REMIND_KEY,JSON.stringify({enabled:$('#remEnabled').checked,time:$('#remTime').value,frequency:$('#remFrequency').value}));toast('提醒偏好已保存（演示设置）')});
on('#savePrefs',()=>{localStorage.setItem(PREF_KEY,JSON.stringify({large:$('#prefLarge').checked,contrast:$('#prefContrast').checked}));applyPrefs();toast('显示设置已应用')});
on('#exportSummary',()=>{const data={createdAt:new Date().toISOString(),records:getHistory(),summary:'基于本地保存记录的演示摘要，不构成医疗判断'};const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='neura-period-summary.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});

on('#saveConsent',e=>{const p=getPrivacy();p.saveHistory=e.target.checked;setPrivacy(p);toast(p.saveHistory?'已同意在本机保存新记录':'已关闭历史记录保存')});
on('#privacyMask',e=>{const p=getPrivacy();p.privacyMode=e.target.checked;setPrivacy(p);render();toast(p.privacyMode?'隐私显示模式已开启':'已显示完整指标')});
on('#privacyClear',clearAllLocalData);
on('#privacyExport',()=>{const blob=new Blob([JSON.stringify({exportedAt:new Date().toISOString(),records:getHistory(),note:'本地演示数据；请妥善保管导出文件。'},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='neura-private-data.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
on('#aiStart',()=>{kind=getAdvice().kind;seconds=0;go('relax')});
document.querySelectorAll('[data-plan]').forEach(el=>el.onchange=()=>{const p=dailyPlan();p.done=p.done||[];p.done=el.checked?[...new Set([...p.done,el.dataset.plan])]:p.done.filter(x=>x!==el.dataset.plan);localStorage.setItem(PLAN_KEY,JSON.stringify(p));render()});
document.querySelectorAll('[data-plan-start]').forEach(b=>b.onclick=()=>{kind=b.dataset.planStart;seconds=0;go('relax')});
on('#resetPlan',()=>{if(!confirm('确定重置今天的完成状态吗？'))return;localStorage.setItem(PLAN_KEY,JSON.stringify({date:dayKey(new Date()),done:[]}));render()});
if(page==='calendar'){
 updateCalendarDetail();
 document.querySelectorAll('[data-cal-day]').forEach(button=>button.onclick=()=>{
  calendarDay=button.dataset.calDay;
  document.querySelectorAll('[data-cal-day][aria-pressed="true"]').forEach(selected=>selected.setAttribute('aria-pressed','false'));
  button.setAttribute('aria-pressed','true');
  updateCalendarDetail();
 });
 document.querySelectorAll('[data-cal-move]').forEach(button=>button.onclick=()=>{
  const move=button.dataset.calMove;
  calendarMonth=move==='today'?new Date():new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+Number(move),1);
  calendarDay=dayKey(calendarMonth);
  render();
  document.querySelector(`[data-cal-move="${move}"]`).focus({preventScroll:true});
 });
}

document.querySelectorAll('[data-mood]').forEach(b=>b.onclick=()=>{const advice={anxious:'先暂停手头事务，找一个舒服的位置。可以尝试自然呼吸或播放舒缓音乐；不必强迫自己立刻平静。',tired:'给眼睛和身体一点休息，暂时离开屏幕，喝些水或做轻柔伸展。',busy:'把注意力放回身体，做一段简短觉察练习；把待办事项写下来，逐件处理。',calm:'可以选择轻音乐或短暂冥想，延续此刻舒适的节奏。'};$('#moodAdvice').textContent=advice[b.dataset.mood]||''});
document.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>deleteHistory(b.dataset.delete));on('#clearHistory',clearHistory);on('#exportHistory',()=>{const blob=new Blob([JSON.stringify(getHistory(),null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='neura-history.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});on('#sim',()=>{disconnect();mode='sim';render()});on('#real',()=>{mode='real';render()});if($('#scenario')){$('#scenario').value=scenario;$('#scenario').onchange=e=>scenario=e.target.value}on('#connect',connect);on('#start',start);on('#cancel',()=>{clearInterval(timer);running=false;render();toast('已停止，本次未完成的数据不计入结果')});on('#recommended',()=>{kind=(second||first).kind;seconds=0;go('relax')});document.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>{kind=b.dataset.kind;seconds=0;go('relax')});document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>b.dataset.go==='retest'?retest():go(b.dataset.go));document.querySelectorAll('[data-track]').forEach(b=>b.onclick=()=>switchTrack(+b.dataset.track));on('#play',togglePlay);on('#prev',()=>switchTrack((track+3)%4));on('#next',()=>switchTrack((track+1)%4));if($('#volume')){$('#volume').value=volume;$('#volume').oninput=e=>{volume=+e.target.value;if(master&&audio)master.gain.setTargetAtTime(volume*.24,audio.currentTime,.1);if(mediaAudio)mediaAudio.volume=volume}}on('#finish',()=>{if(page==='relax'){addHistory({type:'session',label:kind==='music'?'舒缓音乐':kind==='eye'?'护眼放松':kind==='breath'?'自然呼吸':'觉察冥想',source:'practice',duration:seconds,trackName:kind==='music'?tracks[track][0]:kind==='eye'?'眼保健操':''});}first?retest():go('test')});on('#new',()=>{first=second=null;isRetest=false;go('test')});on('#download',()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({note:'演示数据与未经验证的指标，不用于诊断',first,second},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='neura-session.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});if($('#wave')){draw();drawHRV()}}
function disconnect(){if(socket){socket.onclose=null;socket.close();socket=null}connected=false;lastFrame=null;lastAt=0}function connect(){if(connected){disconnect();render();return}const addr=$('#address').value.trim();try{const u=new URL(addr);if(!['ws:','wss:'].includes(u.protocol))throw Error();if(location.protocol==='https:'&&u.protocol!=='wss:')return toast('此网页使用 HTTPS，请提供 WSS 安全网关地址');disconnect();socket=new WebSocket(addr);const current=socket;const timeout=setTimeout(()=>{if(current.readyState===0){current.close();toast('连接超时，请检查网关地址')}},8000);socket.onopen=()=>{clearTimeout(timeout);connected=true;render();toast('接口已连接，等待有效数据')};socket.onmessage=e=>{try{const d=JSON.parse(e.data);if(!['alpha','beta','theta','quality'].every(k=>typeof d[k]==='number'&&Number.isFinite(d[k])&&d[k]>=0)||d.quality>100||d.alpha+d.beta+d.theta===0)throw Error();lastFrame=d;lastAt=Date.now()}catch{toast('收到不符合格式的数据，请检查网关')}};socket.onerror=()=>toast('连接失败，请检查地址、证书和网关状态');socket.onclose=()=>{clearTimeout(timeout);connected=false;lastFrame=null;if(running){clearInterval(timer);running=false;toast('设备连接中断，本次测试已取消')}if(page==='test')render()}}catch{toast('请输入有效的 ws:// 或 wss:// 地址')}}
function sample(){const center=scenario==='high'?65:scenario==='mid'?44:scenario==='low'?24:20+Math.random()*55;const beta=Math.max(5,Math.min(85,center+(Math.random()-.5)*22));return{alpha:(100-beta)*.65,beta,theta:(100-beta)*.35,quality:Math.random()<.1?55:80+Math.round(Math.random()*20),timestamp:Date.now()}}function start(){if(running)return;if(mode==='real'&&(!connected||Date.now()-lastAt>3000))return toast('尚未收到有效数据，请先连接设备并发送数据');running=true;elapsed=0;samples=[];$('#start').disabled=true;$('#cancel').hidden=false;document.querySelectorAll('#sim,#real,#scenario,#connect,#address').forEach(e=>e.disabled=true);timer=setInterval(()=>{elapsed++;if(mode==='sim')samples.push(sample());else if(lastFrame&&Date.now()-lastAt<1500)samples.push({...lastFrame,timestamp:Date.now()});$('#count').textContent=samples.length+' 条';if($('#vitals'))$('#vitals').textContent=(mode==='real'&&lastFrame)?('HR '+Math.round(lastFrame.hr||0)+' / RMSSD '+Math.round(lastFrame.rmssd||0)+' ms'):'—';$('#progress').style.width=elapsed/20*100+'%';$('#remaining').textContent=(20-elapsed)+' 秒';$('#progressText').textContent='正在采集，请保持自然';$('#signalnote').textContent=mode==='sim'?'正在采集模拟频带数据':'正在采集外部频带数据';draw();drawHRV();if(elapsed>=20){clearInterval(timer);running=false;try{const result=calculate(samples);if(isRetest)second=result;else{first=result;second=null}addHistory({type:'test',label:isRetest?'复测完成':'初测完成',source:result.source,score:result.score,hr:result.hr,rmssd:result.rmssd,quality:result.quality,valid:result.valid,kind:result.kind,time:result.time});go(isRetest?'compare':'result')}catch(e){render();toast(e.message)}}},1000)}
function draw(){const c=$('#wave');if(!c)return;const ctx=c.getContext('2d');ctx.clearRect(0,0,1000,120);['#9571d3','#c1a5e6','#b9acc8'].forEach((color,j)=>{ctx.strokeStyle=color;ctx.lineWidth=1.6;ctx.beginPath();for(let x=0;x<1000;x+=3){const s=samples[Math.min(samples.length-1,Math.floor(x/1000*samples.length))];const amp=s?s[['alpha','beta','theta'][j]]/5:mode==='sim'?7:0;const y=25+j*35+Math.sin(x*.075+j+elapsed)*amp+Math.sin(x*.19+elapsed)*amp*.3;x?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke()})}function drawHRV(){const c=$('#hrv');if(!c)return;const ctx=c.getContext('2d'),W=1000,H=90;ctx.clearRect(0,0,W,H);const pts=[];samples.forEach(function(s){if(typeof s.rmssd==='number'&&isFinite(s.rmssd))pts.push(s.rmssd)});const note=$('#hrvnote'),tag=$('#hrvtag');if(note)note.textContent=mode==='real'?'每秒刷新 · RMSSD (ms)':'模拟模式无心率数据';if(!pts.length){if(tag)tag.textContent='—';ctx.fillStyle='#b9acc8';ctx.font='20px sans-serif';ctx.fillText('等待心率数据…',28,52);return}const mx=Math.max(20,Math.ceil(Math.max.apply(null,pts)*1.15));if(tag)tag.textContent='当前 '+Math.round(pts[pts.length-1])+' ms · 峰值 '+Math.round(Math.max.apply(null,pts))+' ms';ctx.strokeStyle='#ece6f6';ctx.lineWidth=1;for(let g=1;g<4;g++){const y=H*g/4;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}const X=function(i){return pts.length>1?W*i/(pts.length-1):0};const Y=function(v){return H-H*Math.min(1,v/mx)};ctx.strokeStyle='#b07fd0';ctx.lineWidth=2;ctx.beginPath();pts.forEach(function(v,i){if(i){ctx.lineTo(X(i),Y(v))}else{ctx.moveTo(X(i),Y(v))}});ctx.stroke();ctx.fillStyle='#b07fd0';pts.forEach(function(v,i){ctx.beginPath();ctx.arc(X(i),Y(v),2.4,0,7);ctx.fill()})}function retest(){stopAudio();playing=false;if(!first)return go('test');isRetest=true;mode=first.source;go('test')}
let breathAnimation=null, breathFrame=0;
function stopAudio(){
 cancelAnimationFrame(breathFrame);
 breathAnimation?.cancel();
 breathAnimation=null;
if(mediaAudio){mediaAudio.pause();mediaAudio.removeAttribute('src');mediaAudio.load();mediaAudio=null}
if(audio){audio.close().catch(()=>{});audio=null;master=null}
}
function makeAudio(){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw Error('此浏览器不支持声音播放');audio=new AC();master=audio.createGain();master.gain.value=volume*.24;const compressor=audio.createDynamicsCompressor();compressor.threshold.value=-24;compressor.knee.value=24;compressor.ratio.value=4;compressor.attack.value=.2;compressor.release.value=1;master.connect(compressor);compressor.connect(audio.destination);const filter=audio.createBiquadFilter();filter.type='lowpass';filter.frequency.value=kind==='breath'?900:kind==='meditation'?1250:kind==='eye'?1500:1800;filter.Q.value=.4;filter.connect(master);const addTone=(frequency,level,type='sine',drift=.05)=>{const osc=audio.createOscillator(),gain=audio.createGain(),lfo=audio.createOscillator(),depth=audio.createGain();osc.type=type;osc.frequency.value=frequency;gain.gain.value=level;lfo.frequency.value=drift;depth.gain.value=level*.32;lfo.connect(depth);depth.connect(gain.gain);osc.connect(gain);gain.connect(filter);osc.start();lfo.start()};const addNoise=(level,cutoff,pulse=0)=>{const buffer=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate),data=buffer.getChannelData(0);let last=0;for(let i=0;i<data.length;i++){last=last*.985+(Math.random()*2-1)*.015;data[i]=last}const source=audio.createBufferSource(),noiseFilter=audio.createBiquadFilter(),gain=audio.createGain();source.buffer=buffer;source.loop=true;noiseFilter.type='lowpass';noiseFilter.frequency.value=cutoff;gain.gain.value=pulse?level*.65:level;if(pulse){const lfo=audio.createOscillator(),depth=audio.createGain();lfo.frequency.value=pulse;depth.gain.value=level*.35;lfo.connect(depth);depth.connect(gain.gain);lfo.start()}source.connect(noiseFilter);noiseFilter.connect(gain);gain.connect(master);source.start()};if(kind==='music'){const chords=[[1,1.25,1.5,2],[1,1.2,1.5,2.4],[1,1.333,1.5,2]];chords[track].forEach((ratio,i)=>{addTone(tracks[track][2]*ratio*(i?1:.5),.13/(i+1),i===1?'triangle':'sine',.035+i*.013)});addNoise(.055,720)}else if(kind==='meditation'){[110,165,220,330].forEach((f,i)=>addTone(f,.10/(i+1),i===1?'triangle':'sine',.025+i*.01));addNoise(.07,1000)}else if(kind==='eye'){[132,198,264,396].forEach((f,i)=>addTone(f,.085/(i+1),i===2?'triangle':'sine',.03+i*.012));addNoise(.05,1200)}else{[98,147,196].forEach((f,i)=>addTone(f,.075/(i+1),'sine',.06+i*.015));addNoise(.12,650,.1)}audio.resume().catch(()=>toast('请再次点击播放以启用声音'))}
function updatePracticeProgress(duration){
 $('#audioProgress').style.width=seconds/duration*100+'%';
 $('#audioTime').textContent=fmt(seconds);
}
function finishPractice(){
 stopAudio();
 playing=false;
 $('#play').textContent='▶';
 $('#player').classList.remove('playing');
 toast('本次练习已结束，可以开始复测');
}
function updateBreath(){
 const elapsed=breathAnimation.currentTime||0;
 seconds=Math.min(180,Math.floor(elapsed/1000));
 updatePracticeProgress(180);
 const guide=$('#guide');
 const cue=seconds===180?'练习结束 · 回到自然呼吸':elapsed%10000<4000?'吸气 · 小球慢慢变大':'呼气 · 小球慢慢缩小';
 if(guide.textContent!==cue) guide.textContent=cue;
 if(seconds===180){
  finishPractice();
 }else{
  breathFrame=requestAnimationFrame(updateBreath);
 }
}
function syncBreath(){
 cancelAnimationFrame(breathFrame);
 if(!playing){
  breathAnimation?.pause();
  return;
 }
 if(breathAnimation){
  breathAnimation.play();
 }else{
  breathAnimation=$('.breath-orb').animate([
   {transform:'scale(.78)',easing:'ease-in-out'},
   {transform:'scale(1.06)',offset:.4,easing:'ease-in-out'},
   {transform:'scale(.78)'}
  ],{duration:10000,iterations:18,fill:'both'});
 }
 updateBreath();
}
function togglePlay(){
try{
if(playing){
if(mediaAudio)mediaAudio.pause();
if(audio)audio.suspend();
playing=false;
}else{
if(seconds>=180)seconds=0;
if(!mediaAudio&&!audio&&kind!=='breath'){
const files=['纯音乐1.mp3','纯音乐2.mp3','纯音乐3.mp3','纯音乐4.mp3'];
const audioFile=kind==='eye'?'眼保健操.mp3':files[track];
mediaAudio=new Audio('music/'+audioFile);
mediaAudio.loop=kind==='music';
mediaAudio.volume=volume;
mediaAudio.onerror=function(){
mediaAudio=null;
try{makeAudio()}catch(err){playing=false;toast(err.message);$('#play').textContent='▶';return}
};
}
if(kind==='breath'&&!audio) makeAudio();
if(mediaAudio){
const p=mediaAudio.play();
if(p&&p.catch)p.catch(function(){
if(mediaAudio){mediaAudio=null;try{makeAudio()}catch(err){playing=false;toast(err.message)}}
});
}else if(audio){audio.resume()}
playing=true;
}
$('#play').textContent=playing?'Ⅱ':'▶';
$('#player').classList.toggle('playing',playing);
if(kind==='breath') syncBreath();
}catch(e){toast(e.message)}
}function switchTrack(i){stopAudio();playing=false;seconds=0;track=i;render()}setInterval(()=>{if(!playing||page!=='relax'||kind==='breath')return;seconds++;updatePracticeProgress(kind==='eye'?292:180);if(kind==='meditation')$('#guide').textContent=['先感受身体被座椅稳稳托住','把注意力交给呼吸，只观察它的来去','听见周围的声音，也听见此刻的自己','若思绪飘远，像看云一样看见它，再轻轻回来','感受肩颈、双手与双脚正在慢慢松开','带着这份安静，准备回到眼前'][Math.min(5,Math.floor(seconds/30))];if(kind==='eye')$('#guide').textContent=['轻轻闭眼，放松眉心与下颌','慢慢眨眼几次，让眼睛自然湿润','看向房间较远的位置，不必努力聚焦','保持头部不动，让视线缓慢左右移动','让视线缓慢上下移动，动作尽量轻柔','闭眼休息，感受眼周逐渐放松'][Math.min(5,Math.floor(seconds/30))];if(seconds>=(kind==='eye'?292:180)){finishPractice()}} ,1000);window.addEventListener('beforeunload',()=>{disconnect();stopAudio()});render();
