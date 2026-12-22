import { tr, language, changeLanguage } from "../language";
import { LoadingScreen } from "../LoadingScreen";
import resultCSS from "../result.css?raw";
import queenStrikeCSS from "../queen-strike.css?raw";
import { ratingMode, timePresets, type TimeControl } from "@hidden-chess/match";
import { profileRating, ratingNames } from "../ratings";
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
  "Tham gia bàn có sẵn": "Join a room",
  "Mã gồm 6 ký tự": "6-character code",
  "Nhập mã bàn": "Room code",
  "Vào bàn": "Join room",
  "Đấu với máy": "Play a bot",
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
  "Đang dùng": "Equipped",
  "Trang bị": "Equip",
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
[data-invitation]:not([hidden]) ~ [data-component-id="button-primary"],[data-invitation]:not([hidden]) ~ [data-quick-match]{display:none}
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
.hc-language{display:flex;align-items:center;gap:6px;margin-left:auto;min-height:44px;color:#e3d3f8}
.hc-language select{font:600 13px system-ui;color:inherit;background:#292631;border:1px solid #51465e;border-radius:8px;padding:0 8px;min-height:44px;cursor:pointer}
header:has(.hc-language){flex-wrap:wrap;gap:8px}
@media(max-width:600px) and (max-height:860px){[data-component-id="card-action"] .order-1:has(img){display:none}}
@media(max-width:600px){header:has(.hc-language) h1{flex-basis:100%}header:has(.google-login) h1{flex-basis:auto;order:-2}header:has(.google-login) .hc-language{order:-1}header:has(.hc-language) a{padding:0;min-height:44px}.hc-language select{appearance:none;text-align:center}}

${resultCSS}
${queenStrikeCSS}
@media(max-width:767px){[data-component-id="card-action"] img{height:48px}}
.hc-time-title{grid-column:1/-1;display:flex;align-items:center;gap:5px;font-size:13px;line-height:18px;font-weight:700;color:#f3f3f6}
.hc-time-title:not(:first-child){margin-top:5px}
[data-time-btn]{min-height:44px;border-radius:6px;border:1px solid #494950;background:linear-gradient(#3b3c42,#303136);box-shadow:0 2px 3px #0003;color:#fafafc;font-size:14px;font-weight:700;font-variant-numeric:tabular-nums}
@media(min-width:1024px) and (pointer:fine){[data-time-btn]{min-height:36px}}
[data-time-btn]:hover{border-color:#c997ff}
[data-time-btn][aria-checked=true]{border-color:#a8d86a;box-shadow:0 0 0 1px #a8d86a}
[data-time-btn]:focus-visible{outline:2px solid white;outline-offset:2px}

.hc-avatar{display:grid;place-items:center;overflow:hidden;font-size:36px}
.hc-avatar img{width:100%;height:100%;object-fit:cover}
body:not([data-hc-ready]){visibility:hidden}
html[data-game-screen]{overscroll-behavior:none}
.game-shell{min-height:100dvh}
.game-workspace{--board-size:min(704px,calc(100dvh - 32px),calc(100vw - 488px))}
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
.hc-live .record-nav button{border-radius:0;line-height:1}
.hc-live .record-nav > button{display:grid;place-items:center}
.record-nav details{position:relative}
.record-nav summary{display:grid;place-items:center;height:44px;cursor:pointer}
.record-nav summary::-webkit-details-marker{display:none}
.record-nav .actions{position:absolute;right:4px;top:100%;width:150px;z-index:5;background:white;box-shadow:0 3px 14px #0003;padding:6px;border-radius:8px}
.record-nav .actions button{width:100%;font:inherit}
.record-nav .record-nav-tools{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;width:100%}
.record-nav .record-nav-tools button{display:grid;place-items:center;padding:6px}
.record-nav .record-nav-tools svg{display:block;width:20px;height:20px}
@media(max-width:1023px){.record-nav .actions{top:auto;bottom:100%}}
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
.hc-live .finished .actions .analysis-open{flex-basis:100%;background:#ede0fc;color:#492271;font-weight:700}
.hc-live .analysis-panel{border-block:1px solid #e6d9f5;text-align:left}
.hc-live .analysis-panel header{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 12px;background:#f5effc;color:#492271}
.hc-live .analysis-panel h2{font-size:16px;font-weight:700}
.hc-live .analysis-panel header button{background:transparent}
.hc-live .analysis-panel :is(button,summary,h2):focus-visible{outline:2px solid #582481;outline-offset:-2px}
.hc-live .analysis-panel .history{max-height:clamp(180px,36vh,360px)}
.hc-live .analysis-panel .move-number{text-align:center}
.hc-live .analysis-panel footer{border-top:1px solid #e6d9f5;padding:6px 12px 10px}
.hc-live .analysis-panel footer p{margin:5px 0}
.hc-live .analysis-panel footer [role=status]{font-weight:700}
.hc-live .analysis-panel footer button{color:#492271;background:#f5effc}
.hc-live .room-tools{order:1;display:flex;align-items:center;gap:4px;padding:0 8px;border-top:1px solid #eee;font-size:14px}
.hc-live .room-tools h2{flex:1;text-align:left;font-weight:500;margin:0 4px;overflow-wrap:anywhere}
.hc-live .room-tools button{background:white;padding:6px}
.hc-live .room-tools .new-opponent{width:100%;min-height:44px;font-weight:700}
.hc-live .room-chat-toggle{min-height:44px;border-top:1px solid #ddd;font-weight:700;color:#492271}
.hc-live .room-chat{padding:8px;border-top:1px solid #ddd;overflow-wrap:anywhere;text-align:left}
.hc-live .room-chat header{display:flex;align-items:center;justify-content:space-between;gap:8px}
.hc-live .room-chat header h3{font-weight:700;margin:0}
@media(max-width:1023px){
.hc-live .room-chat{position:fixed;z-index:80;inset:auto 0 var(--chat-keyboard,0px);max-height:min(60dvh,calc(100dvh - var(--chat-keyboard,0px)));overflow:auto;overscroll-behavior:contain;box-shadow:0 -6px 24px #0004;border-radius:16px 16px 0 0;background:white;padding:8px 12px max(8px,env(safe-area-inset-bottom))}
.hc-live .room-chat input{font-size:16px}
}
.hc-live .room-chat input{min-width:0;flex:1;background:#fff;color:#22232b;border-color:#aaa7b1}
.hc-live .room-chat .history{text-align:left;padding:0 8px;max-height:120px}
.hc-live .room-chat .actions{gap:2px;padding:2px}
.hc-live .room-chat .actions button{min-height:44px;padding:5px}
.hc-live .player-identity{flex:1;min-width:0}
.hc-live .player .player-avatar{display:inline-grid;place-items:center;flex:0 0 30px;width:30px;height:30px;border-radius:50%;background:#e9e1f4;overflow:hidden}
.hc-live .player-avatar img{width:100%;height:100%;object-fit:cover}
.hc-live .player-rating{flex-shrink:0;margin-inline-start:auto;font-variant-numeric:tabular-nums;font-weight:700}
.hc-live .player-turn{font-size:11px}
.hc-live .player-name{display:grid;min-width:0}
.hc-live .player strong{overflow-wrap:anywhere}
.hc-live .player .captured-pieces{display:flex;flex-wrap:wrap;align-items:center;gap:4px}
.hc-live .captured-pieces [role="img"]{position:relative}
.hc-live .captured-pieces img{display:block;width:24px;height:24px}
.hc-live .captured-pieces small{position:absolute;inset:auto -2px -1px auto;font-size:10px;line-height:1;font-weight:700;color:#fff;text-shadow:0 1px 2px #14151a,0 0 3px #14151a;font-variant-numeric:tabular-nums}
.hc-live .error{color:#b12232}
@media(max-width:1023px){
.hc-live .player,.hc-live .player>.actions{flex-wrap:nowrap}
.hc-live .player>.actions{flex-shrink:0}
.hc-live .player strong{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hc-live .player-turn{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.hc-live .player .clock{min-width:76px;padding-inline:5px;font-size:22px}
.hc-live .player button{font-size:0;padding:0;width:44px}
.hc-live .player button:after{content:"+";font-size:24px}
}
@media(min-width:1024px){
html[data-game-screen],html[data-game-screen] body{height:100%;overflow:hidden}
.game-shell,#game-main{height:100dvh}
#game-main .game-workspace{
  --capture-rail:60px;
  --capture-piece:clamp(24px,calc(var(--board-size) / 14),42px);
  --board-size:min(704px,calc(100dvh - 32px),calc(100vw - 488px - var(--capture-rail)));
  position:relative;width:max-content;max-width:100%;padding-inline-start:var(--capture-rail);
}
aside.hc-live .player .captured-pieces{
  position:absolute;inset-inline-start:0;width:52px;max-height:calc(var(--board-size) / 2 - 4px);
  flex-direction:column;flex-wrap:nowrap;gap:4px;padding:5px 0;overflow:auto;
  background:#222328;border-radius:6px;
}
aside.hc-live .player:first-child .captured-pieces{top:calc(50% - var(--board-size) / 2)}
aside.hc-live .player:last-child .captured-pieces{bottom:calc(50% - var(--board-size) / 2)}
aside.hc-live .captured-pieces img{width:var(--capture-piece);height:var(--capture-piece)}
aside.hc-live .captured-pieces small{font-size:12px}
.hc-seat{display:none}
aside.hc-live{background:transparent;box-shadow:none;max-height:calc(100dvh - 32px)}
aside.hc-live>:is(.player,.record-nav){flex-shrink:0}
aside.hc-live>.panel{min-height:0;overflow-y:auto;overscroll-behavior:contain}
.hc-live .room-back{display:none}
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
  home: () => import("./templates/home.html?raw"),
  game: () => import("./templates/game.html?raw"),
  collection: () => import("./templates/collection.html?raw"),
};
function timeButtons() {
  const rocket =
    "M9 15 5 14l-3 1 4-6 4-1Q15 2 22 2q0 7-6 12l-1 4-6 4 1-4Zm-3 2-3 4 4-2M16 7a1 1 0 1 0 0 2 1 1 0 1 0 0-2";
  const bolt = "M14 2 4 14h7l-1 8 10-13h-7Z";
  const timer =
    "M9 2h6m-3 0v3m6 2 2-2m-8 4v5l3 2m5-2a8 8 0 1 1-16 0 8 8 0 1 1 16 0Z";
  return timePresets
    .map(({ minutes, increment }, index) => {
      const category = ratingMode(minutes);
      const name = ratingNames[category];
      const [icon, color] = {
        bullet: [rocket, "#ffbd45"],
        blitz: [bolt, "#f5d55d"],
        rapid: [timer, "#a8d86a"],
      }[category];
      const title =
        index % 3 === 0
          ? `<strong class="hc-time-title"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${icon}"/></svg>${name}</strong>`
          : "";
      const label = increment
        ? `${minutes} + ${increment}`
        : `${minutes} ${tr("phút", "min")}`;
      return `${title}<button type="button" role="radio" data-time-btn="${index}" aria-checked="${minutes === 5 && increment === 0}" aria-label="${label}, ${name}" title="${name} · ${minutes} ${tr("phút", "min")} + ${increment} ${tr("giây mỗi nước", "sec per move")}">${label}</button>`;
    })
    .join("");
}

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
    .replace(
      "</head>",
      `<style>${framework}\n${liveCSS}\n${navigationCSS}</style></head>`,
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
    html = html.replace(
      /(<!-- Large Flat Chess Illustration[^]*?<img[^>]*?src=")[^"]+/,
      "$1/pieces/w-A.svg",
    );
  }
  if (kind === "game")
    html = html
      .replace(
        /<aside id="game-sidebar"[^]*?<\/aside>/,
        '<aside class="hidden md:flex fixed top-0 left-0 w-[72px]"><a href="#stitch-home" aria-label="Quay lại sảnh" style="display:grid;justify-items:center;padding:16px 12px;color:#efdbff"><span aria-hidden="true" style="font-size:24px">←</span>Sảnh</a></aside>',
      )
      .replace(/<button type="button" aria-label="Cài đặt"[^]*?<\/button>/, "")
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
        var games = profile.ranked_games_count || 0;
        var targets = ${JSON.stringify(skins.map((skin) => skin.target))};
        skins.forEach(function (skin, index) {
          var target = targets[index];
          skin.unlocked = index === 0 || (profile.unlocked || []).includes(ids[index]);
          skin.equipped = (profile.skin_id || 'A') === ids[index];
          skin.progressPct = skin.unlocked ? 100 : Math.min(100,100*games/target);
          skin.progressText = skin.unlocked ? '' : games + ' / ' + target + ' ${tr("ván", "games")}';
          skin.stat = '${tr("Ván xếp hạng", "Ranked games")}';
          skin.requirement = skin.unlocked ? '${tr("Đã mở khóa", "Unlocked")}' : '${tr("Hoàn tất", "Complete")} ' + target + ' ${tr("ván xếp hạng", "ranked games")}';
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
    function showRating() {
      if (!stats) return;
      const category = ratingMode(pickedTime()?.minutes ?? 5);
      stats.textContent =
        profile && !profile.guest
          ? `${ratingNames[category]} · Elo ${profileRating(profile, category).score} · ${profile.history_count ?? 0} ${tr("ván", "games")}`
          : tr("Chơi với tư cách khách", "Playing as guest");
    }
    showRating();
    const modes = doc.querySelectorAll(
      '[data-component-id="card-interactive-2"]',
    );
    modes[0]
      ?.querySelector('[data-design-text-token="body-md"]')
      ?.replaceChildren(
        tr("Luyện tập với bot một cấp", "Practice against a bot"),
      );
    const code = doc.querySelector<HTMLInputElement>("#room-code-input");
    const create = doc.querySelector('[data-component-id="button-primary"]');
    if (create && !doc.querySelector("[data-quick-match]")) {
      const quick = doc.createElement("button");
      quick.type = "button";
      quick.setAttribute("data-quick-match", "");
      quick.className =
        "min-h-[48px] w-full rounded border border-primary text-primary font-semibold";
      quick.textContent = tr("Ghép trận nhanh", "Quick match");
      create.after(quick);
    }
    function pickedTime() {
      const selected = doc?.querySelector(
        '[data-time-btn][aria-checked="true"]',
      );
      return timePresets[Number(selected?.getAttribute("data-time-btn"))];
    }
    function intent(kind: RoomIntent["kind"]) {
      const mode =
        doc
          ?.querySelector('[data-mode-btn="xep-hang"]')
          ?.getAttribute("aria-checked") === "true"
          ? "ranked"
          : "friendly";
      room({
        kind,
        mode,
        ...pickedTime(),
        code: code?.value ?? "",
      });
    }
    function click(event: MouseEvent) {
      if (destinations(event, navigate)) return;
      const target = (event.target as Element).closest("a,button");
      if (target?.matches("[data-time-btn]")) showRating();
      else if (target?.matches("[data-quick-match]")) intent("quick");
      else if (target?.matches('[data-component-id="button-primary"]')) {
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
                          : preview.mode === "bot"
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
      {header &&
        createPortal(
          <label className="hc-language">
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
          header,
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
  top,
  board,
  bottom,
  controls,
  label = tr("Chơi cờ", "Play chess"),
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
      destinations(event, navigate);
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
          const aside = next.querySelector("main aside[aria-label]");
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
