(() => {
  const dialog = document.createElement('dialog');
  dialog.className = 'neura-agent';
  dialog.setAttribute('aria-labelledby','agentTitle');
  dialog.innerHTML = `<div class="agent-head"><span class="agent-mark" aria-hidden="true"><span class="synn-sprite" aria-hidden="true"><span class="synn-face"></span><span class="synn-spark"></span></span></span>
    <div><h2 id="agentTitle">Synn</h2><p><span id="agentMode">本地对话体验</span></p></div>
    <button type="button" class="agent-new">新对话</button><button type="button" class="agent-close" aria-label="关闭">×</button></div>

    <div id="messages" role="log" aria-live="polite"></div>
    <div class="agent-practices"><strong>开始放松</strong><div id="actions"></div><button id="effect" hidden>记录练习后的感受 →</button></div>
    <form><div class="agent-compose"><input aria-label="输入消息" required maxlength="2000" placeholder="聊聊你此刻的感受…"><button class="btn">发送 ↑</button></div>
    <details class="agent-settings"><summary>测试上下文</summary><p id="snapshot"></p><label class="agent-share"><input type="checkbox" id="share"> 随对话发送本次测试摘要</label></details>
    <details class="agent-settings"><summary>可以对Synn说什么？</summary><p>播放音乐 · 开始呼吸训练 · 开始冥想 · 开始护眼放松 · 停止播放 · 查看测试结果 · 查看历史 · 记录反馈</p></details>
    <small>本地 AI 模式下，对话在此电脑处理。</small></form>`;
  document.body.append(dialog);
  const find = s => dialog.querySelector(s);
  const history = [];
  const greeting = '嗨，我是Synn。今天想聊点什么？';
  const newConversation = find('.agent-new');
  function introduce() {
    find('#messages').replaceChildren();
    line(greeting);
  }
  introduce();
  newConversation.onclick = () => {
    history.length = 0;
    const input = find('.agent-compose input');
    input.value = '';
    introduce();
    input.focus();
  };
  const labels = {music:'舒缓音乐',breath:'自然呼吸',meditation:'觉察冥想',eye:'护眼放松'};
  function context() {
    const result = second || first;
    return getPrivacy().privacyMode || !result ? null : {来源:result.source,演示唤醒指标:result.score};
  }
  document.querySelector('#agentOpen').onclick = () => {
    const data = context();
    find('#snapshot').textContent = data ? (data.来源==='sim'?'模拟测试':'外部数据')+' · 演示唤醒指标 '+data.演示唤醒指标+'/100' : '当前没有可分享的测试摘要';
    find('#share').disabled = !data;
    dialog.showModal();
  };
  find('.agent-close').onclick = () => dialog.close();
  function line(message, tone = 'agent-reply') {
    const p = document.createElement('p');
    p.className = tone;
    p.textContent = message;
    find('#messages').append(p);
    p.scrollIntoView({block:'nearest'});
    return p;
  }
  function startPractice(type) {
    if (running) return line('请先结束当前测试。');
    kind = type;
    seconds = 0;
    go('relax');
    dialog.close();
    find('#effect').hidden = false;
    document.querySelector('#play').click();
  }
  function requestedPractice(message) {
    const command = message.replace(/[\s，请。！!]+/g,'');
    if (/^(帮我|我想|我要)?(开始|打开|做)?(护眼放松|眼保健操)$/.test(command)) return 'eye';
    if (/^(帮我|给我|我想|我要|我想要|可以)?(播放|放一首|放点|放|听点|听)(舒缓|放松|纯)?音乐$/.test(command)) return 'music';
    if (/^(帮我|带我|我想|我要|可以)?(开始|做|练习|来一段)(自然)?呼吸(训练|练习)?$/.test(command)) return 'breath';
    if (/^(帮我|带我|我想|我要|可以)?(开始|做|练习|来一段)(觉察)?冥想$/.test(command)) return 'meditation';
  }
  function handlePageCommand(message) {
    const command = message.replace(/[\s，请。！!]+/g,'');
    const destination = Object.getOwnPropertyDescriptor({
      查看测试结果:'result', 看测试结果:'result', 查看历史:'history',
      查看历史记录:'history', 记录反馈:'feedback', 记录练习反馈:'feedback'
    }, command)?.value;
    if (destination) {
      if (running) line('请先结束当前测试。');
      else { go(destination); dialog.close(); }
      return true;
    }
    if (/^(停止播放|暂停播放|暂停音乐|停止音乐|停止练习)$/.test(command)) {
      if (page === 'relax' && playing) {
        document.querySelector('#play').click();
        line('已暂停练习。你可以继续练习，或记录此刻的感受。');
      } else line('目前没有正在播放的练习。');
      return true;
    }
    return false;
  }
  function tool(type, parent) {
    const b = document.createElement('button');
    const icon = document.createElement('span');
    icon.textContent = {music:'♫',breath:'≈',meditation:'◎',eye:'◉'}[type];
    icon.setAttribute('aria-hidden','true');
    b.className = 'agent-tool';
    b.append(icon,labels[type]);
    b.onclick = () => startPractice(type);
    parent.append(b);
  }
  Object.keys(labels).forEach(k => tool(k,find('#actions')));
  find('#effect').onclick = () => {if (!running) {dialog.close();go('feedback')}};
  function localReply(message) {
    find('#agentMode').textContent = '本地对话体验 · 内置回复';
    if (/累|困|疲惫/.test(message)) {
      line('听起来你有些累了。是身体想休息，还是脑子里一直有事在转？如果想先歇一会儿，可以听一段舒缓音乐。');
      tool('music',find('#messages'));
    } else if (/紧张|焦虑|压力|呼吸/.test(message)) {
      line('我们可以先停一小会儿。试着放松肩膀，按舒服的节奏呼吸。如果你愿意，也可以聊聊刚才发生了什么。');
      tool('breath',find('#messages'));
    } else if (/冥想|静一静|安静/.test(message)) {
      line('可以给自己留一点安静的时间。找个舒服的姿势，感受一下身体被稳稳托住。');
      tool('meditation',find('#messages'));
    } else if (/音乐|听歌/.test(message)) {
      line('好，来听一段舒缓音乐。准备好时就点下面开始。');
      tool('music',find('#messages'));
    } else {
      line('你想先聊聊发生了什么，还是先用一分钟放松一下？');
    }
    find('#messages').scrollTop = find('#messages').scrollHeight;
  }
  find('form').onsubmit = async e => {
    e.preventDefault();
    const input = find('form input'), message = input.value.trim();
    if (!message) return;
    const button = find('form button');
    input.value = '';
    line(message,'agent-user');
    if (handlePageCommand(message)) return;
    const practice = requestedPractice(message);
    if (practice) {
      if (!running) line('已为你打开'+labels[practice]+'。');
      startPractice(practice);
      return;
    }
    newConversation.disabled = true;
    button.disabled = true;button.textContent='等待回复…';
    let pending;
    try {
      if (location.protocol === 'file:') { localReply(message); return; }
      pending = line('Synn正在想怎么回应你…');
      pending.classList.add('agent-pending');
      const messages = [...history,{role:'user',content:message}].slice(-12);
      const response = await fetch('/api/chat',{method:'POST',signal:AbortSignal.timeout(75000),headers:{'Content-Type':'application/json'},body:JSON.stringify({messages,context:find('#share').checked?context():null})});
      const data = await response.json();
      if (!response.ok) throw Error(data.error);
      find('#agentMode').textContent = data.mode === 'local' ? '本地 AI 对话' : 'AI 对话';
      pending.remove();
      line(data.reply);
      history.push({role:'user',content:message},{role:'assistant',content:data.reply});
      if (Object.hasOwn(labels,data.tool)) tool(data.tool,find('#messages'));

    } catch (error) {
      pending?.remove();
      const messageText = error.name === 'TimeoutError' || error instanceof TypeError
        ? '这次回复没有接上。刚才的话还在输入框里，可以再发一次。'
        : error.message;
      line(messageText);
      input.value = message;
    }
    finally {newConversation.disabled=false;button.disabled=false;button.textContent='发送 ↑'; if (dialog.open) input.focus()}
  };
})();
