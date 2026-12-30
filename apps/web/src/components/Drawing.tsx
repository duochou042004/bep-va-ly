// Hình món: ly thì tô các lớp từ đáy lên, viết "màu cao màu cao…", đầy ly là khoảng 80.
// shortcut: hình nằm trong code, tìm theo tên. Món mới hay đổi tên thì ra ly trơn, tới khi menu có chỗ lưu hình
const drinks: Record<string, string> = {
  "Cà phê sữa đá": "#ead9b8 22 #a9713f 18 #4a2412 45",
  "Cà phê đen": "#2a130a 78",
  "Bạc xỉu": "#f3e8d2 48 #c9a27a 18 #6b3a1e 18",
  "Cà phê muối": "#3b1a0d 58 #f7f0e2 22",
  Americano: "#5a2a12 50 #7d4120 30",
  Latte: "#d9b48c 62 #f6ead6 18",
  "Cold brew": "#3a1c10 60 #5a3018 20",
  "Trà đào": "#f08a3c 30 #f6b256 50",
  "Trà vải": "#f3c7c4 30 #f7dfd6 50",
  "Trà sen vàng": "#d9a21b 58 #fbf3dc 20",
  "Trà tắc": "#c8901c 35 #e3bd3d 45",
  "Trà sữa truyền thống": "#2b1a12 14 #c99c6e 66",
  "Trà sữa ô long nướng kem trứng muối, trân châu đường đen nhỏ": "#2b1a12 16 #a86f42 46 #f9dc8a 18",
};
const blended: Record<string, string> = {
  "Matcha đá xay": "#6f9a3a 50 #8db654 34",
  "Socola đá xay": "#4b2516 50 #7a4a30 34",
  "Cà phê đá xay": "#8a5a38 50 #b98d63 34",
};
const cakes: Record<string, React.ReactNode> = {
  "Croissant bơ": (
    <>
      <path d="M8 94C6 60 26 46 42 46s34 14 30 48c-8-2-12-12-16-16-8 6-22 6-30 0-4 6-10 14-18 16z" fill="#d98d2b" />
      <path d="M29 52l-6 24M42 47v32M55 52l6 24" stroke="#9c5a12" strokeWidth="3.5" fill="none" />
    </>
  ),
  "Bánh mì que": (
    <>
      <rect x="30" y="10" width="20" height="84" rx="10" fill="#d98d2b" />
      <path d="M34 34l12-8M34 50l12-8M34 66l12-8M34 82l12-8" stroke="#9c5a12" strokeWidth="3.5" />
    </>
  ),
  Tiramisu: (
    <>
      <path d="M8 82h64v12H8zM8 58h64v12H8z" fill="#c99455" />
      <path d="M8 70h64v12H8zM8 46h64v12H8z" fill="#fbf1da" />
      <path d="M8 38h64v9H8z" fill="#4a2412" />
    </>
  ),
  "Bánh chuối": (
    <>
      <path d="M8 94V62q0-18 32-18t32 18v32z" fill="#a8642a" />
      <path d="M14 94V65q0-13 26-13t26 13v29z" fill="#f0cf7e" />
      <circle cx="28" cy="76" r="6" fill="#fbf1da" />
      <circle cx="50" cy="72" r="6" fill="#fbf1da" />
    </>
  ),
};

const OUTLINE = "#17332c";

export function Drawing({ name }: { name: string }) {
  const cake = cakes[name];
  return (
    <svg viewBox="6 0 68 100" overflow="visible" aria-hidden="true">
      {cake ?? <Glass layers={drinks[name] ?? blended[name] ?? ""} ice={name in drinks} whipped={name in blended} />}
    </svg>
  );
}

// Thành ly loe dần lên trên
const side = (y: number) => 21 - (6 * (94 - y)) / 88;

function Glass({ layers, ice, whipped }: { layers: string; ice: boolean; whipped: boolean }) {
  let bottom = 94;
  const fills = [...layers.matchAll(/(#\w+) (\d+)/g)].map(([, color, height]) => {
    const top = bottom - Number(height);
    const points = `${side(bottom)},${bottom} ${80 - side(bottom)},${bottom} ${80 - side(top)},${top} ${side(top)},${top}`;
    bottom = top;
    return <polygon key={top} points={points} fill={color} />;
  });
  return (
    <>
      {whipped && (
        <path d="M15 6q-1-10 11-9 4-10 15-7 12-3 14 7 11 0 10 9z" fill="#fbf3dc" stroke={OUTLINE} strokeWidth="2" />
      )}
      <path d="M15 6h50l-6 88H21z" fill="#eef5f4" />
      {fills}
      {ice &&
        [
          [24, 5, -12],
          [42, 9, 14],
          [30, 25, 20],
        ].map(([x = 0, y = 0, turn]) => (
          <rect
            key={x}
            x={x}
            y={bottom + y}
            width="14"
            height="14"
            rx="3"
            fill="#fff"
            opacity="0.38"
            transform={`rotate(${turn} ${x + 7} ${bottom + y + 7})`}
          />
        ))}
      <path d="M23 8l5 85h5L29 8z" fill="#fff" opacity="0.3" />
      <path d="M13.5 5h53l-6 86q-.5 4-4.5 4H24q-4 0-4.5-4z" fill="none" stroke={OUTLINE} strokeWidth="2.5" />
    </>
  );
}
