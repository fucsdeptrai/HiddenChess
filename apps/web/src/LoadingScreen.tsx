import { tr } from "./language";

export function LoadingScreen({
  label = tr("Đang tải…", "Loading…"),
  retry = false,
}: {
  label?: string;
  retry?: boolean;
}) {
  return (
    <div className="maskchess-loading">
      <div>
        <img src="/pieces/w-A.svg" alt="MaskChess" width="88" height="88" />
        <p role={retry ? "alert" : "status"}>{label}</p>
        {retry && (
          <button onClick={() => location.reload()}>
            {tr("Tải lại", "Reload")}
          </button>
        )}
      </div>
    </div>
  );
}
