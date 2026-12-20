import {G,store} from './core.js';
import {MAPS} from './world.js';
import {audio,initAudio,setVolume,setMusic,sfx,setMute} from './audio.js';
import {QUALITY,gfx,setQuality,autoQuality} from './gfx.js';

const $=s=>document.querySelector(s);
const dialog=$('#dialog'), body=$('article');
const levels=['Лёгкая','Обычная','Тяжёлая'];
export function frontEnd({start,refresh,touch}) {
  function sound(){ $('#audioKey use').setAttribute('href',audio.mute?'#mute':'#sound'); }
  setMute(!!store.get('mute')); sound();
  $('#audioKey').onclick=()=>{
    setMute(!audio.mute); sound(); store.set('mute',audio.mute);
    if(!audio.mute) {initAudio();sfx('click')}
  };
  if (!document.fullscreenEnabled) $('#full').hidden=true;
  $('#full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}};
  for(let j=0;j<40;j++){
    const i=document.createElement('i');
    i.style.cssText='width:'+(1+Math.random()*2)+'px;height:'+(1+Math.random()*4)+'px;left:'+(Math.random()*94)+'%;top:'+(28+Math.random()*84)+'%;animation-duration:'+(4+Math.random()*7)+'s;animation-delay:-'+(12*Math.random())+'s';
    $('#sparks').append(i);
  }
  function panel(title){
    dialog.querySelector('h2').textContent=title;body.replaceChildren();dialog.showModal();dialog.scrollTop=0;
  }
  const node=(parent,tag,txt,cls='')=>{
    const e=document.createElement(tag);e.textContent=txt;e.className=cls;parent.append(e);return e;
  };
  const row=(left,right)=>{const r=node(body,'div','','dialogrow');node(r,'span',left);node(r,'b',right)};
  function options(title,list,value,change){
    node(body,'h3',title);
    const grid=node(body,'div','','dialoggrid');
    const sync=()=>[...grid.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(list[i][0]===value)));
    for(const [key,label] of list){
      const b=node(grid,'button',label);
      b.onclick=()=>{value=key;sync();change(key);sfx('click')};
    }
    sync();
  }
  $('#back').onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog&&e.target.getBoundingClientRect().left>e.clientX)dialog.close()};
  $('#config').onclick=()=>{
    panel('Настройки');
    options('Графика',[['auto','Авто'],...Object.entries(QUALITY)],gfx.manual?gfx.level:'auto',k=>{if(k==='auto')autoQuality();else setQuality(k);refresh()});
    options('Сложность боя',levels.map((n,i)=>[i,n]),G.level,i=>{G.level=i;store.set('level',i)});
    node(body,'p','Влияет на получаемый урон и количество противников в «Прорыве» и на волнах.','note');
    options('Музыка',[[true,'Вкл.'],[false,'Выкл.']],G.opt.music,k=>{store.set('music',G.opt.music=k);refresh()});
    node(body,'h3','Управление и звук');
    for(const orig of document.querySelectorAll('#game-menu .setrow')){
      const clone=orig.cloneNode(true), inp=clone.querySelector('input'),src=orig.querySelector('input');
      clone.querySelector('label').htmlFor=inp.id='menu'+src.id;inp.value=src.value;
      inp.oninput=()=>{src.value=inp.value;src.oninput();clone.querySelector('output').textContent=orig.querySelector('output').textContent;
        if(src.id==='sl1'){setMute(false);store.set('mute',false);sound()}};
      body.append(clone);
    }
    node(body,'button','ГОТОВО','go').onclick=()=>dialog.close();
  };
  $('#manual').onclick=()=>{
    panel('Управление');
    if(touch)node(body,'p','Слева джойстик, справа обзор свайпом. Вести прицел можно прямо с кнопки огня. Листай полосу оружия по горизонтали.','note');
    for(const [l,r] of [
      ['Движение и бег','WASD · Shift'],['Прыжок / рывок','Пробел / X'],['Импульс по площади','G'],['Стрельба / прицел','ЛКМ / ПКМ'],['Перезарядка','R'],['Оружие','Колесо · 1–0 · − = \\'],['Рельсотрон / гравипушка / огнемёт','B / N / M'],['Спавн и арсенал / отмена','Q / Z'],['Сесть в технику или выйти','E'],['Полёт / вверх / вниз','V / Пробел / C'],['Фото / сохранить кадр','H / Enter'],['Меню и пауза','P / Esc']
    ])row(l,r);
    node(body,'p','Слот 2 — физ-ган. Удерживай ЛКМ, чтобы двигать объект, и крути колесо для изменения расстояния. ПКМ закрепляет предмет. Слот 0 удаляет объекты.','note');
  };
  $('#career').onclick=()=>{
    panel('Статистика');const s=G.stats;
    for(const [l,r] of [['Побед в «Прорыве»',s.wins],['Лучшая волна',s.maxWave],['Рекорд выживания',G.wave.best],['Уничтожено врагов',s.kills],['Убийств в голову',s.headshots],['Лучшая серия',s.combo],['Пройдено пешком',Math.round(s.dist)+' м'],['Собрано звёзд',s.stars],['Достижения',store.get('ach')?.length||0]])row(l,r);
    node(body,'p','Достижения и подробности доступны в игре в меню паузы.','note');
  };
  function picker(mode){
    panel(mode==='wave'?'Выживание':'Песочница');
    let map=Object.hasOwn(MAPS,store.get('lastMap'))?store.get('lastMap'):'rift';
    options('Карта',Object.entries(MAPS).map(([id,m])=>[id,m.name]),map,k=>{map=k});
    if(mode==='wave')options('Сложность',levels.map((n,i)=>[i,n]),G.level,i=>{G.level=i;store.set('level',i)});
    options('Время суток',[[false,'День'],[true,'Ночь']],G.opt.night,k=>{G.opt.night=k});
    node(body,'button','ИГРАТЬ','go').onclick=()=>{dialog.close();store.set('lastMap',map);start(mode,map)};
  }
  $('#start-btn').onclick=()=>picker('sandbox');
  $('#start-wave').onclick=()=>picker('wave');
  $('#start-raid').onclick=()=>start('raid','rift');
}
