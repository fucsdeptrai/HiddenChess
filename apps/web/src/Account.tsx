import { tr } from "./language";
import { ratingModes } from "@hidden-chess/match";
import { profileRating, ratingNames } from "./ratings";
import { ProfileHistory } from "./ProfileHistory";
import { Avatar, avatars, isProfileImage, prepareProfilePhoto } from "./Avatar";
import { useEffect, useState } from "react";
import { PieceImage } from "./Board";
import { api } from "./remote";

export type Profile = {
  guest: boolean;
  display_name: string;
  avatar_id: string;
  background_id: string;
  skin_id: string;
  rating: number;
  peak_rating: number;
  bullet_rating: number;
  bullet_peak_rating: number;
  rapid_rating: number;
  rapid_peak_rating: number;
  games_count: number;
  history_count: number;
  ranked_games_count: number;
  wins: number;
  unlocked?: string[];
};
type Options = {
  google: boolean;
  testAccounts: { id: string; name: string }[];
};
const backgrounds = {
  charcoal: tr("Than", "Charcoal"),
  midnight: tr("Xanh đêm", "Midnight"),
  gray: tr("Xám", "Gray"),
};
export const skins = [
  { id: "A", name: "Joker", target: 0 },
  { id: "B", name: "Shadow", target: 5 },
  { id: "C", name: "Phantom", target: 10 },
  { id: "D", name: "Hybrid", target: 15 },
  { id: "E", name: "Masquerade", target: 20 },
  { id: "F", name: "Mystery", target: 25 },
] as const;

export function useAuthOptions() {
  const [options, setOptions] = useState<Options | null>(null);
  useEffect(() => {
    void api<Options>("/api/auth/options")
      .then(setOptions)
      .catch(() => undefined);
  }, []);
  return options;
}

export function GoogleLogin({ returnTo }: { returnTo: string }) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(() =>
    new URLSearchParams(location.search).has("loginFailed"),
  );
  async function login() {
    setPending(true);
    setFailed(false);
    try {
      const result = await api<{ url?: string }>("/api/auth/sign-in/social", {
        provider: "google",
        callbackURL: sessionStorage.getItem("hidden-chess-invite") || returnTo,
        errorCallbackURL: "/?view=account&loginFailed=1",
      });
      if (!result.url) throw new Error();
      location.assign(result.url);
    } catch {
      setPending(false);
      setFailed(true);
    }
  }
  return (
    <>
      <button
        className="google-login"
        type="button"
        disabled={pending}
        onClick={() => void login()}
      >
        {pending
          ? tr("Đang chuyển…", "Redirecting…")
          : tr("Đăng nhập bằng Google", "Sign in with Google")}
      </button>
      {failed && (
        <span role="alert">
          {tr(
            "Đăng nhập Google chưa hoàn tất. Hãy thử lại.",
            "Google sign-in did not finish. Please try again.",
          )}
        </span>
      )}
    </>
  );
}

export function Account({
  profile,
  change,
  collection,
  editing = false,
}: {
  profile: Profile | null;
  change: (profile: Profile | null) => void;
  collection: boolean;
  editing?: boolean;
}) {
  const options = useAuthOptions();
  const [error, setError] = useState("");
  const [displayName, setDisplayName] = useState(profile?.display_name ?? "");
  const [saved, setSaved] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [avatarId, setAvatar] = useState(profile?.avatar_id ?? "fox");
  const [backgroundId, setBackground] = useState(
    profile?.background_id ?? "charcoal",
  );
  useEffect(() => {
    if (editing || !profile || profile.guest) return;
    const channel = new BroadcastChannel("profile-saved");
    channel.onmessage = () => {
      void refresh().catch(() => undefined);
    };
    return () => channel.close();
  }, [editing, profile]);
  function refresh() {
    return api<Profile>("/api/me").then((next) => {
      change(next);
      setDisplayName(next.display_name);
      setAvatar(next.avatar_id ?? "fox");
      setBackground(next.background_id ?? "charcoal");
    });
  }
  function run(action: () => Promise<unknown>) {
    setError("");
    void action().catch((reason: unknown) =>
      setError(
        reason instanceof Error
          ? reason.message
          : tr("Thao tác thất bại.", "Action failed."),
      ),
    );
  }
  if (collection)
    return (
      <section className="studio-collection">
        <h2>{tr("Bộ sưu tập", "Collection")}</h2>
        <ul className="collection">
          {skins.map(({ id, name, target }) => {
            const owned = id === "A" || !!profile?.unlocked?.includes(id);
            return (
              <li
                key={id}
                className={
                  (profile?.skin_id ?? "A") === id ? "skin-equipped" : ""
                }
              >
                <div className="gallery-row">
                  <PieceImage color="w" kind={id} size={48} covered />
                  <PieceImage color="b" kind={id} size={48} covered />
                </div>
                <strong>{name}</strong>
                <p>
                  {owned
                    ? tr("Đã mở", "Unlocked")
                    : `${tr("Ván xếp hạng", "Ranked games")} ${profile?.ranked_games_count ?? 0}/${target}`}
                </p>
                <button
                  disabled={
                    !owned || profile?.guest || (profile?.skin_id ?? "A") === id
                  }
                  onClick={() =>
                    run(async () =>
                      change(
                        await api<Profile>("/api/me", { skinId: id }, "PATCH"),
                      ),
                    )
                  }
                >
                  {(profile?.skin_id ?? "A") === id
                    ? tr("Đang dùng", "Equipped")
                    : tr("Trang bị", "Equip")}
                </button>
              </li>
            );
          })}
        </ul>
        {error && (
          <p role="status" className="error">
            {error}
          </p>
        )}
      </section>
    );
  const custom = isProfileImage(backgroundId);
  const winRate =
    profile && profile.games_count > 0
      ? `${Math.round((profile.wins / profile.games_count) * 100)}%`
      : "—";
  const upload = (kind: "avatar" | "background") => (
    <label className="avatar-upload">
      {kind === "avatar"
        ? tr("Tải ảnh lên", "Upload photo")
        : tr("Tải ảnh nền lên", "Upload cover")}
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          setProcessing(true);
          run(async () => {
            try {
              const photo = await prepareProfilePhoto(file, kind);
              if (kind === "avatar") setAvatar(photo);
              else setBackground(photo);
            } finally {
              setProcessing(false);
            }
          });
        }}
      />
    </label>
  );
  return (
    <section className="profile-page">
      {editing && (
        <a className="editor-back" href="/?view=account">
          {tr("← Về hồ sơ", "← Back to profile")}
        </a>
      )}
      <h1>
        {editing
          ? tr("Chỉnh sửa hồ sơ", "Edit profile")
          : tr("Hồ sơ", "Profile")}
      </h1>
      {profile && !profile.guest ? (
        <>
          <div
            className="panel profile-name"
            style={
              custom
                ? {
                    background: `linear-gradient(90deg, #12121cec 0%, #12121cbf 55%, #12121c55), url("${backgroundId}") center / cover`,
                    color: "#fff",
                  }
                : undefined
            }
          >
            <Avatar id={avatarId} />
            <div className="profile-name-body">
              <strong>{editing ? displayName : profile.display_name}</strong>
              {!editing && (
                <a href="/?view=edit-profile">
                  {tr("Chỉnh sửa hồ sơ", "Edit profile")}
                </a>
              )}
            </div>
            {!editing && (
              <dl
                className="profile-stats"
                aria-label={tr("Thống kê hồ sơ", "Profile stats")}
              >
                <div>
                  <dt>{tr("Tổng số ván", "Total games")}</dt>
                  <dd>{profile.games_count}</dd>
                </div>
                <div>
                  <dt>{tr("Tỉ lệ thắng", "Win rate")}</dt>
                  <dd>{winRate}</dd>
                </div>
              </dl>
            )}
          </div>
          {!editing ? (
            <>
              <dl
                className="panel profile-ratings"
                aria-label={tr("Elo theo chế độ", "Ratings by time control")}
              >
                {ratingModes.map((mode) => {
                  const { score, peak } = profileRating(profile, mode);
                  return (
                    <div data-rating-mode={mode} key={mode}>
                      <dt>{ratingNames[mode]}</dt>
                      <dd>
                        <strong>{score}</strong>
                        <small>
                          {tr("Cao nhất", "Peak")} {peak}
                        </small>
                      </dd>
                    </div>
                  );
                })}
              </dl>
              <ProfileHistory profile={profile} />
              <button
                type="button"
                onClick={() =>
                  run(async () => {
                    await api("/api/auth/logout", {});
                    sessionStorage.removeItem("hidden-chess-room");
                    change(null);
                  })
                }
              >
                {tr("Đăng xuất", "Sign out")}
              </button>
            </>
          ) : (
            <form
              id="profile-settings"
              onChange={() => setSaved(false)}
              onClick={(e) => {
                if ((e.target as Element).closest("button")) setSaved(false);
              }}
              className="editor-fields"
              onSubmit={(event) => {
                event.preventDefault();
                run(async () => {
                  const next = await api<Profile>(
                    "/api/me",
                    {
                      displayName,
                      avatarId:
                        avatarId === profile.avatar_id ? undefined : avatarId,
                      backgroundId:
                        backgroundId === profile.background_id
                          ? undefined
                          : backgroundId,
                    },
                    "PATCH",
                  );
                  change(next);
                  setAvatar(next.avatar_id);
                  setBackground(next.background_id);
                  setDisplayName(next.display_name);
                  setSaved(true);
                  const channel = new BroadcastChannel("profile-saved");
                  channel.postMessage("saved");
                  channel.close();
                });
              }}
            >
              <label className="editor-row">
                <strong>{tr("Tên hiển thị", "Display name")}</strong>
                <input
                  required
                  maxLength={32}
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                />
              </label>
              <fieldset className="editor-row" disabled={processing}>
                <legend>{tr("Ảnh đại diện", "Avatar")}</legend>
                <div className="editor-options">
                  <div className="avatar-picker">
                    {Object.entries(avatars).map(([key, [name, icon]]) => (
                      <button
                        key={key}
                        type="button"
                        aria-label={name}
                        aria-pressed={avatarId === key}
                        onClick={() => {
                          setAvatar(key);
                          setError("");
                        }}
                      >
                        {icon}
                      </button>
                    ))}
                  </div>
                  {upload("avatar")}
                  <small>
                    {tr(
                      "JPG, PNG hoặc WebP, tối đa 5 MB. Ảnh hiển thị công khai trên bảng xếp hạng.",
                      "JPG, PNG or WebP, up to 5 MB. Your photo will appear on the public leaderboard.",
                    )}
                  </small>
                </div>
              </fieldset>
              <fieldset className="editor-row" disabled={processing}>
                <legend>{tr("Ảnh nền hồ sơ", "Profile cover")}</legend>
                <div className="editor-options">
                  {custom && (
                    <img
                      src={backgroundId}
                      alt={tr("Xem trước ảnh nền", "Cover preview")}
                      style={{ width: "100%", borderRadius: 8 }}
                    />
                  )}
                  <div className="cover-actions">
                    {upload("background")}
                    <select
                      aria-label={tr("Nền", "Background")}
                      value={custom ? "custom" : backgroundId}
                      onChange={(event) => {
                        setBackground(event.target.value);
                        setError("");
                      }}
                    >
                      {custom && (
                        <option value="custom" disabled>
                          {tr("Ảnh cá nhân", "Custom image")}
                        </option>
                      )}
                      {Object.entries(backgrounds).map(([key, name]) => (
                        <option key={key} value={key}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <small>
                    {tr(
                      "JPG, PNG hoặc WebP tối đa 5 MB. Ảnh có liên kết công khai và được cắt giữa theo tỉ lệ 3:1. Chọn màu để bỏ ảnh nền.",
                      "JPG, PNG or WebP up to 5 MB. Images are public and cropped to 3:1. Choose a color to remove the cover.",
                    )}
                  </small>
                </div>
              </fieldset>
              <div className="editor-save">
                <button className="primary" disabled={processing}>
                  {tr("Lưu hồ sơ", "Save profile")}
                </button>
                {saved && (
                  <span role="status">
                    {tr("Đã lưu hồ sơ.", "Profile saved.")}
                  </span>
                )}
              </div>
            </form>
          )}
        </>
      ) : (
        <div className="panel">
          <p>
            {tr(
              "Đăng nhập để đổi ảnh đại diện, xem biến động Elo và lịch sử ván đấu.",
              "Sign in to change your avatar and see your ratings and game history.",
            )}
          </p>
          <div className="actions">
            {options?.google && (
              <GoogleLogin
                returnTo={editing ? "/?view=edit-profile" : "/?view=account"}
              />
            )}
            {options?.testAccounts.map(({ id, name }) => (
              <button
                key={id}
                onClick={() =>
                  run(async () => {
                    await api("/api/auth/test", { id });
                    await refresh();
                  })
                }
              >
                {tr("Thử với", "Try as")} {name}
              </button>
            ))}
            <button
              onClick={() =>
                run(async () => {
                  await api("/api/guest", {});
                  await refresh();
                })
              }
            >
              {tr("Tiếp tục với tư cách khách", "Continue as guest")}
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="status" className="error">
          {error}
        </p>
      )}
    </section>
  );
}
