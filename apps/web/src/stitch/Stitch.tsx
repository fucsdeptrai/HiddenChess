import { tr, language, changeLanguage } from "../language";
import { LoadingScreen } from "../LoadingScreen";
import gameCSS from "../game.css?raw";
import resultCSS from "../result.css?raw";
import queenStrikeCSS from "../queen-strike.css?raw";
import { ratingMode, timePresets, type TimeControl } from "@hidden-chess/match";
import { profileRating, ratingNames } from "../ratings";
import { ratingIcons } from "../ratingIcons";
import { Navigation } from "../Navigation";
import navigationCSS from "../navigation.css?raw";
import { Avatar } from "../Avatar";
import { PieceImage } from "../Board";
import type { ActiveRoomPreview } from "../remote";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import framework from "./export.css?raw";
import { GoogleLogin, useAuthOptions, skins, type Profile } from "../Account";

export type Destination =
  | "home"
  | "leaderboard"
  | "play"
  | "online"
  | "collection"
  | "account"
  | "rules";
export type RoomIntent = TimeControl & {
  kind: "create" | "join" | "quick";
  mode: "friendly" | "ranked";
  code: string;
};

const templateText = {
  "Cách chơi": "How to play",
  "Chơi cờ": "Play chess",
  "Chế độ chơi": "Game mode",
  "Giao hữu": "Casual",
  "Xếp hạng": "Ranked",
  "Thời gian": "Time control",
  "Tạo bàn": "Create room",
  "Ghép trận nhanh": "Quick match",
  "1+2 = 1 phút, cộng 2 giây mỗi nước": "1+2 = 1 min plus 2 sec per move",
  "Tham gia bàn có sẵn": "Join a room",
  "Mã gồm 6 ký tự": "6-character code",
  "Nhập mã bàn": "Room code",
  "Vào bàn": "Join room",
  "Đấu với máy": "Play a bot",
  "Luyện tập với bot": "Practice against a bot",
  "Chơi chung máy": "Pass and play",
  "Đấu trực tiếp trên một màn hình": "Two players on one device",
  "Đổi ảnh đại diện": "Change avatar",
  "Quay lại sảnh": "Back to lobby",
  Sảnh: "Lobby",
  "Bộ sưu tập": "Collection",
  "Chi tiết bộ quân úp": "Set details",
  "Danh sách bộ quân úp": "Piece sets",
  "Xem trước bộ quân úp": "Set preview",
  "Đóng xem trước": "Close preview",
  "Chưa mở khóa": "Locked",
  "Đã mở khóa": "Unlocked",
  "Chơi thêm ván xếp hạng để mở khóa bộ quân mới.":
    "Play more ranked games to unlock new piece sets.",
  "đã mở": "unlocked",
  "Trang bị lại Joker mặc định": "Equip the default Joker set",
  "Đặt lại mặc định": "Reset to default",
  "Đang dùng": "Equipped",
  "Trang bị": "Equip",
  "Dùng bộ này": "Use this set",
  "Xem trước trên bàn cờ 4×4": "4×4 board preview",
  "Chỉ thay đổi hình dáng quân úp":
    "Only changes the appearance of hidden pieces",
  "Mũ hề ba chóp cổ điển với họa tiết thoi tương phản.":
    "Classic three-point jester hat with a contrasting diamond pattern.",
  "Áo choàng trùm đầu bí ẩn với ánh mắt tím sắc lạnh.":
    "A mysterious hood with piercing violet eyes.",
  "Bóng ma mờ ảo được bao bọc bởi làn sương đêm.":
    "A pale ghost wrapped in the night mist.",
  "Chiến mã mang vương miện xe thành kiên cố.":
    "A warhorse crowned with a sturdy rook tower.",
  "Quân tốt đeo mặt nạ dạ hội thanh lịch.":
    "A pawn wearing an elegant masquerade mask.",
  "Khối đá nguyên khối khắc ngôi sao bốn cánh.":
    "A solid stone block carved with a four-pointed star.",
  "Thông tin ván đấu và trò chuyện": "Game information and chat",
  "Quân Trắng": "White pieces",
  "Quân Đen": "Black pieces",
  "Bàn cờ MaskChess": "MaskChess board",
  "8 nhân 8": "8 by 8",
};

const liveCSS = `
[data-invitation]:not([hidden]) ~ [data-quick-match],[data-invitation]:not([hidden]) ~ [data-create-room]{display:none}
body:has([data-invitation]:not([hidden])) [inert]{opacity:.48}
.hc-invite{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;background:#2d2439;border:1px solid #a97bdd;border-radius:12px;padding:10px 14px}
.hc-invite strong{display:block;font:700 23px monospace;letter-spacing:.12em;user-select:all;color:#fff}
.hc-invite button{min-height:44px;padding:0 14px;border-radius:8px;background:#cfabff;color:#261338;font-weight:700}
.hc-resume-online{width:100%;min-height:44px;border:1px solid #8160a4;border-radius:10px;background:#2d2439;color:#efdbff;font-weight:700;cursor:pointer}
.hc-resume-online:hover{background:#40314f}
.hc-resume-online:focus-visible{outline:2px solid #efdbff;outline-offset:2px}
[data-online-resume]:empty{display:none}
.hc-resume-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;font-weight:700}
.hc-resume-scroll{display:grid;grid-auto-flow:column;grid-auto-columns:100%;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;overscroll-behavior-x:contain;padding-bottom:4px}
.hc-resume-scroll.multiple{grid-auto-columns:84%}
.hc-resume-scroll.multiple .hc-resume-board{cursor:grab;user-select:none}
.hc-resume-scroll[data-dragging]{scroll-snap-type:none;cursor:grabbing}
.hc-resume-scroll[data-dragging] .hc-resume-board{cursor:grabbing}
.hc-resume-scroll:focus-visible{outline:2px solid #efdbff;outline-offset:2px}
.hc-resume-scroll .hc-resume-card{scroll-snap-align:start;min-width:0}
.hc-resume-nav{display:flex;gap:6px}
.hc-resume-nav button{width:44px;height:44px;border:1px solid #8160a4;border-radius:8px;color:#efdbff;background:#2d2439;cursor:pointer}
.hc-resume-title{margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px;font-weight:700}
.hc-resume-error{color:#ffadad;margin-top:6px}
.hc-resume-card{display:grid;gap:10px;background:#24252a;border:1px solid #373841;border-radius:14px;padding:12px}
.hc-resume-board{display:grid;grid-template:repeat(8,minmax(0,1fr))/repeat(8,minmax(0,1fr));aspect-ratio:1;overflow:hidden;border-radius:7px}
.hc-resume-board>span{display:grid;place-items:center;background:#f2edde;min-width:0;min-height:0}
.hc-resume-board>span.dark{background:#7892b2}
.hc-resume-board>span.last{box-shadow:inset 0 0 0 100px #f5d55d82}
.hc-resume-board img{width:88%;height:88%;object-fit:contain}
.hc-wait{scroll-margin-bottom:96px;display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:14px}
.hc-wait button{min-height:44px;color:#d4b3fa;text-decoration:underline}
.google-login{min-height:44px;padding:0 16px;background:#f4effa;color:#241d2c;border-radius:24px;font:600 14px system-ui;cursor:pointer}
.google-login:hover{background:#e7d4ff}
.google-login:disabled{opacity:.7}
.hc-language-slot{padding-top:12px;border-top:1px solid #34363e}
.hc-language{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:44px;color:#e6e7ef}
.hc-language-label{display:inline-flex;align-items:center;gap:6px;font-size:14px;font-weight:600}
.hc-language select{font:600 13px system-ui;color:#f3f3f8;background:#23242b;border:1px solid #4e5261;border-radius:8px;padding:0 10px;min-height:44px;cursor:pointer}
.hc-language select:focus-visible{outline:2px solid #cfabff;outline-offset:2px}
.hc-config-summary{margin:0;padding:0 4px;border:0;background:transparent;color:#c2c4cf;font-size:12px;line-height:16px;font-weight:400;text-align:center;font-variant-numeric:tabular-nums}
@media(min-width:1024px) and (pointer:fine){[data-component-id="card-action"]{padding-top:16px;padding-bottom:16px}.hc-play-controls,.hc-control-group{gap:6px}.hc-room-join{padding-top:16px}}
.hc-time-hint{margin:8px 0;font-size:12px;line-height:16px;color:#d5d6e0}
.hc-profile-stats{display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-width:0}
.hc-profile-meta{font-size:14px;line-height:20px;font-weight:600;color:#f0f0f6;font-variant-numeric:tabular-nums}
.hc-profile-games{font-size:13px;line-height:18px;color:#d5d6e0}
[data-mode-btn]{background:transparent;border-color:transparent;color:#d5d6e0;box-shadow:none}
[data-mode-btn][aria-checked=true]{background:#352941;border-color:transparent;color:#f5eaff}
[data-mode-btn][aria-checked=false]:hover{background:#ffffff0a;color:#f0f0f6}
[data-mode-btn][aria-checked=true] .material-symbols-outlined{color:#c997ff}
[data-mode-btn][aria-checked=false] .material-symbols-outlined{color:#c2c4d0}
.text-on-surface-variant{color:#d5d6e0}
[data-component-id="card-action"] input::placeholder{color:#c9cad5;opacity:1}
@media(max-width:600px){body:has([data-config-summary]) header:has(.google-login){flex-wrap:wrap;gap:8px}body:has([data-config-summary]) header:has(.google-login) h1{flex-basis:auto;order:-2}body:has([data-config-summary]) header a{padding:0;min-height:44px}}

.hc-time-title{grid-column:1/-1;display:flex;align-items:center;gap:5px;font-size:13px;line-height:18px;font-weight:700;color:#f3f3f6}
.hc-time-title:not(:first-child){margin-top:5px}
[data-time-btn]{min-height:44px;border-radius:6px;border:1px solid #494950;background:linear-gradient(#3b3c42,#303136);box-shadow:0 2px 3px #0003;color:#fafafc;font-size:14px;font-weight:700;font-variant-numeric:tabular-nums}
@media(min-width:1024px) and (pointer:fine){[data-time-btn]{min-height:32px}}
[data-time-btn]:hover{border-color:#c997ff}
[data-time-btn][aria-checked=true]{border-color:#c997ff;background:rgba(201,151,255,.18);color:#f5eaff;box-shadow:0 0 0 1px #c997ff}
[data-time-btn]:focus-visible{outline:2px solid white;outline-offset:2px}

.hc-avatar{display:grid;place-items:center;overflow:hidden;font-size:36px}
.hc-avatar img{width:100%;height:100%;object-fit:cover}
body:not([data-hc-ready]){visibility:hidden}
@media(min-width:1024px){#desktop-preview-panel{display:flex!important}}
`;

const documents = {
  home: () => import("./templates/home.html?raw"),
  game: () => import("./templates/game.html?raw"),
  collection: () => import("./templates/collection.html?raw"),
};
function timeButtons() {
  return timePresets
    .map(({ minutes, increment }, index) => {
      const category = ratingMode(minutes);
      const name = ratingNames[category];
      const { path: icon, color } = ratingIcons[category];
      const title =
        index % 3 === 0
          ? `<strong class="hc-time-title"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${icon}"/></svg>${name}</strong>`
          : "";
      const label = `${minutes}+${increment}`;
      return `${title}<button type="button" role="radio" data-time-btn="${index}" aria-checked="${minutes === 5 && increment === 0}" aria-label="${label}, ${name}" title="${name} · ${minutes} ${tr("phút", "min")} + ${increment} ${tr("giây mỗi nước", "sec per move")}">${label}</button>`;
    })
    .join("");
}

function prepare(kind: keyof typeof documents, source: string) {
  const matchCSS = kind === "game" ? gameCSS + resultCSS + queenStrikeCSS : "";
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
    .replace(
      "</head>",
      `<style>${framework}\n${liveCSS}\n${navigationCSS}\n${matchCSS}</style></head>`,
    )
    .replace(
      "</body>",
      '<script>window.frameElement.dispatchEvent(new Event("hc-ready"))</script></body>',
    );
  if (kind !== "game") {
    html = html
      .replace(/<header class="md:hidden[^]*?<\/header>/, "")
      .replace(/<aside class="hidden md:flex md:fixed[^]*?<\/aside>/, "")
      .replace(/<nav aria-label="Điều hướng di động"[^]*?<\/nav>/, "");
  }
  if (kind === "home") {
    html = html
      .replace(/<span [^>]*>Thời gian<\/span>/, "")
      .replace(/<button [^>]*data-time-btn=[^]*?(?=\s*<\/div>)/, timeButtons());
    html = html.replace(
      /(<!-- Player Profile Card -->[^]*?)<img[^>]*>/,
      '$1<a href="#ho-so" class="hc-avatar w-16 h-16 rounded-full border-2 border-primary shrink-0" aria-label="Đổi ảnh đại diện" title="Đổi ảnh đại diện"></a>',
    );
  }
  if (kind === "collection") {
    html = html.replace(
      /function drawSkinSvg[\s\S]*?(?=function renderGallery)/,
      `function pieceImage(asset, isWhite, sizeClass) {
        return '<img src="/pieces/' + (isWhite ? 'w-' : 'b-') + asset +
          '.svg" class="' + sizeClass + '" alt="" draggable="false">';
      }
      function drawSkinSvg(id, isWhite, sizeClass) {
        var index = skins.findIndex(function (skin) { return skin.id === id; });
        return pieceImage('ABCDEF'[index], isWhite, sizeClass || 'hc-piece');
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
        var games = profile.ranked_games_count || 0;
        var targets = ${JSON.stringify(skins.map((skin) => skin.target))};
        skins.forEach(function (skin, index) {
          var target = targets[index];
          skin.unlocked = index === 0 || (profile.unlocked || []).includes(ids[index]);
          skin.equipped = (profile.skin_id || 'A') === ids[index];
          var remaining = Math.max(0, target - games);
          skin.progressPct = skin.unlocked ? 100 : Math.min(100,100*games/target);
          skin.progressText = skin.unlocked ? '' : games + ' / ' + target + ' ${tr("ván", "games")}';
          skin.remainingText = skin.unlocked ? '' : '${tr("Còn {n} ván", "{n} games left")}'.replace('{n}', remaining).replace('1 games left', '1 game left');
          skin.stat = '${tr("Ván xếp hạng", "Ranked games")}';
          skin.requirement = skin.unlocked ? '${tr("Đã mở khóa", "Unlocked")}' : '${tr("Hoàn tất", "Complete")} ' + target + ' ${tr("ván xếp hạng", "ranked games")}';
        });
        var count = skins.filter(function (skin) { return skin.unlocked; }).length;
        document.querySelector('[data-collection-count]').textContent = count + '/6 ${tr("đã mở", "unlocked")}';
        renderGallery();
        renderPreview();
      });`,
    );
    html = html.replace(
      /skins\.forEach\(function \(s\) \{\s*s\.equipped = \(s\.id === targetId\);\s*\}\);\s*renderGallery\(\);\s*renderPreview\(\);/,
      `window.dispatchEvent(new CustomEvent('hc-equip',{detail:'ABCDEF'[skins.findIndex(function (skin) { return skin.id === targetId; })]}));`,
    );
  }
  html = html.replace('lang="vi"', `lang="${language}"`);
  if (language === "en") {
    // Translate the static template before inserting player data or chat.
    for (const [vi, en] of Object.entries(templateText))
      html = html.replaceAll(vi, en);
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
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  useLayoutEffect(() => {
    const frame = ref.current;
    if (!frame) return;
    const ready = () => {
      const doc = frame.contentDocument;
      if (doc) {
        loaded(doc);
        setReady(true);
      }
    };
    frame.addEventListener("hc-ready", ready);
    return () => frame.removeEventListener("hc-ready", ready);
  }, [loaded]);
  useEffect(() => {
    let current = true;
    void documents[kind]()
      .then(({ default: source }) => {
        if (current) setHtml(prepare(kind, source));
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [kind]);
  if (failed)
    return (
      <LoadingScreen
        label={tr("Không tải được trang.", "Could not load the page.")}
        retry
      />
    );
  return (
    <>
      {!ready && <LoadingScreen />}
      <iframe
        data-screen={kind}
        ref={ref}
        title={
          kind === "home"
            ? tr("Sảnh MaskChess", "MaskChess lobby")
            : kind === "game"
              ? tr("Ván cờ", "Chess game")
              : tr("Bộ sưu tập", "Collection")
        }
        srcDoc={html}
        aria-hidden={!ready || undefined}
        style={{
          display: "block",
          border: 0,
          width: "100%",
          height: "100dvh",
          visibility: ready ? "visible" : "hidden",
        }}
      />
    </>
  );
}

export function StitchHome({
  profile,
  navigate,
  local,
  room,
  invitation,
  activeGames,
  error,
}: {
  profile: Profile | null;
  navigate: (page: Destination) => void;
  local: (mode: "local" | "bot", time: TimeControl) => void;
  invitation: ReactNode;
  room: (intent: RoomIntent) => void;
  activeGames: { id: string; preview: ActiveRoomPreview; open: () => void }[];
  error: string;
}) {
  const options = useAuthOptions();
  const scroll = useRef<HTMLDivElement>(null);
  const drag = useRef<{ start: number; scrollLeft: number } | undefined>(
    undefined,
  );
  const [doc, setDoc] = useState<Document | null>(null);
  useLayoutEffect(() => {
    if (!doc) return;

    const profileCard = doc.querySelector(
      'aside article[data-component-id="card-elevated"]',
    );
    const name = profileCard?.querySelector("h2");
    if (name) name.textContent = profile?.display_name ?? tr("Khách", "Guest");
    const stats = profileCard?.querySelector("h2 + div");
    const owner = profileCard?.ownerDocument;
    function showRating() {
      if (!stats || !owner) return;
      const category = ratingMode(pickedTime()?.minutes ?? 5);
      if (profile && !profile.guest) {
        const meta = owner.createElement("span");
        meta.className = "hc-profile-meta";
        meta.textContent = `${ratingNames[category]} · Elo ${profileRating(profile, category).score}`;
        const games = owner.createElement("span");
        games.className = "hc-profile-games";
        const count = profile.history_count ?? 0;
        games.textContent = tr(`${count} ván đã chơi`, `${count} games played`);
        stats.replaceChildren(meta, games);
        return;
      }
      stats.textContent = tr("Chơi với tư cách khách", "Playing as guest");
    }
    showRating();
    const modes = doc.querySelectorAll(
      '[data-component-id="card-interactive-2"]',
    );
    modes[0]
      ?.querySelector('[data-design-text-token="body-md"]')
      ?.replaceChildren(tr("Luyện tập với bot", "Practice against a bot"));
    const code = doc.querySelector<HTMLInputElement>("#room-code-input");
    const summary = doc.querySelector("[data-config-summary]");
    function pickedTime() {
      const selected = doc?.querySelector(
        '[data-time-btn][aria-checked="true"]',
      );
      return timePresets[Number(selected?.getAttribute("data-time-btn"))];
    }
    function pickedMode() {
      const ranked =
        doc
          ?.querySelector('[data-mode-btn="xep-hang"]')
          ?.getAttribute("aria-checked") === "true";
      return ranked ? ("ranked" as const) : ("friendly" as const);
    }
    function showSummary() {
      const preset = pickedTime();
      if (!summary || !preset) return;
      const category = ratingMode(preset.minutes);
      const modeLabel =
        pickedMode() === "ranked"
          ? tr("Xếp hạng", "Ranked")
          : tr("Giao hữu", "Casual");
      const timeLabel = `${ratingNames[category]} ${preset.minutes}+${preset.increment}`;
      summary.textContent = `${modeLabel} · ${timeLabel} · ${tr("~5 giây tìm trận", "~5s queue")}`;
    }
    showSummary();
    function intent(kind: RoomIntent["kind"]) {
      room({
        kind,
        mode: pickedMode(),
        ...pickedTime(),
        code: code?.value ?? "",
      });
    }
    function click(event: MouseEvent) {
      if (destinations(event, navigate)) return;
      const target = (event.target as Element).closest("a,button");
      if (target?.matches("[data-time-btn]")) {
        showRating();
        showSummary();
      } else if (target?.matches("[data-mode-btn]")) showSummary();
      else if (target?.matches("[data-quick-match]")) intent("quick");
      else if (target?.matches("[data-create-room]")) {
        event.preventDefault();
        intent("create");
      } else if (target?.matches('[data-component-id="button-secondary"]')) {
        event.preventDefault();
        intent("join");
      } else if (target === modes[0] || target === modes[1]) {
        local(target === modes[0] ? "bot" : "local", pickedTime());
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
  }, [doc, profile, navigate, local, room]);
  const slot = doc?.querySelector<HTMLElement>("[data-invitation]");
  const waiting = !!invitation;
  useLayoutEffect(() => {
    if (!doc || !slot || !waiting) return;
    slot.hidden = false;
    const controls = doc.querySelectorAll<HTMLElement>("a,button,input,select");
    const inactive = Array.from(controls).filter(
      (control) => !slot.contains(control) && !control.inert,
    );
    inactive.forEach((control) => {
      control.inert = true;
    });
    return () => {
      slot.hidden = true;
      inactive.forEach((control) => {
        control.inert = false;
      });
    };
  }, [doc, slot, waiting]);
  const avatar = doc?.querySelector(".hc-avatar");
  const onlineResume = doc?.querySelector("[data-online-resume]");
  const languageSlot = doc?.querySelector("[data-language-slot]");
  const header = doc?.querySelector("main h1")?.parentElement;
  return (
    <>
      <Frame kind="home" loaded={setDoc} />
      {onlineResume &&
        (activeGames.length > 0 || error) &&
        createPortal(
          <>
            {activeGames.length > 0 && (
              <>
                <div className="hc-resume-heading">
                  <h2>
                    {tr("Ván đang chơi", "Active games")} ({activeGames.length})
                  </h2>
                  {activeGames.length > 1 && (
                    <div className="hc-resume-nav">
                      {([-1, 1] as const).map((direction) => (
                        <button
                          key={direction}
                          type="button"
                          aria-label={
                            direction < 0
                              ? tr("Ván trước", "Previous game")
                              : tr("Ván tiếp theo", "Next game")
                          }
                          onClick={() => {
                            const list = scroll.current;
                            if (list)
                              list.scrollBy({
                                left: direction * list.clientWidth * 0.85,
                                behavior: "smooth",
                              });
                          }}
                        >
                          {direction < 0 ? "‹" : "›"}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div
                  ref={scroll}
                  className={`hc-resume-scroll${activeGames.length > 1 ? " multiple" : ""}`}
                  tabIndex={activeGames.length > 1 ? 0 : undefined}
                  role="region"
                  aria-label={tr("Chọn ván đang chơi", "Choose an active game")}
                  onDragStart={(event) => event.preventDefault()}
                  onPointerDown={(event) => {
                    if (
                      activeGames.length < 2 ||
                      event.pointerType !== "mouse" ||
                      event.button !== 0 ||
                      !(event.target as Element).closest(".hc-resume-board")
                    )
                      return;
                    const list = event.currentTarget;
                    drag.current = {
                      start: event.clientX,
                      scrollLeft: list.scrollLeft,
                    };
                    list.dataset.dragging = "";
                    list.setPointerCapture(event.pointerId);
                  }}
                  onPointerMove={(event) => {
                    const pointer = drag.current;
                    if (pointer)
                      event.currentTarget.scrollLeft =
                        pointer.scrollLeft + pointer.start - event.clientX;
                  }}
                  onLostPointerCapture={(event) => {
                    drag.current = undefined;
                    delete event.currentTarget.dataset.dragging;
                  }}
                >
                  {activeGames.map(({ id, preview, open }) => (
                    <article key={id} className="hc-resume-card">
                      <h3 className="hc-resume-title">
                        {preview.mode === "local"
                          ? tr("Chơi chung", "Pass and play")
                          : preview.mode === "bot" && !preview.opponent
                            ? tr("Đấu máy", "Play a bot")
                            : preview.mode === "ranked"
                              ? tr("Xếp hạng", "Rated")
                              : tr("Giao hữu", "Casual")}
                        {preview.opponent && ` · ${preview.opponent}`}
                      </h3>
                      <div
                        className="hc-resume-board"
                        role="img"
                        aria-label={tr(
                          "Thế cờ hiện tại",
                          "Current chess position",
                        )}
                      >
                        {Array.from({ length: 64 }, (_, index) => {
                          const row = Math.floor(index / 8);
                          const file = index % 8;
                          const square =
                            preview.side === "w"
                              ? (7 - row) * 8 + file
                              : row * 8 + 7 - file;
                          const piece = preview.board[square];
                          const dark = (row + file) % 2 === 1;
                          const marked =
                            preview.last?.from === square ||
                            preview.last?.to === square;
                          return (
                            <span
                              key={square}
                              data-square={square}
                              className={`${dark ? "dark" : ""} ${marked ? "last" : ""}`}
                              aria-hidden="true"
                            >
                              {piece && (
                                <PieceImage
                                  size={36}
                                  color={piece.color}
                                  kind={
                                    piece.hidden
                                      ? (profile?.skin_id ?? "A")
                                      : piece.kind
                                  }
                                  covered={piece.hidden}
                                />
                              )}
                            </span>
                          );
                        })}
                      </div>
                      <button
                        className="hc-resume-online"
                        type="button"
                        onClick={open}
                      >
                        {tr("Quay lại ván", "Return to game")}
                      </button>
                    </article>
                  ))}
                </div>
              </>
            )}
            {error && (
              <p role="status" className="hc-resume-error">
                {error}
              </p>
            )}
          </>,
          onlineResume,
        )}
      {slot && invitation && createPortal(invitation, slot)}
      {doc &&
        createPortal(<Navigation page="home" navigate={navigate} />, doc.body)}
      {header &&
        options?.google &&
        (!profile || profile.guest) &&
        createPortal(<GoogleLogin returnTo="/" />, header)}
      {languageSlot &&
        createPortal(
          <label className="hc-language">
            <span className="hc-language-label">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                stroke="currentColor"
                fill="none"
                strokeWidth="1.6"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" />
                <ellipse cx="12" cy="12" rx="4" ry="10" />
                <path d="M2 12h20" />
              </svg>
              {tr("Ngôn ngữ", "Language")}
            </span>
            <select
              aria-label={tr("Ngôn ngữ", "Language")}
              value={language}
              onChange={(event) =>
                changeLanguage(event.target.value === "en" ? "en" : "vi")
              }
            >
              <option lang="vi" value="vi">
                Tiếng Việt
              </option>
              <option lang="en" value="en">
                English
              </option>
            </select>
          </label>,
          languageSlot,
        )}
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
  return (
    <>
      <Frame kind="collection" loaded={setDoc} />
      {doc &&
        createPortal(
          <Navigation page="collection" navigate={navigate} />,
          doc.body,
        )}
    </>
  );
}

export function StitchGame({
  navigate,
  back,
  backLabel,
  step,
  top,
  board,
  bottom,
  controls,
  headerActions,
  chatToggle,
  label = tr("Chơi cờ", "Play chess"),
}: {
  navigate: (page: Destination) => void;
  back?: () => void;
  backLabel?: string;
  step?: (delta: -1 | 1) => void;
  top?: ReactNode;
  board?: ReactNode;
  bottom?: ReactNode;
  controls: ReactNode | ((chatTab: ReactNode) => ReactNode);
  headerActions?: ReactNode;
  chatToggle?: (wide: boolean) => ReactNode;
  label?: string;
}) {
  const [doc, setDoc] = useState<Document | null>(null);
  const [wide, setWide] = useState(false);
  const stepRef = useRef(step);
  useLayoutEffect(() => {
    stepRef.current = step;
  }, [step]);
  useLayoutEffect(() => {
    if (!doc) return;
    const click = (event: MouseEvent) => {
      if (back && (event.target as Element).closest('a[href="#stitch-home"]')) {
        event.preventDefault();
        back();
      } else destinations(event, navigate);
    };
    doc.addEventListener("click", click);
    doc.body.setAttribute("data-hc-ready", "");
    return () => doc.removeEventListener("click", click);
  }, [doc, navigate, back]);
  useLayoutEffect(() => {
    const link = doc?.querySelector<HTMLAnchorElement>(".game-header > a");
    if (!link || !back) return;
    const original = link.dataset.hcLabel ?? link.getAttribute("aria-label");
    if (original) link.dataset.hcLabel = original;
    const text = backLabel ?? original ?? tr("Quay lại", "Back");
    link.setAttribute("aria-label", text);
    link.title = text;
  }, [doc, back, backLabel]);
  useLayoutEffect(() => {
    if (!doc) return;
    const keydown = (event: KeyboardEvent) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
        return;
      const target = event.target as Element | null;
      if (
        target?.closest?.("input, textarea, select, [contenteditable='true']")
      )
        return;
      if (event.defaultPrevented || doc.querySelector("dialog[open]")) return;
      const handler = stepRef.current;
      if (!handler) return;
      event.preventDefault();
      handler(event.key === "ArrowLeft" ? -1 : 1);
    };
    doc.addEventListener("keydown", keydown);
    return () => doc.removeEventListener("keydown", keydown);
  }, [doc]);
  useLayoutEffect(() => {
    const media = doc?.defaultView?.matchMedia("(min-width:1024px)");
    if (!media) return;
    const sync = () => setWide(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [doc]);
  const portal = (id: string, content: ReactNode) => {
    const target = doc?.getElementById(id);
    return target && createPortal(content, target);
  };
  return (
    <>
      <Frame kind="game" loaded={setDoc} />
      {portal("game-title", label)}
      {portal(
        "game-header-actions",
        <>
          {headerActions}
          {!wide && chatToggle?.(false)}
        </>,
      )}
      {portal("game-opponent", top)}
      {portal("chessboard", board)}
      {portal("game-player", bottom)}
      {portal(
        "game-controls",
        typeof controls === "function"
          ? controls(wide && chatToggle?.(true))
          : controls,
      )}
    </>
  );
}
