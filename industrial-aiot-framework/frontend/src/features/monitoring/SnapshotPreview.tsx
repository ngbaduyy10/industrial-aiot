import { Camera, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";

interface SnapshotPreviewProps {
  src: string | null;
  sourceId: string;
  placeholder: string;
  allowRetry?: boolean;
}

export default function SnapshotPreview({ src, sourceId, placeholder, allowRetry = true }: SnapshotPreviewProps) {
  const [attempt, setAttempt] = useState(0);
  if (!src) return <div className="source-placeholder"><Camera size={28} /><span>{placeholder}</span></div>;
  const requestUrl = attempt ? `${src}&retry=${attempt}` : src;
  return <SnapshotRequest key={requestUrl} src={requestUrl} sourceId={sourceId}
    onRetry={allowRetry ? () => setAttempt((current) => current + 1) : undefined} />;
}

function SnapshotRequest({ src, sourceId, onRetry }: {
  src: string; sourceId: string; onRetry?: () => void;
}) {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
  useEffect(() => {
    if (status !== "loading") return;
    const timer = window.setTimeout(() => setStatus("error"), 4_000);
    return () => window.clearTimeout(timer);
  }, [status]);

  return (
    <div className="snapshot-preview" aria-busy={status === "loading"}>
      {status !== "error" && (
        <img src={src} alt={`Khung hình hiện tại ${sourceId}`} hidden={status !== "loaded"}
          onLoad={() => setStatus("loaded")} onError={() => setStatus("error")} />
      )}
      {status === "loading" && <div className="source-placeholder" role="status"><span className="loader" /><span>Đang tải khung hình…</span></div>}
      {status === "error" && (
        <div className="source-placeholder" role="status">
          <Camera size={28} /><span>Không tải được khung hình</span>
          <small>Camera có thể chưa có ảnh hoặc kết nối ảnh đang lỗi.</small>
          {onRetry ? <button className="button button-secondary" onClick={onRetry}><RefreshCw size={14} /> Thử tải lại ảnh</button>
            : <small>Chọn camera để xem chi tiết và thử lại.</small>}
        </div>
      )}
    </div>
  );
}
