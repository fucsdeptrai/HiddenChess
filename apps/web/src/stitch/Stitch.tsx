import { Avatar } from "../Avatar";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import framework from "./export.css?raw";
import { skins, type Profile } from "../Account";

export type Destination =
  | "home"
  | "leaderboard"
  | "play"
  | "online"
  | "collection"
  | "account"
  | "rules";
export type RoomIntent = {
  kind: "create" | "join" | "quick";
  minutes: 3 | 5 | 10;
  mode: "friendly" | "ranked";
  code: string;
};

const liveCSS = `
.hc-avatar{display:grid;place-items:center;overflow:hidden;font-size:36px}
.hc-avatar img{width:100%;height:100%;object-fit:cover}
body:not([data-hc-ready]){visibility:hidden}
@media(min-width:1024px){#desktop-preview-panel{display:flex!important}}
.hc-live .board{position:relative;display:grid;grid-template:repeat(8,minmax(0,1fr))/repeat(8,minmax(0,1fr));aspect-ratio:1;width:100%;overflow:hidden;touch-action:none;border-radius:8px}
.hc-live .square{position:relative;display:grid;place-items:center;padding:0;border:0;min-height:0;color:#172438}
.hc-live .square.light{background:#f2edde}.hc-live .square.dark{background:#7892b2}
.hc-live .square img{width:88%;height:88%;pointer-events:none}
.hc-live .square.last{box-shadow:inset 0 0 0 100px #f5d55d82}.hc-live .square.selected,.hc-live .square:focus-visible{outline:3px solid #582481;outline-offset:-3px}.hc-live .square.in-check{box-shadow:inset 0 0 0 4px #ac243c}
.hc-live .square.premove-from{outline:3px dashed #c997ff;outline-offset:-3px}.hc-live .square.premove-to{outline:4px solid #c997ff;outline-offset:-4px}.hc-live .square.dragging{outline:3px solid #f5d55d;outline-offset:-3px;box-shadow:inset 0 0 22px #ffdf70b3}
.hc-live .promotion-menu{position:absolute;z-index:30;width:12.5%;height:50%;display:grid;grid-template-rows:repeat(4,minmax(0,1fr));background:#f2edde;border-radius:5px;overflow:hidden;box-shadow:0 4px 15px #0009}
.hc-live .board .promotion-menu button{display:grid;place-items:center;min-height:0;padding:0;border:0;border-radius:0;background:transparent}
.hc-live .board .promotion-menu button:is(:hover,:focus-visible){background:#ddcd9e;outline:2px solid #582481;outline-offset:-2px}
.hc-live .promotion-menu img{width:94%;height:94%;min-height:0;object-fit:contain;pointer-events:none}
.hc-live .drag-piece{position:fixed;transform:translate(-50%,-50%);pointer-events:none;z-index:60;filter:drop-shadow(0 6px 12px #0009)}
.hc-live .hint{color:#656878;font-size:13px}
.hc-live .file,.hc-live .rank{position:absolute;font-size:11px;font-weight:700;pointer-events:none}.hc-live .rank{top:2px;left:3px}.hc-live .file{bottom:2px;right:3px}
.hc-live .target,.hc-live .capture{position:absolute;border-radius:50%;background:#23294175;width:24%;aspect-ratio:1;pointer-events:none}.hc-live .capture{width:88%;background:none;border:3px solid #3d235b}
.hc-live .square-note{min-height:20px;font-size:13px;color:#c2c4cd}
.hc-live .player,.hc-live .setup label,.hc-live .actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.hc-live .player,.hc-live .setup label{justify-content:space-between;min-height:50px}
.hc-live .player span,.hc-live .promotion button{display:inline-flex;align-items:center;gap:8px}
.hc-live .clock{display:inline-block;min-width:120px;padding:4px 12px;font-size:26px;font-weight:700;font-variant-numeric:tabular-nums;text-align:center;border-radius:6px;background:#25262c}.hc-live .clock.active{background:#c997ff;color:#19121f}
.hc-live :is(button:not(.square),select,input){border:1px solid #46464b;background:#2d2e35;color:#fafafc;border-radius:6px;min-height:44px;padding:7px 10px;max-width:100%}
.hc-live button.primary{background:#c997ff;color:#19121f;font-weight:700}.hc-live button:disabled{opacity:.45}
aside.hc-live{gap:0;align-self:center;color:#505054;background:white;border-radius:9px;box-shadow:0 2px 9px #0003;font-size:16px}
.hc-live .panel{display:flex;flex-direction:column;text-align:center}
.hc-live .panel p{margin:5px;font-size:14px}
.hc-live .panel .actions{justify-content:center;padding:6px}
.hc-live .panel button,.hc-live .record-nav button{background:#f5f5f5;color:#505054;border:none}
.hc-live .record-nav{display:grid;grid-template-columns:repeat(5,1fr);background:#f6f6f6;border-block:1px solid #ddd}
.hc-live .record-nav button{font-family:"DejaVu Sans",sans-serif;font-size:17px;border-radius:0;line-height:1}
.record-nav details{position:relative}
.record-nav summary{display:grid;place-items:center;height:44px;cursor:pointer;font-size:20px}
.record-nav summary::-webkit-details-marker{display:none}
.record-nav .actions{position:absolute;right:4px;top:100%;width:150px;z-index:5;background:white;box-shadow:0 3px 14px #0003;padding:6px;border-radius:8px}
.record-nav .actions button{width:100%;font:inherit}
.hc-live .history{margin:0;padding:0;max-height:180px;overflow:auto;list-style:none}
.hc-live .move-row{display:grid;grid-template-columns:16% repeat(2,minmax(0,1fr));align-items:center;font-variant-numeric:tabular-nums}
.hc-live .move-number{background:#f7f7f7;line-height:36px}
.hc-live .history .move-entry{display:flex;align-items:center;gap:2px;padding:4px 10px;min-height:36px;border-radius:0;background:white;white-space:nowrap}
.hc-live .move-symbol{font:19px "DejaVu Sans","Segoe UI Symbol",serif}
.hc-live .history [aria-current]{background:#d3e6fa;color:#202329;font-weight:700}
.hc-live .panel .move-empty{padding:30px 0;color:#777}
.hc-live .move-actions{display:flex;justify-content:center;border-top:1px solid #eee}
.hc-live .move-actions button{display:grid;place-items:center;width:19%;background:white;font-size:30px;line-height:1}
.hc-live .move-actions svg{width:23px;height:23px}
aside.hc-live button:not(:disabled):hover,.record-nav summary:hover{background:#e5ecf3}
.hc-live .finished .move-record{order:-1;border-bottom:1px solid #ddd}
.hc-live .finished .history{max-height:72px}
.hc-live .finished strong{display:block;font-size:20px;margin:8px}
.hc-live .finished .actions button{flex:1;min-height:54px}
.hc-live .finished .actions button:last-child{flex-basis:100%;background:white}
.hc-live .room-tools{order:1;display:flex;align-items:center;gap:4px;padding:0 8px;border-top:1px solid #eee;font-size:14px}
.hc-live .room-tools h2{flex:1;text-align:left;font-weight:500;margin:0 4px;overflow-wrap:anywhere}
.hc-live .room-tools button{background:white;padding:6px}
.hc-live .room-chat{order:2;padding:8px;border-top:1px solid #ddd;overflow-wrap:anywhere}
.hc-live .room-chat input{min-width:0;flex:1}
.hc-live .room-chat .history{text-align:left;padding:0 8px;max-height:120px}
.hc-live .room-chat .actions{gap:2px;padding:2px}
.hc-live .room-chat .actions button{min-height:44px;padding:5px}
.hc-live .player strong{overflow-wrap:anywhere}
.hc-live .error{color:#b12232}
@media(min-width:1024px){
.hc-seat{display:none}
aside.hc-live{background:transparent;box-shadow:none}
aside.hc-live>:is(.player,.panel,.error){background:white}
aside.hc-live .player{align-items:stretch;flex-direction:column;gap:0;background:transparent}
aside.hc-live .player:first-child{flex-direction:column-reverse}
aside.hc-live .player>span{background:white linear-gradient(#66a234,#66a234) left bottom no-repeat;padding:9px 12px;border-radius:0 0 8px 8px}
aside.hc-live .player:first-child>span{background-position:left top;border-radius:8px 8px 0 0}
aside.hc-live .player>.actions{color:white;font-size:12px;gap:5px}
aside.hc-live .clock{order:-1;font-size:36px;line-height:1.3;letter-spacing:2px;background:white;color:#505054;font-weight:500;border-radius:0 0 7px 7px}
aside.hc-live .player:first-child .clock{border-radius:7px 7px 0 0}
aside.hc-live .clock.active{background:#d2e6c4;color:#121912}
aside.hc-live .player button{font-size:0;padding:0;width:44px;margin-left:auto;order:2}
aside.hc-live .player button:after{content:"+";font-size:24px}
}
`;

const documents = {
  home: () =>
    import("../../../../stitch_vietnamese_chess_lobby_ui/home/code.html?raw"),
  game: () =>
    import("../../../../stitch_vietnamese_chess_lobby_ui/game/code.html?raw"),
  collection: () =>
    import("../../../../stitch_vietnamese_chess_lobby_ui/collection/code.html?raw"),
};
function prepare(kind: keyof typeof documents, source: string) {
  let html = source
    .replaceAll("<img ", '<img loading="lazy" ')
    .replaceAll('href="../game/Game.html"', 'href="#stitch-game"')
    .replaceAll('href="../home/Home.html"', 'href="#stitch-home"')
    .replaceAll(
      'href="../collection/Collection.html"',
      'href="#stitch-collection"',
    )
    .replace(/<script src="https:\/\/cdn\.tailwindcss\.com[^>]*><\/script>/, "")
    .replace(/<script id="tailwind-config">[\s\S]*?<\/script>/, "")
    .replace(
      /<link href="https:\/\/fonts\.googleapis\.com[^"]+" rel="stylesheet"/g,
      (link) => `${link} media="print" onload="this.media='all'"`,
    )
    .replace("</head>", `<style>${framework}\n${liveCSS}</style></head>`)
    .replace(
      "</body>",
      '<script>window.frameElement.dispatchEvent(new Event("hc-ready"))</script></body>',
    );
  if (kind === "home") {
    html = html.replace(
      /(<!-- Player Profile Card -->[^]*?)<img[^>]*>/,
      '$1<a href="#ho-so" class="hc-avatar w-16 h-16 rounded-full border-2 border-primary shrink-0" aria-label="Đổi ảnh đại diện" title="Đổi ảnh đại diện"></a>',
    );
    html = html.replace(
      /(<!-- Large Flat Chess Illustration[^]*?<img[^>]*?src=")[^"]+/,
      "$1/pieces/w-A.svg",
    );
  }
  if (kind === "game")
    html = html
      .replace(/<img\b[^>]*>/g, "")
      .replace(
        /<script>\s*\(function \(\) \{\s*var boardEl[\s\S]*?<\/script>/,
        "",
      );
  if (kind === "collection") {
    html = html.replace(
      /function drawSkinSvg[\s\S]*?(?=function renderGallery)/,
      `function pieceImage(asset, isWhite, sizeClass) {
        return '<img src="/pieces/' + (isWhite ? 'w-' : 'b-') + asset +
          '.svg" class="' + sizeClass + '" alt="" draggable="false">';
      }
      function drawSkinSvg(id, isWhite, sizeClass) {
        var index = skins.findIndex(function (skin) { return skin.id === id; });
        return pieceImage('ABCDEF'[index], isWhite, sizeClass || 'w-16 h-16');
      }
      function drawRegularPieceSvg(type, isWhite, sizeClass) {
        return pieceImage(type === 'king' ? 'K' : 'P', isWhite, sizeClass);
      }

      `,
    );
    html = html.replace(
      "var selectedId = 'shadow';",
      `var selectedId = 'joker';
      window.addEventListener('hc-profile', function (event) {
        var profile = event.detail || {};
        var ids = 'ABCDEF';
        var games = profile.games_count || 0;
        var targets = ${JSON.stringify(skins.map((skin) => skin.target))};
        skins.forEach(function (skin, index) {
          var target = targets[index];
          skin.unlocked = index === 0 || (profile.unlocked || []).includes(ids[index]);
          skin.equipped = (profile.skin_id || 'A') === ids[index];
          skin.progressPct = skin.unlocked ? 100 : Math.min(100,100*games/target);
          skin.progressText = skin.unlocked ? '' : games + ' / ' + target + ' ván';
          skin.stat = 'Ván hoàn tất';
          skin.requirement = skin.unlocked ? 'Đã mở khóa' : 'Hoàn tất ' + target + ' ván online hợp lệ';
        });
        var count = skins.filter(function (skin) { return skin.unlocked; }).length;
        var heading = document.querySelector('main header');
        heading.querySelector('h1 + span').textContent = count + ' / 6';
        heading.querySelector('[style*="width:"]').style.width = (count/6*100) + '%';
        heading.querySelector('div.w-full > span').textContent = Math.round(count/6*100) + '%';
        renderGallery();
        renderPreview();
      });`,
    );
    html = html.replace(
      /skins\.forEach\(function \(s\) \{\s*s\.equipped = \(s\.id === targetId\);\s*\}\);\s*renderGallery\(\);\s*renderPreview\(\);/,
      `window.dispatchEvent(new CustomEvent('hc-equip',{detail:'ABCDEF'[skins.findIndex(function (skin) { return skin.id === targetId; })]}));`,
    );
  }
  return html;
}

function destinations(
  event: MouseEvent,
  navigate: (page: Destination) => void,
) {
  const link = (event.target as Element | null)?.closest("a");
  const href = link?.getAttribute("href") ?? "";
  const map: Record<string, Destination> = {
    "#stitch-home": "home",
    "#choi": "home",
    "#bang-xep-hang": "leaderboard",
    "#stitch-collection": "collection",
    "#bo-suu-tap": "collection",
    "#ho-so": "account",
    "#cai-dat": "account",
    "#hoc-luat": "rules",
  };
  if (map[href]) {
    event.preventDefault();
    navigate(map[href]);
    return true;
  }
  return false;
}

function Frame({
  kind,
  loaded,
}: {
  kind: keyof typeof documents;
  loaded: (doc: Document) => void;
}) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [html, setHtml] = useState<string>();
  useLayoutEffect(() => {
    const frame = ref.current;
    if (!frame) return;
    const ready = () => {
      const doc = frame.contentDocument;
      if (doc) loaded(doc);
    };
    frame.addEventListener("hc-ready", ready);
    return () => frame.removeEventListener("hc-ready", ready);
  }, [loaded]);
  useEffect(() => {
    let current = true;
    void documents[kind]().then(({ default: source }) => {
      if (current) setHtml(prepare(kind, source));
    });
    return () => {
      current = false;
    };
  }, [kind]);
  return (
    <iframe
      ref={ref}
      title={
        kind === "home"
          ? "Sảnh Cờ vua úp"
          : kind === "game"
            ? "Ván cờ"
            : "Bộ sưu tập"
      }
      srcDoc={html}
      style={{
        display: "block",
        border: 0,
        width: "100%",
        height: "100dvh",
      }}
    />
  );
}

function addLeaderboardNavigation(doc: Document) {
  if (doc.querySelector("[data-hc-leaderboard]")) return;
  const add = (nav: Element | null, mobile: boolean) => {
    const list = nav?.querySelector("ul");
    const template = list
      ?.querySelector('a[href="#stitch-collection"]')
      ?.closest("li");
    if (!list || !template) return;
    const item = template.cloneNode(true) as HTMLElement;
    const link = item.querySelector("a");
    if (!link) return;
    item.setAttribute("data-hc-leaderboard", "");
    link.setAttribute("href", "#bang-xep-hang");
    link.setAttribute("title", "Bảng xếp hạng");
    link.removeAttribute("aria-current");
    const icon = link.querySelector(".material-symbols-outlined");
    if (icon) icon.textContent = "trophy";
    link
      .querySelectorAll("span:not(.material-symbols-outlined)")
      .forEach((label) => {
        label.textContent = "Bảng xếp hạng";
      });
    template.after(item);
    if (mobile) {
      list.classList.remove("grid-cols-3");
      list.classList.add("grid-cols-4");
    }
  };
  add(doc.querySelector('nav[aria-label="Điều hướng chính"]'), false);
  add(doc.querySelector('nav[aria-label="Điều hướng di động"]'), true);
}

export function StitchHome({
  profile,
  navigate,
  local,
  room,
  resume,
}: {
  profile: Profile | null;
  navigate: (page: Destination) => void;
  local: (mode: "local" | "bot", minutes: number) => void;
  room: (intent: RoomIntent) => void;
  resume: boolean;
}) {
  const [doc, setDoc] = useState<Document | null>(null);
  useLayoutEffect(() => {
    if (!doc) return;
    addLeaderboardNavigation(doc);
    const cards = doc.querySelectorAll(
      'aside article[data-component-id="card-elevated"]',
    );
    const profileCard = cards[0];
    const recent = cards[1];
    const name = profileCard?.querySelector("h2");
    if (name) name.textContent = profile?.display_name ?? "Khách";
    const stats = profileCard?.querySelector("h2 + div");
    if (stats)
      stats.textContent =
        profile && !profile.guest
          ? `Elo ${profile.rating} · ${profile.games_count} ván`
          : "Chơi với tư cách khách";
    recent?.querySelector("ul")?.remove();
    const heading = recent?.querySelector("h2");
    if (heading) heading.textContent = "Ván trên máy";
    recent?.querySelector("header span")?.remove();
    let resumeButton =
      recent?.querySelector<HTMLButtonElement>("[data-resume]");
    if (recent && !resumeButton) {
      resumeButton = doc.createElement("button");
      resumeButton.setAttribute("data-resume", "");
      resumeButton.className = "mt-4 min-h-[44px] text-primary";
      recent.append(resumeButton);
    }
    if (resumeButton) {
      resumeButton.textContent = resume
        ? "Tiếp tục ván"
        : "Chưa có ván trên máy";
      resumeButton.disabled = !resume;
    }
    const modes = doc.querySelectorAll(
      '[data-component-id="card-interactive-2"]',
    );
    modes[0]
      ?.querySelector('[data-design-text-token="body-md"]')
      ?.replaceChildren("Luyện tập với bot một cấp");
    const code = doc.querySelector<HTMLInputElement>("#room-code-input");
    const create = doc.querySelector('[data-component-id="button-primary"]');
    if (create && !doc.querySelector("[data-quick-match]")) {
      const quick = doc.createElement("button");
      quick.type = "button";
      quick.setAttribute("data-quick-match", "");
      quick.className =
        "min-h-[48px] w-full rounded border border-primary text-primary font-semibold";
      quick.textContent = "Ghép trận nhanh";
      create.after(quick);
    }
    function intent(kind: RoomIntent["kind"]) {
      const picked =
        Number(
          doc
            ?.querySelector('[data-time-btn][aria-checked="true"]')
            ?.getAttribute("data-time-btn"),
        ) || 5;
      const mode =
        doc
          ?.querySelector('[data-mode-btn="xep-hang"]')
          ?.getAttribute("aria-checked") === "true"
          ? "ranked"
          : "friendly";
      room({
        kind,
        mode,
        minutes: picked as 3 | 5 | 10,
        code: code?.value ?? "",
      });
    }
    function click(event: MouseEvent) {
      if (destinations(event, navigate)) return;
      const target = (event.target as Element).closest("a,button");
      if (target?.matches("[data-resume]")) navigate("play");
      else if (target?.matches("[data-quick-match]")) intent("quick");
      else if (target?.matches('[data-component-id="button-primary"]')) {
        event.preventDefault();
        intent("create");
      } else if (target?.matches('[data-component-id="button-secondary"]')) {
        event.preventDefault();
        intent("join");
      } else if (target === modes[0] || target === modes[1]) {
        const picked =
          Number(
            doc
              ?.querySelector('[data-time-btn][aria-checked="true"]')
              ?.getAttribute("data-time-btn"),
          ) || 5;
        local(target === modes[0] ? "bot" : "local", picked);
      }
    }
    const enter = (event: KeyboardEvent) => {
      if (event.key === "Enter") intent("join");
    };
    doc.addEventListener("click", click);
    code?.addEventListener("keydown", enter);
    doc.body.setAttribute("data-hc-ready", "");
    return () => {
      doc.removeEventListener("click", click);
      code?.removeEventListener("keydown", enter);
    };
  }, [doc, profile, navigate, local, room, resume]);
  const avatar = doc?.querySelector(".hc-avatar");
  return (
    <>
      <Frame kind="home" loaded={setDoc} />
      {avatar &&
        createPortal(
          profile && !profile.guest ? (
            <Avatar id={profile.avatar_id} />
          ) : (
            <img src="/pieces/w-A.svg" alt="" />
          ),
          avatar,
        )}
    </>
  );
}

export function StitchCollection({
  profile,
  navigate,
  equip,
}: {
  profile: Profile | null;
  navigate: (page: Destination) => void;
  equip: (id: string) => void;
}) {
  const [doc, setDoc] = useState<Document | null>(null);
  useLayoutEffect(() => {
    if (!doc?.defaultView) return;
    const win = doc.defaultView;
    const click = (event: MouseEvent) => {
      destinations(event, navigate);
    };
    const update = (event: Event) =>
      equip((event as CustomEvent<string>).detail);
    doc.addEventListener("click", click);
    win.addEventListener("hc-equip", update);
    win.dispatchEvent(new CustomEvent("hc-profile", { detail: profile }));
    doc.body.setAttribute("data-hc-ready", "");
    return () => {
      doc.removeEventListener("click", click);
      win.removeEventListener("hc-equip", update);
    };
  }, [doc, profile, navigate, equip]);
  return <Frame kind="collection" loaded={setDoc} />;
}

export function StitchGame({
  navigate,
  top,
  board,
  bottom,
  controls,
  label = "Chơi cờ",
}: {
  navigate: (page: Destination) => void;
  top?: ReactNode;
  board?: ReactNode;
  bottom?: ReactNode;
  controls: ReactNode;
  label?: string;
}) {
  const [slots, setSlots] = useState<{
    top: Element;
    board: Element;
    bottom: Element;
    controls: Element;
  } | null>(null);
  const [doc, setDoc] = useState<Document | null>(null);
  useLayoutEffect(() => {
    if (!doc) return;
    const click = (event: MouseEvent) => {
      if (
        !destinations(event, navigate) &&
        (event.target as Element)?.closest('button[aria-label="Cài đặt"]')
      )
        navigate("account");
    };
    const meta = doc.querySelector("body > div > header > div");
    if (meta) meta.textContent = label;
    doc.addEventListener("click", click);
    doc.body.setAttribute("data-hc-ready", "");
    return () => doc.removeEventListener("click", click);
  }, [doc, navigate, label]);
  const [wide, setWide] = useState(false);
  useLayoutEffect(() => {
    const media = doc?.defaultView?.matchMedia("(min-width:1024px)");
    if (!media) return;
    const sync = () => setWide(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [doc]);
  return (
    <>
      <Frame
        kind="game"
        loaded={(next) => {
          const board = next.getElementById("chessboard");
          const boardWrap = board?.parentElement;
          const table = board?.closest("section");
          const [top, bottom] = [
            boardWrap?.previousElementSibling,
            boardWrap?.nextElementSibling,
          ];
          const aside = next.querySelector(
            'aside[aria-label="Thông tin ván đấu và trò chuyện"]',
          );
          if (!table || !aside || !board || !top || !bottom) return;
          bottom.nextElementSibling?.remove();
          next.getElementById("mobile-chat-sheet")?.remove();
          [top, board, bottom, aside].forEach((slot) => {
            slot.replaceChildren();
            slot.classList.add("hc-live");
          });
          [top, bottom].forEach((slot) =>
            slot.classList.replace("flex", "hc-seat"),
          );
          board.classList.remove(
            "grid",
            "grid-cols-8",
            "grid-rows-8",
            "overflow-hidden",
          );
          aside.classList.remove(
            "hidden",
            "lg:h-[calc(var(--board-size)+132px)]",
          );
          aside.classList.add("flex");
          if (!boardWrap?.getAttribute("style"))
            boardWrap?.setAttribute("style", "height:auto");
          setDoc(next);
          setSlots({ top, board, bottom, controls: aside });
        }}
      />
      {slots && !wide && createPortal(top, slots.top)}
      {slots && createPortal(board, slots.board)}
      {slots && !wide && createPortal(bottom, slots.bottom)}
      {slots &&
        createPortal(
          <>
            {wide && top}
            {controls}
            {wide && bottom}
          </>,
          slots.controls,
        )}
    </>
  );
}
