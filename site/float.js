(async () => {
  let POSTS = [];
  try { POSTS = (await (await fetch("/api/posts")).json()).posts ?? []; } catch (e) { console.error("读取帖子失败", e); }

  // 标语背面的统计。服务器最多给 2000 条，超过后要改由服务器来数
  if (POSTS.length) {
    const set = (id, x) => { document.getElementById(id).textContent = x; };
    const d = new Date(Math.max(...POSTS.map(p => new Date(p.recordedAt))));
    set("total", POSTS.length);
    set("people", new Set(POSTS.map(p => p.handle.toLowerCase())).size);
    set("latest", [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, "0")).join("-"));
    document.getElementById("motto").disabled = document.getElementById("sum").disabled = false;
  }

  const rand = (a, b) => a + Math.random() * (b - a);
  // 头像每 50 个一批，用到时才取。从最早收录的开始分批，来了新帖子，旧的几批不变，浏览器存着的还能用
  const BATCH = 50, batches = [];
  const ids = POSTS.map(p => p.id).reverse(), order = new Map(ids.map((id, i) => [id, i]));
  async function avatarOf(p) {
    const id = p.url.split("/").pop(), b = Math.floor(order.get(id) / BATCH);
    batches[b] ??= fetch("/api/avatars?ids=" + ids.slice(b * BATCH, (b + 1) * BATCH)).then(r => r.ok ? r.json() : {}).catch(() => ({}));
    return (await batches[b])[id];
  }
  function card(p) {
    const n = makeCard({ ...p, avatar: p.avatar && avatarOf(p) });
    if (seen.has(p.id)) n.classList.add("seen");
    return n;
  }

  // 点击过的帖子记在访问者自己的浏览器里，刷新后红点还在
  const KEY = "seen-posts";
  let seen = new Set();
  try { seen = new Set(JSON.parse(localStorage.getItem(KEY)) || []); } catch {}
  function mark(p, node) {
    node.classList.add("seen");
    seen.add(p.id);
    if (DEMO) return;
    try { localStorage.setItem(KEY, JSON.stringify([...seen])); } catch {}
  }
  function openPost(p) {
    if (/^https:\/\//.test(p.url || "")) window.open(p.url, "_blank", "noopener");
  }

  // 网址末尾加 #demo 时，用现有帖子重复填满屏幕，只用来预览效果
  const DEMO = location.hash === "#demo";
  const posts = DEMO && POSTS.length
    ? Array.from({ length: 600 }, (_, i) => ({ ...POSTS[i % POSTS.length], id: "demo" + i }))
    : POSTS.map(p => ({ ...p, id: p.url }));

  // ---- 搜索：正文、用户名、@账号，或帖子链接 ----
  const plain = s => s.normalize("NFKC").toLowerCase();
  function matches(text) {
    const id = text.match(/status\/(\d+)/)?.[1], words = plain(text).split(/\s+/).filter(Boolean);
    return p => id ? p.url.endsWith("/" + id) : words.every(w => (p.hay ??= plain([p.name, p.handle, p.text].join("\n"))).includes(w));
  }

  // 搜索框和统计看板的条件合在一起，都满足才算；没有条件时是 null
  const want = { text: "", filter: null };
  const wanted = () => {
    const hit = want.text ? matches(want.text) : null, { filter } = want;
    return hit && filter ? p => hit(p) && filter(p) : hit ?? filter;
  };
  // 菜单和看板靠这个消息更新条数
  const tell = n => dispatchEvent(new CustomEvent("postsfound", { detail: { n, text: want.text, filtered: !!want.filter } }));

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.body.classList.add("still");
    for (const p of posts) {
      const n = card(p);
      n.addEventListener("click", () => mark(p, n));
      n.addEventListener("dblclick", () => openPost(p));
      document.body.append(n);
      p.node = n;
    }
    const apply = () => {
      const hit = wanted();
      tell(posts.filter(p => !(p.node.hidden = !!hit && !hit(p))).length);
    };
    window.searchPosts = text => { want.text = text.trim(); apply(); };
    window.scene = {
      posts, matches: p => matches(want.text)(p),
      filter(f) { want.filter = f; apply(); },
      open(p) { mark(p, p.node); p.node.scrollIntoView({ block: "center" }); },
      aside(px) { document.body.style.paddingRight = px ? px + 24 + "px" : ""; },
      pause() {}, held: () => false
    };
    return;
  }

  const DEPTH = 1400;   // 视距
  const FAINT = .3, CLEAR = .86;       // 最远、最近时的不透明度

  const waiting = [...posts].sort(() => Math.random() - .5);
  const cards = [];

  // ---- 空间的大小。人站在空间的边上往里看，能看到整体；人到旋转中心的距离算 1 ----
  const ROOM = innerWidth < 700 ? 150 : 280;               // 空间里最多几条，再多就轮流替换
  const full = Math.max(0, Math.min(1, Math.log(Math.max(1, posts.length) / 14) / Math.log(ROOM / 14)));
  const RADIUS = 0.8;                  // 左右和前后的半径；大于 1 时，人就站到帖子中间去了
  const HALF = .42 + .08 * full;       // 上下的一半
  const PIVOT = .35 - .17 * full;      // 在旋转中心时的大小；帖子越多越小
  const SHRINK = 1.3 + .9 * full;      // 越大，远近的大小差别越强烈，显得越深；1 是真实透视
  const ROAM = .07;                    // 自己飘动的范围
  const SPREAD = Math.min(1, posts.length / 8);   // 帖子不到 8 条时往中心收，免得都在画面外，页面看着是空的
  // 离中心 .3 到 .56 的一圈，转起来正好在屏幕边缘附近折返，像撞墙弹回，所以不放帖子
  const CORE = .3, RING = .56, CORE_SHARE = .1;
  // 迎面而来的帖子，放大到原始大小的六成时开始淡出，到原始大小时完全消失，不挡住后面
  const FADE = (PIVOT / .6) ** (1 / SHRINK), CLOSE = PIVOT ** (1 / SHRINK);

  // 两个不同步的正弦相加：在 -1 到 1 之间漫游，几乎不重复
  function wander(slow, fast) {
    const a = rand(slow, fast), b = rand(slow, fast) * 1.7, p = rand(0, 6.3), q = rand(0, 6.3);
    // 外层再取一次正弦，让位置更多地散到边缘，不挤在中间
    return t => Math.sin(Math.PI / 2 * (.62 * Math.sin(a * t + p) + .38 * Math.sin(b * t + q)));
  }

  // ---- 整个空间的转动：左右可以一直转，上下有限度 ----
  const PER_PIXEL = .0042;   // 拖动一个像素转多少（弧度）
  const WEIGHT = .08;        // 跟手的迟滞秒数，越大越沉
  const GLIDE = 1.3;         // 松手后滑行的秒数，越大滑得越远
  const IDLE = .012;         // 没人动时极慢地转
  const TILT = 1.05;         // 上下最多转多少（约 60 度）
  const LEAN = 2.2;
  const space = { yaw: 0, lean: 0, toYaw: 0, toLean: 0, vYaw: 0, vLean: 0, pitch: 0, step: 0, tip: 0 };
  let drag = null;           // 按下左键之后的状态；moved 表示已经算拖动，不算点击

  function turnSpace(dt) {
    const { yaw, lean, pitch } = space;
    if (drag?.moved) {
      const f = 1 - Math.exp(-dt / WEIGHT);
      space.yaw += (space.toYaw - yaw) * f;
      space.lean += (space.toLean - lean) * f;
      if (dt > 0) {
        space.vYaw = Math.max(-6, Math.min(6, (space.yaw - yaw) / dt));
        space.vLean = Math.max(-3, Math.min(3, (space.lean - lean) / dt));
      }
    } else {
      space.yaw += (space.vYaw + (held ? 0 : IDLE)) * dt;
      space.lean += space.vLean * dt;
      const f = Math.exp(-dt / GLIDE);
      space.vYaw *= f;
      space.vLean *= f;
    }
    space.lean = Math.max(-LEAN, Math.min(LEAN, space.lean));
    space.pitch = TILT * Math.tanh(space.lean / TILT);      // 越接近限度越重
    space.step = space.yaw - yaw;
    space.tip = space.pitch - pitch;
  }

  // 四元数 [x, y, z, w]，表示朝向
  const mul = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const spin = (axis, a) => { const q = [0, 0, 0, Math.cos(a / 2)]; q[axis] = Math.sin(a / 2); return q; };
  // 只转一部分：part 为 0 时正对前方
  function partly(q, part) {
    if (q[3] < 0) q = q.map(v => -v);
    const h = Math.acos(Math.min(1, q[3])), s = Math.sin(h);
    if (s < 1e-4) return [0, 0, 0, 1];
    const m = Math.sin(h * part) / s;
    return [q[0] * m, q[1] * m, q[2] * m, Math.cos(h * part)];
  }
  // 三个轴转过之后的方向：右、下、正面
  const axes = ([x, y, z, w]) => [
    [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)],
    [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)],
    [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]];

  // 帖子两面都印着内容：侧面对着人的那一刻换面，所以转到背后也能读，不会是反字
  const BACK_X = [1, 0, 0, 0], BACK_Y = [0, 1, 0, 0], BACK_Z = [0, 0, 1, 0];
  function facing(c) {
    const [fx, fy] = flipAngles(c);
    const own = mul(mul(spin(0, c.tip + c.rx(c.t) * .45 + fx), spin(1, c.turn + c.ry(c.t) * .5 + fy)), spin(2, c.rz(c.t) * .3 + c.roll));
    let q = mul(own, c.side);
    const [, down, front] = axes(q);
    if (c.k > 0) return q;
    if (front[2] < 0) {
      c.side = mul(c.side, down[1] < 0 ? BACK_X : BACK_Y);
      q = mul(own, c.side);
    } else if (down[1] < 0 && !c.flip && !c.roll) {
      c.side = mul(BACK_Z, c.side);      // 头朝下了，慢慢转正
      c.roll = Math.PI;
    }
    return q;
  }

  // 每条帖子在空间里有自己的位置，彼此均匀错开，只在附近飘
  let placed = Math.floor(rand(0, 1000));
  function home() {
    placed++;
    const [u, v, w] = [.8191725, .6710436, .5497005].map(n => placed * n % 1);
    const r = u < CORE_SHARE ? CORE * Math.sqrt(u / CORE_SHARE)
      : Math.sqrt(RING ** 2 + (RADIUS ** 2 - RING ** 2) * (u - CORE_SHARE) / (1 - CORE_SHARE));
    const a = v * Math.PI * 2;
    return [r * Math.cos(a), (w * 2 - 1) * HALF, r * Math.sin(a)].map(v => v * SPREAD);
  }

  // 右边 side 像素被统计看板占着，空间的中心移到剩下部分的正中
  let side = 0, toSide = 0;

  // 搜到的帖子在旋转中心附近围成一圈，怎么转都留在画面里；其余的退远变淡
  const FRONT = 24;          // 这一圈最多几条，再多的留在原位
  const GATHER = .7;         // 飘过来、飘回去的秒数
  let found = null;          // 正在搜索时，是判断一条帖子算不算搜到的函数
  window.searchPosts = text => { want.text = text.trim(); apply(); };
  function apply() {
    const hit = wanted();
    found = hit;
    held = null;
    for (const c of cards) { c.slot = null; c.hit = !!hit?.(c.post); }
    if (!hit) return tell(posts.length);
    const front = cards.filter(c => c.hit).sort((a, b) => b.m - a.m).slice(0, FRONT);
    // 搜到但还没轮到出场的，提前放进来
    for (let i = 0; i < waiting.length && front.length < FRONT;) {
      if (hit(waiting[i])) front.push(add(i)); else i++;
    }
    const wide = innerWidth - toSide, upright = innerHeight > wide;      // 竖屏左右窄，改为上下错开
    const n = front.length, lens = Math.max(innerWidth, innerHeight) * .85;
    const big = Math.min(.55, .62 / n ** .3);
    const r = n < 2 ? 0 : Math.min(CORE, (wide / 2 - Math.min(586, innerWidth * .88) * big / 2) / lens * (upright ? .6 : 1));
    const tall = Math.min(1, (n - 1) / (upright ? 4 : 8)) * Math.min(upright ? .3 : .22, (innerHeight / 2 - 110) / lens);
    front.forEach((c, i) => {
      const a = i * (n < 6 ? Math.PI * 2 / n : 2.39996);
      c.hit = true;
      c.leaving = false;
      c.slot = [r * Math.cos(a), ((i + .5) / n * 2 - 1) * tall, r * Math.sin(a), big];
      if (!c.m) c.ring = [...c.slot];
    });
    tell(posts.filter(hit).length);
  }
  function gather(c, dt) {
    const toward = (v, on) => on ? Math.min(1, v + dt / GATHER) : Math.max(0, v - dt / GATHER);
    c.m = toward(c.m, c.slot);
    c.dim = toward(c.dim, found && !c.hit);
    // 改了搜索内容时，从一圈里的旧位置滑到新位置
    if (c.slot) c.ring = c.ring.map((v, i) => v + (c.slot[i] - v) * (1 - Math.exp(-dt * 5)));
  }

  // 画得多细：1 是原始大小，远处用 1/2、1/4、1/8
  function refine(c, size) {
    let f = c.fine;
    while (f < 1 && size > f) f *= 2;
    while (f > .125 && size < f * .4) f /= 2;
    const { seenW: w, seenH: h } = c;
    if (f !== c.fine) c.node.style.setProperty("--fine", c.fine = f);
    else if (w === c.w && h === c.h) return;
    c.w = w; c.h = h;
    c.node.style.width = w * f + "px";
    c.node.style.height = h * f + "px";
  }

  function add(i = 0) {
    const [post] = waiting.splice(i, 1), node = card(post);
    node.style.opacity = 0;
    document.body.append(node);
    const c = { post, node, sheet: node.querySelector(".sheet"), k: 0, t: 0, home: home(), shown: true, fine: 1, w: 0, h: 0, life: rand(40, 90), leaving: false, gone: 0,
      hit: !!found?.(post), slot: null, ring: null, m: 0, dim: 0,
      x: wander(.05, .13), y: wander(.05, .13), z: wander(.05, .12),
      rx: wander(.1, .25), ry: wander(.1, .25), rz: wander(.08, .2),
      flip: null, nextFlip: rand(2, 16),
      turn: 0, tip: 0, settle: rand(1.1, 2), roll: 0, side: [0, 0, 0, 1] };
    cards.push(c);
    return c;
  }

  // ---- 点击后飞到中央 ----
  const FLY_IN = .2;     // 飞到中央的秒数
  const FLY_OUT = .8;    // 放开后飞回的秒数
  const WAIT = 5;        // 到达后鼠标一直没移上来，几秒后自动放开
  const mouse = { x: -1, y: -1 };
  let held = null;

  function hold(c, touch) {
    held = c;
    c.touch = touch;
    c.entered = false;
    c.waited = 0;
    c.lastClick = -1e9;
    if (c.leaving) { c.leaving = false; c.life = c.t + 20; }
    mark(c.post, c.node);
  }
  function watchMouse(c, dt) {
    if (c.k < 1 || c.touch) return;
    const r = c.node.getBoundingClientRect();
    const inside = mouse.x >= r.left && mouse.x <= r.right && mouse.y >= r.top && mouse.y <= r.bottom;
    if (inside) c.entered = true;
    else if (c.entered || (c.waited += dt) > WAIT) held = null;
  }

  const cardAt = e => cards.find(c => c.node.contains(e.target));
  addEventListener("pointermove", e => {
    mouse.x = e.clientX; mouse.y = e.clientY;
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      drag.moved = true;
      held = null;
      space.toYaw = space.yaw;
      space.toLean = space.lean;
      document.body.classList.add("turning");
      try { document.documentElement.setPointerCapture(e.pointerId); } catch {}   // 拖到窗口外也跟得上
    }
    space.toYaw += (e.clientX - drag.x) * PER_PIXEL;
    space.toLean = Math.max(-LEAN, Math.min(LEAN, space.toLean - (e.clientY - drag.y) * PER_PIXEL));
    drag.x = e.clientX; drag.y = e.clientY;
  });
  document.documentElement.addEventListener("pointerleave", () => { mouse.x = mouse.y = -1; });
  addEventListener("pointerdown", e => {
    if (e.button !== 0 || !e.isPrimary || e.target.closest?.("dialog, .menu, .board")) return;
    mouse.x = e.clientX; mouse.y = e.clientY;
    const c = cardAt(e);
    if (c && c === held) return;       // 停在中央的帖子留给双击和滚动
    space.vYaw = space.vLean = 0;      // 按住就停下
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, card: c, moved: false };
  });
  // 没拖动就松开，才算点击
  function drop(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const { card: c, moved } = drag;
    drag = null;
    document.body.classList.remove("turning");
    if (moved || e.type === "pointercancel") return;
    if (c && cards.includes(c)) hold(c, e.pointerType !== "mouse"); else held = null;
  }
  addEventListener("pointerup", drop);
  addEventListener("pointercancel", drop);
  // 只有已经停在中央的帖子才响应双击，飞行途中的点击不算
  addEventListener("click", e => {
    const c = cardAt(e);
    if (!c || c !== held || c.k < 1) return;
    if (e.timeStamp - c.lastClick < 450) { c.lastClick = -1e9; openPost(c.post); }
    else c.lastClick = e.timeStamp;
  });
  addEventListener("keydown", e => { if (e.key === "Escape") held = null; });

  // 随机绕横轴或竖轴翻一整圈
  function flipAngles(c) {
    if (!c.flip && c.k === 0 && !c.slot && c.t > c.nextFlip) c.flip = { axis: Math.random() < .5 ? "x" : "y", dir: Math.random() < .5 ? -1 : 1, from: c.t, time: rand(5, 9) };
    if (!c.flip) return [0, 0];
    const k = (c.t - c.flip.from) / c.flip.time;
    if (k >= 1) { c.flip = null; c.nextFlip = c.t + rand(5, 20); return [0, 0]; }
    const a = c.flip.dir * Math.PI * 2 * (k * k * (3 - 2 * k));
    return c.flip.axis === "x" ? [a, 0] : [0, a];
  }

  function place(c) {
    // 位置跟着空间转，再按离人的距离投影到屏幕上；出了画面就让它出去
    const ease = v => v * v * (3 - 2 * v), m = ease(c.m), dim = ease(c.dim), roam = ROAM * (1 - .6 * m);
    const at = [c.x, c.y, c.z].map((go, i) => c.home[i] + (m ? (c.ring[i] - c.home[i]) * m : 0) + go(c.t) * roam);
    const [px, py, pz] = space.rows.map(m => m[0] * at[0] + m[1] * at[1] + m[2] * at[2]);
    const away = Math.max(CLOSE, 1 - pz + .7 * dim), lens = Math.max(innerWidth, innerHeight) * .85;
    const size = (PIVOT / away ** SHRINK) ** (1 - m) * (m ? c.ring[3] / away : 1) ** m;
    // k：0 是自由飘荡，1 是停在中央、正面朝前、原始大小
    const k = ease(c.k), free = 1 - k;
    const wide = innerWidth - side, cx = wide / 2 + px / away * lens * free, cy = innerHeight / 2 + py / away * lens * free;

    // 完全在画面外的不画，省下显卡
    const reach = Math.hypot(c.seenW, c.seenH) / 2 * Math.max(1, size) * 1.3 * (size < 1 ? size + (1 - size) * k : 1);
    const shown = c === held || (k > 0 || away > CLOSE)
      && cx > -reach && cx < innerWidth + reach && cy > -reach && cy < innerHeight + reach;
    if (shown !== c.shown) c.node.style.visibility = (c.shown = shown) ? "" : "hidden";
    if (!shown) return;

    const near = Math.max(0, Math.min(1, 1 - (away - FADE) / (1 + RADIUS - FADE)));
    const z = (DEPTH - DEPTH / size) * free;
    refine(c, size + (1 - size) * k);
    const { w, h, fine } = c;
    const [right, down, front] = axes(partly(facing(c), free));
    const fit = 1 + (Math.min(1, (wide - 20) / w, (innerHeight - 20) / h) - 1) * k;   // 停在中央时要能看全

    const close = Math.min(1, (away - CLOSE) / (FADE - CLOSE));
    const fade = Math.min(1, c.t / 2) * (close + (1 - close) * m) * (1 - c.gone);
    const seen = (FAINT + (CLEAR - FAINT) * near) * (1 - .8 * dim), clear = seen + (.96 - seen) * m;
    c.node.style.opacity = fade + (1 - fade) * k;   // 还在淡入淡出时被点中，也要完全显现
    c.sheet.style.opacity = clear + (1 - clear) * k;
    c.node.classList.toggle("held", c === held);
    c.node.style.zIndex = c === held ? 3000 : c.k > 0 ? 2000 : Math.round(1000 * (1 - away / (3 + RADIUS)) + 900 * m);
    c.node.style.transform = `translate(${cx - w * fine / 2}px, ${cy - h * fine / 2}px) scale(${fit}) perspective(${DEPTH}px) translateZ(${z}px) matrix3d(${[right, down, front].map(v => v.map(n => n.toFixed(5)).join() + ",0").join()},0,0,0,1) scale(${1 / fine})`;
  }

  let last = performance.now(), paused = false, asked = 0;
  function frame(now) {
    asked = 0;
    if (paused) return;
    const dt = Math.min(.05, Math.max(0, now - last) / 1000);
    last = now;
    side = Math.abs(toSide - side) < .5 ? toSide : side + (toSide - side) * (1 - Math.exp(-dt * 8));
    turnSpace(dt);
    const R = axes(mul(spin(0, space.pitch), spin(1, space.yaw)));
    space.rows = [0, 1, 2].map(i => R.map(v => v[i]));
    // 帖子多到空间里放不下时，轮流淡出、换上下一条
    while (waiting.length && cards.length < ROOM) add();
    // 先一起量完大小，再一起改位置，免得浏览器反复重新排版
    for (const c of cards) { c.seenW = c.sheet.offsetWidth; c.seenH = c.sheet.offsetHeight; }
    for (let i = cards.length - 1; i >= 0; i--) {
      const c = cards[i];
      gather(c, dt);
      if (c === held) {
        c.k = Math.min(1, c.k + dt / FLY_IN);
        place(c);
        watchMouse(c, dt);
        continue;                 // 停住时不计时，放开后从原来的位置接着飘
      }
      c.k = Math.max(0, c.k - dt / FLY_OUT);
      c.t += dt;
      if (c.k > 0) { if (c.flip) c.flip.from += dt; }      // 飞回途中不翻面
      else {
        // 先随空间一起转，再慢慢转回来（turn 是左右，tip 是上下），以离得近的一面朝向看的人
        c.turn += space.step - Math.sin(2 * c.turn) / 2 * c.settle * dt;
        c.tip += space.tip - Math.sin(2 * c.tip) / 2 * c.settle * dt;
        c.roll = c.roll < .002 ? 0 : c.roll * Math.exp(-dt * 2);
      }
      if (!found && !c.leaving && waiting.length && c.t > c.life) c.leaving = true;
      c.gone = Math.max(0, c.gone + (c.leaving ? dt : -dt) / 2);
      if (c.gone >= 1) {
        c.node.remove();
        cards.splice(i, 1);
        waiting.push(c.post);
        continue;
      }
      place(c);
    }
    asked = requestAnimationFrame(frame);
  }
  asked = requestAnimationFrame(frame);

  // 给统计看板用
  window.scene = {
    posts, matches: p => matches(want.text)(p),
    filter(f) { want.filter = f; apply(); },
    // 让一条帖子飞到中央，停到有人点别处为止
    open(p) {
      const i = waiting.indexOf(p), c = i < 0 ? cards.find(c => c.post === p) : add(i);
      if (c) hold(c, true);
    },
    aside(px) {
      if (px === toSide) return;
      toSide = px;
      if (found) apply();
    },
    pause(on) {
      paused = on;
      if (!on && !asked) { last = performance.now(); asked = requestAnimationFrame(frame); }
    },
    held: () => !!held
  };
})();
