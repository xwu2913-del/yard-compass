const storageKey = 'yard-compass-projects';
const projectList = document.querySelector('#projectList');
const emptyState = document.querySelector('#emptyState');
const projectDialog = document.querySelector('#projectDialog');
const detailDialog = document.querySelector('#detailDialog');
const projectForm = document.querySelector('#projectForm');
const loadProjects = () => JSON.parse(localStorage.getItem(storageKey) || '[]');
const saveProjects = projects => localStorage.setItem(storageKey, JSON.stringify(projects));

function renderProjects() {
  const projects = loadProjects();
  projectList.replaceChildren();
  emptyState.hidden = projects.length > 0;
  projects.forEach(project => {
    const card = document.createElement('article');
    card.className = 'project-card';
    const title = document.createElement('h3'); title.textContent = project.name;
    const info = document.createElement('p'); info.textContent = [project.city, project.moved ? `入住 ${project.moved}` : '待补入住日期'].filter(Boolean).join(' · ');
    const open = document.createElement('button'); open.className = 'card-open'; open.textContent = '打开档案 →'; open.addEventListener('click', () => openProject(project.id));
    const icon = document.createElement('span'); icon.className = 'card-icon'; icon.textContent = '⌂';
    card.append(icon, title, info, open); projectList.append(card);
  });
}

document.querySelector('#newProject').addEventListener('click', () => projectDialog.showModal());
document.querySelector('#closeDialog').addEventListener('click', () => projectDialog.close());
document.querySelector('#cancelDialog').addEventListener('click', () => projectDialog.close());
projectForm.addEventListener('submit', event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(projectForm));
  const projects = loadProjects();
  const project = { ...data, id: crypto.randomUUID(), created: new Date().toISOString(), bearing: 0 };
  projects.unshift(project); saveProjects(projects); projectForm.reset(); projectDialog.close(); renderProjects(); openProject(project.id);
});

function openProject(id) {
  const project = loadProjects().find(item => item.id === id);
  if (!project) return;
  const age = project.birth ? Math.max(0, new Date().getFullYear() - new Date(project.birth).getFullYear()) : '';
  document.querySelector('#detailContent').innerHTML = `
    <div class="detail-top"><div><p class="eyebrow">庭院档案</p><h2>${escapeHtml(project.name)}</h2></div><button class="close-button" id="closeDetail">×</button></div>
    <div class="detail-grid"><div class="compass-panel"><div class="compass" id="compass"><span class="compass-n">N</span><span class="compass-e">E</span><span class="compass-s">S</span><span class="compass-w">W</span><div class="needle"></div><div class="compass-hub">${Math.round(project.bearing)}°</div></div><p>设备朝向读数：<strong id="bearingReadout">${Math.round(project.bearing)}°</strong></p><button class="secondary" id="calibrate">校准罗盘</button><p class="hint" id="compassHint">可拖动罗盘调整，或启用设备方向传感器。</p></div>
    <div class="facts"><p>业主年龄 <b>${age ? `${age} 岁` : '未填写'}</b></p><p>建成日期 <b>${project.built || '未填写'}</b></p><p>首次入住 <b>${project.moved || '未填写'}</b></p><p>庭院尺寸 <b>${project.length && project.width ? `${project.length} × ${project.width} 米` : '未填写'}</b></p><p>位置 <b>${escapeHtml(project.city || '未填写')}</b></p></div></div>
    <div class="advice"><div><span class="advice-mark">✦</span><div><h3>庭院方位分析</h3><p>按八方逐区梳理水景、植物和空间建议；上传平面图后，可将罗盘拖到图纸中心对照方位。</p></div></div><div class="plan-board" id="planBoard"><div class="plan-placeholder">上传庭院照片或平面图<br><small>支持 JPG、PNG 等图片</small></div><img id="planImage" alt="庭院平面图"><div class="fengshui-wheel" id="fengshuiWheel"><div class="wheel-labels"><b>北<br>坎</b><b>东北<br>艮</b><b>东<br>震</b><b>东南<br>巽</b><b>南<br>离</b><b>西南<br>坤</b><b>西<br>兑</b><b>西北<br>乾</b></div><div class="wheel-ring"></div><div class="wheel-yin">☯</div><div class="wheel-pointer"></div></div></div><div id="analysisResults" class="analysis-results"></div><div class="advice-actions"><button class="primary" id="refreshAnalysis">重新分析</button><button class="secondary" id="addNote">添加现场记录</button><button class="secondary" id="uploadPlan">上传庭院照片/平面图</button><input id="planFile" type="file" accept="image/*" hidden><button class="secondary" id="exportProject">导出档案</button></div><div id="notesArea"></div></div>
    <button class="delete-link" id="deleteProject">删除此档案</button>`;
  detailDialog.showModal();
  renderAnalysis(project);
  renderPlan(project);
  document.querySelector('#closeDetail').onclick = () => detailDialog.close();
  document.querySelector('#deleteProject').onclick = () => { saveProjects(loadProjects().filter(item => item.id !== id)); detailDialog.close(); renderProjects(); };
  document.querySelector('#exportProject').onclick = () => downloadJson(project, `${project.name}-庭院档案.json`);
  document.querySelector('#uploadPlan').onclick = () => document.querySelector('#planFile').click();
  document.querySelector('#planFile').onchange = event => { if (event.target.files[0]) { const reader = new FileReader(); reader.onload = () => { project.plan = reader.result; project.wheelX = project.wheelX ?? 50; project.wheelY = project.wheelY ?? 50; updateProject(project); renderPlan(project); }; reader.readAsDataURL(event.target.files[0]); } };
  document.querySelector('#addNote').onclick = () => { const note = prompt('记录现场情况：'); if (note?.trim()) { project.notes = [project.notes, note.trim()].filter(Boolean).join('\n'); updateProject(project); document.querySelector('#notesArea').textContent = project.notes; } };
  document.querySelector('#refreshAnalysis').onclick = () => renderAnalysis(project);
  setupCompass(project);
}

function renderAnalysis(project) {
  const bearing = Number(project.bearing || 0);
  const directions = ['北','东北','东','东南','南','西南','西','西北'];
  const direction = directions[Math.round(bearing / 45) % 8];
  const elementByDirection = {
    '北': { trigram: '坎', element: '水', water: '北侧可考虑小型静水景或镜面水钵，保持水体清洁、循环与安全；空间狭窄时不必强行设置水池。', plants: '可选姿态舒展、耐阴湿的观叶植物，先核对当地适生性与排水条件。', layout: '北侧宜留出采光和通行空间，避免高大密植遮挡门窗。' },
    '东北': { trigram: '艮', element: '土', water: '东北侧先以稳固、干燥、易维护为主；若设水景，控制体量并做好排水防滑。', plants: '可用低矮、形态稳定的灌木或观赏草形成边界，避免遮挡转角视线。', layout: '适合安排石景、坐凳或安静角落，注意地面稳固与排水。' },
    '东': { trigram: '震', element: '木', water: '东侧可用小尺度水景衬托绿植，保持水景与墙基、树根留有维护距离。', plants: '优先考虑层次分明的乔灌木与多年生植物，避免根系影响铺装和管线。', layout: '适合安排晨间活动或步行空间，注意保留阳光进入室内的通道。' },
    '东南': { trigram: '巽', element: '木', water: '东南侧可考虑曲线浅水景或循环水钵，避免水体停滞并设置儿童防护。', plants: '适合用攀援、观花或芳香植物营造柔和层次，需结合日照和修剪条件。', layout: '可用连续步道连接庭院功能区，避免植物侵占主要动线。' },
    '南': { trigram: '离', element: '火', water: '南侧日照通常较强，水景需考虑蒸发、反光和防晒；先确认现场日照再定规模。', plants: '可考虑喜阳开花植物与耐晒品种，给植物留出通风和灌溉条件。', layout: '适合明亮开敞的活动区，避免高墙或密植造成过度遮阴。' },
    '西南': { trigram: '坤', element: '土', water: '西南侧可优先布置稳定、易维护的景观；水池应避开房屋基础并做好防水。', plants: '可采用成组的低矮灌木、地被与容器植物，形成整洁、易打理的边界。', layout: '适合休憩或家庭活动空间，保持地面平整、防滑并方便通行。' },
    '西': { trigram: '兑', element: '金', water: '西侧水景需关注午后反光与夏季水温，建议先观察实际日照再决定位置。', plants: '可选耐热、耐修剪植物或观赏草，避免挡住西晒通风与窗户视线。', layout: '可用石材、金属或浅色铺装呼应简洁质感，同时避免大面积眩光。' },
    '西北': { trigram: '乾', element: '金', water: '西北侧保持整洁通畅；如设置水景，优先小尺度、易维护并确认不影响排水。', plants: '建议控制植物高度与密度，选择结构清晰、易修剪的品种。', layout: '适合保留入口和检修通道，避免大型景物压迫出入口或遮挡视线。' }
  }[direction];
  const ageText = project.birth ? `业主出生资料已记录（${Math.max(0, new Date().getFullYear() - new Date(project.birth).getFullYear())}岁）。` : '业主出生资料未填写，本次不纳入个人信息判断。';
  const dateText = project.moved ? `首次入住日期：${project.moved}。` : '首次入住日期未填写。';
  const allDirections = Object.entries({ '北': ['坎','水','静水/水钵，先核实排水、防滑和儿童安全。','耐阴观叶与湿生边缘植物，注意通风。','避免密植挡光，保留维护通道。'], '东北': ['艮','土','以小体量为宜，避开基础并做好防水。','低矮灌木、观赏草，避免遮住转角。','可安排石景或休憩点，地面要稳固。'], '东': ['震','木','小型水景可与植物相邻，远离树根和管线。','乔灌木分层，预留根系和检修空间。','晨间活动区，保留室内采光。'], '东南': ['巽','木','浅水景或循环水钵，避免积水蚊虫。','观花、芳香或攀援植物，先核实日照。','步道连贯，植物不侵占动线。'], '南': ['离','火','控制反光与蒸发，按日照决定水景规模。','耐晒开花品种，预留灌溉与通风。','保持开敞，避免高墙形成闷热区。'], '西南': ['坤','土','谨慎靠近房基，重点做好防水排水。','成组灌木与地被，优先易养护品种。','可安排家庭休憩区，地面平整防滑。'], '西': ['兑','金','关注午后眩光、水温和蒸发。','耐热、耐修剪植物，勿挡窗户通风。','浅色铺装适量使用，避免强反光。'], '西北': ['乾','金','小尺度、易维护，避免影响排水和入口。','控制高度密度，保持视线通透。','保留入口、检修和消防通行空间。'] }).map(([name, info]) => `<article class="direction-card ${name === direction ? 'active' : ''}"><h4>${name}方 · ${info[0]}卦 · ${info[1]}行 ${name === direction ? '<em>当前罗盘方位</em>' : ''}</h4><p><b>水景</b>${info[2]}</p><p><b>植物</b>${info[3]}</p><p><b>空间</b>${info[4]}</p></article>`).join('');
  document.querySelector('#analysisResults').innerHTML = `<p class="analysis-summary">当前朝向：<strong>${direction}方 · ${elementByDirection.trigram}卦 · ${elementByDirection.element}行</strong>（罗盘 ${Math.round(bearing)}°）</p><div class="direction-grid">${allDirections}</div><p class="analysis-note">${ageText}${dateText}本次按八卦方位和五行取象作初步景观提示，年龄、性别与日期尚未用于个人命理推断。实际落位还需结合图纸方向、建筑朝向、日照、地下管线、土壤、当地植物适生性、防水排水和安全要求。上传图纸后拖动罗盘，使图上北向与实测方向一致，再对照各分区建议。</p>`;
}

function renderPlan(project) {
  const image = document.querySelector('#planImage');
  const wheel = document.querySelector('#fengshuiWheel');
  const placeholder = document.querySelector('.plan-placeholder');
  image.src = project.plan || '';
  image.style.display = project.plan ? 'block' : 'none';
  placeholder.style.display = project.plan ? 'none' : 'grid';
  wheel.style.display = project.plan ? 'block' : 'none';
  wheel.style.left = `${project.wheelX ?? 50}%`;
  wheel.style.top = `${project.wheelY ?? 50}%`;
  wheel.style.transform = `translate(-50%,-50%) rotate(${-Number(project.bearing || 0)}deg)`;
  let dragging = false;
  wheel.onpointerdown = event => { dragging = true; wheel.setPointerCapture(event.pointerId); event.preventDefault(); };
  wheel.onpointermove = event => {
    if (!dragging) return;
    const rect = document.querySelector('#planBoard').getBoundingClientRect();
    project.wheelX = Math.max(12, Math.min(88, (event.clientX - rect.left) / rect.width * 100));
    project.wheelY = Math.max(15, Math.min(85, (event.clientY - rect.top) / rect.height * 100));
    wheel.style.left = `${project.wheelX}%`; wheel.style.top = `${project.wheelY}%`;
    updateProject(project);
  };
  wheel.onpointerup = () => { dragging = false; };
}

function updateProject(project) { saveProjects(loadProjects().map(item => item.id === project.id ? project : item)); }
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]); }
function downloadJson(data, filename) { const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })); link.download = filename; link.click(); URL.revokeObjectURL(link.href); }

function setupCompass(project) {
  const compass = document.querySelector('#compass'); const hint = document.querySelector('#compassHint'); let angle = Number(project.bearing || 0); let dragging = false;
  const update = value => { angle = (value + 360) % 360; compass.style.transform = `rotate(${-angle}deg)`; document.querySelector('#bearingReadout').textContent = `${Math.round(angle)}°`; compass.querySelector('.compass-hub').textContent = `${Math.round(angle)}°`; project.bearing = angle; updateProject(project); };
  update(angle);
  compass.addEventListener('pointerdown', event => { dragging = true; compass.setPointerCapture(event.pointerId); });
  compass.addEventListener('pointermove', event => { if (!dragging) return; const rect = compass.getBoundingClientRect(); update(Math.atan2(event.clientX - rect.left - rect.width / 2, -(event.clientY - rect.top - rect.height / 2)) * 180 / Math.PI); });
  compass.addEventListener('pointerup', () => { dragging = false; });
  document.querySelector('#calibrate').onclick = async () => {
    try { if (typeof DeviceOrientationEvent?.requestPermission === 'function' && await DeviceOrientationEvent.requestPermission() !== 'granted') throw new Error(); window.addEventListener('deviceorientation', event => { if (event.alpha != null) update(event.alpha); }, { once: false }); hint.textContent = '设备罗盘已启用；请水平持握 iPad，远离磁性物体。'; }
    catch { hint.textContent = '无法读取设备方向时，可直接拖动罗盘设置方位。'; }
  };
}

document.querySelector('#importButton').onclick = () => document.querySelector('#importFile').click();
document.querySelector('#importFile').onchange = async event => { try { const items = JSON.parse(await event.target.files[0].text()); const incoming = Array.isArray(items) ? items : [items]; const existing = loadProjects(); const ids = new Set(existing.map(item => item.id)); saveProjects([...incoming.filter(item => item && item.name).map(item => ids.has(item.id) ? { ...item, id: crypto.randomUUID() } : item), ...existing]); renderProjects(); } catch { alert('无法读取此备份文件。'); } };
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
renderProjects();
