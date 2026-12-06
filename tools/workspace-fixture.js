'use strict'

const assert = require('assert/strict')
const fs = require('fs')
const path = require('path')

function workspaceFixture(base) {
  const dialog = (id, title) => `<div class="modal" id="${id}" tabindex="-1"><div class="modal-dialog"><div class="modal-content"><div class="modal-header"><h4 class="modal-title">${title}</h4><button class="close" data-dismiss="modal" aria-label="Close"><span>&times;</span></button></div><div class="modal-body"><label>Notes<input class="form-control" id="${id}-field"></label></div><div class="modal-footer"><button class="btn btn-primary" data-dismiss="modal">Done</button></div></div></div></div>`
  return base.replace('</head>', `<link rel="stylesheet" href="/vendor/bootstrap.css"><script src="/vendor/jquery.js"></script><script src="/vendor/bootstrap.js"></script><style>.modal-dialog{width:380px;max-width:380px}.workspace-controls{position:absolute;top:150px;left:12px;width:140px}.workspace-controls input{width:130px}</style></head>`).replace('</body>', `<div class="workspace-controls"><button id="open-two" class="btn btn-primary" data-toggle="modal" data-target="#floatTwo">Open second</button><label>Background<input id="background-field"></label></div>${dialog('floatOne','First record')}${dialog('floatTwo','Second record')}<div data-notify="container" id="test-notice" class="alert alert-success" style="position:absolute;top:20px;right:20px;width:340px"><span data-notify="icon" class="fas fa-check">✓</span><span data-notify="title">Success</span><span data-notify="message">Mugshot reset. The original MDC notification stays in its assigned position.</span><button data-notify="dismiss" class="close" onclick="this.parentElement.remove()">×</button></div><script>$('#floatOne,#floatTwo').modal({show:false});</script></body>`)
}

function forumFixture() {
  return `<html><head><style>[data-focus-post-header] .cPost::before{content:"";display:block;height:40px;background:#333;position:absolute;left:0;right:0;top:0}body{margin:0}.original-bar{height:40px;background:#333}.seal{height:40px;overflow:hidden;margin-top:-30px}.seal img{max-height:200px;transform:translateY(-20px)}h2{color:black}</style></head><body data-focus-post-header><div id="elPostFeed"><article class="cPost"><div class="ipsType_richText"><h2>San Andreas Penal Code</h2><blockquote><p><b>101. Tax Evasion</b></p><p>Any person who willfully attempts to evade or defeat any tax imposed.</p></blockquote><div class="original-bar"></div><div class="seal"><p><img src="/seal.svg" alt="Great Seal of San Andreas"></p><p>TITLE I - CRIMES AGAINST PUBLIC PEACE</p></div><h2>Crimes against public peace</h2><blockquote><p><b>104. Domestic Threats</b></p><p>Any person who threatens to commit a crime that results in injury.</p></blockquote><table><tr><th>Offence</th><th>Class</th></tr><tr><td>Tax evasion</td><td>Felony</td></tr></table></div></article></div></body></html>`
}

async function verifyWorkspace({shell, guest, until, delay, win, output}) {
  await shell(`setTheme('p1'); closeDialog(); wv.loadURL('https://mdc.gta.world/workspace')`)
  await until(async () => !(await guest()).isLoading() && await (await guest()).executeJavaScript(`!!window.jQuery && !!jQuery.fn.modal`),'Bootstrap workspace loaded')
  const g = await guest()
  const read = (code) => g.executeJavaScript(code,true)
  const click = async (selector) => {
    const r = await read(`(() => {const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}})()`)
    g.sendInputEvent({type:'mouseDown',...r,button:'left',clickCount:1})
    g.sendInputEvent({type:'mouseUp',...r,button:'left',clickCount:1})
    await delay(100)
  }
  const drag = async (selector,dx,dy) => {
    const r = await read(`(() => {const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:Math.round(r.x+70),y:Math.round(r.y+r.height/2)}})()`)
    g.sendInputEvent({type:'mouseDown',...r,button:'left',clickCount:1})
    for (let i=1;i<=5;i++) {g.sendInputEvent({type:'mouseMove',x:r.x+Math.round(dx*i/5),y:r.y+Math.round(dy*i/5),movementX:dx/5,movementY:dy/5});await delay(20)}
    g.sendInputEvent({type:'mouseUp',x:r.x+dx,y:r.y+dy,button:'left',clickCount:1})
    await delay(100)
  }
  for (const theme of ['p1','aero','aerolapd','aerodark']) {
    await shell(`setTheme('${theme}')`)
    await delay(150)
    await read(`$('#floatOne').modal('show')`)
    await delay(100)
    assert.equal(await read(`getComputedStyle(document.getElementById('test-notice')).position`),'absolute',theme+': toast library owns positioning')
    assert.equal(await read(`getComputedStyle(document.getElementById('test-notice')).right`),'20px',theme+': toast anchor unchanged')
    assert.ok(await read(`(() => {const b=document.querySelector('#floatOne .close'),s=getComputedStyle(b,'::before');return s.content==='""'&&parseFloat(s.width)===10&&parseFloat(s.height)===2})()`),theme+': centered geometric close symbol')
    await read(`document.getElementById('test-notice').style.display='none'`)
    assert.equal(await read(`getComputedStyle(document.getElementById('test-notice')).display`),'none',theme+': notification library can hide its container')
    await read(`document.getElementById('test-notice').style.removeProperty('display')`)
    const toast = await read(`(() => {const title=document.querySelector('[data-notify=title]').getBoundingClientRect(),message=document.querySelector('[data-notify=message]').getBoundingClientRect(),icon=getComputedStyle(document.querySelector('[data-notify=icon]'));return {stacked:message.top>=title.bottom,titleWidth:title.width,iconPosition:icon.position,iconWidth:icon.width}})()`)
    assert.ok(toast.stacked && toast.titleWidth>150,theme+': toast title and message form readable rows '+JSON.stringify(toast))
    assert.equal(toast.iconPosition,'absolute',theme+': toast icon beside text')
    assert.equal(toast.iconWidth,'23px',theme+': toast icon badge')
    await drag('#floatOne .modal-header',180,160)
    assert.ok(await read(`document.documentElement.classList.contains('mdt-workspace')`),theme+': dragging enables background access')
    await click('#background-field')
    assert.equal(await read(`document.activeElement.id`),'background-field',theme+': real background focus escapes Bootstrap trap')
    await click('#open-two')
    assert.equal(await read(`document.querySelectorAll('#floatOne.show,#floatTwo.show').length`),2,theme+': two Bootstrap dialogs stay open')
    await drag('#floatTwo .modal-header',-160,10)
    await click('#floatOne-field')
    await read(`document.getElementById('floatOne-field').value='first unsaved record'`)
    assert.equal(await read(`document.activeElement.id`),'floatOne-field',theme+': earlier window can be focused')
    assert.ok(await read(`Number(getComputedStyle(document.getElementById('floatOne')).zIndex)>Number(getComputedStyle(document.getElementById('floatTwo')).zIndex)`),theme+': focused dialog comes forward')
    await click('#floatTwo-field')
    await read(`document.getElementById('floatTwo-field').value='second unsaved record'`)
    assert.equal(await read(`document.getElementById('floatOne-field').value`),'first unsaved record',theme+': separate form values retained')
    fs.writeFileSync(path.join(output,theme+'-workspace.png'),(await win.webContents.capturePage()).toPNG())
    await click('#floatOne .close')
    assert.equal(await read(`document.getElementById('floatTwo').classList.contains('show')`),true,theme+': closing one retains the other')
    await shell(`setTheme('off')`)
    await delay(150)
    assert.equal(await read(`document.documentElement.classList.contains('mdt-workspace')`),false,'Original MDC disables custom workspace')
    assert.equal(await read(`$('#floatTwo').data('bs.modal')._config.focus`),true,'Original MDC restores Bootstrap focus configuration')
    await read(`$('#floatTwo').modal('hide')`)
    console.log('PASS '+theme+' pointer dragging, real Bootstrap focus, independent windows and native restoration')
  }
  await shell(`setTheme('p1'); showHistory()`)
  const shellTitle = await shell(`(() => {const r=document.querySelector('#modal-backdrop .dialog-title').getBoundingClientRect();return {x:Math.round(r.x+60),y:Math.round(r.y+r.height/2)}})()`)
  win.webContents.sendInputEvent({type:'mouseDown',...shellTitle,button:'left',clickCount:1})
  win.webContents.sendInputEvent({type:'mouseMove',x:shellTitle.x-150,y:shellTitle.y+50,movementX:-150,movementY:50})
  win.webContents.sendInputEvent({type:'mouseUp',x:shellTitle.x-150,y:shellTitle.y+50,button:'left',clickCount:1})
  await delay(100)
  assert.equal(await shell(`getComputedStyle(document.getElementById('modal-backdrop')).backgroundColor`),'rgba(0, 0, 0, 0)','shell windows do not dim the client below native caption controls')
  assert.equal(await shell(`getComputedStyle(document.getElementById('modal-backdrop')).pointerEvents`),'none','shell window does not block page or navigation')
  assert.ok(await shell(`document.querySelector('#modal-backdrop .dialog').classList.contains('dragged')`),'shell pointer drag')
  fs.writeFileSync(path.join(output,'history-window.png'),(await win.webContents.capturePage()).toPNG())
  await shell(`el('hist-q').value='Lucy'; el('hist-q').dispatchEvent(new Event('input',{bubbles:true})); showOptions()`)
  assert.equal(await shell(`document.querySelectorAll('.modal-backdrop:not(.hidden)').length`),2,'History and Options stay open independently')
  assert.equal(await shell(`new Set(Array.from(document.querySelectorAll('[id]')).map((n)=>n.id)).size === document.querySelectorAll('[id]').length`),true,'floating tool windows have unique element ids')
  assert.equal(await shell(`dialogRoots.find((r)=>r.dataset.dialogTitle==='History').querySelector('[data-dialog-id="hist-q"]').value`),'Lucy','History search survives opening Options')
  await shell(`dialogRoots.find((r)=>r.dataset.dialogTitle==='History').querySelector('.dialog-close').click()`)
  assert.equal(await shell(`document.querySelectorAll('.modal-backdrop:not(.hidden)').length`),1,'closing History keeps Options open')
  assert.ok(await shell(`dialogTitle.textContent==='Options'`),'remaining tool window becomes active')
  await shell(`closeDialog()`)
  return 5
}

async function verifyPenal({shell,until,delay,win,output,webContents}) {
  await shell(`showTab('penal')`)
  const g = webContents.fromId(await shell(`pcv.getWebContentsId()`))
  const read = (code) => g.executeJavaScript(code,true)
  await until(() => read(`!!document.querySelector('.seal img') && document.querySelector('.seal img').complete`),'forum seal loaded')
  for (const theme of ['p1','p1dark','aero','aerolapd','aerodark','off']) {
    await shell(`setTheme('${theme}')`)
    await delay(150)
    assert.equal(await read(`getComputedStyle(document.querySelector('.cPost'),'::before').display`),'none',theme+': forum decorative header pseudo-element removed')
    const geometry = await read(`(() => {const image=document.querySelector('.seal img').getBoundingClientRect(),block=document.querySelector('.seal').getBoundingClientRect(),bar=document.querySelector('.original-bar').getBoundingClientRect();return {height:image.height,inside:image.top>=block.top&&image.bottom<=block.bottom,separate:image.top>=bar.bottom,barHeight:bar.height}})()`)
    assert.ok(geometry.height<=160&&geometry.height>100,theme+': seal capped')
    assert.ok(geometry.inside&&geometry.separate,theme+': seal and divider do not overlap '+JSON.stringify(geometry))
    assert.ok(geometry.barHeight<=2,theme+': empty decorative bar becomes a divider')
    if (theme==='p1') assert.equal(await read(`getComputedStyle(document.querySelector('h2')).color`),'rgb(255, 255, 255)','default Penal Code heading is legible on black')
    if (theme==='off') assert.equal(await read(`getComputedStyle(document.body).backgroundColor`),'rgb(240, 240, 240)','Original MDC uses the classic law reader')
    await shell(`pcSearch.value='tax'; penalFilter()`)
    await delay(80)
    assert.ok(await read(`Array.from(document.querySelectorAll('[data-mdt-penal-hit]')).some((n)=>/tax/i.test(n.textContent))`),theme+': Penal Code filtering')
    await shell(`pcSearch.value=''; penalFilter()`)
    await until(() => read(`document.querySelector('.seal').getBoundingClientRect().height>100`),'cleared Penal Code filter')
    fs.writeFileSync(path.join(output,theme+'-penal.png'),(await win.webContents.capturePage()).toPNG())
    console.log('PASS '+theme+' Penal Code seal, headings, divider and search')
  }
  for (const key of ['depa','shaft']) {
    await shell(`document.getElementById('tab-${key}').click()`)
    await until(() => shell(`laws.${key}.el.getURL()===laws.${key}.url`),key+': supplied forum topic loads')
    const lawGuest=webContents.fromId(await shell(`laws.${key}.el.getWebContentsId()`))
    const lawRead=(code)=>lawGuest.executeJavaScript(code,true)
    await until(()=>lawRead(`!!document.querySelector('.seal img')&&document.querySelector('.seal img').complete`),key+': topic ready')
    for (const theme of ['p1','p1dark','aero','aerolapd','aerodark','off']) {
      await shell(`setTheme('${theme}')`)
      await delay(150)
      assert.equal(await lawRead(`getComputedStyle(document.querySelector('.cPost'),'::before').display`),'none',key+': '+theme+' shares Penal Code skin')
      await shell(`pcSearch.value='tax';pcSearch.dispatchEvent(new Event('input'))`)
      await until(()=>lawRead(`document.querySelectorAll('[data-mdt-penal-hit]').length>0`),key+': '+theme+' law filtering')
      assert.equal(await shell(`activeView()===laws.${key}.el`),true,key+': toolbar targets this law')
      assert.ok(await shell(`document.getElementById('tab-${key}').classList.contains('active')&&!document.getElementById('tab-mdc').classList.contains('active')`),key+': selected tab')
      await shell(`pcSearch.value='';penalFilter()`)
      fs.writeFileSync(path.join(output,theme+'-'+key+'.png'),(await win.webContents.capturePage()).toPNG())
    }
    await shell(`pcSearch.value='tax';penalFilter();showTab('penal');pcSearch.value='threats';penalFilter();showTab('${key}')`)
    assert.equal(await shell(`pcSearch.value`),'tax',key+': independent query restored when returning')
    await shell(`pcSearch.value='';penalFilter()`)
    console.log('PASS '+key+' topic URL, all skins, search and independent tab state')
  }
  await shell(`setTheme('off');showTab('penal');pcv.reload()`)
  await until(async () => !g.isLoading() && await read(`getComputedStyle(document.body).backgroundColor==='rgb(240, 240, 240)'`), 'classic law skin survives a page reload')
  await shell(`pcv.loadURL('https://forum.gta.world/en/login/')`)
  await until(async () => !g.isLoading() && await read(`!!document.querySelector('input[type="password"]')`), 'forum sign-in page')
  assert.ok(await read(`!document.getElementById('mdt-penal-skin') && document.querySelector('form').getClientRects().length>0`), 'sign-in keeps the forum layout')
  await shell(`pcv.loadURL(laws.penal.url)`)
  await until(async () => !g.isLoading() && await read(`!!document.getElementById('mdt-penal-skin')`), 'return to the classic law reader')
  await shell(`setTheme('p1'); showTab('mdc')`)
  return 9
}

function lspdFixture(pathname) {
  const seal = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"%3E%3Ccircle cx="100" cy="100" r="94" fill="none" stroke="%23969a8c" stroke-width="8"/%3E%3C/svg%3E'
  const composer = `<div class="composer-layout"><form id="composer" class="rounded-xl stock-navy"><header>Topic details</header>
    <label for="topic-title">Title</label><input id="topic-title" required>
    <label for="topic-type">Topic type</label><select id="topic-type"><option>In character</option><option>Out of character</option></select>
    <div class="editor-frame" id="editor-frame"><div role="toolbar"><button class="rounded-md border" type="button" aria-label="Bold">B</button></div>
    <div id="topic-editor" class="tiptap" contenteditable="true" role="textbox" aria-label="Message"><p>Draft message</p></div></div>
    <input type="file" aria-label="Attachments"><button type="submit" class="rounded-md">Post topic</button>
    <button id="preview" type="button" class="rounded-md border">Preview</button></form>
    <aside><section id="topic-audience" class="rounded-xl stock-navy"><h2>Who will see this</h2><p>Visible to members of the test board.</p></section></aside></div>`
  const statusChip = (id, text) => `<span id="${id}" class="inline-flex rounded-md border border-state-success/32 bg-state-success/12 text-state-success"><svg></svg><span>${text}</span></span>`
  const dashboard = `<header><h1>Staff Portal</h1></header><div id="dashboard-divider" class="badge-edge"></div>
    <div id="dashboard-modes" role="group" class="flex rounded-full"><span id="native-tab-highlight" class="absolute pointer-events-none" aria-hidden="true"></span><button aria-pressed="false">Briefing</button><button aria-pressed="false">Console</button><button class="stock-pill" aria-pressed="true">Desk</button></div>
    <button id="portal-settings">Settings</button>
    <a id="dashboard-badge" class="stock-navy" data-identity-plaque="case" href="/panel/users/local?tab=awards"><div class="plaque-in stock-navy"><img src='${seal}' width="50" height="50" alt="Badge"><span class="font-serif text-white">Fixture officer</span><span class="plaque-no">No. 12345</span></div></a>
    <section id="dashboard-card" class="ui-card bg-linear-to-br"><header>Today</header>Dashboard content ${statusChip('case-open', 'Open')}</section>
    <section id="dashboard-waiting" class="rounded-xl native-navy"><header>Waiting on you</header>Nothing is waiting.</section>
    <section class="ui-card"><header><h2 id="dashboard-recent">New since you last looked</h2></header><div class="flex"><button id="recent-everything" class="border-panel-accent">Everything</button><button id="recent-units">Your units</button></div></section>`
  const personnel = `<header class="profile-layout"><div><div class="profile-title">Fixture officer</div><span id="profile-rank" class="rounded-full"><span class="rank-dot"></span>POLICE OFFICER II</span></div>
    <button id="profile-awards" class="plaque plaque--jacket" data-identity-plaque="jacket"><span class="plaque-in"><span id="awards-ornament" class="absolute pointer-events-none" style="background:#696969"><svg></svg></span><img src='${seal}' width="75" height="75" alt="Badge"><span><span id="profile-awards-caption">Awards file</span><small class="profile-muted">No awards on file yet.</small><strong class="nameplate">Fixture officer</strong><span class="plaque-no">No. 12345</span></span></span></button></header>
    <div class="badge-edge"></div>
    <div id="awards-display" class="bg-panel-sunken rounded-lg border"><div><img class="object-contain" src='${seal}' width="75" height="75" alt="Badge"><p>Police Officer</p><h2>Fixture officer</h2></div></div>
    <section class="ui-card"><header>Service record</header><div class="flex"><button>All</button><label id="service-search-frame" class="stock-pill"><svg width="14" height="14" aria-hidden="true"></svg><input id="service-search" placeholder="Search the record"></label></div></section>`
  const pages = {
    '/': '<section class="bg-white"><h1>LSPD Website</h1></section>',
    '/panel/dashboard': dashboard,
    '/panel/users/local': personnel,
    '/panel/manuals/department_manual': `<header><h1>Department Manual</h1><div id="manual-divider" class="badge-edge" aria-hidden="true"></div></header>
    <div id="manual-ack" class="rounded-lg border border-state-success/32 bg-state-success/12"><span class="text-state-success">You signed v3 as read and understood</span></div>
    ${statusChip('manual-active', 'Active')} <span id="manual-version" class="inline-flex rounded bg-panel-raised-2"><svg></svg>Signed v3</span>`,
    '/panel/casefiles/local/detail': `<div class="casefile-v2">
    <button class="cfv2-btn cfv2-sact" aria-haspopup="menu">Select action</button><div role="menu"><button role="menuitem" class="rounded-lg">History</button></div>
    <nav class="cftabs"><button aria-pressed="true"><span class="tic">Icon</span>Overview</button><button>Tasks</button></nav>
    <section class="rst" role="note"><div class="rshd">Why this case is restricted</div></section>
    <div class="pcol"><div class="pb">Case file information <button class="edit">Edit</button></div><div class="pw">Fixture case</div></div>
    <button class="cfcb gold">Submit for review</button>
    <div class="prose"><div class="edit" id="case-authored-card" style="border-radius:9px">Authored content</div></div></div>`,
    '/panel/discussions': `<header id="boards-header"><div class="flex nowrap"><div><nav>Discussions</nav><h1>All boards</h1></div><div class="flex nowrap" id="board-header-actions"><button>Bookmark</button><input type="search" placeholder="Search all boards"><a href="/panel/discussions/boards/local/topics/create">New topic</a></div></div></header>
    <div id="unread-banner" class="border flex nowrap" role="status"><div>Nothing new in the topics you watch or are mentioned in. <a href="/panel/discussions/unread">Show every unread topic</a> · <a href="/panel/discussions/new">New posts</a></div><div>Super Admins and Staff Officers can read every board</div></div>
    <section class="ui-card bg-panel-raised"><header>General</header><a id="board" href="/panel/discussions/boards/local">General Discussion</a></section>`,
    '/panel/discussions/boards/local': '<header><h1>General Discussion</h1><a id="compose" class="inline-flex rounded-full px-3 bg-gold-400" href="/panel/discussions/boards/local/topics/create">New topic</a></header><div id="topic-list" class="overflow-hidden rounded-xl ring-panel-divider native-navy"><div class="grid border-b">Topic</div><a id="topic" target="_blank" href="/panel/discussions/topics/local#p2">Forum topic</a></div>',
    '/panel/discussions/topics/local': `<header><h1>Forum topic</h1></header><div id="archived-notice" class="rounded-xl stock-navy">Archived after 7 idle days. Read-only, still searchable.</div><article id="p2" class="rounded-xl border-panel-divider native-navy"><div class="border-r">Author</div><div class="prose"><p>Department topic text</p><div id="authored-color" class="rounded-xl" style="background:#16243c">Quoted styling</div></div></article><div class="empty-state"><img class="absolute pointer-events-none" id="discussion-seal" src='${seal}' alt="LSPD crest" style="width:200px;height:200px;transform:translateY(-30px)"><p>Nothing said yet</p></div>`,
    '/panel/mail': `<header><h1>Mail</h1><a id="mailboxes" class="inline-flex rounded-full px-3 bg-gold-400" href="#mailboxes">My mailboxes</a></header><div class="relative empty-state"><div id="seal-frame" class="absolute pointer-events-none"><img id="mail-seal" src='${seal}' alt=""></div><p>Select a conversation to read it.</p></div>`,
    '/panel/discussions/boards/local/topics/create': '<header><h1>New topic</h1></header>' + composer,
    '/panel/discussions/search': '<header><h1>Search results</h1></header><table><thead><tr><th>Topics</th></tr></thead><tbody><tr><td>No results</td></tr></tbody></table>',
    '/panel/generators': `<header><h1>Generators</h1></header>
    <section><h2>Recent</h2><a id="arrest-generator" class="group border bg-panel-sunken rounded-lg" href="https://lspd.gta.world/panel/generators/arrest-report">
    <span class="border rounded-lg"><svg aria-hidden="true"></svg></span><span>Arrest Report</span></a></section>`,
    '/panel/generators/arrest-report': `<header><h1>Arrest Report</h1></header>
    <label><svg width="14" height="14"></svg><input id="charge-search" placeholder="Search the Penal Code by code or title"></label>
    <button id="charge-row" class="w-full flex justify-between hover:bg-panel-gold-fill/10"><code class="text-red-300">A 001</code><span>Fixture charge</span><small class="text-panel-muted">Required case</small></button>
    <p id="charge-warning" class="notice text-amber-300">Required case</p>
    <section><h2>Report switches</h2><div id="report-switches" class="grid lg:grid-cols-3"><label><input type="checkbox">Marked unit?</label><label class="pl-5"><input type="checkbox">Slicktop?</label><label><input type="checkbox">In uniform?</label><label class="pl-5"><input type="checkbox">In Metro uniform?</label></div></section>
    <section><button id="generator-preview-toggle" class="group w-full" aria-expanded="true">Preview</button>
    <table class="font-serif bg-white" data-generator-preview><thead><tr><th>Arrest report</th></tr></thead><tbody><tr><td id="charge-preview">No charges</td></tr><tr><td>Fixture officer</td></tr></tbody></table></section>`,
    '/panel/hotline': `<header><h1>Hotline</h1></header>
    <div id="hotline-filters" class="stock-pill"><div role="radiogroup" aria-label="Filter messages by status">
    ${['All', 'Unread', 'Handled', 'Missed', 'Returned'].map((status, index) => `<button class="stock-pill" type="button" role="radio" aria-checked="${index === 0}">${status} <span>0</span></button>`).join('')}
    </div></div>`,
    '/panel/login': `<div id="login-seal-frame"><img src='${seal}' width="114" height="114" alt="LSPD seal" id="login-seal"></div><h1>Department Records Database</h1><div class="rounded-xl stock-navy" id="sign-in-card"><a id="gtaw-login" href="/panel/auth/gtaworld">Login with GTA World</a></div>`
  }
  return `<!doctype html><html data-theme="light" class="light"><head><title>LSPD fixture</title><style>
  :root{--color-panel-raised:rgb(17,29,51)}body{background:rgb(250,250,250)}
  :root[data-theme="light"] #dashboard-modes{background:#293b65}
  #portal-layout{display:flex;min-height:100vh}
  #portal-rail{display:flex;flex:none;align-items:start}
  #fixture-icon-rail,#sidebar-panel{flex:none;width:140px;box-sizing:border-box}
  #portal-content{flex:1;min-width:0}
  #fixture-account-group{position:relative;margin-left:auto;width:38px}
  #fixture-account-menu{position:absolute;left:52px;width:210px}
  .bg-panel-raised{background:var(--color-panel-raised)}
  .bg-panel-sunken{background:#696969;border-radius:8px}
  :root{--color-state-success:#4ade80}
  .text-state-success{color:var(--color-state-success)}
  .border,#manual-ack,.cftabs,.pb,.pw{border:1px solid #aaa}
  .inline-flex{display:inline-flex}
  #manual-ack,.rounded-md,.rounded-lg,.casefile-v2 :is(.rst,.cftabs,.cfv2-btn,.cfcb,.edit,.tic){border-radius:8px}
  .casefile-v2 .pb{border-radius:7px 7px 0 0}
  .casefile-v2 .pw{border-radius:0 0 7px 7px}
  .bg-linear-to-br{background-image:linear-gradient(#172e62,#101a32)}
  .native-navy{background:rgb(23,46,98);border-radius:14px;box-shadow:0 0 0 4px rgb(23,46,98)}
  .stock-navy{background:#16243c;color:white;border-radius:12px;box-shadow:0 1px 6px #081020}
  .stock-pill{position:relative;border-radius:9999px;border:1px solid #bc9d4b;color:#bc9d4b;background:#696969}
  button.stock-pill::before{content:"";position:absolute;inset:0;box-shadow:inset 0 0 0 2px #103b75;background:#143a7499}
  #native-tab-highlight{position:absolute;inset:0;background:#143a7499}
  #dashboard-modes{position:relative}
  .nowrap{white-space:nowrap;flex-wrap:nowrap}
  #unread-banner,#boards-header .flex{gap:8px}
  #board-header-actions input{width:250px}
  .profile-layout{display:grid;grid-template-columns:1fr 1fr;gap:16px;padding:12px}
  #profile-awards{display:flex;gap:12px;align-items:center;padding:10px;border:2px solid #ac7822;background:linear-gradient(#16243c,#0c1425)}
  #profile-awards:hover,#profile-awards .nameplate{background:#696969}
  #profile-awards .plaque-in{position:relative;background:#696969}
  #profile-awards .plaque-in::before,#profile-awards .plaque-in::after{content:"";position:absolute;inset:0;border:3px solid #696969}
  .badge-edge{height:1px;background:linear-gradient(#ffd278,#dbab50)}
  #report-switches{display:grid;grid-template-columns:repeat(3,1fr)}
  #report-switches .pl-5{padding-left:20px}
  #generator-preview-toggle{padding:0;display:block;width:100%;text-align:left}
  #profile-rank{display:inline-flex;align-items:center;gap:5px;padding:3px 6px;border:1px solid #aaa;border-radius:9999px;background:#eaf2ff;color:#101a31}
  .rank-dot{width:6px;height:6px;border-radius:100%;background:#2b7cd9}
  .profile-muted{color:#17233c}
  #drdb-boot{position:fixed;inset:0;z-index:1000;background:radial-gradient(#13244a,#090b12)}
  #native-boot-orb{position:absolute;top:45%;left:45%;width:90px;height:90px;border-radius:100%;background:#fbc448;box-shadow:0 0 60px #ffc64a}
  #login-seal-frame{width:fit-content;background:#e7cb6b55;box-shadow:0 0 25px #ffcc39}
  #login-seal{filter:drop-shadow(0 0 12px #ffc82c)}
  .composer-layout{display:grid;grid-template-columns:minmax(0,3fr) minmax(180px,1fr);gap:12px;padding:12px}
  .composer-layout form{padding:10px}.composer-layout input#topic-title{width:95%}
  .editor-frame,#archived-notice{padding:8px}
  #dashboard-badge{display:inline-block}#dashboard-badge div{padding:8px}
  #dashboard-recent{max-width:12ch;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  .flex{display:flex}
  .notice{color:#ffe39a}.text-red-300{color:#ffc2c2}.text-panel-muted{color:#3a3a3a}
  #generators-link{height:52px;display:flex;align-items:center}
  #latest-notice span,#latest-notice time{color:#121c31;opacity:.55}
  #recruitment[aria-expanded=true],#hotline[aria-expanded=true]{background:var(--color-panel-gold-fill);color:white}
  .bg-gold-400{background:#e4a618;color:white;border-radius:9999px;padding:4px 12px}
  .empty-state{position:relative;overflow:hidden;min-height:126px;display:grid;place-items:center}
  .empty-state p{z-index:1}
  #seal-frame{position:absolute;height:126px;overflow:hidden;opacity:.25}
  #mail-seal{display:block;width:200px;height:200px;transform:translateY(-38px)}
  section,article,table,aside{padding:12px}.ui-card{border-radius:16px;margin:12px}
  form label,form select,form input,form [role="textbox"],form [role="toolbar"]{display:block;margin:4px 0}
  </style></head><body><div id="drdb-boot" role="status" hidden><div id="native-boot-orb"></div></div><div id="app"><div id="portal-layout"><aside id="portal-rail" class="glass-chrome"><div id="fixture-icon-rail"><a href="https://lspd.gta.world/panel/dashboard" id="faction-logo"><img src='${seal}' width="38" height="38" alt="LSPD crest"></a><a id="login" href="/panel/login">Login</a>
  <a id="boards-link" aria-current="page" href="/panel/discussions">All boards</a>
  <a id="dashboard-link" href="/panel/dashboard">Home</a><a id="public-link" href="/">Public website</a><a id="mail-link" href="/panel/mail">Mail</a><a id="profile-link" href="/panel/users/local">Profile</a>
  <button id="recruitment" aria-expanded="true">Recruitment</button><button id="hotline" aria-expanded="true">Hotline</button>
  <a id="generators-link" href="/panel/generators">Generators</a>
  <a id="hotline-link" href="/panel/hotline">Hotline</a>
  <a id="manual-link" href="/panel/manuals/department_manual">Manual</a>
  <a id="case-link" href="/panel/casefiles/local/detail">Case file</a>
  <a id="return-to-mdc" href="https://mdc.gta.world/" target="_blank">MDC <svg class="lucide-external-link"></svg></a>
  <div id="fixture-account-group"><button id="account" aria-label="Account: Fixture user" aria-haspopup="menu"><img src='${seal}' alt=""></button>
  <div role="menu" id="fixture-account-menu" class="absolute left-[52px]" hidden>Profile menu</div></div>
  <form action="/panel/discussions/search"><input id="forum-search" name="q" type="search"><button id="submit-search" class="rounded-md">Search</button></form></div>
  <nav class="sidebar-drawer" id="sidebar-panel"><label id="board-filter-frame"><svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4" fill="none" stroke="currentColor"/><path d="m10 10 4 4" stroke="currentColor"/></svg><input type="search" id="board-filter" placeholder="Find a board" aria-label="Find a board"><kbd>/</kbd></label><div id="board-filter-result">General Discussion</div><a id="latest-notice" aria-current="page"><span><time>Today</time>Latest notice</span></a></nav></aside>
  <div id="portal-content"><main class="panel-enter">${pages[pathname] || ''}</main></div></div><button id="portal-feedback" aria-label="Send feedback" title="Send feedback — drag to move">Feedback</button></div>
  <dialog id="topic-preview"><header>Topic preview</header><form method="dialog"><button class="rounded-md">Close</button></form></dialog>
  <script>
    document.getElementById('charge-row')?.addEventListener('click',()=>document.getElementById('charge-preview').textContent='Fixture charge');
    document.getElementById('generator-preview-toggle')?.addEventListener('click',event=>{
      const button=event.currentTarget;
      const expanded=button.getAttribute('aria-expanded')==='true';
      button.setAttribute('aria-expanded',String(!expanded));
      button.nextElementSibling.hidden=expanded;
    });
    const hotlineFilters=document.querySelectorAll('#hotline-filters button');
    hotlineFilters.forEach(button=>button.addEventListener('click',()=>hotlineFilters.forEach(item=>item.setAttribute('aria-checked',String(item===button)))));
    document.getElementById('preview')?.addEventListener('click',()=>document.getElementById('topic-preview').showModal());
    document.getElementById('portal-settings')?.addEventListener('click',()=>{
      document.body.insertAdjacentHTML('beforeend', '<dialog id="site-settings"><header>Settings</header><section><h2>Appearance</h2><p>Theme for this browser</p><div id="website-theme-options"><button>Dark</button><button>Light</button><button>System</button></div></section><section><h2>Search</h2><label><input id="search-on-enter" type="checkbox">Search when I press Enter</label></section><form method="dialog"><button>Close</button></form></dialog>');
      document.getElementById('site-settings').showModal();
    });
    const filter = document.getElementById('board-filter');
    document.addEventListener('keydown', event => { if (event.key === '/') { event.preventDefault(); filter.focus() } });
    filter.addEventListener('input', () => { const row = document.getElementById('board-filter-result'); row.hidden = !row.textContent.toLowerCase().includes(filter.value.toLowerCase()) });
  </script>
  </body></html>`
}

async function verifyLspd({shell,until,guest,webContents,output}) {
  const opening = await shell(`showTab('mdc');setTheme('p1');document.getElementById('tab-lspd').click();getComputedStyle(portalLoading).display`)
  assert.equal(opening, 'grid', 'the MDC loading surface appears when opening Portal')
  const g = webContents.fromId(await shell(`lspd.el.getWebContentsId()`))
  const read = (code) => g.executeJavaScript(code, true)
  const skin = () => read('document.documentElement.dataset.mdtLspdSkin')
  const ready = (path) => until(async () => g.getURL().startsWith('https://lspd.gta.world') &&
    new URL(g.getURL()).pathname === path && !g.isLoading() && await skin(), path)
  const style = (selector, prop) => read(`getComputedStyle(document.querySelector(${JSON.stringify(selector)}))[${JSON.stringify(prop)}]`)
  const index = '/panel/discussions'
  const board = index + '/boards/local'
  const topic = index + '/topics/local'
  await ready(index)
  await until(async () => await skin() === 'p1', 'Portal uses PatrolOne skin')
  assert.equal(await style('.ui-card', 'borderRadius'), '2px')
  assert.notEqual(g.session, (await guest()).session, 'LSPD session is isolated from MDC and Penal Code')
  assert.ok(await shell(`activeView()===lspd.el && !document.getElementById('lspd-bar') && pcBar.classList.contains('hidden') && getComputedStyle(quickBar).display==='none'`))
  await until(() => shell(`portalLoading.classList.contains('hidden') && lspd.status==='Portal'`), 'loading clears and status settles')
  assert.ok(await shell(`el('tab-lspd').textContent==='Portal' && !document.getElementById('lspd-browser')`))
  assert.equal(await shell(`el('tab-mdc').textContent`), 'Database')
  assert.deepEqual(await shell(`Array.from(el('p1-actions').children).filter(button=>button.getClientRects().length).map(button=>button.textContent.trim())`), ['Back', 'Forward', 'Reload', 'Emergency Map', 'Paperwork'])
  assert.equal(await style('#recruitment', 'backgroundColor'), 'rgba(0, 0, 0, 0)', 'expanded Recruitment drawer is not marked current')
  assert.equal(await style('#hotline', 'backgroundColor'), 'rgba(0, 0, 0, 0)', 'expanded Hotline drawer is not marked current')
  assert.equal(await style('#latest-notice time', 'color'), await style('#latest-notice', 'color'), 'selected notices keep readable nested text')
  assert.equal(await style('#latest-notice span', 'opacity'), '1')
  assert.equal(await style('#faction-logo', 'transitionProperty'), 'none')
  const railOnRight = () => read(`document.querySelector('#portal-rail').getBoundingClientRect().left > document.querySelector('main').getBoundingClientRect().left`)
  const drawerBeforeIcons = () => read(`document.querySelector('#sidebar-panel').getBoundingClientRect().left < document.querySelector('#fixture-icon-rail').getBoundingClientRect().left`)
  const selectOption = (key, value) => shell(`(() => {const select=dialogBody.querySelector('[data-portal-opt="${key}"]'); select.value='${value}';select.dispatchEvent(new Event('change'));return localStorage.getItem('mdc.${key}')})()`)
  const compactOption = () => shell(`dialogBody.querySelector('[data-opt="portalCompactNav"]').click(); localStorage.getItem('mdc.portalCompactNav')`)
  await shell(`showOptions();void 0`)
  assert.equal(await railOnRight(), false)
  const normalRailHeight = Number.parseFloat(await style('#generators-link', 'height'))
  assert.equal(await selectOption('portalNavSide', 'right'), 'right')
  await until(railOnRight, 'Portal navigation moves to the right')
  assert.ok(await drawerBeforeIcons(), 'the drawer stays between the content and the icon rail')
  assert.ok(await read(`(() => {
    const menu=document.getElementById('fixture-account-menu');menu.hidden=false;
    const inside=menu.getBoundingClientRect().right<=document.getElementById('account').getBoundingClientRect().left+1;
    menu.hidden=true;return inside;
  })()`), 'the account menu opens inward on the right edge')
  assert.equal(await compactOption(), '1')
  await until(async () => Number.parseFloat(await style('#generators-link', 'height')) < normalRailHeight, 'compact layout makes rail items shorter')
  assert.equal(await selectOption('portalStart', 'generators'), 'generators')
  assert.equal(await shell(`portalStartAddress()`), 'https://lspd.gta.world/panel/generators')
  assert.equal(new URL(g.getURL()).pathname, index, 'appearance settings keep the current Portal page open')
  assert.equal(await selectOption('portalNavSide', 'left'), 'left')
  assert.equal(await compactOption(), '0')
  assert.equal(await selectOption('portalStart', 'discussions'), 'discussions')
  await shell(`closeDialog();void 0`)
  await until(async () => !(await railOnRight()), 'Portal navigation returns to the left')
  assert.ok(await shell(`el('p1a-back').disabled && el('p1a-forward').disabled`), 'bottom navigation tracks the Portal history')
  assert.equal(await style('#portal-feedback', 'display'), 'none', 'Portal feedback launcher is hidden')
  assert.equal(await read(`document.documentElement.dataset.theme`), 'dark', 'stored site Light theme is neutralized')
  assert.equal(await style('#native-boot-orb', 'visibility'), 'hidden', 'native spinner artwork is replaced')
  assert.equal(await read(`getComputedStyle(document.querySelector('#drdb-boot'), '::before').content`), '"Opening Portal…"')
  await read(`document.getElementById('drdb-boot').hidden=false;void 0`)
  fs.writeFileSync(path.join(output, 'portal-native-loader.png'), (await g.capturePage()).toPNG())
  await read(`document.getElementById('drdb-boot').hidden=true;void 0`)
  const bounds = await read(`(() => {
    const panel=document.querySelector('main');panel.style.maxInlineSize='380px';
    const selectors=['#boards-header','#board-header-actions','#unread-banner'];
    const result=selectors.map(selector=>{const node=document.querySelector(selector);return node.scrollWidth-node.clientWidth});
    panel.style.removeProperty('max-inline-size');return result
  })()`)
  assert.ok(bounds.every((overflow) => overflow <= 1), 'Boards header and notice stay within a narrow content panel: ' + bounds.join(', '))
  assert.equal(await style('#boards-header', 'marginBottom'), '12px', 'Boards strip separates the header from the notice')

  const mdcState = await shell(`({page:activePageId,count:pages.length,url:wv.getURL()})`)
  await read(`document.getElementById('return-to-mdc').click()`)
  await until(() => shell(`activeTab==='mdc'`), 'Portal MDC link activates the existing client tab')
  assert.deepEqual(await shell(`({page:activePageId,count:pages.length,url:wv.getURL()})`), mdcState)
  await shell(`showTab('lspd')`)
  assert.ok(parseFloat(await style('#board-filter-frame', 'borderTopWidth')) > 0)
  assert.equal(await style('#board-filter', 'borderTopWidth'), '0px', 'board filter renders as one control')
  assert.equal(await style('#board-filter', 'backgroundColor'), 'rgba(0, 0, 0, 0)')
  await read(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'/'}));void 0`)
  assert.ok(await read(`document.activeElement.id==='board-filter'`), 'native slash shortcut still focuses the search')
  assert.notEqual(await style('#board-filter-frame', 'boxShadow'), 'none', 'visible focus moves to the search frame')
  await read(`const query=document.activeElement;query.value='no match';query.dispatchEvent(new Event('input',{bubbles:true}));void 0`)
  assert.equal(await read(`document.getElementById('board-filter-result').hidden`), true, 'filter events stay native')

  await read(`document.getElementById('board').click()`)
  await ready(board)
  assert.equal(await style('#topic-list', 'boxShadow'), 'none', 'old topic list ring removed')
  assert.equal(await style('#compose', 'borderRadius'), '2px', 'New topic anchor gets MDC button shape')
  await read(`document.getElementById('topic').click()`)
  await ready(topic)
  assert.equal(await shell(`shareableLspdAddress()`), 'https://lspd.gta.world' + topic + '#p2')
  assert.equal(await style('#p2', 'borderRadius'), '2px', 'topic posts use the same card frame')
  assert.ok(await read(`(() => {const image=document.querySelector('#discussion-seal');const seal=image.getBoundingClientRect();const frame=image.parentElement.getBoundingClientRect();return seal.height>0 && seal.top>=frame.top+5 && seal.bottom<=frame.bottom-5})()`), 'the topic empty-state seal fits with space above and below')
  await until(() => read(`document.getElementById('archived-notice').hasAttribute('data-mdt-portal-surface')`), 'native archive surface detected')
  assert.equal(await style('#archived-notice', 'borderRadius'), '2px')
  assert.notEqual(await style('#archived-notice', 'backgroundColor'), 'rgb(22, 36, 60)')
  await read(`document.getElementById('archived-notice').insertAdjacentHTML('afterend','<div id="late-stock-panel" class="rounded-xl stock-navy">Updated notice</div>')`)
  await until(() => read(`document.getElementById('late-stock-panel').hasAttribute('data-mdt-portal-surface')`), 'late stock surface restyled')
  assert.equal(await style('#authored-color', 'backgroundColor'), 'rgb(22, 36, 60)', 'author-selected colors remain in post content')
  await until(() => shell(`!el('p1a-back').disabled`), 'Back is enabled after opening a topic')
  await shell(`el('p1a-back').click()`)
  await ready(board)
  await until(() => shell(`!el('p1a-forward').disabled`), 'Forward is enabled after going back')
  await shell(`el('p1a-forward').click()`)
  await ready(topic)
  await read(`window.beforePortalReload=true;void 0`)
  await shell(`el('p1a-reload').click()`)
  await until(() => read(`!window.beforePortalReload && document.readyState==='complete'`), 'Reload refreshes the Portal tab')

  await shell(`showTab('penal');document.getElementById('tab-lspd').click()`)
  assert.equal(new URL(g.getURL()).pathname, topic, 'returning to LSPD keeps the open page')
  await read(`document.getElementById('forum-search').value='manual';document.getElementById('submit-search').click()`)
  await ready(index + '/search')
  assert.equal(new URL(g.getURL()).searchParams.get('q'), 'manual')
  await read(`history.pushState({}, '', '/panel/discussions/search?q=manual&status=archived')`)
  assert.equal(await skin(), 'p1', 'same-document navigation retains theme')
  await read(`history.back()`)
  await until(() => read(`!location.search.includes('archived')`), 'same-document back')
  await read(`document.getElementById('login').click()`)
  await ready('/panel/login')
  await until(async () => await skin() === 'p1', 'native Portal login is themed')
  assert.ok(await read(`!!document.getElementById('gtaw-login')`), 'native OAuth link stays available')
  assert.equal(await style('#login-seal', 'filter'), 'none', 'login seal drops the gold halo')
  assert.equal(await style('#login-seal-frame', 'backgroundColor'), 'rgba(0, 0, 0, 0)', 'login seal backing is transparent')
  assert.equal(await style('#sign-in-card', 'borderRadius'), '2px', 'GTA World sign-in uses the MDC card style')
  await read(`document.getElementById('dashboard-link').click()`)
  await ready('/panel/dashboard')
  await until(async () => await style('#dashboard-card', 'backgroundImage') === 'none', 'dashboard gradients replaced')
  assert.equal(await style('#dashboard-divider', 'backgroundColor'), 'rgb(0, 0, 0)', 'PatrolOne Home divider is black')
  assert.equal(await style('#dashboard-divider', 'backgroundImage'), 'none')
  assert.equal(await style('#case-open', 'borderRadius'), '2px')
  assert.equal(await style('#case-open', 'color'), 'rgb(33, 103, 64)', 'Home case status uses readable success ink')
  assert.equal(await style('#dashboard-waiting', 'borderRadius'), '2px', 'dashboard cards share MDC framing')
  assert.equal(await style('#dashboard-modes .stock-pill', 'borderRadius'), '2px', 'Desk uses the same shape as its neighboring switches')
  assert.equal(await style('#dashboard-recent', 'whiteSpace'), 'normal', 'dashboard heading is allowed to wrap')
  await until(() => read(`!!document.querySelector('[data-mdt-portal-recent-tabs]')`), 'legacy dashboard filters styled')
  assert.ok(Math.abs(parseFloat(await style('#recent-everything', 'width')) - parseFloat(await style('#recent-units', 'width'))) < 1)
  assert.equal(await style('#recent-everything', 'height'), await style('#recent-units', 'height'))
  assert.notEqual(await style('#recent-everything', 'backgroundColor'), await style('#recent-units', 'backgroundColor'))
  assert.notEqual(await style('#recent-everything', 'backgroundColor'), 'rgb(0, 0, 0)')
  const getPlaqueFrame = (selector) => Promise.all(
    ['backgroundImage', 'borderTopColor', 'borderTopWidth', 'borderRadius'].map((property) => style(selector, property))
  )
  const getPlaqueStyle = async (selector) => ({
    frame: await getPlaqueFrame(selector),
    inner: await getPlaqueFrame(selector + ' > .plaque-in')
  })
  const homePlaques = { p1: await getPlaqueStyle('#dashboard-badge') }
  const homeSerial = await getPlaqueFrame('#dashboard-badge .plaque-no')
  await read(`document.getElementById('portal-settings').click()`)
  await until(() => read(`!document.getElementById('website-theme-options').getClientRects().length`), 'website theme selector is removed from Settings')
  assert.ok(await read(`document.getElementById('search-on-enter').getClientRects().length>0`), 'unrelated Portal site settings remain available')
  await read(`document.querySelector('#site-settings button[type="submit"], #site-settings form button').click();document.documentElement.dataset.theme='light';void 0`)
  await until(() => read(`document.documentElement.dataset.theme === 'dark'`), 'native theme changes do not override the app')
  assert.equal(await style('#native-tab-highlight', 'display'), 'none', 'the native moving tab highlight is suppressed')
  for (const theme of ['aero', 'aerolapd', 'aerodark']) {
    const expected = await shell(`setTheme('${theme}');(() => {
      const sample = document.body.appendChild(document.createElement('span'));
      const props = getComputedStyle(document.body);
      const background = (name) => {sample.style.background=props.getPropertyValue(name);return getComputedStyle(sample).backgroundImage};
      sample.style.color=props.getPropertyValue('--cad-nav-ink');
      const styles={button:background('--cad-glass'), selected:background('--cad-selected'), ink:getComputedStyle(sample).color};
      sample.remove();return styles;
    })()`)
    await until(async () => await skin() === theme, theme + ': Aero button palette')
    homePlaques[theme] = await getPlaqueStyle('#dashboard-badge')
    assert.ok(await shell(`(() => {
      const title=getComputedStyle(document.querySelector('.titlebar')).backgroundColor;
      const menu=getComputedStyle(el('menubar'));
      const tabs=getComputedStyle(el('tabs'));
      const seam=menu.backgroundImage.match(/rgb\\([^)]+\\)/g);
      return seam[0]===title && tabs.backgroundImage.includes(seam[1]) && menu.borderBottomColor==='rgba(0, 0, 0, 0)';
    })()`), theme + ': title, menu and tab backgrounds share adjoining colors')
    assert.equal(await style('#dashboard-modes button:first-of-type', 'backgroundImage'), expected.button)
    assert.equal(await style('#dashboard-modes .stock-pill', 'backgroundImage'), expected.selected)
    assert.equal(await style('#dashboard-modes .stock-pill', 'color'), expected.ink)
    assert.equal(await read(`getComputedStyle(document.querySelector('#dashboard-modes .stock-pill'),'::before').backgroundColor`), 'rgba(0, 0, 0, 0)')
    await read(`new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))`)
    fs.writeFileSync(path.join(output, 'portal-' + theme + '-dashboard.png'), (await g.capturePage()).toPNG())
  }
  await shell(`setTheme('p1')`)
  await read(`document.getElementById('profile-link').click()`)
  await ready('/panel/users/local')
  await until(() => read(`document.getElementById('profile-rank').hasAttribute('data-mdt-portal-rank')`), 'profile rank style detected')
  assert.equal(await style('#service-search', 'borderTopWidth'), '0px', 'service record search has one border')
  assert.equal(await style('#service-search-frame', 'borderRadius'), '2px', 'service record search uses the app shape')
  assert.deepEqual(await getPlaqueStyle('#profile-awards'), homePlaques.p1, 'PatrolOne Awards File plaque matches Home')
  assert.deepEqual(await getPlaqueFrame('#profile-awards .plaque-no'), homeSerial, 'serial number frame matches Home')
  assert.equal(await style('#profile-awards', 'paddingTop'), '0px', 'no rim between the inner panel and the outer border')
  assert.equal(await style('#profile-awards .plaque-in', 'borderTopWidth'), '0px', 'there is one plaque border')
  assert.deepEqual(await read(`['::before','::after'].map(pseudo => getComputedStyle(document.querySelector('#profile-awards .plaque-in'), pseudo).content)`), ['none', 'none'], 'native inner frame layers are disabled')
  assert.equal(await style('#awards-display', 'backgroundColor'), 'rgb(255, 255, 255)', 'the Awards File display uses white')
  assert.equal(await style('#awards-display', 'borderRadius'), '2px')
  assert.notEqual(homePlaques.p1.inner[0], 'none', 'PatrolOne draws the shared gradient on the inner panel')
  assert.equal(await style('.badge-edge', 'backgroundColor'), 'rgb(0, 0, 0)', 'PatrolOne profile divider is black')
  for (const [theme, field] of [['aero','rgb(255, 255, 255)'], ['aerolapd','rgb(8, 23, 74)'], ['aerodark','rgb(30, 30, 30)']]) {
    await shell(`setTheme('${theme}')`)
    await until(async () => await skin() === theme, theme + ': profile plaque palette')
    assert.deepEqual(await getPlaqueStyle('#profile-awards'), homePlaques[theme], theme + ': profile plaque matches Home')
    assert.equal(await style('#awards-display', 'backgroundColor'), field)
  }
  await shell(`setTheme('p1')`)
  assert.equal(await style('#awards-ornament', 'visibility'), 'hidden')
  assert.equal(await style('#profile-awards', 'borderRadius'), '2px')
  assert.equal(await style('#profile-rank', 'borderRadius'), '2px')
  assert.equal(await style('#profile-awards-caption', 'color'), await style('body', 'color'), 'profile awards caption follows app contrast')
  await read(`new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))`)
  fs.writeFileSync(path.join(output, 'portal-profile.png'), (await g.capturePage()).toPNG())
  await read(`document.getElementById('mail-link').click()`)
  await ready('/panel/mail')
  await until(async () => await style('#mail-seal', 'objectFit') === 'contain', 'mail seal fits empty state')
  const sealGeometry = await read(`(() => {
    const frame=document.getElementById('seal-frame').getBoundingClientRect()
    const seal=document.getElementById('mail-seal').getBoundingClientRect()
    return seal.top >= frame.top && seal.bottom <= frame.bottom && seal.left >= frame.left && seal.right <= frame.right
  })()`)
  assert.ok(sealGeometry, 'decorative seal is fully inside its visible area')
  assert.equal(await style('#account img', 'borderRadius'), '50%', 'account portrait remains round')
  assert.equal(await style('#account', 'appearance'), 'none', 'account control has no native square backing')
  assert.equal(await style('#account', 'width'), '38px', 'account trigger has consistent dimensions')
  assert.equal(await style('#mailboxes', 'borderRadius'), '2px', 'mailbox action uses MDC button shape')
  await read(`document.getElementById('public-link').click()`)
  await ready('/')
  await read(`document.getElementById('boards-link').click()`)
  await ready(index)
  await read(`document.getElementById('board').click()`)
  await ready(board)
  await read(`document.getElementById('compose').click()`)
  await ready(board + '/topics/create')
  await read(`document.getElementById('topic-title').value = 'Fixture draft';document.getElementById('preview').click();void 0`)

  for (const theme of ['p1', 'p1dark', 'aero', 'aerolapd', 'aerodark', 'off']) {
    const expected = await shell(`setTheme('${theme}');(() => {
      const style = getComputedStyle(document.body)
      const sample = document.createElement('div'); document.body.append(sample)
      const color = (name) => { sample.style.color = style.getPropertyValue('--'+name); return getComputedStyle(sample).color }
      const colors = {panel:color('panel'),field:color('field'),ink:color('text'),primary:view.theme==='p1'?'rgb(36, 79, 120)':color('sel')}; sample.remove();return colors
    })()`)
    await until(async () => await skin() === theme && await style('body', 'backgroundColor') === expected.panel, theme + ': page matches MDC')
    for (const field of ['#topic-title', '#topic-type', '#topic-editor', '#topic-preview']) {
      assert.equal(await style(field, 'backgroundColor'), expected.field, theme + ': ' + field + ' surface')
      assert.equal(await style(field, 'color'), expected.ink, theme + ': ' + field + ' text')
    }
    assert.equal(await style('#topic-title', 'borderRadius'), '2px')
    assert.equal(await style('#composer', 'backgroundColor'), expected.field, theme + ': composer panel')
    assert.equal(await style('#topic-audience', 'backgroundColor'), expected.field, theme + ': audience panel')
    assert.ok(parseFloat(await style('#editor-frame', 'borderTopWidth')) > 0, theme + ': one editor frame')
    assert.equal(await style('#topic-editor', 'borderRightWidth'), '0px', theme + ': no nested editor outline')
    assert.equal(await style('#board-filter-frame', 'backgroundColor'), expected.field, theme + ': joined sidebar filter')
    assert.notEqual(await style('#boards-link', 'boxShadow'), 'none', theme + ': selected navigation accent')
    assert.equal(await style('#boards-link', 'color'), expected.ink, theme + ': selected navigation foreground')
    assert.equal(await style('#composer button[type="submit"]', 'backgroundColor'), expected.primary, theme + ': primary action')
    assert.equal(await style('#drdb-boot', 'backgroundColor'), expected.panel, theme + ': native loading overlay')
    assert.equal(await style('#topic-preview button', 'borderRadius'), '2px', theme + ': teleported dialog control')
    assert.ok(await shell(`el('p1a-reload').getClientRects().length > 0`), theme + ': bottom navigation is visible')
    assert.ok(await read(`document.getElementById('topic-preview').open && document.getElementById('topic-title').value==='Fixture draft'`), theme + ': live draft and modal retained')
    fs.writeFileSync(path.join(output, 'portal-' + theme + '-form.png'), (await g.capturePage()).toPNG())
    console.log('PASS Portal ' + theme + ' page, form fields, rich text editor and dialog')
  }
  await read(`document.querySelector('#topic-preview button').click();document.getElementById('topic-type').selectedIndex=1;void 0`)
  assert.ok(await read(`!document.getElementById('topic-preview').open && document.getElementById('topic-type').value==='Out of character'`))
  await shell(`el('p1a-map').click()`)
  await until(async () => {
    if (await shell(`activeTab`) !== 'mdc') return false
    const database = await guest()
    return !database.isLoading() && new URL(database.getURL()).pathname === '/map/emergency'
  }, 'Emergency Map finishes loading in the existing Database tab')
  await shell(`showTab('lspd')`)
  assert.equal(new URL(g.getURL()).pathname, board + '/topics/create', 'Portal stays on its current page')
  for (const tab of ['lspd', 'mdc', 'penal', 'depa', 'shaft']) {
    await shell(`showTab('${tab}');el('p1a-paperwork').click()`)
    await ready('/panel/generators')
    assert.equal(await shell(`activeTab`), 'lspd', tab + ': Paperwork opens Portal Generators')
  }
  await shell(`setTheme('off');showTab('mdc')`)
  const database = await guest()
  await database.executeJavaScript(`document.querySelector('.sidebar a[href="/paperwork"]').click();void 0`)
  await until(() => shell(`activeTab==='lspd'`), 'Original MDC sidebar Paperwork opens Portal Generators')
  await ready('/panel/generators')
  assert.equal(new URL(database.getURL()).pathname, '/map/emergency', 'Paperwork preserves the Database page')
  assert.equal(await style('#arrest-generator', 'borderRadius'), '2px', 'Recent generator links use the standard corners')
  assert.equal(await style('#arrest-generator > span.border', 'borderRadius'), '2px', 'Recent generator icons use the same corners')
  await read(`document.getElementById('arrest-generator').click()`)
  await ready('/panel/generators/arrest-report')
  for (const theme of ['p1', 'p1dark', 'aero', 'aerolapd', 'aerodark', 'off']) {
    await shell(`setTheme('${theme}')`)
    await until(async () => await skin() === theme, theme + ': generator skin')
    assert.notEqual(await style('#charge-row', 'backgroundColor'), 'rgb(0, 0, 0)', theme + ': available charges do not look selected')
    assert.equal(await style('#charge-row', 'color'), await style('body', 'color'), theme + ': readable charge text')
    assert.equal(await style('#charge-search', 'borderTopWidth'), '0px', theme + ': single search frame')
    assert.notEqual(await style('#charge-warning', 'color'), 'rgb(255, 227, 154)', theme + ': status uses accessible theme text')
    assert.equal(await style('#charge-preview', 'backgroundColor'), 'rgb(255, 255, 255)', theme + ': paper preview is white')
  }
  await read(`document.querySelector('#charge-row').click()`)
  assert.equal(await read(`document.querySelector('#charge-preview').textContent`), 'Fixture charge')
  assert.ok(await read(`Array.from(document.querySelectorAll('#report-switches label')).every(label=>Math.abs(label.getBoundingClientRect().left-label.firstElementChild.getBoundingClientRect().left)<1)`), 'checkboxes align without per-item indents')
  assert.equal(await style('#generator-preview-toggle', 'paddingInlineStart'), '10px')
  await read(`document.getElementById('generator-preview-toggle').click()`)
  assert.equal(await read(`document.querySelector('[data-generator-preview]').hidden`), true, 'Preview still collapses')
  await shell(`setTheme('aerolapd')`)
  await read(`document.getElementById('hotline-link').click()`)
  await ready('/panel/hotline')
  assert.equal(await style('#hotline-filters', 'borderRadius'), '2px')
  assert.equal(await style('#hotline-filters [role="radiogroup"]', 'borderTopWidth'), '0px', 'Hotline has one filter frame')
  assert.equal(await style('#hotline-filters button', 'backgroundImage'), 'none')
  await read(`document.querySelectorAll('#hotline-filters button')[1].click()`)
  assert.equal(await read(`document.querySelector('#hotline-filters [aria-checked="true"]').textContent.trim()`), 'Unread 0')
  await read(`document.getElementById('manual-link').click()`)
  await ready('/panel/manuals/department_manual')
  for (const [theme, ink] of [['p1', 'rgb(33, 103, 64)'], ['aerolapd', 'rgb(154, 226, 178)']]) {
    await shell(`setTheme('${theme}')`)
    await until(async () => await skin() === theme, theme + ': Manual status style')
    assert.equal(await style('#manual-active', 'color'), ink)
    assert.equal(await style('#manual-ack .text-state-success', 'color'), ink)
    assert.equal(await style('#manual-ack', 'borderLeftColor'), ink)
    assert.equal(await style('#manual-divider', 'backgroundImage') === 'none', theme === 'p1')
    if (theme === 'p1') assert.equal(await style('#manual-divider', 'backgroundColor'), 'rgb(0, 0, 0)', 'PatrolOne also replaces dividers inside headers')
    for (const control of ['#manual-active', '#manual-ack', '#manual-version']) assert.equal(await style(control, 'borderRadius'), '2px')
  }
  await read(`document.getElementById('case-link').click()`)
  await ready('/panel/casefiles/local/detail')
  for (const control of ['.cftabs', '.rst', '.cfv2-sact', '.cfcb', '.pb .edit', '[role="menuitem"]']) assert.equal(await style(control, 'borderRadius'), '2px')
  assert.equal(await style('.pb', 'borderRadius'), '2px 2px 0px 0px')
  assert.equal(await style('.pw', 'borderRadius'), '0px 0px 2px 2px')
  assert.equal(await style('#case-authored-card', 'borderRadius'), '9px')
  await shell(`setTheme('p1')`)
  await shell(`showTab('mdc')`)
  assert.equal(await shell(`document.body.classList.contains('portal-active')`), false)
  console.log('PASS Portal session, navigation preferences, Paperwork routes, generator preview and charge entry')
  return 130
}

module.exports = {workspaceFixture,forumFixture,verifyWorkspace,verifyPenal,lspdFixture,verifyLspd}
