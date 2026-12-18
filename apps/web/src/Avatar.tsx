export const avatars = {
  fox: ["Cáo", "🦊"],
  cat: ["Mèo", "🐱"],
  owl: ["Cú", "🦉"],
  hare: ["Thỏ", "🐰"],
  bear: ["Gấu", "🐻"],
  wolf: ["Sói", "🐺"],
} as const;

export function Avatar({ id }: { id: string }) {
  if (id.startsWith("data:image/jpeg;base64,"))
    return (
      <img
        className="avatar-photo"
        src={id}
        alt="Ảnh đại diện cá nhân"
        loading="lazy"
      />
    );
  const [name, icon] = avatars[id as keyof typeof avatars] ?? avatars.fox;
  return (
    <span role="img" aria-label={name}>
      {icon}
    </span>
  );
}

export async function prepareAvatar(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 5 * 1024 * 1024
  )
    throw new Error("Chọn ảnh JPG, PNG hoặc WebP tối đa 5 MB.");
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    const side = Math.min(width, height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 80;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#353641";
    ctx.fillRect(0, 0, 80, 80);
    ctx.drawImage(
      image,
      (width - side) / 2,
      (height - side) / 2,
      side,
      side,
      0,
      0,
      80,
      80,
    );
    // Leave room for the other profile fields in the 8192-byte request.
    for (const quality of [0.85, 0.65, 0.45]) {
      const photo = canvas.toDataURL("image/jpeg", quality);
      if (photo.length <= 7400) return photo;
    }
    throw new Error();
  } catch {
    throw new Error("Không đọc được ảnh. Hãy chọn ảnh khác.");
  } finally {
    URL.revokeObjectURL(image.src);
  }
}
