/* 背景：平时用「背景列表」里的图，可以自动轮播。
   列表 = 自带壁纸 + 库街区壁纸合集里新出的图（主进程自动存到本机） + 设置里自己加的图。
   自己加的图和开关状态存在本机 localStorage 里。 */
(function () {
  var KEY = 'bwiki.bg.v1';
  var BUILTIN = [
    { id: 'jingran', name: '景燃', src: 'assets/wp_jingran.jpg' },
    { id: 'zhuo', name: '灼我以烈阳', src: 'assets/wp_zhuo.jpg' },
    { id: 'yue', name: '今夜，注定属于月亮', src: 'assets/wp_yue.jpg' },
    { id: 'opening', name: '向未来去', src: 'assets/wp_opening.jpg' },
    { id: 'suoming', name: '锁暝', src: 'assets/wp_suoming.jpg' },
    { id: 'lili', name: '莉莉', src: 'assets/wp_lili.jpg' },
    { id: 'xin', name: '心', src: 'assets/wp_xin.jpg' },
    { id: 'link', name: '联动', src: 'assets/wp_link.jpg' }
  ];
  var SECS = [10, 30, 60];
  var app = document.querySelector('.app');
  if (!app) return;
  var st = { carousel: true, sec: 30, cur: 'jingran', custom: [], auto: [], editing: false };

  // 读回上次存的状态；本机存不了就算了，这次先用默认的
  try {
    var o = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (o) {
      st.carousel = !!o.carousel;
      st.sec = SECS.indexOf(o.sec) >= 0 ? o.sec : 30;
      st.custom = Array.isArray(o.custom) ? o.custom.filter(function (x) { return x && x.id && x.src; }) : [];
      st.cur = o.cur;
    }
  } catch (e) {}

  // 底图这一层：换图时在它里面盖一张新图淡进来，淡完把底图换掉再撤掉它
  var slow = document.createElement('div');
  slow.className = 'bgslow';
  app.insertBefore(slow, app.firstChild);

  var shown = '', timer = 0;

  function list() { return BUILTIN.concat(st.auto, st.custom); }
  function base() {
    var l = list();
    for (var i = 0; i < l.length; i++) if (l[i].id === st.cur) return l[i];
    return BUILTIN[0];
  }
  // 自动加的图每次都由主进程给，不往本机存
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ carousel: st.carousel, sec: st.sec, cur: st.cur, custom: st.custom })); return true; } catch (e) { return false; }
  }
  function cssUrl(u) { return 'url("' + String(u).replace(/"/g, '%22') + '")'; }

  function paint(url, instant) {
    if (url === shown) return;
    shown = url;
    var old = slow.querySelector('.bgfade');
    if (old) old.parentNode.removeChild(old);
    if (instant) { slow.style.backgroundImage = cssUrl(url); return; }
    var layer = document.createElement('div');
    layer.className = 'bgfade';
    layer.style.backgroundImage = cssUrl(url);
    slow.appendChild(layer);
    void layer.offsetWidth; // 先让浏览器认一下初始的透明状态，再加类名才会淡
    layer.classList.add('on');
    setTimeout(function () {
      slow.style.backgroundImage = cssUrl(url);
      if (layer.parentNode) layer.parentNode.removeChild(layer);
    }, 480);
  }

  // 把列表里当前选中的那张画上去；常驻活动页指定了图就临时画那张
  var scene = '';
  function apply(instant) {
    paint(scene || base().src, instant);
    syncDots();
  }

  function step(d) {
    var l = list(), i = -1;
    for (var k = 0; k < l.length; k++) if (l[k].id === st.cur) i = k;
    st.cur = l[(i + d + l.length) % l.length].id;
    save(); apply();
  }
  function restart() {
    clearInterval(timer); timer = 0;
    if (!st.carousel || list().length < 2) return;
    timer = setInterval(function () {
      // 人不在看、或者正在编辑（抽屉/弹窗开着）就先不换
      if (document.hidden || document.querySelector('.drawer.on,.mask.on')) return;
      step(1);
    }, st.sec * 1000);
  }

  // 顶栏右侧：上一张 / 下一张 / 圆点
  var sw = document.createElement('div');
  sw.className = 'bgsw'; sw.hidden = true;
  sw.innerHTML = '<button class="bg-ar prev" data-bgd="-1" aria-label="上一张背景"><i></i></button><span class="bg-dots"></span><button class="bg-ar next" data-bgd="1" aria-label="下一张背景"><i></i></button>';
  var holder = document.querySelector('.tb-right') || app;
  holder.insertBefore(sw, holder.firstChild);
  // 图多了圆点也只留五个：当前这张在窗口里排第几就亮第几个
  function syncDots() {
    var l = list(), n = l.length, cur = base().id, i = 0;
    sw.hidden = n < 2;
    for (var k = 0; k < n; k++) if (l[k].id === cur) i = k;
    var start = Math.max(0, Math.min(i - 2, n - 5));
    var dots = sw.querySelector('.bg-dots');
    var html = l.slice(start, start + 5).map(function (x, k) {
      return '<i class="bg-dot' + (start + k === i ? ' on' : '') + '" data-dot="' + x.id + '"></i>';
    }).join('');
    if (dots.innerHTML !== html) dots.innerHTML = html;
  }
  sw.addEventListener('click', function (e) {
    var a = e.target.closest('.bg-ar'), d = e.target.closest('.bg-dot');
    if (!a && !d) return;
    scene = '';
    if (a) step(+a.getAttribute('data-bgd'));
    else { st.cur = d.getAttribute('data-dot'); save(); apply(); }
    restart();
  });

  // 主进程给回自动存下来的图
  function setAuto(items) {
    st.auto = (items || []).filter(function (x) { return x && x.id && x.src; }).map(function (x) {
      return { id: x.id, name: x.name || '新图', src: x.src, auto: true };
    });
    if (!list().some(function (x) { return x.id === st.cur; })) st.cur = BUILTIN[0].id;
    save(); apply(); restart();
  }
  // 向主进程要一遍：先把本机存着的摆上，再去库街区看有没有新出的；自带壁纸里的角色名一起报上去
  function loadAuto() {
    var have = BUILTIN.map(function (x) { return x.name; });
    return LIVE.wallpaperRefresh(have).then(function (r) {
      setAuto(r.items);
      if (r.added.length) toast('背景新加了 ' + r.added.length + ' 张' + (r.added.length <= 4 ? '：' + r.added.join('、') : '，设置里可以挑'));
      if (S.view === 'set') renderSet();
    });
  }

  // 设置页「背景」面板调用的
  window.BG = {
    state: st,
    list: list,
    cur: base,
    scene: function (src) { scene = src || ''; apply(); },
    pick: function (id) { st.cur = id; save(); apply(); restart(); },
    carousel: function (on) { st.carousel = !!on; save(); restart(); },
    sec: function (s) { st.sec = SECS.indexOf(s) >= 0 ? s : 30; save(); restart(); },
    add: function (name, src) {
      var it = { id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: name, src: src, custom: true };
      st.custom.push(it);
      if (!save()) { st.custom.pop(); return false; }
      st.cur = it.id; save(); apply(); restart();
      return true;
    },
    del: function (id) {
      st.custom = st.custom.filter(function (x) { return x.id !== id; });
      st.auto = st.auto.filter(function (x) { return x.id !== id; });
      if (st.cur === id) st.cur = BUILTIN[0].id;
      save(); apply(); restart();
    }
  };

  apply(true);
  restart();
  // 背景面板要等这份脚本把 BG 准备好才能画
  if (window.renderSet) window.renderSet();
  // 启动时把本机已经存着的图摆上，再去库街区看看有没有新出的
  loadAuto().catch(function () {});
})();

/* 左栏自己滚：滚到头或没滚到底的那一头淡掉 */
(function () {
  var rail = document.querySelector('.rail');
  if (!rail) return;
  function sync() {
    var atTop = rail.scrollTop <= 2;
    var atEnd = rail.scrollTop + rail.clientHeight >= rail.scrollHeight - 2;
    if (atTop) rail.removeAttribute('data-top'); else rail.setAttribute('data-top', '');
    if (atEnd) rail.removeAttribute('data-bot'); else rail.setAttribute('data-bot', '');
  }
  rail.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('resize', sync);
  sync();
})();
