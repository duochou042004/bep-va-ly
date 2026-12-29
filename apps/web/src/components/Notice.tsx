import "./Notice.css";

// Cả màn hình chỉ có một lời báo: lỗi, máy lạ, chưa có dữ liệu
export function Notice(props: { title: string; children: React.ReactNode; action?: string; onAction?: () => void }) {
  return (
    <main className="notice" role="alert">
      <h1>{props.title}</h1>
      <p>{props.children}</p>
      {props.action && (
        <button type="button" className="primary" onClick={props.onAction}>
          {props.action}
        </button>
      )}
    </main>
  );
}
