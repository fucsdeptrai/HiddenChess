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
  games_count: number;
  wins: number;
  unlocked?: string[];
};
type Options = {
  google: boolean;
  testAccounts: { id: string; name: string }[];
};
const backgrounds = { charcoal: "Than", midnight: "Xanh đêm", gray: "Xám" };
export const skins = [
  { id: "A", name: "Joker", target: 0 },
  { id: "B", name: "Shadow", target: 5 },
  { id: "C", name: "Phantom", target: 10 },
  { id: "D", name: "Hybrid", target: 15 },
  { id: "E", name: "Masquerade", target: 20 },
  { id: "F", name: "Mystery", target: 25 },
] as const;

export function Account({
  profile,
  change,
  collection,
}: {
  profile: Profile | null;
  change: (profile: Profile | null) => void;
  collection: boolean;
}) {
  const [options, setOptions] = useState<Options | null>(null);
  const [error, setError] = useState("");
  const [displayName, setDisplayName] = useState(profile?.display_name ?? "");
  const [processing, setProcessing] = useState(false);
  const [avatarId, setAvatar] = useState(profile?.avatar_id ?? "fox");
  const [backgroundId, setBackground] = useState(
    profile?.background_id ?? "charcoal",
  );
  useEffect(() => {
    void api<Options>("/api/auth/options")
      .then(setOptions)
      .catch(() => undefined);
  }, []);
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
      setError(reason instanceof Error ? reason.message : "Thao tác thất bại."),
    );
  }
  if (collection)
    return (
      <section className="studio-collection">
        <h2>Bộ sưu tập</h2>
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
                    ? "Đã mở"
                    : `Ván hoàn tất ${profile?.games_count ?? 0}/${target}`}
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
                  {(profile?.skin_id ?? "A") === id ? "Đang dùng" : "Trang bị"}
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
  const upload = (kind: "avatar" | "background") => (
    <label className="avatar-upload">
      {kind === "avatar" ? "Tải ảnh lên" : "Tải ảnh nền lên"}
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
      <h1>Hồ sơ</h1>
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
            <div>
              <strong>{profile.display_name}</strong>
              <p>
                Elo {profile.rating} · Cao nhất {profile.peak_rating}
              </p>
              <a href="#profile-settings">Chỉnh sửa hồ sơ</a>
            </div>
          </div>
          <ProfileHistory profile={profile} />
          <form
            id="profile-settings"
            className="panel setup"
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
              });
            }}
          >
            <h3>Chỉnh sửa hồ sơ</h3>
            <label>
              Tên hiển thị{" "}
              <input
                required
                maxLength={32}
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
              />
            </label>
            <fieldset className="avatar-picker" disabled={processing}>
              <legend>Ảnh đại diện</legend>
              <span className="avatar-preview" aria-hidden="true">
                <Avatar id={avatarId} />
              </span>
              {upload("avatar")}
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
              <small>
                JPG, PNG hoặc WebP tối đa 5 MB. Ảnh sẽ hiển thị công khai trên
                bảng xếp hạng sau khi lưu.
              </small>
            </fieldset>
            <fieldset className="avatar-picker" disabled={processing}>
              <legend>Ảnh nền hồ sơ</legend>
              {custom && (
                <img
                  src={backgroundId}
                  alt="Xem trước ảnh nền"
                  style={{ width: "100%", borderRadius: 8 }}
                />
              )}
              {upload("background")}
              <select
                aria-label="Nền"
                value={custom ? "custom" : backgroundId}
                onChange={(event) => {
                  setBackground(event.target.value);
                  setError("");
                }}
              >
                {custom && (
                  <option value="custom" disabled>
                    Ảnh cá nhân
                  </option>
                )}
                {Object.entries(backgrounds).map(([key, name]) => (
                  <option key={key} value={key}>
                    {name}
                  </option>
                ))}
              </select>
              <small>
                JPG, PNG hoặc WebP tối đa 5 MB. Ảnh có liên kết công khai và
                được cắt giữa theo tỉ lệ 3:1. Chọn màu để bỏ ảnh nền.
              </small>
            </fieldset>
            <div className="actions">
              <button className="primary" disabled={processing}>
                Lưu hồ sơ
              </button>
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
                Đăng xuất
              </button>
            </div>
          </form>
        </>
      ) : (
        <div className="panel">
          <p>
            Đăng nhập để đổi ảnh đại diện, xem biến động Elo và lịch sử ván đấu.
          </p>
          <div className="actions">
            {options?.google && (
              <button
                onClick={() =>
                  run(async () => {
                    const callbackURL =
                      sessionStorage.getItem("hidden-chess-invite") ||
                      "/?view=account";
                    const result = await api<{ url?: string }>(
                      "/api/auth/sign-in/social",
                      { provider: "google", callbackURL },
                    );
                    if (result.url) location.assign(result.url);
                  })
                }
              >
                Đăng nhập Google
              </button>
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
                Thử với {name}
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
              Tiếp tục với tư cách khách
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
