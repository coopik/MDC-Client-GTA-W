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
    <a id="pending-case" class="group" href="/panel/casefiles/local/detail"><span class="group-hover:text-gold-200">Pending case title</span><span data-case-lead>Lead</span></a>
    <p>Lead: <span id="desk-rank" data-test="rank-badge" class="inline-flex rounded-md ring-1" style="color:rgb(61,158,255)">PO II</span> Fixture officer</p>
    <div class="ctb"><div class="card" data-my-contributions-card><div class="card-h">My Contributions</div></div></div>
    <section id="dashboard-waiting" class="rounded-xl native-navy"><header>Waiting on you</header>Nothing is waiting.</section>
    <section class="ui-card"><header><h2 id="dashboard-recent">New since you last looked</h2></header><div class="flex"><button id="recent-everything" class="border-panel-accent">Everything</button><button id="recent-units">Your units</button></div></section>`
  const personnel = `<header class="profile-layout"><div><div class="profile-title">Fixture officer</div><span id="profile-rank" class="rounded-full"><span class="rank-dot"></span>POLICE OFFICER II</span></div>
    <button id="profile-awards" class="plaque plaque--jacket" data-identity-plaque="jacket"><span class="plaque-in"><span id="awards-ornament" class="absolute pointer-events-none" style="background:#696969"><svg></svg></span><img src='${seal}' width="75" height="75" alt="Badge"><span><span id="profile-awards-caption">Awards file</span><small class="profile-muted">No awards on file yet.</small><strong class="nameplate">Fixture officer</strong><span class="plaque-no">No. 12345</span></span></span></button></header>
    <div class="badge-edge"></div>
    <div id="awards-display" class="bg-panel-sunken rounded-lg border"><div><img class="object-contain" src='${seal}' width="75" height="75" alt="Badge"><p>Police Officer</p><h2>Fixture officer</h2></div></div>
    <section class="ui-card"><header>Service record</header><div class="flex"><button>All</button><label id="service-search-frame" class="stock-pill"><svg width="14" height="14" aria-hidden="true"></svg><input id="service-search" placeholder="Search the record"></label></div></section>`
  const casePath = '/panel/casefiles/local/detail'
  const caseDrawer = `<div class="casefile-v2 cfv2-layer"><aside role="dialog" aria-label="Persons of Interest" data-v2-drawer>
    <label class="psearch"><svg width="14" height="14" aria-hidden="true"></svg><input data-v2-register-search placeholder="Search people"></label>
    <select class="sel"><option>By role</option></select><button class="btn pri" data-v2-record>Record someone</button>
    <div class="pchips" role="group" aria-label="Filter by role"><button class="pchip on" aria-pressed="true">Anyone</button><button class="pchip" aria-pressed="false">Subject</button></div>
    <section class="pgrp2" data-v2-register-list><div class="prow2" data-v2-register-row>
    <span class="prl r-involved_officer toned">Involved officer</span><span class="plinks"><a class="lk" href="#mdc">MDC</a></span></div></section>
    <button class="btn pri" data-v2-drawer-done>Done</button></aside></div>`
  const pages = {
    '/panel/changelogs/local': `<header><h1>Bureau changelog</h1></header>
    <span data-changelog-unit class="inline-flex rounded-md border border-state-neutral/32 text-state-neutral">Operations - South Bureau</span>
    <article data-entry><span data-entry-new class="rounded-md text-gold-200">New</span>
    <span data-entry-voice data-kind="ooc" class="rounded-md text-cat-violet">OOC</span>
    <span data-entry-title>Bureau update</span></article>`,
    '/': '<section class="bg-white"><h1>LSPD Website</h1></section>',
    '/panel/dashboard': dashboard,
    '/panel/dashboard/console': `<div data-view-root="console"><section class="border"><header>Quick Access</header>
    <div data-quick-group><div>Recently used</div><ul style="display:grid;grid-template-columns:minmax(0,220px);gap:0;padding:0">
      <li class="border" style="display:flex;align-items:center;gap:0;padding:0"><a data-quick-tile style="flex:1" href="#form">Recent form</a><button data-form-bookmark>Bookmark</button></li>
    </ul></div>
    <div data-quick-group><div>Most used</div><ul style="display:grid;grid-template-columns:minmax(0,220px);gap:0;padding:0">
      <li class="border" style="display:flex;align-items:center;gap:0;padding:0"><a data-quick-tile style="flex:1" href="#form">Frequent form</a><button data-form-bookmark>Bookmark</button></li>
    </ul></div></section></div>`,
    '/panel/users/local': personnel,
    '/panel/personnel-record': `<header><h1>Personnel Record</h1>
    <span class="rounded-md text-state-success ring-1 ring-state-success/32">Active</span><button style="height:32px">Update record</button></header>`,
    '/panel/training/files/local': `<header><h1>Training file</h1></header>
    <div data-file-view-switch class="rounded-lg border"><button aria-pressed="true">Training criteria</button><button aria-pressed="false">Linked forms</button></div>
    <div data-template-intro class="manual-prose rounded-lg border">Training criteria introduction</div>
    <ul data-criteria-columns class="rounded-lg border"><li><div data-criterion-exam-row class="rounded-md border">Required exam</div></li></ul>`,
    '/panel/contributions/mine': `<div class="ctb"><div class="seg"><button>December</button><button>All time</button></div>
    <div class="card" data-my-contributions-card><div class="card-h">My Contributions</div></div>
    <div class="on-desktop"><div class="cols"><div class="card"><div class="card-h">By Record Type</div><p>A record type</p><span class="pill">Counted</span></div>
    <div class="card"><div class="card-h">By Week</div><p>Weekly chart</p></div></div></div></div>`,
    '/panel/contributions/local/file': `<div data-import-entry style="display:grid;grid-template-columns:180px 92px;gap:8px">
    <div><label for="entry-option">What you did</label><select id="entry-option" data-entry-option onchange="document.getElementById('entry-points').value=3">
    <option value="">Pick what you did…</option><option value="exercise">Host a training exercise</option></select></div>
    <div><label for="entry-points">Points</label><input id="entry-points" type="number" data-entry-points min="1" value="1"></div></div>`,
    '/panel/training/courses': `<button type="button" role="switch" aria-checked="false" onclick="this.setAttribute('aria-checked','true')"><span class="rounded-full" aria-hidden="true"></span></button>
    <button data-course-card type="button" onclick="document.querySelector('[data-course-panel]').hidden=false">
      Course <span data-pill data-course-gives>Qualification</span><span data-course-status>Open for all</span>
    </button><template id="course-drawer"><aside role="dialog" data-course-panel hidden>
      <header><h2>Course</h2><button data-course-panel-close type="button">×</button></header>
      <div><details data-course-intro><summary style="padding:0">Read the introduction</summary><div class="manual-prose">Introduction</div></details></div>
      <footer data-course-enrolment><button class="ui-button rounded-full" style="appearance:button" data-variant="primary" type="button"><span class="ui-button__label">Start it</span></button></footer>
    </aside></template><script>document.body.append(document.getElementById('course-drawer').content.cloneNode(true))</script>`,
    '/panel/vacancies': `<span data-assignment-badge data-kind="primary">Primary</span><span data-assignment-badge data-kind="secondary">Secondary</span>`,
    '/panel/users': `<table><tbody><tr><td data-staff-status><span class="inline-flex rounded-md text-state-success">Active</span></td></tr></tbody></table>`,
    '/panel/records/community': `<div class="tbl cc-list" data-records-list-table><table><tbody><tr><td class="ref">
      <span class="whol m2"><span class="st ok">Accepted</span><span class="age old">Needs a conclusion</span></span>
    </td></tr></tbody></table><div class="foot" data-records-list-foot>1 submission</div></div>`,
    '/panel/leave': `<div style="position:relative;width:200px"><input aria-label="First day" style="box-sizing:border-box;width:100%;height:36px">
    <button type="button" class="rounded-md bg-panel-raised" aria-label="Open calendar" aria-expanded="false"
      data-date-trigger style="position:absolute;right:0;width:34px" onclick="this.setAttribute('aria-expanded','true')">▦</button></div>
    <div style="position:relative;width:200px"><input aria-label="Last day" role="combobox" aria-haspopup="dialog" style="box-sizing:border-box;width:100%;height:36px">
    <button type="button" class="rounded-md bg-panel-raised" aria-label="Choose date from calendar" aria-haspopup="dialog" aria-expanded="false"
      style="position:absolute;right:0;width:34px;background:#696969">▦</button></div>`,
    '/panel/notice-board': `<header><h1>Notice Board</h1></header>
    <div id="notice-tools" class="flex">
      <div id="notice-search"><svg width="14" height="14"></svg><input type="search" aria-label="Search the notice board" placeholder="Search notices and officers"></div>
      <div data-notice-officer-filter><div>
        <div class="flex border rounded-md"><span data-picker-chosen>Fixture officer</span><button type="button" aria-label="Change officer, currently Fixture officer">×</button></div>
      </div></div>
    </div>
    <article data-notice-card class="border rounded-lg"><span id="notice-kind" class="rounded-md ring-cat-cyan/32 text-cat-cyan">Personnel Change</span></article>`,
    '/panel/manuals/department_manual': `<header><h1>Department Manual</h1><div id="manual-divider" class="badge-edge" aria-hidden="true"></div></header>
    <div id="manual-ack" class="rounded-lg border border-state-success/32 bg-state-success/12"><span class="text-state-success">You signed v3 as read and understood</span></div>
    ${statusChip('manual-active', 'Active')} <span id="manual-version" class="inline-flex rounded bg-panel-raised-2"><svg></svg>Signed v3</span>`,
    '/panel/casefiles/traffic_division': `<div class="casefile-desk" data-desk><header data-desk-header><span data-desk-flag>Restricted by default</span></header><button class="btn gold" data-desk-open-case-toggle aria-expanded="false">Open a case</button>
    <div class="panel ncase" data-desk-open-case role="region" aria-label="Open a case" hidden>
    <div class="phd"><h2>Open a case</h2><button class="iconb sm" aria-label="Close form">×</button></div>
    <form class="ncg"><label>Title <input data-open-case-title required></label><label>Owning unit <select data-open-case-unit><option>Traffic Division</option></select></label></form>
    <div class="pft"><button class="btn">Cancel</button><button class="btn gold" data-open-case-submit disabled>Open the case</button></div></div>
    <div data-desk-filters><span class="pk"><button class="sel" data-desk-unit-picker aria-expanded="false">Every unit</button></span>
    <button class="chipt" data-desk-only-mine aria-pressed="false">Only mine</button></div>
    <span class="sort"><button data-desk-sort>Newest opened</button></span>
    <div class="tbl" data-desk-table><table><tbody><tr><td>No open cases</td></tr></tbody></table>
    <div class="foot" data-desk-footer>0 cases</div></div></div>`,
    '/panel/records/ccr/local': `<div data-ccr-report-scroll>
    <section class="card sum" data-ccr-summary><span class="pill bl" data-ccr-lane>From an officer</span><button class="iconb" data-ccr-copy>Copy</button></section>
    <section class="card form" data-ccr-report-form><div class="fgrid">Report fields
    <table data-ccr-crimes><thead><tr><th>Code</th><th>Offence</th></tr></thead></table></div></section></div>`,
    '/panel/intelligence/mine': `<div class="intel-db"><a class="btn gold" data-intel-submit href="/panel/intelligence/new">Submit intelligence</a>
    <div class="xsec" data-intel-asking>Requests <span class="cnt" data-intel-asking-count>1</span></div>
    <article data-intel-asking-card><span class="xpri medium">Medium</span><a class="btn sm" data-intel-submit-against href="/panel/intelligence/new?requirement=local">Submit against this</a></article></div>`,
    '/panel/intelligence/new': `<div class="intel-db"><section class="xcard" data-intel-guidance>Intelligence guidance</section>
    <button class="xopt" aria-pressed="true">Urgent</button><button class="btn gold" data-intel-submit-go disabled>Submit intelligence</button></div>`,
    '/panel/records/crime_complaint_report_officer/new': `<section><label>Blood submission labels</label>
    <div data-several-entry class="flex"><input aria-label="Blood submission label"><div class="flex">
    <button class="rounded move" aria-label="Move entry up" title="Move up" disabled>↑</button><button class="rounded move" aria-label="Move entry down" title="Move down">↓</button><button class="rounded remove" aria-label="Remove entry" title="Remove this one">×</button>
    </div></div></section>`,
    '/panel/records/browse/traffic-division': `<div class="rx-cat rx-page record-hue" data-records-category-page style="--hue: 186">
    <header data-category-header><nav class="crumb"><a href="#records">Records</a></nav><p class="sub" data-category-description>Two forms</p></header>
    <div class="tbl" data-category-list><table><tbody><tr><td><span class="record-hue-tile">Form</span><a class="btn gold" data-record-new href="#new">New</a><a class="btn op" data-record-open href="#open">Open</a></td></tr></tbody></table>
    <div class="foot" data-category-foot>1 form</div></div></div>`,
    [casePath]: `<div class="casefile-v2">
    <button class="cfv2-btn cfv2-sact" aria-haspopup="menu">Select action</button><div role="menu"><button role="menuitem" class="rounded-lg">History</button></div>
    <nav class="cftabs"><button aria-pressed="true"><span class="tic">Icon</span>Overview</button><button>Tasks</button></nav>
    <section class="rst" role="note"><div class="rshd">Why this case is restricted</div></section>
    <div class="pcol"><div class="pb">Case file information <button class="edit">Edit</button></div><div class="pw">Fixture case</div></div>
    <button class="cfcb gold">Submit for review</button>
    <article data-v2-front><section class="pkcd"><header class="pkch">Person of Interest File <a class="pkhl mdc" href="#mdc">MDC</a></header><div class="pkthr2">Restricted</div></section>
    <div class="pkg"><div class="pkrow" data-v2-row><a class="pkbtn mdc" href="#mdc">MDC</a></div></div>
    <div class="spo" data-v2-exhibit><button class="spob" aria-expanded="true">Exhibit 1</button><div class="dxb" data-dossier-detail>Evidence details</div></div></article>
    <div class="casefile-review"><section class="card" data-test="review-pending"><button class="btn" data-test="review-withdraw-request">Withdraw request</button></section>
    <section class="rv-card" data-v2-log>Review history</section></div>
    <div class="prose"><div class="edit" id="case-authored-card" style="border-radius:9px">Authored content</div></div></div>`,
    '/panel/casefiles/groups': `<div class="register-list" data-register-list>
    <span class="tabs2" data-group-status-tabs><button class="on">Active</button><button>Archived <i>0</i></button></span>
    <span class="relative srch"><svg width="14" height="14" aria-hidden="true"></svg><input data-register-search placeholder="Name or alias" aria-label="Name or alias"></span>
    <span class="pk" data-register-kind-filter><button class="sel" aria-expanded="true">All kinds</button>
    <div class="udrop"><div class="ulist" role="listbox"><button class="on" role="option" aria-selected="true">All kinds</button>
    <button role="option" aria-selected="false">Gang <em>1</em></button></div></div></span>
    <span class="sort"><button data-register-sort>Last updated</button></span>
    <div class="tbl" data-register-table><table><thead><tr><th>Group</th></tr></thead>
    <tbody><tr><td><span class="th lo">Low</span><i class="rank" data-rank-chip style="color:#3d9eff">PO II</i><button data-register-row-menu aria-label="Row actions">…</button>
    <div class="dropmenu"><button>Open group</button></div></td></tr><tr><td class="none">No results</td></tr></tbody></table></div></div>`,
    '/panel/discussions': `<header id="boards-header"><div class="flex nowrap"><div><nav>Discussions</nav><h1>All boards</h1></div><div class="flex nowrap" id="board-header-actions"><button>Bookmark</button><form role="search"><svg width="16" height="16"></svg><input type="search" aria-label="Search all boards" placeholder="Search all boards"></form><a data-new-topic href="/panel/discussions/boards/local/topics/create">New topic</a></div></div></header>
    <div id="unread-banner" class="border flex nowrap" role="status"><div>Nothing new in the topics you watch or are mentioned in. <a href="/panel/discussions/unread">Show every unread topic</a> · <a href="/panel/discussions/new">New posts</a></div><div>Super Admins and Staff Officers can read every board</div></div>
    <section class="ui-card bg-panel-raised"><header>General</header><span data-board-tile>Board icon</span><a id="board" href="/panel/discussions/boards/local">General Discussion</a><span data-access-badge data-tone="department">Everyone</span></section>`,
    '/panel/discussions/boards/local': `<header><h1>General Discussion</h1><a id="compose" data-new-topic class="inline-flex rounded-full px-3 bg-gold-400" href="/panel/discussions/boards/local/topics/create">New topic</a></header>
    <div class="flex"><form role="search"><svg width="16" height="16"></svg><input type="search" aria-label="Search this board"></form><label><svg width="14" height="14"></svg>Sort: <select aria-label="Sort topics"><option value="activity">Last activity</option><option value="newest">Newest topics</option></select></label></div>
    <div id="topic-list" class="overflow-hidden rounded-xl ring-panel-divider native-navy"><div class="grid border-b">Topic</div><a id="topic" target="_blank" href="/panel/discussions/topics/local#p2">Forum topic</a><span data-kind="ic">IC</span><span data-kind="ooc">OOC</span><span data-new-count>2 new</span></div>`,
    '/panel/discussions/topics/local': `<header><h1>Forum topic</h1></header><div id="archived-notice" class="rounded-xl stock-navy">Archived after 7 idle days. Read-only, still searchable.</div><article id="p2" data-post class="rounded-xl border-panel-divider native-navy"><div class="border-r">Author</div><div class="prose"><p>Department topic text</p><div id="authored-color" class="rounded-xl" style="background:#16243c">Quoted styling</div></div><footer><button data-quote>Quote</button><button>Reply</button></footer></article><div class="empty-state"><img class="absolute pointer-events-none" id="discussion-seal" src='${seal}' alt="LSPD crest" style="width:200px;height:200px;transform:translateY(-30px)"><p>Nothing said yet</p></div>`,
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
  :root{--color-gold-200:#ffe39a}
  .group:hover .group-hover\\:text-gold-200{color:var(--color-gold-200)}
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
  :is([data-board-tile],[data-access-badge],[data-kind],[data-new-count]){border:1px solid #aaa;border-radius:8px}
  [data-kind="ic"]{color:#5eead4}
  [data-new-topic]{display:inline-flex;height:32px}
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
  .ctb :is(.card,.seg,.pill){border:1px solid #aaa;border-radius:12px}
  .ctb .cols{display:grid;grid-template-columns:1.35fr 1fr;gap:14px}
  .ctb .cols>.card+.card{margin-top:14px}
  @media(width <= 820px){.ctb .cols{grid-template-columns:1fr}}
  :is(.psearch,.pchips,.pchip,.sel,.btn,.lk,.pgrp2,.prl,.pkcd,.pkthr2,.pkhl,.srch,.tbl,[data-register-row-menu]){border:1px solid #aaa;border-radius:8px}
  :is(.udrop,.dropmenu){background:#696969;border-radius:8px}
  :is(.ulist,.dropmenu) button{border-radius:4px;color:#ffe39a}
  :is(.ncase,.pkrow,.spo,.dxb,[data-ccr-report-scroll] .card,.fgrid,.pkbtn){border:1px solid #aaa;border-radius:8px}
  [data-desk] .btn.gold{background:#244f78;color:white;border-radius:5px}
  .record-hue[style]{--record-hue-ink:#3ececc}
  .record-hue .crumb a,.record-hue-tile{color:var(--record-hue-ink)}
  [data-category-description]{border-bottom:1px solid var(--record-hue-ink)}
  .intel-db .xpri{color:#8ab4e8;border-radius:4px}
  [data-record-new]{background:#244f78}
  [data-records-category-row]{display:flex;gap:4px;border-radius:10px;background:#ddd}
  [data-records-category-row] a{flex:1;border-radius:10px}
  .tbl>.foot,.panel>.pft{background:#dcdad5;border-radius:0 0 8px 8px}
  [data-several-entry] .move{padding:4px}
  [data-several-entry] .remove{padding:8px}
  [data-history-dialog]{position:fixed;inset:0;display:flex;align-items:center;justify-content:center}
  [data-history-dialog][hidden]{display:none}
  [data-history-dialog] .glass-focus{max-height:85vh;overflow-y:auto;background:#1a2b47;border-radius:12px;padding:20px;width:min(600px,100%)}
  [data-history-dialog] [data-content-history]{margin:0}
  :is(.psearch,.srch){display:inline-flex;gap:6px;padding:5px;background:#aaa}
  :is(.psearch,.srch) input{padding:0;border:1px solid #555}
  #notice-tools{align-items:center;flex-wrap:wrap;gap:12px}
  [data-notice-officer-filter]{width:250px}
  [data-notice-officer-filter] .rounded-md{padding:8px 12px;height:44px}
  .text-cat-cyan{color:var(--color-cat-cyan,#76d7ff)}
  [data-changelog-unit]{color:#869ab4}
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
  <a id="case-desk-link" href="/panel/casefiles/traffic_division">Case desk</a>
  <a id="ccr-record-link" href="/panel/records/ccr/local">CCR record</a>
  <a id="intelligence-submissions-link" href="/panel/intelligence/mine">Intelligence submissions</a>
  <a id="record-category-link" href="/panel/records/browse/traffic-division">Records category</a>
  <a id="ccr-draft-link" href="/panel/records/crime_complaint_report_officer/new">CCR draft</a>
  <a id="training-link" href="/panel/training/files/local">Training</a>
  <a id="contributions-link" href="/panel/contributions/mine">My Contributions</a>
  <a id="register-link" href="/panel/casefiles/groups">Group register</a>
  <a id="notice-link" href="/panel/notice-board">Notice Board</a>
  <a id="changelog-link" href="/panel/changelogs/local">Changelog</a>
  <a id="return-to-mdc" href="https://mdc.gta.world/" target="_blank">MDC <svg class="lucide-external-link"></svg></a>
  <div id="fixture-account-group"><button id="account" aria-label="Account: Fixture user" aria-haspopup="menu"><span><img src='${seal}' data-account-portrait alt=""></span></button>
  <div role="menu" id="fixture-account-menu" class="absolute left-[52px]" hidden>Profile menu</div></div>
  <form action="/panel/discussions/search"><input id="forum-search" name="q" type="search"><button id="submit-search" class="rounded-md">Search</button></form></div>
  <nav class="sidebar-drawer" id="sidebar-panel"><label id="board-filter-frame"><svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4" fill="none" stroke="currentColor"/><path d="m10 10 4 4" stroke="currentColor"/></svg><input type="search" id="board-filter" placeholder="Find a board" aria-label="Find a board"><kbd>/</kbd></label><div id="board-filter-result">General Discussion</div><a id="latest-notice" aria-current="page"><span><time>Today</time>Latest notice</span></a>
  ${pathname.startsWith('/panel/records/') ? '<ul><li data-records-category-row><a data-records-category aria-current="page" href="#category">Records category</a><button>Pin</button></li><li data-records-category-row><a data-records-category href="#other-category">Other category</a><button>Pin</button></li></ul>' : ''}</nav></aside>
  <div id="portal-content"><main class="panel-enter">${pages[pathname] || ''}</main></div></div><button id="portal-feedback" aria-label="Send feedback" title="Send feedback — drag to move">Feedback</button></div>
  <dialog id="topic-preview"><header>Topic preview</header><form method="dialog"><button class="rounded-md">Close</button></form></dialog>
  ${pathname === casePath ? caseDrawer : ''}
  ${pathname === '/panel/discussions/topics/local' ? '<div role="dialog" aria-modal="true" data-history-dialog hidden><div class="glass-focus"><div><h2>Post #1 — edit history</h2><button aria-label="Close">×</button></div><section data-content-history>Revision history <p style="height:200vh">Long revision</p></section></div></div>' : ''}
  <script>
    const nativeSort = document.querySelector('[data-register-sort], [data-desk-sort]');
    if (nativeSort) {
      document.getElementById('app').__vue_app__ = { config: { globalProperties: { $inertia: {
        visit(path, options) {
          history.replaceState({}, '', path);
          const sort = new URL(path, location.origin).searchParams.get('sort');
          const labels = nativeSort.hasAttribute('data-desk-sort')
            ? { oldest: 'Oldest opened', activity: 'Recent activity', quiet: 'Quietest first' }
            : { name: 'Name A–Z' };
          nativeSort.textContent = labels[sort] || (nativeSort.hasAttribute('data-desk-sort') ? 'Newest opened' : 'Last updated');
          options.onFinish();
        }
      } } } };
    }
    document.querySelector('[data-desk-unit-picker]')?.addEventListener('click', event => {
      const picker = event.currentTarget;
      picker.setAttribute('aria-expanded', String(picker.getAttribute('aria-expanded') !== 'true'));
    });
    document.querySelector('[data-desk-open-case-toggle]')?.addEventListener('click', event => {
      const panel = document.querySelector('[data-desk-open-case]');
      panel.hidden = !panel.hidden;
      event.currentTarget.setAttribute('aria-expanded', String(!panel.hidden));
    });
    document.querySelector('[data-notice-officer-filter] button')?.addEventListener('click',event=>{
      event.currentTarget.parentElement.outerHTML='<div class="relative"><input style="height:36px;width:100%" aria-label="Filter by the officer a notice concerns"></div>';
    });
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
  assert.equal(await style('#account img', 'objectFit'), 'cover')
  const portraitFits = () => read(`(() => {
    const crop = document.querySelector('[data-account-portrait]').parentElement.getBoundingClientRect()
    const account = document.getElementById('account').getBoundingClientRect()
    return Math.abs(account.width - account.height) < 1 && Math.abs(crop.width - crop.height) < 1 &&
      Math.abs(crop.width - account.width + 2) < 1
  })()`)
  assert.ok(await portraitFits(), 'portrait fills the circular border')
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
  assert.ok(await portraitFits(), 'compact navigation keeps the portrait and its frame circular')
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
  assert.equal(await style('[data-new-topic]', 'height'), await style('#board-header-actions [role="search"]', 'height'), 'New topic and board search align')
  assert.equal(await style('[data-board-tile]', 'borderRadius'), '2px')
  assert.equal(await style('[data-access-badge]', 'borderRadius'), '2px')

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
  for (const [badge, color] of [['[data-kind="ic"]', 'rgb(33, 103, 64)'], ['[data-kind="ooc"]', 'rgb(103, 68, 152)'], ['[data-new-count]', 'rgb(20, 92, 119)']]) {
    assert.equal(await style(badge, 'borderRadius'), '2px', badge)
    assert.equal(await style(badge, 'color'), color, badge)
  }
  const boardSort = 'select[aria-label="Sort topics"]'
  const boardSortFrame = 'label:has(> ' + boardSort + ')'
  assert.equal(await style(boardSort, 'borderTopWidth'), '0px')
  assert.equal(await style(boardSort, 'backgroundColor'), 'rgba(0, 0, 0, 0)')
  assert.equal(await style(boardSortFrame, 'height'), await style('main form[role="search"]', 'height'))
  await read(`document.querySelector(${JSON.stringify(boardSort)}).focus()`)
  assert.notEqual(await style(boardSortFrame, 'boxShadow'), 'none', 'sort focus is visible on its outer frame')
  assert.equal(await style('#topic-list', 'boxShadow'), 'none', 'old topic list ring removed')
  assert.equal(await style('#compose', 'borderRadius'), '2px', 'New topic anchor gets MDC button shape')
  await read(`document.getElementById('topic').click()`)
  await ready(topic)
  assert.equal(await shell(`shareableLspdAddress()`), 'https://lspd.gta.world' + topic + '#p2')
  assert.equal(await style('#p2', 'borderRadius'), '2px', 'topic posts use the same card frame')
  await read(`document.querySelector('[data-history-dialog]').hidden = false`)
  assert.equal(await style('[data-history-dialog]', 'backgroundColor'), 'rgba(0, 0, 0, 0.4)')
  assert.equal(await style('[data-history-dialog] > .glass-focus', 'backgroundColor'), 'rgb(255, 255, 255)')
  assert.equal(await style('[data-history-dialog] > .glass-focus', 'borderRadius'), '2px')
  assert.equal(await style('[data-content-history]', 'overflowY'), 'auto')
  assert.ok(await read(`(() => {
    const header = document.querySelector('[data-history-dialog] h2')
    const before = header.getBoundingClientRect().top
    const revisions = document.querySelector('[data-content-history]')
    revisions.scrollTop = 300
    return revisions.scrollTop === 300 && header.getBoundingClientRect().top === before
  })()`), 'the close control stays above the scrolling history')
  await read(`document.querySelector('[data-history-dialog]').hidden = true`)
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
  assert.notEqual(await read(`getComputedStyle(document.documentElement).getPropertyValue('--color-gold-200').trim()`), '#ffe39a', 'group-hover ink follows the skin')
  await until(async () => await style('#dashboard-card', 'backgroundImage') === 'none', 'dashboard gradients replaced')
  assert.equal(await style('#dashboard-divider', 'backgroundColor'), 'rgb(0, 0, 0)', 'PatrolOne Home divider is black')
  assert.equal(await style('#dashboard-divider', 'backgroundImage'), 'none')
  assert.equal(await style('#case-open', 'borderRadius'), '2px')
  assert.equal(await style('#case-open', 'color'), 'rgb(33, 103, 64)', 'Home case status uses readable success ink')
  assert.equal(await style('#desk-rank', 'borderRadius'), '2px')
  assert.notEqual(await style('#desk-rank', 'color'), 'rgb(61, 158, 255)', 'rank badge overrides the low-contrast native inline color')
  assert.equal(await style('[data-my-contributions-card]', 'borderRadius'), '2px')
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
  assert.equal(await style('#account span:has(> img)', 'borderRadius'), '50%', 'the crop frame keeps the account portrait round')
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
      const portalPrimary = {p1:'rgb(36, 79, 120)', aero:'rgb(40, 109, 172)'}
      const colors = {panel:color('panel'),field:color('field'),ink:color('text'),primary:portalPrimary[view.theme] ?? color('sel')}; sample.remove();return colors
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
  for (const control of ['.pkrow', '.pkbtn', '[data-v2-exhibit]', '[data-dossier-detail]', '[data-test="review-pending"]', '[data-test="review-withdraw-request"]', '[data-v2-log]']) {
    assert.equal(await style(control, 'borderRadius'), '2px', control)
  }
  const verifySearch = async (frame, input) => {
    assert.equal(await style(frame, 'borderRadius'), '2px', frame)
    assert.ok(Number.parseFloat(await style(frame, 'borderTopWidth')) > 0, frame)
    assert.equal(await style(input, 'borderTopWidth'), '0px', input)
    assert.equal(await style(input, 'backgroundColor'), 'rgba(0, 0, 0, 0)', input)
    await read(`document.querySelector(${JSON.stringify(input)}).focus()`)
    assert.notEqual(await style(frame, 'boxShadow'), 'none', 'keyboard focus is visible on the search frame')
  }
  await verifySearch('.psearch', '[data-v2-register-search]')
  for (const control of ['.sel', '.pchips', '.pchip', '.prl', '.plinks .lk', '[data-v2-record]', '[data-v2-drawer-done]', '[data-v2-register-list]', '.pkcd', '.pkthr2', '.pkhl']) {
    assert.equal(await style(control, 'borderRadius'), '2px', control)
  }
  assert.notEqual(await style('[data-v2-record]', 'background'), await style('.plinks .lk', 'background'), 'primary and secondary case actions are distinct')
  assert.notEqual(await style('.pchip[aria-pressed="true"]', 'background'), await style('.pchip[aria-pressed="false"]', 'background'), 'selected role remains distinct')
  await shell(`setTheme('p1')`)
  await until(async () => await skin() === 'p1', 'PatrolOne case desk controls')
  await read(`document.getElementById('case-desk-link').click()`)
  await ready('/panel/casefiles/traffic_division')
  await until(() => read(`!!document.querySelector('select[aria-label="Sort cases"]')`), 'case sort dropdown')
  for (const selector of ['[data-desk-table]', '[data-desk-footer]']) assert.equal(await style(selector, 'borderRadius'), '0px', selector)
  assert.equal(await style('[data-desk-sort]', 'display'), 'none')
  assert.equal(await style('[data-desk-flag]', 'borderRadius'), '2px')
  await read(`(() => {
    history.replaceState({}, '', '?status=closed&page=2');
    const sort = document.querySelector('select[aria-label="Sort cases"]');
    sort.value = 'Quietest first';
    sort.dispatchEvent(new Event('change'));
  })()`)
  await until(() => read(`location.search.includes('sort=quiet') && !document.querySelector('select[aria-label="Sort cases"]').disabled`), 'case sort selects quietest directly')
  assert.equal(await read(`location.search`), '?status=closed&sort=quiet', 'case sort keeps filters and resets pagination')
  assert.equal(await style('[data-desk-open-case-toggle]', 'color'), await style('body', 'color'))
  assert.match(await style('[data-desk-open-case-toggle]', 'backgroundImage'), /linear-gradient/)
  for (const control of ['[data-desk-unit-picker]', '[data-desk-sort]', '[data-desk-only-mine]']) {
    assert.equal(await style(control, 'appearance'), 'none', control)
    assert.equal(await style(control, 'backgroundImage'), await style('[data-desk-open-case-toggle]', 'backgroundImage'), control)
  }
  await read(`document.querySelector('[data-desk-unit-picker]').click()`)
  assert.equal(await style('[data-desk-unit-picker]', 'backgroundImage'), 'none', 'expanded filter uses the selected fill')
  assert.equal(await style('[data-desk-unit-picker]', 'color'), await style('body', 'color'))
  await read(`document.querySelector('[data-desk-open-case-toggle]').click()`)
  assert.equal(await read(`document.querySelector('[data-desk-open-case]').hidden`), false)
  for (const control of ['[data-desk-open-case-toggle]', '[data-desk-unit-picker]', '[data-desk-sort]', '[data-desk-only-mine]', '[data-open-case-unit]', '[data-open-case-title]', '[data-open-case-submit]', '.phd .iconb', '.pft button:not([data-open-case-submit])']) {
    assert.equal(await style(control, 'borderRadius'), '2px', control)
  }
  assert.equal(await style('[data-desk-open-case]', 'borderRadius'), '0px')
  assert.ok(Number.parseFloat(await style('[data-open-case-unit]', 'borderTopWidth')) > 0, 'owning unit has a visible border')
  assert.equal(await read(`document.querySelector('[data-open-case-submit]').disabled`), true)
  await read(`document.getElementById('ccr-record-link').click()`)
  await ready('/panel/records/ccr/local')
  for (const control of ['[data-ccr-summary]', '[data-ccr-report-form]', '.fgrid', '[data-ccr-copy]', '[data-ccr-lane]']) {
    assert.equal(await style(control, 'borderRadius'), '2px', control)
  }
  assert.equal(await style('[data-ccr-lane]', 'color'), 'rgb(20, 92, 119)')
  await read(`document.getElementById('record-category-link').click()`)
  await ready('/panel/records/browse/traffic-division')
  assert.equal(await style('[data-record-new]', 'color'), 'rgb(255, 255, 255)')
  assert.equal(await style('[data-record-open]', 'borderRadius'), '2px')
  assert.equal(await style('[data-category-description]', 'borderBottomColor'), await style('[data-category-list]', 'borderTopColor'))
  assert.equal(await style('.crumb a', 'color'), 'rgb(34, 79, 120)')
  assert.equal(await style('[data-records-category-row]', 'borderRadius'), '0px')
  for (const selector of ['[data-category-list]', '[data-category-foot]', '[data-records-category-row]:last-child', '[data-records-category]:not([aria-current])']) {
    assert.equal(await style(selector, 'borderRadius'), '0px', selector)
  }
  assert.equal(await style('[data-records-category][aria-current="page"]', 'backgroundColor'), 'rgba(0, 0, 0, 0)')
  await read(`document.getElementById('ccr-draft-link').click()`)
  await ready('/panel/records/crime_complaint_report_officer/new')
  const entryButtons = await read(`[...document.querySelectorAll('[data-several-entry] button')].map(button => {
    const {left, right, width, height} = button.getBoundingClientRect()
    return {left, right, width, height}
  })`)
  assert.equal(entryButtons.length, 3)
  for (const [index, button] of entryButtons.entries()) {
    assert.ok(Math.abs(button.width - 30) < 1 && Math.abs(button.height - 30) < 1)
    if (index) assert.ok(Math.abs(button.left - entryButtons[index - 1].right - 4) < 1)
  }
  assert.equal(await style('[aria-label="Remove entry"]', 'color'), 'rgb(157, 37, 41)')
  await read(`document.getElementById('intelligence-submissions-link').click()`)
  await ready('/panel/intelligence/mine')
  assert.equal(await style('[data-intel-submit]', 'borderRadius'), '2px')
  assert.equal(await style('[data-intel-submit-against]', 'color'), await style('body', 'color'))
  assert.equal(await style('.xpri.medium', 'color'), 'rgb(118, 80, 27)')
  assert.equal(await style('[data-intel-asking-count]', 'borderRadius'), '2px')
  await read(`document.querySelector('[data-intel-submit]').click()`)
  await ready('/panel/intelligence/new')
  assert.equal(await style('[data-intel-submit-go]', 'borderRadius'), '2px')
  await read(`document.getElementById('boards-link').click()`)
  await ready(index)
  await read(`document.getElementById('board').click()`)
  await ready(board)
  await read(`location.assign('/panel/discussions/topics/local#p2');void 0`)
  await ready(topic)
  assert.equal(await style('[data-post] [data-quote]', 'borderRadius'), '2px')
  assert.equal(await style('[data-post]', 'borderTopColor'), 'rgb(34, 79, 120)')
  for (const control of ['[data-post] [data-quote]', '[data-post] footer > button:last-child']) {
    assert.equal(await style(control, 'appearance'), 'none', control)
    assert.equal(await style(control, 'color'), await style('body', 'color'), control)
    assert.match(await style(control, 'backgroundImage'), /linear-gradient/, control)
  }
  await read(`document.getElementById('register-link').click()`)
  await ready('/panel/casefiles/groups')
  await shell(`setTheme('p1')`)
  await until(async () => await skin() === 'p1', 'PatrolOne register controls')
  await verifySearch('.srch', '[data-register-search]')
  await until(() => read(`!!document.querySelector('select[aria-label="Sort register"]')`), 'register sort dropdown')
  assert.equal(await read(`document.querySelector('select[aria-label="Sort register"]').options.length`), 2)
  await read(`(() => {
    const sort = document.querySelector('select[aria-label="Sort register"]');
    sort.value = 'Name A–Z';
    sort.dispatchEvent(new Event('change'));
  })()`)
  await until(() => read(`location.search === '?sort=name' && !document.querySelector('select[aria-label="Sort register"]').disabled`), 'register sort applies the selected option')
  for (const control of ['[data-register-table]', '[data-group-status-tabs]', '[data-group-status-tabs] button', '.sel', '[data-register-row-menu]', '.th', '[data-rank-chip]']) {
    assert.equal(await style(control, 'borderRadius'), '2px', control)
  }
  assert.notEqual(await style('[data-group-status-tabs] button.on', 'background'), await style('[data-group-status-tabs] button:not(.on)', 'background'), 'selected register tab remains distinct')
  const registerMenus = ['.udrop', '.dropmenu', '.ulist button', '.dropmenu button']
  for (const control of registerMenus) assert.equal(await style(control, 'borderRadius'), '2px', control)
  assert.equal(await style('.udrop', 'backgroundColor'), 'rgb(255, 255, 255)')
  assert.equal(await style('.udrop .ulist', 'borderTopWidth'), '0px', 'dropdown has one frame')
  const menuColor = await style('.ulist button.on', 'backgroundColor')
  assert.equal(await style('.sel[aria-expanded="true"]', 'backgroundColor'), menuColor)
  assert.notEqual(await style('select[data-mdt-portal-sort]', 'backgroundColor'), menuColor, 'closed controls differ from open ones')
  g.debugger.attach('1.3')
  try {
    await g.debugger.sendCommand('DOM.enable')
    await g.debugger.sendCommand('CSS.enable')
    const {root} = await g.debugger.sendCommand('DOM.getDocument')
    const controls = ['.tabs2 button:not(.on)', 'select[data-mdt-portal-sort]', '.ulist button:not(.on)', '.dropmenu button', 'tr:has(> td.none)']
    for (const selector of controls) {
      const {nodeId} = await g.debugger.sendCommand('DOM.querySelector', {nodeId: root.nodeId, selector})
      await g.debugger.sendCommand('CSS.forcePseudoState', {nodeId, forcedPseudoClasses: ['hover']})
      assert.equal(await style(selector, 'color'), await style('body', 'color'), selector + ' keeps readable hover text')
      assert.equal(await style(selector, 'backgroundImage'), 'none', selector + ' uses a solid hover fill')
      assert.equal(await style(selector, 'backgroundColor'), selector.startsWith('tr') ? 'rgb(255, 255, 255)' : 'color(srgb 0.913333 0.93098 0.947059)', selector)
      await g.debugger.sendCommand('CSS.forcePseudoState', {nodeId, forcedPseudoClasses: []})
    }
  } finally {
    g.debugger.detach()
  }
  await read(`document.getElementById('training-link').click()`)
  await ready('/panel/training/files/local')
  for (const control of ['[data-file-view-switch]', '[data-template-intro]', '[data-criteria-columns]', '[data-criterion-exam-row]']) {
    assert.equal(await style(control, 'borderRadius'), '2px')
  }
  await read(`document.getElementById('contributions-link').click()`)
  await ready('/panel/contributions/mine')
  for (const control of ['.ctb .seg', '.ctb .card', '.ctb .pill']) assert.equal(await style(control, 'borderRadius'), '2px')
  const chartSizes = await read(`Array.from(document.querySelectorAll('.ctb .on-desktop .cols > .card'), card => {
    const {width, height, top} = card.getBoundingClientRect()
    return [width, height, top]
  })`)
  assert.equal(chartSizes.length, 2)
  assert.deepEqual(chartSizes[0], chartSizes[1], 'Contributions charts match in width, height and top alignment')
  await read(`document.getElementById('notice-link').click()`)
  await ready('/panel/notice-board')
  const noticeSize = (selector) => read(`(() => {
    const box=document.querySelector('${selector}').getBoundingClientRect()
    return [box.width, box.height, box.top]
  })()`)
  const noticeSearchSize = await noticeSize('#notice-search')
  assert.deepEqual(await noticeSize('[data-notice-officer-filter] .rounded-md'), noticeSearchSize, 'selected officer and search match in size and alignment')
  assert.equal(await style('[data-notice-card]', 'borderRadius'), '2px')
  assert.equal(await style('#notice-kind', 'borderRadius'), '2px')
  await read(`document.querySelector('[data-notice-officer-filter] button').click()`)
  assert.deepEqual(await noticeSize('[data-notice-officer-filter] input'), noticeSearchSize, 'clearing the officer keeps the field aligned')
  await read(`document.getElementById('changelog-link').click()`)
  await ready('/panel/changelogs/local')
  for (const [badge, ink] of [['[data-changelog-unit]', 'rgb(20, 92, 119)'], ['[data-entry-new]', 'rgb(118, 80, 27)'], ['[data-entry-voice]', 'rgb(103, 68, 152)']]) {
    assert.equal(await style(badge, 'borderRadius'), '2px', badge)
    assert.equal(await style(badge, 'color'), ink, badge)
  }
  assert.equal(await style('[data-entry-new]', 'height'), await style('[data-entry-voice]', 'height'))
  await shell(`showTab('lspd', LSPD_ORIGIN + '/panel/contributions/local/file')`)
  await ready('/panel/contributions/local/file')
  await until(() => read(`!!document.querySelector('[data-mdt-contribution-picker]')`), 'Contributions picker is installed')
  const picker = '[data-mdt-contribution-picker]'
  const stepper = '[data-mdt-points-stepper]'
  assert.ok(Number.parseFloat(await style(picker, 'borderTopWidth')) > 0)
  assert.ok(Number.parseFloat(await style('[data-entry-points]', 'borderTopWidth')) > 0)
  assert.ok(await read(`(() => {
    const trigger = document.querySelector('${picker}')
    trigger.click()
    const menu = document.querySelector('[data-mdt-contribution-options]:popover-open')
    const triggerRect = trigger.getBoundingClientRect()
    const menuRect = menu?.getBoundingClientRect()
    return menuRect && Math.abs(menuRect.left - triggerRect.left) < 1 && Math.abs(menuRect.width - triggerRect.width) < 1
  })()`), 'option list shares the field alignment')
  await read(`document.querySelectorAll('[data-mdt-contribution-options] button')[1].click()`)
  assert.equal(await read(`document.querySelector('[data-entry-option]').value`), 'exercise')
  assert.equal(await read(`document.querySelector('[data-entry-points]').value`), '3')
  await read(`document.querySelector('${stepper} button').click()`)
  assert.equal(await read(`document.querySelector('[data-entry-points]').value`), '4')
  await shell(`showTab('lspd', LSPD_ORIGIN + '/panel/records/community')`)
  await ready('/panel/records/community')
  assert.equal(await style('[data-records-list-foot]', 'borderRadius'), '0px')
  assert.equal(await style('.ref .whol', 'flexDirection'), 'column')
  assert.equal(await style('.ref .age', 'whiteSpace'), 'normal')
  assert.equal(await style('.ref .st', 'color'), 'rgb(33, 103, 64)')
  await shell(`showTab('lspd', LSPD_ORIGIN + '/panel/training/courses')`)
  await ready('/panel/training/courses')
  const courseSwitch = 'main [role="switch"]'
  assert.equal(await style(courseSwitch, 'borderRadius'), '10px')
  await read(`document.querySelector('${courseSwitch}').click()`)
  assert.equal(await read(`getComputedStyle(document.querySelector('${courseSwitch}'), '::after').insetInlineStart`), '18px')
  assert.equal(await style('[data-course-gives]', 'color'), 'rgb(20, 92, 119)')
  assert.equal(await style('[data-course-status]', 'borderRadius'), '2px')
  await read(`document.querySelector('[data-course-card]').click()`)
  const start = '[data-course-enrolment] button'
  assert.equal(await style(start, 'color'), 'rgb(255, 255, 255)')
  assert.equal(await style(start, 'backgroundColor'), 'rgb(36, 79, 120)')
  assert.equal(await style(start, 'borderRadius'), '2px')
  assert.equal(await style(start, 'appearance'), 'none', 'use the Portal color in place of the native Windows button face')
  assert.equal(await style('[data-course-intro] summary', 'paddingInlineStart'), '10px')
  await read(`document.querySelector('${start}').disabled=true`)
  assert.equal(await style(start, 'opacity'), '1')
  assert.equal(await style(start + ' .ui-button__label', 'color'), 'rgb(69, 68, 63)')
  await shell(`showTab('lspd', LSPD_ORIGIN + '/panel/vacancies')`)
  await ready('/panel/vacancies')
  assert.equal(await style('[data-kind="primary"]', 'color'), 'rgb(20, 92, 119)')
  assert.equal(await style('[data-kind="secondary"]', 'borderRadius'), '2px')
  await shell(`showTab('lspd', LSPD_ORIGIN + '/panel/users')`)
  await ready('/panel/users')
  assert.equal(await style('[data-staff-status] > span', 'color'), 'rgb(33, 103, 64)')
  assert.equal(await style('[data-staff-status] > span', 'borderRadius'), '2px')
  await shell(`showTab('lspd', LSPD_ORIGIN + '/panel/leave')`)
  await ready('/panel/leave')
  const calendar = '[data-date-trigger]'
  assert.equal(await style(calendar, 'backgroundColor'), 'rgba(0, 0, 0, 0)')
  await read(`document.querySelector('${calendar}').click()`)
  assert.equal(await style(calendar, 'backgroundImage'), 'none')
  assert.equal(await style(calendar, 'backgroundColor'), 'rgba(0, 0, 0, 0)')
  const calendarFallback = '[aria-label="Choose date from calendar"]'
  assert.equal(await style(calendarFallback, 'backgroundColor'), 'rgba(0, 0, 0, 0)')
  g.debugger.attach('1.3')
  try {
    await g.debugger.sendCommand('DOM.enable')
    await g.debugger.sendCommand('CSS.enable')
    const {root} = await g.debugger.sendCommand('DOM.getDocument')
    const {nodeId} = await g.debugger.sendCommand('DOM.querySelector', {nodeId: root.nodeId, selector: calendarFallback})
    await g.debugger.sendCommand('CSS.forcePseudoState', {nodeId, forcedPseudoClasses: ['hover', 'focus-visible']})
    assert.equal(await style(calendarFallback, 'backgroundColor'), 'rgba(0, 0, 0, 0)')
    assert.equal(await style(calendarFallback, 'outlineStyle'), 'solid')
  } finally {
    g.debugger.detach()
  }
  await shell(`showTab('lspd', LSPD_ORIGIN + '/panel/dashboard/console')`)
  await ready('/panel/dashboard/console')
  assert.ok(await read(`[...document.querySelectorAll('[data-quick-group]')].every(group => {
    const tile = group.querySelector('li')
    const groupBox = group.getBoundingClientRect()
    const tileBox = tile.getBoundingClientRect()
    const bookmark = tile.querySelector('[data-form-bookmark]').getBoundingClientRect()
    return tileBox.left - groupBox.left >= 16 && tileBox.right - bookmark.right >= 7
  })`), 'both Quick Access sections have space around tiles and bookmark buttons')
  await shell(`showTab('lspd', LSPD_ORIGIN + '/panel/personnel-record')`)
  await ready('/panel/personnel-record')
  assert.equal(await style('main header .text-state-success', 'color'), 'rgb(33, 103, 64)')
  assert.equal(await style('main header .text-state-success', 'borderRadius'), '2px')
  assert.equal(await style('main header .text-state-success', 'height'), await style('main header button', 'height'))
  await shell(`setTheme('p1')`)
  await shell(`showTab('mdc')`)
  assert.equal(await shell(`document.body.classList.contains('portal-active')`), false)
  console.log('PASS Portal session, navigation preferences, Paperwork routes, generator preview and charge entry')
  return 335
}

module.exports = {workspaceFixture,forumFixture,verifyWorkspace,verifyPenal,lspdFixture,verifyLspd}
