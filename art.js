// ドット絵のアイコン。HTML には icon('名前') を書いておき、画面に出したあとに drawIcons で絵を描き込む。
const icon = name => `<i aria-hidden="true" data-icon="${name}"></i>`;
function drawIcons(root) {
  root.querySelectorAll('[data-icon]').forEach(drawIcon);
}
function drawIcon(element) {
  const canvas = create('canvas', {width: 24, height: 24});
  element.replaceChildren(canvas);
  iconArt.draw(canvas, element.dataset.icon);
}

// アイコンの絵。24×24 の小さなキャンバスに整数のピクセルで描き、輪郭を残したまま CSS（image-rendering:pixelated）で拡大する。
// 絵を足すときは、下の drawings に名前と描き方を書く。
const iconArt = (() => {
  const ink = '#383342', cream = '#fff4d7', blue = '#a6cbe0', pink = '#f3a08b', gold = '#ffc85a';
  let context;  // いま描いているキャンバス

  // ---- 描く道具 ----
  function rect(x, y, width, height, color) {
    context.fillStyle = color;
    context.fillRect(x, y, width, height);
  }
  // 縁取りのある四角
  function box(x, y, width, height, color) {
    rect(x, y, width, height, ink);
    rect(x+1, y+1, width-2, height-2, color);
  }
  // 塗りつぶした多角形。輪郭がぼけないよう、1行ずつ整数の座標で塗る。
  function poly(points, color) {
    const ys = points.map(([, y]) => y);
    for (let y = Math.min(...ys); y < Math.max(...ys); y++) {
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

  // ---- 2つのアイコンで使う絵 ----
  // 角の折れた紙
  function sheet() {
    poly([[5,1],[16,1],[21,6],[21,23],[4,23],[4,1]], ink);
    poly([[6,3],[15,3],[19,7],[19,21],[6,21]], cream);
    rect(15,3,1,5,ink); rect(15,7,5,1,ink);
    rect(8,10,9,2,blue); rect(8,14,8,1,ink); rect(8,17,6,1,ink);
  }
  // 家の壁と屋根
  function cottage() {
    poly([[1,11],[11,1],[14,1],[24,11],[21,13],[21,23],[3,23],[3,13]], ink);
    poly([[5,12],[12,5],[19,12],[19,21],[5,21]], cream);
    poly([[1,11],[12,1],[23,11],[21,12],[12,5],[3,13]], pink);
  }

  const drawings = {
    // ---- OSとブラウザ ----
    house() {
      cottage();
      box(9,13,6,10,'#a6b9c2');
    },
    browser() {
      box(1,3,22,17,cream);
      rect(2,4,20,3,blue); rect(4,5,2,1,ink); rect(7,5,2,1,ink);
    },
    chat() {
      poly([[2,3],[18,3],[18,5],[21,5],[21,15],[18,15],[18,18],[10,18],[5,22],[5,17],[2,17]], ink);
      poly([[4,5],[17,5],[17,7],[19,7],[19,14],[16,14],[16,16],[9,16],[7,18],[7,15],[4,15]], '#a4cf95');
      for (const x of [6, 10, 14]) rect(x,9,2,2,ink);
    },
    lock() {
      box(7,3,10,12,cream);
      box(4,10,16,12,'#8f9c9a');
      rect(11,14,2,4,ink);
    },
    // ---- タブと募集職種 ----
    exam: sheet,
    paper: sheet,
    // 部屋が4つの間取り図
    plan() {
      rect(2,3,20,18,ink);
      rect(4,5,7,6,cream); rect(13,5,7,6,'#d9e5df'); rect(4,13,7,6,'#f4dfc8'); rect(13,13,7,6,cream);
      rect(11,7,2,2,cream); rect(7,11,2,2,cream); rect(16,11,2,2,cream); rect(11,15,2,2,cream);
    },
    // 魔法就職の、とんがり帽子
    hat() {
      poly([[12,1],[15,3],[19,17],[5,17]], ink);
      poly([[12,3],[14,4],[17,16],[7,16]], '#8c76b0');
      rect(7,13,11,2,'#f2c36b'); rect(11,8,2,2,'#f2c36b');
      poly([[1,17],[23,17],[22,21],[2,21]], ink);
      rect(3,18,18,2,'#8c76b0');
    },
    ghost() {
      const body = [[2,21],[3,17],[3,8],[5,4],[9,2],[15,2],[19,5],[20,10],[20,15],[23,18],[18,21],[15,20],[12,23],[8,20],[5,22]];
      poly(body, ink);
      poly(body.map(point => point.map(value => Math.round(12 + (value-12)*.84))), '#b3b5ea');
      poly([[5,18],[5,7],[9,4],[14,4],[17,7],[17,13],[13,18],[9,16]], '#f4f6ff');
      rect(7,9,2,4,ink); rect(12,9,2,4,ink); rect(9,14,3,1,ink);
    },
    search() {
      poly([[6,1],[14,1],[14,3],[18,5],[18,14],[15,16],[23,21],[20,24],[12,17],[6,17],[2,13],[2,5]], ink);
      poly([[7,3],[13,3],[16,6],[16,12],[13,15],[7,15],[4,12],[4,6]], blue);
      rect(6,6,2,5,'white'); rect(8,5,4,2,'white');
      poly([[15,16],[16,15],[21,20],[20,21]], pink);
    },
    // ---- 魔法（content.js の game.spells の id と同じ名前） ----
    // カギアケール：鍵
    unlock() {
      box(9,2,12,12,gold); box(12,5,6,6,ink);
      poly([[10,10],[14,14],[6,22],[2,22],[2,18]], ink);
      poly([[11,11],[13,13],[5,21],[3,21],[3,19]], gold);
      rect(7,18,3,3,gold); rect(10,15,3,3,gold); rect(10,3,10,1,cream);
    },
    // トビダース：四隅へ広がる矢印
    expand() {
      for (const right of [false, true]) for (const down of [false, true]) {
        const x = right ? 15 : 2, y = down ? 15 : 2;
        rect(x, down ? y+5 : y, 7, 2, cream);
        rect(right ? x+5 : x, y, 2, 7, cream);
        for (let n = 2; n <= 7; n++) rect(right ? 20-n : 2+n, down ? 20-n : 2+n, 2, 2, blue);
      }
    },
    // タスケール：ハート
    rescue() {
      poly([[2,7],[6,3],[9,3],[12,6],[15,3],[18,3],[22,7],[22,12],[12,22],[2,12]], ink);
      poly([[3,7],[6,4],[9,4],[12,7],[15,4],[18,4],[21,7],[21,12],[12,21],[3,12]], pink);
      rect(6,7,3,2,cream); rect(11,9,2,8,cream); rect(8,12,8,2,cream);
    },
    // カギアケールで開いた錠前。つるが持ち上がり、右側が抜けている。
    'lock-open'() {
      box(7,0,10,8,cream); box(7,6,3,5,cream);
      box(4,10,16,12,gold);
      rect(11,14,2,4,ink);
    },
    // ---- ヒント ----
    // 「？」の吹き出し
    hint() {
      box(2,2,20,17,'#a9d3ea');
      poly([[6,18],[12,18],[5,23]], ink);
      poly([[7,18],[11,18],[7,20]], '#a9d3ea');
      rect(9,5,6,2,ink); rect(7,7,2,2,ink); rect(15,7,2,3,ink); rect(13,10,3,2,ink); rect(11,11,3,2,ink); rect(11,15,2,2,ink);
    },
    // ヒントを話す案内役（顔のある家）
    helper() {
      cottage();
      rect(8,14,2,3,ink); rect(15,14,2,3,ink);
      rect(6,18,2,1,pink); rect(17,18,2,1,pink);
      rect(11,18,3,1,ink); rect(10,17,1,1,ink); rect(14,17,1,1,ink);
    }
  };

  // 知らない名前なら何も描かない。
  function draw(canvas, name) {
    context = canvas.getContext('2d');
    drawings[name]?.();
  }
  return {draw, names: Object.keys(drawings)};
})();
