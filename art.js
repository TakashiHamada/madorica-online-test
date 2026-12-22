// 小さい絵は16ドット、デスクトップなどの大きい絵は32ドット（タスケーテだけ34ドット）。どれも等倍で表示する。
// 同じ図柄の大小がある場合、data-large で大きい方を選ぶ。
const icon = (name, large = false) => `<i aria-hidden="true" data-icon="${name}"${large ? ' data-large' : ''}></i>`;
function drawIcons(root) {
  root.querySelectorAll('[data-icon]').forEach(drawIcon);
}
function drawIcon(element) {
  const canvas = create('canvas');
  iconArt.draw(canvas, element.dataset.icon, element.hasAttribute('data-large'), element.dataset.level);
  element.style.setProperty('--icon-cells', canvas.width);
  element.replaceChildren(canvas);
}

const iconArt = (() => {
  // Windows 95風の共通16色。左上の光は白、右下の影は同系の暗色と黒。
  const black = '#000000', gray = '#808080', silver = '#c0c0c0', white = '#ffffff';
  const navy = '#000080', blue = '#0000ff', teal = '#008080', cyan = '#00ffff';
  const maroon = '#800000', red = '#ff0000', olive = '#808000', yellow = '#ffff00';
  const purple = '#800080', magenta = '#ff00ff', green = '#008000', lime = '#00ff00';
  let context;
  function rect(x, y, width, height, color) {
    context.fillStyle = color;
    context.fillRect(x, y, width, height);
  }
  // 座標は両端を含む。線と斜面も整数のマスにだけ色を置く。
  function line(x, y, endX, endY, color) {
    const count = Math.max(Math.abs(endX - x), Math.abs(endY - y)) || 1;
    for (let i = 0; i <= count; i++) {
      rect(Math.round(x + (endX-x)*i/count), Math.round(y + (endY-y)*i/count), 1, 1, color);
    }
  }
  function poly(points, color) {
    const rows = points.map(([, y]) => y);
    for (let y = Math.min(...rows); y < Math.max(...rows); y++) {
      const middle = y + .5;
      const crossings = [];
      points.forEach(([x1, y1], i) => {
        const [x2, y2] = points[(i+1) % points.length];
        if ((y1 <= middle && y2 > middle) || (y2 <= middle && y1 > middle)) {
          crossings.push(x1 + (middle - y1) * (x2 - x1) / (y2 - y1));
        }
      });
      crossings.sort((a, b) => a - b);
      for (let i = 0; i + 1 < crossings.length; i += 2) {
        const left = Math.round(crossings[i]), right = Math.round(crossings[i+1]);
        rect(left, y, right - left, 1, color);
      }
    }
  }
  function disk(x, y, radius, color) {
    for (let row = -radius; row <= radius; row++) {
      const half = Math.floor(Math.sqrt((radius+.3)**2 - row*row));
      rect(x-half, y+row, half*2+1, 1, color);
    }
  }
  function bevel(x, y, w, h, face = silver, light = white, shade = gray) {
    rect(x,y,w,h,black);
    rect(x+1,y+1,w-2,h-2,shade);
    rect(x+1,y+1,w-3,h-3,light);
    rect(x+2,y+2,w-4,h-4,face);
  }
  function sparkle(x, y, color) {
    rect(x-2,y,5,1,color); rect(x,y-2,1,5,color); rect(x,y,1,1,white);
  }

  // ブラウザは立体枠のウィンドウに地球を重ねる。大きい絵にはスクロールバーと経緯線を描く。
  function browser(large) {
    if (large) {
      bevel(0,2,28,23);
      rect(2,4,24,4,navy); rect(3,5,3,2,white); rect(21,5,4,2,silver);
      rect(2,9,24,14,gray); rect(3,10,19,12,white);
      rect(23,10,3,12,silver); rect(23,10,3,3,white);
      rect(5,12,12,2,green); rect(5,12,4,1,lime); rect(5,16,9,1,gray); rect(5,19,7,1,gray);
      disk(21,21,10,black); disk(21,21,9,navy); disk(20,20,8,blue);
      disk(19,19,6,teal);
      for (const sign of [-1,1]) {
        const x = 21 + sign*4;
        line(21,12,x,17,cyan); line(x,17,x,25,cyan); line(x,25,21,30,cyan);
        line(14,21+sign*5,28,21+sign*5,cyan);
      }
      rect(12,21,19,1,cyan); rect(21,12,1,19,cyan);
      line(14,17,17,14,white); rect(14,18,1,2,white);
    } else {
      bevel(0,1,14,12);
      rect(1,2,11,2,navy); rect(2,5,9,6,white); rect(3,6,4,1,teal);
      disk(11,10,4,black); disk(11,10,3,blue);
      rect(8,10,7,1,cyan); rect(11,7,1,7,cyan); rect(9,8,2,1,white);
    }
  }
  // 二枚の吹き出し。裏は青緑、手前は白。
  function chat(large) {
    if (large) {
      bevel(0,2,24,16,cyan,white,teal);
      poly([[4,17],[12,17],[4,24]],black); poly([[5,15],[11,15],[5,21]],cyan);
      rect(4,6,15,1,navy); rect(4,9,9,1,navy);
      bevel(8,12,24,14,white,white,silver);
      poly([[20,25],[28,25],[28,32]],black); poly([[21,23],[27,23],[27,29]],white);
      for (const x of [13,19,25]) rect(x,18,3,3,navy);
    } else {
      bevel(0,1,12,9,cyan,white,teal);
      poly([[2,9],[6,9],[2,13]],black); rect(2,4,6,1,navy);
      rect(5,6,11,7,black); rect(6,7,9,5,white);
      poly([[10,12],[14,12],[14,16]],black); rect(12,12,1,1,white);
      for (const x of [8,10,12]) rect(x,9,1,1,navy);
    }
  }
  function house(large) {
    if (large) {
      bevel(4,13,24,17,white,white,gray);
      rect(21,3,5,10,black); rect(22,4,3,8,maroon); rect(22,4,1,6,red);
      poly([[0,15],[15,1],[17,1],[32,15],[29,18],[16,7],[3,18]],black);
      poly([[1,15],[16,2],[31,15],[29,16],[16,5],[3,16]],red);
      line(3,14,15,3,white); line(16,4,29,15,maroon);
      poly([[6,17],[16,8],[26,17]],white);
      bevel(13,17,8,13,maroon,red,black); rect(18,23,1,2,yellow);
      rect(6,18,6,7,black); rect(7,19,4,5,cyan); rect(7,19,1,5,white);
    } else {
      rect(2,7,12,8,black); rect(3,8,10,6,white); rect(12,8,1,6,silver);
      rect(11,2,2,4,maroon);
      poly([[0,7],[7,1],[9,1],[16,7],[15,9],[8,4],[1,9]],black);
      line(1,7,8,2,red); line(8,2,14,7,red);
      poly([[3,8],[8,4],[13,8]],white);
      rect(8,9,4,6,maroon); rect(9,10,2,4,red); rect(4,9,3,3,navy); rect(4,9,2,2,cyan);
    }
  }
  function sheet(exam) {
    poly([[2,0],[10,0],[14,4],[14,16],[2,16]],black);
    poly([[3,1],[10,1],[13,4],[13,15],[3,15]],white);
    rect(9,1,1,4,black); rect(10,4,3,1,black); rect(10,3,2,1,silver);
    rect(4,3,4,1,navy); rect(4,6,8,1,gray); rect(4,8,6,1,gray);
    if (exam) {
      for (let i=0;i<2;i++) { line(6,11+i,8,13+i,green); line(8,13+i,15,6+i,green); }
    } else { rect(4,10,8,1,gray); rect(4,12,5,1,gray); }
  }
  function hat(large) {
    if (large) {
      poly([[4,24],[12,5],[19,1],[27,6],[18,6],[26,23],[32,25],[30,29],[6,30],[0,27]],black);
      poly([[5,24],[13,6],[19,2],[24,5],[17,5],[24,24]],navy);
      poly([[7,21],[13,6],[16,5],[13,21]],blue);
      poly([[1,26],[9,23],[23,23],[31,26],[29,28],[7,29]],purple);
      rect(7,21,17,3,olive); rect(8,21,14,2,yellow);
      bevel(14,20,6,5,black,yellow,olive); sparkle(15,13,yellow);
      line(3,26,12,25,magenta); rect(13,25,9,1,magenta);
    } else {
      poly([[2,12],[6,3],[10,1],[14,4],[9,4],[13,12],[16,13],[14,15],[1,15],[0,13]],black);
      poly([[3,12],[7,3],[9,3],[12,12]],navy);
      line(7,4,4,11,blue); rect(4,10,7,1,yellow); rect(2,13,12,1,purple); rect(7,6,1,2,white);
    }
  }
  function lock(large, open = false) {
    if (large) {
      const y = open ? 0 : 3;
      bevel(7,y,18,19,silver);
      context.clearRect(11,y+4,10,15);
      rect(11,y+3,10,1,black); rect(10,y+4,1,11,black); rect(21,y+4,1,11,black);
      if (open) context.clearRect(20,9,6,10);
      bevel(4,13,24,17,yellow,white,olive);
      rect(6,26,20,2,olive); disk(16,20,3,black); rect(15,21,3,5,black);
    } else {
      bevel(4,1,8,10,silver); context.clearRect(6,3,4,5);
      bevel(2,7,12,8,yellow,white,olive); rect(7,9,2,3,black); rect(8,12,1,1,black);
    }
  }
  function speaker(level) {
    poly([[0,5],[4,5],[9,1],[9,15],[4,11],[0,11]],black);
    poly([[1,6],[4,6],[8,3],[8,13],[4,10],[1,10]],yellow);
    rect(1,6,3,1,white); rect(1,9,4,1,olive); line(5,9,7,11,olive);
    if (level === 'muted') {
      disk(11,11,4,red); disk(11,11,3,white);
      line(8,13,13,8,red); line(9,14,14,9,red);
    } else if (level !== 'off') {
      line(10,6,11,7,black); line(11,8,10,9,black);
      if (level !== 'low') {
        line(12,4,14,6,black); rect(14,7,1,2,black); line(14,9,12,11,black);
      }
    }
  }
  function arrow(forward) {
    for (let row=0;row<11;row++) {
      const edge = Math.abs(row-5);
      const width = edge <= 1 ? 14-edge : 6-edge;
      rect(forward ? 15-edge-width : 1+edge, 2+row, width, 1, gray);
    }
  }

  const small = {
    browser: () => browser(false),
    chat: () => chat(false),
    house: () => house(false),
    hat: () => hat(false),
    lock: () => lock(false),
    exam: () => sheet(true),
    paper: () => sheet(false),
    speaker,
    back: () => arrow(false),
    forward: () => arrow(true),
    close() {
      for (let i=0;i<3;i++) { line(3+i,4,10+i,11,black); line(10+i,4,3+i,11,black); }
    },
    // 重なった2枚の紙。
    copy() {
      rect(1,0,9,12,black); rect(2,1,7,10,white);
      rect(3,3,5,1,gray); rect(3,5,2,1,gray); rect(3,7,2,1,gray);
      rect(6,4,9,12,black); rect(7,5,7,10,white);
      rect(8,7,5,1,navy); rect(8,9,5,1,navy); rect(8,11,3,1,navy);
    },
    wand() {
      poly([[0,13],[10,3],[13,6],[3,16],[0,16]],black);
      line(1,13,10,4,white); line(2,14,11,5,purple); line(6,8,7,9,yellow);
      poly([[11,0],[13,3],[16,4],[13,6],[11,10],[10,6],[6,4],[10,3]],black);
      rect(9,4,5,1,yellow); rect(11,2,1,5,yellow); rect(11,4,1,1,white);
      sparkle(3,3,blue); sparkle(12,12,magenta);
    },
    hint() {
      disk(7,7,7,black); disk(7,7,6,navy); disk(6,6,5,blue);
      rect(5,3,5,1,white); rect(4,4,2,2,white); rect(9,4,2,3,white);
      line(9,6,7,8,white); rect(7,8,2,2,white); rect(7,11,2,2,white);
    },
    plan() {
      rect(0,1,16,14,navy); rect(1,2,14,12,white);
      rect(2,3,12,10,blue); rect(7,3,1,10,white); rect(2,7,12,1,white);
      rect(4,7,2,1,cyan); rect(7,9,1,2,cyan); rect(11,7,2,1,cyan);
    },
    ghost() {
      poly([[1,15],[2,5],[5,1],[10,1],[13,4],[14,11],[16,13],[12,15],[9,13],[7,16],[4,13]],black);
      poly([[2,13],[3,5],[6,2],[10,2],[12,5],[13,11],[14,13],[12,14],[9,12],[7,14],[4,12]],silver);
      poly([[3,11],[3,5],[6,2],[9,2],[11,5],[10,10],[7,12],[5,10]],white);
      rect(5,5,1,3,navy); rect(8,5,1,3,navy); rect(6,9,2,1,black);
    },
    search() {
      poly([[7,10],[10,7],[16,13],[13,16]],black);
      line(10,9,14,13,maroon); line(9,10,13,14,red);
      disk(5,5,5,black); disk(5,5,4,silver); disk(5,5,3,teal); disk(5,5,2,cyan);
      line(3,5,5,3,white);
    }
  };

  const large = {
    browser: () => browser(true),
    chat: () => chat(true),
    house: () => house(true),
    hat: () => hat(true),
    lock: () => lock(true),
    'lock-open': () => lock(true, true),
    // カギアケール：金の鍵。輪の穴は背景を透かす。
    unlock() {
      disk(21,10,9,black); disk(21,10,8,olive); disk(20,9,7,yellow);
      disk(22,9,4,black); disk(22,9,3,olive); context.clearRect(20,7,5,5);
      poly([[1,25],[14,12],[20,17],[7,31],[1,31]],black);
      poly([[2,25],[15,12],[19,16],[6,30],[2,30]],olive);
      poly([[2,25],[15,12],[18,15],[5,28],[2,28]],yellow);
      line(3,25,14,14,white); line(15,7,18,4,white);
      for (const x of [7,12]) {
        const y = 32-x;
        poly([[x,y],[x+4,y-4],[x+9,y+1],[x+5,y+5]],black);
        poly([[x,y-1],[x+3,y-4],[x+7,y],[x+4,y+3]],yellow);
        line(x+4,y+3,x+7,y,olive);
      }
    },
    // トビダース：四隅に広がる青い矢印。
    expand() {
      bevel(6,6,20,20,white);
      rect(8,8,16,3,navy); rect(9,9,3,1,white);
      for (const right of [false,true]) for (const down of [false,true]) {
        function corner(points, color) {
          poly(points.map(([x,y]) => [right ? 32-x : x, down ? 32-y : y]), color);
        }
        corner([[1,1],[13,1],[9,5],[15,11],[11,15],[5,9],[1,13]],black);
        corner([[2,2],[10,2],[7,5],[13,11],[11,13],[5,7],[2,10]],blue);
        corner([[2,2],[10,2],[7,4],[4,4],[4,7],[2,10]],cyan);
        corner([[4,4],[6,4],[13,11],[12,12]],white);
      }
    },
    // タスケーテ：手を取り合うハート。人が描いた原画（34×30ドット）を、色も形もそのまま写す。
    rescue() {
      const colors = {k: '#0f080a', r: '#f9060a', d: '#a90204', w: '#fff9fa'};
      rescueHeart.forEach((row, y) => [...row].forEach((dot, x) => {
        if (colors[dot]) rect(x, y + 2, 1, 1, colors[dot]);
      }));
    }
  };
  // 1文字が1ドット。k：縁、r：赤、d：影、w：光、.：透明。
  const rescueHeart = [
    '.......kkkk............kkkk.......',
    '.....kkrrrrkk........kkrrrrkk.....',
    '....krrrrrrrrk.....kkrrrrrrrrk....',
    '...krrwwrrrrrrkk..kkrrrrrrrrrrk...',
    '..krrwwwrrrrrrrk..krrrrrrrrrrrrk..',
    '.krrwwrrrrrrrrddkkrrrrrrrrrrrrrdk.',
    '.krwwrrrrrrrrddkkrrrrrrrrrrrrrrdk.',
    'krrrrrrrrrrrddkkrrrrrrrrrrrrrrrddk',
    'krrrrrrrrrrddkkrrrrrkrrrrrrrrrrddk',
    'krrrrrrrrrddkkrrrrrkkkrrrrrrrrrddk',
    'krrrrrrrrrdkrrrrrkkrrkkrrrrrrrdddk',
    'kdrrrrrrrrdkrrrrkkrrrrkkrrrrrrdddk',
    'kkdrrrrrrrrkkrkkkrrrrrrkkrrrrdddkk',
    '.kddrrrrrrrrkkkrrrrkrrrrkkrrddddk.',
    '..kddrrrrrrrrrrrrrrkkrrrrkkddddk..',
    '..kdddkkkrrrrrrrrrrrkkrrrrkkdddk..',
    '...kddkrrkrrrrrrkkrrrkkrrrrkkdk...',
    '....kkrrrkkkrrrrrkkrrrkkrrrrkk....',
    '.....krrkkrrkrkrrrkkrrrkkrrdk.....',
    '.....krdkrrrkkkrrrrkkrrrkkddk.....',
    '......kkrrrdkrrkkrrrkrrrrkkk......',
    '.......krrdkkrrrkrrrrkrrrdk.......',
    '.......kddkkrrrdkkrrrrkkddk.......',
    '........kkkrrrdkrrkrrrdkkk........',
    '.........krrrdkrrrrkrrdk..........',
    '..........kddkrrrddkkdkk..........',
    '..........kkkkrrrdkrkkk...........',
    '.............krddkrkk.............',
    '..............kkkdkk..............',
    '................kkk...............'
  ];
  // 32ドットに収まらない原画の、一辺のドット数。縮めるとドットが崩れるため、枠の方を広げる。
  const wideArt = {rescue: 34};

  // サイズは原画から決める。非表示のタブや、まだ画面に置いていないメニューも同じ扱い。
  function draw(canvas, name, useLarge = false, level) {
    const big = useLarge || !small[name];
    canvas.width = canvas.height = big ? wideArt[name] ?? 32 : 16;
    context = canvas.getContext('2d');
    (big ? large : small)[name](level);
  }
  return {draw, names: [...new Set([...Object.keys(small), ...Object.keys(large)])]};
})();
