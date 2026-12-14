'use strict';
const $ = id => document.getElementById(id);
async function catalog() {
    try {
        const response = await fetch('./scenes.json');
        if (!response.ok) throw new Error('Could not load gallery');
        const scenes = await response.json();
        if (!Array.isArray(scenes) || !scenes.length) throw new Error('No scenes');
        return scenes;
    } catch (error) {
        $('message').textContent = 'Gallery unavailable. Please refresh to try again.';
        throw error;
    }
}
const scenes = await catalog();
const names = {ghibli:'Ghibli',realistic:'Realistic',cyberpunk:'Cyberpunk',tarsila:'Tarsila',pop:'Pop Art'};
const styles = Object.keys(names), select = $('scene'), figure = document.querySelector('figure');
const buttons = new Map(), frames = new Map();
let index, phase, preferred, chosen, split, request, comparison;

// The URL doubles as a share link and never includes local paths.
function openLink() {
    const [id,style,time,position] = location.hash.slice(1).split('/');
    const target = scenes.findIndex(row => row.id === id);
    index = target < 0 ? Math.max(0,scenes.findIndex(row => row.id === 'karsu')) : target;
    preferred = styles.includes(style) ? style : 'cyberpunk';
    phase = time === 'night' ? 'night' : 'day';
    split = time !== 'day' && time !== 'night';
    $('divider').value = /^(?:100|[0-9]{1,2})$/.test(position) ? position : '50';
    return load();
}
function updateLink() {
    if (!chosen || $('stage').getAttribute('aria-busy')==='true') return;
    const mode = split ? 'split/'+$('divider').value : phase;
    const hash = '#'+scenes[index].id+'/'+chosen+'/'+mode;
    if (location.hash !== hash) history.replaceState(null,'',hash);
}
function frame(url, signal) {
    // Keep only the visible scene in memory.
    return new Promise(resolve => {
        const source = new Image();
        const timeout = setTimeout(cancel, 15000);
        function cancel() { finish(null); }
        function finish(result) {
            clearTimeout(timeout);
            signal.removeEventListener('abort',cancel);
            source.onload = source.onerror = null;
            source.removeAttribute('src');
            resolve(result);
        }
        function paint() {
            const canvas = document.createElement('canvas');
            canvas.width = source.naturalWidth;
            canvas.height = source.naturalHeight;
            try {
                canvas.getContext('2d').drawImage(source,0,0);
                finish(canvas);
            } catch { cancel(); }
        }
        signal.addEventListener('abort',cancel,{once:true});
        source.onerror = cancel;
        source.onload = paint;
        source.src = url;
    });
}
function drawThumbnail(dest, src) {
    dest.width = 256;
    dest.height = Math.round(256*src.height/src.width);
    dest.getContext('2d').drawImage(src,0,0,dest.width,dest.height);
}
function updateTime() {
    const mode = split ? 'split' : phase;
    for (const b of document.querySelectorAll('[data-time]')) {
        b.setAttribute('aria-pressed',mode===b.dataset.time);
    }
}
function updateDivider() {
    const day = Number($('divider').value);
    $('stage').style.setProperty('--split',day+'%');
    $('divider').setAttribute('aria-valuetext',day+'% Day, '+(100-day)+'% Night');
    const width = $('stage').clientWidth;
    $('a').hidden = width*day/100 < 78;
    $('b').hidden = width*(100-day)/100 < 86;
}
async function show() {
    comparison?.abort();
    const row = scenes[index];
    // A scene with a single rendition should not reset the preferred style.
    chosen = frames.has(preferred) ? preferred : styles.find(s => frames.has(s));
    for (const [style, button] of buttons) {
        button.setAttribute('aria-pressed',style === chosen);
        button.disabled = !frames.has(style);
        button.title = button.disabled ? 'Unavailable for this scene' : (style==='tarsila'?'Tarsila do Amaral':names[style])+' ('+(styles.indexOf(style)+1)+')';
    }
    updateTime();
    $('compare').disabled = !chosen;
    $('stage').setAttribute('aria-busy','true');
    // Keep a complete pair on screen while switching styles. Never mix styles.
    const main = frames.get(chosen);
    let other;
    if (main && split) {
        comparison = new AbortController();
        const {signal} = comparison;
        const url = row.styles[chosen][phase==='day'?'night':'day'];
        if (url) other = await frame(url,signal);
        if (signal.aborted) return;
        if (!other) {
            split = false;
            updateTime();
            $('compare').disabled = true;
        }
    }
    $('art').hidden = !main;
    $('message').hidden = !!main && !$('compare').disabled;
    $('message').textContent = !main ? 'Preview unavailable.' :
        $('compare').disabled ? 'Only the '+phase+' preview is available.' : '';
    $('left').replaceChildren();
    $('split').hidden = $('left').hidden = !other;
    if (main) {
        const ratio = String(main.width/main.height);
        $('stage').style.setProperty('--ratio',ratio);
        figure.style.setProperty('--ratio',ratio);
        $('art').replaceChildren(other && phase==='day' ? other : main);
        $('art').setAttribute('aria-label',[row.title,names[chosen],other?'Day and Night':phase].join(' · '));
        if (other) {
            $('left').replaceChildren(phase==='day' ? main : other);
            updateDivider();
        }
    }
    $('stage').setAttribute('aria-busy','false');
    updateLink();
}
async function load() {
    request?.abort();
    comparison?.abort();
    request = new AbortController();
    const {signal} = request, row = scenes[index];
    frames.clear();
    $('art').replaceChildren();
    $('left').replaceChildren();
    document.title = row.title + ' · Paw';
    select.value = String(index);
    $('num').textContent = String(index+1).padStart(2,'0')+' / '+scenes.length;
    updateTime();
    $('stage').setAttribute('aria-busy','true');
    $('compare').disabled = true;
    $('art').hidden = $('left').hidden = $('split').hidden = true;
    $('message').hidden = false;
    $('message').textContent = 'Loading preview…';
    await Promise.all(styles.map(async style => {
        const button = buttons.get(style), thumb = button.firstChild;
        button.disabled = true;
        thumb.width = 256;
        const url = row.styles[style]?.[phase];
        if (!url) return;
        const image = await frame(url,signal);
        if (signal.aborted || !image) return;
        frames.set(style,image);
        drawThumbnail(thumb,image);
    }));
    if (signal.aborted) return;
    return show();
}
function choose(style) {
    if (!frames.has(style) || buttons.get(style).disabled || style===chosen) return;
    preferred = style;
    return show();
}
function setPhase(value) {
    if (value === (split ? 'split' : phase)) return;
    split = value === 'split';
    if (!split && phase!==value) {
        phase=value;
        return load();
    }
    updateTime();
    if (!$('compare').disabled) return show();
}
function step(n) { index=(index+n+scenes.length)%scenes.length; load(); }
function fullscreen() {
    const change = document.fullscreenElement ? document.exitFullscreen() : figure.requestFullscreen?.();
    change?.catch(()=>{});
}
scenes.forEach((row,i)=>select.add(new Option(row.title,i)));
for (const style of styles) {
    const button = document.createElement('button'), thumb = document.createElement('canvas');
    thumb.setAttribute('aria-hidden','true');
    button.dataset.style = style;
    button.append(thumb,names[style]);
    button.onclick = ()=>choose(style);
    buttons.set(style,button);
    document.querySelector('footer').append(button);
}
$('divider').oninput = updateDivider;
$('divider').onchange = updateLink;
new ResizeObserver(updateDivider).observe($('stage'));
$('full').hidden = !document.fullscreenEnabled;
$('full').onclick = $('art').onclick = fullscreen;
document.onfullscreenchange = () => {
    document.querySelector(document.fullscreenElement?'#tools':'header').append($('times'));
    const label=document.fullscreenElement?'Exit full screen':'Full screen';
    $('full').setAttribute('aria-label',label);
    $('full').title=label+' (F)';
};
select.onchange = ()=>{index=Number(select.value); load();};
$('prev').onclick = ()=>step(-1);
$('next').onclick = ()=>step(1);
for (const b of document.querySelectorAll('[data-time]')) {
    b.title ||= b.dataset.time === 'day' ? 'Day (D)' : 'Night (N)';
    b.onclick = ()=>setPhase(b.dataset.time);
}
document.onkeydown=e=>{
    if (e.target===select || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target!==$('divider')) {
        if (e.key==='ArrowRight') step(1);
        if (e.key==='ArrowLeft') step(-1);
    }
    if (/^[1-9]$/.test(e.key) && Number(e.key) <= styles.length) choose(styles[Number(e.key)-1]);
    const key=e.key.toLowerCase();
    if (key==='d' || key==='n') setPhase(key==='d'?'day':'night');
    if (key==='s' && !e.repeat && !$('compare').disabled) setPhase(split?phase:'split');
    if (key==='f') fullscreen();
};
window.addEventListener('hashchange',openLink);
openLink();
