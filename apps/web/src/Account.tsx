import { Avatar, avatars, prepareAvatar } from "./Avatar";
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
  const [games, setGames] = useState<
    { id: string; mode: string; outcome: string; reason: string }[]
  >([]);
  useEffect(() => {
    void api<Options>("/api/auth/options")
      .then(setOptions)
      .catch(() => undefined);
    void api<typeof games>("/api/me/games")
      .then(setGames)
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
  return (
    <section className="panel">
      <h2>Hồ sơ</h2>
      {profile && !profile.guest ? (
        <>
          <p className="profile-name">
            <Avatar id={avatarId} />
            <strong>{profile.display_name}</strong>
          </p>
          <p>
            Elo {profile.rating} · Cao nhất {profile.peak_rating}
          </p>
          <form
            className="setup"
            onSubmit={(event) => {
              event.preventDefault();
              run(async () =>
                change(
                  await api<Profile>(
                    "/api/me",
                    { displayName, avatarId, backgroundId },
                    "PATCH",
                  ),
                ),
              );
            }}
          >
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
              <label className="avatar-upload">
                {processing ? "Đang xử lý…" : "Tải ảnh lên"}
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
                        setAvatar(await prepareAvatar(file));
                      } finally {
                        setProcessing(false);
                      }
                    });
                  }}
                />
              </label>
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
            <label>
              Nền{" "}
              <select
                value={backgroundId}
                onChange={(event) => setBackground(event.target.value)}
              >
                {Object.entries(backgrounds).map(([key, name]) => (
                  <option key={key} value={key}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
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
                    setGames([]);
                  })
                }
              >
                Đăng xuất
              </button>
            </div>
          </form>
          {games.length > 0 && (
            <ul>
              {games.map((game) => (
                <li key={game.id}>
                  {game.mode === "ranked" ? "Xếp hạng" : "Giao hữu"} ·{" "}
                  {game.outcome === "draw"
                    ? "Hòa"
                    : game.outcome === "w"
                      ? "Trắng thắng"
                      : "Đen thắng"}
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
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
      )}
      {error && (
        <p role="status" className="error">
          {error}
        </p>
      )}
    </section>
  );
}
