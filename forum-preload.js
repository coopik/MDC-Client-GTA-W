'use strict'

const { ipcRenderer, webFrame } = require('electron')
function comboOf(event) {
  const raw = event.key || ''
  if (!raw || ['Control', 'Alt', 'Shift', 'Meta', 'OS'].includes(raw)) return ''
  const ctrl = event.ctrlKey || event.metaKey
  if (ctrl && !event.altKey && (raw === '+' || raw === '=' || event.code === 'NumpadAdd')) return 'Ctrl++'
  if (ctrl && !event.altKey && (raw === '-' || event.code === 'NumpadSubtract')) return 'Ctrl+-'
  let name = raw.length === 1 ? raw.toUpperCase() : raw.replace(/^Arrow/, '')
  if (name === ' ') name = 'Space'
  return (ctrl ? 'Ctrl+' : '') + (event.altKey ? 'Alt+' : '') + (event.shiftKey && (name.length > 1 || ctrl || event.altKey) ? 'Shift+' : '') + name
}

const STYLE_ID = 'mdt-penal-skin'
const TOPIC_RE = /\/topic\/(?:78852|30297|62646)(?:[-/]|$)/

const PALETTES = {
  light: {
    panel: '#F0F0F0',
    panelAlt: '#ECE9D8',
    header: '#D4D0C8',
    border: '#A0A0A0',
    field: '#FFFFFF',
    fieldBorder: '#7F9DB9',
    text: '#000000',
    textMuted: '#3C3C3C',
    link: '#0000CC',
    zebra: '#F7F7F7',
    scrollTrack: '#F0F0F0',
    scrollThumb: '#C8C8C8',
    highlight: '#FFF6A0'
  },
  aerodark: {
    panel: '#2B2B2B',
    panelAlt: '#333333',
    header: '#3C3C3C',
    border: '#565656',
    field: '#1E1E1E',
    fieldBorder: '#6A6A6A',
    text: '#E4E4E4',
    textMuted: '#B4B4B4',
    link: '#7FB3FF',
    zebra: '#303030',
    scrollTrack: '#262626',
    scrollThumb: '#4A4A4A',
    highlight: '#6B5C00'
  },
  aerolapd: {
    panel: '#0E2360',
    panelAlt: '#13307E',
    header: '#1B3F9E',
    border: '#5C86D6',
    field: '#08174A',
    fieldBorder: '#7BA3E8',
    text: '#FFFFFF',
    textMuted: '#B9CBF2',
    link: '#9CC4FF',
    zebra: '#122A6E',
    scrollTrack: '#0B1C52',
    scrollThumb: '#33569E',
    highlight: '#7A6400'
  },
  aero: {
    panel: '#F1F6FB',
    panelAlt: '#E6F0FA',
    header: '#D3E5F5',
    border: '#8CAFCF',
    field: '#FFFFFF',
    fieldBorder: '#7DA2C4',
    text: '#10222E',
    textMuted: '#44586B',
    link: '#0B4C8C',
    zebra: '#F5F9FD',
    scrollTrack: '#EFF5FA',
    scrollThumb: '#B9D2E6',
    highlight: '#FFF3A8'
  }
}

PALETTES.p1 = Object.assign({}, PALETTES.light, {panel:'#DCDAD5', panelAlt:'#E9E7E1', field:'#F1F0EC', header:'#292929', headingInk:'#FFFFFF', border:'#9B9A94', text:'#202020', textMuted:'#45443F', link:'#224F78'})
PALETTES.p1dark = Object.assign({}, PALETTES.aerodark, {panel:'#222529',panelAlt:'#2C3035',field:'#1B1E22',header:'#141619',headingInk:'#F2F0E8',border:'#62666C',text:'#E8E7E1',textMuted:'#ADB1B7',link:'#E4CD8A',zebra:'#292D32',scrollTrack:'#25282D',scrollThumb:'#747A82',highlight:'#514833'})

const SKINS = ['p1', 'p1dark', 'aero', 'aerolapd', 'aerodark', 'off']
let theme = 'p1'
let paintedMode = ''
let lastQuery = ''
let lastSoundName = ''
let lastSoundAt = 0
const isLspdSite = location.origin === 'https://lspd.gta.world'
let lspdCssInstalled = false

const STOCK_PORTAL_SURFACES = new Set([
  'rgb(22, 36, 60)', 'rgb(17, 29, 51)', 'rgb(23, 38, 63)'
])
const PORTAL_SURFACE_SELECTOR = ':is(article, aside, section, form, div:is(.rounded-lg, .rounded-xl, .rounded-2xl, [style*="background"]))'
const PORTAL_CONTENT = '.prose, .tiptap, [contenteditable], [role="option"]'
const PORTAL_DIALOG = 'dialog, [role="dialog"], [role="alertdialog"]'
const PORTAL_CONTROL_AREAS = ':is(#app :is(main, #sidebar-panel, .sidebar-drawer), body:has(#app) :is(' + PORTAL_DIALOG + '))'
const PORTAL_SEARCH_INPUT = 'input:is([type="search"], [role="searchbox"], [data-register-search], [data-v2-register-search], [aria-label*="search" i], [placeholder*="find" i], [placeholder*="search" i], [placeholder^="reference, title" i])'
const PORTAL_SEARCH_ICON = 'svg:is(.lucide-search, [data-icon="search"])'
const PORTAL_SEARCH_FRAME = PORTAL_CONTROL_AREAS + ' :is(label, div, form, span):is(' +
  ':has(> ' + PORTAL_SEARCH_INPUT + '):has(> :is(svg, kbd), > :is(span, div) > svg),' +
  ':has(> input:is([type="text"], :not([type]))):has(> ' + PORTAL_SEARCH_ICON + ', > :is(span, div) > ' + PORTAL_SEARCH_ICON + ')' +
  '):not(:where(.prose, .prose *, .tiptap, .tiptap *, [contenteditable], [contenteditable] *))'
const PORTAL_CASE_DRAWER = 'body:has(#app) .casefile-v2 [data-v2-drawer]'
const PORTAL_CASE_FRONT = '#app main .casefile-v2 [data-v2-front]'
const PORTAL_CASE_REVIEW = '#app main .casefile-v2 .casefile-review'
const PORTAL_CASE_FORM = '#app main [data-desk-open-case]'
const PORTAL_CASE_DESK_CONTROLS = '#app main [data-desk] :is(:where([data-desk-filters]) button:is(.sel, .chipt), button:is([data-desk-sort], [data-desk-open-case-toggle]))'
const PORTAL_CCR_REPORT = '#app main :is([data-ccr-report-header], [data-ccr-report-scroll])'
const PORTAL_POST = '#app main article[data-post]'
const PORTAL_RECORDS = ':scope[data-mdt-portal-section="records"] #app'
const PORTAL_RECORD_ACTIONS = PORTAL_RECORDS + ' main :is(button, a):is(.btn, .iconb):not(:where(.prose *, .tiptap *, [contenteditable] *, .danger))'
const PORTAL_RECORD_ENTRY_ACTIONS = '#app main [data-several-entry] > div:has(> button[aria-label="Move entry up"])'
const PORTAL_DATE_BUTTON = 'button:is([data-date-trigger], input[role="combobox"][aria-haspopup="dialog"] + button[aria-label="Choose date from calendar"][aria-haspopup="dialog"])'
const PORTAL_DATE_TRIGGER = 'body:has(#app) ' + PORTAL_DATE_BUTTON
const PORTAL_SWITCH = '#app button[role="switch"]:is(:has(> span.rounded-full[aria-hidden]), [data-ccr-hide-blank])'
const PORTAL_COMMUNITY_REFERENCE = '#app main [data-records-list-table] .ref .whol'
const PORTAL_CONSOLE = '#app main [data-view-root="console"]'
const PORTAL_CONSOLE_RANK = PORTAL_CONSOLE + ' header div:has(> h1) > span:has(> span.rounded-full)'
const PORTAL_CONSOLE_GROUP = PORTAL_CONSOLE + ' [data-quick-group]'
const PORTAL_CONSOLE_TILE = PORTAL_CONSOLE_GROUP + ' li:has(> [data-quick-tile])'
const PORTAL_COURSE_PANEL = 'body:has(#app) [data-course-panel]'
const PORTAL_PERSONNEL_RECORD_STATUS = ':scope[data-mdt-portal-section="personnel-record"] #app main header span[class*="ring-state-"][class*="text-state-"]'
const PORTAL_PERSONNEL_BADGE = ':is(#app main [data-course-card] :is([data-pill], [data-course-status]), #app main [data-assignment-badge], #app main [data-staff-status] > span.inline-flex, ' + PORTAL_PERSONNEL_RECORD_STATUS + ', ' + PORTAL_COURSE_PANEL + ' [data-pill])'
const PORTAL_RECORD_CATEGORY_ROW = '#app #sidebar-panel [data-records-category-row]'
const PORTAL_SELECTED_RECORD_ROW = PORTAL_RECORD_CATEGORY_ROW + ':has(a[aria-current="page"])'
const PORTAL_HISTORY_PANEL = 'body:has(#app) [data-history-dialog] > .glass-focus:has(> [data-content-history])'
const PORTAL_INTEL_ACTIONS = '#app main .intel-db :is(a, button):is(.btn, .iconb, .xopt, .xchip, .xmadd)'
const PORTAL_SORT_BUTTON = 'button:is([data-register-sort], [data-desk-sort], [data-ccr-sort])'
const PORTAL_INTELLIGENCE_LIST = ':is([data-register-list], [data-desk], [data-mine-page], [data-records-category-page], .ccr-db, .intel-db)'
const PORTAL_INTELLIGENCE_TABLE = '#app main :is([data-register-table], [data-desk-table], [data-mine-table], .tbl[data-category-list], .ccr-db .cc-list, .intel-db .tbl)'
const PORTAL_PANEL_FOOTER = ':is(.foot, .pft, footer)'
const PORTAL_JOINED_PANEL = '#app main :is(.tbl, .cc-list, [data-desk-open-case], :is(div, section):has(> table)):has(> ' + PORTAL_PANEL_FOOTER + '):not(:where(.prose *, .tiptap *, [contenteditable] *))'
const PORTAL_INTELLIGENCE_ACTIONS = '#app main ' + PORTAL_INTELLIGENCE_LIST + ' :is(.sel, .chipt, [data-register-row-menu], [data-desk-open-case-toggle], [data-ccr-statistics-toggle], [data-category-filter], [data-records-customise-toggle], .sort > button)'
const PORTAL_INTELLIGENCE_MENU = '#app main ' + PORTAL_INTELLIGENCE_LIST + ' :is(.udrop, .dropmenu)'
const PORTAL_INTELLIGENCE_OPTION = '#app main ' + PORTAL_INTELLIGENCE_LIST + ' :is(.udrop .ulist button, .dropmenu > :is(button, a))'
const PORTAL_PANEL_ACTIONS = [
  PORTAL_INTELLIGENCE_ACTIONS,
  PORTAL_CASE_DRAWER + ' :is(button.btn, button.ib, .plinks a.lk)',
  PORTAL_CASE_FRONT + ' :is(.pke, .pkx, a.pkhl, a.pkbtn)',
  PORTAL_CASE_REVIEW + ' button.btn',
  PORTAL_CASE_FORM + ' button:is(.btn, .iconb)',
  PORTAL_CCR_REPORT + ' :is(button.iconb, button.btn.ghost)',
  PORTAL_POST + ' footer > button',
  PORTAL_RECORD_ACTIONS,
  PORTAL_INTEL_ACTIONS
]
const PORTAL_TABS = ':is(#app main, :where(' + PORTAL_CASE_DRAWER + ')) :is(' +
  '[role="tablist"], [role="radiogroup"], [data-file-view-switch], .pchips[role="group"], ' +
  ':where(' + PORTAL_INTELLIGENCE_LIST + ') :is(.tabs2, .seg), ' +
  '[role="group"].rounded-full, .rounded-full:has(> button:is([aria-pressed], [role="tab"], [aria-checked]))' +
  '):not(:where([data-mdt-portal-recent-tabs]))'
const PORTAL_PROFILE_PLAQUE = ':is([data-identity-plaque="jacket"], .plaque--jacket, [data-mdt-portal-awards])'
const PORTAL_AWARDS_CARD = '#app main :is([data-identity-plaque="case"], a[href*="/panel/users/"][href*="tab=awards"], ' + PORTAL_PROFILE_PLAQUE + ')'
const PORTAL_DISCUSSIONS = ':scope[data-mdt-portal-section="discussions"] #app'
const PORTAL_DISCUSSION_HEADER = PORTAL_DISCUSSIONS + ' main header:has(h1)'
const PORTAL_DISCUSSION_SEARCH = PORTAL_DISCUSSIONS + ' main form[role="search"]:has(> input:is([type="search"], [aria-label^="Search " i]))'
const PORTAL_DISCUSSION_SORT = PORTAL_DISCUSSIONS + ' main label:has(> select[aria-label="Sort topics"])'
const PORTAL_DISCUSSION_BADGE = PORTAL_DISCUSSIONS + ' :is([data-access-badge], span[data-kind="ic"], span[data-kind="ooc"], [data-discussions-ooc], [data-new-count])'
const PORTAL_CHANGELOG_BADGE = ':scope[data-mdt-portal-section="changelogs"] #app main :is([data-changelog-unit], [data-entry-new], [data-entry-voice], [data-latest-voice])'
const PORTAL_SIDEBARS = '#app :is(aside, .sidebar-drawer, #sidebar-panel)'
const PORTAL_ACCOUNT_BUTTON = ':is(button[aria-label^="Account"], button[aria-haspopup]:has(> img, > span > img))'
const PORTAL_CURRENT = ':is([aria-current="page"], [aria-current="true"], [aria-current="location"], [aria-selected="true"], [aria-pressed="true"], [data-state="active"])'
const PORTAL_LEGACY_CURRENT = ':is(a, button):is([class~="bg-panel-gold-fill"], [class~="bg-panel-accent-soft"], [class~="bg-panel-active"], [class^="bg-panel-gold-fill/"], [class*=" bg-panel-gold-fill/"]):not(:where([aria-expanded], [aria-current="false"]))'
const PORTAL_RAIL_LAYOUT = '#app :is(div, section):has(> aside):is(:has(> main), :has(> div > main))'
const PORTAL_DESKTOP_RAIL = 'aside:has(> #sidebar-panel)'
const PORTAL_FACTION_LOGO = '#app aside a:is([href="/panel/dashboard"], [href="https://lspd.gta.world/panel/dashboard"]):has(> img)'
const PORTAL_SEAL = 'img:is([alt*="seal" i], [alt*="crest" i], [src*="seal" i], [src*="crest" i], [src*="logo" i])'
const PORTAL_WATERMARK = ':is(img[alt=""], ' + PORTAL_SEAL + ')'
const PORTAL_WATERMARK_FRAME = '#app main :is(.relative, .empty-state) > :is(.absolute:has(' + PORTAL_SEAL + '), .pointer-events-none:has(' + PORTAL_WATERMARK + '))'
const PORTAL_REPORT_SHEET = ':is([data-generator-preview], [style*="Times New Roman" i], .bg-white.font-serif)'
const PORTAL_GENERATOR_TILE = '#app main a[href*="/panel/generators/"].group.border:is(.bg-panel-raised, .bg-panel-sunken)'
const PORTAL_HOTLINE_FILTERS = '#app main [role="radiogroup"][aria-label="Filter messages by status"]'
const PORTAL_NOTICE_SEARCH = '#app main :is(div, label):has(> input[aria-label="Search the notice board"])'
const PORTAL_NOTICE_OFFICER = '#app main [data-notice-officer-filter]'
const PORTAL_NOTICE_SELECTION = PORTAL_NOTICE_OFFICER + ' :is(div, label):has(> [data-picker-chosen])'
const PORTAL_THEME_ATTRIBUTES = ['data-livery', 'data-theme', 'data-panel-theme', 'data-drdb-theme', 'data-appearance', 'data-color-mode', 'data-color-scheme']

function markPortalProfile(main) {
  // Personnel profiles render the awards card and rank label without stable IDs.
  if (!main.querySelector(PORTAL_PROFILE_PLAQUE)) {
    const captions = [...main.querySelectorAll('h2, h3, h4, p, strong, span, div')]
      .filter((node) => !node.childElementCount && /^awards\s+file$/i.test(node.textContent.trim()) && !node.closest('nav'))
    for (const caption of captions) {
      let card = caption.parentElement
      while (card && card !== main && !card.querySelector('h1, nav')) {
        const badge = card.querySelector('img, [role="img"]')
        if (badge && card.matches('a, button, [class*="rounded"], [class*="gradient"], [style*="background"]')) break
        card = card.parentElement
      }
      if (!card || card === main || card.querySelector('h1, nav')) continue
      const shell = card.parentElement
      if (shell?.childElementCount === 1 && shell.matches('a, button, [class*="rounded"]')) card = shell
      card.setAttribute('data-mdt-portal-awards', '')
      break
    }
  }
  if (!main.querySelector('[data-mdt-portal-rank]')) {
    const ranks = main.querySelectorAll(':is(span, p, div):is([class*="rounded"], [class*="rank-badge"])')
    const rank = [...ranks].find((node) => {
      const label = node.textContent.trim()
      return !node.closest('nav, aside, ' + PORTAL_PROFILE_PLAQUE) && label.length <= 48 &&
        /^(?:(?:retired|reserve|probationary|deputy|assistant) )?(?:police|officer|detective|sergeant|lieutenant|captain|commander|chief|civilian)\b/i.test(label)
    })
    rank?.setAttribute('data-mdt-portal-rank', '')
  }
}

function markPortalRecentTabs(main) {
  if (main.querySelector('[data-mdt-portal-recent-tabs]')) return
  for (const button of main.querySelectorAll('button')) {
    if (button.textContent.trim() !== 'Everything') continue
    const group = button.parentElement
    const partner = [...group.children].find((child) => child.matches('button') && child.textContent.trim() === 'Your units')
    if (!partner) continue
    group.setAttribute('data-mdt-portal-recent-tabs', '')
    break
  }
}

function hidePortalThemePicker(dialog) {
  const choices = new Map()
  for (const control of dialog.querySelectorAll('button, label, [role="radio"], [role="option"]')) {
    const label = (control.getAttribute('aria-label') || control.textContent).trim()
    const mode = /^(?:use )?(dark|light|system)(?: (?:mode|theme))?$/i.exec(label)?.[1].toLowerCase()
    if (mode) choices.set(mode, control)
  }
  if (choices.size !== 3) return

  const controls = [...choices.values()]
  let group = controls[0].parentElement
  while (group && group !== dialog && !controls.every((control) => group.contains(control))) group = group.parentElement
  if (!group || group === dialog) return

  const section = group.parentElement
  const isAppearance = section !== dialog &&
    [...section.children].some((child) => child !== group && /^appearance$/i.test(child.textContent.trim())) &&
    [...section.querySelectorAll('button, input, select, [role="switch"]')].every((control) => group.contains(control))
  ;(isAppearance ? section : group).setAttribute('data-mdt-portal-theme-picker', '')
}

function lockPortalAppearance(root) {
  // Keep the site's native dark baseline under the desktop palette, including after SPA updates.
  const pin = (node) => {
    node.classList.replace('light', 'dark')
    node.classList.replace('theme-light', 'theme-dark')
    for (const attribute of PORTAL_THEME_ATTRIBUTES) {
      if (/^(light|system)$/i.test(node.getAttribute(attribute) || '')) node.setAttribute(attribute, 'dark')
    }
  }
  const themeObserver = new MutationObserver((records) => {
    const targets = new Set(records.map((record) => record.target))
    targets.forEach(pin)
  })
  for (const node of [root, document.body, document.getElementById('app')].filter(Boolean)) {
    pin(node)
    themeObserver.observe(node, { attributes: true, attributeFilter: ['class', ...PORTAL_THEME_ATTRIBUTES] })
  }

}

function observePortalContent() {
  // Inspect new subtrees in one frame. Selection, animations, and field edits
  // regularly change classes or styles and are handled by CSS.
  const added = new Set([document.body])
  let frame = 0
  let mainChanged = true
  const dismissContributionMenu = (event) => {
    if (document.documentElement.dataset.mdtPortalSection !== 'contributions') return
    const menu = document.querySelector('[data-mdt-contribution-options]:popover-open')
    if (menu && (!(event.target instanceof Node) || !menu.contains(event.target))) menu.hidePopover()
  }
  window.addEventListener('scroll', dismissContributionMenu, { capture: true, passive: true })
  window.addEventListener('resize', dismissContributionMenu)
  const apply = () => {
    frame = 0
    const main = document.querySelector('#app main')
    const section = document.documentElement.dataset.mdtPortalSection
    const stock = []
    const dialogs = new Set()
    const scanSurfaces = main && ['dashboard', 'discussions', 'mail'].includes(section)
    const scanSorts = main && ['casefiles', 'records'].includes(section)
    for (const node of added) {
      if (!node.isConnected || node.closest(PORTAL_CONTENT)) continue
      let nested = false
      for (let parent = node.parentElement; parent; parent = parent.parentElement) {
        if (!added.has(parent)) continue
        nested = true
        break
      }
      if (nested) continue
      const dialog = node.closest(PORTAL_DIALOG)
      if (dialog) dialogs.add(dialog)
      else node.querySelectorAll(PORTAL_DIALOG).forEach((match) => dialogs.add(match))
      if (section === 'contributions') {
        if (node.matches('select[data-entry-option]')) addContributionPicker(node)
        node.querySelectorAll('select[data-entry-option]').forEach(addContributionPicker)
        if (node.matches('input[data-entry-points]')) addPointsStepper(node)
        node.querySelectorAll('input[data-entry-points]').forEach(addPointsStepper)
      }
      if (scanSorts && (main.contains(node) || node.contains(main))) {
        const scope = node.contains(main) ? main : node
        if (scope.matches(PORTAL_SORT_BUTTON)) addPortalSort(scope)
        scope.querySelectorAll(PORTAL_SORT_BUTTON).forEach(addPortalSort)
      }
      if (!scanSurfaces || (!main.contains(node) && !node.contains(main))) continue
      const scope = node.contains(main) ? main : node
      const surfaces = [...scope.querySelectorAll(PORTAL_SURFACE_SELECTOR)]
      if (scope !== main && scope.matches(PORTAL_SURFACE_SELECTOR)) surfaces.push(scope)
      for (const surface of surfaces) {
        if (!surface.hasAttribute('data-mdt-portal-surface') && !surface.closest(PORTAL_CONTENT) &&
          STOCK_PORTAL_SURFACES.has(getComputedStyle(surface).backgroundColor)) stock.push(surface)
      }
    }
    added.clear()
    stock.forEach((node) => node.setAttribute('data-mdt-portal-surface', ''))
    dialogs.forEach(hidePortalThemePicker)
    if (mainChanged && main) {
      if (section === 'users') markPortalProfile(main)
      if (section === 'dashboard') markPortalRecentTabs(main)
    }
    mainChanged = false
  }
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(apply)
  }
  schedule()
  new MutationObserver((records) => {
    const section = document.documentElement.dataset.mdtPortalSection
    const needsSemanticMarkers = section === 'users' || section === 'dashboard'
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE || node.closest(PORTAL_CONTENT)) continue
        added.add(node)
        if (needsSemanticMarkers && !mainChanged && (node.closest('main') || node.querySelector('main'))) mainChanged = true
      }
    }
    if (added.size) schedule()
  }).observe(document.body, { childList: true, subtree: true })
}

function addPortalSort(source) {
  const existing = source.nextElementSibling?.matches('[data-mdt-portal-sort]') ? source.nextElementSibling : null
  if (existing && source.hasAttribute('data-mdt-portal-sort-source')) return

  const desk = source.hasAttribute('data-desk-sort')
  const register = source.hasAttribute('data-register-sort')
  const suffix = location.pathname.split('/').at(-1)
  const registerName = {vehicles: 'Plate A–Z', properties: 'Address A–Z'}[suffix] ?? 'Name A–Z'
  const options = new Map(desk
    ? [['Newest opened', ''], ['Oldest opened', 'oldest'], ['Recent activity', 'activity'], ['Quietest first', 'quiet']]
    : register ? [['Last updated', ''], [registerName, 'name']] : [['Newest first', ''], ['Oldest first', 'oldest']])
  const readSource = () => source.textContent.trim()
  if (!options.has(readSource())) return
  existing?.remove()

  const select = document.createElement('select')
  select.setAttribute('data-mdt-portal-sort', '')
  select.setAttribute('aria-label', desk ? 'Sort cases' : register ? 'Sort register' : 'Sort reports')
  for (const label of options.keys()) select.add(new Option(label, label))
  const sync = () => { select.value = readSource() }
  sync()
  source.after(select)
  source.setAttribute('data-mdt-portal-sort-source', '')
  new MutationObserver(sync).observe(source, { childList: true, characterData: true, subtree: true })

  select.addEventListener('change', async () => {
    if (select.value === readSource()) return
    // CCR applies its two sort orders locally through the native control.
    if (!desk && !register) {
      source.click()
      return
    }
    const url = new URL(location.href)
    const sort = options.get(select.value)
    if (sort) url.searchParams.set('sort', sort)
    else url.searchParams.delete('sort')
    url.searchParams.delete('page')
    const address = url.pathname + url.search + url.hash
    const focused = document.activeElement === select
    select.disabled = true
    try {
      // Keep the Portal's own navigation lifecycle and retain the other filters.
      const visit = async (path) => {
        const router = document.getElementById('app')?.__vue_app__?.config?.globalProperties?.$inertia
        if (typeof router?.visit !== 'function') return false
        await new Promise(resolve => router.visit(path, { preserveState: true, preserveScroll: true, replace: true, onFinish: resolve }))
        return true
      }
      if (!await webFrame.executeJavaScript(`(${visit})(${JSON.stringify(address)})`)) location.assign(address)
    } catch (_) {
      if (select.isConnected && location.pathname === url.pathname) location.assign(address)
    } finally {
      if (select.isConnected) {
        sync()
        select.disabled = false
        if (focused && document.activeElement === document.body) select.focus({ preventScroll: true })
      }
    }
  })
}

function addContributionPicker(select) {
  if (select.required || select.multiple || select.size > 1 || typeof HTMLElement.prototype.showPopover !== 'function') return
  if (select.nextElementSibling?.matches('[data-mdt-contribution-picker]')) return
  const trigger = document.createElement('button')
  const menu = document.createElement('div')
  trigger.type = 'button'
  trigger.setAttribute('data-mdt-contribution-picker', '')
  trigger.setAttribute('aria-haspopup', 'listbox')
  trigger.setAttribute('aria-expanded', 'false')
  menu.setAttribute('data-mdt-contribution-options', '')
  menu.setAttribute('role', 'listbox')
  menu.popover = 'auto'
  trigger.popoverTargetElement = menu
  const label = select.labels?.[0]?.textContent.trim() || 'What you did'
  menu.setAttribute('aria-label', label)
  const sync = () => {
    const text = select.selectedOptions[0]?.textContent.trim() ?? ''
    trigger.textContent = text
    trigger.setAttribute('aria-label', label + ': ' + text)
    trigger.disabled = select.disabled
  }
  const items = () => [...menu.querySelectorAll('button:not(:disabled)')]
  const open = () => {
    if (menu.matches(':popover-open')) {
      menu.hidePopover()
      return
    }
    menu.replaceChildren(...[...select.options].map(option => {
      const item = document.createElement('button')
      item.type = 'button'
      item.tabIndex = -1
      item.disabled = option.disabled
      item.setAttribute('role', 'option')
      item.setAttribute('aria-selected', String(option.selected))
      item.textContent = option.textContent
      item.addEventListener('click', () => {
        select.selectedIndex = option.index
        select.dispatchEvent(new Event('input', { bubbles: true }))
        select.dispatchEvent(new Event('change', { bubbles: true }))
        if (menu.matches(':popover-open')) menu.hidePopover()
        trigger.focus({ preventScroll: true })
      })
      return item
    }))
    menu.showPopover()
    const rect = trigger.getBoundingClientRect()
    const below = innerHeight - rect.bottom - 8
    const above = rect.top - 8
    const showAbove = below < Math.min(menu.scrollHeight, 240) && above > below
    Object.assign(menu.style, {
      left: rect.left + 'px',
      width: rect.width + 'px',
      maxHeight: Math.max(0, Math.min(260, showAbove ? above : below)) + 'px',
      top: showAbove ? 'auto' : rect.bottom + 3 + 'px',
      bottom: showAbove ? innerHeight - rect.top + 3 + 'px' : 'auto'
    })
    const current = items().find(item => item.getAttribute('aria-selected') === 'true') ?? items()[0]
    current?.focus({ preventScroll: true })
    if (current && current.offsetTop + current.offsetHeight > menu.clientHeight) menu.scrollTop = current.offsetTop
  }
  menu.addEventListener('toggle', () => {
    trigger.setAttribute('aria-expanded', String(menu.matches(':popover-open')))
  })
  menu.addEventListener('keydown', event => {
    if (event.key === 'Tab') {
      menu.hidePopover()
      trigger.focus()
      return
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const options = items()
    const index = options.indexOf(document.activeElement)
    if (event.key === 'Home') options[0]?.focus()
    else if (event.key === 'End') options.at(-1)?.focus()
    else options[Math.max(0, Math.min(options.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)))]?.focus()
  })
  trigger.addEventListener('click', event => {
    event.preventDefault()
    open()
  })
  trigger.addEventListener('keydown', event => {
    if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return
    event.preventDefault()
    open()
  })
  select.after(trigger, menu)
  select.addEventListener('change', sync)
  new MutationObserver(sync).observe(select, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'selected'] })
  sync()
}

function addPointsStepper(input) {
  if (input.nextElementSibling?.matches('[data-mdt-points-stepper]')) return
  const group = document.createElement('span')
  group.setAttribute('data-mdt-points-stepper', '')
  for (const step of [1, -1]) {
    const button = document.createElement('button')
    button.type = 'button'
    button.tabIndex = -1
    button.setAttribute('aria-label', step > 0 ? 'Increase points' : 'Decrease points')
    button.addEventListener('click', () => {
      if (input.disabled || input.readOnly) return
      if (step > 0) input.stepUp()
      else input.stepDown()
      input.dispatchEvent(new Event('input', { bubbles: true }))
      input.dispatchEvent(new Event('change', { bubbles: true }))
      input.focus()
    })
    group.append(button)
  }
  input.after(group)
}

function applyLspdTheme({ theme, colors, navigation }) {
  const root = document.documentElement
  if (!root || !SKINS.includes(theme)) return

  if (root.dataset.mdtLspdSkin !== theme) {
    for (const [name, value] of Object.entries(colors)) {
      root.style.setProperty('--mdt-portal-' + name, value)
    }
    root.dataset.mdtLspdSkin = theme
  }
  const side = navigation?.side === 'right' ? 'right' : 'left'
  if (root.dataset.mdtPortalNavSide !== side) root.dataset.mdtPortalNavSide = side
  root.toggleAttribute('data-mdt-portal-compact-nav', navigation?.compact === true)
  if (lspdCssInstalled) return

  const updateSection = () => {
    const [, area, section] = location.pathname.split('/')
    const name = area === 'panel' ? section || 'dashboard' : ''
    if (root.dataset.mdtPortalSection !== name) root.dataset.mdtPortalSection = name
    root.toggleAttribute('data-mdt-portal-composer', /^\/panel\/discussions\/(?:.*\/)?topics\/(?:create|[^/]+\/edit)\/?$/.test(location.pathname))
  }
  updateSection()
  window.navigation?.addEventListener('currententrychange', updateSection)
  webFrame.insertCSS(PORTAL_CSS, { cssOrigin: 'user' })
  const initialize = () => {
    lockPortalAppearance(root)
    observePortalContent()
  }
  if (document.body) initialize()
  else document.addEventListener('DOMContentLoaded', initialize, { once: true })
  lspdCssInstalled = true
  ipcRenderer.sendToHost('mdt:portal-styled')
}

const PORTAL_CSS = `
html[data-mdt-lspd-skin] {
  --portal-font: "Segoe UI", Tahoma, sans-serif;
  --portal-link: var(--mdt-portal-link, #224F78);
  --portal-window: var(--mdt-portal-cad-glass, var(--mdt-portal-header));
  --portal-title: var(--mdt-portal-cad-nav, var(--mdt-portal-header));
  --portal-title-text: var(--mdt-portal-cad-nav-ink, var(--mdt-portal-text));
  --portal-primary: var(--mdt-portal-sel);
  --portal-primary-text: var(--mdt-portal-sel-text);
  --portal-selection-edge: var(--portal-link);
  --portal-control-hover: color-mix(in srgb, var(--portal-selection-edge) 10%, var(--mdt-portal-field));
  --portal-selected: color-mix(in srgb, var(--portal-selection-edge) 18%, var(--mdt-portal-field));
  --portal-selected-text: var(--mdt-portal-text);
  --portal-notice: #76501B;
  --portal-info: #145C77;
  --portal-award: #674498;
  --portal-negative: #9D2529;
  --portal-positive: #216740;
  --color-state-success: var(--portal-positive) !important;
  --color-state-warning: var(--portal-notice) !important;
  --color-state-danger: var(--portal-negative) !important;
  --color-state-info: var(--portal-info) !important;
  --color-cat-cyan: var(--portal-info) !important;
  --color-cat-violet: var(--portal-award) !important;
  --portal-button: var(--mdt-portal-cad-glass, var(--mdt-portal-btn-face));
  --portal-discussion-control-height: 38px;
  --portal-tab-selected: var(--portal-selected);
  --portal-tab-selected-text: var(--portal-selected-text);
  --portal-rail: var(--mdt-portal-cad-rail, var(--mdt-portal-panel-alt));
  --portal-inset: color-mix(in srgb, var(--mdt-portal-panel-alt) 38%, var(--mdt-portal-field));
  --font-sans: var(--portal-font) !important;
  --color-panel-canvas: var(--mdt-portal-panel) !important;
  --color-panel-rail: var(--mdt-portal-panel-alt) !important;
  --color-panel-raised: var(--mdt-portal-field) !important;
  --color-panel-raised-2: var(--mdt-portal-panel-alt) !important;
  --color-panel-sunken: var(--mdt-portal-panel-alt) !important;
  --color-panel-bone: var(--mdt-portal-panel-alt) !important;
  --color-panel-hover: var(--mdt-portal-hover) !important;
  --color-panel-divider: var(--mdt-portal-border) !important;
  --color-panel-divider-strong: var(--mdt-portal-field-border) !important;
  --color-panel-control: var(--mdt-portal-field-border) !important;
  --color-panel-strong: var(--mdt-portal-text) !important;
  --color-panel-text: var(--mdt-portal-text) !important;
  --color-panel-secondary: var(--mdt-portal-text-muted) !important;
  --color-panel-muted: var(--mdt-portal-text-muted) !important;
  --color-panel-faint: var(--mdt-portal-text-muted) !important;
  --color-panel-mention: var(--portal-link) !important;
  --color-panel-accent: var(--portal-link) !important;
  --color-panel-accent-soft: var(--mdt-portal-hover) !important;
  --color-panel-gold-fill: var(--portal-primary) !important;
  --color-panel-on-gold: var(--portal-primary-text) !important;
  --color-panel-plate: var(--mdt-portal-field) !important;
  --color-panel-plate-edge: var(--mdt-portal-border) !important;
  --color-panel-plate-ink: var(--mdt-portal-text) !important;
  --color-lspd-surface: var(--mdt-portal-panel) !important;
  --color-lspd-surface-dark: var(--mdt-portal-panel-alt) !important;
  --color-lspd-text: var(--mdt-portal-text) !important;
  --color-lspd-text-muted: var(--mdt-portal-text-muted) !important;
  --color-lspd-border: var(--mdt-portal-border) !important;
  --color-lspd-border-strong: var(--mdt-portal-field-border) !important;
  --color-lspd-focus: var(--portal-link) !important;
  --color-lspd-newsbar: var(--mdt-portal-panel-alt) !important;
  --color-gold-200: var(--portal-link) !important;
  --color-gold-300: var(--portal-link) !important;
  --color-gold-400: var(--portal-link) !important;
  color-scheme: light !important;
}
html[data-mdt-lspd-skin^="p1"] { --portal-font: Tahoma, "Microsoft Sans Serif", sans-serif; }
html[data-mdt-lspd-skin="p1"] {
  --portal-primary: #244F78;
  --portal-identity-divider: #000;
}
html[data-mdt-lspd-skin="p1dark"] { --portal-link: #E4CD8A; }
html[data-mdt-lspd-skin="aero"] { --portal-primary: #286DAC; }
html[data-mdt-lspd-skin^="aero"] {
  --portal-tab-selected: var(--mdt-portal-cad-selected, var(--portal-selected));
  --portal-tab-selected-text: var(--portal-title-text);
}
html[data-mdt-lspd-skin]:is([data-mdt-lspd-skin="p1dark"], [data-mdt-lspd-skin="aerodark"], [data-mdt-lspd-skin="aerolapd"]) {
  color-scheme: dark !important;
  --portal-notice: #F2CB85;
  --portal-info: #95D8EE;
  --portal-award: #DBC5FD;
  --portal-negative: #FFAFAD;
  --portal-positive: #9AE2B2;
}

@scope (html[data-mdt-lspd-skin]) {
  [data-mdt-portal-theme-picker],
  :is(button, [role="button"]):is([aria-label="Feedback" i], [aria-label^="Send feedback" i], [title^="Send feedback" i], [title="Feedback" i]),
  a:is([href="https://mdc.gta.world"], [href^="https://mdc.gta.world/"]) :is(.lucide-external-link, svg[data-icon="external-link"]) { display: none !important; }

  #drdb-boot {
    background: var(--mdt-portal-panel) !important;
    color: var(--mdt-portal-text) !important;
    font-family: var(--portal-font) !important;
    box-shadow: none !important;
    isolation: isolate !important;
  }
  #drdb-boot :where(*) { visibility: hidden !important; }
  #drdb-boot::before, #drdb-boot::after {
    position: absolute !important;
    z-index: 1 !important;
    inset: auto !important;
    inset-inline-start: 50% !important;
    inset-block-start: 50% !important;
    transform: translate(-50%, -50%) !important;
    pointer-events: none !important;
  }
  #drdb-boot::before {
    box-sizing: border-box !important;
    content: "Opening Portal…" !important;
    inline-size: min(260px, calc(100% - 32px)) !important;
    block-size: auto !important;
    padding: 14px 15px 28px !important;
    background: var(--portal-window) !important;
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    color: var(--mdt-portal-text) !important;
    box-shadow: none !important;
    opacity: 1 !important;
    font: 600 13px/1.4 var(--portal-font) !important;
    letter-spacing: normal !important;
    text-align: start !important;
    animation: none !important;
  }
  #drdb-boot::after {
    content: "" !important;
    margin-block-start: 12px !important;
    inline-size: min(230px, calc(100% - 62px)) !important;
    block-size: 6px !important;
    border: 1px solid var(--mdt-portal-field-border) !important;
    border-radius: 0 !important;
    box-shadow: none !important;
    filter: none !important;
    background: linear-gradient(90deg, transparent 0 38%, var(--portal-link) 38% 62%, transparent 62%) 0 0 / 170% 100% no-repeat var(--mdt-portal-field) !important;
    opacity: 1 !important;
    animation: mdt-portal-progress 1.5s ease-in-out infinite alternate !important;
  }
  @media (prefers-reduced-motion: reduce) {
    #drdb-boot::after { animation: none !important; }
  }
  :scope[data-mdt-portal-section="login"] #app :is(img, picture, div:has(> img)):not(:where(.prose *, header *, footer *)) {
    background: transparent !important;
    box-shadow: none !important;
    filter: none !important;
  }
  :scope[data-mdt-portal-section="login"] #app :is(picture, div:has(> img)):not(:where(.prose *, header *, footer *))::before,
  :scope[data-mdt-portal-section="login"] #app :is(picture, div:has(> img)):not(:where(.prose *, header *, footer *))::after {
    background: none !important;
    box-shadow: none !important;
    filter: none !important;
  }
  :scope[data-mdt-portal-section="login"] #app img:not(:where(.prose *, header *, footer *)) {
    max-inline-size: min(100%, 96px) !important;
    block-size: auto !important;
    object-fit: contain !important;
    border-radius: 50% !important;
  }
  :scope[data-mdt-portal-section="login"] #app :is(form, section, div[class*="rounded"]):has(> a[href^="/panel/auth/"], > a[href^="https://lspd.gta.world/panel/auth/"]) {
    background: var(--mdt-portal-field) !important;
    color: var(--mdt-portal-text) !important;
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    box-shadow: none !important;
  }

  body:has(#app), #app, #app > div:first-child, #app main.panel-enter, #portal-main {
    background: var(--mdt-portal-panel) !important;
    color: var(--mdt-portal-text) !important;
    font-family: var(--portal-font) !important;
  }
  #app { font-size: 13px !important; line-height: 1.5 !important; }
  #app :is(h1, h2, h3, h4, .font-serif, .font-sans) { font-family: var(--portal-font) !important; }
  #app main.panel-enter { min-width: 0; }
  #app main.panel-enter > header,
  #app main.panel-enter > div > header {
    padding: 10px 16px !important;
    background: var(--portal-window) !important;
    color: var(--mdt-portal-text) !important;
    border-bottom: 1px solid var(--mdt-portal-border) !important;
  }
  #app main.panel-enter > header :is(h1, nav, nav a),
  #app main.panel-enter > div > header :is(h1, nav, nav a) {
    color: var(--mdt-portal-text) !important;
  }
  #app main.panel-enter > header nav,
  #app main.panel-enter > div > header nav { letter-spacing: .06em !important; }
  #app main.panel-enter h1 { font-size: 19px !important; line-height: 1.3 !important; letter-spacing: 0 !important; }
  ${PORTAL_DISCUSSION_HEADER} {
    box-sizing: border-box !important;
    min-inline-size: 0 !important;
    max-inline-size: 100% !important;
    margin-block-end: 12px !important;
    overflow: visible !important;
    background: var(--mdt-portal-header) !important;
  }
  ${PORTAL_DISCUSSION_HEADER} :is(.flex, .inline-flex):has(> :is(h1, div:has(h1), button, a, form, input), > :is(div, label):has(input[type="search"])) {
    flex-wrap: wrap !important;
    row-gap: 8px !important;
    min-inline-size: 0 !important;
    max-inline-size: 100% !important;
  }
  ${PORTAL_DISCUSSION_HEADER} :is(.flex, .inline-flex) > :is(div, form, label),
  ${PORTAL_DISCUSSION_HEADER} :is(form, input[type="search"], div:has(> input[type="search"])) {
    box-sizing: border-box !important;
    min-inline-size: 0 !important;
    max-inline-size: 100% !important;
  }
  ${PORTAL_DISCUSSION_HEADER} :is(.flex, .inline-flex) > :is(button, a) { white-space: nowrap !important; }
  :scope[data-mdt-portal-section="discussions"] #app main :is(.mx-auto, [class*="grid-cols-"], ul.divide-y):not(:where(.prose *, .tiptap *, [contenteditable] *)) {
    box-sizing: border-box !important;
    min-inline-size: 0 !important;
    max-inline-size: 100% !important;
  }
  :scope[data-mdt-portal-section="discussions"] #app main :is([role="status"], .border, .rounded-xl):has(a:is([href*="/discussions/unread"], [href*="/discussions/new"])) {
    min-inline-size: 0 !important;
    flex-wrap: wrap !important;
    white-space: normal !important;
    overflow-wrap: anywhere !important;
  }
  :scope[data-mdt-portal-section="discussions"] #app main :is([role="status"], .border, .rounded-xl):has(a:is([href*="/discussions/unread"], [href*="/discussions/new"])) > :is(div, span, p) {
    min-inline-size: 0 !important;
    flex-wrap: wrap !important;
    white-space: normal !important;
    overflow-wrap: anywhere !important;
  }
  #app main.panel-enter > :is(div, section).mx-auto,
  #app main.panel-enter > div > :is(div, section).mx-auto { max-width: none !important; }
  #app main.panel-enter :is([class*="bg-linear-"], [class*="bg-gradient-"], [class*="bg-[linear-gradient"], [class*="bg-[radial-gradient"], [style*="gradient("]):not(:where(.prose *, .tiptap *, [contenteditable] *, button, a, span, svg)) {
    background-image: none !important;
  }
  #app :is(header.sticky, #portal-main > section:first-child, footer) :is(.bg-lspd-navy, .bg-lspd-navy-dark, .bg-lspd-navy-light),
  #app #portal-main > section:first-child.bg-lspd-navy-dark {
    background: var(--portal-title) !important;
    color: var(--portal-title-text) !important;
  }
  #app :is(header.sticky, #portal-main > section:first-child, footer) :is(.bg-lspd-navy, .bg-lspd-navy-dark, .bg-lspd-navy-light) :is(a, h1, h2, .text-white),
  #app #portal-main > section:first-child.bg-lspd-navy-dark :is(a, h1, h2, .text-white) {
    color: var(--portal-title-text) !important;
  }

  #app :is(aside, .glass-chrome, .sidebar-drawer) {
    background: var(--portal-rail) !important;
    color: var(--mdt-portal-text) !important;
    border-color: var(--mdt-portal-border) !important;
    backdrop-filter: none !important;
    box-shadow: none !important;
  }
  #app .sidebar-drawer { background: var(--mdt-portal-panel-alt) !important; }
  :scope[data-mdt-portal-nav-side="right"] ${PORTAL_RAIL_LAYOUT} > aside {
    order: 1 !important;
    flex-direction: row-reverse !important;
  }
  :scope[data-mdt-portal-nav-side="right"] ${PORTAL_RAIL_LAYOUT} > ${PORTAL_DESKTOP_RAIL} {
    left: auto !important;
    right: 0 !important;
  }
  :scope[data-mdt-portal-nav-side="right"] ${PORTAL_RAIL_LAYOUT} > ${PORTAL_DESKTOP_RAIL} > .border-r {
    border-right-width: 0 !important;
    border-left: 1px solid var(--mdt-portal-border) !important;
  }
  @media (width < 1024px) {
    :scope[data-mdt-portal-nav-side="right"] ${PORTAL_RAIL_LAYOUT} > ${PORTAL_DESKTOP_RAIL}[class~="-translate-x-full"] {
      --tw-translate-x: 100% !important;
      translate: 100% 0 !important;
    }
  }
  :scope[data-mdt-portal-nav-side="right"] ${PORTAL_SIDEBARS}:not(main *) :is([role="menu"], [role="listbox"]).absolute:is([class*="left-full"], [class~="left-[52px]"]) {
    inset-inline-start: auto !important;
    inset-inline-end: 100% !important;
  }
  :scope[data-mdt-portal-compact-nav] #app :is(aside, .glass-chrome):not(main *, .sidebar-drawer):has([href="/panel/generators"]) :is(a, button):not(.sidebar-drawer *, [role="menu"] *, :where(${PORTAL_ACCOUNT_BUTTON})) {
    min-block-size: 32px !important;
    block-size: auto !important;
    padding-block: 3px !important;
    gap: 2px !important;
  }
  #app .sidebar-drawer :is(header, .border-b:has(> h2)) {
    background: var(--portal-window) !important;
    border-color: var(--mdt-portal-border) !important;
  }
  ${PORTAL_CONTROL_AREAS} :where(article, section, aside, div, details, fieldset, form, header, footer, nav, ul, ol, table, button, a, label)[class*="rounded"]:where(.border, .ring, .ring-1, [class*="border-panel-"], [class*="ring-panel-"]):not(:where(.prose, .prose *, .tiptap, .tiptap *, [contenteditable], [contenteditable] *, ${PORTAL_REPORT_SHEET}, ${PORTAL_REPORT_SHEET} *, .rounded-full)) {
    border-radius: 2px !important;
  }
  ${PORTAL_SEARCH_FRAME} {
    box-sizing: border-box !important;
    display: flex !important;
    align-items: center !important;
    gap: 7px !important;
    min-inline-size: 0 !important;
    min-block-size: 30px !important;
    padding: 0 7px !important;
    background: var(--mdt-portal-field) !important;
    color: var(--mdt-portal-text-muted) !important;
    border: 1px solid var(--mdt-portal-field-border) !important;
    border-radius: 2px !important;
    box-shadow: none !important;
  }
  ${PORTAL_SEARCH_FRAME}:focus-within {
    border-color: var(--portal-link) !important;
    box-shadow: inset 0 0 0 1px var(--portal-link) !important;
  }
  ${PORTAL_SEARCH_FRAME} > input {
    flex: 1 1 0 !important;
    min-inline-size: 0 !important;
    inline-size: 100% !important;
    min-block-size: 26px !important;
    margin: 0 !important;
    padding: 0 !important;
    background: transparent !important;
    border: 0 !important;
    border-radius: 0 !important;
    outline: 0 !important;
    box-shadow: none !important;
  }
  ${PORTAL_SEARCH_FRAME} > :is(svg, kbd),
  ${PORTAL_SEARCH_FRAME} > :is(span, div):has(> svg) {
    position: static !important;
    flex: none !important;
    transform: none !important;
    translate: none !important;
  }
  ${PORTAL_SEARCH_FRAME} > kbd {
    padding: 0 4px;
    border: 1px solid var(--mdt-portal-border-lite) !important;
    border-radius: 2px !important;
    background: var(--mdt-portal-panel-alt) !important;
    color: var(--mdt-portal-text-muted) !important;
  }
  ${PORTAL_DISCUSSION_SEARCH},
  ${PORTAL_DISCUSSION_HEADER} [data-new-topic],
  ${PORTAL_DISCUSSION_SORT} {
    box-sizing: border-box !important;
    block-size: var(--portal-discussion-control-height) !important;
  }
  ${PORTAL_DISCUSSION_SORT},
  ${PORTAL_DISCUSSIONS} [data-board-tile] {
    background: var(--portal-button) !important;
    color: var(--mdt-portal-text) !important;
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
  }
  ${PORTAL_DISCUSSION_SORT}:focus-within {
    border-color: var(--portal-selection-edge) !important;
    box-shadow: inset 0 0 0 1px var(--portal-selection-edge) !important;
  }
  ${PORTAL_DISCUSSION_SORT}::after {
    position: absolute;
    inset-inline-end: 11px;
    inset-block-start: calc(50% - 4px);
    inline-size: 7px;
    block-size: 7px;
    border: solid currentColor;
    border-width: 0 1px 1px 0;
    transform: rotate(45deg);
    pointer-events: none;
    content: "";
  }
  ${PORTAL_DISCUSSION_SORT} > select {
    align-self: stretch !important;
    background: transparent !important;
    color: inherit !important;
    appearance: none !important;
    padding-inline: 0 17px !important;
    border: 0 !important;
    outline: none !important;
    box-shadow: none !important;
  }
  ${PORTAL_DISCUSSION_SORT} option {
    background: var(--mdt-portal-field);
    color: var(--mdt-portal-text);
  }
  ${PORTAL_SORT_BUTTON}:has(+ select[data-mdt-portal-sort]) {
    display: none !important;
  }
  #app main select[data-mdt-portal-sort] {
    min-block-size: 32px !important;
    padding-inline: 8px !important;
    background: var(--portal-button) !important;
    border-color: var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    cursor: pointer;
  }
  #app main select[data-mdt-portal-sort]:is(:hover, :focus-visible):not(:disabled) {
    background: var(--portal-control-hover) !important;
    border-color: var(--portal-selection-edge) !important;
  }
  ${PORTAL_DISCUSSION_BADGE},
  ${PORTAL_CHANGELOG_BADGE},
  ${PORTAL_PERSONNEL_BADGE} {
    --portal-badge-ink: var(--mdt-portal-text-muted);
    background: color-mix(in srgb, var(--portal-badge-ink) 9%, var(--mdt-portal-field)) !important;
    color: var(--portal-badge-ink) !important;
    border: 1px solid color-mix(in srgb, var(--portal-badge-ink) 46%, var(--mdt-portal-field)) !important;
    border-radius: 2px !important;
    box-shadow: none !important;
  }
  ${PORTAL_DISCUSSION_BADGE}:is([data-kind="ooc"], [data-discussions-ooc]),
  ${PORTAL_CHANGELOG_BADGE}[data-kind="ooc"] {
    --portal-badge-ink: var(--portal-award);
  }
  ${PORTAL_DISCUSSION_BADGE}[data-kind="ic"],
  ${PORTAL_CHANGELOG_BADGE}[data-kind="ic"] { --portal-badge-ink: var(--portal-positive); }
  ${PORTAL_DISCUSSION_BADGE}[data-new-count],
  ${PORTAL_CHANGELOG_BADGE}[data-changelog-unit] { --portal-badge-ink: var(--portal-info); }
  ${PORTAL_DISCUSSION_BADGE}[data-access-badge]:not([data-tone="department"]),
  ${PORTAL_CHANGELOG_BADGE}[data-entry-new] {
    --portal-badge-ink: var(--portal-notice);
  }
  ${PORTAL_CHANGELOG_BADGE}:is([data-entry-new], [data-entry-voice]) {
    block-size: 22px !important;
  }
  ${PORTAL_PERSONNEL_BADGE}:is([data-course-gives], [data-assignment-badge][data-kind="primary"]) {
    --portal-badge-ink: var(--portal-info);
  }
  ${PORTAL_PERSONNEL_BADGE}.text-state-success { --portal-badge-ink: var(--portal-positive); }
  ${PORTAL_PERSONNEL_BADGE}.text-state-warning { --portal-badge-ink: var(--portal-notice); }
  ${PORTAL_PERSONNEL_BADGE}.text-state-danger { --portal-badge-ink: var(--portal-negative); }
  ${PORTAL_PERSONNEL_BADGE}.text-state-info { --portal-badge-ink: var(--portal-info); }
  ${PORTAL_PERSONNEL_BADGE} {
    display: inline-flex !important;
    align-items: center;
    min-block-size: 22px;
    padding-inline: 7px !important;
    font-size: 11px !important;
    font-weight: 600 !important;
  }
  ${PORTAL_PERSONNEL_BADGE}[data-course-status] { align-self: flex-start; }
  ${PORTAL_PERSONNEL_RECORD_STATUS} {
    box-sizing: border-box !important;
    min-block-size: 32px !important;
    padding-inline: 10px !important;
    font-size: 12px !important;
  }
  #app main button[data-course-card] {
    background: var(--mdt-portal-field) !important;
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    transform: none !important;
  }
  #app main button[data-course-card]:is(:hover, :focus-visible) {
    background: var(--portal-control-hover) !important;
    border-color: var(--portal-selection-edge) !important;
  }
  ${PORTAL_COURSE_PANEL} {
    background: var(--mdt-portal-field) !important;
    border-inline-start: 1px solid var(--mdt-portal-border) !important;
    border-radius: 0 !important;
    color: var(--mdt-portal-text) !important;
  }
  ${PORTAL_COURSE_PANEL} > :is(header, footer) {
    background: var(--portal-window) !important;
    border-color: var(--mdt-portal-border) !important;
  }
  ${PORTAL_COURSE_PANEL} [data-course-panel-close] {
    display: grid;
    place-items: center;
    inline-size: 30px;
    block-size: 30px;
    background: var(--portal-button) !important;
    color: var(--mdt-portal-text) !important;
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
  }
  ${PORTAL_COURSE_PANEL} [data-course-panel-close]:is(:hover, :focus-visible) {
    background: var(--portal-control-hover) !important;
    border-color: var(--portal-selection-edge) !important;
  }
  ${PORTAL_COURSE_PANEL} [data-course-intro] {
    background: var(--portal-inset) !important;
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
  }
  ${PORTAL_COURSE_PANEL} [data-course-intro] > summary {
    padding: 8px 10px !important;
    list-style-position: inside !important;
  }
  ${PORTAL_COURSE_PANEL} [data-course-intro] > .manual-prose {
    margin: 0 !important;
    padding: 8px 10px !important;
    border: 0 !important;
    border-top: 1px solid var(--mdt-portal-border) !important;
    border-radius: 0 !important;
  }
  ${PORTAL_COURSE_PANEL} [data-course-enrolment] > :is(button, a)[data-variant] {
    min-block-size: 32px;
    padding-inline: 12px;
    appearance: none !important;
    background: var(--portal-button) !important;
    color: var(--mdt-portal-text) !important;
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    box-shadow: none !important;
  }
  ${PORTAL_COURSE_PANEL} [data-course-enrolment] > :is(button, a)[data-variant="primary"] {
    background: var(--portal-primary) !important;
    color: var(--portal-primary-text) !important;
    border-color: var(--portal-selection-edge) !important;
    transition-property: color, background-color, border-color !important;
  }
  ${PORTAL_COURSE_PANEL} [data-course-enrolment] > :is(button, a)[data-variant="primary"]:is(:hover, :focus-visible):not(:disabled, [aria-disabled="true"]) {
    background: color-mix(in srgb, var(--portal-primary) 90%, var(--portal-primary-text)) !important;
  }
  ${PORTAL_COURSE_PANEL} [data-course-enrolment] > :is(button, a)[data-variant="primary"]:is(:disabled, [aria-disabled="true"]) {
    background: var(--mdt-portal-panel-alt) !important;
    color: var(--mdt-portal-text-muted) !important;
    border-color: var(--mdt-portal-border) !important;
    opacity: 1 !important;
  }
  ${PORTAL_COURSE_PANEL} [data-course-enrolment] [data-variant="primary"] > .ui-button__label {
    color: inherit !important;
  }
  :scope[data-mdt-portal-section="notice-board"] {
    --portal-notice-control-width: 15rem;
    --portal-notice-control-height: 30px;
  }
  :scope[data-mdt-portal-section="notice-board"] :is(${PORTAL_NOTICE_SEARCH}, ${PORTAL_NOTICE_OFFICER}) {
    box-sizing: border-box !important;
    inline-size: min(100%, var(--portal-notice-control-width)) !important;
  }
  :scope[data-mdt-portal-section="notice-board"] :is(${PORTAL_NOTICE_SEARCH}, ${PORTAL_NOTICE_SELECTION}),
  :scope[data-mdt-portal-section="notice-board"] ${PORTAL_NOTICE_OFFICER} input[aria-label="Filter by the officer a notice concerns"] {
    box-sizing: border-box !important;
    min-block-size: var(--portal-notice-control-height) !important;
    block-size: var(--portal-notice-control-height) !important;
  }
  :scope[data-mdt-portal-section="notice-board"] ${PORTAL_NOTICE_SELECTION} {
    padding: 0 3px 0 7px !important;
    border: 1px solid var(--mdt-portal-field-border) !important;
    border-radius: 2px !important;
    background: var(--mdt-portal-field) !important;
    color: var(--mdt-portal-text) !important;
  }
  :scope[data-mdt-portal-section="notice-board"] ${PORTAL_NOTICE_SELECTION} > button {
    display: grid !important;
    place-items: center;
    inline-size: 22px !important;
    block-size: 22px !important;
    padding: 0 !important;
  }
  #app aside :is(a, button):not([role="menuitem"]) {
    border-radius: 2px !important;
    color: var(--mdt-portal-text) !important;
    text-decoration: none !important;
  }
  #app aside :is(a, button):not(:disabled):hover {
    background: var(--mdt-portal-hover) !important;
    color: var(--mdt-portal-text) !important;
  }
  ${PORTAL_SIDEBARS} ${PORTAL_CURRENT},
  ${PORTAL_SIDEBARS} ${PORTAL_LEGACY_CURRENT} {
    background: var(--portal-selected) !important;
    color: var(--portal-selected-text) !important;
    box-shadow: inset 2px 0 var(--portal-selection-edge) !important;
  }
  ${PORTAL_SIDEBARS} ${PORTAL_CURRENT} :is(span, div, small, time, strong, svg),
  ${PORTAL_SIDEBARS} ${PORTAL_LEGACY_CURRENT} :is(span, div, small, time, strong, svg) { color: inherit !important; opacity: 1 !important; }
  ${PORTAL_RECORD_CATEGORY_ROW},
  ${PORTAL_RECORD_CATEGORY_ROW} a[data-records-category] {
    border-radius: 0 !important;
  }
  ${PORTAL_SELECTED_RECORD_ROW} {
    background: var(--portal-selected) !important;
    box-shadow: inset 2px 0 var(--portal-selection-edge) !important;
  }
  ${PORTAL_SELECTED_RECORD_ROW} a[data-records-category][aria-current="page"] {
    background: transparent !important;
    box-shadow: none !important;
  }
  #app aside > a:has(> img[alt*="seal" i], > img[src*="logo" i]) img { object-fit: contain !important; }
  ${PORTAL_FACTION_LOGO},
  ${PORTAL_FACTION_LOGO}:hover,
  ${PORTAL_FACTION_LOGO} > img {
    background: transparent !important;
    box-shadow: none !important;
    filter: none !important;
    transition-property: none !important;
  }
  #app .sidebar-drawer button[aria-expanded]:not([aria-haspopup]) {
    background: var(--mdt-portal-panel-alt) !important;
    color: var(--mdt-portal-text-muted) !important;
  }
  ${PORTAL_SIDEBARS} button[aria-expanded="true"]:not([aria-current], [aria-pressed="true"], [aria-selected="true"], [aria-haspopup]):not(:hover) {
    background: transparent !important;
    color: var(--mdt-portal-text) !important;
  }
  #app aside ${PORTAL_ACCOUNT_BUTTON} {
    box-sizing: border-box !important;
    inline-size: 38px !important;
    block-size: 38px !important;
    flex: none !important;
    display: grid !important;
    place-items: center !important;
    padding: 3px !important;
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 50% !important;
    background: var(--portal-button) !important;
    appearance: none !important;
    overflow: visible !important;
  }
  #app aside :is(button[aria-label^="Account"], button[aria-haspopup]) img {
    width: 100% !important;
    height: 100% !important;
    max-width: 30px !important;
    max-height: 30px !important;
    display: block !important;
    object-fit: cover !important;
    border-radius: 50% !important;
  }
  #app aside button[aria-label^="Account"]:has(img[data-account-portrait]) {
    grid-template: minmax(0, 1fr) / minmax(0, 1fr) !important;
    padding: 0 !important;
  }
  #app aside button[aria-label^="Account"] > span:has(> img[data-account-portrait]) {
    inline-size: 100% !important;
    block-size: 100% !important;
    border-radius: 50% !important;
    overflow: hidden !important;
  }
  #app aside button[aria-label^="Account"] img[data-account-portrait] {
    max-width: none !important;
    max-height: none !important;
    border-radius: 0 !important;
  }
  #app aside ${PORTAL_ACCOUNT_BUTTON}:is(:hover, [aria-expanded="true"]) {
    border-color: var(--portal-link) !important;
    background: var(--mdt-portal-hover) !important;
  }

  #app :is(.ui-card, section.border, article.border, main .bg-panel-raised.border, details.border),
  #app main [data-mdt-portal-surface],
  body:has(#app) :is([role="dialog"], dialog, [role="alertdialog"]) {
    background: var(--mdt-portal-field) !important;
    color: var(--mdt-portal-text) !important;
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    box-shadow: none !important;
  }
  #app :is(.ui-card, section.border) > header,
  body:has(#app) :is([role="dialog"], dialog, [role="alertdialog"]) > header,
  #app :is(.ui-card, section.border) > .border-b:first-child,
  #app table thead,
  #app main.panel-enter :is(ul, ol)[class*="divide-panel"] > li:first-child:has([role="columnheader"]) {
    background: var(--portal-window) !important;
    color: var(--mdt-portal-text) !important;
    border-color: var(--mdt-portal-border) !important;
    box-shadow: inset 0 -1px var(--mdt-portal-border) !important;
  }
  #app :is(.ui-card, section.border) > header { padding: 5px 8px !important; }
  #app main .ctb :is(.card, .seg, .pill),
  #app main [data-my-contributions-card] {
    border-color: var(--mdt-portal-border) !important;
    border-radius: 2px !important;
  }
  #app main :is(.ctb .card, [data-my-contributions-card]) > .card-h {
    background: var(--portal-window) !important;
    border-color: var(--mdt-portal-border) !important;
  }
  #app main .ctb .on-desktop > .cols:not(.imp-cols) > .card {
    min-inline-size: 0 !important;
    margin-block-start: 0 !important;
  }
  @media (width > 820px) {
    #app main .ctb .on-desktop > .cols:not(.imp-cols) {
      grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
      align-items: stretch !important;
    }
  }
  #app main.panel-enter :is([class*="divide-panel"], fieldset, .ui-card) {
    border-color: var(--mdt-portal-border) !important;
  }
  :scope[data-mdt-portal-section="discussions"] #app main :is(article, div.overflow-hidden):is(.border, [class*="border-panel"], [class*="ring-panel"]):not(:where(.prose *, .tiptap *, [contenteditable] *)),
  :scope[data-mdt-portal-section="dashboard"] #app main :is(section, article, div:has(> header)):is([class*="rounded-lg"], [class*="rounded-xl"], [class*="rounded-2xl"]):not(:where(.prose *)),
  :scope[data-mdt-portal-composer] #app main :is(form, aside):has([contenteditable], > :is(h2, h3, section, div)),
  :scope[data-mdt-portal-composer] #app main :is(form, aside) :is(section, div):is(.rounded-xl, .rounded-2xl):has(> :is(h2, h3, header, fieldset, [class*="divide-"])) {
    background: var(--mdt-portal-field) !important;
    color: var(--mdt-portal-text) !important;
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    box-shadow: none !important;
  }
  ${PORTAL_AWARDS_CARD} > :where(div, section, span) {
    background: transparent !important;
    border-radius: 0 !important;
    border-color: var(--mdt-portal-border) !important;
    box-shadow: none !important;
  }
  ${PORTAL_AWARDS_CARD} {
    background: var(--portal-window) !important;
    color: var(--mdt-portal-text) !important;
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    box-shadow: none !important;
  }
  ${PORTAL_AWARDS_CARD} :where(div, span).absolute:is(.pointer-events-none, [aria-hidden="true"], .inset-0:empty):not(:has(img)),
  ${PORTAL_AWARDS_CARD} :where(div, span).absolute:empty {
    visibility: hidden !important;
    background: none !important;
    border-color: transparent !important;
    box-shadow: none !important;
  }
  ${PORTAL_AWARDS_CARD} :where(div, span, a, p, small, strong, h2, h3, h4) {
    background: transparent !important;
    color: var(--mdt-portal-text) !important;
    font-family: var(--portal-font) !important;
    filter: none !important;
    opacity: 1 !important;
    text-shadow: none !important;
  }
  ${PORTAL_AWARDS_CARD} :is(span, strong)[class*="rounded"]:not(:has(img, svg, h2, h3, p)) {
    background: var(--mdt-portal-panel-alt) !important;
    border-color: var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    box-shadow: none !important;
  }
  ${PORTAL_AWARDS_CARD} img { object-fit: contain !important; filter: none !important; }
  ${PORTAL_AWARDS_CARD}:has(> .plaque-in) {
    padding: 0 !important;
    background: var(--mdt-portal-field) !important;
  }
  ${PORTAL_AWARDS_CARD} > .plaque-in {
    background: var(--portal-window) !important;
    border: 0 !important;
    border-radius: 1px !important;
    box-shadow: none !important;
  }
  ${PORTAL_AWARDS_CARD} > .plaque-in::before,
  ${PORTAL_AWARDS_CARD} > .plaque-in::after {
    content: none !important;
  }
  ${PORTAL_AWARDS_CARD} .plaque-no {
    background: transparent !important;
    color: var(--mdt-portal-text) !important;
    border: 1px solid var(--mdt-portal-field-border) !important;
    border-radius: 2px !important;
    box-shadow: none !important;
  }
  ${PORTAL_AWARDS_CARD} .nameplate {
    background: transparent !important;
    border: 0 !important;
    padding: 0 !important;
    box-shadow: none !important;
  }
  :scope[data-mdt-portal-section="users"] #app main .bg-panel-sunken:has(> div > img.object-contain + p + h2):not(:where(.prose *, .tiptap *)) {
    background: var(--mdt-portal-field) !important;
    border-color: var(--mdt-portal-border) !important;
    border-radius: 2px !important;
  }
  :scope[data-mdt-lspd-skin="p1"] #app .badge-edge:not(:where(.prose *, .tiptap *, [contenteditable] *)),
  :scope:is([data-mdt-portal-section="users"], [data-mdt-portal-section="dashboard"]) #app main header + .badge-edge {
    block-size: 1px !important;
    background: var(--portal-identity-divider, var(--mdt-portal-border)) !important;
  }
  ${PORTAL_AWARDS_CARD}::before,
  ${PORTAL_AWARDS_CARD}::after,
  ${PORTAL_AWARDS_CARD} :where(div, section, span)::before,
  ${PORTAL_AWARDS_CARD} :where(div, section, span)::after {
    background: none !important;
    border-color: transparent !important;
    box-shadow: none !important;
  }
  :scope[data-mdt-portal-section="users"] #app main [data-mdt-portal-rank] {
    background: var(--portal-window) !important;
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    box-shadow: none !important;
    color: var(--mdt-portal-text) !important;
    letter-spacing: normal !important;
  }
  :scope[data-mdt-portal-section="users"] #app main [data-mdt-portal-rank] > :not(:empty) {
    color: inherit !important;
    letter-spacing: inherit !important;
  }
  :scope[data-mdt-portal-section="users"] #app main a[aria-current="page"] {
    background: var(--portal-selected) !important;
    color: var(--portal-selected-text) !important;
  }
  #app main #dashboard-recent {
    min-inline-size: 0 !important;
    overflow: visible !important;
    text-overflow: clip !important;
    white-space: normal !important;
  }
  :scope[data-mdt-portal-composer] #app main aside:has(> :is(.rounded-xl, .rounded-2xl, [data-mdt-portal-surface])) {
    background: transparent !important;
    border: 0 !important;
  }
  :scope[data-mdt-portal-section="discussions"] #app main :is(article, div.overflow-hidden):is(.border, [class*="border-panel"], [class*="ring-panel"]) > :is(header, .grid.border-b),
  :scope[data-mdt-portal-section="dashboard"] #app main :is(section, article, div)[class*="rounded"] > :is(header, .border-b:first-child) {
    background: var(--portal-window) !important;
    border-color: var(--mdt-portal-border) !important;
    color: var(--mdt-portal-text) !important;
  }
  :scope[data-mdt-portal-section="discussions"] #app main article :is(aside, .border-r):has(img) {
    background: var(--mdt-portal-panel-alt) !important;
    border-color: var(--mdt-portal-border) !important;
  }
  :scope[data-mdt-portal-section="discussions"] #app main article :is(blockquote, .prose blockquote) {
    background: var(--mdt-portal-panel-alt) !important;
    border-color: var(--mdt-portal-field-border) !important;
    color: var(--mdt-portal-text) !important;
    border-radius: 2px !important;
  }
  :scope[data-mdt-portal-section="mail"] #app main :is(aside, [class*="divide-panel"], .overflow-y-auto.border-r) {
    background: var(--portal-inset) !important;
    border-color: var(--mdt-portal-border) !important;
    min-width: 0;
  }
  :scope[data-mdt-portal-section="mail"] #app main :is([role="option"], [aria-current="true"], [aria-selected="true"]):not(:where([role="listbox"] *, .prose *)) {
    border-radius: 2px !important;
  }
  :scope[data-mdt-portal-section="mail"] #app main :is([aria-current="true"], [aria-selected="true"]):not(:where([role="listbox"] *, .prose *)) {
    background: var(--mdt-portal-hover) !important;
    color: var(--mdt-portal-text) !important;
  }
  ${PORTAL_WATERMARK_FRAME} {
    position: absolute !important;
    inset: 0 !important;
    inline-size: 100% !important;
    block-size: 100% !important;
    pointer-events: none !important;
    transform: none !important;
    translate: none !important;
  }
  ${PORTAL_WATERMARK_FRAME} ${PORTAL_WATERMARK},
  #app main .absolute.pointer-events-none:is(${PORTAL_WATERMARK}) {
    position: absolute !important;
    inset: 6px !important;
    margin: auto !important;
    inline-size: 150px !important;
    block-size: 150px !important;
    max-inline-size: calc(100% - 12px) !important;
    max-block-size: calc(100% - 12px) !important;
    object-fit: contain !important;
    object-position: center !important;
    transform: none !important;
    translate: none !important;
  }
  #app main :is(.empty-state, .relative) > .pointer-events-none[style*="background-image"][style*="url("] {
    inset: 0 !important;
    inline-size: 100% !important;
    block-size: 100% !important;
    transform: none !important;
    translate: none !important;
    background-position: center !important;
    background-size: auto min(150px, calc(100% - 12px)) !important;
    background-repeat: no-repeat !important;
  }
  #app :is([role="alert"], [role="status"].border) {
    background: var(--mdt-portal-panel-alt) !important;
    color: var(--mdt-portal-text) !important;
    border-color: var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    box-shadow: none !important;
  }
  body:has(#app) :is([role="dialog"], dialog, [role="alertdialog"]) {
    box-shadow: 0 6px 16px #0006 !important;
  }
  body:has(#app) [data-history-dialog][aria-modal="true"] {
    background: #0006 !important;
    border: 0 !important;
    border-radius: 0 !important;
    box-shadow: none !important;
  }
  ${PORTAL_HISTORY_PANEL} {
    display: flex !important;
    flex-direction: column !important;
    max-block-size: min(85dvh, calc(100dvh - 32px)) !important;
    padding: 0 !important;
    overflow: hidden !important;
    background: var(--mdt-portal-field) !important;
    color: var(--mdt-portal-text) !important;
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    box-shadow: 0 6px 16px #0006 !important;
  }
  ${PORTAL_HISTORY_PANEL} > div:first-child {
    flex: none !important;
    margin: 0 !important;
    padding: 8px 12px !important;
    background: var(--portal-window) !important;
    border-bottom: 1px solid var(--mdt-portal-border) !important;
  }
  ${PORTAL_HISTORY_PANEL} > div:first-child button,
  ${PORTAL_RECORD_ENTRY_ACTIONS} > button {
    box-sizing: border-box !important;
    display: inline-grid !important;
    place-items: center !important;
    flex: none !important;
    inline-size: 30px !important;
    block-size: 30px !important;
    padding: 0 !important;
    appearance: none !important;
    background: var(--portal-button) !important;
    color: var(--mdt-portal-text) !important;
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
  }
  ${PORTAL_HISTORY_PANEL} > div:first-child button:hover,
  ${PORTAL_RECORD_ENTRY_ACTIONS} > button:hover:not(:disabled) {
    background: var(--portal-control-hover) !important;
    border-color: var(--portal-selection-edge) !important;
  }
  ${PORTAL_HISTORY_PANEL} > [data-content-history] {
    min-block-size: 0 !important;
    padding: 12px !important;
    overflow: auto !important;
    overscroll-behavior: contain;
    overflow-wrap: anywhere;
    border: 0 !important;
    border-radius: 0 !important;
  }
  ${PORTAL_RECORD_ENTRY_ACTIONS} { gap: 4px !important; }
  ${PORTAL_RECORD_ENTRY_ACTIONS} > button > svg {
    inline-size: 14px !important;
    block-size: 14px !important;
  }
  ${PORTAL_RECORD_ENTRY_ACTIONS} > button[aria-label="Remove entry"] {
    color: var(--portal-negative) !important;
  }
  body:has(#app) :is([role="menu"], [role="listbox"], [role="tooltip"], [data-popper-placement]:has([role="option"])) {
    background: var(--mdt-portal-field) !important;
    color: var(--mdt-portal-text) !important;
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    box-shadow: 0 3px 8px #0004 !important;
  }
  body:has(#app) :is([role="option"], [role="menuitem"]):is(:hover, [aria-selected="true"], [data-highlighted]) {
    background: var(--portal-selected) !important;
    color: var(--portal-selected-text) !important;
  }
  #app table:not(:where(.prose *, .tiptap *, [contenteditable] *)) th { color: var(--mdt-portal-text) !important; }
  #app table:not(:where(.prose *, .tiptap *, [contenteditable] *)) tbody tr:nth-child(even),
  #app main.panel-enter :is(ul, ol)[class*="divide-panel"] > li:nth-child(even) { background: var(--mdt-portal-panel-alt) !important; }
  #app table:not(:where(.prose *, .tiptap *, [contenteditable] *)) tbody tr:hover,
  #app main.panel-enter :is(ul, ol)[class*="divide-panel"] > li:hover { background: var(--mdt-portal-hover) !important; }

  body:has(#app) :is(form, fieldset) { border-color: var(--mdt-portal-border) !important; }
  body:has(#app) :is(form, fieldset) :is(legend, label) { color: var(--mdt-portal-text) !important; }
  body:has(#app) :is(input:not([type="hidden"], [type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="button"], [type="submit"], [type="reset"], [type="image"]), textarea, select, [contenteditable="true"], [contenteditable="plaintext-only"], [role="combobox"]:not(button, :has(input))) {
    background: var(--mdt-portal-field) !important;
    border: 1px solid var(--mdt-portal-field-border) !important;
    border-radius: 2px !important;
    color: var(--mdt-portal-text) !important;
    box-shadow: none !important;
    font-family: var(--portal-font) !important;
    caret-color: var(--mdt-portal-text) !important;
  }
  body:has(#app) :is(input, textarea)::placeholder { color: var(--mdt-portal-text-muted) !important; opacity: 1 !important; }
  body:has(#app) :is(input:not([type]), input:is([type="text"], [type="search"], [type="email"], [type="url"], [type="tel"], [type="password"]), textarea) {
    appearance: none !important;
    padding: 3px 6px;
  }
  body:has(#app) :is(select, input:not([type]), input:is([type="text"], [type="search"], [type="email"], [type="password"])) { min-height: 24px; }
  body:has(#app) :is([contenteditable="true"], [contenteditable="plaintext-only"]):not(.prose) { padding: 6px 8px; }
  body:has(#app) input:is([type="checkbox"], [type="radio"], [type="range"]) { accent-color: var(--portal-link); }
  body:has(#app) :is(input, textarea, select, [contenteditable])[aria-invalid="true"] {
    border-color: var(--mdt-portal-danger) !important;
    box-shadow: inset 2px 0 var(--mdt-portal-danger) !important;
  }
  body:has(#app) :is(input, textarea, select):is(:disabled, [readonly]) { background: var(--mdt-portal-panel-alt) !important; }
  #app main [data-import-entry] :is(select[data-entry-option], input[data-entry-points], button[data-mdt-contribution-picker]) {
    box-sizing: border-box !important;
    inline-size: 100% !important;
    min-inline-size: 0 !important;
    block-size: 36px !important;
    background: var(--mdt-portal-field) !important;
    color: var(--mdt-portal-text) !important;
    border: 1px solid var(--mdt-portal-field-border) !important;
    border-radius: 2px !important;
  }
  #app main select[data-entry-option]:has(+ button[data-mdt-contribution-picker]) { display: none !important; }
  #app main button[data-mdt-contribution-picker] {
    position: relative;
    appearance: none !important;
    padding-inline: 10px 27px !important;
    text-align: start;
    white-space: nowrap;
    text-overflow: ellipsis;
    overflow: hidden;
  }
  #app main button[data-mdt-contribution-picker]::after {
    content: '';
    position: absolute;
    inset-inline-end: 11px;
    inset-block-start: calc(50% - 5px);
    inline-size: 7px;
    block-size: 7px;
    border: solid currentColor;
    border-width: 0 1px 1px 0;
    transform: rotate(45deg);
  }
  body:has(#app) [data-mdt-contribution-options] {
    position: fixed;
    box-sizing: border-box;
    inset: auto;
    margin: 0;
    padding: 2px;
    overflow: auto;
    background: var(--mdt-portal-field) !important;
    color: var(--mdt-portal-text) !important;
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    box-shadow: 0 3px 10px #0003 !important;
  }
  body:has(#app) [data-mdt-contribution-options] > button {
    display: block;
    inline-size: 100%;
    min-block-size: 28px;
    padding: 4px 8px;
    text-align: start;
    white-space: normal;
    border-radius: 2px;
    color: var(--mdt-portal-text) !important;
  }
  body:has(#app) [data-mdt-contribution-options] > button:focus-visible {
    background: var(--portal-control-hover) !important;
    outline-offset: -2px !important;
  }
  body:has(#app) [data-mdt-contribution-options] > button[aria-selected="true"] {
    background: var(--portal-selected) !important;
  }
  #app main [data-import-entry] div:has(> [data-mdt-points-stepper]) { position: relative; }
  #app main input[data-entry-points]:has(+ [data-mdt-points-stepper]):not(:disabled, [readonly]) {
    padding-inline-end: 26px !important;
  }
  #app main input[data-entry-points]:has(+ [data-mdt-points-stepper])::-webkit-inner-spin-button { appearance: none; }
  #app main [data-mdt-points-stepper] {
    position: absolute;
    inset-inline-end: 1px;
    inset-block-end: 1px;
    block-size: 34px;
    display: grid;
    grid-template-rows: repeat(2, 1fr);
    border-inline-start: 1px solid var(--mdt-portal-border);
  }
  #app main input[data-entry-points]:is(:disabled, [readonly]) + [data-mdt-points-stepper] {
    display: none;
  }
  #app main [data-mdt-points-stepper] > button {
    inline-size: 21px;
    display: grid;
    place-items: center;
    color: var(--mdt-portal-text) !important;
    background: var(--portal-button) !important;
  }
  #app main [data-mdt-points-stepper] > button:first-child { border-block-end: 1px solid var(--mdt-portal-border); }
  #app main [data-mdt-points-stepper] > button:hover { background: var(--portal-control-hover) !important; }
  #app main [data-mdt-points-stepper] > button::before {
    content: '';
    inline-size: 5px;
    block-size: 5px;
    border: solid currentColor;
    border-width: 1px 0 0 1px;
    transform: translateY(1px) rotate(45deg);
  }
  #app main [data-mdt-points-stepper] > button:last-child::before { transform: translateY(-1px) rotate(225deg); }
  ${PORTAL_DATE_TRIGGER} {
    inset-block: 1px !important;
    inset-inline-end: 1px !important;
    appearance: none !important;
    background: none !important;
    border: 0 !important;
    border-radius: 0 !important;
    box-shadow: none !important;
    color: var(--mdt-portal-text) !important;
    transition-property: color !important;
  }
  ${PORTAL_DATE_TRIGGER}:is(:hover, :focus-visible, [aria-expanded="true"]):not(:disabled) { color: var(--portal-link) !important; }
  ${PORTAL_DATE_TRIGGER}:focus-visible { outline-offset: -2px !important; }
  ${PORTAL_SWITCH} {
    position: relative !important;
    display: inline-block !important;
    box-sizing: border-box !important;
    flex: none !important;
    inline-size: 36px !important;
    block-size: 20px !important;
    padding: 0 !important;
    appearance: none !important;
    border: 1px solid var(--mdt-portal-field-border) !important;
    border-radius: 10px !important;
    background: var(--mdt-portal-panel-alt) !important;
    color: var(--mdt-portal-text-muted) !important;
  }
  ${PORTAL_SWITCH}[aria-checked="true"] {
    background: var(--portal-primary) !important;
    border-color: var(--portal-selection-edge) !important;
    color: var(--portal-primary-text) !important;
  }
  ${PORTAL_SWITCH} > span[aria-hidden] { visibility: hidden !important; }
  ${PORTAL_SWITCH}::after {
    content: '' !important;
    position: absolute !important;
    inset: 2px auto auto 2px !important;
    inline-size: 14px !important;
    block-size: 14px !important;
    border-radius: 50% !important;
    background: currentColor !important;
    transform: none !important;
    pointer-events: none;
  }
  ${PORTAL_SWITCH}[aria-checked="true"]::after { inset-inline-start: 18px !important; }
  #app :is([role="toolbar"], .editor-toolbar, .tiptap-toolbar):not(:where(.prose *)) {
    background: var(--portal-window) !important;
    color: var(--mdt-portal-text) !important;
    border-color: var(--mdt-portal-border) !important;
  }
  #app main div:has(> :is([role="toolbar"], .editor-toolbar, .tiptap-toolbar)):has(> [contenteditable="true"], > div > [contenteditable="true"]) {
    background: var(--mdt-portal-field) !important;
    border: 1px solid var(--mdt-portal-field-border) !important;
    border-radius: 2px !important;
    box-shadow: none !important;
  }
  #app main :is([role="toolbar"], .editor-toolbar, .tiptap-toolbar) + :is([contenteditable="true"], div:has(> [contenteditable="true"])) {
    border: 0 !important;
    border-top: 1px solid var(--mdt-portal-border) !important;
  }
  #app main :is([role="toolbar"], .editor-toolbar, .tiptap-toolbar) + div > [contenteditable="true"] { border: 0 !important; }
  #app main [contenteditable="true"] :is(.is-empty, .is-editor-empty)::before {
    color: var(--mdt-portal-text-muted) !important;
  }
  body:has(#app) :where(button:is([class*="border"], [class*="bg-"], .rounded, .rounded-md, [class*="ui-btn"], [class*="ui-button"], [type="submit"], [role="tab"]), a:is([role="button"], [class*="ui-btn"], [class*="ui-button"], .inline-flex[class*="rounded"][class*="px-"], [href*="/topics/create"]), input:is([type="button"], [type="submit"], [type="reset"])):not(:where(aside *, [role="menu"] *, [role="listbox"] *, .prose *, ${PORTAL_DATE_BUTTON})),
  body:has(#app) input::file-selector-button {
    background: var(--portal-button) !important;
    color: var(--mdt-portal-text) !important;
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    box-shadow: none !important;
    font-family: var(--portal-font) !important;
    text-shadow: none !important;
    appearance: none !important;
  }
  #app main :is(button, a):is([class*="ui-btn"], [class*="ui-button"], [type="submit"], [href*="/topics/create"]):not(:where(.prose *, .tiptap *, [role="toolbar"] *, .absolute, [class*="size-"])) {
    box-sizing: border-box !important;
    min-block-size: 28px !important;
    align-items: center !important;
    gap: 6px !important;
    line-height: 1.25 !important;
  }
  body:has(#app) :where(button:is([class*="border"], [class*="bg-"], .rounded, .rounded-md, [class*="ui-btn"], [class*="ui-button"], [type="submit"], [role="tab"]), a:is([role="button"], [class*="ui-btn"], [class*="ui-button"], .inline-flex[class*="rounded"][class*="px-"], [href*="/topics/create"])):not(:where(aside *, [role="menu"] *, [role="listbox"] *, .prose *, :disabled, ${PORTAL_DATE_BUTTON})):hover,
  body:has(#app) input::file-selector-button:hover {
    background: var(--mdt-portal-hover) !important;
    color: var(--mdt-portal-text) !important;
  }
  body:has(#app) :is(button[type="submit"], button:is([class~="bg-panel-gold-fill"], [class~="bg-gold-400"]), a:is([class*="ui-btn-primary"], [class*="ui-button-primary"], [href*="/topics/create"], .inline-flex[class~="bg-gold-400"], .inline-flex[class~="bg-panel-gold-fill"])):not(:where([class*="danger"], [class*="destructive"], [class*="bg-red"], :disabled)) {
    background: var(--portal-primary) !important;
    color: var(--portal-primary-text) !important;
    border-color: var(--mdt-portal-field-border) !important;
  }
  #app main :is(button, a[role="button"])${PORTAL_CURRENT}:not(:where([type="submit"], .prose *, .tiptap *, [role="toolbar"] *)) {
    background: var(--portal-selected) !important;
    color: var(--portal-selected-text) !important;
    border-color: var(--portal-selection-edge) !important;
  }
  #app main :is(button, a[role="button"])${PORTAL_CURRENT}:not(:where(.prose *, .tiptap *, [role="toolbar"] *)) > :is(span, small, svg) {
    color: inherit !important;
  }
  body:has(#app) :is(button, a[role="button"]):is([class*="danger"], [class*="destructive"], [class*="bg-red"]):not([role="menuitem"]) {
    background: color-mix(in srgb, var(--mdt-portal-danger) 18%, var(--mdt-portal-field)) !important;
    color: var(--mdt-portal-text) !important;
    border-color: var(--mdt-portal-danger) !important;
    border-radius: 2px !important;
  }
  ${PORTAL_TABS} {
    gap: 3px !important;
    padding: 3px !important;
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    background: var(--mdt-portal-panel-alt) !important;
    box-shadow: none !important;
  }
  ${PORTAL_TABS} > :is(button, a[role="tab"], label:has(input[type="radio"])) {
    box-sizing: border-box !important;
    min-block-size: 26px !important;
    padding: 3px 9px !important;
    background: var(--portal-button) !important;
    color: var(--mdt-portal-text) !important;
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    box-shadow: none !important;
    text-decoration: none !important;
    appearance: none !important;
    filter: none !important;
    opacity: 1 !important;
  }
  ${PORTAL_TABS} > :is(button, a[role="tab"], label:has(input[type="radio"])):where(:hover, :focus-visible):where(:not(:disabled, [aria-disabled="true"])) {
    background: var(--portal-control-hover) !important;
    color: var(--mdt-portal-text) !important;
  }
  ${PORTAL_TABS} > :is([aria-selected="true"], [aria-pressed="true"], [aria-checked="true"], [data-state="active"], [data-state="checked"], button.on, [class~="bg-panel-gold-fill"], [class~="border-panel-gold-fill"], label:has(input[type="radio"]:checked)) {
    background: var(--portal-tab-selected) !important;
    color: var(--portal-tab-selected-text) !important;
    border-color: var(--mdt-portal-field-border) !important;
    box-shadow: none !important;
  }
  ${PORTAL_TABS} > :where(span, div).absolute:is(.pointer-events-none, [aria-hidden="true"]),
  ${PORTAL_TABS} > :is(button, a[role="tab"], label) > :where(span, div).absolute:is(.pointer-events-none, [aria-hidden="true"]) { display: none !important; }
  ${PORTAL_TABS} > :is(button, a[role="tab"], label)::before,
  ${PORTAL_TABS} > :is(button, a[role="tab"], label)::after {
    background: none !important;
    border-color: transparent !important;
    box-shadow: none !important;
    filter: none !important;
  }
  ${PORTAL_TABS} > :is(button, a[role="tab"], label:has(input[type="radio"])) > :is(span, svg) { color: inherit !important; }
  #app main [data-mdt-portal-recent-tabs] {
    display: grid !important;
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    gap: 0 !important;
    padding: 0 !important;
    border: 0 !important;
    border-block-end: 1px solid var(--mdt-portal-border) !important;
  }
  #app main [data-mdt-portal-recent-tabs] > button {
    inline-size: 100% !important;
    min-block-size: 30px !important;
    padding: 5px 8px !important;
    border: 0 !important;
    border-radius: 0 !important;
    background: var(--mdt-portal-panel-alt) !important;
    color: var(--mdt-portal-text) !important;
    text-align: center !important;
    font-weight: 600 !important;
  }
  #app main [data-mdt-portal-recent-tabs] > button:hover { background: var(--mdt-portal-hover) !important; }
  #app main [data-mdt-portal-recent-tabs] > button:is([aria-selected="true"], [aria-pressed="true"], [data-state="active"], [class~="bg-panel-gold-fill"], [class~="border-panel-gold-fill"], [class~="border-panel-accent"], [class~="border-gold-400"]) {
    background: var(--portal-selected) !important;
    box-shadow: inset 0 -2px var(--portal-selection-edge) !important;
  }
  :scope[data-mdt-portal-section="hotline"] #app main div:has(> [role="radiogroup"][aria-label="Filter messages by status"]) {
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    padding: 0 !important;
    background: var(--mdt-portal-field) !important;
  }
  :scope[data-mdt-portal-section="hotline"] ${PORTAL_HOTLINE_FILTERS} {
    inline-size: auto !important;
    flex-wrap: wrap !important;
    gap: 0 !important;
    padding: 0 !important;
    border: 0 !important;
    background: transparent !important;
  }
  :scope[data-mdt-portal-section="hotline"] ${PORTAL_HOTLINE_FILTERS} > button {
    min-block-size: 32px !important;
    padding: 4px 9px !important;
    border: 0 !important;
    border-radius: 0 !important;
    background: var(--mdt-portal-field) !important;
    color: var(--mdt-portal-text) !important;
    box-shadow: inset -1px 0 var(--mdt-portal-border) !important;
  }
  :scope[data-mdt-portal-section="hotline"] ${PORTAL_HOTLINE_FILTERS} > button:last-child { box-shadow: none !important; }
  :scope[data-mdt-portal-section="hotline"] ${PORTAL_HOTLINE_FILTERS} > button:hover {
    background: var(--mdt-portal-hover) !important;
  }
  :scope[data-mdt-portal-section="hotline"] ${PORTAL_HOTLINE_FILTERS} > button[aria-checked="true"] {
    background: var(--portal-selected) !important;
    color: var(--portal-selected-text) !important;
    box-shadow: inset 0 -2px var(--portal-selection-edge) !important;
  }
  :scope[data-mdt-portal-section="hotline"] ${PORTAL_HOTLINE_FILTERS} > button:focus-visible { outline-offset: -2px !important; }

  #app main :where([class^="text-amber-"], [class*=" text-amber-"], [class^="text-yellow-"], [class*=" text-yellow-"], [class^="text-gold-"], [class*=" text-gold-"]):not(:where(.prose *, .tiptap *)) { color: var(--portal-notice) !important; }
  #app main :where([class^="text-cyan-"], [class*=" text-cyan-"], [class^="text-sky-"], [class*=" text-sky-"]):not(:where(.prose *, .tiptap *)) { color: var(--portal-info) !important; }
  #app main :where([class^="text-violet-"], [class*=" text-violet-"], [class^="text-purple-"], [class*=" text-purple-"]):not(:where(.prose *, .tiptap *)) { color: var(--portal-award) !important; }
  #app main :where([class^="text-red-"], [class*=" text-red-"], [class^="text-rose-"], [class*=" text-rose-"]):not(:where(.prose *, .tiptap *)) { color: var(--portal-negative) !important; }
  #app main :where([class^="text-emerald-"], [class*=" text-emerald-"], [class^="text-green-"], [class*=" text-green-"]):not(:where(.prose *, .tiptap *)) { color: var(--portal-positive) !important; }

  #app main :is(span.inline-flex.border[class*="border-state-"][class*="text-state-"], span[class*="ring-cat-"][class*="text-cat-"], [data-test="rank-badge"], [data-rank-chip], .rank-badge):not(:where(.prose *, .tiptap *, [contenteditable] *)) {
    background: color-mix(in srgb, currentColor 8%, var(--mdt-portal-field)) !important;
    border: 1px solid color-mix(in srgb, currentColor 45%, var(--mdt-portal-field)) !important;
    border-radius: 2px !important;
    box-shadow: none !important;
  }
  #app main :is([data-test="rank-badge"], [data-rank-chip], .rank-badge):not(:where(.prose *, .tiptap *, [contenteditable] *)) {
    color: var(--portal-link) !important;
  }
  :scope[data-mdt-portal-section="manuals"] #app main :is(div, section)[class*="border-state-success/"][class*="bg-state-success/"]:not(:where(.prose *, .tiptap *)) {
    background: color-mix(in srgb, var(--portal-positive) 8%, var(--mdt-portal-field)) !important;
    border: 1px solid var(--mdt-portal-border) !important;
    border-inline-start: 2px solid var(--portal-positive) !important;
    border-radius: 2px !important;
  }
  :scope[data-mdt-portal-section="manuals"] #app main span.inline-flex.rounded.bg-panel-raised-2:has(> svg) {
    background: var(--mdt-portal-panel-alt) !important;
    color: var(--mdt-portal-text) !important;
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
  }
  #app main .casefile-v2 :is(.cftabs, .rst, .cfv2-btn, .cfcb, .cvtag, .cover-pill, .tic, .ot-i, .edit, .pbfold, [role="menuitem"]):not(:where(.prose *, .tiptap *, [contenteditable] *)) {
    border-radius: 2px !important;
  }
  #app main .casefile-v2 .pb {
    background: var(--portal-window) !important;
    border-color: var(--mdt-portal-border) !important;
    border-radius: 2px 2px 0 0 !important;
  }
  #app main .casefile-v2 .pw {
    border-color: var(--mdt-portal-border) !important;
    border-radius: 0 0 2px 2px !important;
  }
  #app main .casefile-v2 :is(.cfv2-btn, .edit, .cfcb) {
    background: var(--portal-button) !important;
    color: var(--mdt-portal-text) !important;
    border-color: var(--mdt-portal-border) !important;
  }
  #app main .casefile-v2 :is(.cfv2-btn, .edit, .cfcb):hover:not(:disabled) {
    background: var(--mdt-portal-hover) !important;
    color: var(--mdt-portal-text) !important;
  }
  #app main .casefile-v2 .cfcb.gold {
    background: var(--portal-primary) !important;
    color: var(--portal-primary-text) !important;
  }
  #app main .casefile-v2 .rst .rshd {
    color: var(--portal-notice) !important;
  }
  ${PORTAL_INTELLIGENCE_TABLE},
  #app main :is([data-stat-strip], [data-intel-asking-card]),
  ${PORTAL_CASE_FORM},
  ${PORTAL_CASE_DRAWER} [data-v2-register-list],
  ${PORTAL_CASE_FRONT} :is(.pkcd, .pkthr2, [data-v2-exhibit], [data-dossier-detail]),
  ${PORTAL_CASE_REVIEW} :is(section.card, [data-v2-log], .stand .ico),
  ${PORTAL_CCR_REPORT} :is(section.card, .fgrid) {
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    box-shadow: none !important;
  }
  ${PORTAL_INTELLIGENCE_TABLE} :is(thead, th),
  ${PORTAL_CASE_FORM} .pft,
  ${PORTAL_CASE_FRONT} :is(.pkch, .spob) {
    background: var(--portal-window) !important;
    color: var(--mdt-portal-text) !important;
    border-color: var(--mdt-portal-border) !important;
    border-radius: 0 !important;
  }
  ${PORTAL_JOINED_PANEL},
  ${PORTAL_JOINED_PANEL} > ${PORTAL_PANEL_FOOTER} {
    border-radius: 0 !important;
  }
  ${PORTAL_CASE_FORM},
  ${PORTAL_CASE_FRONT} :is([data-v2-exhibit], [data-dossier-detail]),
  ${PORTAL_CCR_REPORT} .fgrid {
    background: var(--mdt-portal-field) !important;
  }
  ${PORTAL_CCR_REPORT} [data-ccr-crimes] :is(th, td) {
    padding-inline: 10px !important;
  }
  ${PORTAL_COMMUNITY_REFERENCE} {
    display: flex !important;
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
    overflow: visible !important;
    white-space: normal !important;
  }
  ${PORTAL_COMMUNITY_REFERENCE} > .age {
    display: block !important;
    color: var(--mdt-portal-text-muted) !important;
    white-space: normal !important;
    overflow-wrap: anywhere;
  }
  ${PORTAL_COMMUNITY_REFERENCE} > .st.ok {
    background: color-mix(in srgb, var(--portal-positive) 10%, var(--mdt-portal-field)) !important;
    color: var(--portal-positive) !important;
    border: 1px solid color-mix(in srgb, var(--portal-positive) 48%, var(--mdt-portal-field)) !important;
    border-radius: 2px !important;
    padding: 2px 6px !important;
  }
  ${PORTAL_CONSOLE_RANK} {
    background: var(--portal-inset) !important;
    color: var(--portal-link) !important;
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    box-shadow: none !important;
  }
  ${PORTAL_CONSOLE_RANK} > span.rounded-full { background: currentColor !important; }
  ${PORTAL_CONSOLE_GROUP} { padding: 14px 16px !important; }
  ${PORTAL_CONSOLE_GROUP} > div:first-child { padding-inline: 0 !important; }
  ${PORTAL_CONSOLE_GROUP} > ul { gap: 8px !important; }
  ${PORTAL_CONSOLE_TILE},
  ${PORTAL_CONSOLE_TILE} > a[data-quick-tile] {
    border-radius: 2px !important;
  }
  ${PORTAL_CONSOLE_TILE} {
    background: var(--portal-inset) !important;
    border-color: var(--mdt-portal-border) !important;
    gap: 8px !important;
    padding-inline-end: 7px !important;
  }
  ${PORTAL_CONSOLE_TILE}:is(:hover, :focus-within) {
    background: var(--portal-control-hover) !important;
    border-color: var(--portal-selection-edge) !important;
  }
  ${PORTAL_CONSOLE_TILE} > a[data-quick-tile] > span:first-child {
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
  }
  ${PORTAL_CONSOLE_TILE} > button[data-form-bookmark] {
    inline-size: 30px !important;
    block-size: 30px !important;
  }
  ${PORTAL_CASE_FORM} :is([data-open-case-title], [data-open-case-unit]) {
    min-block-size: 34px !important;
    border: 1px solid var(--mdt-portal-field-border) !important;
    border-radius: 2px !important;
  }
  ${PORTAL_CASE_FORM} [data-open-case-unit] { padding-inline: 8px !important; }
  ${PORTAL_CASE_FRONT} [data-v2-row].pkrow {
    border-color: var(--mdt-portal-border) !important;
    border-radius: 0 !important;
  }
  ${PORTAL_CASE_FRONT} [data-v2-row].pkrow:first-child {
    border-start-start-radius: 2px !important;
    border-start-end-radius: 2px !important;
  }
  ${PORTAL_CASE_FRONT} [data-v2-row].pkrow:last-child {
    border-end-start-radius: 2px !important;
    border-end-end-radius: 2px !important;
  }
  ${PORTAL_CASE_FRONT} .spob:is(:hover, :focus-visible) {
    background: var(--portal-control-hover) !important;
  }
  ${PORTAL_CCR_REPORT} :is([data-ccr-lane], [data-ccr-status], [data-ccr-not-interested-why], .fv) {
    border-radius: 2px !important;
  }
  ${PORTAL_CCR_REPORT} :is([data-ccr-lane], [data-ccr-status]).bl {
    background: color-mix(in srgb, var(--portal-info) 8%, var(--mdt-portal-field)) !important;
    color: var(--portal-info) !important;
    border-color: color-mix(in srgb, var(--portal-info) 45%, var(--mdt-portal-field)) !important;
  }
  :scope[data-mdt-portal-section="discussions"] ${PORTAL_POST}:is(.glass-focus, :target) {
    border-color: var(--portal-selection-edge) !important;
  }
  #app main [data-announcement-card][class~="border-l-[3px]"] {
    border-inline-start: 3px solid var(--portal-selection-edge) !important;
  }
  ${PORTAL_INTELLIGENCE_TABLE} tbody > tr:hover {
    background: var(--portal-control-hover) !important;
  }
  ${PORTAL_INTELLIGENCE_TABLE} tbody > tr:has(> td:is(.none, [data-desk-empty])) {
    background: var(--mdt-portal-field) !important;
  }
  #app main ${PORTAL_INTELLIGENCE_LIST} .tabs2 > button > i {
    background: var(--portal-inset) !important;
    border-color: var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    color: var(--mdt-portal-text) !important;
  }
  ${PORTAL_CASE_DRAWER} [data-v2-register-row] {
    border-color: var(--mdt-portal-border) !important;
    border-radius: 0 !important;
  }
  ${PORTAL_CASE_DRAWER} [data-v2-register-row]:is(:hover, :focus-visible) {
    background: var(--mdt-portal-hover) !important;
    color: var(--mdt-portal-text) !important;
  }
  ${PORTAL_PANEL_ACTIONS.join(',\n  ')},
  ${PORTAL_CASE_DRAWER} select.sel {
    box-sizing: border-box !important;
    background: var(--portal-button) !important;
    color: var(--mdt-portal-text) !important;
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    box-shadow: none !important;
    text-decoration: none !important;
  }
  ${PORTAL_PANEL_ACTIONS.map(selector => selector + ':where(button)').join(',\n  ')} {
    appearance: none !important;
  }
  ${PORTAL_INTELLIGENCE_ACTIONS} {
    background: var(--portal-inset) !important;
    filter: none !important;
  }
  ${PORTAL_CASE_DESK_CONTROLS} {
    min-block-size: 32px !important;
    background: var(--portal-button) !important;
  }
  ${PORTAL_RECORDS} .record-hue {
    --record-hue-ink: var(--portal-link) !important;
  }
  ${PORTAL_RECORDS} main [data-category-header] .crumb a {
    color: var(--portal-link) !important;
  }
  ${PORTAL_RECORDS} main [data-category-description],
  ${PORTAL_RECORDS} main .rx-page header > .sub {
    border-block-end-color: var(--mdt-portal-border) !important;
  }
  ${PORTAL_RECORDS} main .record-hue-hero {
    background: var(--portal-window) !important;
    border-color: var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    box-shadow: none !important;
  }
  ${PORTAL_RECORDS} main :is(.record-hue-tile, .record-hue-tag, .record-hue-disc, .gh > i) {
    background: var(--portal-selected) !important;
    color: var(--portal-link) !important;
    border-color: var(--mdt-portal-border) !important;
    border-radius: 2px !important;
  }
  ${PORTAL_RECORDS} main [data-category-list] .gh > :is(svg, i) {
    color: var(--portal-link) !important;
  }
  ${PORTAL_RECORDS} main [data-category-list] tr:has(.gh) > td {
    border-inline-start-color: var(--mdt-portal-border) !important;
  }
  #app main .intel-db .xcard {
    background: var(--mdt-portal-field) !important;
    color: var(--mdt-portal-text) !important;
    border-color: var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    box-shadow: none !important;
  }
  #app main .intel-db :is([data-intel-submit], [data-intel-submit-against], [data-intel-submit-go]),
  ${PORTAL_RECORDS} main :is([data-record-new], [data-record-open]) {
    min-block-size: 30px !important;
  }
  #app main :is(.intel-db .xpri, .intel-db .xsec .cnt, [data-desk-flag]) {
    --portal-badge-ink: var(--portal-info);
    background: color-mix(in srgb, var(--portal-badge-ink) 9%, var(--mdt-portal-field)) !important;
    color: var(--portal-badge-ink) !important;
    border: 1px solid color-mix(in srgb, var(--portal-badge-ink) 45%, var(--mdt-portal-field)) !important;
    border-radius: 2px !important;
  }
  #app main .intel-db .xpri.medium,
  #app main [data-desk-flag]:has(> .lucide-lock) { --portal-badge-ink: var(--portal-notice); }
  #app main .intel-db .xpri:is(.high, .urgent) { --portal-badge-ink: var(--portal-negative); }
  #app main .intel-db .xsec .cnt { --portal-badge-ink: var(--mdt-portal-text-muted); }
  #app main [data-desk] button[data-desk-open-case-toggle] {
    border-color: var(--portal-selection-edge) !important;
  }
  ${PORTAL_POST} footer > button {
    min-block-size: 32px !important;
    padding: 3px 8px !important;
  }
  #app main ${PORTAL_INTELLIGENCE_LIST} :is(.sel, .chipt, .sort > button),
  ${PORTAL_CASE_DRAWER} :is(button.btn, select.sel) {
    min-block-size: 32px !important;
    padding-inline: 9px !important;
  }
  ${PORTAL_CASE_DRAWER} button.btn.pri,
  ${PORTAL_CASE_FORM} button[data-open-case-submit],
  ${PORTAL_RECORD_ACTIONS}:is(.gold, [data-record-new]),
  ${PORTAL_INTEL_ACTIONS}:is([data-intel-submit], [data-intel-submit-go]) {
    background: var(--portal-primary) !important;
    color: var(--portal-primary-text) !important;
    border-color: var(--portal-selection-edge) !important;
  }
  ${PORTAL_PANEL_ACTIONS.map(selector => selector + ':is(:hover, :focus-visible):where(:not(:disabled, [aria-disabled="true"]))').join(',\n  ')} {
    background: var(--portal-control-hover) !important;
    color: var(--mdt-portal-text) !important;
    border-color: var(--portal-selection-edge) !important;
  }
  ${PORTAL_INTELLIGENCE_ACTIONS}:is(.set, .on, [aria-expanded="true"], [aria-pressed="true"]) {
    background: var(--portal-selected) !important;
    color: var(--portal-selected-text) !important;
    border-color: var(--portal-selection-edge) !important;
  }
  ${PORTAL_INTEL_ACTIONS}:is(.on, [aria-pressed="true"], [aria-selected="true"]) {
    background: var(--portal-selected) !important;
    color: var(--portal-selected-text) !important;
    border-color: var(--portal-selection-edge) !important;
  }
  ${PORTAL_INTELLIGENCE_MENU} {
    background: var(--mdt-portal-field) !important;
    color: var(--mdt-portal-text) !important;
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    box-shadow: 0 3px 8px #0004 !important;
  }
  ${PORTAL_INTELLIGENCE_MENU} .ulist[role="listbox"] {
    background: transparent !important;
    border: 0 !important;
    box-shadow: none !important;
  }
  ${PORTAL_INTELLIGENCE_OPTION} {
    background: transparent !important;
    color: var(--mdt-portal-text) !important;
    border-radius: 2px !important;
    box-shadow: none !important;
    text-decoration: none !important;
  }
  ${PORTAL_INTELLIGENCE_OPTION}:is(:hover, :focus-visible):where(:not(:disabled, [aria-disabled="true"])) {
    background: var(--portal-control-hover) !important;
    color: var(--mdt-portal-text) !important;
  }
  ${PORTAL_INTELLIGENCE_OPTION}:is(.on, [aria-selected="true"], [data-highlighted]) {
    background: var(--portal-selected) !important;
    color: var(--portal-selected-text) !important;
  }
  ${PORTAL_INTELLIGENCE_OPTION}:focus-visible { outline-offset: -2px !important; }
  ${PORTAL_INTELLIGENCE_TABLE} .th,
  ${PORTAL_CASE_DRAWER} .prl,
  ${PORTAL_CASE_FRONT} :is(.prl, .pktl) {
    --portal-tag-ink: var(--mdt-portal-text-muted);
    background: color-mix(in srgb, var(--portal-tag-ink) 8%, var(--mdt-portal-field)) !important;
    color: var(--portal-tag-ink) !important;
    border: 1px solid color-mix(in srgb, var(--portal-tag-ink) 45%, var(--mdt-portal-field)) !important;
    border-radius: 2px !important;
  }
  ${PORTAL_INTELLIGENCE_TABLE} .th.lo { --portal-tag-ink: var(--portal-info); }
  ${PORTAL_INTELLIGENCE_TABLE} .th.md { --portal-tag-ink: var(--portal-notice); }
  ${PORTAL_INTELLIGENCE_TABLE} .th.hi { --portal-tag-ink: var(--portal-negative); }
  ${PORTAL_CASE_DRAWER} .prl.r-involved_officer,
  ${PORTAL_CASE_FRONT} .prl.r-involved_officer { --portal-tag-ink: var(--portal-positive); }

  :scope[data-mdt-portal-section="generators"] ${PORTAL_GENERATOR_TILE},
  :scope[data-mdt-portal-section="generators"] ${PORTAL_GENERATOR_TILE} > span.border:has(> svg) {
    border: 1px solid var(--mdt-portal-border) !important;
    border-radius: 2px !important;
    box-shadow: none !important;
  }
  :scope[data-mdt-portal-section="generators"] ${PORTAL_GENERATOR_TILE}:hover {
    border-color: var(--mdt-portal-field-border) !important;
    background: var(--mdt-portal-hover) !important;
  }
  :scope[data-mdt-portal-section="generators"] #app main :is(button, [role="option"]):is(.w-full, [class*="justify-between"]):has(> :is(code, span, div)):not(:where(.prose *, [role="toolbar"] *)) {
    min-block-size: 32px !important;
    background: var(--mdt-portal-field) !important;
    color: var(--mdt-portal-text) !important;
    border-color: var(--mdt-portal-border) !important;
    box-shadow: none !important;
  }
  :scope[data-mdt-portal-section="generators"] #app main :is(button, [role="option"]):is(.w-full, [class*="justify-between"]):has(> :is(code, span, div)):is(:hover, [aria-selected="true"], [data-highlighted]) {
    background: var(--portal-selected) !important;
    color: var(--portal-selected-text) !important;
  }
  :scope[data-mdt-portal-section="generators"] #app main :is(button, [role="option"]):is(.w-full, [class*="justify-between"]) :where(small, .text-panel-faint, .text-panel-muted) {
    color: var(--mdt-portal-text-muted) !important;
  }
  :scope[data-mdt-portal-section="generators"] #app main section > button.group[aria-expanded].w-full {
    min-block-size: 32px !important;
    padding: 5px 10px !important;
    border-radius: 2px !important;
    background: var(--portal-window) !important;
    color: var(--mdt-portal-text) !important;
  }
  :scope[data-mdt-portal-section="generators"] #app main section > button.group[aria-expanded].w-full:hover {
    background: var(--mdt-portal-hover) !important;
  }
  :scope[data-mdt-portal-section="generators"] #app main .grid[class*="grid-cols-"]:has(> label > input[type="checkbox"]) {
    row-gap: 9px !important;
    column-gap: 14px !important;
    align-items: start !important;
  }
  :scope[data-mdt-portal-section="generators"] #app main .grid[class*="grid-cols-"] > label:has(> input[type="checkbox"]) {
    display: flex !important;
    align-items: flex-start !important;
    gap: 8px !important;
    min-inline-size: 0 !important;
    padding-inline: 0 !important;
    line-height: 16px !important;
  }
  :scope[data-mdt-portal-section="generators"] #app main .grid[class*="grid-cols-"] > label > input[type="checkbox"] {
    flex: 0 0 16px !important;
    inline-size: 16px !important;
    block-size: 16px !important;
    margin: 0 !important;
  }
  :scope[data-mdt-portal-section="generators"] #app main ${PORTAL_REPORT_SHEET},
  :scope[data-mdt-portal-section="generators"] #app main ${PORTAL_REPORT_SHEET} :is(table, thead, tbody tr, th, td) {
    background: #fff !important;
    color: #161616 !important;
  }
  :scope[data-mdt-portal-section="generators"] #app main ${PORTAL_REPORT_SHEET},
  :scope[data-mdt-portal-section="generators"] #app main ${PORTAL_REPORT_SHEET} :is(h1, h2, h3, h4, .font-serif) {
    font-family: "Times New Roman", serif !important;
  }
  ${PORTAL_TABS} > :is(button, a[role="tab"]):is(:disabled, [aria-disabled="true"]) { opacity: .6 !important; }
  #app :is(button, a, input, select, textarea, [role="button"]):is(:disabled, [aria-disabled="true"]) { opacity: 0.6 !important; }
  #app a:not(:where(aside *, header *, [role="button"], [class*="ui-btn"], [class*="ui-button"], .inline-flex[class*="rounded"][class*="px-"], [href*="/topics/create"], [class*="bg-"], .prose *, .tiptap *)) { color: var(--portal-link) !important; }
  body:has(#app) :is(a, button, input, textarea, select, [tabindex], [contenteditable]):focus-visible {
    outline: 2px solid var(--portal-link) !important;
    outline-offset: 1px !important;
  }
  #app .bg-white:not(:where(.prose *, .tiptap *, [contenteditable] *)) { background-color: var(--mdt-portal-field) !important; }
  #app .bg-white :is(.text-black, .text-slate-900, .text-gray-900, .text-zinc-900):not(:where(.prose *, .tiptap *, [contenteditable] *)) {
    color: var(--mdt-portal-text) !important;
  }
  #app ::-webkit-scrollbar { width: 12px; height: 12px; }
  #app ::-webkit-scrollbar-track { background: var(--mdt-portal-scroll-track); }
  #app ::-webkit-scrollbar-thumb { background: var(--mdt-portal-scroll-thumb); border: 1px solid var(--mdt-portal-border); }
}
@keyframes mdt-portal-progress {
  from { background-position: 100% 0; }
  to { background-position: 0 0; }
}
`

function isForumHost() {
  try {
    return /(^|\.)forum\.gta\.world$/i.test(location.hostname)
  } catch (_) {
    return false
  }
}

function hasTopicContent() {
  return !!document.getElementById('elPostFeed')
}

function isTopicPage() {
  try {
    return TOPIC_RE.test(location.pathname) && hasTopicContent()
  } catch (_) {
    return false
  }
}

function themeNow() {
  if (!isForumHost() || !isTopicPage()) return 'off'
  // Original MDC keeps the classic reader on the three law pages.
  return theme === 'off' ? 'light' : theme
}

function buildCss(p) {
  return `
#elPostFeed .cPost::before { content: none !important; display: none !important; }
header, #elSearch, #elSearchWrapper, #elUserNav, #elNotificationsBrowser,
.ipsNavBar_primary, .ipsNavBar_secondary, #elMobileDrawer, .ipsAppMenu,
.ipsBreadcrumb, #elFooter, #elFooterLinks, #elCopyright, .ipsPager,
.ipsRecommendedComments, .ipsComment_author, .cAuthorPane, .cAuthorPane_mobile,
.ipsPageHeader__meta, .ipsPhotoPanel, .ipsBadge, .ipsBadge_icon, .ipsHr,
#replyForm, [data-role="replyArea"], .ipsComment_ignored, .ipsAreaBackground,
.ipsComment_controls, .ipsComment_meta, .ipsComment_badges, .ipsComment_toolWrap,
.ipsItemControls, .ipsShareLinks, .ipsFollow, .ipsLikeRep, .ipsReact,
.ipsUserPhoto, .ipsPos_sticky, .ipsResponsive_showPhone, .ipsPageHeader .ipsButton,
.ipsType_sectionHead + .ipsButton, .ipsMenu, .ipsCookieAlert, #elGuestMessage,
.ipsPageHeader .ipsFlex-flex\\:11 + div, .ipsAreaBackground_reset > .ipsPad_half,
#elTopicEventLog, .cTopicEventLog, [data-role="eventLog"], [data-role="topicEventLog"],
.ipsQuote_citation, .ipsQuote_open, .ipsQuote_close,
.ipsPageHeader, .ipsPageHeader h1, .ipsType_pageTitle, .ipsPageHeader__meta {
  display: none !important;
}
.ipsPagination, .ipsPagination li, .ipsPagination a, .ipsPagination .ipsPagination_page,
.ipsPagination .ipsPagination_pageJump, .ipsPagination .ipsPagination_prev,
.ipsPagination .ipsPagination_next, .ipsPagination .ipsPagination_first,
.ipsPagination .ipsPagination_last, .ipsPagination_mobile, .ipsPagination_pageJump a {
  background: transparent !important;
  background-color: transparent !important;
  background-image: none !important;
  box-shadow: none !important;
}
html, body {
  background: ${p.panel} !important;
  color: ${p.text} !important;
  font-family: ${themeNow().startsWith('p1') ? 'Tahoma, "Microsoft Sans Serif", sans-serif' : '"Segoe UI", Tahoma, sans-serif'} !important;
  font-size: 12px !important;
  line-height: 16px !important;
  overflow-x: hidden !important;
  max-width: 100% !important;
}
body, #ipsLayout_body, #ipsLayout_contentArea, #ipsLayout_contentWrapper,
#ipsLayout_mainArea, .ipsLayout_container, .ipsAreaBackground_reset,
.cPost, .cPost_contentWrap, .ipsType_richText, [data-role="commentContent"] {
  overflow-x: hidden !important;
  max-width: 100% !important;
  box-sizing: border-box !important;
}
.ipsType_richText table, .ipsType_richText pre, .ipsType_richText img,
[data-role="commentContent"] table, [data-role="commentContent"] pre {
  max-width: 100% !important;
  overflow-wrap: break-word !important;
  word-break: break-word !important;
  white-space: normal !important;
}
body * {
  font-family: ${themeNow().startsWith('p1') ? 'Tahoma, "Microsoft Sans Serif", sans-serif' : '"Segoe UI", Tahoma, sans-serif'} !important;
  border-radius: 0 !important;
  box-shadow: none !important;
  text-shadow: none !important;
  letter-spacing: normal !important;
}
i, .fa, .fas, .far, .fal, [class*="fa-"], .ipsIcon, .material-icons {
  font-family: "Font Awesome 5 Free", "Font Awesome 5 Pro", FontAwesome, "Material Icons" !important;
  font-weight: 900 !important;
  font-style: normal !important;
}
.fab, [class*="fa-"].fab {
  font-family: "Font Awesome 5 Brands" !important;
  font-weight: 400 !important;
}
.ipsLayout_container, .ipsLayout_contentArea, #ipsLayout_mainArea,
#ipsLayout_contentWrapper, .ipsApp, .ipsAreaBackground_reset {
  max-width: 100% !important;
  margin: 0 !important;
  padding: 0 !important;
  background: ${p.panel} !important;
}
article.cPost, .ipsBox, .cPost_contentWrap {
  background: ${p.panel} !important;
  border: none !important;
  margin: 0 !important;
  padding: 0 !important;
  display: block !important;
  width: 100% !important;
}
#elPostFeed {
  background: ${p.panel} !important;
  border: 1px solid ${p.border} !important;
  margin: 4px !important;
  padding: 6px 10px !important;
}
.ipsType_richText, .ipsType_richText * {
  color: ${p.text} !important;
  background-color: transparent !important;
  font-size: 12px !important;
  line-height: 16px !important;
}
.ipsType_richText h1, .ipsType_richText h2, .ipsType_richText h3,
.ipsType_richText h4, .ipsType_richText strong, .ipsType_richText b {
  color: ${p.text} !important;
  font-weight: bold !important;
}
.ipsType_richText h1, .ipsType_richText h2 {
  background: ${p.header} !important;
  border: 1px solid ${p.border} !important;
  padding: 2px 6px !important;
  margin: 8px 0 4px 0 !important;
  font-size: 13px !important;
}
.ipsType_richText h3, .ipsType_richText h4 {
  border-bottom: 1px solid ${p.border} !important;
  margin: 6px 0 3px 0 !important;
  font-size: 12px !important;
}
.ipsType_richText p, .ipsType_richText li { margin: 2px 0 !important; }
.ipsType_richText a, a { color: ${p.link} !important; text-decoration: none !important; }
.ipsType_richText table {
  border-collapse: collapse !important;
  width: 100% !important;
  background: ${p.field} !important;
}
.ipsType_richText th {
  background: ${p.header} !important;
  border: 1px solid ${p.border} !important;
  padding: 2px 5px !important;
  text-align: left !important;
}
.ipsType_richText td {
  border: 1px solid ${p.border} !important;
  padding: 2px 5px !important;
}
.ipsType_richText tr:nth-child(even) td { background: ${p.zebra} !important; }
.ipsType_richText blockquote, .ipsQuote {
  background: ${p.panelAlt} !important;
  border: 1px solid ${p.border} !important;
  color: ${p.textMuted} !important;
  padding: 3px 6px !important;
  margin: 3px 0 !important;
}
#elPostFeed blockquote, #elPostFeed .ipsQuote, #elPostFeed [data-ipsquote],
#elPostFeed .ipsSpoiler, #elPostFeed .ipsStyle_spoiler {
  display: block !important;
  position: static !important;
  float: none !important;
  clear: both !important;
  width: auto !important;
  max-width: 100% !important;
  height: auto !important;
  min-height: 0 !important;
  max-height: none !important;
  overflow: visible !important;
  box-sizing: border-box !important;
  margin: 4px 0 !important;
}
#elPostFeed .ipsQuote_contents, #elPostFeed .ipsSpoiler_contents,
#elPostFeed [data-ipsquote-contents] {
  display: block !important;
  position: static !important;
  height: auto !important;
  min-height: 0 !important;
  max-height: none !important;
  overflow: visible !important;
  margin: 0 !important;
  padding: 1px 0 !important;
}
#elPostFeed p, #elPostFeed li, #elPostFeed div, #elPostFeed span,
#elPostFeed h1, #elPostFeed h2, #elPostFeed h3, #elPostFeed h4, #elPostFeed strong {
  position: static !important;
  max-width: 100% !important;
  overflow-wrap: break-word !important;
}
#elPostFeed p, #elPostFeed li, #elPostFeed td, #elPostFeed th {
  height: auto !important;
  min-height: 0 !important;
  max-height: none !important;
  overflow: visible !important;
}
#elPostFeed img { max-width: 100% !important; max-height: 160px !important; height: auto !important; object-fit: contain !important; }

[data-mdt-penal-hit="1"] {
  background: ${p.highlight} !important;
  color: ${p.text} !important;
}
#elPostFeed, #elPostFeed *, .ipsPageHeader, .ipsPageHeader * {
  background-image: none !important;
}
.ipsSpoiler, .ipsSpoiler_header, .ipsSpoiler_contents, .ipsStyle_spoiler,
.ipsQuote_citation, .ipsQuote_contents, .ipsCode, pre, code, kbd, samp {
  background: ${p.field} !important;
  color: ${p.text} !important;
  border: 1px solid ${p.border} !important;
}
.ipsType_richText hr, #elPostFeed hr, .ipsHr {
  border: none !important;
  border-top: 1px solid ${p.border} !important;
  background: transparent !important;
  height: 0 !important;
  margin: 5px 0 !important;
}
.ipsType_richText mark, #elPostFeed mark {
  background: ${p.highlight} !important;
  color: ${p.text} !important;
}
.ipsType_richText ul, .ipsType_richText ol { padding-left: 18px !important; }
#elPostFeed { margin: 10px !important; padding: 14px 18px !important; border-radius: 3px !important; background: ${p.field} !important; }
#elPostFeed .ipsType_richText { line-height: 1.55 !important; }
#elPostFeed .ipsType_richText h1, #elPostFeed .ipsType_richText h2 { padding: 8px 12px !important; margin: 14px 0 8px !important; background: ${p.header} !important; color: ${p.headingInk || p.text} !important; }
#elPostFeed .ipsType_richText h1 *, #elPostFeed .ipsType_richText h2 *, #elPostFeed .ipsType_richText th, #elPostFeed .ipsType_richText th * { color: ${p.headingInk || p.text} !important; }
#elPostFeed .ipsType_richText h3, #elPostFeed .ipsType_richText h4 { padding: 5px 0 !important; margin: 12px 0 6px !important; }
#elPostFeed .ipsType_richText p { margin: 5px 0 !important; line-height: 1.55 !important; }
#elPostFeed .ipsType_richText blockquote { padding: 10px 12px !important; margin: 8px 0 14px !important; border-left: 3px solid ${p.fieldBorder} !important; }
#elPostFeed .ipsType_richText a:hover { text-decoration: underline !important; }
#elPostFeed [data-mdt-penal-art] {
  display: flow-root !important; position: static !important; float: none !important; clear: both !important;
  height: auto !important; min-height: 0 !important; overflow: visible !important;
  transform: none !important; margin: 20px 0 14px !important; padding: 12px !important;
  text-align: center !important; background: transparent !important; border: 0 !important;
}
#elPostFeed [data-mdt-penal-art] * { position: static !important; float: none !important; transform: none !important; margin-top: 0 !important; top: auto !important; }
#elPostFeed [data-mdt-penal-art] img { display: block !important; width: auto !important; height: auto !important; max-height: 160px !important; margin: 0 auto 10px !important; }
#elPostFeed [data-mdt-penal-divider] { height: 0 !important; min-height: 0 !important; padding: 0 !important; margin: 16px 0 0 !important; background: transparent !important; border: 0 !important; border-top: 1px solid ${p.border} !important; }
::-webkit-scrollbar { width: 12px; height: 12px; }
::-webkit-scrollbar-track { background: ${p.scrollTrack}; }
::-webkit-scrollbar-thumb { background: ${p.scrollThumb}; border: 1px solid ${p.border}; }
`
}

function styleEl() {
  let el = document.getElementById(STYLE_ID)
  if (!el) {
    el = document.createElement('style')
    el.id = STYLE_ID
  }
  return el
}

function applyTheme(next) {
  if (typeof next === 'string') theme = SKINS.includes(next) ? next : 'p1'
  if (isLspdSite) return
  const mode = themeNow()
  const el = styleEl()
  if (mode === 'off') {
    if (el.parentNode) el.parentNode.removeChild(el)
    paintedMode = ''
    restorePenal()
    return
  }
  if (paintedMode && paintedMode !== mode) restorePenal()
  paintedMode = mode
  const css = buildCss(PALETTES[mode])
  if (el.textContent !== css) el.textContent = css
  if (!el.parentNode && document.head) document.head.appendChild(el)
  else if (!el.parentNode && document.documentElement) document.documentElement.appendChild(el)
  normalizeIllustrations()
  paintText(PALETTES[mode], mode)
  hideClosedNotice()
  scrubOoc()
}

function normalizeIllustrations() {
  document.querySelectorAll('#elPostFeed .ipsType_richText img').forEach((image) => {
    let block = image.closest('p, figure, div')
    if (!block || block.classList.contains('ipsType_richText')) return
    while (block.parentElement && !block.parentElement.classList.contains('ipsType_richText')) {
      const parent = block.parentElement
      if (flatText(parent).length > 220 || parent.querySelectorAll('img').length !== 1 || parent.querySelector('table, blockquote, h1, h2, h3')) break
      block = parent
    }
    if (flatText(block).length > 220 || block.querySelectorAll('img').length !== 1) return
    block.setAttribute('data-mdt-penal-art', '1')
    const previous = block.previousElementSibling
    if (previous && !flatText(previous) && !previous.querySelector('img, input, button, a, iframe') && previous.getBoundingClientRect().height > 20) previous.setAttribute('data-mdt-penal-divider', '1')
  })
}

function sections() {
  const out = []
  document.querySelectorAll('#elPostFeed .ipsType_richText').forEach((host) => {
    Array.prototype.forEach.call(host.children, (child) => {
      if (child && child.style) out.push(child)
    })
  })
  return out
}

function clearHits() {
  document.querySelectorAll('[data-mdt-penal-hit="1"]').forEach((el) => {
    if (el.dataset) delete el.dataset.mdtPenalHit
  })
}

function filterPenal(query) {
  lastQuery = String(query || '')
  const term = lastQuery.trim().toLowerCase()
  const nodes = sections()
  clearHits()
  let shown = 0
  nodes.forEach((el) => {
    if (!term) {
      el.style.removeProperty('display')
      shown++
      return
    }
    const text = String(el.textContent || '').toLowerCase()
    if (text.indexOf(term) === -1) {
      el.style.setProperty('display', 'none', 'important')
      return
    }
    el.style.removeProperty('display')
    if (el.dataset) el.dataset.mdtPenalHit = '1'
    shown++
  })
  try {
    ipcRenderer.sendToHost('mdt:penal-result', { shown: shown, total: nodes.length, query: lastQuery })
  } catch (_) {}
}

function sendSound(name) {
  const now = Date.now()
  if (name === lastSoundName && now - lastSoundAt < 400) return
  if (now - lastSoundAt < 120) return
  lastSoundName = name
  lastSoundAt = now
  try {
    ipcRenderer.sendToHost('mdt:sound', name)
  } catch (_) {}
}

function watchClicks() {
  if (isLspdSite) {
    const activateMdc = (event) => {
      if (event.type === 'auxclick' && event.button !== 1) return
      const link = event.target.closest?.('a[href]')
      if (link?.origin !== 'https://mdc.gta.world') return
      event.preventDefault()
      event.stopImmediatePropagation()
      ipcRenderer.sendToHost('mdt:portal-open-mdc')
    }
    document.addEventListener('click', activateMdc, true)
    document.addEventListener('auxclick', activateMdc, true)
  }
  document.addEventListener('click', (e) => {
    const t = e && e.target
    if (!t || !t.closest) return
    if (t.closest('.ipsDialog_close, [data-action="close"]')) sendSound('close')
    else if (t.closest('a, button, .ipsButton')) sendSound('click')
  }, true)
}

function reportPage() {
  try {
    ipcRenderer.sendToHost('mdt:penal-info', {
      signedIn: isTopicPage(),
      url: location.href,
      skinnable: themeNow() !== 'off'
    })
  } catch (_) {}
}

ipcRenderer.on('mdt:set-skin', (_e, next) => applyTheme(next))
ipcRenderer.on('mdt:portal-skin', (_e, palette) => {
  if (isLspdSite) applyLspdTheme(palette)
})
ipcRenderer.on('mdt:penal-filter', (_e, query) => {
  if (!isLspdSite) filterPenal(query)
})

let VIEW_KEY_COMBOS = null
const HOTKEYS = {
  F3: 'findnext',
  F5: 'reload',
  F8: 'cycletheme',
  F9: 'toggleaddr',
  F10: 'togglesidebar'
}

const CTRL_HOTKEYS = {
  f: 'find',
  p: 'print',
  '+': 'zoomin',
  '=': 'zoomin',
  '-': 'zoomout',
  '0': 'zoomreset'
}

ipcRenderer.on('mdt:set-keys', (_event, payload) => {
  if (payload && payload.combos) VIEW_KEY_COMBOS = payload.combos
})

window.addEventListener('keydown', (e) => {
  if (!e || e.defaultPrevented) return
  let action = ''
  if (VIEW_KEY_COMBOS) action = VIEW_KEY_COMBOS[comboOf(e)] || ''
  else if (e.ctrlKey || e.metaKey) {
    const key = e.code === 'NumpadAdd' || e.key === '=' ? '+' : e.code === 'NumpadSubtract' ? '-' : String(e.key || '').toLowerCase()
    if (e.altKey || (e.shiftKey && key !== '+')) return
    action = CTRL_HOTKEYS[key] || ''
  } else if (!e.altKey && !e.ctrlKey) {
    action = HOTKEYS[e.key] || ''
  }
  if (!action) return
  e.preventDefault()
  e.stopPropagation()
  try {
    ipcRenderer.sendToHost('mdt:hotkey', action)
  } catch (_) {}
}, true)

function boot() {
  applyTheme()
  watchClicks()
  if (!isLspdSite) {
    reportPage()
    if (lastQuery) filterPenal(lastQuery)
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot)
} else {
  boot()
}

if (!isLspdSite && typeof MutationObserver === 'function') {
  let pending = 0
  const observer = new MutationObserver(() => {
    if (pending) return
    pending = requestAnimationFrame(() => { pending = 0; applyTheme() })
  })
  const start = () => {
    if (document.body) observer.observe(document.body, { childList: true, subtree: true })
  }
  if (document.body) start()
  else document.addEventListener('DOMContentLoaded', start)
}

const NOISE_RES = [
  /now closed to further replies/i,
  /^edited\s.{0,60}\sby\s/i,
  /^\s*edited\s+(on\s+)?[a-z]+\s+\d{1,2}/i,
  /changed the title to/i,
  /\b(un)?(pinned|locked|featured|hid|archived|merged|moved)\s+this\s+topic\b/i
]

function isNoise(t) {
  for (let i = 0; i < NOISE_RES.length; i++) {
    if (NOISE_RES[i].test(t)) return true
  }
  return false
}

const OOC_RE = /\(\(\s*(?:[^()]|\([^()]*\))*?\s*\)\)/g

function scrubOoc() {
  const feed = document.getElementById('elPostFeed')
  if (!feed || typeof document.createTreeWalker !== 'function') return
  const walker = document.createTreeWalker(feed, NodeFilter.SHOW_TEXT, null)
  const hits = []
  while (walker.nextNode()) {
    const node = walker.currentNode
    const value = node.nodeValue
    if (!value || value.indexOf('((') === -1) continue
    OOC_RE.lastIndex = 0
    if (!OOC_RE.test(value)) continue
    hits.push(node)
  }
  hits.forEach((node) => {
    const host = node.parentElement
    if (host && host.dataset && host.dataset.mdtOoc !== '1') {
      host.dataset.mdtOoc = '1'
      host.dataset.mdtOocRaw = host.innerHTML
    }
    OOC_RE.lastIndex = 0
    node.nodeValue = String(node.nodeValue)
      .replace(OOC_RE, '')
      .replace(/[ \t]{2,}/g, ' ')
  })
  document.querySelectorAll('[data-mdt-ooc="1"]').forEach((el) => {
    if (!el.style) return
    if (flatText(el)) {
      el.style.removeProperty('display')
      return
    }
    if (el.querySelector && el.querySelector('img, table, iframe, br + *')) return
    el.style.setProperty('display', 'none', 'important')
  })
}

function parseRgb(str) {
  const m = /rgba?\(([^)]+)\)/.exec(str || '')
  if (!m) return null
  const parts = m[1].split(',').map((s) => parseFloat(s))
  if (parts.length < 3 || parts.some((v) => isNaN(v))) return null
  return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 }
}

function luminance(c) {
  return (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) / 255
}

function flatText(el) {
  return String((el && el.textContent) || '').replace(/\s+/g, ' ').trim()
}

const CELL_TAGS = { TABLE: 1, THEAD: 1, TBODY: 1, TR: 1, TD: 1, TH: 1 }

function paintText(p, mode) {
  const roots = []
  const feed = document.getElementById('elPostFeed')
  const header = document.querySelector('.ipsPageHeader')
  if (feed) roots.push(feed)
  if (header) roots.push(header)
  const dark = mode === 'p1dark' || mode === 'aerodark' || mode === 'aerolapd'
  roots.forEach((root) => {
    const nodes = root.querySelectorAll('*')
    const limit = nodes.length > 8000 ? 8000 : nodes.length
    for (let i = 0; i < limit; i++) {
      const el = nodes[i]
      if (!el || !el.style || !el.dataset) continue
      if (el.dataset.mdtInk === '1') continue
      const tag = el.tagName
      if (tag === 'IMG' || tag === 'I' || tag === 'SVG' || tag === 'svg') continue
      el.dataset.mdtInk = '1'
      el.mdtPenalStyle = ['color','background-color','border-color'].map((prop) => [prop, el.style.getPropertyValue(prop), el.style.getPropertyPriority(prop)])
      const heading = el.closest('h1,h2,th')
      el.style.setProperty('color', tag === 'A' ? p.link : heading && p.headingInk ? p.headingInk : p.text, 'important')
      if (heading && p.headingInk) continue
      let bg = null
      try {
        bg = parseRgb(getComputedStyle(el).backgroundColor)
      } catch (_) {
        bg = null
      }
      if (!bg || bg.a < 0.08) continue
      const lum = luminance(bg)
      const clash = dark ? lum > 0.3 : lum < 0.7
      if (!clash) continue
      el.dataset.mdtBg = '1'
      el.style.setProperty('background-color', CELL_TAGS[tag] ? p.field : p.panel, 'important')
      el.style.setProperty('border-color', p.border, 'important')
    }
  })
}

function hideFooter() {
  const parts = [
    document.getElementById('ipsLayout_footer'),
    document.getElementById('elFooterLinks'),
    document.getElementById('elCopyright'),
    document.getElementById('elNavTheme'),
    document.getElementById('elNavTheme_menu')
  ]
  for (let i = 0; i < parts.length; i++) {
    const el = parts[i]
    if (!el || !el.style || !el.dataset) continue
    if (el.dataset.mdtGone === '1') continue
    el.dataset.mdtGone = '1'
    el.style.setProperty('display', 'none', 'important')
  }
}

function hideClosedNotice() {
  hideFooter()
  const nodes = document.querySelectorAll('div, p, section, li, span, h2, h3, strong')
  const limit = nodes.length > 5000 ? 5000 : nodes.length
  for (let i = 0; i < limit; i++) {
    const el = nodes[i]
    if (!el || !el.style || !el.dataset) continue
    if (el.dataset.mdtGone === '1') continue
    const t = flatText(el)
    if (!t || t.length > 200 || !isNoise(t)) continue
    if (el.querySelector && el.querySelector('div, p, section')) continue
    el.dataset.mdtGone = '1'
    el.style.setProperty('display', 'none', 'important')
  }
}

function restorePenal() {
  document.querySelectorAll('[data-mdt-penal-art], [data-mdt-penal-divider]').forEach((node) => { node.removeAttribute('data-mdt-penal-art'); node.removeAttribute('data-mdt-penal-divider') })
  document.querySelectorAll('[data-mdt-ooc="1"]').forEach((el) => {
    if (!el.dataset) return
    if (el.dataset.mdtOocRaw !== undefined) el.innerHTML = el.dataset.mdtOocRaw
    delete el.dataset.mdtOoc
    delete el.dataset.mdtOocRaw
    if (el.style) el.style.removeProperty('display')
  })
  document.querySelectorAll('[data-mdt-ink="1"]').forEach((el) => {
    if (!el.style || !el.dataset) return
    delete el.dataset.mdtInk
    if (el.mdtPenalStyle) {
      el.mdtPenalStyle.forEach(([prop,value,priority]) => { if (value) el.style.setProperty(prop,value,priority); else el.style.removeProperty(prop) })
      delete el.mdtPenalStyle
    } else el.style.removeProperty('color')
  })
  document.querySelectorAll('[data-mdt-gone="1"]').forEach((el) => {
    if (!el.style || !el.dataset) return
    delete el.dataset.mdtGone
    el.style.removeProperty('display')
  })
  document.querySelectorAll('[data-mdt-bg="1"]').forEach((el) => {
    if (!el.style || !el.dataset) return
    delete el.dataset.mdtBg
    if (el.mdtPenalStyle) el.mdtPenalStyle.filter(([prop]) => prop !== 'color').forEach(([prop,value,priority]) => { if (value) el.style.setProperty(prop,value,priority); else el.style.removeProperty(prop) })
  })
}
